import type { Branch } from "@/types/branch";
import type { EraNode } from "@/types/node";
import { memorySource } from "./memories";
import { stableSeed } from "./planetAppearance";
import { storyScenePosition, type SceneFrame } from "./storyScene";

type Point = [number, number, number];
const yearCache = new WeakMap<
  EraNode[],
  { birthYear: number; heights: Map<number, number> }
>();
const slotCache = new WeakMap<EraNode[], Map<string, [number, number]>>();

/** Pack coeval records using the complete document, independently of visibility.
 * A new year leaves existing positions untouched. A same-year insertion only
 * resolves local collisions, never re-ranks the whole lifetime.
 */
function offsets(peers: EraNode[]): Map<string, [number, number]> {
  const cached = slotCache.get(peers);
  if (cached) return cached;
  const result = new Map<string, [number, number]>();
  const groups = new Map<string, EraNode[]>();
  for (const n of peers) {
    const key = `${n.year}:${memorySource(n) === "era"}`;
    const group = groups.get(key) ?? [];
    group.push(n);
    groups.set(key, group);
  }
  for (const group of groups.values()) {
    const ordered = group.sort(
      (a, b) =>
        (a.date ?? "").localeCompare(b.date ?? "") || a.id.localeCompare(b.id),
    );
    const phase =
      (stableSeed(`${ordered[0].year}:${memorySource(ordered[0]) === "era"}`) /
        4294967296) *
      Math.PI *
      2;
    ordered.forEach((n, index) => {
      if (index === 0) {
        const angle = (stableSeed(n.id) / 4294967296) * Math.PI * 2;
        result.set(n.id, [Math.cos(angle) * 0.45, Math.sin(angle) * 0.45]);
        return;
      }
      // Fixed-capacity rings fill chronologically; adding a ring does not rescale existing rings.
      let ring = 1,
        slot = index - 1;
      while (slot >= ring * 8) {
        slot -= ring * 8;
        ring++;
      }
      const angle = phase + (slot / (ring * 8)) * Math.PI * 2;
      result.set(n.id, [
        Math.cos(angle) * ring * 4.6,
        Math.sin(angle) * ring * 4.6,
      ]);
    });
  }
  slotCache.set(peers, result);
  return result;
}

/** Resolve only crowded chronological neighbours; sparse years retain their time anchor. */
function storyHeight(year: number, birthYear: number, peers?: EraNode[]) {
  if (!peers) return 39 + (year - birthYear) * 1.45;
  const cached = yearCache.get(peers);
  let heights = cached?.birthYear === birthYear ? cached.heights : undefined;
  if (!heights) {
    heights = new Map();
    let previous = -Infinity;
    const years = [
      ...new Set(
        peers.filter((n) => memorySource(n) !== "era").map((n) => n.year),
      ),
    ].sort((a, b) => a - b);
    for (const y of years) {
      const base = 39 + (y - birthYear) * 1.45;
      const height = Math.max(base, Math.min(previous + 5, base + 8));
      heights.set(y, height);
      previous = height;
    }
    yearCache.set(peers, { birthYear, heights });
  }
  return heights.get(year) ?? 39 + (year - birthYear) * 1.45;
}

export function nodeScenePosition(
  node: EraNode,
  mode: string,
  birthYear: number,
  centerLat: number,
  centerLng: number,
  peers?: EraNode[],
  frame?: SceneFrame,
): Point {
  if (mode === "axis" && frame)
    return storyScenePosition(node, peers ?? [node], birthYear, frame);
  const era = memorySource(node) === "era";
  const age = node.year - birthYear;
  // Fixed years per turn: neither the calendar nor unrelated records move old stars.
  const angle = (age / 32) * Math.PI * 2.1 - 0.7 + (era ? 1.55 : 0);
  const radial =
    mode === "galaxy"
      ? 5 + Math.max(0, age) * 0.72 + (era ? 6 : 0)
      : era
        ? 15.5
        : 8.8;
  const offset = offsets(peers ?? [node]).get(node.id) ?? [0, 0];
  const geoX = Math.tanh((node.lng - centerLng) / 25) * 0.6;
  const geoZ = Math.tanh((node.lat - centerLat) / 25) * 0.6;
  return [
    Math.cos(angle) * radial + geoX + offset[0],
    mode === "galaxy"
      ? 40 + (era ? -3.8 : 2.6) + Math.sin(angle) * 2
      : era
        ? 39 + age * 1.45
        : storyHeight(node.year, birthYear, peers) + offset[1],
    Math.sin(angle) * radial * (mode === "galaxy" ? 1 : era ? 0.8 : 0.42) +
      geoZ +
      offset[1] * (mode === "galaxy" || era ? 1 : 0.25) +
      (era ? -2.5 : 1),
  ];
}

/** Branches retain their relative shape and share the visible anchor of the new map. */
export function branchSceneView(
  branch: Branch,
  anchor: EraNode | undefined,
  birthYear: number,
  centerLat: number,
  centerLng: number,
  peers?: EraNode[],
  frame?: SceneFrame,
): Branch {
  const origin = anchor
    ? nodeScenePosition(
        anchor,
        "axis",
        birthYear,
        centerLat,
        centerLng,
        peers,
        frame,
      )
    : [
        branch.anchorPosition[0],
        57 + (branch.anchorPosition[1] - 57) * 0.72,
        branch.anchorPosition[2],
      ];
  return {
    ...branch,
    anchorPosition: origin as [number, number, number],
    nodes: branch.nodes.map((n) => ({
      ...n,
      position: [
        origin[0] + n.position[0] - branch.anchorPosition[0],
        origin[1] + (n.position[1] - branch.anchorPosition[1]) * 0.72,
        origin[2] + n.position[2] - branch.anchorPosition[2],
      ] as [number, number, number],
    })),
  };
}
