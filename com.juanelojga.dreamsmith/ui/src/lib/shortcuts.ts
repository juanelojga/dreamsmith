export const destinations = ['Workshop', 'Loom', 'Grimoire', 'Vault'];

export function shortcut(event: KeyboardEvent) {
  if (
    event.defaultPrevented ||
    event.isComposing ||
    event.repeat ||
    event.ctrlKey ||
    event.altKey ||
    event.shiftKey ||
    event.metaKey ||
    !/^[a-zA-Z]$/.test(event.key)
  )
    return '';
  return event.key.toUpperCase();
}
