import type { Branch } from "@/types/branch";
import type { EraNode } from "@/types/node";
import { memorySource } from "./memories";
import { CATEGORY_SPREAD } from "@/types/node";
import { galaxyPosition } from "./galaxyLayout";
/** Stable offsets prevent same-year, same-city events from occupying one sphere. */
export function nodeScenePosition(
  node: EraNode,
  mode: string,
  birthYear: number,
  centerLat: number,
  centerLng: number,
  peers?: EraNode[],
): [number, number, number] {
  if (peers) {
    const era = memorySource(node) === "era";
    const lane = peers
      .filter((n) => (memorySource(n) === "era") === era)
      .sort(
        (a, b) =>
          a.year - b.year ||
          (a.date ?? "").localeCompare(b.date ?? "") ||
          a.id.localeCompare(b.id),
      );
    let index = lane.findIndex((n) => n.id === node.id);
    if (index < 0) {
      lane.push(node);
      lane.sort((a, b) => a.year - b.year || a.id.localeCompare(b.id));
      index = lane.findIndex((n) => n.id === node.id);
    }
    const time = Math.max(
      0,
      Math.min(
        1.25,
        (node.year - birthYear) /
          Math.max(15, new Date().getFullYear() - birthYear),
      ),
    );
    const order = lane.length > 1 ? index / (lane.length - 1) : time;
    const progress = time * 0.35 + order * 0.65;
    const angle = progress * Math.PI * 2.1 - 0.7 + (era ? 1.55 : 0);
    const radial = era ? 13.8 : 7.7;
    const geoX = Math.tanh((node.lng - centerLng) / 25) * 0.6;
    const geoZ = Math.tanh((node.lat - centerLat) / 25) * 0.6;
    if (mode === "galaxy") {
      const radius = 5 + progress * 24 + (era ? 4 : 0);
      return [
        Math.cos(angle) * radius + geoX,
        40 + (era ? -3.8 : 2.6) + Math.sin(angle) * 2,
        Math.sin(angle) * radius + geoZ,
      ];
    }
    return [
      Math.cos(angle) * radial + geoX,
      39 + progress * 38,
      Math.sin(angle) * radial * 0.7 + geoZ + (era ? -1.5 : 1),
    ];
  }
  let hash = 2166136261;
  for (const c of node.id) {
    hash ^= c.charCodeAt(0);
    hash = Math.imul(hash, 16777619);
  }
  hash >>>= 0;
  const era = memorySource(node) === "era";
  const angle = ((hash % 360) * Math.PI) / 180,
    radius = 0.65 + ((hash >>> 9) % 100) / 100;
  if (mode === "galaxy") {
    const p = galaxyPosition(node, birthYear, centerLat, centerLng);
    return [
      p[0] + Math.cos(angle) * radius,
      p[1] +
        Math.sin((node.year - birthYear) * 0.32) * 3.6 +
        (era ? -3.2 : 2.2) +
        Math.sin(angle) * 0.7,
      p[2] + Math.sin(angle) * radius,
    ];
  }
  const p = node.position ?? [0, 57, 0];
  const spread = CATEGORY_SPREAD[node.category] ?? [0, 0];
  const age = node.year - birthYear;
  const span = Math.max(new Date().getFullYear() - birthYear, 15);
  const progress = Math.max(-0.2, Math.min(1.5, age / span));
  const turn = progress * Math.PI * 2.3 - 0.75 + (era ? angle * 0.48 + 0.3 : 0);
  const orbit = (era ? 11.8 : 8.5) + Math.sin(progress * Math.PI) * 1.8;
  const geoX = Math.tanh((node.lng - centerLng) / 22) * 1.5;
  const geoZ = Math.tanh((node.lat - centerLat) / 18) * 1.5;
  return [
    Math.cos(turn) * orbit + geoX + spread[0] * 0.5 + Math.cos(angle) * radius,
    57 + (p[1] - 57) * 0.72,
    Math.sin(turn) * orbit * 0.9 +
      geoZ +
      spread[1] * 0.5 +
      Math.sin(angle) * radius,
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
): Branch {
  const origin = anchor
    ? nodeScenePosition(anchor, "axis", birthYear, centerLat, centerLng, peers)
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
