import '@testing-library/jest-dom/vitest';

// jsdom lacks these browser APIs used by React Bits / GSAP / motion.
// Reduced-motion matches, so heavy canvas effects stay off in tests.
window.matchMedia = window.matchMedia || ((query) => ({
  matches: query.includes('prefers-reduced-motion'),
  media: query,
  addEventListener: () => {},
  removeEventListener: () => {},
  addListener: () => {},
  removeListener: () => {},
  dispatchEvent: () => false,
}));
global.IntersectionObserver = global.IntersectionObserver || class {
  observe() {} unobserve() {} disconnect() {}
};
global.ResizeObserver = global.ResizeObserver || class {
  observe() {} unobserve() {} disconnect() {}
};
