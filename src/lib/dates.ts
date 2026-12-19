import { MESSAGES, type Language } from '../i18n/messages';

// Tilos broadcasts from Budapest and its schedule is in Budapest time, so every date the
// app shows is rendered in that zone, not the viewer's.
const TIME_ZONE = 'Europe/Budapest';

// Dates are worded in the interface language. For English that is the British form,
// which like the Hungarian one uses the 24-hour clock the station's schedule is written in.
const LOCALE: Record<Language, string> = { hu: 'hu-HU', en: 'en-GB' };

// Times of day look the same in both, so one format serves.
const timeFormat = new Intl.DateTimeFormat(LOCALE.hu, {
  timeZone: TIME_ZONE,
  hour: '2-digit',
  minute: '2-digit',
});
const dayPartsFormat = new Intl.DateTimeFormat('en-US', {
  timeZone: TIME_ZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

function dateFormats(locale: string) {
  return {
    day: new Intl.DateTimeFormat(locale, {
      timeZone: TIME_ZONE,
      month: 'long',
      day: 'numeric',
      weekday: 'long',
    }),
    dayWithYear: new Intl.DateTimeFormat(locale, {
      timeZone: TIME_ZONE,
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      weekday: 'long',
    }),
    date: new Intl.DateTimeFormat(locale, {
      timeZone: TIME_ZONE,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }),
    monthDay: new Intl.DateTimeFormat(locale, {
      timeZone: TIME_ZONE,
      month: '2-digit',
      day: '2-digit',
    }),
    shortDateTime: new Intl.DateTimeFormat(locale, {
      timeZone: TIME_ZONE,
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }),
  };
}
const FORMATS: Record<Language, ReturnType<typeof dateFormats>> = {
  hu: dateFormats(LOCALE.hu),
  en: dateFormats(LOCALE.en),
};

/** "15:00" */
export function formatTime(ms: number): string {
  return timeFormat.format(ms);
}

/** "15:00–16:30" */
export function formatTimeRange(from: number, to: number): string {
  return `${formatTime(from)}–${formatTime(to)}`;
}

/** Calendar date of a broadcast, in the chosen language and Budapest time. */
export function formatDate(ms: number, language: Language): string {
  return FORMATS[language].date.format(ms);
}

/** Playlist date, including the year only when it differs from the current Budapest year. */
export function formatPlaylistDate(ms: number, now: number, language: Language): string {
  return dayKey(ms).slice(0, 4) === dayKey(now).slice(0, 4)
    ? FORMATS[language].monthDay.format(ms)
    : formatDate(ms, language);
}

/** Recent broadcast dates in Budapest calendar days; older dates remain unambiguous. */
export function formatRelativeDate(ms: number, now: number, language: Language): string {
  const broadcastDay = Date.parse(`${dayKey(ms)}T00:00:00Z`);
  const today = Date.parse(`${dayKey(now)}T00:00:00Z`);
  const dayMs = 24 * 60 * 60 * 1000;
  const days = (today - broadcastDay) / dayMs;
  const monday = today - ((new Date(today).getUTCDay() + 6) % 7) * dayMs;
  const messages = MESSAGES[language];
  if (days === 0) return messages.relativeToday;
  if (broadcastDay >= monday - 7 * dayMs && broadcastDay < monday) return messages.lastWeek;
  if (broadcastDay >= monday - 14 * dayMs && broadcastDay < monday - 7 * dayMs)
    return messages.twoWeeksAgo;
  if (days === 1) return messages.relativeYesterday;
  if (days >= 2 && broadcastDay >= monday && broadcastDay < today) return messages.thisWeek;
  return formatDate(ms, language);
}

/** "dec. 3. 15:00", or in English "3 Dec, 15:00" */
export function formatShortDateTime(ms: number, language: Language): string {
  return FORMATS[language].shortDateTime.format(ms);
}

/** The Budapest calendar day as "2026-12-03". Sorts and compares as a string. */
export function dayKey(ms: number): string {
  const parts = dayPartsFormat.formatToParts(ms);
  const part = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((p) => p.type === type)?.value ?? '';
  return `${part('year')}-${part('month')}-${part('day')}`;
}

/**
 * A heading for the day `ms` falls on: "Ma · december 4., péntek", "Tegnap · …", or the
 * plain date, with the year added once it differs from the current one.
 */
export function formatDay(ms: number, now: number, language: Language): string {
  const key = dayKey(ms);
  const today = dayKey(now);
  const sameYear = key.slice(0, 4) === today.slice(0, 4);
  const { day, dayWithYear } = FORMATS[language];
  const date = (sameYear ? day : dayWithYear).format(ms);
  if (key === today) return `${MESSAGES[language].today} · ${date}`;
  if (key === previousDayKey(today)) return `${MESSAGES[language].yesterday} · ${date}`;
  return date;
}

/** Playback position as "1:02:03", or "2:03" under an hour. */
export function formatClock(totalSeconds: number): string {
  const seconds = Math.max(0, Math.floor(totalSeconds));
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = seconds % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  return h > 0 ? `${h}:${pad(m)}:${pad(s)}` : `${m}:${pad(s)}`;
}

function previousDayKey(key: string): string {
  const [year, month, day] = key.split('-').map(Number);
  // Calendar arithmetic on the key itself, so a 23- or 25-hour day cannot skew it.
  return new Date(Date.UTC(year, month - 1, day - 1)).toISOString().slice(0, 10);
}
