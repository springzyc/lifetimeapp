/**
 * Convert geographic coordinates + year to 3D scene position.
 *
 * Coordinate system:
 * - Y axis: normalized time — birth year at Y=Y_OFFSET, current year at Y=Y_OFFSET+Y_HEIGHT
 *   Y is normalized to a fixed 40-unit range regardless of how many years the user has lived,
 *   so all nodes stay within the camera's visible area on any screen size.
 * - X/Z: geographic spread + gentle helix rotation around Y axis
 */

const CURRENT_YEAR = new Date().getFullYear();

/** Fixed scene height for the full life timeline (birth → now) */
const Y_HEIGHT = 40;

/** Y position of birth year — raised so bottom nodes (halo + label) clear the navigation bar */
export const Y_OFFSET = 37;

/** Geographic spread — raw scale before soft-clamping */
const X_SCALE = 0.09;
const Z_SCALE = 0.09;
/** Maximum geographic contribution to X or Z before helix/jitter.
 *  tanh-clamps raw geo offsets so cities on different continents (e.g. NYC vs Beijing)
 *  never push a node off-screen while nearby cities stay almost unchanged. */
const GEO_MAX = 3.0;

/** Helix: large radius + faster rotation so nodes fan out visibly around the time axis */
const HELIX_RAD_PER_YEAR = 0.28;
const HELIX_RADIUS = 3.8;

/** Center coordinates (defaults to China center) */
const DEFAULT_CENTER_LAT = 35.0;
const DEFAULT_CENTER_LNG = 105.0;

/**
 * Convert a calendar year to a Y scene coordinate.
 * Exported so TimeAxis can position its tick marks at the same Y values.
 */
export function yearToY(year: number, birthYear: number): number {
  const lifespan = Math.max(CURRENT_YEAR - birthYear, 15);
  return Y_OFFSET + ((year - birthYear) / lifespan) * Y_HEIGHT;
}

export function geoToScene(
  lat: number,
  lng: number,
  year: number,
  birthYear: number,
  centerLat: number = DEFAULT_CENTER_LAT,
  centerLng: number = DEFAULT_CENTER_LNG
): [number, number, number] {
  const yearOffset = year - birthYear;

  // Y: normalized to fixed range [Y_OFFSET, Y_OFFSET+Y_HEIGHT]
  const y = yearToY(year, birthYear);

  // Geographic base — soft-clamped via tanh so intercontinental nodes (e.g. NYC when
  // center is Beijing) never exceed ±GEO_MAX, while same-region nodes are unaffected.
  const rawGeoX = (lng - centerLng) * X_SCALE;
  const rawGeoZ = -(lat - centerLat) * Z_SCALE;
  const geoX = Math.tanh(rawGeoX / GEO_MAX) * GEO_MAX;
  const geoZ = Math.tanh(rawGeoZ / GEO_MAX) * GEO_MAX;

  // Helix rotation around Y axis — large radius fans nodes into a visible spiral
  const angle = yearOffset * HELIX_RAD_PER_YEAR;
  const helixX = Math.sin(angle) * HELIX_RADIUS;
  const helixZ = Math.cos(angle) * HELIX_RADIUS;

  // Sub-helix jitter: a secondary micro-helix derived from lat/lng fractional parts
  // so same-city nodes in the same year get distinct positions instead of stacking.
  // Uses the fractional degree to create a deterministic but varied offset.
  const latFrac = ((lat % 1) + 1) % 1;   // 0–1
  const lngFrac = ((lng % 1) + 1) % 1;   // 0–1
  const jitterAngle = latFrac * Math.PI * 2 + lngFrac * Math.PI;
  const jitterR = 1.0 + lngFrac * 0.8;   // 1.0–1.8
  const jitterX = Math.sin(jitterAngle) * jitterR;
  const jitterZ = Math.cos(jitterAngle) * jitterR;

  return [geoX + helixX + jitterX, y, geoZ + helixZ + jitterZ];
}

/**
 * Calculate the center coordinates for a set of cities.
 */
export function calculateCenter(
  cities: Array<{ lat: number; lng: number }>
): { lat: number; lng: number } {
  if (cities.length === 0) {
    return { lat: DEFAULT_CENTER_LAT, lng: DEFAULT_CENTER_LNG };
  }
  const sumLat = cities.reduce((sum, c) => sum + c.lat, 0);
  const sumLng = cities.reduce((sum, c) => sum + c.lng, 0);
  return {
    lat: sumLat / cities.length,
    lng: sumLng / cities.length,
  };
}
