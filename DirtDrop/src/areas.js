/** Fictional teaching fixtures, not administrative boundaries or real addresses. */
export const AREAS = Object.freeze([
  { id: 'demo-central', label: 'Central district — demo', latitude: 47.60, longitude: -122.33 },
  { id: 'demo-north', label: 'North district — demo', latitude: 47.75, longitude: -122.33 },
  { id: 'demo-south', label: 'South district — demo', latitude: 47.45, longitude: -122.33 },
  { id: 'demo-east', label: 'East district — demo', latitude: 47.60, longitude: -122.10 },
  { id: 'demo-west', label: 'West district — demo', latitude: 47.60, longitude: -122.55 }
].map(area => Object.freeze({ ...area, source: 'Synthetic DirtDrop teaching fixture, 2026-12-06', is_demo: true })));
export const AREA_IDS = Object.freeze(AREAS.map(area => area.id));
