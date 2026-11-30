import season from '../../data/season.json';

const dayMs = 86_400_000;
const start = Date.parse(season.start);
const end = Date.parse(season.end);
const localDate = new Intl.DateTimeFormat('sv-SE', { timeZone: season.timeZone, dateStyle: 'short' });
const calendarDate = new Intl.DateTimeFormat('ru-RU', { day: 'numeric', month: 'long', timeZone: 'UTC' });
const weekday = new Intl.DateTimeFormat('ru-RU', { weekday: 'short', timeZone: 'UTC' });

export const dates = Array.from({ length: (end - start) / dayMs + 1 }, (_, index) => {
  const date = new Date(start + index * dayMs);
  return { day: index + 1, iso: date.toISOString().slice(0, 10), label: `${calendarDate.format(date)}, ${weekday.format(date)}` };
});
export const seasonDay = (now = new Date()) => (Date.parse(localDate.format(now)) - start) / dayMs + 1;
export const dayId = (day: number) => String(day).padStart(2, '0');
