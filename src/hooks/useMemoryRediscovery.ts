"use client";
import { useLifeMapStore } from "@/store/useLifeMapStore";
import { useDisplayStore } from "@/store/useDisplayStore";
import { useFlyoverStore } from "@/store/useFlyoverStore";
import { useWorkspaceStore } from "@/store/useWorkspaceStore";
import { useScenePresentation } from "./useScenePresentation";
import { pickMemory, rediscoveryQuestion } from "@/lib/memoryRediscovery";
import { nodeScenePosition } from "@/lib/scenePositions";
import { inferBirthYear } from "@/lib/galaxyLayout";

export function useMemoryRediscovery(locale: string) {
  const { visibleNodes } = useScenePresentation();
  return () => {
    const owner = useWorkspaceStore.getState().owner;
    const key = `startrace-rediscovery:${owner}`;
    let recent: string[] = [];
    let turn = 0;
    try {
      const saved = JSON.parse(localStorage.getItem(key) ?? "[]");
      const ids = Array.isArray(saved) ? saved : saved.ids;
      if (Array.isArray(ids))
        recent = ids.filter((x) => typeof x === "string").slice(-200);
      turn = Number.isInteger(saved.turn) ? saved.turn : recent.length;
    } catch {}
    const map = useLifeMapStore.getState();
    const node = pickMemory(map.nodes, recent);
    const fly = useFlyoverStore.getState(),
      display = useDisplayStore.getState();
    display.setOrbiting(false);
    fly.setFlyingOver(false);
    if (!node) {
      fly.setAddMemoryPrefillQuestion(
        locale === "en"
          ? "Which small moment would you like to keep first?"
          : "你想先为哪一件小事点亮一颗星？",
      );
      fly.setAddMemoryOpen(true);
      return;
    }
    display.setRediscovery(node.id, rediscoveryQuestion(node, locale, turn));
    map.setSelectedNode(node.id);
    const reduced =
      display.reducedMotion ||
      matchMedia("(prefers-reduced-motion: reduce)").matches;
    fly.setCameraTarget(
      reduced
        ? null
        : nodeScenePosition(
            node,
            map.viewMode,
            inferBirthYear(map.nodes),
            map.centerLat,
            map.centerLng,
            visibleNodes,
          ),
    );
    try {
      localStorage.setItem(
        key,
        JSON.stringify({
          ids: [...recent.filter((id) => id !== node.id), node.id].slice(-200),
          turn: turn + 1,
        }),
      );
    } catch {}
  };
}
