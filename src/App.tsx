import { useCallback, useMemo, useState } from 'react';
import { Accessibility, Clock, FlaskConical, MapPin, Phone, ReceiptText } from 'lucide-react';
import { Header, Logo } from '@/components/Header';
import { BookingWidget } from '@/components/BookingWidget';
import { Accordion } from '@/components/ui/accordion';
import {
  clinic,
  directions,
  doctors,
  experience,
  formatPrice,
  getDirection,
  services,
  type DirectionId,
} from '@/data/clinic';
import { nearestFree, nearestLabel } from '@/lib/schedule';
import { cn } from '@/lib/utils';

export default function App() {
  const [doctorId, setDoctorId] = useState(doctors[0].id);
  const [booked, setBooked] = useState<Set<string>>(() => new Set());

  const goToBooking = useCallback((id?: string) => {
    if (id) setDoctorId(id);
    const widget = document.getElementById('zapis');
    widget?.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
    // Фокус на выбор врача — чтобы с клавиатуры не начинать с начала страницы
    widget?.querySelector<HTMLSelectElement>('select')?.focus({ preventScroll: true });
  }, []);

  return (
    <>
      <a href="#main" className="sr-only z-50 rounded-lg bg-surface px-4 py-2 focus:not-sr-only focus:fixed focus:top-3 focus:left-3">
        Перейти к содержимому
      </a>
      <div className="bg-ink text-center text-sm text-white/90">
        <p className="container-page py-2">Демонстрационный сайт: клиника, врачи, адрес и цены вымышлены.</p>
      </div>
      <Header onBook={() => goToBooking()} />

      <main id="main">
        <Hero doctorId={doctorId} setDoctorId={setDoctorId} booked={booked} onBooked={(k) => setBooked((s) => new Set(s).add(k))} />
        <Directions onPick={(dir) => goToBooking(doctors.find((d) => d.direction === dir)!.id)} />
        <Doctors booked={booked} onBook={goToBooking} />
        <FirstVisit />
        <Prices />
        <Faq />
        <Contacts />
      </main>
      <Footer />
    </>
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
    <section id="top">
      <div className="container-page grid items-start gap-x-14 gap-y-10 py-10 sm:py-14 lg:grid-cols-[minmax(0,1fr)_minmax(0,31rem)] lg:grid-rows-[auto_1fr] lg:py-20">
        <div className="lg:pt-6">
          <p className="mb-4 inline-flex items-center gap-2 rounded-full bg-free-soft px-3 py-1 text-sm font-medium text-free" aria-live="polite">
            <span className="size-2 rounded-full bg-free" aria-hidden />
            {soonest ? `Ближайшее свободное время — ${nearestLabel(soonest.date, soonest.time)}` : 'Запись по телефону'}
          </p>
          <h1 className="text-[2.5rem] leading-[1.05] font-bold tracking-[-0.02em] sm:text-[3.25rem] lg:text-[3.75rem]">
            Врачи для всей семьи в одном доме на Примерной
          </h1>
          <p className="mt-5 max-w-[34rem] text-lg text-muted">
            Терапевт, педиатр, кардиолог и ещё пять специалистов. Выберите врача и свободное время — запись занимает минуту,
            перезванивать не нужно.
          </p>
        </div>
        <div className="lg:col-start-2 lg:row-span-2 lg:row-start-1">
          <BookingWidget doctorId={props.doctorId} onDoctorChange={props.setDoctorId} booked={props.booked} onBooked={props.onBooked} />
        </div>
        <div>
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
        </div>
      </div>
    </section>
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

/** «Приём от …», а если приёмов в прайсе нет (УЗИ) — «от …» по всем услугам */
const priceHint = (dir: DirectionId) => {
  const list = services.filter((s) => s.direction === dir);
  const visits = list.filter((s) => s.name.includes('первичный'));
  const pool = visits.length ? visits : list;
  return `${visits.length ? 'приём от' : 'от'} ${formatPrice(Math.min(...pool.map((s) => s.price)))}`;
};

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

/* ——— Врачи ——— */

function Doctors({ booked, onBook }: { booked: ReadonlySet<string>; onBook: (id: string) => void }) {
  const now = useMemo(() => new Date(), []);
  return (
    <section aria-labelledby="vrachi" className="py-16 sm:py-20">
      <div className="container-page">
        <SectionHead id="vrachi" title="Врачи" lead="Восемь врачей, у каждого — своё расписание. Ближайшее свободное время обновляется вместе с записью." />
        <ul className="grid gap-x-8 gap-y-6 sm:grid-cols-2 lg:grid-cols-4">
          {doctors.map((d) => {
            const next = nearestFree(d, booked, now);
            const initials = d.name.split(' ').slice(0, 2).map((w) => w[0]).join('');
            return (
              <li key={d.id} className="flex flex-col rounded-2xl border border-line bg-surface p-5">
                <div className="mb-3 flex items-center gap-3">
                  <span aria-hidden className="flex size-14 shrink-0 items-center justify-center rounded-full bg-primary-soft font-display text-lg font-bold text-primary-strong">
                    {initials}
                  </span>
                  <p className="text-[0.9375rem] leading-snug font-medium text-primary">
                    {d.role}
                    <br />
                    <span className="font-normal text-muted">
                      стаж {experience(d)}, приём {formatPrice(d.price)}
                    </span>
                  </p>
                </div>
                <h3 className="text-lg leading-snug font-semibold">{d.name}</h3>
                <p className="mt-2 text-[0.9375rem] text-muted">{d.note}</p>
                <p className="mt-3 flex items-start gap-2 text-[0.9375rem]">
                  <span className={cn('mt-[0.55rem] size-2 shrink-0 rounded-full', next ? 'bg-free' : 'bg-edge')} aria-hidden />
                  {next ? <span>Ближайшее: {nearestLabel(next.date, next.time, now)}</span> : <span className="text-muted">Нет окон на две недели</span>}
                </p>
                <div className="mt-auto pt-4">
                  <button type="button" onClick={() => onBook(d.id)} className="btn-quiet w-full" aria-label={`Записаться к врачу: ${d.shortName}, ${d.role.toLowerCase()}`}>
                    Записаться
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}

/* ——— Первый визит: настоящая последовательность, поэтому нумерация ——— */

function FirstVisit() {
  const steps = [
    { title: 'Выберите время', text: 'На сайте или по телефону. Накануне администратор позвонит и напомнит.' },
    { title: 'Придите за 10 минут', text: 'Возьмите паспорт, для ребёнка — свидетельство о рождении. Если есть, захватите прошлые анализы.' },
    { title: 'Уйдите с планом', text: 'Врач объяснит диагноз и лечение. Заключение и назначения придут на почту в тот же день.' },
  ];
  return (
    <section aria-labelledby="vizit" className="bg-primary-strong py-16 text-white sm:py-20">
      <div className="container-page">
        <h2 id="vizit" className="mb-10 max-w-[40rem] text-[2rem] leading-tight font-bold tracking-[-0.015em] text-white sm:text-[2.5rem]">
          Как пройдёт первый приём
        </h2>
        <ol className="grid gap-8 md:grid-cols-3 md:gap-10">
          {steps.map((s, i) => (
            <li key={s.title} className="border-t border-white/25 pt-5">
              <span className="font-display text-4xl font-bold text-white/50 tabular-nums" aria-hidden>
                {i + 1}
              </span>
              <h3 className="mt-2 text-xl font-semibold text-white">{s.title}</h3>
              <p className="mt-2 text-white/85">{s.text}</p>
            </li>
          ))}
        </ol>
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
      active ? 'border-primary bg-primary text-white' : 'border-line bg-surface text-ink hover:border-primary hover:text-primary',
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
        {/* Схематичная карта: декоративная, адрес продублирован текстом слева */}
        <div aria-hidden className="relative aspect-[4/3] overflow-hidden rounded-3xl border border-line bg-page">
          <svg viewBox="0 0 400 300" className="absolute inset-0 size-full" preserveAspectRatio="xMidYMid slice">
            <rect width="400" height="300" fill="#eaf3f1" />
            <path d="M-20 210 C 90 180, 170 250, 420 170" stroke="#bfdbe0" strokeWidth="26" fill="none" />
            <g stroke="#fff" strokeWidth="14" fill="none" strokeLinecap="round">
              <path d="M0 90 H400" />
              <path d="M120 0 V300" />
              <path d="M290 0 V300" />
              <path d="M0 40 L400 140" strokeWidth="9" />
            </g>
            <g fill="#d6e7e3">
              <rect x="140" y="104" width="64" height="40" rx="6" />
              <rect x="214" y="104" width="62" height="40" rx="6" />
              <rect x="20" y="104" width="86" height="56" rx="6" />
              <rect x="306" y="20" width="80" height="56" rx="6" />
              <rect x="20" y="10" width="86" height="64" rx="6" />
            </g>
            <rect x="214" y="104" width="62" height="40" rx="6" fill="var(--color-primary)" />
            <circle cx="245" cy="124" r="7" fill="#fff" />
          </svg>
          <span className="absolute top-[30%] left-[54%] rounded-full bg-surface px-3 py-1 text-sm font-semibold text-ink shadow-sm">Ольха</span>
        </div>
      </div>
    </section>
  );
}

/* ——— Подвал ——— */

function Footer() {
  return (
    <footer className="bg-ink py-12 text-white/80">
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
