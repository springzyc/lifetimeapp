import type { EraNode } from "@/types/node";
import type { UserProfile } from "@/types/onboarding";
export const ERA_CONTEXT_LIMIT = 80;
export function eraProfileKey(
  profile: UserProfile,
  year = new Date().getFullYear(),
) {
  return `era-v3:${year}:${profile.birthYear}:${profile.birthCity}:${profile.currentCity}`;
}
export function eraEventKey(node: Pick<EraNode, "year" | "title">) {
  return `${node.year}:${node.title
    .toLowerCase()
    .replace(/[\s\p{P}\p{S}]/gu, "")
    .replace(/^\d{4}年?/, "")}`;
}
export function uniqueEraNodes(existing: EraNode[], incoming: EraNode[]) {
  const keys = new Set(existing.map(eraEventKey));
  const ids = new Set(existing.map((n) => n.id));
  const result: EraNode[] = [];
  for (const node of incoming) {
    const key = eraEventKey(node);
    if (keys.has(key) || ids.has(node.id)) continue;
    keys.add(key);
    ids.add(node.id);
    result.push(node);
  }
  return result;
}
export function eraRanges(birthYear: number, currentYear: number) {
  const width = Math.max(1, Math.ceil((currentYear - birthYear + 1) / 3));
  return Array.from({ length: 3 }, (_, i) => ({
    from: birthYear + i * width,
    to: Math.min(currentYear, birthYear + (i + 1) * width - 1),
  })).filter((r) => r.from <= r.to);
}
