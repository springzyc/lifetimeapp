import { useMemo } from "react";
import { useLifeMapStore } from "@/store/useLifeMapStore";
import { isPersonalMemory } from "@/lib/memories";
export function usePersonalMemories() {
  const nodes = useLifeMapStore((s) => s.nodes);
  return useMemo(() => nodes.filter(isPersonalMemory), [nodes]);
}
