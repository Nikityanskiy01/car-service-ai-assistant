import '@testing-library/jest-dom/vitest';

{
  const nativeScrollTo =
    typeof window.scrollTo === 'function' ? window.scrollTo.bind(window) : () => {};
  window.scrollTo = ((...args: Parameters<typeof window.scrollTo>) => {
    try {
      nativeScrollTo(...args);
    } catch {
      /* jsdom */
    }
  }) as typeof window.scrollTo;
}

if (!window.matchMedia) {
  Object.defineProperty(window, 'matchMedia', {
    writable: true,
    value: (query: string) => ({
      matches: query.includes('light'),
      media: query,
      onchange: null,
      addListener: () => {},
      removeListener: () => {},
      addEventListener: () => {},
      removeEventListener: () => {},
      dispatchEvent: () => false,
    }),
  });
}
