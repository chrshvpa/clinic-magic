// «Что вас беспокоит?» — стеклянное тело, камера перелетает между органами по скроллу.
// Клик по органу или пункту списка — переход к нужному направлению и врачу.
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { AlertTriangle } from 'lucide-react';
import { doctors, getDirection, priceHint, type DirectionId } from '@/data/clinic';
import { nearestFree, nearestLabel } from '@/lib/schedule';
import { initials } from '@/components/BookingDialog';
import { cn } from '@/lib/utils';
import { scrollToY } from '@/lib/smoothScroll';
import type { BodyScene, Stop } from './body/BodyScene';
import type { LeafBridge } from './body/LeafBridge';

gsap.registerPlugin(ScrollTrigger);

interface Area {
  label: string;
  direction: DirectionId;
  text: string;
  warn?: string;
  stop: Stop;
}

const INTRO: Stop = { target: [0, 0.92, 0.05], dist: 3.5, az: 0.0, el: 0.04, glow: { brain: 0.22, spine: 0.1, ent: 0.2, lungs: 0.18, heart: 0.35, belly: 0.18, pelvis: 0.2 } };

const AREAS: Area[] = [
  {
    label: 'Голова и спина',
    direction: 'neurology',
    text: 'Частые головные боли, боль в шее и спине, онемение рук, плохой сон.',
    stop: { target: [0, 1.42, 0.05], dist: 1.55, az: -0.6, el: 0.12, glow: { brain: 1, spine: 1 }, ring: { y: 1.64, r: 0.125 } },
  },
  {
    label: 'Ухо, горло, нос',
    direction: 'ent',
    text: 'Боль в горле и ухе, заложенный нос, храп. Принимаем взрослых и детей с трёх лет.',
    stop: { target: [0, 1.53, 0.05], dist: 0.85, az: 0.95, el: 0.14, glow: { ent: 1 }, ring: { y: 1.45, r: 0.075 } },
  },
  {
    label: 'Кашель и температура',
    direction: 'therapy',
    text: 'Простуда, кашель, давление, больничный и справки. Не знаете, к кому идти, — начните с терапевта.',
    stop: { target: [0, 1.27, 0.05], dist: 1.55, az: -0.3, el: 0.16, glow: { lungs: 1 }, ring: { y: 1.27, r: 0.21 } },
  },
  {
    label: 'Сердце и давление',
    direction: 'cardiology',
    text: 'Боль и тяжесть в груди при нагрузке, перебои в сердце, подбор таблеток от давления.',
    warn: 'Сильная боль в груди прямо сейчас — звоните 103.',
    stop: { target: [0.024, 1.265, 0.05], dist: 0.85, az: 0.32, el: 0.14, glow: { heart: 1, lungs: 0.12 }, ring: { y: 1.265, r: 0.2 } },
  },
  {
    label: 'Живот',
    direction: 'ultrasound',
    text: 'Боль и тяжесть в животе. Начнём с УЗИ брюшной полости — заключение сразу после исследования.',
    stop: { target: [0, 1.04, 0.05], dist: 1.15, az: -0.32, el: 0.18, glow: { belly: 1 }, ring: { y: 1.06, r: 0.18 } },
  },
  {
    label: 'Женское здоровье',
    direction: 'gynecology',
    text: 'Ежегодный осмотр, планирование и ведение беременности с первого триместра.',
    stop: { target: [0, 0.9, 0.05], dist: 1.0, az: 0.35, el: -0.12, glow: { pelvis: 1 }, ring: { y: 0.89, r: 0.19 } },
  },
  {
    label: 'Если болеет ребёнок',
    direction: 'pediatrics',
    text: 'Педиатр принимает детей с рождения: осмотры, прививки, справки в сад и школу.',
    stop: { target: [0.3, 0.78, 0], dist: 3.0, az: 0.05, el: 0.04, glow: {}, child: 1 },
  },
];

const STOPS = [INTRO, ...AREAS.map((a) => a.stop)];
const N = STOPS.length;

// Размеры сжатых моделей — на случай, если сервер не сообщит длину ответа
const MODEL_BYTES = { adult: 1_092_832, child: 368_368 };

async function loadModels(onProgress: (p: number) => void) {
  const [{ GLTFLoader }, { MeshoptDecoder }] = await Promise.all([
    import('three/examples/jsm/loaders/GLTFLoader.js'),
    import('three/examples/jsm/libs/meshopt_decoder.module.js'),
  ]);
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  const base = import.meta.env.BASE_URL;
  const loaded = { adult: 0, child: 0 };
  const total = { ...MODEL_BYTES };
  const load = (k: 'adult' | 'child') =>
    loader.loadAsync(`${base}models/${k}.glb`, (e) => {
      loaded[k] = e.loaded;
      if (e.total) total[k] = e.total;
      onProgress(Math.min((loaded.adult + loaded.child) / (total.adult + total.child), 1));
    });
  const [adult, child] = await Promise.all([load('adult'), load('child')]);
  return { adult: adult.scene, child: child.scene };
}

export function BodyScroll({ booked, onBook }: { booked: ReadonlySet<string>; onBook: (doctorId: string) => void }) {
  const sectionRef = useRef<HTMLElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const sceneRef = useRef<BodyScene | null>(null);
  const progressRef = useRef(0);
  const bridgeCanvasRef = useRef<HTMLCanvasElement>(null);
  /** пересчитать перелёт листа → фигуры (после загрузки сцены и изменения размеров) */
  const syncBridgeRef = useRef(() => {});
  const [stop, setStop] = useState(0);
  const [state, setState] = useState<'idle' | 'loading' | 'building' | 'ready' | 'failed'>('idle');
  const [loadPct, setLoadPct] = useState(0);
  const [hover, setHover] = useState<{ stop: number; x: number; y: number } | null>(null);
  const now = useMemo(() => new Date(), []);

  useLayoutEffect(() => {
    const section = sectionRef.current!;
    const ctx = gsap.context(() => {
      ScrollTrigger.create({
        trigger: section,
        start: 'top 72px',
        end: 'bottom bottom',
        onUpdate: (self) => {
          progressRef.current = self.progress;
          sceneRef.current?.setProgress(self.progress);
          setStop(Math.min(N - 1, Math.round(self.progress * (N - 1))));
        },
      });
    }, section);
    document.fonts?.ready.then(() => ScrollTrigger.refresh());
    return () => ctx.revert();
  }, []);

  const jumpTo = (i: number) => {
    const section = sectionRef.current!;
    const top = section.getBoundingClientRect().top + window.scrollY - 72;
    const span = section.offsetHeight - (window.innerHeight - 72);
    scrollToY(top + (span * i) / (N - 1) + 2);
  };
  const jumpRef = useRef(jumpTo);
  jumpRef.current = jumpTo;

  // Лист из точек на первом экране и его перелёт в фигуру при прокрутке
  useEffect(() => {
    const section = sectionRef.current!;
    const count = window.innerWidth < 768 ? 2600 : 6500;
    let bridge: LeafBridge | null = null;
    let disposed = false;
    const layoutLeaf = () => {
      if (!bridge) return;
      const card = document.getElementById('zapis');
      const h1 = document.querySelector('#top h1');
      const sy = window.scrollY;
      if (window.innerWidth >= 1024 && card) {
        // крупный лист за карточкой записи: выглядывает между колонками, сверху и снизу
        const r = card.getBoundingClientRect();
        bridge.setLeaf({ cx: r.left - r.width * 0.04, cy: r.top + sy + r.height * 0.5, size: r.height * 1.2, rot: 0.32, alpha: 0.6 });
      } else if (h1) {
        const r = h1.getBoundingClientRect();
        bridge.setLeaf({ cx: window.innerWidth * 0.8, cy: r.top + sy + r.height * 0.45, size: Math.min(340, window.innerWidth * 0.85), rot: 0.4, alpha: 0.32 });
      }
    };
    const layoutBody = () => {
      const canvas = canvasRef.current;
      if (!bridge || !canvas) return;
      const scene = sceneRef.current;
      if (scene) {
        const { xy, rgb } = scene.projectIntro(count);
        bridge.setBody(xy, rgb);
      } else bridge.setBodyFallback(canvas.clientWidth, canvas.clientHeight, canvas.clientWidth / canvas.clientHeight > 1.05);
    };
    const sync = () => {
      const docTop = section.getBoundingClientRect().top + window.scrollY;
      // 0 — страница в самом верху, 1 — раздел с телом встал на место
      const t = Math.min(Math.max(window.scrollY / Math.max(docTop - 72, 1), 0), 1);
      const a = Math.min(Math.max((t - 0.8) / 0.2, 0), 1);
      sceneRef.current?.setAssemble(a * a * (3 - 2 * a));
      bridge?.update(window.scrollY, canvasRef.current!.getBoundingClientRect().top, t);
    };
    const relayout = () => {
      layoutLeaf();
      layoutBody();
      sync();
    };
    syncBridgeRef.current = () => {
      layoutBody();
      sync();
    };
    const onResize = () => requestAnimationFrame(relayout);
    import('./body/LeafBridge').then(({ LeafBridge }) => {
      if (disposed || !bridgeCanvasRef.current) return;
      bridge = new LeafBridge(bridgeCanvasRef.current, count);
      relayout();
    });
    // карточка записи въезжает с анимацией — перемерить, когда она встанет
    const late = setTimeout(relayout, 1400);
    document.fonts?.ready.then(onResize);
    window.addEventListener('scroll', sync, { passive: true });
    window.addEventListener('resize', onResize);
    return () => {
      disposed = true;
      clearTimeout(late);
      window.removeEventListener('scroll', sync);
      window.removeEventListener('resize', onResize);
      bridge?.dispose();
      syncBridgeRef.current = () => {};
    };
  }, []);

  useEffect(() => {
    const section = sectionRef.current!;
    let disposed = false;
    let visible = false;
    let started = false;
    const io = new IntersectionObserver(
      async ([entry]) => {
        visible = entry.isIntersecting;
        if (visible && !started) {
          started = true;
          setState('loading');
          try {
            const low = window.innerWidth < 768 || (navigator.hardwareConcurrency ?? 8) <= 4;
            const [{ BodyScene }, { adult, child }] = await Promise.all([import('./body/BodyScene'), loadModels(setLoadPct)]);
            if (disposed || !canvasRef.current) return;
            // сборка облаков точек занимает мгновение — сначала показать «собираем»
            setState('building');
            await new Promise((r) => requestAnimationFrame(() => setTimeout(r, 30)));
            if (disposed || !canvasRef.current) return;
            const scene = new BodyScene(canvasRef.current, STOPS, adult, child, low);
            scene.setProgress(progressRef.current);
            scene.onHover = (s, x, y) => setHover(s === null ? null : { stop: s, x, y });
            scene.onSelect = (s) => jumpRef.current(s);
            scene.onLayout = () => requestAnimationFrame(() => syncBridgeRef.current());
            sceneRef.current = scene;
            syncBridgeRef.current();
            setState('ready');
          } catch {
            setState('failed');
            return;
          }
        }
        if (visible) sceneRef.current?.play();
        else sceneRef.current?.pause();
      },
      { rootMargin: '1200px 0px' },
    );
    io.observe(section);
    return () => {
      disposed = true;
      io.disconnect();
      sceneRef.current?.dispose();
      sceneRef.current = null;
    };
  }, []);

  const area = stop > 0 ? AREAS[stop - 1] : null;

  return (
    <section
      ref={sectionRef}
      id="napravleniya"
      aria-labelledby="bespokoit"
      className="relative bg-[#041514] text-white"
      style={{ height: `calc(${N * 75}vh + 100vh)` }}
    >
      {/* слой над страницей: лист из точек на первом экране, летящий в фигуру */}
      <canvas ref={bridgeCanvasRef} aria-hidden className="pointer-events-none fixed inset-0 z-[2] size-full" />
      <div className="sticky top-[4.5rem] h-[calc(100svh-4.5rem)] overflow-hidden">
        <canvas ref={canvasRef} aria-hidden className="absolute inset-0 size-full" />
        {/* затемнение под текстом, чтобы его не перебивало стекло */}
        <div aria-hidden className="pointer-events-none absolute inset-y-0 left-0 hidden w-[58%] bg-[linear-gradient(90deg,#041514_0%,rgba(4,21,20,0.85)_55%,transparent_100%)] md:block" />

        {(state === 'loading' || state === 'building') && <ScanLoader pct={state === 'building' ? 1 : loadPct} building={state === 'building'} />}

        {hover && hover.stop !== stop && (
          <span
            className="pointer-events-none absolute z-10 -translate-x-1/2 -translate-y-[140%] rounded-full bg-white px-3 py-1 text-sm font-semibold whitespace-nowrap text-ink shadow-lg"
            style={{ left: hover.x, top: hover.y }}
          >
            {hover.stop === 0 ? 'Обзор' : AREAS[hover.stop - 1].label}
          </span>
        )}

        <div className="pointer-events-none relative flex h-full flex-col justify-end pb-6 md:justify-center md:pb-0">
          <div className="container-page">
            <div className="pointer-events-auto max-w-[27rem] rounded-3xl max-md:bg-[#041514]/85 max-md:p-4 max-md:backdrop-blur-md">
              <h2
                id="bespokoit"
                className={cn('text-[2rem] leading-tight font-bold tracking-[-0.015em] text-white sm:text-[2.75rem]', area && 'max-md:sr-only')}
              >
                Что вас беспокоит?
              </h2>
              <p className={cn('mt-2 text-white/70 max-md:text-[0.9375rem]', area && 'max-md:hidden')}>
                {state === 'ready' ? 'Нажмите на часть тела или прокрутите — подскажем, к какому врачу идти.' : 'Выберите, что беспокоит, — подскажем, к какому врачу идти.'}
              </p>

              {/* Пункты списка — доступная альтернатива кликам по 3D */}
              <ol className="mt-6 hidden md:block" aria-label="Части тела">
                {AREAS.map((a, i) => {
                  const active = stop === i + 1;
                  return (
                    <li key={a.label} className="border-t border-white/10 last:border-b">
                      <button
                        type="button"
                        onClick={() => jumpTo(i + 1)}
                        aria-current={active ? 'step' : undefined}
                        className={cn(
                          'w-full py-2.5 text-left font-display text-lg font-semibold transition-colors duration-300',
                          active ? 'text-white' : 'text-white/45 hover:text-white/80',
                        )}
                      >
                        {a.label}
                      </button>
                      <div className={cn('grid transition-[grid-template-rows] duration-500 ease-[cubic-bezier(0.23,1,0.32,1)]', active ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]')}>
                        <div className="overflow-hidden" inert={!active}>
                          <AreaDetails a={a} booked={booked} now={now} onBook={onBook} />
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ol>

              {/* Телефон: только текущий пункт */}
              <div className={cn('md:hidden', area ? 'mt-0' : 'mt-4')} aria-live="polite">
                {area ? (
                  <>
                    <p className="text-sm text-white/60 tabular-nums">
                      {stop} из {N - 1}
                    </p>
                    <p className="mt-0.5 font-display text-xl font-semibold">{area.label}</p>
                    <AreaDetails a={area} booked={booked} now={now} onBook={onBook} compact />
                  </>
                ) : (
                  <div className="flex flex-wrap gap-2">
                    {AREAS.map((a, i) => (
                      <button key={a.label} type="button" onClick={() => jumpTo(i + 1)} className="min-h-11 rounded-full border border-white/25 px-3.5 text-[0.9375rem] text-white hover:bg-white/10">
                        {a.label}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>

        <div aria-hidden className="absolute right-5 bottom-6 hidden gap-1.5 sm:right-8 md:flex">
          {STOPS.map((_, i) => (
            <span key={i} className={cn('h-1 rounded-full transition-all duration-500', i === stop ? 'w-8 bg-[#5eead4]' : 'w-3 bg-white/20')} />
          ))}
        </div>
      </div>
    </section>
  );
}

function AreaDetails({
  a,
  booked,
  now,
  onBook,
  compact = false,
}: {
  a: Area;
  booked: ReadonlySet<string>;
  now: Date;
  onBook: (id: string) => void;
  compact?: boolean;
}) {
  const list = doctors.filter((d) => d.direction === a.direction);
  return (
    <div className="pb-4">
      <p className={cn('text-white/75', compact && 'line-clamp-2 text-[0.9375rem]')}>{a.text}</p>
      {a.warn && (
        <p className="mt-2 flex items-start gap-2 text-[0.9375rem] font-medium text-[#fda4af]">
          <AlertTriangle size={17} className="mt-0.5 shrink-0" aria-hidden /> {a.warn}
        </p>
      )}
      <p className="mt-2 text-sm text-white/55">
        {getDirection(a.direction).name}, {priceHint(a.direction)}
      </p>
      <ul className="mt-3 grid gap-2">
        {list.map((d) => {
          const next = nearestFree(d, booked, now);
          return (
            <li key={d.id}>
              <button
                type="button"
                onClick={() => onBook(d.id)}
                className="group flex w-full items-center gap-3 rounded-2xl bg-white/[0.07] p-2.5 pr-4 text-left ring-1 ring-white/10 transition-colors hover:bg-white/[0.13]"
                aria-label={`Записаться: ${d.shortName}, ${d.role.toLowerCase()}${next ? `, ближайшее ${nearestLabel(next.date, next.time, now)}` : ''}`}
              >
                <span aria-hidden className="flex size-11 shrink-0 items-center justify-center rounded-full bg-[#5eead4]/15 font-display font-bold text-[#99f6e4]">
                  {initials(d.name)}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block font-semibold text-white">{d.shortName}</span>
                  <span className="block text-sm text-white/60">{next ? `Ближайшее: ${nearestLabel(next.date, next.time, now)}` : 'Нет окон на две недели'}</span>
                </span>
                <span className="rounded-full bg-white px-3 py-1.5 text-sm font-semibold text-ink transition-colors group-hover:bg-[#ccfbf1]">Записаться</span>
              </button>
            </li>
          );
        })}
      </ul>
      <p className={cn('mt-3 text-xs text-white/45', compact && 'hidden')}>Это подсказка, а не диагноз. Сомневаетесь — начните с терапевта.</p>
    </div>
  );
}

/** Экран загрузки в стиле голограммы: кольцо-сканер с процентами на месте будущей фигуры */
function ScanLoader({ pct, building }: { pct: number; building: boolean }) {
  const r = 52;
  const c = 2 * Math.PI * r;
  return (
    <div
      role="status"
      className="pointer-events-none absolute top-1/2 right-[18%] flex translate-x-1/2 -translate-y-1/2 flex-col items-center text-[#99f6e4] max-md:top-[30%] max-md:right-1/2"
    >
      <div className="relative size-36">
        <svg viewBox="0 0 140 140" className="absolute inset-0 size-full -rotate-90" aria-hidden>
          <circle cx="70" cy="70" r={r} fill="none" stroke="currentColor" strokeOpacity="0.15" strokeWidth="2" />
          <circle
            cx="70"
            cy="70"
            r={r}
            fill="none"
            stroke="currentColor"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeDasharray={c}
            strokeDashoffset={c * (1 - pct)}
            className="transition-[stroke-dashoffset] duration-300 ease-out [filter:drop-shadow(0_0_6px_#2dd4bf)]"
          />
        </svg>
        {/* внешнее пунктирное кольцо медленно вращается */}
        <svg viewBox="0 0 140 140" className="absolute inset-0 size-full animate-[spin_9s_linear_infinite]" aria-hidden>
          <circle cx="70" cy="70" r="66" fill="none" stroke="currentColor" strokeOpacity="0.35" strokeWidth="1" strokeDasharray="2 7" />
        </svg>
        <span className="absolute inset-0 flex items-center justify-center font-display text-3xl font-semibold tabular-nums text-white [text-shadow:0_0_18px_rgba(45,212,191,0.8)]">
          {Math.round(pct * 100)}
          <span className="ml-0.5 text-base text-[#99f6e4]">%</span>
        </span>
      </div>
      <p className="mt-4 text-xs font-semibold tracking-[0.25em] text-[#99f6e4]/80 uppercase">{building ? 'Собираем голограмму' : 'Сканируем модель'}</p>
    </div>
  );
}
