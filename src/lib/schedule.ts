// Демо-расписание: детерминированно «занимает» часть слотов, чтобы картинка была правдоподобной.
// Для настоящей клиники здесь будет запрос в её МИС.
import type { Doctor } from '@/data/clinic';

export interface Slot {
  time: string;
  taken: boolean;
}

function hash(s: string) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

const toMinutes = (t: string) => {
  const [h, m] = t.split(':').map(Number);
  return h * 60 + m;
};
const fromMinutes = (n: number) => `${Math.floor(n / 60)}:${String(n % 60).padStart(2, '0')}`;

export const dateKey = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

/** Слоты врача на день; пустой массив — врач в этот день не принимает. */
export function slotsFor(doctor: Doctor, date: Date, booked: ReadonlySet<string>, now = new Date()): Slot[] {
  const weekday = date.getDay();
  if (!doctor.workDays.includes(weekday)) return [];

  const key = dateKey(date);
  const isToday = key === dateKey(now);
  const nowMinutes = now.getHours() * 60 + now.getMinutes();
  const result: Slot[] = [];

  for (let t = toMinutes(doctor.from); t + doctor.slotMinutes <= toMinutes(doctor.to); t += doctor.slotMinutes) {
    if (isToday && t <= nowMinutes + 30) continue; // на сегодня — не раньше чем через полчаса
    const time = fromMinutes(t);
    const busy = hash(`${doctor.id}|${key}|${time}`) % 100 < 45;
    result.push({ time, taken: busy || booked.has(`${doctor.id}|${key}|${time}`) });
  }
  return result;
}

export const bookingKey = (doctorId: string, date: Date, time: string) => `${doctorId}|${dateKey(date)}|${time}`;

/** Ближайший свободный слот врача в пределах двух недель. */
export function nearestFree(doctor: Doctor, booked: ReadonlySet<string>, now = new Date()) {
  for (let i = 0; i < 14; i++) {
    const day = new Date(now.getFullYear(), now.getMonth(), now.getDate() + i);
    const free = slotsFor(doctor, day, booked, now).find((s) => !s.taken);
    if (free) return { date: day, time: free.time };
  }
  return null;
}

export function nearestLabel(date: Date, time: string, now = new Date()) {
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const diff = Math.round((date.getTime() - today.getTime()) / 86400000);
  const day =
    diff === 0
      ? 'сегодня'
      : diff === 1
        ? 'завтра'
        : date.toLocaleDateString('ru-RU', { weekday: 'short', day: 'numeric', month: 'long' });
  return `${day} в ${time}`;
}
