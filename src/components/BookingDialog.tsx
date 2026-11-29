// Окно записи. Если открыто из карточки врача — карточка «перетекает» в окно (общий layoutId).
import { useEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';
import { X } from 'lucide-react';
import { BookingWidget } from '@/components/BookingWidget';
import { experience, formatPrice, getDoctor } from '@/data/clinic';
import { nearestFree, nearestLabel } from '@/lib/schedule';
import { lockScroll } from '@/lib/smoothScroll';

export interface DialogState {
  doctorId: string;
  /** true — открыто из карточки врача, анимируем перелёт */
  morph: boolean;
}

export const initials = (name: string) =>
  name
    .split(' ')
    .slice(0, 2)
    .map((w) => w[0])
    .join('');

const SPRING = { type: 'spring', stiffness: 260, damping: 32, mass: 0.9 } as const;

export function BookingDialog({
  state,
  onClose,
  booked,
  onBooked,
}: {
  state: DialogState;
  onClose: () => void;
  booked: ReadonlySet<string>;
  onBooked: (key: string) => void;
}) {
  const [doctorId, setDoctorId] = useState(state.doctorId);
  const doctor = getDoctor(doctorId);
  const panelRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const next = nearestFree(doctor, booked);
  // перелёт — только пока выбран тот врач, из чьей карточки открыли окно
  const morphId = state.morph && doctorId === state.doctorId ? state.doctorId : null;

  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    const html = document.documentElement;
    const prevOverflow = html.style.overflow;
    html.style.overflow = 'hidden';
    lockScroll(true);
    const t = setTimeout(() => closeRef.current?.focus({ preventScroll: true }), 50);

    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
        return;
      }
      if (e.key !== 'Tab' || !panelRef.current) return;
      const items = panelRef.current.querySelectorAll<HTMLElement>(
        'button:not([disabled]), a[href], input:not([disabled]), select, textarea, [tabindex]:not([tabindex="-1"])',
      );
      if (!items.length) return;
      const first = items[0];
      const last = items[items.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    };
    document.addEventListener('keydown', onKey);
    return () => {
      clearTimeout(t);
      document.removeEventListener('keydown', onKey);
      html.style.overflow = prevOverflow;
      lockScroll(false);
      opener?.focus({ preventScroll: true });
    };
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-6">
      <motion.div
        aria-hidden
        className="absolute inset-0 bg-[#062220]/55 backdrop-blur-[3px]"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.25 }}
        onClick={onClose}
      />
      <motion.div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="dialog-title"
        layoutId={morphId ? `card-${morphId}` : undefined}
        initial={morphId ? undefined : { opacity: 0, y: 40, scale: 0.97 }}
        animate={morphId ? undefined : { opacity: 1, y: 0, scale: 1 }}
        exit={morphId ? undefined : { opacity: 0, y: 30, scale: 0.97 }}
        transition={SPRING}
        style={{ borderRadius: 28 }}
        data-lenis-prevent
        className="relative grid max-h-[94svh] w-full max-w-4xl overflow-y-auto overscroll-contain bg-surface-solid ring-1 ring-line shadow-[0_30px_80px_-20px_rgba(6,34,32,0.55)] max-sm:rounded-b-none md:grid-cols-[17rem_minmax(0,1fr)]"
      >
        <motion.aside
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.12, duration: 0.3 }}
          className="border-line bg-[radial-gradient(120%_80%_at_0%_0%,rgba(45,212,191,0.22),transparent_60%),linear-gradient(165deg,rgba(94,234,212,0.08),rgba(4,21,20,0.4))] p-6 max-md:border-b md:border-r md:p-7"
        >
          <motion.span
            layoutId={morphId ? `avatar-${morphId}` : undefined}
            transition={SPRING}
            className="flex size-20 items-center justify-center rounded-full bg-surface font-display text-2xl font-bold text-primary-strong shadow-sm md:size-24 md:text-3xl"
            aria-hidden
          >
            {initials(doctor.name)}
          </motion.span>
          <p className="mt-4 text-[0.9375rem] font-medium text-primary">{doctor.role}</p>
          <h2 id="dialog-title" className="mt-1 text-xl leading-snug font-semibold md:text-2xl">
            {doctor.name}
          </h2>
          <p className="mt-2 text-[0.9375rem] text-muted">
            Стаж {experience(doctor)}. {doctor.note}
          </p>
          <dl className="mt-5 grid grid-cols-2 gap-3 text-[0.9375rem] md:grid-cols-1">
            <div>
              <dt className="text-muted">Приём</dt>
              <dd className="font-semibold">
                {formatPrice(doctor.price)}, {doctor.slotMinutes} мин
              </dd>
            </div>
            <div>
              <dt className="text-muted">Ближайшее время</dt>
              <dd className="font-semibold">{next ? nearestLabel(next.date, next.time) : 'нет на две недели'}</dd>
            </div>
          </dl>
        </motion.aside>

        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.18, duration: 0.35, ease: [0.23, 1, 0.32, 1] }}
          className="p-5 sm:p-7"
        >
          <BookingWidget bare doctorId={doctorId} onDoctorChange={setDoctorId} booked={booked} onBooked={onBooked} />
        </motion.div>

        <button
          ref={closeRef}
          type="button"
          onClick={onClose}
          aria-label="Закрыть запись"
          className="absolute top-3 right-3 flex size-11 items-center justify-center rounded-full bg-surface/80 text-ink backdrop-blur hover:bg-primary-soft"
        >
          <X size={22} aria-hidden />
        </button>
      </motion.div>
    </div>
  );
}
