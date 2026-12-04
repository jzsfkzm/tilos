import { createPersistentStore } from './persistentStore';

function parseNumber(stored: unknown): number {
  if (typeof stored !== 'number') throw new Error('not a number');
  return stored;
}

// Each store listens for storage events for good, so every test gets a key of its own.
let keyCount = 0;
let key: string;
beforeEach(() => {
  key = `test.store.${++keyCount}`;
});

/** What another tab writing to localStorage looks like from this one. */
function writeFromAnotherTab(storageKey: string, value: string) {
  localStorage.setItem(storageKey, value);
  window.dispatchEvent(new StorageEvent('storage', { key: storageKey, newValue: value }));
}

test('starts with the fallback when nothing is stored', () => {
  expect(createPersistentStore(key, 7, parseNumber).get()).toBe(7);
});

test('starts with what an earlier visit stored', () => {
  localStorage.setItem(key, '42');

  expect(createPersistentStore(key, 7, parseNumber).get()).toBe(42);
});

test('set keeps the value, writes it to localStorage and tells subscribers', () => {
  const store = createPersistentStore(key, 7, parseNumber);
  const listener = jest.fn();
  store.subscribe(listener);

  store.set(8);

  expect(store.get()).toBe(8);
  expect(localStorage.getItem(key)).toBe('8');
  expect(listener).toHaveBeenCalledTimes(1);
});

test('an unsubscribed listener hears nothing more', () => {
  const store = createPersistentStore(key, 7, parseNumber);
  const listener = jest.fn();
  const unsubscribe = store.subscribe(listener);

  unsubscribe();
  store.set(8);

  expect(listener).not.toHaveBeenCalled();
});

test('falls back when the stored text is not JSON', () => {
  localStorage.setItem(key, '{oops');

  expect(createPersistentStore(key, 7, parseNumber).get()).toBe(7);
});

test('falls back when the stored value is not what the parser accepts', () => {
  localStorage.setItem(key, '"a string"');

  expect(createPersistentStore(key, 7, parseNumber).get()).toBe(7);
});

test('picks up a change made in another tab', () => {
  const store = createPersistentStore(key, 7, parseNumber);
  const listener = jest.fn();
  store.subscribe(listener);

  writeFromAnotherTab(key, '99');

  expect(store.get()).toBe(99);
  expect(listener).toHaveBeenCalledTimes(1);
});

test("ignores another tab's change to a different key", () => {
  const store = createPersistentStore(key, 7, parseNumber);
  const listener = jest.fn();
  store.subscribe(listener);

  writeFromAnotherTab('some.other.key', '99');

  expect(listener).not.toHaveBeenCalled();
});

test('keeps the value for the session when storage refuses the write', () => {
  const store = createPersistentStore(key, 7, parseNumber);
  jest.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
    throw new DOMException('quota', 'QuotaExceededError');
  });

  store.set(8);

  expect(store.get()).toBe(8);
});
