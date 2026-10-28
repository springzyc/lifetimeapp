import type { EraNode } from "@/types/node";
import { isPersonalMemory, memorySource } from "./memories";
import { storyPlanetPixels, type SceneFrame } from "./storyScene";

export type EraDensity = "curated" | "expanded" | "hidden";

/** Large collections have chapter representatives, with every underlying record reachable. */
export function personalChapters(
  nodes: EraNode[],
  narrow: boolean,
  frame?: SceneFrame,
) {
  const personal = nodes
    .filter(isPersonalMemory)
    .sort(
      (a, b) =>
        a.year - b.year ||
        (a.date ?? "").localeCompare(b.date ?? "") ||
        a.id.localeCompare(b.id),
    );
  const budget = frame
    ? Math.max(
        6,
        Math.min(narrow ? 12 : 14, Math.floor((frame.height - 190) / 50)),
      )
    : narrow
      ? 12
      : 18;
  if (personal.length <= (frame ? budget : 24))
    return personal.map((node) => ({ node, ids: [node.id] }));
  return Array.from({ length: Math.min(budget, personal.length) }, (_, i) => {
    const group = personal.slice(
      Math.floor((i * personal.length) / budget),
      Math.floor(((i + 1) * personal.length) / budget),
    );
    const node =
      i === 0
        ? group[0]
        : i === budget - 1
          ? group.at(-1)!
          : [...group].sort(
              (a, b) => b.importance - a.importance || a.id.localeCompare(b.id),
            )[0];
    return { node, ids: group.map((n) => n.id) };
  });
}

export function nodeBaseRadius(node: EraNode) {
  return isPersonalMemory(node) || node.capsule
    ? 0.9 + node.importance * 0.025
    : 0.42 + node.importance * 0.018;
}

export function sceneDprCap(quality: "auto" | "low" | "high") {
  return quality === "low" ? 1.5 : 2;
}

/** A display-only selection. The document and searchable history stay intact. */
export function selectSceneNodes(
  nodes: EraNode[],
  density: EraDensity,
  narrow: boolean,
  selectedId: string | null = null,
  frame?: SceneFrame,
): EraNode[] {
  const personal = nodes.filter((n) => memorySource(n) !== "era");
  const era = nodes.filter((n) => memorySource(n) === "era");
  const budget =
    density === "hidden" ? 0 : density === "expanded" ? (narrow ? 16 : 20) : 10;
  const picked = new Set<string>();
  if (budget > 0 && era.length) {
    const sorted = [...era].sort(
      (a, b) => a.year - b.year || a.id.localeCompare(b.id),
    );
    const first = sorted[0].year,
      span = Math.max(1, sorted.at(-1)!.year - first + 1);
    const score = (n: EraNode) =>
      n.importance +
      (personal.some((p) => p.city && p.city === n.city) ? 2 : 0) +
      (personal.some((p) => Math.abs(p.year - n.year) <= 1) ? 1 : 0);
    const rank = (a: EraNode, b: EraNode) =>
      score(b) - score(a) || a.id.localeCompare(b.id);
    // One representative per time window first, then fill sparse windows by relevance.
    for (let i = 0; i < budget; i++) {
      const candidates = sorted
        .filter(
          (n) =>
            Math.min(
              budget - 1,
              Math.floor(((n.year - first) / span) * budget),
            ) === i,
        )
        .sort(rank);
      if (candidates[0]) picked.add(candidates[0].id);
    }
    for (const n of [...era].sort(rank)) {
      if (picked.size >= budget) break;
      // Repeated events in the same year should not consume the whole overview.
      if (
        ![...picked].some((id) => era.find((e) => e.id === id)?.year === n.year)
      )
        picked.add(n.id);
    }
    for (const n of [...era].sort(rank)) {
      if (picked.size >= budget) break;
      picked.add(n.id);
    }
  }
  // A search result must remain visible even when its context layer is hidden.
  if (selectedId) picked.add(selectedId);
  const representatives = new Set(
    personalChapters(nodes, narrow, frame).map((c) => c.node.id),
  );
  return nodes.filter(
    (n) =>
      picked.has(n.id) ||
      (memorySource(n) !== "era" &&
        (!isPersonalMemory(n) || representatives.has(n.id))),
  );
}

/** Screen-space floor makes a memory readable without flattening perspective. */
export function nodeDisplayRadius(
  base: number,
  depth: number,
  fov: number,
  height: number,
  personal: boolean,
  story?: {
    width: number;
    importance: number;
    height?: number;
    personalCount?: number;
  },
) {
  const minimumPixels = story
    ? storyPlanetPixels(
        story.importance,
        story.width,
        personal,
        story.height,
        story.personalCount,
      )
    : personal
      ? 18
      : 10;
  const floor =
    (minimumPixels * 2 * Math.tan((fov * Math.PI) / 360) * Math.max(1, depth)) /
    Math.max(1, height);
  return Math.max(base, floor);
}
