import '@testing-library/jest-dom';

// jsdom has no IntersectionObserver. Nothing ever "scrolls into view" in tests, so the
// lists are driven through their load-more button instead.
class IntersectionObserverStub implements IntersectionObserver {
  readonly root = null;
  readonly rootMargin = '';
  readonly scrollMargin = '';
  readonly thresholds = [];
  observe() {}
  unobserve() {}
  disconnect() {}
  takeRecords(): IntersectionObserverEntry[] {
    return [];
  }
}
globalThis.IntersectionObserver = IntersectionObserverStub;

beforeEach(() => {
  // The localStorage-backed stores are module singletons. A storage event with no key is
  // what a real "clear" in another tab sends, and makes each of them re-read.
  localStorage.clear();
  window.dispatchEvent(new StorageEvent('storage'));
  // The scroll position lives in sessionStorage; each test is a tab opened afresh,
  sessionStorage.clear();
  // at the app's root address,
  window.history.replaceState(null, '', '/');
  // in a browser that has not offered to install the app. (This event withdraws an offer
  // an earlier test left standing.)
  window.dispatchEvent(new Event('appinstalled'));
});
