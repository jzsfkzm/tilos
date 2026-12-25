import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, render, screen } from '@testing-library/react';
import { StatusHistory } from './StatusHistory';

test('shows each minute separately, including failures and missing checks', async () => {
  const now = Date.now();
  const width = jest.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(200);
  globalThis.fetch = jest.fn().mockResolvedValue({
    ok: true,
    json: () =>
      Promise.resolve([
        { time: now - 60_000, website: { status: 200, ms: 12 }, api: { status: null, ms: 40 } },
        {
          time: now,
          website: { status: 503, ms: 8 },
          api: { status: 200, ms: 30 },
          archive: { status: 200, ms: 9 },
          stream: { status: 200, ms: 12, available: false },
        },
      ]),
  });
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const { container } = render(
    <QueryClientProvider client={client}>
      <StatusHistory />
    </QueryClientProvider>,
  );
  expect(
    await screen.findByRole('img', { name: /Weboldal: 1 sikeres, 1 sikertelen, 358 hiányzó perc/ }),
  ).toBeInTheDocument();
  expect(
    screen.getByRole('img', { name: /API: 1 sikeres, 1 sikertelen, 358 hiányzó perc/ }),
  ).toBeInTheDocument();
  expect(
    screen.getByRole('img', { name: /Archívum: 1 sikeres, 0 sikertelen, 359 hiányzó perc/ }),
  ).toBeInTheDocument();
  expect(
    screen.getByRole('img', { name: /Stream: 0 sikeres, 1 sikertelen, 359 hiányzó perc/ }),
  ).toBeInTheDocument();
  expect(screen.queryByText('Weboldal')).not.toBeInTheDocument();
  const chart = container.querySelector('svg')!;
  expect(chart).toHaveAttribute('width', '100%');
  expect(chart.querySelectorAll('rect:not([data-row-label])')).toHaveLength(4 * 6 * 60);
  expect(chart.querySelectorAll('rect[data-row-label]')).toHaveLength(4);
  expect(
    [...chart.querySelectorAll('g[aria-hidden="true"] text')].map((label) => label.textContent),
  ).toEqual(['Stream 0%', 'Archív 100%', 'Web 50%', 'API 50%']);
  expect(chart).toHaveAttribute('aria-label', expect.stringContaining('rendelkezésre állás: 50%'));
  expect(container.querySelectorAll('svg')[1].textContent).toContain('Stream –');
  expect(chart.querySelectorAll('line')).toHaveLength(6);
  expect(
    [...chart.querySelectorAll('text[data-hour-label]')].every(
      (label) => label.getAttribute('text-anchor') === 'middle',
    ),
  ).toBe(true);
  expect(
    [...chart.querySelectorAll('text[data-hour-label]')].every((label) =>
      /:00/.test(label.textContent ?? ''),
    ),
  ).toBe(true);
  expect(
    [...chart.querySelectorAll('rect title')].filter((title) =>
      title.textContent?.endsWith(': hiba'),
    ),
  ).toHaveLength(3);
  const initialColumnWidth = Number(chart.querySelector('rect')?.getAttribute('width'));
  width.mockReturnValue(320);
  act(() => {
    window.dispatchEvent(new Event('resize'));
  });
  expect(Number(chart.querySelector('rect')?.getAttribute('width'))).toBeGreaterThan(
    initialColumnWidth,
  );
});

test('shows hourly success proportions and missing hours for the month', async () => {
  const now = Date.now();
  jest.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(200);
  const hour = Math.floor(now / 3_600_000) * 3_600_000;
  globalThis.fetch = jest.fn().mockResolvedValue({
    ok: true,
    json: () =>
      Promise.resolve([
        {
          time: hour - 3_600_000,
          website: { success: 0, total: 0 },
          api: { success: 0, total: 0 },
        },
        {
          time: hour,
          website: { success: 45, total: 60 },
          api: { success: 0, total: 60 },
          archive: { success: 1, total: 1 },
          stream: { success: 0, total: 1 },
        },
      ]),
  });
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const { container } = render(
    <QueryClientProvider client={client}>
      <StatusHistory />
    </QueryClientProvider>,
  );
  expect(
    await screen.findByRole('img', {
      name: /Weboldal: 45\/60 sikeres ellenőrzés, 719 óra adat nélkül/,
    }),
  ).toBeInTheDocument();
  expect(
    screen.getByRole('img', { name: /Archívum: 1\/1 sikeres ellenőrzés, 719 óra adat nélkül/ }),
  ).toBeInTheDocument();
  expect(
    screen.getByRole('img', { name: /Stream: 0\/1 sikeres ellenőrzés, 719 óra adat nélkül/ }),
  ).toBeInTheDocument();
  const chart = container.querySelectorAll('svg')[1];
  expect(chart.textContent).toContain('Web 75%');
  expect(chart.textContent).toContain('API 0%');
  expect(chart.textContent).toContain('Archív 100%');
  expect(chart).toHaveAttribute('width', '100%');
  const end = Math.floor(now / 3_600_000) * 3_600_000 + 3_600_000;
  const start = end - 30 * 24 * 3_600_000;
  const lines = [...chart.querySelectorAll('line')];
  expect(lines.length).toBeGreaterThanOrEqual(4);
  for (const line of lines) {
    const date = new Date(start + (Number(line.getAttribute('x1')) / 200) * (end - start));
    expect(date.getDay()).toBe(1);
    expect(date.getHours()).toBe(0);
    expect(line).toHaveAttribute('stroke-width', '1');
  }
  expect(
    [...chart.querySelectorAll('text')].some((text) => /\d+\. hét/.test(text.textContent ?? '')),
  ).toBe(true);
  expect(
    [...chart.querySelectorAll('title')].some((title) => title.textContent?.includes('45/60')),
  ).toBe(true);
  const mixedBar = [...chart.querySelectorAll('title')].find((title) =>
    title.textContent?.includes('45/60'),
  )!.parentElement!;
  const [background, success] = mixedBar.querySelectorAll('rect');
  expect(success).toHaveAttribute('height', '16.5');
  expect(Number(success.getAttribute('y'))).toBeGreaterThan(Number(background.getAttribute('y')));
  expect(Number(success.getAttribute('y')) + Number(success.getAttribute('height'))).toBe(
    Number(background.getAttribute('y')) + Number(background.getAttribute('height')),
  );
});
