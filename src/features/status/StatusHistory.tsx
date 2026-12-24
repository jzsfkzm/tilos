import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import { useTheme } from '@mui/material/styles';
import { useQuery } from '@tanstack/react-query';
import { useEffect, useRef } from 'react';
import { useLanguage, useMessages } from '../../i18n/language';
import { useNow } from '../../lib/useNow';

type Result = { status: number | null; ms: number };
type Sample = { time: number; website: Result; api: Result };
type Counts = { success: number; total: number };
type Hour = { time: number; website: Counts; api: Counts };
type History = { samples: Sample[]; hours: Hour[] };
const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const MINUTES = 6 * 60;
const COLUMN = 3;

function isResult(value: unknown): value is Result {
  if (!value || typeof value !== 'object') return false;
  const result = value as Record<string, unknown>;
  return (
    (typeof result.status === 'number' || result.status === null) && typeof result.ms === 'number'
  );
}

function isSample(value: unknown): value is Sample {
  if (!value || typeof value !== 'object') return false;
  const sample = value as Record<string, unknown>;
  return typeof sample.time === 'number' && isResult(sample.website) && isResult(sample.api);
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
  return typeof hour.time === 'number' && isCounts(hour.website) && isCounts(hour.api);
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

function StatusChart({ data }: { data: Sample[] }) {
  const t = useMessages();
  const language = useLanguage();
  const theme = useTheme();
  const now = useNow(MINUTE);
  const scroll = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (scroll.current) scroll.current.scrollLeft = scroll.current.scrollWidth;
  }, []);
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
  return (
    <Box>
      <Typography variant="caption">{t.statusDescription}</Typography>
      {(['website', 'api'] as const).map((target) => {
        const results = [...byMinute.values()].map((sample) => sample[target]);
        const success = results.filter(
          (result) => result.status !== null && result.status >= 200 && result.status < 400,
        ).length;
        return (
          <Typography key={target} variant="caption" sx={{ display: 'block' }}>
            {t.statusSummary(
              target === 'website' ? t.statusWebsite : t.statusApi,
              success,
              results.length - success,
              MINUTES - results.length,
            )}
          </Typography>
        );
      })}
      <Box sx={{ display: 'flex', mt: 1 }}>
        <Box sx={{ flexShrink: 0, pr: 1, pt: '22px' }}>
          <Typography variant="caption" sx={{ display: 'block', height: 28 }}>
            {t.statusWebsite}
          </Typography>
          <Typography variant="caption" sx={{ display: 'block', height: 28 }}>
            {t.statusApi}
          </Typography>
        </Box>
        <Box
          ref={scroll}
          tabIndex={0}
          role="region"
          aria-label={t.statusHistory}
          sx={{ overflowX: 'auto', minWidth: 0 }}
        >
          <Box
            component="svg"
            role="img"
            aria-label={t.statusDescription}
            width={MINUTES * COLUMN}
            height={80}
            sx={{ display: 'block' }}
          >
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
                  {isHour && (
                    <text
                      x={index * COLUMN}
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
                  {(['website', 'api'] as const).map((target, row) => {
                    const result = sample?.[target];
                    const success =
                      result?.status != null && result.status >= 200 && result.status < 400;
                    const label = t.statusMinute(
                      time,
                      !result ? t.statusNoData : success ? t.statusSuccess : t.statusFailure,
                    );
                    return (
                      <rect
                        key={target}
                        x={index * COLUMN}
                        y={22 + row * 28}
                        width={COLUMN - 0.5}
                        height={22}
                        fill={
                          !result
                            ? theme.palette.grey[500]
                            : success
                              ? theme.palette.success.main
                              : theme.palette.error.main
                        }
                      >
                        <title>{label}</title>
                      </rect>
                    );
                  })}
                  {isHour && (
                    <line
                      x1={index * COLUMN}
                      x2={index * COLUMN}
                      y1={18}
                      y2={76}
                      stroke={theme.palette.text.primary}
                      strokeWidth={1.5}
                      strokeOpacity={0.45}
                    />
                  )}
                </g>
              );
            })}
          </Box>
        </Box>
      </Box>
    </Box>
  );
}

function MonthlyChart({ data }: { data: Hour[] }) {
  const t = useMessages();
  const language = useLanguage();
  const theme = useTheme();
  const now = useNow(MINUTE);
  const scroll = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (scroll.current) scroll.current.scrollLeft = scroll.current.scrollWidth;
  }, []);
  const hours = 30 * 24;
  const end = Math.floor(now / HOUR) * HOUR + HOUR;
  const start = end - hours * HOUR;
  const byHour = new Map(
    data.filter((hour) => hour.time >= start && hour.time < end).map((hour) => [hour.time, hour]),
  );
  return (
    <Box sx={{ mt: 2 }}>
      <Typography variant="body2">{t.statusMonth}</Typography>
      <Typography variant="caption">{t.statusMonthDescription}</Typography>
      {(['website', 'api'] as const).map((target) => {
        const counts = [...byHour.values()].map((hour) => hour[target]);
        const total = counts.reduce((sum, item) => sum + item.total, 0);
        const success = counts.reduce((sum, item) => sum + item.success, 0);
        return (
          <Typography key={target} variant="caption" sx={{ display: 'block' }}>
            {t.statusMonthSummary(
              target === 'website' ? t.statusWebsite : t.statusApi,
              success,
              total,
              hours - counts.filter((item) => item.total > 0).length,
            )}
          </Typography>
        );
      })}
      <Box sx={{ display: 'flex', mt: 1 }}>
        <Box sx={{ flexShrink: 0, pr: 1, pt: '22px' }}>
          <Typography variant="caption" sx={{ display: 'block', height: 28 }}>
            {t.statusWebsite}
          </Typography>
          <Typography variant="caption" sx={{ display: 'block', height: 28 }}>
            {t.statusApi}
          </Typography>
        </Box>
        <Box
          ref={scroll}
          tabIndex={0}
          role="region"
          aria-label={t.statusMonth}
          sx={{ overflowX: 'auto', minWidth: 0 }}
        >
          <Box
            component="svg"
            role="img"
            aria-label={t.statusMonthDescription}
            width={hours * COLUMN}
            height={80}
            sx={{ display: 'block' }}
          >
            {Array.from({ length: hours }, (_, index) => {
              const hour = start + index * HOUR;
              const date = new Date(hour);
              const time = date.toLocaleString(language, {
                month: 'short',
                day: 'numeric',
                hour: '2-digit',
                minute: '2-digit',
              });
              const dayMarker = date.getHours() === 0;
              return (
                <g key={hour}>
                  {date.getHours() === 12 && (
                    <text
                      x={index * COLUMN}
                      y={14}
                      textAnchor="middle"
                      fill="currentColor"
                      fontSize="11"
                    >
                      {date.toLocaleDateString(language, { month: 'short', day: 'numeric' })}
                    </text>
                  )}
                  {(['website', 'api'] as const).map((target, row) => {
                    const counts = byHour.get(hour)?.[target];
                    const successHeight = counts?.total ? (22 * counts.success) / counts.total : 0;
                    const label = counts?.total
                      ? t.statusHourCounts(time, counts.success, counts.total)
                      : t.statusMinute(time, t.statusNoData);
                    return (
                      <g key={target}>
                        <title>{label}</title>
                        <rect
                          x={index * COLUMN}
                          y={22 + row * 28}
                          width={COLUMN - 0.5}
                          height={22}
                          fill={counts?.total ? theme.palette.error.main : theme.palette.grey[500]}
                        />
                        {successHeight > 0 && (
                          <rect
                            x={index * COLUMN}
                            y={22 + row * 28}
                            width={COLUMN - 0.5}
                            height={successHeight}
                            fill={theme.palette.success.main}
                          />
                        )}
                      </g>
                    );
                  })}
                  {dayMarker && (
                    <line
                      x1={index * COLUMN}
                      x2={index * COLUMN}
                      y1={18}
                      y2={76}
                      stroke={theme.palette.text.primary}
                      strokeWidth={1.5}
                      strokeOpacity={0.45}
                    />
                  )}
                </g>
              );
            })}
          </Box>
        </Box>
      </Box>
    </Box>
  );
}
