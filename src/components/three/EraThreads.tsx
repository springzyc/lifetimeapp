"use client";
import { useDisplayStore } from "@/store/useDisplayStore";
import type { EraNode } from "@/types/node";
import { useMemo } from "react";
import { Line } from "@react-three/drei";
import * as THREE from "three";
import { useLifeMapStore } from "@/store/useLifeMapStore";
import { nodeScenePosition } from "@/lib/scenePositions";
import { inferBirthYear } from "@/lib/galaxyLayout";
import { memorySource } from "@/lib/memories";
/** Public events follow one outer chronological lane, without implying personal causation. */
export function EraThreads({ nodes }: { nodes: EraNode[] }) {
  const sceneFrame = useDisplayStore((s) => s.sceneFrame);
  const {
    nodes: allNodes,
    viewMode,
    centerLat,
    centerLng,
    selectedNodeId,
  } = useLifeMapStore();
  const points = useMemo(() => {
    const birth = inferBirthYear(allNodes);
    const era = nodes
      .filter((n) => memorySource(n) === "era" && n.position)
      .sort((a, b) => a.year - b.year || a.id.localeCompare(b.id));
    if (era.length < 2) return [];
    const positions = era.map(
      (n) =>
        new THREE.Vector3(
          ...nodeScenePosition(
            n,
            viewMode,
            birth,
            centerLat,
            centerLng,
            allNodes,
            sceneFrame,
          ),
        ),
    );
    return new THREE.CatmullRomCurve3(
      positions,
      false,
      "centripetal",
    ).getPoints(Math.min(240, era.length * 16));
  }, [nodes, allNodes, viewMode, centerLat, centerLng, sceneFrame]);
  if (points.length < 2) return null;
  return (
    <Line
      points={points}
      color="#98bacd"
      toneMapped={false}
      transparent
      opacity={selectedNodeId ? 0.26 : 0.58}
      lineWidth={1.1}
      depthWrite={false}
      raycast={() => {}}
    />
  );
}
