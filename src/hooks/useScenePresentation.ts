"use client";
import { useEffect, useMemo, useState } from "react";
import { useLifeMapStore } from "@/store/useLifeMapStore";
import { useDisplayStore } from "@/store/useDisplayStore";
import { selectSceneNodes } from "@/lib/scenePresentation";
import { useReplayStore } from "@/store/useReplayStore";

export function useScenePresentation() {
  const sceneFrame = useDisplayStore((s) => s.sceneFrame);
  const nodes = useLifeMapStore((s) => s.nodes);
  const selectedId = useLifeMapStore((s) => s.selectedNodeId);
  const replayId = useReplayStore((s) => (s.active ? s.highlightId : null));
  const density = useDisplayStore((s) => s.eraDensity);
  const [narrow, setNarrow] = useState(true);
  useEffect(() => {
    const query = matchMedia("(max-width: 767px)");
    const update = () => setNarrow(query.matches);
    update();
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);
  const overviewNodes = useMemo(
    () => selectSceneNodes(nodes, density, narrow, null, sceneFrame),
    [nodes, density, narrow, sceneFrame],
  );
  const visibleNodes = useMemo(
    () =>
      selectSceneNodes(
        nodes,
        density,
        narrow,
        selectedId ?? replayId,
        sceneFrame,
      ),
    [nodes, density, narrow, selectedId, replayId, sceneFrame],
  );
  return { overviewNodes, visibleNodes, narrow };
}
