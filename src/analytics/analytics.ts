declare global {
  interface Window {
    dataLayer?: unknown[];
    gtag?: (...args: unknown[]) => void;
  }
}

/** Loads the supplied tag only on the production site, never in development or previews. */
export function initializeAnalytics(production: boolean, hostname: string): void {
  if (!production || hostname !== 'tilos.rambutan.hu') return;

  window.dataLayer = window.dataLayer || [];
  window.gtag = (...args: unknown[]) => {
    window.dataLayer!.push(args);
  };
  window.gtag('js', new Date());
  window.dataLayer.push({ 'gtm.start': Date.now(), event: 'gtm.js' });

  document.addEventListener(
    'click',
    (event) => {
      const target = event.target;
      if (!(target instanceof Element)) return;
      const control =
        target.closest('button, a, input, select, textarea, [role="button"], [role="tab"]') ??
        target;
      window.dataLayer?.push({
        event: 'app_click',
        element_tag: control.tagName.toLowerCase(),
        element_id: control.id || undefined,
        element_label: control.getAttribute('aria-label') || undefined,
        page_path: window.location.pathname,
      });
    },
    true,
  );

  const script = document.createElement('script');
  script.async = true;
  script.src = 'https://www.googletagmanager.com/gtm.js?id=GTM-NXFR532J';
  document.head.appendChild(script);
}
