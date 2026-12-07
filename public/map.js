import './vendor/leaflet/leaflet.js';
import { el, button, link, formatQuantity } from './ui.js';
import { groupListingsByArea, pageMapLabel } from './map-data.js';

const TILE_URL = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
const REGION_BOUNDS = [[47.2, -122.8], [47.95, -121.85]];
let sequence = 0;

/** Local markers work offline. Network tiles require an explicit action for this view. */
export function createListingMap({ items, total, offset = 0, limit = 20, signal }) {
  const id = 'listing-map-' + (++sequence);
  const groups = groupListingsByArea(items);
  const description = el('p', { id: id + '-description', class: 'map-caption' },
    pageMapLabel({ items, total, offset, limit }));
  const section = el('section', { class: 'listing-map-section', 'aria-labelledby': id + '-title' },
    el('div', { class: 'section-heading' }, el('div', {},
      el('p', { class: 'eyebrow' }, 'DEMO AREAS · APPROXIMATE LOCATIONS'),
      el('h2', { id: id + '-title' }, 'See this page on the map.'))),
    description,
    el('p', { class: 'map-caption' }, 'Locations are fictional area centers, not addresses. Distances are approximate straight-line miles.'));
  if (!groups.length) {
    section.append(el('p', { class: 'inline-note' }, 'The listing view remains available below.'));
    return section;
  }

  const canvas = el('div', { class: 'listing-map-canvas', 'aria-label': 'Interactive map of fictional listing areas',
    'aria-describedby': id + '-description' });
  const status = el('p', { class: 'map-network-status', role: 'status', 'aria-live': 'polite' },
    'Area markers work offline. Online map images are off.');
  const online = button('Load online map', 'button secondary small');
  const reset = button('Show all page markers', 'button ghost small');
  const areaControls = el('div', { class: 'map-area-controls', 'aria-label': 'Open a demo area on the map' });
  section.append(canvas,
    el('div', { class: 'map-toolbar' }, online, reset),
    el('p', { class: 'map-caption' },
      'Online map images are provided by OpenStreetMap; the provider receives network and map-view information. You can use the listing view without loading them.'),
    status, areaControls,
    el('p', { class: 'map-caption' }, 'Use Tab to reach area buttons or listing links. Map zoom is available with its + and − controls. ',
      link('Report an OpenStreetMap issue', 'https://www.openstreetmap.org/fixthemap')));
  const leaflet = globalThis.L;
  let map = null;
  let tiles = null;
  let timeout = null;
  let resize = null;
  let attached = null;
  let disposed = false;
  const clearTimer = () => { if (timeout !== null) clearTimeout(timeout); timeout = null; };
  const active = () => !disposed && !signal?.aborted;
  function removeTiles() {
    clearTimer();
    const previous = tiles;
    tiles = null;
    if (previous && map) { previous.off(); map.removeLayer(previous); }
  }
  function cleanup() {
    disposed = true;
    attached?.disconnect();
    resize?.disconnect();
    removeTiles();
    if (map) { map.remove(); map = null; }
  }
  signal?.addEventListener('abort', cleanup, { once: true });

  function allMarkers() {
    if (!map || !active()) return;
    map.fitBounds(groups.map(group => [group.area.latitude, group.area.longitude]), { padding: [42, 42], maxZoom: 11 });
  }
  function offlineFailure(attempt) {
    if (!active() || tiles !== attempt) return;
    removeTiles();
    online.textContent = 'Try online map again';
    status.textContent = 'Online images could not be loaded. Area markers and the listing view still work.';
  }
  online.addEventListener('click', () => {
    if (!active() || !map) return;
    if (tiles) {
      removeTiles();
      online.textContent = 'Load online map';
      status.textContent = 'Online map images are off. Area markers remain available.';
      return;
    }
    const attempt = leaflet.tileLayer(TILE_URL, {
      maxZoom: 16, noWrap: true, bounds: REGION_BOUNDS,
      crossOrigin: 'anonymous', referrerPolicy: 'origin',
      updateWhenIdle: true, updateWhenZooming: false, keepBuffer: 0,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>',
    });
    tiles = attempt;
    online.textContent = 'Hide online map';
    status.textContent = 'Loading online images. The listing view remains available.';
    attempt.on('tileerror', () => offlineFailure(attempt));
    attempt.on('load', () => {
      if (!active() || tiles !== attempt) return;
      clearTimer();
      status.textContent = 'Online images enabled. Markers still represent fictional demo areas.';
    });
    timeout = setTimeout(() => offlineFailure(attempt), 10000);
    attempt.addTo(map);
  });
  reset.addEventListener('click', allMarkers);

  function initialize() {
    if (!active() || map || !canvas.isConnected) return;
    attached?.disconnect();
    try {
      if (!leaflet || leaflet.version !== '1.9.4') throw new Error('Map library unavailable.');
      map = leaflet.map(canvas, {
        center: [47.60, -122.33], zoom: 9, minZoom: 8, maxZoom: 16,
        maxBounds: REGION_BOUNDS, maxBoundsViscosity: 1, scrollWheelZoom: false,
      });
      for (const group of groups) {
        const count = group.items.length;
        const label = group.area.label + ': ' + count + (count === 1 ? ' post' : ' posts');
        const badge = el('span', { class: 'map-marker-count', 'aria-hidden': 'true' }, String(count));
        const marker = leaflet.marker([group.area.latitude, group.area.longitude], {
          title: label, alt: label, keyboard: true,
          icon: leaflet.divIcon({ className: 'dirtdrop-map-pin', html: badge, iconSize: [42, 42], iconAnchor: [21, 21] }),
        }).addTo(map);
        marker.getElement()?.setAttribute('aria-label', label);
        const contents = el('div', { class: 'map-popup' }, el('strong', {}, group.area.label),
          el('p', {}, 'Demo area; approximate location.'),
          el('ul', {}, group.items.map(item => el('li', {},
            link(item.title, '#/listings/' + item.id),
            el('span', {}, ' · ' + formatQuantity(item.quantity) + ' yd³ · ' + (item.kind === 'offer' ? 'Available' : 'Wanted'))))));
        marker.bindPopup(contents, { maxWidth: 280 });
        const areaButton = button(label, 'button ghost small');
        areaButton.addEventListener('click', () => {
          if (!active() || !map) return;
          map.panTo(marker.getLatLng());
          marker.openPopup();
        });
        areaControls.append(areaButton);
      }
      allMarkers();
      if (typeof ResizeObserver === 'function') {
        resize = new ResizeObserver(() => { if (active() && map) map.invalidateSize({ pan: false }); });
        resize.observe(canvas);
      }
    } catch {
      cleanup();
      canvas.hidden = true;
      online.disabled = reset.disabled = true;
      status.textContent = 'The map is unavailable. All posts are still available in the listing view.';
    }
  }
  if (signal?.aborted) cleanup();
  else {
    // Views are composed before the router attaches them to the live document.
    attached = new MutationObserver(initialize);
    attached.observe(document.documentElement, { childList: true, subtree: true });
    initialize();
  }
  return section;
}
