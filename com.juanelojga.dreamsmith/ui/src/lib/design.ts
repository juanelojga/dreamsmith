// Thin, typed bridges to the design system's JS (gui/design/, loaded as classic scripts).
// The design system owns markup and behavior: copy markup from docs/components/<name>.md
// and keep every role, aria-* and data-* attribute.

/** A Huge Icons SVG string. Trusted: it comes from design/js/pana-icons.js, never from data. */
export function iconSvg(name: string, cls = 'pana-icon pana-icon--sm'): string {
  return window.PanaIcons?.svg(name, cls) ?? '';
}

/** A short message tied to what the person just did (Toast). */
export function toast(message: string, options: Omit<PanaToastOptions, 'message'> = {}) {
  if (window.PanaToast) return window.PanaToast.show({ message, ...options });
  console.info('[toast]', message);
}

export interface PanaDragOptions {
  itemSelector: string;
  getId(el: HTMLElement): string;
  renderFloating(el: HTMLElement): HTMLElement;
  lists(): { id: string; el: HTMLElement }[];
  itemsIn(id: string): HTMLElement[];
  onMove(id: string, target: { list: string } | null): void;
  onDrop(): void;
  onCancel(): void;
}

type Attachable = {
  attach?: (el: Element, ...args: never[]) => void;
  bind?: (el: Element) => void;
};

/**
 * Svelte action for components whose script binds to an element (Tooltip, Tabs,
 * ButtonGroup, SegmentedControl, Slider, Table...). Their scripts scan the page on
 * DOMContentLoaded, before Svelte renders, so attach each one as it mounts:
 *
 *   <button use:pana={['PanaTooltip', 'Remove']}>
 *   <div class="pana-tabs" use:pana={['PanaTabs']}>
 *
 * Components that listen on `document` (Dialog, AlertDialog, Banner, Toast) need nothing.
 */
export function pana(
  node: HTMLElement,
  [name, ...args]: [keyof Window & `Pana${string}`, ...unknown[]],
) {
  // Drag takes the delegation root in its options and owns window listeners until destroyed.
  if (name === 'PanaSelector') {
    const [options, value, change] = args as [
      { value: string; label: string }[],
      string,
      (value: string) => void,
    ];
    const selector = window.PanaSelector?.attach(node, options, value, change);
    return {
      update: ([, , next]: [string, ...unknown[]]) => selector?.setValue(String(next)),
      destroy: () => selector?.el.remove(),
    };
  }
  if (name === 'PanaDrag')
    return window.PanaDrag?.attach({ ...(args[0] as PanaDragOptions), root: node });
  const api = window[name] as Attachable | undefined;
  const fn = api?.attach ?? api?.bind;
  if (typeof fn === 'function')
    (fn as (el: Element, ...a: unknown[]) => void).call(api, node, ...args);
  else if (api === undefined)
    console.warn(
      `[pana] ${name} is not loaded: add its component to panaTrick() in vite.config.ts`,
    );
}

declare module 'svelte/elements' {
  interface HTMLAttributes<T extends EventTarget> {
    'onpana-change'?: (event: CustomEvent<{ value: number }> & { currentTarget: T }) => void;
  }
}
