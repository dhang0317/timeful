export const COMMON_TIMEZONES: string[] = [
  'Pacific/Honolulu',
  'America/Los_Angeles',
  'America/Denver',
  'America/Chicago',
  'America/New_York',
  'America/Sao_Paulo',
  'Europe/London',
  'Europe/Paris',
  'Europe/Berlin',
  'Asia/Dubai',
  'Asia/Kolkata',
  'Asia/Bangkok',
  'Asia/Shanghai',
  'Asia/Taipei',
  'Asia/Tokyo',
  'Asia/Seoul',
  'Australia/Sydney',
  'Pacific/Auckland',
];

export function getLocalTimezone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
  } catch {
    return 'UTC';
  }
}

export function getTimezoneList(): string[] {
  const local = getLocalTimezone();
  const set = new Set<string>([local, ...COMMON_TIMEZONES]);
  return Array.from(set);
}

export function formatTimezoneLabel(tz: string): string {
  try {
    const now = new Date();
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone: tz,
      timeZoneName: 'shortOffset',
    }).formatToParts(now);
    const offset = parts.find((p) => p.type === 'timeZoneName')?.value || '';
    const city = tz.split('/').pop()?.replace(/_/g, ' ') || tz;
    return `${city} (${offset})`;
  } catch {
    return tz;
  }
}

/**
 * Compute offset in minutes of `tz` relative to UTC at a reference date.
 */
export function getTimezoneOffsetMinutes(tz: string, refDate = new Date()): number {
  try {
    const utcDate = new Date(refDate.toLocaleString('en-US', { timeZone: 'UTC' }));
    const tzDate = new Date(refDate.toLocaleString('en-US', { timeZone: tz }));
    return Math.round((tzDate.getTime() - utcDate.getTime()) / 60000);
  } catch {
    return 0;
  }
}

/**
 * Format hour + minute (e.g. 9, 30) into "9:30 AM"
 */
export function formatTime12h(hour: number, minute: number): string {
  const normalizedHour = ((hour % 24) + 24) % 24;
  const period = normalizedHour >= 12 ? 'PM' : 'AM';
  const h = normalizedHour % 12 === 0 ? 12 : normalizedHour % 12;
  const m = minute.toString().padStart(2, '0');
  return minute === 0 ? `${h} ${period}` : `${h}:${m} ${period}`;
}

export function formatSlotTime(minutesFromMidnight: number): string {
  const wrapped = ((minutesFromMidnight % 1440) + 1440) % 1440;
  const h = Math.floor(wrapped / 60);
  const m = wrapped % 60;
  return formatTime12h(h, m);
}

/**
 * Format YYYY-MM-DD into { weekday: 'Mon', monthDay: 'Dec 21' }
 */
export function formatDateHeader(dateStr: string): { weekday: string; monthDay: string } {
  const [y, m, d] = dateStr.split('-').map(Number);
  const date = new Date(y, m - 1, d);
  const weekday = new Intl.DateTimeFormat('en-US', { weekday: 'short' }).format(date);
  const monthDay = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric' }).format(date);
  return { weekday, monthDay };
}

/**
 * Generate all time slot minutes-from-midnight for an event.
 */
export function generateTimeRows(startHour: number, endHour: number, incrementMinutes: number): number[] {
  const rows: number[] = [];
  const startMin = startHour * 60;
  const endMin = endHour * 60;
  for (let m = startMin; m < endMin; m += incrementMinutes) {
    rows.push(m);
  }
  return rows;
}

/**
 * Canonical slot key in event's base timezone: "YYYY-MM-DD|HH:MM"
 */
export function makeSlotKey(dateStr: string, minutesFromMidnight: number): string {
  const h = Math.floor(minutesFromMidnight / 60)
    .toString()
    .padStart(2, '0');
  const m = (minutesFromMidnight % 60).toString().padStart(2, '0');
  return `${dateStr}|${h}:${m}`;
}

/**
 * Build a Google Calendar "Add Event" URL for one-click scheduling.
 */
export function buildGoogleCalendarUrl(params: {
  title: string;
  dateStr: string;
  startMinutes: number;
  durationMinutes: number;
  details?: string;
}): string {
  const [y, m, d] = params.dateStr.split('-').map(Number);
  const start = new Date(y, m - 1, d, Math.floor(params.startMinutes / 60), params.startMinutes % 60);
  const end = new Date(start.getTime() + params.durationMinutes * 60000);

  const fmt = (dt: Date) =>
    `${dt.getFullYear()}${(dt.getMonth() + 1).toString().padStart(2, '0')}${dt
      .getDate()
      .toString()
      .padStart(2, '0')}T${dt.getHours().toString().padStart(2, '0')}${dt
      .getMinutes()
      .toString()
      .padStart(2, '0')}00`;

  const url = new URL('https://calendar.google.com/calendar/render');
  url.searchParams.set('action', 'TEMPLATE');
  url.searchParams.set('text', params.title);
  url.searchParams.set('dates', `${fmt(start)}/${fmt(end)}`);
  if (params.details) {
    url.searchParams.set('details', params.details);
  }
  return url.toString();
}

export function toDateString(date: Date): string {
  const y = date.getFullYear();
  const m = (date.getMonth() + 1).toString().padStart(2, '0');
  const d = date.getDate().toString().padStart(2, '0');
  return `${y}-${m}-${d}`;
}
