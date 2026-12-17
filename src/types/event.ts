export type EventMode = 'datetime' | 'dates_only';

export interface TimefulEvent {
  id: string;
  name: string;
  mode: EventMode;
  dates: string[]; // Sorted YYYY-MM-DD strings
  startHour: number; // 0-23 (e.g. 9 for 9:00 AM)
  endHour: number; // 1-24 (e.g. 17 for 5:00 PM)
  customDayTimes?: Record<string, { startHour: number; endHour: number }>;
  incrementMinutes: 15 | 30 | 60;
  timezone: string; // IANA timezone string, e.g. 'Asia/Taipei'
  creatorId?: string | null;
  creatorName?: string | null;
  hideResponsesFromGuests?: boolean;
  collectEmails?: boolean;
  createdAt: number;
}

export interface EventResponse {
  id: string;
  name: string;
  email?: string;
  userId?: string | null;
  /**
   * Canonical slot keys:
   * - For 'datetime' mode: ISO UTC string representing the start of the slot, e.g. "2026-12-20T09:00:00.000Z"
   *   OR for simplicity and exact DST-safe matching: "YYYY-MM-DD|HH:MM" in the event's base timezone,
   *   converted dynamically when viewing in another timezone.
   * - For 'dates_only' mode: "YYYY-MM-DD"
   */
  slots: string[];
  updatedAt: number;
}
