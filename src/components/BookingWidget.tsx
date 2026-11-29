import { useCallback, useId, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { CalendarCheck, ChevronDown, Clock, LoaderCircle, Phone } from 'lucide-react';
import { BookingSlotCalendar } from '@/components/ui/booking-slot-calendar';
import { clinic, directions, doctors, formatPrice, getDoctor } from '@/data/clinic';
import { bookingKey, slotsFor } from '@/lib/schedule';

interface Props {
  doctorId: string;
  onDoctorChange: (id: string) => void;
  booked: ReadonlySet<string>;
  onBooked: (key: string) => void;
  /** Без собственной рамки и тени — для окна записи */
  bare?: boolean;
  anchorId?: string;
}

type Errors = Partial<Record<'name' | 'phone' | 'consent', string>>;

const digits = (s: string) => s.replace(/\D/g, '');

export function BookingWidget({ doctorId, onDoctorChange, booked, onBooked, bare = false, anchorId }: Props) {
  const id = useId();
  const reduced = useReducedMotion();
  const doctor = getDoctor(doctorId);
  const [selected, setSelected] = useState<{ date: Date; time: string } | null>(null);
  const [errors, setErrors] = useState<Errors>({});
  const [sending, setSending] = useState(false);
  const [done, setDone] = useState<{ date: Date; time: string; name: string } | null>(null);
  const formRef = useRef<HTMLFormElement>(null);

  const getSlots = useCallback((date: Date) => slotsFor(doctor, date, booked), [doctor, booked]);

  const changeDoctor = (next: string) => {
    onDoctorChange(next);
    setSelected(null);
    setErrors({});
  };

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!selected) return;
    const data = new FormData(event.currentTarget);
    const name = String(data.get('name') ?? '').trim();
    const phone = digits(String(data.get('phone') ?? ''));
    const next: Errors = {};
    if (name.length < 2) next.name = 'Напишите, как к вам обращаться';
    if (phone.length < 10 || phone.length > 11) next.phone = 'Нужен номер из 10–11 цифр, например +7 900 000-00-00';
    if (!data.get('consent')) next.consent = 'Без согласия мы не сможем записать вас';
    setErrors(next);
    const first = Object.keys(next)[0];
    if (first) {
      formRef.current?.querySelector<HTMLElement>(`[name="${first}"]`)?.focus();
      return;
    }
    setSending(true);
    await new Promise((r) => setTimeout(r, 700)); // демо: имитация отправки
    onBooked(bookingKey(doctor.id, selected.date, selected.time));
    setSending(false);
    setDone({ ...selected, name });
  };

  const reset = () => {
    setDone(null);
    setSelected(null);
  };

  const onDay = (d: Date) => {
    const acc = ['в воскресенье', 'в понедельник', 'во вторник', 'в среду', 'в четверг', 'в пятницу', 'в субботу'][d.getDay()];
    return `${acc}, ${d.toLocaleDateString('ru-RU', { day: 'numeric', month: 'long' })}`;
  };
  const when = (d: Date, t: string) =>
    `${d.toLocaleDateString('ru-RU', { weekday: 'long', day: 'numeric', month: 'long' })}, ${t}`;

  return (
    <div
      id={anchorId}
      className={
        bare
          ? ''
          : 'scroll-mt-24 rounded-3xl border border-line bg-surface p-5 shadow-[0_30px_80px_-30px_rgba(0,0,0,0.7),inset_0_1px_0_rgba(255,255,255,0.06)] backdrop-blur-xl sm:p-7'
      }
    >
      <AnimatePresence mode="wait" initial={false}>
        {done ? (
          <motion.div
            key="done"
            initial={reduced ? false : { opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            role="status"
            className="py-4"
          >
            <span className="mb-4 flex size-12 items-center justify-center rounded-full bg-free-soft text-free">
              <CalendarCheck size={26} aria-hidden />
            </span>
            <h2 className="text-2xl font-semibold">Вы записаны</h2>
            <p className="mt-2 text-muted">
              {done.name}, ждём вас <span className="font-medium text-ink">{onDay(done.date)} в {done.time}</span> у врача{' '}
              <span className="font-medium text-ink">{doctor.shortName}</span> ({doctor.role.toLowerCase()}).
            </p>
            <p className="mt-3 text-muted">
              {clinic.address}. Администратор позвонит накануне, чтобы напомнить. Если планы изменятся — позвоните{' '}
              <a href={clinic.phoneHref} className="font-medium text-primary underline underline-offset-4">
                {clinic.phone}
              </a>
              .
            </p>
            <p className="mt-4 rounded-xl bg-page px-4 py-3 text-sm text-muted">Это демо: заявка никуда не отправлена.</p>
            <button type="button" onClick={reset} className="btn-quiet mt-5">
              Записаться ещё раз
            </button>
          </motion.div>
        ) : (
          <motion.div key="form" initial={false} exit={{ opacity: 0 }}>
            <div className="mb-5 flex items-baseline justify-between gap-3">
              <h2 className="text-xl font-semibold sm:text-2xl">Запись к врачу</h2>
              {!bare && <span className="text-sm text-muted">два шага</span>}
            </div>

            <label htmlFor={`${id}-doctor`} className="mb-1.5 block font-medium">
              Врач
            </label>
            <div className="relative">
            <select
              id={`${id}-doctor`}
              value={doctorId}
              onChange={(e) => changeDoctor(e.target.value)}
              className="field appearance-none pr-11"
            >
              {directions.map((dir) => (
                <optgroup key={dir.id} label={dir.name}>
                  {doctors
                    .filter((d) => d.direction === dir.id)
                    .map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.role} — {d.shortName}
                      </option>
                    ))}
                </optgroup>
              ))}
            </select>
              <ChevronDown size={20} aria-hidden className="pointer-events-none absolute top-1/2 right-4 -translate-y-1/2 text-primary" />
            </div>
            <p className="mt-1.5 mb-5 flex items-center gap-1.5 text-sm text-muted">
              <Clock size={15} aria-hidden /> Приём {doctor.slotMinutes} минут, {formatPrice(doctor.price)}
            </p>

            <BookingSlotCalendar key={doctor.id} getSlots={getSlots} selected={selected} onSelect={(date, time) => setSelected({ date, time })} />

            <AnimatePresence initial={false}>
              {selected && (
                <motion.form
                  ref={formRef}
                  key="contacts"
                  noValidate
                  onSubmit={submit}
                  initial={reduced ? false : { opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 'auto' }}
                  exit={{ opacity: 0, height: 0 }}
                  transition={{ duration: 0.25, ease: [0.23, 1, 0.32, 1] }}
                  className="overflow-hidden"
                >
                  <div className="mt-6 border-t border-line pt-5">
                    <p className="mb-4 rounded-xl bg-primary-soft px-4 py-3 text-[0.9375rem] text-primary-strong">
                      <span className="font-semibold first-letter:uppercase">{when(selected.date, selected.time)}</span>, {doctor.shortName}
                    </p>
                    <div className="grid gap-4 sm:grid-cols-2">
                      <Field id={`${id}-name`} label="Как к вам обращаться" error={errors.name}>
                        <input
                          id={`${id}-name`}
                          name="name"
                          autoComplete="name"
                          className="field"
                          aria-invalid={!!errors.name}
                          aria-describedby={errors.name ? `${id}-name-err` : undefined}
                        />
                      </Field>
                      <Field id={`${id}-phone`} label="Телефон" error={errors.phone}>
                        <input
                          id={`${id}-phone`}
                          name="phone"
                          type="tel"
                          inputMode="tel"
                          autoComplete="tel"
                          placeholder="+7 900 000-00-00"
                          className="field"
                          aria-invalid={!!errors.phone}
                          aria-describedby={errors.phone ? `${id}-phone-err` : undefined}
                        />
                      </Field>
                    </div>
                    <label className="mt-4 flex items-start gap-3 text-[0.9375rem] text-muted">
                      <input
                        type="checkbox"
                        name="consent"
                        className="mt-1 size-5 shrink-0 accent-primary"
                        aria-invalid={!!errors.consent}
                        aria-describedby={errors.consent ? `${id}-consent-err` : undefined}
                      />
                      <span>Согласен на обработку персональных данных для записи на приём</span>
                    </label>
                    {errors.consent && (
                      <p id={`${id}-consent-err`} className="mt-1.5 text-sm font-medium text-danger">
                        {errors.consent}
                      </p>
                    )}
                    <button type="submit" disabled={sending} className="btn-primary mt-5 w-full disabled:opacity-80">
                      {sending ? (
                        <>
                          <LoaderCircle size={20} className="animate-spin" aria-hidden /> Записываем…
                        </>
                      ) : (
                        'Записаться'
                      )}
                    </button>
                  </div>
                </motion.form>
              )}
            </AnimatePresence>

            {!selected && (
              <p className="mt-5 flex items-center gap-2 text-[0.9375rem] text-muted">
                <Phone size={16} aria-hidden className="shrink-0" />
                <span>
                  Удобнее голосом?{' '}
                  <a href={clinic.phoneHref} className="font-medium text-primary underline underline-offset-4">
                    {clinic.phone}
                  </a>
                </span>
              </p>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function Field({ id, label, error, children }: { id: string; label: string; error?: string; children: ReactNode }) {
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block font-medium">
        {label}
      </label>
      {children}
      {error && (
        <p id={`${id}-err`} className="mt-1.5 text-sm font-medium text-danger">
          {error}
        </p>
      )}
    </div>
  );
}
