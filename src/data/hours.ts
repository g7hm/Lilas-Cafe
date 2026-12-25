import { HOURS } from './site.ts';

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

/** HOURS entry for a weekday (0 = Monday … 6 = Sunday). */
const hoursIndex = (dayIndex: number) => (dayIndex <= 4 ? 0 : dayIndex - 4);

export type OpenStatus = {
  isOpen: boolean;
  /** 0 = Monday … 6 = Sunday */
  todayIndex: number;
  label: string;
};

/** Returns the current weekday index (0 = Monday) and minutes since midnight in London. */
function getLondonNow(now: Date = new Date()): { dayIndex: number; minutes: number } {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Europe/London',
    weekday: 'short',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(now);

  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? '';
  const weekday = get('weekday');
  const map: Record<string, number> = { Mon: 0, Tue: 1, Wed: 2, Thu: 3, Fri: 4, Sat: 5, Sun: 6 };
  const hour = Number(get('hour')) % 24;
  const minute = Number(get('minute'));
  return { dayIndex: map[weekday] ?? 0, minutes: hour * 60 + minute };
}

export function getOpenStatus(now: Date = new Date()): OpenStatus {
  const { dayIndex, minutes } = getLondonNow(now);
  const index = hoursIndex(dayIndex);
  const today = HOURS[index];

  if (minutes >= today.open && minutes < today.close) {
    return { isOpen: true, todayIndex: index, label: `Open now · until ${today.closeLabel}` };
  }

  if (minutes < today.open) {
    return { isOpen: false, todayIndex: index, label: `Opens today at ${today.openLabel}` };
  }

  const nextDay = (dayIndex + 1) % 7;
  const next = HOURS[hoursIndex(nextDay)];
  return { isOpen: false, todayIndex: index, label: `Closed · opens ${DAYS[nextDay]} at ${next.openLabel}` };
}

/** Why a table can't be booked at this date (yyyy-mm-dd) and time (hh:mm), or undefined if it can. */
export function bookingTimeError(date: string, time: string, today: string, now: Date = new Date()): string | undefined {
  const day = HOURS[hoursIndex((new Date(`${date}T12:00:00Z`).getUTCDay() + 6) % 7)];
  const [hours, minutes] = time.split(':').map(Number);
  const at = hours * 60 + minutes;
  if (at < day.open || at >= day.close) return `We’re open ${day.openLabel} to ${day.closeLabel} that day.`;
  if (date === today && at <= getLondonNow(now).minutes) return 'That time has already passed today.';
}
