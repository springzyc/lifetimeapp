export type DailyHighlightId =
  "weekly" | "onThisDay" | "discovery" | "sleeping" | "question";
export interface HighlightContext {
  nodeCount: number;
  nodes: ReadonlyArray<{ year: number }>;
  hasUnreadWeekly: boolean;
  now?: Date;
  lastSeen?: Partial<Record<DailyHighlightId, number>>;
  hasSleeping?: boolean;
}
/** Eligibility first, then a fair daily rotation; no candidate can starve another. */
export function pickHighlight(ctx: HighlightContext): DailyHighlightId | null {
  const now = ctx.now ?? new Date(),
    lastSeen = ctx.lastSeen ?? {};
  const eligible: DailyHighlightId[] = ["question"];
  if (ctx.nodes.some((n) => n.year < now.getFullYear()))
    eligible.push("onThisDay");
  if (ctx.nodeCount >= 3) eligible.push("discovery");
  if (ctx.nodeCount >= 5 && ctx.hasSleeping !== false)
    eligible.push("sleeping");
  const recent = (id: DailyHighlightId, days = 2) =>
    now.getTime() - (lastSeen[id] ?? 0) < days * 86400000;
  if (
    ctx.nodeCount >= 3 &&
    ctx.hasUnreadWeekly &&
    now.getDay() >= 1 &&
    now.getDay() <= 3 &&
    !recent("weekly", 7)
  )
    return "weekly";
  const available = eligible.filter((id) => !recent(id));
  if (!available.length) return null;
  const day = Math.floor(
    Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) / 86400000,
  );
  return available[day % available.length];
}
const key = () =>
  `starchart_daily_highlight_${new Date().toLocaleDateString("en-CA")}`;
export function getTodaysHighlight(): DailyHighlightId | null {
  try {
    return localStorage.getItem(key()) as DailyHighlightId | null;
  } catch {
    return null;
  }
}
export function setTodaysHighlight(id: DailyHighlightId) {
  try {
    localStorage.setItem(key(), id);
  } catch {}
}
export function hasUnreadWeeklyInsight() {
  return true;
}
/** Automatic overlays retired; the workspace's ReviewHub owns proactive suggestions. */
export function isTodaysHighlight(_id: DailyHighlightId) {
  return false;
}
