import { afterEach } from "vitest";

// O jsdom não implementa scrollIntoView, que os componentes usam para acompanhar o item ativo.
if (!Element.prototype.scrollIntoView) {
  Element.prototype.scrollIntoView = () => {};
}

// O jsdom também não tem ResizeObserver, usado pelos componentes montados em buildApp.
if (!("ResizeObserver" in globalThis)) {
  globalThis.ResizeObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
}

afterEach(() => {
  document.body.innerHTML = "";
});
