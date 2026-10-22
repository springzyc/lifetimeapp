/** Local-only product diagnostics. Never stores memory text, locations, names or account IDs. */
export type ProductEvent =
  | "onboarding_started"
  | "onboarding_completed"
  | "memory_saved"
  | "map_restored"
  | "sync_succeeded"
  | "sync_failed"
  | "insight_feedback";
export function trackEvent(
  event: ProductEvent,
  values: { durationMs?: number; count?: number; value?: number } = {},
) {
  try {
    const key = "startrace-product-events-v1";
    const events = JSON.parse(localStorage.getItem(key) ?? "[]");
    const metrics = Object.fromEntries(
      Object.entries(values).filter(
        ([, v]) => typeof v === "number" && Number.isFinite(v),
      ),
    );
    localStorage.setItem(
      key,
      JSON.stringify(
        [...events, { event, at: new Date().toISOString(), ...metrics }].slice(
          -2000,
        ),
      ),
    );
  } catch {}
}
