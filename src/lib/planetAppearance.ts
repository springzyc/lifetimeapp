import type { EraNode } from "@/types/node";
import { isPersonalMemory, memorySource } from "./memories";

export function stableSeed(id: string): number {
  let hash = 2166136261;
  for (const c of id) hash = Math.imul(hash ^ c.charCodeAt(0), 16777619);
  return hash >>> 0;
}
const PALETTES: Record<string, string[]> = {
  warm: ["#D4B66E", "#C99965", "#C7A26B"],
  exciting: ["#AE8DBB", "#C398AD", "#A594C3"],
  cool: ["#7FA7BC", "#8BAEC3", "#86AFBA"],
  neutral: ["#80A9BC", "#B8A98C", "#A493B5", "#80AAA3", "#B9967D"],
};
/** Neutral hues are decorative mineral colors, not inferred feelings.
 * Identity comes from the ID; semantic features only use explicitly saved fields. */
export function planetAppearance(node: EraNode) {
  const seed = stableSeed(node.id);
  const personal = isPersonalMemory(node);
  const palette = PALETTES[node.emotionalTone] ?? PALETTES.neutral;
  const people = [
    ...new Set((node.people ?? []).map((p) => p.trim()).filter(Boolean)),
  ];
  return {
    seed: (seed % 10007) / 10007,
    color: palette[seed % palette.length],
    pattern: seed % 3,
    tilt: ((((seed >>> 5) % 50) - 25) * Math.PI) / 180,
    bands: 3 + ((seed >>> 12) % 4),
    ring:
      memorySource(node) !== "era" &&
      (!!node.capsule ||
        (personal &&
          (node.importance >= 9 || (node.importance >= 8 && seed % 3 === 0)))),
    moons: personal ? Math.min(3, people.length) : 0,
    peopleCount: personal ? people.length : 0,
  };
}
