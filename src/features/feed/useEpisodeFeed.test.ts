import { getRecoverableWindow } from './useEpisodeFeed';

const hour = 3600000;

function mockWindows(fails: (start: number, end: number) => boolean) {
  const requests: [number, number][] = [];
  globalThis.fetch = jest.fn((path: string) => {
    const url = new URL(path, 'http://localhost');
    const start = Number(url.searchParams.get('start'));
    const end = Number(url.searchParams.get('end'));
    requests.push([start, end]);
    return Promise.resolve({
      ok: true,
      json: () => Promise.resolve(fails(start, end) ? { message: 'broken' } : []),
    } as Response);
  }) as typeof fetch;
  return requests;
}

test('shortens from the start, skips an unusable hour, and continues backwards', async () => {
  const requests = mockWindows((start, end) => start < 3 * hour && end > 2 * hour);
  await expect(getRecoverableWindow(0, 8 * hour)).resolves.toEqual([]);
  expect(requests.slice(0, 2)).toEqual([
    [0, 8 * hour],
    [4 * hour, 8 * hour],
  ]);
  expect(requests).toContainEqual([2 * hour, 3 * hour]);
  expect(requests).toContainEqual([0, 2 * hour]);
  expect(requests.every(([start, end]) => end - start >= hour)).toBe(true);
});

test('reports sustained failures instead of skipping an entire outage', async () => {
  mockWindows(() => true);
  await expect(getRecoverableWindow(0, 8 * hour)).rejects.toThrow('broken');
});
