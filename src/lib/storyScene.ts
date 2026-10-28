import type { EraNode } from "@/types/node";
import { isPersonalMemory, memorySource } from "./memories";
import { CAMERA_FOV } from "./constants";
import { stableSeed, planetAppearance } from "./planetAppearance";
import * as THREE from "three";
import { spreadContext, type SpatialEntry } from "./spatialContext";

export interface SceneFrame {
  width: number;
  height: number;
  /** The stable overview selection; inspecting a hidden result does not reflow it. */
  routeIds?: string[];
}
export const STORY_BOTTOM = 39;
export const STORY_HEIGHT = 68;
const chronology = new WeakMap<
  EraNode[],
  { personal: EraNode[]; indices: Map<string, number>; auxiliary: EraNode[] }
>();
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

export function storyAmplitude(frame: SceneFrame) {
  return clamp((26 * frame.width) / Math.max(1, frame.height), 6, 34);
}

/** Small collections use a compact constellation rather than a full-height timeline. */
export function storyComposition(nodes: EraNode[], frame: SceneFrame) {
  const personalCount = nodes.filter(isPersonalMemory).length;
  const routeCount = frame.routeIds?.length ?? personalCount;
  const height =
    routeCount <= 1
      ? 44
      : routeCount === 2
        ? 48
        : routeCount === 3
          ? 52
          : routeCount === 4
            ? 58
            : routeCount === 5
              ? 64
              : STORY_HEIGHT;
  const centerY = STORY_BOTTOM + STORY_HEIGHT / 2;
  return {
    personalCount,
    routeCount,
    landscape: frame.height < 600 && frame.width > frame.height * 1.4,
    height,
    centerY,
    bottom: centerY - height / 2,
    amplitude: (storyAmplitude(frame) * height) / STORY_HEIGHT,
    sparse: personalCount < 6,
  };
}

/** The rendered story camera and collision layout share one projection. */
export function storyCamera(
  nodes: EraNode[],
  frame: SceneFrame,
  immersive = false,
  replay = false,
) {
  const c = storyComposition(nodes, frame),
    centerY = c.centerY - (immersive && replay ? 1.5 : 0);
  const tan = Math.tan((CAMERA_FOV * Math.PI) / 360),
    height = Math.max(1, frame.height);
  const aspect = Math.max(0.3, frame.width / height),
    reserved = immersive && replay ? 190 : immersive ? 112 : 164;
  const tanV = tan * Math.max(0.4, (height - reserved) / height),
    tanH = tan * aspect * 0.94;
  const halfY = c.landscape
    ? c.amplitude * 0.32 + 4
    : Math.max(
        Math.abs(c.bottom - 3 - centerY),
        Math.abs(c.bottom + c.height + 3 - centerY),
      );
  const distance =
    Math.max(
      22,
      (c.landscape ? c.height / 2 + 3 : c.amplitude + 3) / tanH,
      halfY / tanV,
    ) *
      1.04 +
    2;
  return { centerY, distance, pixelsToWorld: (2 * tan * distance) / height };
}

/** Screen composition, not a claim that distances represent elapsed years.
 * The complete personal chronology supplies breathing room; era density and
 * replay never re-layout this S curve. Adding a memory intentionally reflows it.
 */
export function storyScenePosition(
  node: EraNode,
  nodes: EraNode[],
  birthYear: number,
  frame: SceneFrame,
): [number, number, number] {
  if (frame.routeIds) {
    const route = storyRoute(nodes, frame);
    const entry = route.entries.find((e) => e.node.id === node.id);
    if (entry) return entry.position.toArray();
    // Search can reveal a hidden record at its time on the existing path.
    const past = route.entries.filter((e) => !e.node.capsule);
    const after = past.findIndex((e) => e.node.year >= node.year);
    const a = past[Math.max(0, (after < 0 ? past.length : after) - 1)];
    const b = past[after < 0 ? past.length - 1 : after];
    const t =
      a && b
        ? THREE.MathUtils.lerp(
            a.progress,
            b.progress,
            a.node.year === b.node.year
              ? 0.5
              : clamp(
                  (node.year - a.node.year) / (b.node.year - a.node.year),
                  0,
                  1,
                ),
          )
        : 0.5;
    const p = route.curve.getPoint(t);
    if (
      !isPersonalMemory(node) &&
      memorySource(node) !== "era" &&
      !node.capsule
    ) {
      p.x -= 3;
      p.z -= 3;
    }
    return p.toArray();
  }
  let order = chronology.get(nodes);
  if (!order) {
    const personal = nodes
      .filter(isPersonalMemory)
      .sort(
        (a, b) =>
          a.year - b.year ||
          (a.date ?? "").localeCompare(b.date ?? "") ||
          a.id.localeCompare(b.id),
      );
    order = {
      personal,
      indices: new Map(personal.map((n, i) => [n.id, i])),
      auxiliary: nodes
        .filter((n) => !isPersonalMemory(n) && memorySource(n) !== "era")
        .sort((a, b) => a.year - b.year || a.id.localeCompare(b.id)),
    };
    chronology.set(nodes, order);
  }
  const { personal, indices } = order;
  const first = personal[0]?.year ?? birthYear;
  const last = personal.at(-1)?.year ?? new Date().getFullYear();
  const composition = storyComposition(nodes, frame);
  const amplitude = composition.amplitude;
  const index = indices.get(node.id);
  if (index !== undefined) {
    const rank = personal.length === 1 ? 0.5 : index / (personal.length - 1);
    const time =
      last > first ? clamp((node.year - first) / (last - first), 0, 1) : rank;
    let progress = personal.length === 1 ? 0.5 : rank * 0.84 + time * 0.16;
    if (personal.length === 2)
      progress =
        (first === last ? 0.34 : 0.26) +
        progress * (first === last ? 0.32 : 0.48);
    else if (personal.length === 3) progress = 0.18 + progress * 0.64;
    else if (personal.length < 6 && personal.length > 1)
      progress = 0.06 + progress * 0.88;
    return [
      Math.sin(progress * Math.PI * 2.2 - 0.35) * amplitude,
      composition.bottom + progress * composition.height,
      Math.sin(progress * Math.PI * 2) * 0.75,
    ];
  }
  const time = clamp(
    (node.year - Math.min(first, birthYear)) /
      Math.max(
        1,
        Math.max(last, new Date().getFullYear()) - Math.min(first, birthYear),
      ),
    0,
    1,
  );
  if (memorySource(node) === "era") {
    return (
      eraConstellation(nodes, birthYear, frame).get(node.id) ?? [
        0,
        composition.centerY,
        -10,
      ]
    );
  }
  if (node.capsule && composition.sparse) {
    const capsules = order.auxiliary.filter((n) => n.capsule);
    const slot = Math.max(
      0,
      capsules.findIndex((n) => n.id === node.id),
    );
    return storyOrbitPoint(
      storyFutureOrbit(nodes, frame),
      storyCapsuleAngle(slot, capsules.length),
      composition.centerY,
    );
  }
  const auxiliaryIndex = Math.max(
    0,
    order.auxiliary.findIndex((n) => n.id === node.id),
  );
  const auxiliaryProgress =
    order.auxiliary.length > 1
      ? (auxiliaryIndex / (order.auxiliary.length - 1)) * 0.8 + time * 0.2
      : time;
  return [
    (amplitude + 2.5) * (node.capsule ? 1 : -1),
    composition.bottom + auxiliaryProgress * composition.height,
    -2,
  ];
}

interface StoryOrbit {
  rx: number;
  ry: number;
  tilt: number;
  z: number;
}
const contextCache = new WeakMap<
  EraNode[],
  { key: string; positions: Map<string, [number, number, number]> }
>();
export function storyOrbits(nodes: EraNode[], frame: SceneFrame): StoryOrbit[] {
  const c = storyComposition(nodes, frame);
  return [
    { rx: c.amplitude + 3.5, ry: c.height * 0.31, tilt: -0.18, z: -7 },
    { rx: c.amplitude + 4.8, ry: c.height * 0.43, tilt: 0.13, z: -11 },
    { rx: c.amplitude + 1.8, ry: c.height * 0.36, tilt: 0.06, z: -14 },
  ];
}
export function storyFutureOrbit(
  nodes: EraNode[],
  frame: SceneFrame,
): StoryOrbit {
  const c = storyComposition(nodes, frame);
  return { rx: c.amplitude + 2.5, ry: c.height * 0.55, tilt: -0.06, z: -5 };
}
export function storyCapsuleAngle(index: number, count: number) {
  return count <= 1
    ? Math.PI * 0.4
    : Math.PI * (0.18 + (index / (count - 1)) * 0.65);
}
export function storyOrbitPoint(
  orbit: StoryOrbit,
  angle: number,
  centerY: number,
): [number, number, number] {
  const x = Math.cos(angle) * orbit.rx,
    y = Math.sin(angle) * orbit.ry;
  return [
    x * Math.cos(orbit.tilt) - y * Math.sin(orbit.tilt),
    centerY + x * Math.sin(orbit.tilt) + y * Math.cos(orbit.tilt),
    orbit.z + Math.sin(angle) * 0.9,
  ];
}
function eraConstellation(
  nodes: EraNode[],
  birthYear: number,
  frame: SceneFrame,
) {
  const key = `${frame.width}:${frame.height}:${birthYear}`;
  const cached = contextCache.get(nodes);
  if (cached?.key === key) return cached.positions;
  const c = storyComposition(nodes, frame),
    orbits = storyOrbits(nodes, frame);
  const era = nodes
    .filter((n) => memorySource(n) === "era")
    .sort(
      (a, b) => stableSeed(a.id) - stableSeed(b.id) || a.id.localeCompare(b.id),
    );
  const camera = storyCamera(nodes, frame);
  const projected = (p: [number, number, number]) => {
    const scale = camera.distance / (camera.distance - p[2]);
    return [p[0] * scale, camera.centerY + (p[1] - camera.centerY) * scale];
  };
  const personal = nodes
    .filter((n) => memorySource(n) !== "era")
    .map((n) => projected(storyScenePosition(n, nodes, birthYear, frame)));
  const pixelsToWorld = camera.pixelsToWorld;
  const typography = storyTypography(frame.width, frame.height);
  const labelRegions =
    c.sparse || (c.personalCount <= 14 && era.length <= 20)
      ? nodes
          .filter((n) => memorySource(n) !== "era")
          .map((n) => {
            const p = projected(storyScenePosition(n, nodes, birthYear, frame));
            const radius =
              storyPlanetPixels(
                n.importance,
                frame.width,
                isPersonalMemory(n) || !!n.capsule,
                frame.height,
                c.personalCount,
              ) * pixelsToWorld;
            const textWidth =
              Math.min(
                182,
                Math.max(
                  100,
                  [...n.title].reduce(
                    (sum, char) =>
                      sum +
                      (char.charCodeAt(0) > 255
                        ? typography.title
                        : typography.title * 0.55),
                    0,
                  ) + 12,
                ),
              ) * pixelsToWorld;
            const direction = p[0] < 0 ? 1 : -1;
            const near =
              p[0] +
              direction *
                (radius * (planetAppearance(n).ring ? 1.35 : 1) +
                  12 * pixelsToWorld);
            return {
              left: direction > 0 ? near : near - textWidth,
              right: direction > 0 ? near + textWidth : near,
              top: p[1] - (typography.height * pixelsToWorld) / 2 - 0.4,
              bottom: p[1] + (typography.height * pixelsToWorld) / 2 + 0.4,
            };
          })
      : [];
  const occupied: number[][] = [],
    positions = new Map<string, [number, number, number]>();
  const first = Math.min(
    birthYear,
    ...nodes.filter(isPersonalMemory).map((n) => n.year),
  );
  const end = Math.max(
    new Date().getFullYear(),
    ...nodes.filter(isPersonalMemory).map((n) => n.year),
  );
  for (const n of era) {
    const seed = stableSeed(n.id),
      time = clamp((n.year - first) / Math.max(1, end - first), 0, 1);
    const phase = (seed % 997) / 997,
      initial = -0.3 * Math.PI + time * Math.PI * 1.6 + phase * Math.PI * 1.3;
    let chosen: [number, number, number] = [0, c.centerY, -10],
      best = -Infinity;
    for (let attempt = 0; attempt < 72; attempt++) {
      const orbit =
        orbits[((seed >>> 7) + Math.floor(attempt / 24)) % orbits.length];
      const looseOrbit = {
        ...orbit,
        rx: orbit.rx * (0.82 + (((seed >>> 10) % 97) / 97) * 0.35),
        ry: orbit.ry * (0.8 + (((seed >>> 18) % 103) / 103) * 0.36),
        tilt: orbit.tilt + (phase - 0.5) * 0.18,
      };
      const point = storyOrbitPoint(
          looseOrbit,
          initial + attempt * 2.39996323,
          c.centerY,
        ),
        p = projected(point);
      const toPersonal = personal.length
        ? Math.min(...personal.map((q) => Math.hypot(p[0] - q[0], p[1] - q[1])))
        : Infinity;
      const toContext = occupied.length
        ? Math.min(...occupied.map((q) => Math.hypot(p[0] - q[0], p[1] - q[1])))
        : Infinity;
      const labelPadding =
        pixelsToWorld *
        (storyPlanetPixels(
          n.importance,
          frame.width,
          false,
          frame.height,
          c.personalCount,
        ) +
          8);
      const clearLabel = !labelRegions.some(
        (r) =>
          p[0] > r.left - labelPadding &&
          p[0] < r.right + labelPadding &&
          p[1] > r.top - labelPadding &&
          p[1] < r.bottom + labelPadding,
      );
      const bodySafe = toPersonal >= 3.8;
      // Personal silhouettes and labels take priority over packing all stored context.
      const score =
        (bodySafe ? 1000 : Math.min(toPersonal, 3.8)) +
        (clearLabel ? 100 : 0) +
        Math.min(toContext / 2.2, 1) * 10;
      if (score > best) {
        best = score;
        chosen = point;
      }
      if (bodySafe && clearLabel && toContext >= 2.2) break;
    }
    positions.set(n.id, chosen);
    occupied.push(projected(chosen));
  }
  contextCache.set(nodes, { key, positions });
  return positions;
}

export function storyPlanetPixels(
  importance: number,
  width: number,
  personal: boolean,
  height = 900,
  personalCount = Infinity,
) {
  const weight = clamp(importance, 0, 10);
  const radius = personal
    ? Math.max(
        width < 768 ? 22 : 26,
        (width < 768 ? 20 : 23) + weight * (width < 768 ? 1 : 1.4),
      )
    : personalCount < 6
      ? 11 + weight * 0.42
      : 8 + weight * 0.35;
  const focusBonus = personal
    ? personalCount === 1
      ? 7
      : personalCount === 2
        ? 4
        : personalCount === 3
          ? 2.5
          : 0
    : 0;
  return Math.max(
    personal ? 22 : 7,
    (radius + focusBonus) * (width < 768 && height < 820 ? 0.92 : 1),
  );
}

export function storyTypography(width: number, height = 900) {
  return width < 768
    ? height < 820
      ? { title: 13, subtitle: 10.5, height: 32, leading: 1.3 }
      : { title: 14, subtitle: 11, height: 40, leading: 1.45 }
    : { title: 16, subtitle: 12, height: 46, leading: 1.45 };
}

/** One analytic curve is shared by spheres, strokes and replay. Its derivative
 * never has a corner, and its vertical component never runs backwards. */
class StoryCurve extends THREE.Curve<THREE.Vector3> {
  constructor(
    private composition: ReturnType<typeof storyComposition>,
    private from: number,
    private to: number,
  ) {
    super();
    this.arcLengthDivisions = 512;
  }
  getPoint(t: number, target = new THREE.Vector3()) {
    const p = this.from + (this.to - this.from) * t;
    const c = this.composition;
    return target.set(
      c.landscape
        ? (p - 0.5) * c.height
        : Math.sin(p * Math.PI * 2.2 - 0.35) * c.amplitude,
      c.landscape
        ? c.centerY + Math.sin(p * Math.PI * 2.2 - 0.35) * c.amplitude * 0.32
        : c.bottom + p * c.height,
      Math.sin(p * Math.PI * 2) * 0.75,
    );
  }
}

const routeCache = new WeakMap<
  EraNode[],
  Map<
    string,
    {
      curve: THREE.Curve<THREE.Vector3>;
      entries: SpatialEntry[];
      futureStart: number;
    }
  >
>();

/** Arc-length spacing reserves room for large personal planets, instead of
 * putting independent random offsets around a curve drawn afterwards. */
export function storyRoute(nodes: EraNode[], frame: SceneFrame) {
  const key = `${frame.width}:${frame.height}:${frame.routeIds?.join("|") ?? "personal"}`;
  let cache = routeCache.get(nodes);
  const cached = cache?.get(key);
  if (cached) return cached;
  if (!cache) {
    cache = new Map();
    routeCache.set(nodes, cache);
  }
  const ids = frame.routeIds ? new Set(frame.routeIds) : null;
  const ordered = nodes
    .filter(
      (n) =>
        (ids ? ids.has(n.id) : isPersonalMemory(n)) &&
        (isPersonalMemory(n) || memorySource(n) === "era" || n.capsule),
    )
    .sort(
      (a, b) =>
        Number(!!a.capsule) - Number(!!b.capsule) ||
        a.year - b.year ||
        (a.date ?? "").localeCompare(b.date ?? "") ||
        a.id.localeCompare(b.id),
    );
  const count = ordered.length;
  const coeval = count === 2 && ordered[0].year === ordered[1].year;
  const from =
    count <= 1
      ? 0.5
      : count === 2
        ? coeval
          ? 0.34
          : 0.26
        : count === 3
          ? 0.18
          : count < 6
            ? 0.06
            : 0;
  const to = count <= 1 ? 0.5 : 1 - from;
  const c = storyComposition(nodes, frame);
  const curve = new StoryCurve(c, from, to);
  const radius = (n: EraNode) =>
    storyPlanetPixels(
      n.importance,
      frame.width,
      isPersonalMemory(n) || !!n.capsule,
      frame.height,
      c.personalCount,
    );
  const gaps = ordered
    .slice(1)
    .map(
      (n, i) =>
        radius(n) +
        radius(ordered[i]) +
        12 +
        (memorySource(n) !== "era" && memorySource(ordered[i]) !== "era"
          ? 18
          : 0),
    );
  const sum = gaps.reduce((a, b) => a + b, 0);
  const pixels = curve.getLength() / storyCamera(nodes, frame).pixelsToWorld;
  const slack = Math.max(0, pixels - sum) / Math.max(1, gaps.length);
  const total = sum + slack * gaps.length;
  let distance = 0;
  const placed = ordered.map((node, i) => {
    if (i) distance += gaps[i - 1] + slack;
    const progress =
      count <= 1 ? 0 : curve.getUtoTmapping(clamp(distance / total, 0, 1), 0);
    const anchor = curve.getPoint(progress);
    return { node, progress, anchor, position: anchor.clone() };
  });
  const entries = spreadContext(
    placed,
    curve,
    frame,
    storyCamera(nodes, frame),
    radius,
    storyTypography(frame.width, frame.height).title,
  );
  const past = entries.filter((e) => !e.node.capsule);
  const result = { curve, entries, futureStart: past.at(-1)?.progress ?? 0 };
  if (cache.size >= 8) cache.clear();
  cache.set(key, result);
  return result;
}
