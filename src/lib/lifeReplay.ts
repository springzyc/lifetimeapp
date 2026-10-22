import type { EraNode } from "@/types/node";
import { isPersonalMemory } from "./memories";

export const REPLAY_DURATION_MS = 15000;
export function isReplayMemory(node: EraNode, today = new Date()) {
  const day = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;
  return (
    isPersonalMemory(node) &&
    node.year <= today.getFullYear() &&
    node.timePrecision !== "unknown" &&
    !(
      node.timePrecision === "day" &&
      node.date &&
      /^\d{4}-\d{2}-\d{2}$/.test(node.date) &&
      node.date > day
    )
  );
}
export function replayMemories(nodes: EraNode[], today = new Date()) {
  return nodes
    .filter((n) => isReplayMemory(n, today))
    .sort(
      (a, b) =>
        a.year - b.year ||
        (a.date ?? "").localeCompare(b.date ?? "") ||
        a.id.localeCompare(b.id),
    );
}
export function replayYear(start: number, end: number, elapsedMs: number) {
  return (
    start +
    (end - start) * Math.max(0, Math.min(1, elapsedMs / REPLAY_DURATION_MS))
  );
}
export function replaySummary(nodes: EraNode[]) {
  const personal = replayMemories(nodes);
  return {
    count: personal.length,
    cities: new Set(personal.map((n) => n.city.trim()).filter(Boolean)).size,
  };
}
