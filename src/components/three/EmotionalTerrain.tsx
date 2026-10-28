"use client";
import { useDisplayStore } from "@/store/useDisplayStore";

import { useRef, useMemo } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { useLifeMapStore } from "@/store/useLifeMapStore";
import { nodeScenePosition } from "@/lib/scenePositions";
import { inferBirthYear } from "@/lib/galaxyLayout";
import { isPersonalMemory } from "@/lib/memories";
import type { EraNode, EmotionalTone } from "@/types/node";

const TONE_COLORS: Record<EmotionalTone, string> = {
  warm: "#FF8C42",
  exciting: "#C77DFF",
  cool: "#48CAE4",
  neutral: "#94A3B8",
};

/** Ripple speed by emotional tone (radians per second) */
const TONE_SPEED: Record<EmotionalTone, number> = {
  warm: 0.6,
  exciting: 1.4,
  cool: 0.9,
  neutral: 0.4,
};

const RING_COUNT = 3; // ripple rings per node

/** A single expanding ripple ring */
function RippleRing({
  color,
  maxRadius,
  speed,
  phase,
}: {
  color: string;
  maxRadius: number;
  speed: number;
  phase: number;
}) {
  const meshRef = useRef<THREE.Mesh>(null);

  useFrame((state) => {
    if (!meshRef.current) return;
    const t =
      ((state.clock.elapsedTime * speed + phase) % (Math.PI * 2)) /
      (Math.PI * 2); // 0→1 cycle
    const scale = 0.3 + t * maxRadius;
    meshRef.current.scale.setScalar(scale);
    // Fade out as it expands
    (meshRef.current.material as THREE.MeshBasicMaterial).opacity =
      (1 - t) * 0.12;
  });

  return (
    <mesh ref={meshRef} rotation={[-Math.PI / 2, 0, 0]}>
      <ringGeometry args={[0.9, 1.0, 48]} />
      <meshBasicMaterial
        color={color}
        transparent
        opacity={0.12}
        side={THREE.DoubleSide}
        depthWrite={false}
        blending={THREE.AdditiveBlending}
      />
    </mesh>
  );
}

export function EmotionalTerrain({ nodes }: { nodes: EraNode[] }) {
  const sceneFrame = useDisplayStore((s) => s.sceneFrame);
  const { nodes: allNodes, viewMode, centerLat, centerLng } = useLifeMapStore();
  const birthYear = inferBirthYear(allNodes);

  const positioned = useMemo(
    () =>
      nodes
        .filter((n) => n.position && isPersonalMemory(n))
        .map((n) => ({
          ...n,
          position: nodeScenePosition(
            n,
            viewMode,
            birthYear,
            centerLat,
            centerLng,
            allNodes,
            sceneFrame,
          ),
        })),
    [nodes, allNodes, viewMode, birthYear, centerLat, centerLng, sceneFrame],
  );

  if (!positioned.length) return null;

  return (
    <group>
      {positioned.map((node) => {
        const color = TONE_COLORS[node.emotionalTone];
        const speed = TONE_SPEED[node.emotionalTone];
        const maxRadius = 1.5 + node.importance * 0.3;

        return (
          <group key={node.id} position={node.position}>
            {/* Static inner glow core — always visible */}
            <mesh>
              <sphereGeometry args={[0.6 + node.importance * 0.08, 10, 10]} />
              <meshBasicMaterial
                color={color}
                transparent
                opacity={0.08}
                side={THREE.DoubleSide}
                depthWrite={false}
                blending={THREE.AdditiveBlending}
              />
            </mesh>

            {/* Animated ripple rings — staggered phases */}
            {Array.from({ length: RING_COUNT }, (_, i) => (
              <RippleRing
                key={i}
                color={color}
                maxRadius={maxRadius}
                speed={speed}
                phase={(i / RING_COUNT) * Math.PI * 2}
              />
            ))}
          </group>
        );
      })}
    </group>
  );
}
