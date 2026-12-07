import { el } from './ui.js';

function placeholder() {
  return el('div', { class: 'map-slot' }, el('p', { class: 'inline-note', role: 'status' },
    'The optional map is loading. The listing cards below are ready to browse.'));
}

/** Return immediately: an optional map import must never hold up listing content. */
export function createMapPlaceholder(result, signal, { load = () => import('./map.js'), createPlaceholder = placeholder } = {}) {
  const slot = createPlaceholder();
  Promise.resolve().then(() => {
    if (signal?.aborted) return null;
    return load();
  }).then(module => {
    if (!module || signal?.aborted) return;
    const map = module.createListingMap({ ...result, signal });
    if (!signal?.aborted) slot.replaceChildren(map);
  }).catch(() => {
    if (!signal?.aborted) slot.textContent = 'Map unavailable. You can still browse the listing cards below.';
  });
  return slot;
}
