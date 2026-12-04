import { initializeAnalytics } from './analytics';

const url = 'https://www.googletagmanager.com/gtm.js?id=GTM-NXFR532J';

afterEach(() => {
  document.querySelectorAll(`script[src="${url}"]`).forEach((script) => script.remove());
  delete window.dataLayer;
  delete window.gtag;
});

test('loads the tag and initializes the data layer on the production domain', () => {
  initializeAnalytics(true, 'tilos.rambutan.hu');
  expect(document.querySelector<HTMLScriptElement>(`script[src="${url}"]`)?.async).toBe(true);
  expect(window.dataLayer![0]).toEqual(['js', expect.any(Date)]);
  expect(window.dataLayer![1]).toMatchObject({ event: 'gtm.js' });
  expect(typeof (window.dataLayer![1] as Record<string, unknown>)['gtm.start']).toBe('number');
  const button = document.createElement('button');
  button.setAttribute('aria-label', 'Play');
  document.body.appendChild(button);
  button.click();
  expect(window.dataLayer!.at(-1)).toMatchObject({
    event: 'app_click',
    element_tag: 'button',
    element_label: 'Play',
    page_path: '/',
  });
  button.remove();
});

test.each([
  [false, 'tilos.rambutan.hu'],
  [true, 'localhost'],
  [true, 'preview.example.com'],
])('does not load the tag outside production (%s, %s)', (production, hostname) => {
  initializeAnalytics(production, hostname);
  expect(document.querySelector(`script[src="${url}"]`)).toBeNull();
  expect(window.dataLayer).toBeUndefined();
});
