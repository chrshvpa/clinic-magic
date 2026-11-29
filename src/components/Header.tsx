import { useEffect, useState } from 'react';
import { Menu, Phone, X } from 'lucide-react';
import { clinic } from '@/data/clinic';

const nav = [
  { href: '#napravleniya', label: 'Направления' },
  { href: '#vrachi', label: 'Врачи' },
  { href: '#ceny', label: 'Цены' },
  { href: '#voprosy', label: 'Вопросы' },
  { href: '#kontakty', label: 'Контакты' },
];

export function Logo({ inverted = false }: { inverted?: boolean }) {
  return (
    <a href="#top" className={`flex items-center gap-2.5 rounded-lg no-underline ${inverted ? 'text-white' : 'text-ink'}`} aria-label={`${clinic.fullName}, наверх`}>
      <svg viewBox="0 0 32 32" className="size-9 shrink-0" aria-hidden>
        <rect width="32" height="32" rx="9" fill="var(--color-primary)" />
        <path d="M16 6c5 4 7 8 7 12a7 7 0 0 1-14 0c0-4 2-8 7-12Z" fill="#fff" />
        <path d="M16 11v15M16 17l3-2.5M16 21l-3-2.5" stroke="var(--color-primary)" strokeWidth="1.8" strokeLinecap="round" />
      </svg>
      <span className="leading-tight">
        <span className="block font-display text-lg font-bold">Ольха</span>
        <span className={`block text-xs ${inverted ? 'text-white/75' : 'text-muted'}`}>семейная клиника</span>
      </span>
    </a>
  );
}

export function Header({ onBook }: { onBook: () => void }) {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  return (
    <header className="sticky top-0 z-40 border-b border-line bg-surface/90 backdrop-blur-md">
      <div className="container-page flex h-[4.5rem] items-center justify-between gap-4">
        <Logo />

        <nav aria-label="Разделы" className="hidden lg:block">
          <ul className="flex items-center gap-1">
            {nav.map((item) => (
              <li key={item.href}>
                <a href={item.href} className="rounded-lg px-3 py-2 text-[0.9375rem] font-medium text-ink transition-colors duration-150 hover:bg-primary-soft hover:text-primary-strong">
                  {item.label}
                </a>
              </li>
            ))}
          </ul>
        </nav>

        <div className="flex items-center gap-2">
          <a href={clinic.phoneHref} className="hidden items-center gap-2 rounded-lg px-2 py-2 font-semibold text-ink tabular-nums hover:text-primary md:flex">
            <Phone size={18} aria-hidden className="text-primary" />
            {clinic.phone}
          </a>
          <a href={clinic.phoneHref} className="flex size-12 items-center justify-center rounded-xl text-primary hover:bg-primary-soft md:hidden" aria-label={`Позвонить: ${clinic.phone}`}>
            <Phone size={22} aria-hidden />
          </a>
          <button type="button" onClick={onBook} className="btn-primary hidden sm:inline-flex">
            Записаться
          </button>
          <button
            type="button"
            className="flex size-12 items-center justify-center rounded-xl text-ink hover:bg-primary-soft lg:hidden"
            aria-expanded={open}
            aria-controls="mobile-nav"
            aria-label={open ? 'Закрыть меню' : 'Открыть меню'}
            onClick={() => setOpen((v) => !v)}
          >
            {open ? <X size={24} aria-hidden /> : <Menu size={24} aria-hidden />}
          </button>
        </div>
      </div>

      {open && (
        <nav id="mobile-nav" aria-label="Разделы" className="border-t border-line bg-surface lg:hidden">
          <ul className="container-page py-3">
            {nav.map((item) => (
              <li key={item.href}>
                <a href={item.href} onClick={() => setOpen(false)} className="flex min-h-12 items-center rounded-lg px-2 text-lg font-medium text-ink hover:bg-primary-soft">
                  {item.label}
                </a>
              </li>
            ))}
            <li className="pt-2 sm:hidden">
              <button type="button" onClick={() => { setOpen(false); onBook(); }} className="btn-primary w-full">
                Записаться
              </button>
            </li>
          </ul>
        </nav>
      )}
    </header>
  );
}
