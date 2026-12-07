import { render, screen } from '@testing-library/react';
import { ListFooter } from './ListFooter';

test('shows only loading while a retry is in progress, even if another query has failed', () => {
  const props = { isError: true, onRetry: jest.fn(), onLoadMore: jest.fn() };
  const { rerender } = render(<ListFooter {...props} isBusy={false} />);
  expect(screen.getByRole('alert')).toBeVisible();
  rerender(<ListFooter {...props} isBusy />);
  expect(screen.getByRole('progressbar')).toBeVisible();
  expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  expect(screen.queryByRole('button')).not.toBeInTheDocument();
  rerender(<ListFooter {...props} isBusy={false} />);
  expect(screen.getByRole('alert')).toBeVisible();
});

test('observes the footer again when a cached range is added', () => {
  const observe = jest.fn();
  const disconnect = jest.fn();
  let callback: IntersectionObserverCallback;
  const original = globalThis.IntersectionObserver;
  globalThis.IntersectionObserver = jest.fn(function (
    this: IntersectionObserver,
    cb: IntersectionObserverCallback,
  ) {
    callback = cb;
    this.observe = observe;
    this.disconnect = disconnect;
  }) as unknown as typeof IntersectionObserver;
  try {
    const onLoadMore = jest.fn();
    const props = { isBusy: false, isError: false, onRetry: jest.fn(), onLoadMore, autoLoad: true };
    const { rerender, container } = render(
      <main>
        <ListFooter {...props} loadKey={1} />
      </main>,
    );
    expect(observe).toHaveBeenCalledWith(container.querySelector('main')?.firstElementChild);
    callback!([{ isIntersecting: true } as IntersectionObserverEntry], {} as IntersectionObserver);
    expect(onLoadMore).toHaveBeenCalledTimes(1);
    rerender(
      <main>
        <ListFooter {...props} loadKey={2} />
      </main>,
    );
    expect(disconnect).toHaveBeenCalled();
    expect(observe).toHaveBeenCalledTimes(2);
  } finally {
    globalThis.IntersectionObserver = original;
  }
});
