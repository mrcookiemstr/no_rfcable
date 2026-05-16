import "@testing-library/jest-dom/vitest";

class ResizeObserverMock {
  observe(): void {}
  unobserve(): void {}
  disconnect(): void {}
}

globalThis.ResizeObserver = ResizeObserverMock;

// Recharts measures container size; jsdom reports 0×0 and logs warnings.
HTMLElement.prototype.getBoundingClientRect = () =>
  ({
    width: 320,
    height: 240,
    top: 0,
    left: 0,
    bottom: 240,
    right: 320,
    x: 0,
    y: 0,
    toJSON: () => "",
  }) as DOMRect;
