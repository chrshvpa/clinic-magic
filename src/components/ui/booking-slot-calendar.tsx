// Основа — «Booking Slot Calendar» (21st.dev, @bidyut10), адаптирован:
// русская локаль, неделя с понедельника, слоты из расписания врача, выходные дни,
// цели нажатия 44px, подписи для скринридеров и токены дизайн-системы клиники.
import { forwardRef, useMemo, useState, type ComponentPropsWithoutRef } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { Slot } from '@/lib/schedule';

function startOfDay(date: Date) {
  const copy = new Date(date);
  copy.setHours(0, 0, 0, 0);
  return copy;
}
function startOfWeek(date: Date) {
  const copy = startOfDay(date);
  const shift = (copy.getDay() + 6) % 7; // понедельник — первый день
  copy.setDate(copy.getDate() - shift);
  return copy;
}
function addDays(date: Date, days: number) {
  const copy = new Date(date);
  copy.setDate(copy.getDate() + days);
  return copy;
}
const isSameDate = (a: Date, b: Date) =>
  a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
const isBeforeDay = (a: Date, b: Date) => startOfDay(a).getTime() < startOfDay(b).getTime();

export type BookingSlotCalendarProps = Readonly<
  {
    getSlots: (date: Date) => Slot[];
    selected?: { date: Date; time: string } | null;
    onSelect?: (date: Date, time: string) => void;
    /** Сколько недель вперёд можно листать */
    weeksAhead?: number;
  } & Omit<ComponentPropsWithoutRef<'div'>, 'onSelect'>
>;

export const BookingSlotCalendar = forwardRef<HTMLDivElement, BookingSlotCalendarProps>(
  ({ className, getSlots, selected, onSelect, weeksAhead = 2, ...props }, ref) => {
    const today = useMemo(() => startOfDay(new Date()), []);
    const lastDay = useMemo(() => addDays(startOfWeek(today), weeksAhead * 7 + 6), [today, weeksAhead]);

    const firstOpenDay = useMemo(() => {
      for (let i = 0; i < weeksAhead * 7 + 7; i++) {
        const d = addDays(today, i);
        if (getSlots(d).some((s) => !s.taken)) return d;
      }
      return today;
    }, [getSlots, today, weeksAhead]);

    const [selectedDay, setSelectedDay] = useState(() => selected?.date ?? firstOpenDay);
    const [weekStart, setWeekStart] = useState(() => startOfWeek(selectedDay));
    const [slideDirection, setSlideDirection] = useState(0);

    const days = useMemo(() => Array.from({ length: 7 }, (_, i) => addDays(weekStart, i)), [weekStart]);
    const canGoPrev = !isBeforeDay(addDays(weekStart, -1), today);
    const canGoNext = isBeforeDay(addDays(weekStart, 7), lastDay) || isSameDate(addDays(weekStart, 7), lastDay);

    const monthLabel = days[3].toLocaleDateString('ru-RU', { month: 'long', year: 'numeric' });
    const dayLabel = selectedDay.toLocaleDateString('ru-RU', { weekday: 'long', day: 'numeric', month: 'long' });
    const slots = getSlots(selectedDay);
    const freeCount = slots.filter((s) => !s.taken).length;

    const pickDay = (date: Date) => {
      if (isBeforeDay(date, today)) return;
      setSelectedDay(startOfDay(date));
    };
    const shiftWeek = (dir: 1 | -1) => {
      if (dir === -1 && !canGoPrev) return;
      if (dir === 1 && !canGoNext) return;
      setSlideDirection(dir);
      setWeekStart((prev) => addDays(prev, dir * 7));
    };

    const navBtn =
      'flex size-11 items-center justify-center rounded-full transition-colors duration-150 disabled:cursor-not-allowed disabled:text-line enabled:text-muted enabled:hover:bg-primary-soft enabled:hover:text-primary-strong';

    return (
      <div ref={ref} data-slot="booking-slot-calendar" className={cn('select-none', className)} {...props}>
        {/* Месяц и листание недель */}
        <div className="mb-2 flex items-center justify-between">
          <p className="font-display text-[0.9375rem] font-semibold first-letter:uppercase" aria-live="polite">
            {monthLabel}
          </p>
          <div className="flex items-center">
            <button type="button" aria-label="Предыдущая неделя" disabled={!canGoPrev} onClick={() => shiftWeek(-1)} className={navBtn}>
              <ChevronLeft size={20} aria-hidden />
            </button>
            <button type="button" aria-label="Следующая неделя" disabled={!canGoNext} onClick={() => shiftWeek(1)} className={navBtn}>
              <ChevronRight size={20} aria-hidden />
            </button>
          </div>
        </div>

        {/* Полоса недели */}
        <div
          key={weekStart.toISOString()}
          role="group"
          aria-label="Выбор дня"
          className={cn(
            'mb-4 grid grid-cols-7 gap-0.5 opacity-100 transition-all duration-300 ease-[cubic-bezier(0.25,0.46,0.45,0.94)] starting:opacity-0',
            slideDirection >= 0 ? 'starting:translate-x-2' : 'starting:-translate-x-2',
          )}
        >
          {days.map((date) => {
            const active = isSameDate(date, selectedDay);
            const isToday = isSameDate(date, today);
            const past = isBeforeDay(date, today) || isBeforeDay(lastDay, date);
            const daySlots = past ? [] : getSlots(date);
            const off = daySlots.length === 0;
            const hasFree = daySlots.some((s) => !s.taken);
            const full = date.toLocaleDateString('ru-RU', { weekday: 'long', day: 'numeric', month: 'long' });
            return (
              <button
                key={date.toISOString()}
                type="button"
                aria-pressed={active}
                aria-label={`${full}${isToday ? ', сегодня' : ''}${off ? ', приёма нет' : hasFree ? ', есть свободное время' : ', всё занято'}`}
                disabled={past}
                onClick={() => pickDay(date)}
                className="group flex flex-col items-center gap-1 rounded-xl py-1 outline-none focus-visible:outline-3 focus-visible:outline-primary disabled:cursor-not-allowed"
              >
                <span className={cn('text-xs', past ? 'text-edge/70' : 'text-muted')}>
                  {date.toLocaleDateString('ru-RU', { weekday: 'short' })}
                </span>
                <span
                  className={cn(
                    'flex size-10 items-center justify-center rounded-full text-[0.9375rem] font-medium tabular-nums transition-colors duration-150',
                    past && 'text-edge/70',
                    !past && active && 'bg-primary font-semibold text-on-primary',
                    !past && !active && isToday && 'bg-primary-soft font-semibold text-primary-strong',
                    !past && !active && !isToday && 'text-ink group-hover:bg-primary-soft',
                    !past && !active && off && 'text-muted',
                  )}
                >
                  {date.getDate()}
                </span>
                {/* Точка «есть свободное время» — дублируется в aria-label, цвет не единственный признак */}
                <span
                  aria-hidden
                  className={cn('size-1.5 rounded-full', !past && hasFree ? 'bg-free' : 'bg-transparent')}
                />
              </button>
            );
          })}
        </div>

        {/* Выбранный день */}
        <p key={dayLabel} className="mb-2.5 text-[0.9375rem] text-muted opacity-100 transition-opacity duration-300 starting:opacity-0">
          <span className="font-medium text-ink first-letter:uppercase">{dayLabel}</span>
          {slots.length > 0 && (
            <>
              {', '}
              {freeCount > 0 ? `свободно ${freeCount}` : 'всё занято'}
            </>
          )}
        </p>

        {slots.length === 0 ? (
          <p className="rounded-xl bg-page px-4 py-5 text-[0.9375rem] text-muted">
            В этот день врач не принимает. Выберите день с зелёной точкой.
          </p>
        ) : (
          <div
            key={`${selectedDay.toISOString()}-slots`}
            role="group"
            aria-label="Свободное время"
            className="grid grid-cols-3 gap-2 opacity-100 transition-all duration-300 ease-[cubic-bezier(0.25,0.46,0.45,0.94)] starting:translate-y-1 starting:opacity-0 sm:grid-cols-4"
          >
            {slots.map((slot) => {
              const active = !!selected && isSameDate(selected.date, selectedDay) && selected.time === slot.time;
              return (
                <button
                  key={slot.time}
                  type="button"
                  disabled={slot.taken}
                  aria-pressed={active}
                  aria-label={`${slot.time}${slot.taken ? ', занято' : ''}`}
                  onClick={() => onSelect?.(selectedDay, slot.time)}
                  className={cn(
                    'h-11 rounded-lg text-[0.9375rem] font-medium tabular-nums transition-colors duration-150',
                    slot.taken && 'cursor-not-allowed bg-page text-edge line-through',
                    !slot.taken && active && 'bg-primary text-on-primary',
                    !slot.taken && !active && 'border border-line bg-surface text-ink hover:border-primary hover:bg-primary-soft',
                  )}
                >
                  {slot.time}
                </button>
              );
            })}
          </div>
        )}
      </div>
    );
  },
);

BookingSlotCalendar.displayName = 'BookingSlotCalendar';
export default BookingSlotCalendar;
