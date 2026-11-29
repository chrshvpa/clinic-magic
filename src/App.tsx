import { Fragment, useCallback, useMemo, useState } from 'react';
import { AnimatePresence, LayoutGroup, MotionConfig, motion, useReducedMotion } from 'motion/react';
import { Accessibility, Clock, FlaskConical, MapPin, Phone, ReceiptText } from 'lucide-react';
import { Header, Logo } from '@/components/Header';
import { Ambient } from '@/components/Ambient';
import { BookingWidget } from '@/components/BookingWidget';
import { BookingDialog, type DialogState } from '@/components/BookingDialog';
import { BodyScroll } from '@/components/BodyScroll';
import { Doctors } from '@/components/Doctors';
import { FirstVisit } from '@/components/FirstVisit';
import { Accordion } from '@/components/ui/accordion';
import {
  clinic,
  directions,
  doctors,
  formatPrice,
  getDirection,
  priceHint,
  services,
  type DirectionId,
} from '@/data/clinic';
import { nearestFree, nearestLabel } from '@/lib/schedule';
import { cn } from '@/lib/utils';
import { scrollToEl } from '@/lib/smoothScroll';

export default function App() {
  const [doctorId, setDoctorId] = useState(doctors[0].id);
  const [booked, setBooked] = useState<Set<string>>(() => new Set());
  const [dialog, setDialog] = useState<DialogState | null>(null);
  const reduced = useReducedMotion();
  const onBooked = useCallback((k: string) => setBooked((s) => new Set(s).add(k)), []);
  const closeDialog = useCallback(() => setDialog(null), []);

  const goToBooking = useCallback((id?: string) => {
    if (id) setDoctorId(id);
    const widget = document.getElementById('zapis');
    if (widget) scrollToEl(widget);
    // Фокус на выбор врача — чтобы с клавиатуры не начинать с начала страницы
    widget?.querySelector<HTMLSelectElement>('select')?.focus({ preventScroll: true });
  }, []);

  return (
    <MotionConfig reducedMotion="user">
      <LayoutGroup>
      <a href="#main" className="sr-only z-50 rounded-lg bg-surface-solid px-4 py-2 focus:not-sr-only focus:fixed focus:top-3 focus:left-3">
        Перейти к содержимому
      </a>
      <Ambient />
      <div className="border-b border-line bg-black/30 text-center text-[0.8125rem] text-muted">
        <p className="container-page py-1.5">Демонстрационный сайт: клиника, врачи, адрес и цены вымышлены.</p>
      </div>
      <Header onBook={() => goToBooking()} />

      <main id="main" data-header="dark">
        <Hero doctorId={doctorId} setDoctorId={setDoctorId} booked={booked} onBooked={onBooked} />
        {reduced ? (
          <Directions onPick={(dir) => setDialog({ doctorId: doctors.find((d) => d.direction === dir)!.id, morph: false })} />
        ) : (
          <BodyScroll booked={booked} onBook={(id) => setDialog({ doctorId: id, morph: false })} />
        )}
        <Doctors booked={booked} openId={dialog?.morph ? dialog.doctorId : null} onOpen={(id) => setDialog({ doctorId: id, morph: true })} />
        <FirstVisit />
        <Prices />
        <Faq />
        <Contacts />
      </main>
      <Footer />
      <AnimatePresence>
        {dialog && <BookingDialog key="dialog" state={dialog} onClose={closeDialog} booked={booked} onBooked={onBooked} />}
      </AnimatePresence>
      </LayoutGroup>
    </MotionConfig>
  );
}

/* ——— Первый экран: запись прямо здесь ——— */

function Hero(props: {
  doctorId: string;
  setDoctorId: (id: string) => void;
  booked: ReadonlySet<string>;
  onBooked: (key: string) => void;
}) {
  const facts = [
    { icon: Clock, text: 'Приём строго по записи — в коридоре не ждут' },
    { icon: FlaskConical, text: 'Анализы и УЗИ в том же здании, в день приёма' },
    { icon: ReceiptText, text: 'Цена на сайте — та же, что на кассе' },
    { icon: Accessibility, text: 'Вход без ступенек, лифт, парковка во дворе' },
  ];
  const soonest = useMemo(() => {
    const all = doctors.map((d) => nearestFree(d, props.booked)).filter((x) => x !== null);
    return all.sort((a, b) => a.date.getTime() - b.date.getTime() || a.time.localeCompare(b.time, 'ru', { numeric: true }))[0];
  }, [props.booked]);
  return (
    <section id="top" className="relative z-[3]">
      <div className="container-page grid items-start gap-x-14 gap-y-10 py-10 sm:py-14 lg:grid-cols-[minmax(0,1fr)_minmax(0,31rem)] lg:grid-rows-[auto_1fr] lg:py-20">
        <div className="lg:pt-6">
          <motion.p
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, ease: [0.23, 1, 0.32, 1] }}
            className="mb-4 inline-flex items-center gap-2 rounded-full bg-free-soft px-3 py-1 text-sm font-medium text-free"
            aria-live="polite"
          >
            <span className="size-2 rounded-full bg-free" aria-hidden />
            {soonest ? `Ближайшее свободное время — ${nearestLabel(soonest.date, soonest.time)}` : 'Запись по телефону'}
          </motion.p>
          <h1 className="text-[2.5rem] leading-[1.05] font-bold tracking-[-0.02em] sm:text-[3.25rem] lg:text-[3.75rem]">
            <RevealWords text={'Врачи для всей семьи в одном доме на Примерной'} />
          </h1>
          <motion.p
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.55, duration: 0.6, ease: [0.23, 1, 0.32, 1] }}
            className="mt-5 max-w-[34rem] text-lg text-muted"
          >
            Терапевт, педиатр, кардиолог и ещё пять специалистов. Выберите врача и свободное время — запись занимает минуту,
            перезванивать не нужно.
          </motion.p>
        </div>
        <motion.div
          initial={{ opacity: 0, y: 36, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ delay: 0.3, type: 'spring', stiffness: 120, damping: 20 }}
          className="lg:col-start-2 lg:row-span-2 lg:row-start-1"
        >
          <BookingWidget anchorId="zapis" doctorId={props.doctorId} onDoctorChange={props.setDoctorId} booked={props.booked} onBooked={props.onBooked} />
        </motion.div>
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.8, duration: 0.6 }}>
          <ul className="grid max-w-[36rem] gap-x-6 gap-y-4 sm:grid-cols-2">
            {facts.map(({ icon: Icon, text }) => (
              <li key={text} className="flex items-start gap-3">
                <Icon size={22} aria-hidden className="mt-0.5 shrink-0 text-primary" />
                <span className="text-[0.9875rem] leading-snug">{text}</span>
              </li>
            ))}
          </ul>
          <p className="mt-8 flex flex-wrap items-center gap-x-5 gap-y-2 text-[0.9375rem] text-muted">
            <span className="inline-flex items-center gap-1.5">
              <MapPin size={16} aria-hidden /> {clinic.city}, {clinic.address}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Clock size={16} aria-hidden /> Пн–пт 8–20, сб 9–16
            </span>
          </p>
        </motion.div>
      </div>
    </section>
  );
}

/** Заголовок выезжает по словам из-под маски; скринридер читает фразу целиком */
function RevealWords({ text }: { text: string }) {
  const words = text.split(' ');
  return (
    <>
      <span className="sr-only">{text}</span>
      <span aria-hidden>
        {words.map((w, i) => (
          <Fragment key={i}>
            <span className="-my-[0.12em] inline-block overflow-hidden py-[0.12em] align-bottom">
              <motion.span
                className="inline-block"
                initial={{ y: '115%', rotate: 4 }}
                animate={{ y: 0, rotate: 0 }}
                transition={{ delay: 0.08 + i * 0.07, duration: 0.8, ease: [0.16, 1, 0.3, 1] }}
              >
                {w}
              </motion.span>
            </span>
            {i < words.length - 1 && ' '}
          </Fragment>
        ))}
      </span>
    </>
  );
}

/* ——— Общие элементы ——— */

function SectionHead({ id, title, lead }: { id: string; title: string; lead?: string }) {
  return (
    <div className="mb-8 max-w-[40rem] sm:mb-10">
      <h2 id={id} className="text-[2rem] leading-tight font-bold tracking-[-0.015em] sm:text-[2.5rem]">
        {title}
      </h2>
      {lead && <p className="mt-3 text-lg text-muted">{lead}</p>}
    </div>
  );
}

/* ——— Направления ——— */

function Directions({ onPick }: { onPick: (dir: DirectionId) => void }) {
  return (
    <section aria-labelledby="napravleniya" className="border-t border-line bg-surface py-16 sm:py-20">
      <div className="container-page">
        <SectionHead id="napravleniya" title="С чем к нам приходят" lead="Если не знаете, к кому идти, — начните с терапевта или педиатра. Они направят дальше, если понадобится." />
        <ul className="grid border-t border-line md:grid-cols-2 md:gap-x-12">
          {directions.map((dir) => (
            <li key={dir.id} className="border-b border-line">
              <button
                type="button"
                onClick={() => onPick(dir.id)}
                className="group grid w-full grid-cols-[1fr_auto] items-baseline gap-x-4 gap-y-1 py-5 text-left"
                aria-label={`${dir.name}: ${dir.about}. Записаться`}
              >
                <span className="font-display text-xl font-semibold text-ink transition-colors group-hover:text-primary">{dir.name}</span>
                <span className="text-[0.9375rem] text-muted tabular-nums">{priceHint(dir.id)}</span>
                <span className="col-span-2 text-[0.9875rem] text-muted">{dir.about}</span>
                <span className="col-span-2 mt-1 text-[0.9375rem] font-semibold text-primary underline decoration-primary/30 underline-offset-4 group-hover:decoration-primary">
                  Выбрать время
                </span>
              </button>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

/* ——— Цены ——— */

function Prices() {
  const [filter, setFilter] = useState<DirectionId | 'all'>('all');
  const groups = directions.filter((d) => filter === 'all' || d.id === filter);
  const chip = (active: boolean) =>
    cn(
      'min-h-11 rounded-full border px-4 text-[0.9375rem] font-medium transition-colors duration-150',
      active ? 'border-primary bg-primary text-on-primary' : 'border-line bg-surface text-ink hover:border-primary hover:text-primary',
    );
  return (
    <section aria-labelledby="ceny" className="border-t border-line bg-surface py-16 sm:py-20">
      <div className="container-page">
        <SectionHead id="ceny" title="Цены" lead="Итоговая стоимость приёма — в этом списке. Если врачу понадобится что-то сверх, он сначала скажет и спросит." />
        <div className="mb-8 flex flex-wrap gap-2" role="group" aria-label="Показать цены">
          <button type="button" aria-pressed={filter === 'all'} onClick={() => setFilter('all')} className={chip(filter === 'all')}>
            Все
          </button>
          {directions.map((d) => (
            <button key={d.id} type="button" aria-pressed={filter === d.id} onClick={() => setFilter(d.id)} className={chip(filter === d.id)}>
              {d.name}
            </button>
          ))}
        </div>
        <div className="grid gap-x-12 gap-y-10 md:grid-cols-2">
          {groups.map((g) => (
            <table key={g.id} className="w-full border-collapse self-start">
              <caption className="mb-2 text-left font-display text-xl font-semibold">{getDirection(g.id).name}</caption>
              <tbody>
                {services
                  .filter((s) => s.direction === g.id)
                  .map((s) => (
                    <tr key={s.name} className="border-b border-line">
                      <th scope="row" className="py-3 pr-4 text-left font-normal">
                        {s.name}
                      </th>
                      <td className="py-3 text-right font-semibold whitespace-nowrap tabular-nums">
                        {s.from && 'от '}
                        {formatPrice(s.price)}
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          ))}
        </div>
      </div>
    </section>
  );
}

/* ——— Вопросы ——— */

function Faq() {
  const items = [
    { id: 'referral', title: 'Нужно ли направление?', content: <p>Нет. К любому врачу можно записаться напрямую. Направление нужно только на исследования по ДМС — его выдаёт врач страховой.</p> },
    { id: 'dms', title: 'Принимаете по ДМС?', content: <p>Да, работаем с основными страховыми. Перед записью позвоните нам: проверим, входит ли приём в вашу программу.</p> },
    { id: 'cancel', title: 'Как перенести или отменить запись?', content: <p>Позвоните по номеру {clinic.phone} хотя бы за два часа до приёма. Штрафов за отмену нет.</p> },
    { id: 'kids', title: 'Детей принимаете?', content: <p>Педиатр принимает детей с рождения, ЛОР-врач — с трёх лет. На приём с ребёнком до 15 лет приходит один из родителей.</p> },
    { id: 'tax', title: 'Можно получить налоговый вычет?', content: <p>Да. Справку об оплате медицинских услуг для налоговой подготовим за три рабочих дня — закажите её на ресепшене или по почте {clinic.email}.</p> },
    { id: 'sick', title: 'Выдаёте больничный?', content: <p>Да, терапевт и педиатр открывают электронный больничный. Он сразу появляется на Госуслугах.</p> },
  ];
  return (
    <section aria-labelledby="voprosy" className="py-16 sm:py-20">
      <div className="container-page grid gap-10 lg:grid-cols-[minmax(0,22rem)_minmax(0,1fr)] lg:gap-16">
        <div>
          <SectionHead id="voprosy" title="Частые вопросы" />
          <p className="-mt-4 text-muted">
            Не нашли ответ? Позвоните{' '}
            <a href={clinic.phoneHref} className="font-medium whitespace-nowrap text-primary underline underline-offset-4">
              {clinic.phone}
            </a>{' '}
            — администратор на связи в часы работы клиники.
          </p>
        </div>
        <Accordion items={items} defaultOpen={['referral']} />
      </div>
    </section>
  );
}

/* ——— Контакты ——— */

function Contacts() {
  return (
    <section aria-labelledby="kontakty" className="border-t border-line bg-surface py-16 sm:py-20">
      <div className="container-page grid gap-10 lg:grid-cols-2 lg:gap-16">
        <div>
          <SectionHead id="kontakty" title="Как добраться" />
          <dl className="grid gap-6">
            <div>
              <dt className="text-sm text-muted">Адрес</dt>
              <dd className="mt-1 text-lg font-medium">
                {clinic.city}, {clinic.address}
              </dd>
              <dd className="text-muted">{clinic.addressNote}</dd>
            </div>
            <div>
              <dt className="text-sm text-muted">Часы работы</dt>
              <dd className="mt-1">
                <table className="w-full max-w-sm">
                  <tbody>
                    {clinic.hours.map((h) => (
                      <tr key={h.days}>
                        <th scope="row" className="py-0.5 pr-4 text-left font-normal">
                          {h.days}
                        </th>
                        <td className="py-0.5 text-right font-medium tabular-nums">{h.time}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </dd>
            </div>
            <div>
              <dt className="text-sm text-muted">Телефон и почта</dt>
              <dd className="mt-1 flex flex-wrap gap-x-6 gap-y-1">
                <a href={clinic.phoneHref} className="inline-flex items-center gap-2 text-lg font-semibold text-primary tabular-nums underline-offset-4 hover:underline">
                  <Phone size={18} aria-hidden /> {clinic.phone}
                </a>
                <a href={`mailto:${clinic.email}`} className="text-lg text-primary underline-offset-4 hover:underline">
                  {clinic.email}
                </a>
              </dd>
            </div>
          </dl>
        </div>
        {/* Схематичная карта-голограмма: декоративная, адрес продублирован текстом слева */}
        <div aria-hidden className="relative aspect-[4/3] overflow-hidden rounded-3xl border border-line bg-[#03100f] shadow-[inset_0_0_60px_rgba(45,212,191,0.08)]">
          <svg viewBox="0 0 400 300" className="absolute inset-0 size-full" preserveAspectRatio="xMidYMid slice">
            <defs>
              <pattern id="map-grid" width="20" height="20" patternUnits="userSpaceOnUse">
                <path d="M20 0H0V20" fill="none" stroke="rgba(94,234,212,0.06)" strokeWidth="1" />
              </pattern>
              <filter id="map-glow" x="-50%" y="-50%" width="200%" height="200%">
                <feGaussianBlur stdDeviation="3" result="b" />
                <feMerge>
                  <feMergeNode in="b" />
                  <feMergeNode in="SourceGraphic" />
                </feMerge>
              </filter>
            </defs>
            <rect width="400" height="300" fill="url(#map-grid)" />
            {/* река */}
            <path d="M-20 210 C 90 180, 170 250, 420 170" stroke="rgba(14,116,144,0.35)" strokeWidth="26" fill="none" />
            <path d="M-20 210 C 90 180, 170 250, 420 170" stroke="rgba(94,234,212,0.18)" strokeWidth="1" fill="none" strokeDasharray="3 6" />
            {/* улицы */}
            <g stroke="rgba(94,234,212,0.35)" strokeWidth="1.2" fill="none">
              <path d="M0 83 H400 M0 97 H400" />
              <path d="M113 0 V300 M127 0 V300" />
              <path d="M283 0 V300 M297 0 V300" />
              <path d="M0 36 L400 136 M0 45 L400 145" strokeOpacity="0.6" />
            </g>
            {/* дома */}
            <g fill="rgba(94,234,212,0.04)" stroke="rgba(94,234,212,0.28)" strokeWidth="1">
              <rect x="140" y="104" width="64" height="40" rx="4" />
              <rect x="20" y="104" width="86" height="56" rx="4" />
              <rect x="306" y="20" width="80" height="56" rx="4" />
              <rect x="20" y="10" width="86" height="64" rx="4" />
              <rect x="306" y="104" width="80" height="44" rx="4" />
              <rect x="140" y="160" width="60" height="30" rx="4" />
            </g>
            {/* маршрут от остановки до входа */}
            <circle cx="120" cy="250" r="4" fill="#99f6e4" />
            <path className="map-route" d="M120 250 V104 Q120 90 134 90 H245 V112" fill="none" stroke="#5eead4" strokeWidth="2" strokeDasharray="5 6" strokeLinecap="round" filter="url(#map-glow)" />
            {/* клиника */}
            <rect x="214" y="104" width="62" height="40" rx="4" fill="rgba(94,234,212,0.22)" stroke="#5eead4" strokeWidth="1.5" filter="url(#map-glow)" />
            <circle className="map-pulse" cx="245" cy="124" r="10" fill="none" stroke="#5eead4" strokeWidth="1.5" />
            <circle cx="245" cy="124" r="5" fill="#ecfdf8" filter="url(#map-glow)" />
          </svg>
          <span className="absolute top-[24%] left-[54%] rounded-full bg-primary px-3 py-1 text-sm font-semibold text-on-primary shadow-[0_0_20px_rgba(94,234,212,0.6)]">Ольха</span>
          <span className="absolute bottom-[12%] left-[33%] rounded-full border border-line bg-black/50 px-2.5 py-0.5 text-xs text-muted backdrop-blur">Остановка, 3 минуты</span>
        </div>
      </div>
    </section>
  );
}

/* ——— Подвал ——— */

function Footer() {
  return (
    <footer data-header="dark" className="border-t border-line bg-black/35 py-12 text-white/80">
      <div className="container-page grid gap-8 md:grid-cols-[1fr_auto]">
        <div>
          <Logo inverted />
          <p className="mt-4 max-w-[38rem] text-sm">
            {clinic.legalName}. {clinic.license}. Все данные на сайте вымышлены и служат примером.
          </p>
        </div>
        <p className="text-sm md:text-right">
          {clinic.city}, {clinic.address}
          <br />
          <a href={clinic.phoneHref} className="text-white underline-offset-4 hover:underline">
            {clinic.phone}
          </a>
        </p>
        <p className="border-t border-white/15 pt-6 text-base font-semibold text-white md:col-span-2">
          Имеются противопоказания. Необходима консультация специалиста.
        </p>
      </div>
    </footer>
  );
}
