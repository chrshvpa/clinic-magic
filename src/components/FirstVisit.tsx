// «Как пройдёт первый приём»: при прокрутке рисуется кардиограмма,
// на каждом всплеске загорается очередной шаг.
import { useLayoutEffect, useRef } from 'react';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

const steps = [
  { title: 'Выберите время', text: 'На сайте или по телефону. Накануне администратор позвонит и напомнит.' },
  { title: 'Придите за 10 минут', text: 'Возьмите паспорт, для ребёнка — свидетельство о рождении. Захватите прошлые анализы, если есть.' },
  { title: 'Уйдите с планом', text: 'Врач объяснит диагноз и лечение. Заключение и назначения придут на почту в тот же день.' },
];

// Кардиограмма: ровная линия и комплекс QRS над центром каждой колонки (x = 200, 600, 1000)
function ecgPath() {
  let d = 'M0 60';
  for (const x of [200, 600, 1000]) {
    d += ` H${x - 46} q8 -10 16 0 H${x - 12} l6 6 l8 -52 l9 76 l7 -36 H${x + 26} q12 -16 24 0`;
  }
  return d + ' H1200';
}

export function FirstVisit() {
  const root = useRef<HTMLElement>(null);

  useLayoutEffect(() => {
    const el = root.current!;
    const mm = gsap.matchMedia();
    mm.add('(prefers-reduced-motion: no-preference)', () => {
      const path = el.querySelector<SVGPathElement>('.ecg-line')!;
      const len = path.getTotalLength();
      gsap.set(path, { strokeDasharray: len, strokeDashoffset: len });
      gsap.set('.ecg-step', { opacity: 0.25, y: 18 });
      gsap.set('.ecg-dot', { scale: 0.4, opacity: 0.3 });

      const tl = gsap.timeline({
        defaults: { ease: 'none' },
        scrollTrigger: { trigger: el, start: 'top 70%', end: 'bottom 75%', scrub: 0.8 },
      });
      tl.to(path, { strokeDashoffset: 0, duration: 1 }, 0);
      [0.14, 0.48, 0.82].forEach((at, i) => {
        tl.to(`.ecg-dot-${i}`, { scale: 1, opacity: 1, duration: 0.06, ease: 'back.out(3)' }, at);
        tl.to(`.ecg-step-${i}`, { opacity: 1, y: 0, duration: 0.12, ease: 'power2.out' }, at);
      });
    }, el);
    return () => mm.revert();
  }, []);

  return (
    <section ref={root} aria-labelledby="vizit" data-header="dark" className="relative overflow-hidden border-y border-line bg-[radial-gradient(ellipse_at_50%_0%,rgba(45,212,191,0.14),transparent_70%)] bg-black/20 py-16 text-white sm:py-24">
      <div className="container-page">
        <h2 id="vizit" className="max-w-[40rem] text-[2rem] leading-tight font-bold tracking-[-0.015em] text-white sm:text-[2.5rem]">
          Как пройдёт первый приём
        </h2>

        <div aria-hidden className="relative mt-10 h-24 md:mt-14">
          <svg viewBox="0 0 1200 120" preserveAspectRatio="none" className="absolute inset-0 size-full overflow-visible">
            <path d={ecgPath()} fill="none" stroke="rgba(255,255,255,0.14)" strokeWidth="2" vectorEffect="non-scaling-stroke" />
            <path
              className="ecg-line"
              d={ecgPath()}
              fill="none"
              stroke="#5eead4"
              strokeWidth="3"
              strokeLinecap="round"
              strokeLinejoin="round"
              vectorEffect="non-scaling-stroke"
              style={{ filter: 'drop-shadow(0 0 6px rgba(94,234,212,0.8))' }}
            />
          </svg>
          {[0, 1, 2].map((i) => (
            <span
              key={i}
              className={`ecg-dot ecg-dot-${i} absolute top-[11.7%] hidden size-4 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#5eead4] shadow-[0_0_0_6px_rgba(94,234,212,0.2),0_0_24px_rgba(94,234,212,0.9)] md:block`}
              style={{ left: `${(200 + i * 400) / 12}%` }}
            />
          ))}
        </div>

        <ol className="mt-6 grid gap-8 md:grid-cols-3 md:gap-0">
          {steps.map((s, i) => (
            <li key={s.title} className={`ecg-step ecg-step-${i} md:px-6 md:text-center`}>
              <span className="font-display text-4xl font-bold text-white/50 tabular-nums" aria-hidden>
                {i + 1}
              </span>
              <h3 className="mt-1 text-xl font-semibold text-white">{s.title}</h3>
              <p className="mx-auto mt-2 max-w-[22rem] text-white/85">{s.text}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
