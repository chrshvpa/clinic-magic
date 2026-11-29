// Фон всего сайта в духе голограммы: мягкое бирюзовое свечение, еле заметная сетка
// и редкая парящая светящаяся пыль. Лежит под всем содержимым и не ловит мышь.
import { useEffect, useRef } from 'react';

export function Ambient() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current!;
    const ctx = canvas.getContext('2d')!;
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const count = window.innerWidth < 768 ? 45 : 110;
    const dots = Array.from({ length: count }, () => ({
      x: Math.random(),
      y: Math.random(),
      r: 0.6 + Math.random() * 1.6,
      v: 0.004 + Math.random() * 0.012,
      ph: Math.random() * Math.PI * 2,
      tw: 0.4 + Math.random() * 1.2,
    }));
    let w = 0;
    let h = 0;
    let raf = 0;
    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio, 2);
      w = window.innerWidth;
      h = window.innerHeight;
      canvas.width = w * dpr;
      canvas.height = h * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    const draw = (t: number) => {
      ctx.clearRect(0, 0, w, h);
      for (const d of dots) {
        // пыль медленно поднимается и чуть покачивается
        const y = (((d.y - (t / 1000) * d.v * 0.1) % 1) + 1) % 1;
        const x = d.x + Math.sin(t / 4000 + d.ph) * 0.006;
        const a = 0.15 + 0.35 * Math.pow(0.5 + 0.5 * Math.sin((t / 1000) * d.tw + d.ph), 3);
        ctx.beginPath();
        ctx.fillStyle = `rgba(94, 234, 212, ${a})`;
        ctx.arc(x * w, y * h, d.r, 0, Math.PI * 2);
        ctx.fill();
      }
    };
    const loop = (t: number) => {
      draw(t);
      raf = requestAnimationFrame(loop);
    };
    resize();
    if (reduced) draw(0);
    else raf = requestAnimationFrame(loop);
    const onResize = () => {
      resize();
      if (reduced) draw(0);
    };
    window.addEventListener('resize', onResize);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', onResize);
    };
  }, []);

  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 -z-10">
      <div className="absolute inset-0 bg-[radial-gradient(1100px_650px_at_85%_-5%,rgba(45,212,191,0.13),transparent_60%),radial-gradient(900px_700px_at_-10%_55%,rgba(14,116,144,0.16),transparent_60%),radial-gradient(800px_500px_at_60%_110%,rgba(45,212,191,0.08),transparent_60%)]" />
      <div className="absolute inset-0 [mask-image:radial-gradient(ellipse_at_center,black_30%,transparent_80%)] bg-[linear-gradient(rgba(94,234,212,0.045)_1px,transparent_1px),linear-gradient(90deg,rgba(94,234,212,0.045)_1px,transparent_1px)] bg-[size:56px_56px]" />
      <canvas ref={canvasRef} className="absolute inset-0 size-full" />
    </div>
  );
}
