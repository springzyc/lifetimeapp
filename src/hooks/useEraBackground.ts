"use client";
import { useEffect, useRef } from "react";
import { useEraStore } from "@/store/useEraStore";
import { useWorkspaceStore } from "@/store/useWorkspaceStore";
import { useOnboardingStore } from "@/store/useOnboardingStore";
import { useLifeMapStore } from "@/store/useLifeMapStore";
import {
  eraProfileKey,
  uniqueEraNodes,
  ERA_CONTEXT_LIMIT,
} from "@/lib/eraContext";
import { memorySchema } from "@/lib/mapDocument";
import { geoToScene } from "@/lib/geo/coordinates";
export function useEraBackground(locale: string) {
  const { ready, owner, isDemo, pending } = useWorkspaceStore();
  const profile = useOnboardingStore((s) => s.profile);
  const { request, cancelled } = useEraStore();
  const handled = useRef(0);
  const key = profile ? eraProfileKey(profile) : "";
  useEffect(() => {
    if (!ready || !profile || isDemo || cancelled || pending) return;
    const stamp = useWorkspaceStore.getState().eraContext;
    if (stamp?.key === key && handled.current === request) return;
    handled.current = request;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      const existing = useLifeMapStore.getState().nodes;
      const era = existing.filter(
        (n) => n.source === "era" || n.id.startsWith("era-v3-"),
      );
      if (era.length >= ERA_CONTEXT_LIMIT) {
        useEraStore.setState({ status: "done", added: 0 });
        return;
      }
      useEraStore.setState({ status: "loading", error: "" });
      try {
        const r = await fetch("/api/era-memory", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            ...profile,
            locale: locale === "en" ? "en" : "zh",
            excludeEvents: era.map((n) => ({
              year: n.year,
              title: n.title.slice(0, 200),
            })),
          }),
          signal: AbortSignal.any([
            controller.signal,
            AbortSignal.timeout(90000),
          ]),
        });
        const data = await r.json();
        if (!r.ok) throw new Error(data.error || "Era context unavailable");
        if (controller.signal.aborted) return;
        const state = useLifeMapStore.getState();
        const incoming = (Array.isArray(data.nodes) ? data.nodes : []).map(
          (n: unknown) => ({
            ...memorySchema.parse(n),
            source: "era" as const,
            isPersonal: false,
          }),
        );
        const added = uniqueEraNodes(state.nodes, incoming)
          .slice(0, Math.max(0, ERA_CONTEXT_LIMIT - era.length))
          .map((n) => ({
            ...n,
            position: geoToScene(
              n.lat,
              n.lng,
              n.year,
              profile.birthYear,
              state.centerLat,
              state.centerLng,
            ),
          }));
        useLifeMapStore.getState().addNodes(added);
        useWorkspaceStore.setState({
          eraContext: { key, completedAt: new Date().toISOString() },
        });
        useEraStore.setState({ status: "done", added: added.length });
      } catch (e) {
        if (!controller.signal.aborted)
          useEraStore.setState({
            status: "error",
            error: e instanceof Error ? e.message : "Era context unavailable",
          });
      }
    }, 300);
    return () => {
      clearTimeout(timer);
      controller.abort();
      useEraStore.setState({ status: "idle" });
    };
  }, [ready, owner, key, isDemo, request, cancelled, locale, !!pending]);
}
