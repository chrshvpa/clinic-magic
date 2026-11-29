// Основа — «Accordion» (21st.dev, @ddoemonn): пружинная анимация высоты, стрелки ↑↓/Home/End,
// aria-expanded/aria-controls, inert для закрытых панелей, учёт prefers-reduced-motion.
// Адаптирован: крупный текст, вопросы переносятся (без обрезки), без внутренней прокрутки, токены клиники.
import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
} from 'react';
import { motion, useReducedMotion } from 'motion/react';

const EASE = [0.23, 1, 0.32, 1] as const;
const EXIT_EASE = [0.4, 0, 1, 1] as const;
const DISCLOSE = { type: 'spring', stiffness: 480, damping: 40, mass: 0.6 } as const;
const CHEVRON = { type: 'spring', stiffness: 700, damping: 46, mass: 0.5 } as const;
const NONE: readonly string[] = [];

function useAutoHeight() {
  const ref = useRef<HTMLDivElement>(null);
  const [height, setHeight] = useState(0);
  const [ready, setReady] = useState(false);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const read = () => {
      const next = el.getBoundingClientRect().height;
      setHeight((prev) => (Math.abs(prev - next) < 0.5 ? prev : next));
    };
    read();
    setReady(true);
    const observer = new ResizeObserver(read);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return { ref, height, ready };
}

export type AccordionItem = { id: string; title: ReactNode; content: ReactNode };

export type AccordionProps = {
  items: readonly AccordionItem[];
  type?: 'single' | 'multiple';
  defaultOpen?: readonly string[];
  headingLevel?: number;
  className?: string;
};

export function Accordion({ items, type = 'single', defaultOpen = NONE, headingLevel = 3, className = '' }: AccordionProps) {
  const reduced = Boolean(useReducedMotion());
  const base = useId();
  const [open, setOpen] = useState<string[]>(() => (type === 'single' ? defaultOpen.slice(0, 1) : defaultOpen.slice()));
  const headers = useRef(new Map<string, HTMLButtonElement>());
  const order = useMemo(() => items.map((i) => i.id), [items]);

  const toggle = useCallback(
    (id: string) => {
      setOpen((prev) => {
        const active = prev.includes(id);
        if (type === 'single') return active ? [] : [id];
        return active ? prev.filter((x) => x !== id) : [...prev, id];
      });
    },
    [type],
  );

  const onKeyDown = (id: string) => (event: KeyboardEvent) => {
    const at = order.indexOf(id);
    let next = -1;
    if (event.key === 'ArrowDown') next = (at + 1) % order.length;
    else if (event.key === 'ArrowUp') next = (at - 1 + order.length) % order.length;
    else if (event.key === 'Home') next = 0;
    else if (event.key === 'End') next = order.length - 1;
    if (next < 0) return;
    event.preventDefault();
    headers.current.get(order[next])?.focus();
  };

  return (
    <div className={`divide-y divide-line overflow-hidden rounded-2xl border border-line bg-surface backdrop-blur-md ${className}`}>
      {items.map((item) => (
        <AccordionRow
          key={item.id}
          item={item}
          open={open.includes(item.id)}
          reduced={reduced}
          headingLevel={headingLevel}
          headerId={`${base}-h-${item.id}`}
          panelId={`${base}-p-${item.id}`}
          bind={(node) => (node ? headers.current.set(item.id, node) : headers.current.delete(item.id))}
          onToggle={() => toggle(item.id)}
          onKeyDown={onKeyDown(item.id)}
        />
      ))}
    </div>
  );
}

function AccordionRow({
  item,
  open,
  reduced,
  headingLevel,
  headerId,
  panelId,
  bind,
  onToggle,
  onKeyDown,
}: {
  item: AccordionItem;
  open: boolean;
  reduced: boolean;
  headingLevel: number;
  headerId: string;
  panelId: string;
  bind: (node: HTMLButtonElement | null) => void;
  onToggle: () => void;
  onKeyDown: (event: KeyboardEvent) => void;
}) {
  const { ref, height, ready } = useAutoHeight();

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.inert = !open;
    return () => {
      el.inert = false;
    };
  }, [ref, open]);

  return (
    <div>
      <div role="heading" aria-level={headingLevel}>
        <button
          id={headerId}
          ref={bind}
          type="button"
          aria-expanded={open}
          aria-controls={panelId}
          onClick={onToggle}
          onKeyDown={onKeyDown}
          className="flex min-h-14 w-full items-center gap-4 px-5 py-4 text-left transition-colors duration-150 outline-none hover:bg-page focus-visible:bg-primary-soft focus-visible:shadow-[inset_0_0_0_2px_var(--color-primary)]"
        >
          <span className="min-w-0 flex-1 font-display text-[1.0625rem] font-semibold text-ink">{item.title}</span>
          <motion.svg
            width="16"
            height="16"
            viewBox="0 0 256 256"
            fill="none"
            aria-hidden="true"
            className="shrink-0 text-primary"
            initial={false}
            animate={{ rotate: open ? 180 : 0 }}
            transition={reduced ? { duration: 0 } : CHEVRON}
          >
            <path d="M208 96l-80 80-80-80" stroke="currentColor" strokeWidth="20" strokeLinecap="round" strokeLinejoin="round" />
          </motion.svg>
        </button>
      </div>
      <motion.div
        initial={false}
        animate={ready ? { height: open ? height : 0 } : {}}
        transition={reduced ? { duration: 0 } : DISCLOSE}
        style={{ overflow: 'hidden', height: ready ? undefined : open ? 'auto' : 0 }}
      >
        <div id={panelId} ref={ref} role="region" aria-labelledby={headerId} aria-hidden={open ? undefined : true}>
          <motion.div
            initial={false}
            animate={{ opacity: open ? 1 : 0 }}
            transition={reduced ? { duration: 0 } : open ? { duration: 0.18, ease: EASE } : { duration: 0.14, ease: EXIT_EASE }}
            className="max-w-[68ch] px-5 pb-5 text-base leading-relaxed text-muted"
          >
            {item.content}
          </motion.div>
        </div>
      </motion.div>
    </div>
  );
}

export default Accordion;
