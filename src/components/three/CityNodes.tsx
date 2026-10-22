"use client";

import { useMemo } from "react";
import { useLifeMapStore } from "@/store/useLifeMapStore";
import { inferBirthYear } from "@/lib/galaxyLayout";
import type { EraNode } from "@/types/node";
import { CityNode } from "./CityNode";

interface CityNodesProps {
  locale: string;
  nodes: EraNode[];
  reduced: boolean;
  lightweight?: boolean;
}

export function CityNodes({
  locale,
  lightweight = false,
  nodes,
  reduced,
}: CityNodesProps) {
  const allNodes = useLifeMapStore((s) => s.nodes);
  const birthYear = useMemo(() => inferBirthYear(allNodes), [allNodes]);

  return (
    <group>
      {nodes.map((node) => (
        <CityNode
          key={node.id}
          node={node}
          locale={locale}
          birthYear={birthYear}
          peers={allNodes}
          lightweight={lightweight}
          reduced={reduced}
        />
      ))}
    </group>
  );
}
