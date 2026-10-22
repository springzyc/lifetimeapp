"use client";
import { useEffect, useMemo, useState } from "react";
import { useLifeMapStore } from "@/store/useLifeMapStore";
import { useDisplayStore } from "@/store/useDisplayStore";
import { selectSceneNodes } from "@/lib/scenePresentation";

export function useScenePresentation() {
  const nodes = useLifeMapStore((s) => s.nodes);
  const selectedId = useLifeMapStore((s) => s.selectedNodeId);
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
    () => selectSceneNodes(nodes, density, narrow),
    [nodes, density, narrow],
  );
  const visibleNodes = useMemo(
    () => selectSceneNodes(nodes, density, narrow, selectedId),
    [nodes, density, narrow, selectedId],
  );
  return { overviewNodes, visibleNodes, narrow };
}
