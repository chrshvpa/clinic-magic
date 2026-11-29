// Плавная инерционная прокрутка (Lenis), синхронизированная с GSAP ScrollTrigger.
// При «уменьшить движение» в системе не включается: остаётся обычная прокрутка.
import Lenis from 'lenis';
import 'lenis/dist/lenis.css';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

let lenis: Lenis | null = null;
const HEADER = 88; // липкая шапка + воздух, как scroll-padding-top

const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

export function initSmoothScroll() {
  if (lenis || reduced()) return;
  lenis = new Lenis({ lerp: 0.09, wheelMultiplier: 1, anchors: { offset: -HEADER } });
  lenis.on('scroll', ScrollTrigger.update);
  gsap.ticker.add((time) => lenis?.raf(time * 1000));
  gsap.ticker.lagSmoothing(0);
  (window as unknown as { __lenis?: Lenis }).__lenis = lenis;
}

/** Плавно прокрутить к координате страницы */
export function scrollToY(y: number) {
  if (lenis) lenis.scrollTo(y, { duration: 1.4 });
  else window.scrollTo({ top: y, behavior: reduced() ? 'auto' : 'smooth' });
}

/** Плавно прокрутить к элементу с учётом шапки */
export function scrollToEl(el: Element) {
  if (lenis) lenis.scrollTo(el as HTMLElement, { offset: -HEADER, duration: 1.2 });
  else el.scrollIntoView({ behavior: reduced() ? 'auto' : 'smooth', block: 'start' });
}

/** Остановить прокрутку страницы под модальным окном */
export function lockScroll(locked: boolean) {
  if (!lenis) return;
  if (locked) lenis.stop();
  else lenis.start();
}
