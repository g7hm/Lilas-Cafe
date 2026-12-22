import { HOURS } from './site';

export type OpenStatus = {
  isOpen: boolean;
  /** 0 = Monday … 6 = Sunday */
  todayIndex: number;
  label: string;
};

/** Returns the current weekday index (0 = Monday) and minutes since midnight in London. */
export function getLondonNow(now: Date = new Date()): { dayIndex: number; minutes: number } {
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
  const index = dayIndex <= 4 ? 0 : dayIndex === 5 ? 1 : 2;
  const today = HOURS[index];

  if (minutes >= today.open && minutes < today.close) {
    return { isOpen: true, todayIndex: index, label: `Open now · until ${today.closeLabel}` };
  }

  if (minutes < today.open) {
    return { isOpen: false, todayIndex: index, label: `Opens today at ${today.openLabel}` };
  }

  const nextIndex = dayIndex === 6 ? 0 : index === 0 ? 1 : index === 1 ? 2 : 0;
  const next = HOURS[nextIndex];
  const nextDay = nextIndex === 0 ? 'Monday' : nextIndex === 1 ? 'Saturday' : 'Sunday';
  return { isOpen: false, todayIndex: index, label: `Closed · opens ${nextDay} at ${next.openLabel}` };
}
