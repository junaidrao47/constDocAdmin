import "@testing-library/jest-dom/vitest";

// Pin the UI locale to English for component tests so assertions can match fixed English
// strings. The app defaults to es when no `locale` cookie is set; useLocale() reads this.
if (typeof document !== "undefined") {
  document.cookie = "locale=en";
}

// jsdom implements none of these, and Radix Dialog/Checkbox reach for them as soon as a
// FormDialog opens. Each is defined only when missing, so a real DOM is never shadowed.
class ResizeObserverStub {
  observe() {}
  unobserve() {}
  disconnect() {}
}
globalThis.ResizeObserver ??= ResizeObserverStub as unknown as typeof ResizeObserver;
Element.prototype.hasPointerCapture ??= () => false;
Element.prototype.releasePointerCapture ??= () => {};
Element.prototype.scrollIntoView ??= () => {};
