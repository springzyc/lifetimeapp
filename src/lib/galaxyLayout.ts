/**
 * Galaxy view layout — maps life data onto a spiral galaxy.
 *
 * Coordinate system (XZ plane = galactic disc, Y = disc thickness):
 * - Birth at the galactic core, time spirals outward: r grows linearly with
 *   years-since-birth, θ advances one full turn every YEARS_PER_TURN years.
 * - Geography becomes radial offset + disc-thickness offset (tanh soft-clamped,
 *   same convention as geoToScene) so same-city memories cluster on the arm.
 * - Future nodes (year beyond current) extrapolate naturally onto the dim
 *   "future arm" past MAX_RADIUS.
 *
 * Stored node.position (axis layout) is never touched — galaxy positions are
 * derived at render time from year / userAge / lat / lng.
 */

const CURRENT_YEAR = new Date().getFullYear();

/** Y height of the galactic disc plane (axis layout occupies Y ∈ [37, 77]) */
export const GALAXY_PLANE_Y = 40;

/** Spiral radius at birth (clears the galactic core visuals) */
const CORE_RADIUS = 4.5;
/** Spiral radius at the current year */
const MAX_RADIUS = 26;
/** One full spiral turn per N years */
const YEARS_PER_TURN = 12;
/** How far the faint future arm extends beyond the current year */
export const FUTURE_ARM_YEARS = 12;

/** Geographic spread — same scale + soft clamp as geoToScene */
const X_SCALE = 0.09;
const Z_SCALE = 0.09;
const GEO_MAX = 3.0;
/** How geo offsets map into galaxy space */
const RADIAL_GEO_FACTOR = 0.55; // lng → in/out of the arm
const HEIGHT_GEO_FACTOR = 0.45; // lat → above/below the disc

const DEFAULT_CENTER_LAT = 35.0;
const DEFAULT_CENTER_LNG = 105.0;

/** Camera preset for the galaxy overview (≈33° elevation looking at the core) */
export const GALAXY_CAMERA_POSITION: [number, number, number] = [0, GALAXY_PLANE_Y + 34, 52];
export const GALAXY_CAMERA_TARGET: [number, number, number] = [0, GALAXY_PLANE_Y, 0];

interface YearAged {
  year: number;
  userAge: number;
}

/**
 * Infer birth year from nodes (year - userAge). Independent of onboarding
 * profile so the layout works for restored / shared maps too.
 */
export function inferBirthYear(nodes: YearAged[]): number {
  let birth = CURRENT_YEAR - 25; // sensible fallback for an empty map
  for (const n of nodes) {
    const b = n.year - n.userAge;
    if (Number.isFinite(b) && b > 1900 && b <= CURRENT_YEAR && (birth === CURRENT_YEAR - 25 || b < birth)) {
      birth = b;
    }
  }
  return birth;
}

function lifespanOf(birthYear: number): number {
  return Math.max(CURRENT_YEAR - birthYear, 15);
}

/** Base spiral point (no geo offsets) for t years since birth. */
function spiralBase(t: number, lifespan: number): { x: number; z: number; theta: number; r: number } {
  const r = CORE_RADIUS + (t / lifespan) * (MAX_RADIUS - CORE_RADIUS);
  const theta = (t / YEARS_PER_TURN) * Math.PI * 2;
  return { x: Math.cos(theta) * r, z: Math.sin(theta) * r, theta, r };
}

interface GalaxyNodeInput {
  year: number;
  lat: number;
  lng: number;
}

/**
 * Map a node onto the galaxy. Deterministic — same input always yields the
 * same position (jitter is derived from lat/lng fractional parts).
 */
export function galaxyPosition(
  node: GalaxyNodeInput,
  birthYear: number,
  centerLat: number = DEFAULT_CENTER_LAT,
  centerLng: number = DEFAULT_CENTER_LNG
): [number, number, number] {
  const lifespan = lifespanOf(birthYear);
  const t = Math.max(node.year - birthYear, 0);
  const { theta, r } = spiralBase(t, lifespan);

  // Geography → radial (in/out of arm) + height (disc thickness), soft-clamped
  const rawGeoX = (node.lng - centerLng) * X_SCALE;
  const rawGeoZ = -(node.lat - centerLat) * Z_SCALE;
  const radialGeo = Math.tanh(rawGeoX / GEO_MAX) * GEO_MAX * RADIAL_GEO_FACTOR;
  const heightGeo = Math.tanh(rawGeoZ / GEO_MAX) * GEO_MAX * HEIGHT_GEO_FACTOR;

  // Deterministic jitter so same-city same-year nodes don't stack
  const latFrac = ((node.lat % 1) + 1) % 1;
  const lngFrac = ((node.lng % 1) + 1) % 1;
  const jitterAngle = latFrac * Math.PI * 2 + lngFrac * Math.PI;
  const tangJitter = Math.sin(jitterAngle) * 0.9;
  const radJitter = Math.cos(jitterAngle) * 0.5;
  const yJitter = (lngFrac - 0.5) * 0.8;

  const finalR = r + radialGeo + radJitter;
  const cosT = Math.cos(theta);
  const sinT = Math.sin(theta);
  // Tangential direction is (-sinθ, cosθ) in the XZ plane
  const x = cosT * finalR - sinT * tangJitter;
  const z = sinT * finalR + cosT * tangJitter;
  const y = GALAXY_PLANE_Y + heightGeo + yJitter;

  return [x, y, z];
}

/**
 * Sample the bare spiral curve between two times (years since birth).
 * Used for the arm guide line, dust placement, and the future arm.
 */
export function spiralPoints(
  birthYear: number,
  fromT: number,
  toT: number,
  segments: number
): Array<[number, number, number]> {
  const lifespan = lifespanOf(birthYear);
  const pts: Array<[number, number, number]> = [];
  for (let i = 0; i <= segments; i++) {
    const t = fromT + ((toT - fromT) * i) / segments;
    const { x, z } = spiralBase(t, lifespan);
    pts.push([x, GALAXY_PLANE_Y, z]);
  }
  return pts;
}

/** Years lived — exposed so scene components share the same lifespan rule. */
export function galaxyLifespan(birthYear: number): number {
  return lifespanOf(birthYear);
}
