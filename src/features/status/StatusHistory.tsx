import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import { useTheme } from '@mui/material/styles';
import { useQuery } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';
import { useLanguage, useMessages } from '../../i18n/language';
import { useNow } from '../../lib/useNow';

type Result = { status: number | null; ms: number; available?: boolean };
type Sample = { time: number; website: Result; api: Result; archive?: Result; stream?: Result };
type Counts = { success: number; total: number };
type Hour = { time: number; website: Counts; api: Counts; archive?: Counts; stream?: Counts };
type History = { samples: Sample[]; hours: Hour[] };
const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const MINUTES = 6 * 60;
const TARGETS = ['stream', 'archive', 'website', 'api'] as const;
const AVAILABLE_COLOR = '#5b9b69';
const FAILURE_COLOR = '#c83e3e';

/** Use the available width so the chart fits the drawer at any screen size. */
function useChartWidth() {
  const ref = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(200);
  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    const update = () => {
      if (element.clientWidth > 0) setWidth(element.clientWidth);
    };
    update();
    if (typeof ResizeObserver === 'undefined') {
      window.addEventListener('resize', update);
      return () => window.removeEventListener('resize', update);
    }
    const observer = new ResizeObserver(update);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  return { ref, width };
}

function isResult(value: unknown): value is Result {
  if (!value || typeof value !== 'object') return false;
  const result = value as Record<string, unknown>;
  return (
    (typeof result.status === 'number' || result.status === null) &&
    typeof result.ms === 'number' &&
    (result.available === undefined || typeof result.available === 'boolean')
  );
}

function isAvailable(result: Result): boolean {
  return (
    result.status !== null &&
    result.status >= 200 &&
    result.status < 400 &&
    result.available !== false
  );
}

function isSample(value: unknown): value is Sample {
  if (!value || typeof value !== 'object') return false;
  const sample = value as Record<string, unknown>;
  return (
    typeof sample.time === 'number' &&
    isResult(sample.website) &&
    isResult(sample.api) &&
    (sample.archive === undefined || isResult(sample.archive)) &&
    (sample.stream === undefined || isResult(sample.stream))
  );
}

function isCounts(value: unknown): value is Counts {
  if (!value || typeof value !== 'object') return false;
  const counts = value as Record<string, unknown>;
  return (
    typeof counts.success === 'number' &&
    typeof counts.total === 'number' &&
    Number.isInteger(counts.success) &&
    Number.isInteger(counts.total) &&
    counts.success >= 0 &&
    counts.total >= counts.success
  );
}

function isHour(value: unknown): value is Hour {
  if (!value || typeof value !== 'object') return false;
  const hour = value as Record<string, unknown>;
  return (
    typeof hour.time === 'number' &&
    isCounts(hour.website) &&
    isCounts(hour.api) &&
    (hour.archive === undefined || isCounts(hour.archive)) &&
    (hour.stream === undefined || isCounts(hour.stream))
  );
}

function isoWeek(date: Date): number {
  const day = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  day.setUTCDate(day.getUTCDate() + 4 - (day.getUTCDay() || 7));
  const yearStart = Date.UTC(day.getUTCFullYear(), 0, 1);
  return Math.ceil(((day.getTime() - yearStart) / (24 * HOUR) + 1) / 7);
}

async function getHistory(): Promise<History> {
  const response = await fetch('/tilos-status.json', { cache: 'no-store' });
  if (!response.ok) throw new Error('Status history unavailable');
  const data: unknown = await response.json();
  // Hourly summaries share the array with samples, so older open tabs keep working.
  if (Array.isArray(data)) return { samples: data.filter(isSample), hours: data.filter(isHour) };
  throw new Error('Invalid status history');
}

export function StatusHistory() {
  const t = useMessages();
  const { data, isPending, isError } = useQuery({
    queryKey: ['tilos-status'],
    queryFn: getHistory,
    refetchInterval: MINUTE,
    retry: false,
  });
  if (isPending) return <Typography>{t.loading}</Typography>;
  if (isError) return <Typography>{t.statusUnavailable}</Typography>;
  return (
    <>
      <StatusChart data={data.samples} />
      <MonthlyChart data={data.hours} />
    </>
  );
}

/** Labels live inside the plot so the time series can use the full drawer width. */
function availability(success: number, total: number, language: string): string | null {
  return total
    ? new Intl.NumberFormat(language, { style: 'percent', maximumFractionDigits: 2 }).format(
        success / total,
      )
    : null;
}

function RowLabels({ percentages }: { percentages: (string | null)[] }) {
  const t = useMessages();
  const theme = useTheme();
  const labels = [t.statusShortStream, t.statusShortArchive, t.statusShortWebsite, t.statusApi];
  return (
    <g aria-hidden="true" pointerEvents="none">
      {labels.map((name, row) => {
        const label = `${name} ${percentages[row] ?? '–'}`;
        const width = Math.max(28, Array.from(label).length * 6 + 12);
        const y = 24 + row * 28;
        return (
          <g key={label}>
            <rect
              data-row-label="true"
              x={2}
              y={y}
              rx={9}
              width={width}
              height={18}
              fill={theme.palette.background.paper}
              fillOpacity={0.85}
            />
            <text
              x={2 + width / 2}
              y={y + 13}
              textAnchor="middle"
              fontSize={10}
              fill={theme.palette.text.primary}
            >
              {label}
            </text>
          </g>
        );
      })}
    </g>
  );
}

function StatusChart({ data }: { data: Sample[] }) {
  const t = useMessages();
  const language = useLanguage();
  const theme = useTheme();
  const now = useNow(MINUTE);
  const { ref, width } = useChartWidth();
  const column = width / MINUTES;
  const labelStep = Math.max(1, Math.ceil(36 / (60 * column)));
  const end = Math.floor(now / MINUTE) * MINUTE + MINUTE;
  const start = end - MINUTES * MINUTE;
  // Keep the latest result if the collector ran twice within one minute.
  const byMinute = new Map<number, Sample>();
  for (const sample of data) {
    const minute = Math.floor(sample.time / MINUTE) * MINUTE;
    if (minute >= start && minute < end && sample.time > (byMinute.get(minute)?.time ?? 0)) {
      byMinute.set(minute, sample);
    }
  }
  const names = {
    website: t.statusWebsite,
    api: t.statusApi,
    archive: t.statusArchive,
    stream: t.statusStream,
  };
  const counts = TARGETS.map((target) => {
    const results = [...byMinute.values()]
      .map((sample) => sample[target])
      .filter((result) => result !== undefined);
    const success = results.filter(isAvailable).length;
    return { success, total: results.length };
  });
  const percentages = counts.map(({ success, total }) => availability(success, total, language));
  const summaries = TARGETS.map((target, index) => {
    const { success, total } = counts[index];
    return (
      t.statusSummary(names[target], success, total - success, MINUTES - total) +
      `, ${t.statusAvailability(percentages[index] ?? t.statusNoData)}`
    );
  });
  return (
    <Box ref={ref} sx={{ minWidth: 0 }}>
      <Box
        component="svg"
        role="img"
        aria-label={[t.statusDescription, t.statusRowsOrder, ...summaries].join(' ')}
        width="100%"
        height={136}
        sx={{ display: 'block' }}
      >
        {Array.from({ length: MINUTES }, (_, index) => {
          const minute = start + index * MINUTE;
          return new Date(minute).getMinutes() === 0 ? (
            <line
              key={minute}
              x1={index * column}
              x2={index * column}
              y1={18}
              y2={132}
              stroke={theme.palette.text.primary}
              strokeWidth={1}
              strokeOpacity={0.8}
            />
          ) : null;
        })}
        {Array.from({ length: MINUTES }, (_, index) => {
          const minute = start + index * MINUTE;
          const sample = byMinute.get(minute);
          const isHour = new Date(minute).getMinutes() === 0;
          const time = new Date(minute).toLocaleString(language, {
            month: 'short',
            day: 'numeric',
            hour: '2-digit',
            minute: '2-digit',
          });
          return (
            <g key={minute}>
              {isHour &&
                Math.floor(minute / HOUR) % labelStep === 0 &&
                index * column >= 18 &&
                index * column <= width - 18 && (
                  <text
                    data-hour-label="true"
                    x={index * column}
                    y={14}
                    textAnchor="middle"
                    fill="currentColor"
                    fontSize="11"
                  >
                    {new Date(minute).toLocaleTimeString(language, {
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </text>
                )}
              {TARGETS.map((target, row) => {
                const result = sample?.[target];
                const success = result !== undefined && isAvailable(result);
                const label = t.statusMinute(
                  time,
                  !result ? t.statusNoData : success ? t.statusSuccess : t.statusFailure,
                );
                return (
                  <rect
                    key={target}
                    x={index * column}
                    y={22 + row * 28}
                    width={column}
                    height={22}
                    shapeRendering="crispEdges"
                    fill={
                      !result ? theme.palette.grey[500] : success ? AVAILABLE_COLOR : FAILURE_COLOR
                    }
                  >
                    <title>{label}</title>
                  </rect>
                );
              })}
            </g>
          );
        })}
        <RowLabels percentages={percentages} />
      </Box>
    </Box>
  );
}

function MonthlyChart({ data }: { data: Hour[] }) {
  const t = useMessages();
  const language = useLanguage();
  const theme = useTheme();
  const now = useNow(MINUTE);
  const { ref, width } = useChartWidth();
  const hours = 30 * 24;
  const column = width / hours;
  const end = Math.floor(now / HOUR) * HOUR + HOUR;
  const start = end - hours * HOUR;
  const monday = new Date(start);
  monday.setHours(0, 0, 0, 0);
  monday.setDate(monday.getDate() - ((monday.getDay() + 6) % 7));
  const weeks: { start: number; end: number; number: number }[] = [];
  while (monday.getTime() < end) {
    const weekStart = monday.getTime();
    const number = isoWeek(monday);
    monday.setDate(monday.getDate() + 7);
    weeks.push({ start: weekStart, end: monday.getTime(), number });
  }
  const byHour = new Map(
    data.filter((hour) => hour.time >= start && hour.time < end).map((hour) => [hour.time, hour]),
  );
  const names = {
    website: t.statusWebsite,
    api: t.statusApi,
    archive: t.statusArchive,
    stream: t.statusStream,
  };
  const counts = TARGETS.map((target) => {
    const counts = [...byHour.values()]
      .map((hour) => hour[target])
      .filter((item) => item !== undefined);
    const total = counts.reduce((sum, item) => sum + item.total, 0);
    const success = counts.reduce((sum, item) => sum + item.success, 0);
    return { success, total, missing: hours - counts.filter((item) => item.total > 0).length };
  });
  const percentages = counts.map(({ success, total }) => availability(success, total, language));
  const summaries = TARGETS.map((target, index) => {
    const { success, total, missing } = counts[index];
    return (
      t.statusMonthSummary(names[target], success, total, missing) +
      `, ${t.statusAvailability(percentages[index] ?? t.statusNoData)}`
    );
  });
  return (
    <Box ref={ref} sx={{ mt: 2, minWidth: 0 }}>
      <Box
        component="svg"
        role="img"
        aria-label={[t.statusMonth, t.statusMonthDescription, t.statusRowsOrder, ...summaries].join(
          ' ',
        )}
        width="100%"
        height={136}
        sx={{ display: 'block' }}
      >
        {Array.from({ length: hours }, (_, index) => {
          const hour = start + index * HOUR;
          const date = new Date(hour);
          return date.getDay() === 1 && date.getHours() === 0 ? (
            <line
              key={hour}
              x1={index * column}
              x2={index * column}
              y1={18}
              y2={132}
              stroke={theme.palette.text.primary}
              strokeWidth={1}
              strokeOpacity={0.8}
            />
          ) : null;
        })}
        {weeks.map((week) => {
          const left = Math.max(start, week.start);
          const right = Math.min(end, week.end);
          const blockWidth = ((right - left) / (hours * HOUR)) * width;
          return blockWidth >= 40 ? (
            <text
              key={week.start}
              x={(((left + right) / 2 - start) / (hours * HOUR)) * width}
              y={14}
              textAnchor="middle"
              fill="currentColor"
              fontSize="11"
            >
              {t.statusWeek(week.number)}
            </text>
          ) : null;
        })}
        {Array.from({ length: hours }, (_, index) => {
          const hour = start + index * HOUR;
          const date = new Date(hour);
          const time = date.toLocaleString(language, {
            month: 'short',
            day: 'numeric',
            hour: '2-digit',
            minute: '2-digit',
          });
          return (
            <g key={hour}>
              {TARGETS.map((target, row) => {
                const counts = byHour.get(hour)?.[target];
                const successHeight = counts?.total ? (22 * counts.success) / counts.total : 0;
                const label = counts?.total
                  ? t.statusHourCounts(time, counts.success, counts.total)
                  : t.statusMinute(time, t.statusNoData);
                return (
                  <g key={target}>
                    <title>{label}</title>
                    <rect
                      x={index * column}
                      y={22 + row * 28}
                      width={column}
                      height={22}
                      shapeRendering="crispEdges"
                      fill={counts?.total ? FAILURE_COLOR : theme.palette.grey[500]}
                    />
                    {successHeight > 0 && (
                      <rect
                        x={index * column}
                        y={22 + row * 28 + 22 - successHeight}
                        width={column}
                        height={successHeight}
                        shapeRendering="crispEdges"
                        fill={AVAILABLE_COLOR}
                      />
                    )}
                  </g>
                );
              })}
            </g>
          );
        })}
        <RowLabels percentages={percentages} />
      </Box>
    </Box>
  );
}
