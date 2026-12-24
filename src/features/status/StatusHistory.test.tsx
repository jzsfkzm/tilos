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
  expect(container.querySelectorAll('rect')).toHaveLength(2 * 6 * 60);
  expect(container.querySelectorAll('svg line')).toHaveLength(6);
  expect(
    [...container.querySelectorAll('svg text')].every(
      (label) => label.getAttribute('text-anchor') === 'middle',
    ),
  ).toBe(true);
  expect(
    [...container.querySelectorAll('svg text')].every((label) =>
      /:00/.test(label.textContent ?? ''),
    ),
  ).toBe(true);
  expect(
    [...container.querySelectorAll('rect title')].filter((title) =>
      title.textContent?.endsWith(': hiba'),
    ),
  ).toHaveLength(2);
});
