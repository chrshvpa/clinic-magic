// Все данные вымышлены: клиника, врачи, адрес, лицензия и цены — демо.

export const clinic = {
  name: 'Ольха',
  fullName: 'Семейная клиника «Ольха»',
  legalName: 'ООО «Ольха» (демо)',
  city: 'Нижний Новгород',
  address: 'ул. Примерная, 8',
  addressNote: 'Первый этаж, отдельный вход с пандусом. Парковка во дворе.',
  phone: '+7 (831) 000-00-00',
  phoneHref: 'tel:+78310000000',
  email: 'hello@example.ru',
  hours: [
    { days: 'Понедельник — пятница', time: '8:00–20:00' },
    { days: 'Суббота', time: '9:00–16:00' },
    { days: 'Воскресенье', time: 'выходной' },
  ],
  license: 'Лицензия Л041-00000-52/00000000 от 01.02.2024 (демо)',
} as const;

export type DirectionId = 'therapy' | 'pediatrics' | 'cardiology' | 'neurology' | 'gynecology' | 'ent' | 'ultrasound';

export interface Direction {
  id: DirectionId;
  name: string;
  /** С чем приходят — словами пациента */
  about: string;
}

export const directions: Direction[] = [
  { id: 'therapy', name: 'Терапия', about: 'Температура, давление, кашель, больничный и справки' },
  { id: 'pediatrics', name: 'Педиатрия', about: 'Дети с рождения: осмотры, прививки, справки в сад и школу' },
  { id: 'cardiology', name: 'Кардиология', about: 'Боль и тяжесть в груди, перебои в сердце, подбор таблеток от давления' },
  { id: 'neurology', name: 'Неврология', about: 'Головная боль, боль в спине и шее, онемение, плохой сон' },
  { id: 'gynecology', name: 'Гинекология', about: 'Ежегодный осмотр, планирование и ведение беременности' },
  { id: 'ent', name: 'ЛОР', about: 'Боль в горле и ухе, заложенность носа, храп — взрослым и детям' },
  { id: 'ultrasound', name: 'УЗИ', about: 'Брюшная полость, щитовидная железа, почки, беременность' },
];

export interface Doctor {
  id: string;
  name: string;
  shortName: string;
  direction: DirectionId;
  role: string;
  since: number;
  note: string;
  slotMinutes: number;
  /** 1 — пн … 6 — сб */
  workDays: number[];
  from: string;
  to: string;
  price: number;
}

export const doctors: Doctor[] = [
  {
    id: 'gromova', name: 'Громова Наталья Сергеевна', shortName: 'Громова Н. С.', direction: 'therapy',
    role: 'Терапевт', since: 2008, note: 'Высшая категория. Ведёт пациентов с хроническими болезнями годами.',
    slotMinutes: 30, workDays: [1, 2, 3, 4, 5], from: '08:00', to: '14:00', price: 1800,
  },
  {
    id: 'yasin', name: 'Ясин Тимур Ринатович', shortName: 'Ясин Т. Р.', direction: 'therapy',
    role: 'Терапевт', since: 2017, note: 'Принимает вечером и по субботам — удобно после работы.',
    slotMinutes: 30, workDays: [1, 3, 5, 6], from: '14:00', to: '20:00', price: 1600,
  },
  {
    id: 'demina', name: 'Дёмина Ксения Олеговна', shortName: 'Дёмина К. О.', direction: 'pediatrics',
    role: 'Педиатр', since: 2011, note: 'Первая категория. Детей до года смотрит без очереди.',
    slotMinutes: 30, workDays: [1, 2, 4, 5, 6], from: '09:00', to: '15:00', price: 1900,
  },
  {
    id: 'pavlov', name: 'Павлов Вадим Андреевич', shortName: 'Павлов В. А.', direction: 'cardiology',
    role: 'Кардиолог', since: 2003, note: 'Кандидат медицинских наук. ЭКГ делает прямо на приёме.',
    slotMinutes: 40, workDays: [2, 4], from: '10:00', to: '18:00', price: 2700,
  },
  {
    id: 'lavrova', name: 'Лаврова Ирина Михайловна', shortName: 'Лаврова И. М.', direction: 'neurology',
    role: 'Невролог', since: 2012, note: 'Занимается головными болями и болью в спине.',
    slotMinutes: 40, workDays: [1, 3, 5], from: '12:00', to: '20:00', price: 2400,
  },
  {
    id: 'safonova', name: 'Сафонова Елена Викторовна', shortName: 'Сафонова Е. В.', direction: 'gynecology',
    role: 'Акушер-гинеколог', since: 2009, note: 'Высшая категория. Ведёт беременность с первого триместра.',
    slotMinutes: 30, workDays: [1, 2, 3, 4, 6], from: '09:00', to: '16:00', price: 2300,
  },
  {
    id: 'korol', name: 'Король Артём Игоревич', shortName: 'Король А. И.', direction: 'ent',
    role: 'ЛОР-врач', since: 2015, note: 'Принимает взрослых и детей с трёх лет.',
    slotMinutes: 30, workDays: [2, 3, 5, 6], from: '10:00', to: '17:00', price: 2000,
  },
  {
    id: 'egorova', name: 'Егорова Светлана Павловна', shortName: 'Егорова С. П.', direction: 'ultrasound',
    role: 'Врач УЗИ', since: 2010, note: 'Заключение выдаёт сразу после исследования.',
    slotMinutes: 20, workDays: [1, 2, 3, 4, 5, 6], from: '08:00', to: '13:00', price: 1700,
  },
];

export interface Service {
  direction: DirectionId;
  name: string;
  price: number;
  from?: boolean;
}

export const services: Service[] = [
  { direction: 'therapy', name: 'Приём терапевта, первичный', price: 1600, from: true },
  { direction: 'therapy', name: 'Приём терапевта, повторный', price: 1300 },
  { direction: 'therapy', name: 'Справка в бассейн', price: 550 },
  { direction: 'pediatrics', name: 'Приём педиатра, первичный', price: 1900 },
  { direction: 'pediatrics', name: 'Вызов педиатра на дом', price: 3600 },
  { direction: 'pediatrics', name: 'Медкарта в детский сад (026/у)', price: 4300 },
  { direction: 'cardiology', name: 'Приём кардиолога, первичный', price: 2700 },
  { direction: 'cardiology', name: 'ЭКГ с расшифровкой', price: 950 },
  { direction: 'cardiology', name: 'Холтер, сутки', price: 3300 },
  { direction: 'neurology', name: 'Приём невролога, первичный', price: 2400 },
  { direction: 'neurology', name: 'Лечебная блокада', price: 1600, from: true },
  { direction: 'gynecology', name: 'Приём гинеколога, первичный', price: 2300 },
  { direction: 'gynecology', name: 'Мазок на флору', price: 700 },
  { direction: 'ent', name: 'Приём ЛОР-врача, первичный', price: 2000 },
  { direction: 'ent', name: 'Промывание миндалин', price: 850 },
  { direction: 'ultrasound', name: 'УЗИ брюшной полости', price: 1900 },
  { direction: 'ultrasound', name: 'УЗИ щитовидной железы', price: 1500 },
  { direction: 'ultrasound', name: 'УЗИ при беременности, I триместр', price: 2500 },
];

export const getDirection = (id: DirectionId) => directions.find((d) => d.id === id)!;
export const getDoctor = (id: string) => doctors.find((d) => d.id === id)!;

export const formatPrice = (n: number) => `${n.toLocaleString('ru-RU')} ₽`;

/** «Приём от …», а если приёмов в прайсе нет (УЗИ) — «от …» по всем услугам */
export const priceHint = (dir: DirectionId) => {
  const list = services.filter((s) => s.direction === dir);
  const visits = list.filter((s) => s.name.includes('первичный'));
  const pool = visits.length ? visits : list;
  return `${visits.length ? 'приём от' : 'от'} ${formatPrice(Math.min(...pool.map((s) => s.price)))}`;
};

export const yearsWord = (n: number) => {
  const a = n % 10;
  const b = n % 100;
  if (a === 1 && b !== 11) return 'год';
  if (a >= 2 && a <= 4 && (b < 12 || b > 14)) return 'года';
  return 'лет';
};

export const experience = (d: Doctor) => {
  const years = new Date().getFullYear() - d.since;
  return `${years} ${yearsWord(years)}`;
};
