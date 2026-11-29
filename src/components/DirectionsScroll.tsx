// Закреплённая сцена «С чем к нам приходят»: при прокрутке частицы перетекают
// из одной иконки направления в другую, слева синхронно меняется текст.
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { directions, formatPrice, services, type DirectionId } from '@/data/clinic';
import { cn } from '@/lib/utils';

gsap.registerPlugin(ScrollTrigger);

const N = directions.length;

export const priceHint = (dir: DirectionId) => {
  const list = services.filter((s) => s.direction === dir);
  const visits = list.filter((s) => s.name.includes('первичный'));
  const pool = visits.length ? visits : list;
  return `${visits.length ? 'приём от' : 'от'} ${formatPrice(Math.min(...pool.map((s) => s.price)))}`;
};

async function loadIcons() {
  const { directionIcons } = await import('@/lib/directionIcons');
  return directions.map((d) => directionIcons[d.id] as unknown as [string, Record<string, string | number>][]);
}

export function DirectionsScroll({ onPick }: { onPick: (dir: DirectionId) => void }) {
  const sectionRef = useRef<HTMLElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const sceneRef = useRef<import('./fx/ParticleScene').ParticleScene | null>(null);
  const scrollState = useRef({ progress: 0, enter: 0 });
  const [active, setActive] = useState(0);

  // Скролл → прогресс сцены и активный пункт
  useLayoutEffect(() => {
    const section = sectionRef.current!;
    const ctx = gsap.context(() => {
      ScrollTrigger.create({
        trigger: section,
        start: 'top 72px',
        end: 'bottom bottom',
        onUpdate: (self) => {
          scrollState.current.progress = self.progress;
          sceneRef.current?.setScroll(self.progress, scrollState.current.enter);
          setActive(Math.min(N - 1, Math.round(self.progress * (N - 1))));
        },
      });
      ScrollTrigger.create({
        trigger: section,
        start: 'top 85%',
        end: 'top 72px',
        onUpdate: (self) => {
          scrollState.current.enter = self.progress;
          sceneRef.current?.setScroll(scrollState.current.progress, self.progress);
        },
      });
    }, section);
    document.fonts?.ready.then(() => ScrollTrigger.refresh());
    return () => ctx.revert();
  }, []);

  // Ленивая загрузка three.js, когда секция близко
  useEffect(() => {
    const section = sectionRef.current!;
    let disposed = false;
    let visible = false;
    const io = new IntersectionObserver(
      async ([entry]) => {
        visible = entry.isIntersecting;
        if (visible && !sceneRef.current) {
          try {
            const [{ ParticleScene }, { iconToPoints, scatterPoints }, icons] = await Promise.all([
              import('./fx/ParticleScene'),
              import('@/lib/iconPoints'),
              loadIcons(),
            ]);
            if (disposed || !canvasRef.current) return;
            const count = window.innerWidth < 768 ? 5200 : 9000;
            const shapes = await Promise.all(icons.map((icon) => iconToPoints(icon, count)));
            if (disposed || !canvasRef.current) return;
            const scene = new ParticleScene(canvasRef.current, shapes, scatterPoints(count));
            scene.setScroll(scrollState.current.progress, scrollState.current.enter);
            sceneRef.current = scene;
          } catch {
            return; // без WebGL секция остаётся текстовой
          }
        }
        if (visible) sceneRef.current?.play();
        else sceneRef.current?.pause();
      },
      { rootMargin: '600px 0px' },
    );
    io.observe(section);
    return () => {
      disposed = true;
      io.disconnect();
      sceneRef.current?.dispose();
      sceneRef.current = null;
    };
  }, []);

  const jumpTo = (i: number) => {
    const section = sectionRef.current!;
    const top = section.getBoundingClientRect().top + window.scrollY - 72;
    const span = section.offsetHeight - (window.innerHeight - 72);
    window.scrollTo({ top: top + (span * i) / (N - 1) + 2, behavior: 'smooth' });
  };

  const dir = directions[active];

  return (
    <section
      ref={sectionRef}
      aria-labelledby="napravleniya"
      className="relative bg-[#0a2624] text-white"
      style={{ height: `calc(${N * 70}vh + 100vh)` }}
    >
      <div className="sticky top-[4.5rem] h-[calc(100svh-4.5rem)] overflow-hidden">
        {/* мягкое свечение за фигурой */}
        <div aria-hidden className="absolute inset-0 bg-[radial-gradient(60%_55%_at_72%_50%,rgba(45,212,191,0.16),transparent_70%)] max-md:bg-[radial-gradient(70%_40%_at_50%_28%,rgba(45,212,191,0.18),transparent_70%)]" />
        <canvas ref={canvasRef} aria-hidden className="absolute inset-0 size-full" />

        <div className="container-page relative flex h-full flex-col justify-end pb-8 md:justify-center md:pb-0">
          <div className="max-w-[30rem]">
            <h2 id="napravleniya" className="text-[2rem] leading-tight font-bold tracking-[-0.015em] text-white sm:text-[2.5rem]">
              С чем к нам приходят
            </h2>
            <p className="mt-2 text-white/70">Семь направлений в одном здании. Прокрутите, чтобы посмотреть все.</p>

            {/* Десктоп: весь список, активный пункт раскрыт */}
            <ol className="mt-8 hidden md:block">
              {directions.map((d, i) => (
                <li key={d.id} className="border-t border-white/10 last:border-b">
                  <button
                    type="button"
                    onClick={() => jumpTo(i)}
                    aria-current={i === active ? 'step' : undefined}
                    className={cn(
                      'flex w-full items-baseline justify-between gap-4 py-2.5 text-left font-display text-lg font-semibold transition-colors duration-300',
                      i === active ? 'text-white' : 'text-white/40 hover:text-white/75',
                    )}
                  >
                    <span>{d.name}</span>
                    <span className={cn('text-[0.9375rem] font-normal tabular-nums transition-opacity duration-300', i === active ? 'opacity-80' : 'opacity-0')}>
                      {priceHint(d.id)}
                    </span>
                  </button>
                  <div className={cn('grid transition-[grid-template-rows] duration-500 ease-[cubic-bezier(0.23,1,0.32,1)]', i === active ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]')}>
                    <div className="overflow-hidden" inert={i !== active}>
                      <p className="pb-2 text-white/75">{d.about}</p>
                      <button type="button" onClick={() => onPick(d.id)} className="btn mb-4 min-h-11 bg-white px-4 text-[0.9375rem] text-ink hover:bg-[#ccfbf1]">
                        Выбрать врача и время
                      </button>
                    </div>
                  </div>
                </li>
              ))}
            </ol>

            {/* Телефон: только активное направление */}
            <div className="mt-6 md:hidden" aria-live="polite">
              <p className="text-sm text-white/60 tabular-nums">
                {active + 1} из {N}
              </p>
              <p className="mt-1 font-display text-2xl font-semibold">{dir.name}</p>
              <p className="mt-1 text-white/75">{dir.about}</p>
              <p className="mt-1 text-[0.9375rem] text-white/60">{priceHint(dir.id)}</p>
              <button type="button" onClick={() => onPick(dir.id)} className="btn mt-4 w-full bg-white text-ink hover:bg-[#ccfbf1]">
                Выбрать врача и время
              </button>
            </div>
          </div>

          {/* Прогресс по направлениям */}
          <div aria-hidden className="absolute right-5 bottom-8 hidden gap-1.5 md:flex sm:right-8">
            {directions.map((d, i) => (
              <span key={d.id} className={cn('h-1 rounded-full transition-all duration-500', i === active ? 'w-8 bg-[#5eead4]' : 'w-3 bg-white/20')} />
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
