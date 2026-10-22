import type { EraNode } from "@/types/node";
import { isPersonalMemory } from "./memories";

export function stableSeed(id: string): number {
  let hash = 2166136261;
  for (const c of id) hash = Math.imul(hash ^ c.charCodeAt(0), 16777619);
  return hash >>> 0;
}
const PALETTES: Record<string, string[]> = {
  warm: ["#D6A46F", "#D1B575", "#C78F7A"],
  exciting: ["#AE8DBB", "#C398AD", "#A594C3"],
  cool: ["#80ADB5", "#8DAABE", "#7EAAA1"],
  neutral: ["#A8B4BF", "#B3B6A8", "#9FA7BC"],
};
/** Identity comes from the ID; semantic features only use explicitly saved fields. */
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
    bands: 5 + ((seed >>> 12) % 6),
    ring: personal && node.importance >= 8 && seed % 3 !== 0,
    moons: personal ? Math.min(3, people.length) : 0,
    peopleCount: personal ? people.length : 0,
  };
}
