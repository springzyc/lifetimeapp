import * as THREE from "three";
import type { EraNode } from "@/types/node";
import { memorySource } from "./memories";
import { planetAppearance, stableSeed } from "./planetAppearance";

export interface SpatialEntry {
  node: EraNode;
  progress: number;
  anchor: THREE.Vector3;
  position: THREE.Vector3;
}

export function contextOrbit(
  entry: SpatialEntry,
  curve: THREE.Curve<THREE.Vector3>,
) {
  const length = entry.anchor.distanceTo(entry.position);
  const tangent = curve.getTangent(entry.progress);
  const direction = entry.position.clone().sub(entry.anchor).normalize();
  return new THREE.CubicBezierCurve3(
    entry.anchor,
    entry.anchor.clone().addScaledVector(tangent, length * 0.34),
    entry.position.clone().addScaledVector(direction, -length * 0.25),
    entry.position,
  );
}

/** Chronological junctions stay on the spine; context worlds occupy staggered
 * side lanes in depth, with screen-space clearance for personal worlds/text. */
export function spreadContext(
  entries: SpatialEntry[],
  curve: THREE.Curve<THREE.Vector3>,
  frame: { width: number; height: number },
  camera: { distance: number; centerY: number; pixelsToWorld: number },
  radius: (n: EraNode) => number,
  titleSize: number,
) {
  const project = (p: THREE.Vector3) => {
    const scale =
      camera.distance / (camera.distance - p.z) / camera.pixelsToWorld;
    return {
      x: frame.width / 2 + p.x * scale,
      y: frame.height / 2 - (p.y - camera.centerY) * scale,
    };
  };
  const personal = entries
    .filter((e) => memorySource(e.node) !== "era")
    .map((e) => {
      const p = project(e.position),
        r = radius(e.node);
      const width = Math.min(
        frame.width < 768 ? 182 : 260,
        Math.max(
          86,
          [...e.node.title].reduce(
            (sum, c) =>
              sum + (c.charCodeAt(0) > 255 ? titleSize : titleSize * 0.55),
            0,
          ) + 8,
        ),
      );
      const right = p.x < frame.width / 2,
        edge = r * (planetAppearance(e.node).ring ? 1.35 : 1) + 12;
      const left = right ? p.x + edge : p.x - edge - width;
      return {
        ...p,
        r,
        left,
        right: left + width,
        top: p.y - 35,
        bottom: p.y + 35,
      };
    });
  const occupied: { x: number; y: number; r: number }[] = [];
  let rank = 0;
  return entries.map((entry) => {
    if (memorySource(entry.node) !== "era") return entry;
    const seed = stableSeed(entry.node.id),
      r = radius(entry.node);
    const tangent = curve.getTangent(entry.progress).setZ(0).normalize();
    const normal = new THREE.Vector3(-tangent.y, tangent.x, 0);
    const slot = rank++;
    const side = slot % 2 === 0 ? 1 : -1;
    let best = -Infinity,
      chosen = entry.anchor.clone();
    for (let attempt = 0; attempt < 88; attempt++) {
      const z = entry.anchor.z - 4 - (seed % 11) * 0.35;
      const unit =
        (camera.pixelsToWorld * (camera.distance - z)) / camera.distance;
      const angle = (seed % 17) * 0.3 + (attempt - 40) * 2.399963;
      const reach = 40 + Math.floor((attempt - 40) / 12) * 24;
      const offset =
        attempt < 40
          ? [28, 44, 62, 76][(slot + Math.floor(attempt / 2)) % 4] *
            side *
            (attempt % 2 ? -1 : 1)
          : Math.cos(angle) * reach;
      // Crowded captions can need more room than the two regular side lanes.
      const along =
        attempt < 40
          ? [(seed % 17) - 8, 30, -30, 65, -65][Math.floor(attempt / 8)]
          : Math.sin(angle) * reach;
      const point = entry.anchor
        .clone()
        .addScaledVector(normal, offset * unit)
        .addScaledVector(tangent, along * unit);
      point.z = z;
      const p = project(point);
      if (
        p.x < r + 14 ||
        p.x > frame.width - r - 14 ||
        p.y < 80 + r ||
        p.y > frame.height - 84 - r
      )
        continue;
      const primaryGap = personal.length
        ? Math.min(
            ...personal.map((q) => Math.hypot(p.x - q.x, p.y - q.y) - r - q.r),
          )
        : Infinity;
      const contextGap = occupied.length
        ? Math.min(
            ...occupied.map((q) => Math.hypot(p.x - q.x, p.y - q.y) - r - q.r),
          )
        : Infinity;
      const clearText = !personal.some(
        (q) =>
          p.x > q.left - r - 6 &&
          p.x < q.right + r + 6 &&
          p.y > q.top - r - 6 &&
          p.y < q.bottom + r + 6,
      );
      const score =
        (primaryGap >= 8 ? 10000 : primaryGap * 100) +
        (clearText ? 1000 : 0) +
        Math.max(-2, Math.min(contextGap, 14)) * 10;
      if (score > best) {
        best = score;
        chosen = point;
      }
      if (primaryGap >= 8 && clearText && contextGap >= 10) break;
    }
    const p = project(chosen);
    occupied.push({ ...p, r });
    return { ...entry, position: chosen };
  });
}
