import { useLayoutEffect, useMemo, useRef } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { doctors, experience, formatPrice, type Doctor } from '@/data/clinic';
import { nearestFree, nearestLabel } from '@/lib/schedule';
import { initials } from '@/components/BookingDialog';
import { scrollToY } from '@/lib/smoothScroll';
import { cn } from '@/lib/utils';

gsap.registerPlugin(ScrollTrigger);

const SPRING = { type: 'spring', stiffness: 260, damping: 32, mass: 0.9 } as const;
const pad2 = (n: number) => String(n).padStart(2, '0');

/**
 * Врачи — лента. На широком экране раздел встаёт под шапкой, и прокрутка вниз
 * везёт карточки вбок; на телефоне лента листается пальцем; при «уменьшить движение» — сетка.
 */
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
  const reduced = useReducedMotion();
  const pinRef = useRef<HTMLDivElement>(null);
  const trackRef = useRef<HTMLUListElement>(null);
  const barRef = useRef<HTMLSpanElement>(null);
  const countRef = useRef<HTMLSpanElement>(null);
  const stRef = useRef<ScrollTrigger | null>(null);

  useLayoutEffect(() => {
    if (reduced) return;
    const mm = gsap.matchMedia();
    mm.add('(min-width: 1024px)', () => {
      const track = trackRef.current!;
      const dist = () => Math.max(track.offsetWidth - document.documentElement.clientWidth, 0);
      const skew = gsap.quickTo(track, 'skewX', { duration: 0.6, ease: 'power3.out' });
      const tween = gsap.to(track, {
        x: () => -dist(),
        ease: 'none',
        scrollTrigger: {
          trigger: pinRef.current,
          start: 'top top',
          end: () => `+=${dist()}`,
          pin: true,
          scrub: true,
          invalidateOnRefresh: true,
          onUpdate: (self) => {
            if (barRef.current) barRef.current.style.transform = `scaleX(${self.progress})`;
            if (countRef.current) countRef.current.textContent = pad2(Math.round(self.progress * (doctors.length - 1)) + 1);
            // лента чуть наклоняется на скорости и выпрямляется, когда прокрутка стихает
            skew(gsap.utils.clamp(-6, 6, self.getVelocity() / -400));
          },
        },
      });
      stRef.current = tween.scrollTrigger ?? null;
      const settle = () => skew(0);
      ScrollTrigger.addEventListener('scrollEnd', settle);
      return () => {
        ScrollTrigger.removeEventListener('scrollEnd', settle);
        stRef.current = null;
      };
    });
    document.fonts?.ready.then(() => ScrollTrigger.refresh());
    return () => mm.revert();
  }, [reduced]);

  // Клавиатура: карточка, получившая фокус, должна оказаться на экране
  const onFocusCard = (e: React.FocusEvent<HTMLLIElement>) => {
    const st = stRef.current;
    const track = trackRef.current;
    if (!st || !track) return;
    const first = track.firstElementChild as HTMLElement;
    const travel = st.end - st.start;
    const shift = e.currentTarget.offsetLeft - first.offsetLeft;
    const p = Math.min(Math.max(shift / Math.max(travel, 1), 0), 1);
    const y = st.start + p * travel;
    if (Math.abs(window.scrollY - y) > 4) scrollToY(y);
  };

  return (
    <section aria-labelledby="vrachi" className={cn('overflow-x-clip py-16 sm:py-20', !reduced && 'lg:py-0')}>
      <div ref={pinRef} className={cn(!reduced && 'lg:flex lg:h-svh lg:flex-col lg:justify-center lg:pt-16')}>
        <div className="container-page mb-8 flex items-end justify-between gap-10 sm:mb-10">
          <div className="max-w-[40rem]">
            <h2 id="vrachi" className="text-[2rem] leading-tight font-bold tracking-[-0.015em] sm:text-[2.5rem]">
              Врачи
            </h2>
            <p className="mt-3 text-lg text-muted">Нажмите на врача — откроется его расписание. Ближайшее время обновляется вместе с записью.</p>
          </div>
          {!reduced && (
            <div aria-hidden className="hidden w-56 shrink-0 pb-2 lg:block">
              <p className="font-display text-sm font-semibold tracking-wide text-muted tabular-nums">
                <span ref={countRef} className="text-ink">01</span> / {pad2(doctors.length)}
              </p>
              <span className="mt-2 block h-0.5 overflow-hidden rounded-full bg-line">
                <span ref={barRef} className="block h-full origin-left scale-x-0 bg-primary" />
              </span>
            </div>
          )}
        </div>
        <ul
          ref={trackRef}
          className={cn(
            reduced
              ? 'container-page grid gap-x-8 gap-y-6 sm:grid-cols-2 lg:grid-cols-4'
              : [
                  // телефон и планшет: лента пальцем с «примагничиванием»
                  'flex snap-x snap-mandatory gap-5 overflow-x-auto overscroll-x-contain scroll-px-5 px-5 pb-6 [scrollbar-width:none] sm:scroll-px-8 sm:px-8',
                  // широкий экран: лента едет от прокрутки
                  'lg:w-max lg:snap-none lg:gap-7 lg:overflow-visible lg:pb-4 lg:will-change-transform',
                  'lg:pr-[max(2rem,calc((100vw-72rem)/2+2rem))] lg:pl-[max(2rem,calc((100vw-72rem)/2+2rem))]',
                ],
          )}
        >
          {doctors.map((d) => (
            <li key={d.id} onFocus={onFocusCard} className={cn('relative', !reduced && 'w-[min(19rem,82vw)] shrink-0 snap-start lg:w-[21rem]')}>
              {openId === d.id ? (
                // место держим, пока карточка в окне записи
                <div className="invisible h-full">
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
                  className="group block h-full w-full border border-line bg-surface text-left backdrop-blur-md shadow-[0_1px_2px_rgba(15,59,56,0.04)] transition-shadow duration-300 hover:shadow-[0_18px_40px_-22px_rgba(15,59,56,0.45)]"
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
        <span className="btn-quiet w-full group-hover:border-primary group-hover:bg-primary group-hover:text-on-primary">Записаться</span>
      </span>
    </div>
  );
}
