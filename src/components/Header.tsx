import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Menu, Phone, X } from 'lucide-react';
import { clinic } from '@/data/clinic';
import { cn } from '@/lib/utils';

const nav = [
  { href: '#napravleniya', label: 'Направления' },
  { href: '#vrachi', label: 'Врачи' },
  { href: '#ceny', label: 'Цены' },
  { href: '#voprosy', label: 'Вопросы' },
  { href: '#kontakty', label: 'Контакты' },
];

export function Logo({ inverted = false }: { inverted?: boolean }) {
  return (
    <a href="#top" className={`flex items-center gap-2.5 rounded-lg no-underline transition-colors duration-500 ${inverted ? 'text-white' : 'text-ink'}`} aria-label={`${clinic.fullName}, наверх`}>
      <svg viewBox="0 0 32 32" className="size-9 shrink-0" aria-hidden>
        <rect width="32" height="32" rx="9" fill="var(--color-primary)" />
        <path d="M16 6c5 4 7 8 7 12a7 7 0 0 1-14 0c0-4 2-8 7-12Z" fill="#fff" />
        <path d="M16 11v15M16 17l3-2.5M16 21l-3-2.5" stroke="var(--color-primary)" strokeWidth="1.8" strokeLinecap="round" />
      </svg>
      <span className="leading-tight">
        <span className="block font-display text-lg font-bold">Ольха</span>
        <span className={`block text-xs transition-colors duration-500 ${inverted ? 'text-white/70' : 'text-muted'}`}>семейная клиника</span>
      </span>
    </a>
  );
}

/** Тёмные разделы помечены data-header="dark": над ними шапка тоже темнеет */
const DARK = '[data-header="dark"]';

/**
 * Плавающая стеклянная шапка: прячется при прокрутке вниз, возвращается при прокрутке вверх,
 * подсвечивает текущий раздел и показывает, сколько страницы прочитано.
 */
export function Header({ onBook }: { onBook: () => void }) {
  const [open, setOpen] = useState(false);
  const [hidden, setHidden] = useState(false);
  const [dark, setDark] = useState(false);
  const [active, setActive] = useState<string | null>(null);
  const pillRef = useRef<HTMLDivElement>(null);
  const barRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  useEffect(() => {
    let lastY = window.scrollY;
    let raf = 0;
    const update = () => {
      raf = 0;
      const y = window.scrollY;
      const max = document.documentElement.scrollHeight - window.innerHeight;
      if (barRef.current) barRef.current.style.transform = `scaleX(${max > 0 ? y / max : 0})`;

      // прячем при движении вниз, показываем при движении вверх и у самого верха
      if (Math.abs(y - lastY) > 6) {
        setHidden(y > lastY && y > 240);
        lastY = y;
      }

      // какой фон под шапкой
      const pill = pillRef.current?.getBoundingClientRect();
      const probe = pill ? pill.top + pill.height / 2 : 40;
      let isDark = false;
      for (const el of document.querySelectorAll(DARK)) {
        const r = el.getBoundingClientRect();
        if (r.top <= probe && r.bottom >= probe) isDark = true;
      }
      setDark(isDark);

      // текущий раздел — последний, чей верх выше трети экрана
      let current: string | null = null;
      for (const item of nav) {
        const sec = document.getElementById(item.href.slice(1))?.closest('section');
        if (sec && sec.getBoundingClientRect().top <= window.innerHeight * 0.35) current = item.href;
      }
      setActive(current);
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(update);
    };
    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
    };
  }, []);

  const show = !hidden || open;

  return (
    <header
      className={cn(
        'pointer-events-none sticky top-0 z-40 px-3 pt-3 transition-transform duration-500 ease-[cubic-bezier(0.23,1,0.32,1)] sm:px-5',
        !show && '-translate-y-[130%]',
      )}
      onFocusCapture={() => setHidden(false)}
    >
      <div
        ref={pillRef}
        className={cn(
          'pointer-events-auto relative mx-auto max-w-6xl overflow-hidden rounded-2xl backdrop-blur-xl backdrop-saturate-150 transition-[background-color,box-shadow,color] duration-500',
          dark
            ? 'bg-[#041514]/55 text-white shadow-[0_10px_40px_-12px_rgba(0,0,0,0.6),inset_0_0_0_1px_rgba(255,255,255,0.1)]'
            : 'bg-white/70 text-ink shadow-[0_10px_40px_-18px_rgba(15,59,56,0.35),inset_0_0_0_1px_rgba(255,255,255,0.8),0_0_0_1px_rgba(15,59,56,0.06)]',
        )}
      >
        <div className="flex h-[3.75rem] items-center justify-between gap-4 pr-2 pl-4 sm:pl-5">
          <Logo inverted={dark} />

          <nav aria-label="Разделы" className="hidden lg:block">
            <ul className="flex items-center gap-0.5">
              {nav.map((item) => {
                const isActive = active === item.href;
                return (
                  <li key={item.href} className="relative">
                    {isActive && (
                      <motion.span
                        layoutId="nav-active"
                        transition={{ type: 'spring', stiffness: 380, damping: 32 }}
                        className={cn('absolute inset-0 rounded-xl', dark ? 'bg-white/12' : 'bg-primary-soft')}
                        aria-hidden
                      />
                    )}
                    <a
                      href={item.href}
                      aria-current={isActive ? 'location' : undefined}
                      className={cn(
                        'relative block rounded-xl px-3.5 py-2 text-[0.9375rem] font-medium transition-colors duration-300',
                        dark
                          ? isActive
                            ? 'text-white'
                            : 'text-white/70 hover:text-white'
                          : isActive
                            ? 'text-primary-strong'
                            : 'text-ink/75 hover:text-ink',
                      )}
                    >
                      {item.label}
                    </a>
                  </li>
                );
              })}
            </ul>
          </nav>

          <div className="flex items-center gap-1.5">
            <a
              href={clinic.phoneHref}
              className={cn(
                'hidden items-center gap-2 rounded-xl px-3 py-2 font-semibold tabular-nums transition-colors duration-300 md:flex',
                dark ? 'text-white hover:text-[#99f6e4]' : 'text-ink hover:text-primary',
              )}
            >
              <Phone size={17} aria-hidden className={dark ? 'text-[#5eead4]' : 'text-primary'} />
              {clinic.phone}
            </a>
            <a
              href={clinic.phoneHref}
              className={cn('flex size-11 items-center justify-center rounded-xl md:hidden', dark ? 'text-[#5eead4] hover:bg-white/10' : 'text-primary hover:bg-primary-soft')}
              aria-label={`Позвонить: ${clinic.phone}`}
            >
              <Phone size={21} aria-hidden />
            </a>
            <button
              type="button"
              onClick={onBook}
              className={cn(
                'group relative hidden min-h-11 items-center gap-2 overflow-hidden rounded-xl px-5 font-semibold transition-colors duration-300 sm:inline-flex',
                dark ? 'bg-[#5eead4] text-[#042f2e] hover:bg-[#99f6e4]' : 'bg-primary text-white hover:bg-primary-strong',
              )}
            >
              {/* блик пробегает по кнопке при наведении */}
              <span
                aria-hidden
                className="pointer-events-none absolute inset-y-0 -left-1/2 w-1/3 -skew-x-12 bg-white/30 opacity-0 transition-[left,opacity] duration-700 group-hover:left-[120%] group-hover:opacity-100"
              />
              Записаться
            </button>
            <button
              type="button"
              className={cn('flex size-11 items-center justify-center rounded-xl lg:hidden', dark ? 'text-white hover:bg-white/10' : 'text-ink hover:bg-primary-soft')}
              aria-expanded={open}
              aria-controls="mobile-nav"
              aria-label={open ? 'Закрыть меню' : 'Открыть меню'}
              onClick={() => setOpen((v) => !v)}
            >
              {open ? <X size={23} aria-hidden /> : <Menu size={23} aria-hidden />}
            </button>
          </div>
        </div>

        <AnimatePresence initial={false}>
          {open && (
            <motion.nav
              id="mobile-nav"
              aria-label="Разделы"
              className="lg:hidden"
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{ duration: 0.35, ease: [0.23, 1, 0.32, 1] }}
            >
              <ul className={cn('border-t px-2 py-2', dark ? 'border-white/10' : 'border-line')}>
                {nav.map((item, i) => (
                  <motion.li key={item.href} initial={{ opacity: 0, x: -8 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.04 * i + 0.05 }}>
                    <a
                      href={item.href}
                      onClick={() => setOpen(false)}
                      aria-current={active === item.href ? 'location' : undefined}
                      className={cn(
                        'flex min-h-12 items-center justify-between rounded-xl px-3 text-lg font-medium',
                        dark ? 'hover:bg-white/10' : 'hover:bg-primary-soft',
                        active === item.href && (dark ? 'text-[#99f6e4]' : 'text-primary-strong'),
                      )}
                    >
                      {item.label}
                      {active === item.href && <span aria-hidden className={cn('size-1.5 rounded-full', dark ? 'bg-[#5eead4]' : 'bg-primary')} />}
                    </a>
                  </motion.li>
                ))}
                <li className="px-1 pt-2 pb-1 sm:hidden">
                  <button
                    type="button"
                    onClick={() => {
                      setOpen(false);
                      onBook();
                    }}
                    className={cn('btn w-full', dark ? 'bg-[#5eead4] text-[#042f2e] hover:bg-[#99f6e4]' : 'bg-primary text-white hover:bg-primary-strong')}
                  >
                    Записаться
                  </button>
                </li>
              </ul>
            </motion.nav>
          )}
        </AnimatePresence>

        {/* сколько страницы прочитано */}
        <span aria-hidden className="absolute inset-x-4 bottom-0 h-px overflow-hidden">
          <span ref={barRef} className={cn('block h-full origin-left scale-x-0', dark ? 'bg-[#5eead4]' : 'bg-primary/70')} />
        </span>
      </div>
    </header>
  );
}
