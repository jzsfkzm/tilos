import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import { StatusHistory } from './StatusHistory';

test('shows each minute separately, including failures and missing checks', async () => {
  const now = Date.now();
  globalThis.fetch = jest.fn().mockResolvedValue({
    ok: true,
    json: () =>
      Promise.resolve([
        { time: now - 60_000, website: { status: 200, ms: 12 }, api: { status: null, ms: 40 } },
        { time: now, website: { status: 503, ms: 8 }, api: { status: 200, ms: 30 } },
      ]),
  });
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const { container } = render(
    <QueryClientProvider client={client}>
      <StatusHistory />
    </QueryClientProvider>,
  );
  expect(
    await screen.findByText(/Weboldal: 1 sikeres, 1 sikertelen, 358 hiányzó perc/),
  ).toBeInTheDocument();
  expect(screen.getByText(/API: 1 sikeres, 1 sikertelen, 358 hiányzó perc/)).toBeInTheDocument();
  const chart = container.querySelector('svg')!;
  expect(chart.querySelectorAll('rect')).toHaveLength(2 * 6 * 60);
  expect(chart.querySelectorAll('line')).toHaveLength(6);
  expect(
    [...chart.querySelectorAll('text')].every(
      (label) => label.getAttribute('text-anchor') === 'middle',
    ),
  ).toBe(true);
  expect(
    [...chart.querySelectorAll('text')].every((label) => /:00/.test(label.textContent ?? '')),
  ).toBe(true);
  expect(
    [...chart.querySelectorAll('rect title')].filter((title) =>
      title.textContent?.endsWith(': hiba'),
    ),
  ).toHaveLength(2);
});

test('shows hourly success proportions and missing hours for the month', async () => {
  const now = Date.now();
  const hour = Math.floor(now / 3_600_000) * 3_600_000;
  globalThis.fetch = jest.fn().mockResolvedValue({
    ok: true,
    json: () =>
      Promise.resolve([
        { time: hour, website: { success: 45, total: 60 }, api: { success: 0, total: 60 } },
      ]),
  });
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const { container } = render(
    <QueryClientProvider client={client}>
      <StatusHistory />
    </QueryClientProvider>,
  );
  expect(
    await screen.findByText(/Weboldal: 45\/60 sikeres ellenőrzés, 719 óra adat nélkül/),
  ).toBeInTheDocument();
  const chart = container.querySelectorAll('svg')[1];
  expect(
    [...chart.querySelectorAll('title')].some((title) => title.textContent?.includes('45/60')),
  ).toBe(true);
  expect(
    [...chart.querySelectorAll('rect')].some((rect) => rect.getAttribute('height') === '16.5'),
  ).toBe(true);
});
