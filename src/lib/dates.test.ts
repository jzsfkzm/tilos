import {
  dayKey,
  formatClock,
  formatDay,
  formatShortDateTime,
  formatTime,
  formatTimeRange,
} from './dates';

// Jest runs in UTC (see jest.config.js), so every expectation below only holds if the
// code converts to Budapest time itself.

describe('formatTime', () => {
  test('shows Budapest time in winter, one hour ahead of UTC', () => {
    expect(formatTime(Date.UTC(2026, 11, 3, 14, 0))).toBe('15:00');
  });

  test('shows Budapest time in summer, two hours ahead of UTC', () => {
    expect(formatTime(Date.UTC(2026, 5, 11, 13, 0))).toBe('15:00');
  });

  test('pads early hours and wraps past midnight', () => {
    expect(formatTime(Date.UTC(2026, 11, 3, 2, 5))).toBe('03:05');
    expect(formatTime(Date.UTC(2026, 11, 3, 23, 0))).toBe('00:00');
  });
});

test('formatTimeRange joins start and end', () => {
  expect(formatTimeRange(Date.UTC(2026, 11, 3, 14, 0), Date.UTC(2026, 11, 3, 15, 30))).toBe(
    '15:00–16:30',
  );
});

test('formatShortDateTime gives a compact date with time', () => {
  expect(formatShortDateTime(Date.UTC(2026, 11, 3, 14, 0))).toBe('dec. 3. 15:00');
});

describe('dayKey', () => {
  test('is the Budapest calendar day', () => {
    expect(dayKey(Date.UTC(2026, 11, 3, 14, 0))).toBe('2026-12-03');
  });

  test('rolls over at Budapest midnight, not UTC midnight', () => {
    expect(dayKey(Date.UTC(2026, 11, 3, 22, 59))).toBe('2026-12-03');
    expect(dayKey(Date.UTC(2026, 11, 3, 23, 0))).toBe('2026-12-04');
  });
});

describe('formatDay', () => {
  const now = Date.UTC(2026, 11, 4, 14, 24);

  test('marks today', () => {
    expect(formatDay(Date.UTC(2026, 11, 4, 6, 0), now)).toBe('Ma · december 4., péntek');
  });

  test('marks yesterday', () => {
    expect(formatDay(Date.UTC(2026, 11, 3, 14, 0), now)).toBe('Tegnap · december 3., csütörtök');
  });

  test('marks yesterday across a month boundary', () => {
    const firstOfMonth = Date.UTC(2026, 11, 1, 10, 0);
    expect(formatDay(Date.UTC(2026, 10, 30, 10, 0), firstOfMonth)).toBe(
      'Tegnap · november 30., hétfő',
    );
  });

  test('gives the plain date for earlier days', () => {
    expect(formatDay(Date.UTC(2026, 11, 2, 14, 0), now)).toBe('december 2., szerda');
  });

  test('adds the year when it is not the current one', () => {
    expect(formatDay(Date.UTC(2025, 11, 31, 10, 0), now)).toBe('2025. december 31., szerda');
  });
});

describe('formatClock', () => {
  test('shows minutes and seconds under an hour', () => {
    expect(formatClock(0)).toBe('0:00');
    expect(formatClock(125.9)).toBe('2:05');
  });

  test('adds hours when there are any', () => {
    expect(formatClock(3723)).toBe('1:02:03');
  });

  test('never goes negative', () => {
    expect(formatClock(-5)).toBe('0:00');
  });
});
