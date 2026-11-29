import { useMemo } from 'react';
import { motion } from 'motion/react';
import { doctors, experience, formatPrice, type Doctor } from '@/data/clinic';
import { nearestFree, nearestLabel } from '@/lib/schedule';
import { initials } from '@/components/BookingDialog';
import { cn } from '@/lib/utils';

const SPRING = { type: 'spring', stiffness: 260, damping: 32, mass: 0.9 } as const;

export function Doctors({
  booked,
  openId,
  onOpen,
}: {
  booked: ReadonlySet<string>;
  /** Врач, чья карточка сейчас «улетела» в окно записи */
  openId: string | null;
  onOpen: (id: string) => void;
}) {
  const now = useMemo(() => new Date(), []);
  return (
    <section aria-labelledby="vrachi" className="py-16 sm:py-20">
      <div className="container-page">
        <div className="mb-8 max-w-[40rem] sm:mb-10">
          <h2 id="vrachi" className="text-[2rem] leading-tight font-bold tracking-[-0.015em] sm:text-[2.5rem]">
            Врачи
          </h2>
          <p className="mt-3 text-lg text-muted">Нажмите на врача — откроется его расписание. Ближайшее время обновляется вместе с записью.</p>
        </div>
        <ul className="grid gap-x-8 gap-y-6 sm:grid-cols-2 lg:grid-cols-4">
          {doctors.map((d) => (
            <li key={d.id} className="relative">
              {openId === d.id ? (
                // место держим, пока карточка в окне записи
                <div className="invisible">
                  <Card d={d} next={nearestFree(d, booked, now)} now={now} />
                </div>
              ) : (
                <motion.button
                  type="button"
                  layoutId={`card-${d.id}`}
                  transition={SPRING}
                  style={{ borderRadius: 16 }}
                  onClick={() => onOpen(d.id)}
                  aria-label={`${d.name}, ${d.role.toLowerCase()}. Открыть расписание и записаться`}
                  whileHover={{ y: -4 }}
                  whileTap={{ scale: 0.98 }}
                  className="group block h-full w-full border border-line bg-surface text-left shadow-[0_1px_2px_rgba(15,59,56,0.04)] transition-shadow duration-300 hover:shadow-[0_18px_40px_-22px_rgba(15,59,56,0.45)]"
                >
                  <Card d={d} next={nearestFree(d, booked, now)} now={now} animated />
                </motion.button>
              )}
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

function Card({
  d,
  next,
  now,
  animated = false,
}: {
  d: Doctor;
  next: { date: Date; time: string } | null;
  now: Date;
  animated?: boolean;
}) {
  return (
    <div className="flex h-full flex-col p-5">
      <div className="mb-3 flex items-center gap-3">
        <motion.span
          layoutId={animated ? `avatar-${d.id}` : undefined}
          transition={SPRING}
          aria-hidden
          className="flex size-14 shrink-0 items-center justify-center rounded-full bg-primary-soft font-display text-lg font-bold text-primary-strong"
        >
          {initials(d.name)}
        </motion.span>
        <p className="text-[0.9375rem] leading-snug font-medium text-primary">
          {d.role}
          <br />
          <span className="font-normal text-muted">
            стаж {experience(d)}, приём {formatPrice(d.price)}
          </span>
        </p>
      </div>
      <p className="font-display text-lg leading-snug font-semibold text-ink">{d.name}</p>
      <p className="mt-2 text-[0.9375rem] text-muted">{d.note}</p>
      <p className="mt-3 flex items-start gap-2 text-[0.9375rem] text-ink">
        <span className={cn('mt-[0.55rem] size-2 shrink-0 rounded-full', next ? 'bg-free' : 'bg-edge')} aria-hidden />
        {next ? <span>Ближайшее: {nearestLabel(next.date, next.time, now)}</span> : <span className="text-muted">Нет окон на две недели</span>}
      </p>
      <span className="mt-auto pt-4">
        <span className="btn-quiet w-full group-hover:border-primary group-hover:bg-primary group-hover:text-white">Записаться</span>
      </span>
    </div>
  );
}
