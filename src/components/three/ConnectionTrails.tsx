"use client";
import { useDisplayStore } from "@/store/useDisplayStore";

import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { Line } from "@react-three/drei";
import * as THREE from "three";
import { useLifeMapStore } from "@/store/useLifeMapStore";
import { nodeScenePosition } from "@/lib/scenePositions";
import type { EraNode } from "@/types/node";
import { galaxyPosition, inferBirthYear } from "@/lib/galaxyLayout";

interface Trail {
  id: string;
  points: THREE.Vector3[];
  strength: number;
  curve: THREE.QuadraticBezierCurve3;
  isHighlighted: boolean;
}

/** Animated dot that flows along a bezier trail */
function TrailParticle({
  trail,
  offset,
  isHighlighted,
}: {
  trail: Trail;
  offset: number;
  isHighlighted: boolean;
}) {
  const meshRef = useRef<THREE.Mesh>(null);
  const t = useRef(offset);

  useFrame((_, delta) => {
    t.current = (t.current + delta * 0.18) % 1;
    if (meshRef.current) {
      const pos = trail.curve.getPoint(t.current);
      meshRef.current.position.copy(pos);
      // fade near ends (0→0.15 and 0.85→1)
      const fade =
        Math.min(t.current / 0.15, 1) * Math.min((1 - t.current) / 0.15, 1);
      const boostFactor = isHighlighted ? 2.5 : 1.0;
      (meshRef.current.material as THREE.MeshBasicMaterial).opacity =
        trail.strength * 0.75 * fade * boostFactor;
    }
  });

  return (
    <mesh ref={meshRef}>
      <sphereGeometry args={[0.045, 6, 6]} />
      <meshBasicMaterial
        color="#7aadff"
        transparent
        opacity={0}
        depthWrite={false}
        blending={THREE.AdditiveBlending}
      />
    </mesh>
  );
}

export function ConnectionTrails({
  visibleNodes,
}: {
  visibleNodes: EraNode[];
}) {
  const sceneFrame = useDisplayStore((s) => s.sceneFrame);
  const nodes = useLifeMapStore((s) => s.nodes);
  const connections = useLifeMapStore((s) => s.connections);
  const selectedNodeId = useLifeMapStore((s) => s.selectedNodeId);
  const viewMode = useLifeMapStore((s) => s.viewMode);
  const centerLat = useLifeMapStore((s) => s.centerLat);
  const centerLng = useLifeMapStore((s) => s.centerLng);

  const trails = useMemo<Trail[]>(() => {
    // The story overview has one ordered spine. Extra relationship chords
    // appear on inspection so they do not cut across its smooth silhouette.
    if (viewMode === "axis" && !selectedNodeId) return [];
    const nodeMap = new Map(nodes.map((n) => [n.id, n]));
    const birthYear = inferBirthYear(nodes);
    const posOf = (n: EraNode) =>
      nodeScenePosition(
        n,
        viewMode,
        birthYear,
        centerLat,
        centerLng,
        nodes,
        sceneFrame,
      );

    const visibleIds = new Set(visibleNodes.map((n) => n.id));
    return connections
      .filter((c) => visibleIds.has(c.fromNodeId) && visibleIds.has(c.toNodeId))
      .filter((c) =>
        selectedNodeId
          ? c.fromNodeId === selectedNodeId || c.toNodeId === selectedNodeId
          : c.strength >= 0.75,
      )
      .map((conn) => {
        const from = nodeMap.get(conn.fromNodeId);
        const to = nodeMap.get(conn.toNodeId);
        if (!from?.position || !to?.position) return null;

        const start = new THREE.Vector3(...posOf(from));
        const end = new THREE.Vector3(...posOf(to));
        const mid = new THREE.Vector3()
          .addVectors(start, end)
          .multiplyScalar(0.5);
        mid.y += 0.5;

        const curve = new THREE.QuadraticBezierCurve3(start, mid, end);
        return {
          id: conn.id,
          points: curve.getPoints(28),
          strength: conn.strength,
          curve,
          isHighlighted:
            selectedNodeId != null
              ? conn.fromNodeId === selectedNodeId ||
                conn.toNodeId === selectedNodeId
              : false,
        };
      })
      .filter(Boolean) as Trail[];
  }, [
    nodes,
    visibleNodes,
    connections,
    selectedNodeId,
    viewMode,
    centerLat,
    centerLng,
    sceneFrame,
  ]);

  return (
    <group>
      {trails.map((trail) => {
        const lineWidth = 0.4 + trail.strength * 1.2;
        const lineOpacity = Math.min(
          trail.strength * 0.45 * (trail.isHighlighted ? 3 : 1),
          1,
        );
        const particleCount =
          trail.strength >= 0.7 ? 5 : trail.strength >= 0.4 ? 3 : 2;
        const offsets = Array.from({ length: particleCount }, (_, i) => ({
          key: i,
          offset: i / particleCount,
        }));

        return (
          <group key={trail.id}>
            {/* Visible connection line, width and opacity driven by strength */}
            <Line
              points={trail.points}
              color="#7aadff"
              lineWidth={lineWidth * (trail.isHighlighted ? 2.0 : 1.0)}
              transparent
              opacity={lineOpacity}
              depthWrite={false}
              raycast={() => {}}
            />
            {/* Animated particles, count driven by strength */}
            {offsets.map(({ key, offset }) => (
              <TrailParticle
                key={key}
                trail={trail}
                offset={offset}
                isHighlighted={trail.isHighlighted}
              />
            ))}
          </group>
        );
      })}
    </group>
  );
}
