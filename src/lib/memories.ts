import type { EraNode, MemorySource } from "@/types/node";

export const SOURCE_LABELS: Record<MemorySource, [string, string]> = {
  user: ["我的记录", "My memory"],
  confirmed: ["已确认经历", "Confirmed"],
  era: ["时代背景", "Era context"],
  inferred: ["待确认推测", "Unconfirmed"],
};

/** Conservative migration: old generated personal stories are not confirmed facts. */
export function memorySource(
  node: Partial<EraNode> & { isUserAdded?: boolean },
): MemorySource {
  if (node.source && node.source in SOURCE_LABELS) return node.source;
  if (
    node.isPersonal ||
    node.id?.startsWith("seed-confirmed-") ||
    node.id?.startsWith("pred-confirmed-")
  )
    return "confirmed";
  if (
    node.isUserAdded ||
    (node.category === "personal" && !node.id?.startsWith("era-"))
  )
    return "user";
  if (
    ["historical_event", "technology", "pop_culture"].includes(
      node.category ?? "",
    )
  )
    return "era";
  return "inferred";
}

export function isPersonalMemory(node: Partial<EraNode>): boolean {
  return (
    !node.isDraft &&
    !node.capsule &&
    ["user", "confirmed"].includes(memorySource(node))
  );
}

export function memoryStats(nodes: EraNode[]) {
  const personal = nodes.filter(isPersonalMemory);
  return {
    count: personal.length,
    years: new Set(
      personal.filter((n) => n.timePrecision !== "unknown").map((n) => n.year),
    ).size,
    drafts: nodes.filter((n) => n.isDraft).length,
    background: nodes.filter((n) => !isPersonalMemory(n) && !n.isDraft).length,
  };
}

export function duplicateKey(node: EraNode): string {
  return [
    node.year,
    node.city.trim().toLowerCase(),
    node.title.trim().toLowerCase(),
  ].join("|");
}

export function memoryDate(node: EraNode, locale: string): string {
  if (node.timePrecision === "unknown")
    return locale === "en" ? "Date to add" : "时间待补充";
  return node.date || String(node.year);
}
