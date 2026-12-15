// Globals set by the design system's classic scripts in gui/design/ (loaded before app.js).
// Add the ones your GUI calls; docs/components/<name>.md lists each component's JS API.
interface PanaToastOptions {
  message: string;
  action?: string;
  onAction?: () => void;
  duration?: number;
}

interface Window {
  PanaSelector?: {
    attach(
      el: HTMLElement,
      options: { value: string; label: string }[],
      value: string,
      change: (value: string) => void,
    ): { el: HTMLElement; setValue: (value: string) => void };
  };
  PanaTable?: { attach(el: HTMLTableElement): void };
  PanaDrag?: {
    attach(options: import('./lib/design').PanaDragOptions & { root: HTMLElement }): {
      destroy(): void;
    };
  };
  PanaToast?: { show(options: PanaToastOptions): { dismiss(): void; el: HTMLElement } };
  PanaIcons?: { svg(name: string, cls?: string): string; names: string[] };
  PanaHaptics?: { press(): void };
  PanaDialog?: {
    open(dialog: HTMLDialogElement, opener?: Element): void;
    close(dialog: HTMLDialogElement): void;
  };
  PanaTooltip?: { attach(el: Element, label: string): void };
  PanaSlider?: { attach(el: HTMLElement): void };
  PanaTextInput?: { attach(el: HTMLElement): void };
  PanaSheet: {
    close(sheet: HTMLDialogElement): void;
    compact: MediaQueryList;
  };
}
