// Project approximation: great-circle miles, not route or driving distance.
export const EARTH_RADIUS_MILES = 3958.8;

export function distanceMiles(latitude1, longitude1, latitude2, longitude2) {
  const values = [latitude1, longitude1, latitude2, longitude2];
  if (values.some(value => typeof value !== 'number' || !Number.isFinite(value)) ||
      Math.abs(latitude1) > 90 || Math.abs(latitude2) > 90 ||
      Math.abs(longitude1) > 180 || Math.abs(longitude2) > 180) {
    throw new TypeError('Distance requires finite latitude/longitude coordinates.');
  }
  const radians = degrees => degrees * Math.PI / 180;
  const latitudeDelta = radians(latitude2 - latitude1);
  const longitudeDelta = radians(longitude2 - longitude1);
  const value = Math.sin(latitudeDelta / 2) ** 2 +
    Math.cos(radians(latitude1)) * Math.cos(radians(latitude2)) * Math.sin(longitudeDelta / 2) ** 2;
  const clamped = Math.max(0, Math.min(1, value));
  return 2 * EARTH_RADIUS_MILES * Math.atan2(Math.sqrt(clamped), Math.sqrt(1 - clamped));
}
