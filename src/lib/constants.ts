/** Node size range based on importance */
export const NODE_SIZE_MIN = 0.14;
export const NODE_SIZE_MAX = 0.55;

/** Starfield configuration */
export const STARFIELD_COUNT = 7000;   // background star count
export const STARFIELD_RADIUS = 90;
export const NEBULA_COUNT = 8000;     // milky-way band particles
export const HERO_STAR_COUNT = 55;    // bright per-star twinkling stars

/** Camera defaults.
 *  Y axis = time, normalized to [12, 52] (Y_OFFSET=12, Y_HEIGHT=40).
 *  Mid-life Y = 32. Camera sits front-and-slightly-right at mid-height.
 *  Z=44 gives ≈52-unit visible height at FOV 55 — covers [12,52] with margin. */
export const CAMERA_INITIAL_POSITION: [number, number, number] = [4, 52, 50];
export const CAMERA_FOV = 55;

/** Animation */
export const NODE_APPEAR_STAGGER_MS = 60;

/** Bloom postprocessing */
export const BLOOM_INTENSITY = 0.9;
export const BLOOM_THRESHOLD = 0.28;
export const BLOOM_RADIUS = 0.65;
