// Public listing data only. Group shared fictional centroids into one marker.
export function groupListingsByArea(items) {
  const groups = new Map();
  for (const item of items) {
    const area = item?.area;
    if (!area || !Number.isFinite(area.latitude) || !Number.isFinite(area.longitude) ||
        Math.abs(area.latitude) > 90 || Math.abs(area.longitude) > 180) continue;
    const key = area.latitude + ',' + area.longitude;
    if (!groups.has(key)) groups.set(key, { area, items: [] });
    groups.get(key).items.push(item);
  }
  return [...groups.values()];
}

export function pageMapLabel({ items, total, offset }) {
  if (!items.length) return 'No posts on this result page. Change filters or return to the first page.';
  const last = Math.min(total, offset + items.length);
  return 'Map shows posts ' + (offset + 1) + '–' + last + ' of ' + total + ' matching posts, grouped by demo area.';
}
