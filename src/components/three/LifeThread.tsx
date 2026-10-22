"use client";

import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { Line } from "@react-three/drei";
import * as THREE from "three";
import { useScenePresentation } from "@/hooks/useScenePresentation";
import { useLifeMapStore } from "@/store/useLifeMapStore";
import { nodeScenePosition } from "@/lib/scenePositions";
import { isPersonalMemory } from "@/lib/memories";
import { inferBirthYear } from "@/lib/galaxyLayout";

const GOLD = "#C9A84C";
const GOLD_BRIGHT = "#FFE8A0";

/** Single luminous particle flowing along the thread */
function ThreadParticle({
  curve,
  offset,
  speed,
}: {
  curve: THREE.CatmullRomCurve3;
  offset: number;
  speed: number;
}) {
  const meshRef = useRef<THREE.Mesh>(null);
  const t = useRef(offset);

  useFrame((_, delta) => {
    t.current = (t.current + delta * speed) % 1;
    if (!meshRef.current) return;
    meshRef.current.position.copy(curve.getPoint(t.current));
    // Fade in at start, out at end
    const fade =
      Math.min(t.current / 0.06, 1) * Math.min((1 - t.current) / 0.06, 1);
    (meshRef.current.material as THREE.MeshBasicMaterial).opacity = 0.9 * fade;
  });

  return (
    <mesh ref={meshRef}>
      <sphereGeometry args={[0.07, 6, 6]} />
      <meshBasicMaterial
        color={GOLD_BRIGHT}
        toneMapped={false}
        depthWrite={false}
        transparent
        opacity={0}
        blending={THREE.AdditiveBlending}
      />
    </mesh>
  );
}

export function LifeThread() {
  const { visibleNodes: nodes } = useScenePresentation();
  const viewMode = useLifeMapStore((s) => s.viewMode);
  const centerLat = useLifeMapStore((s) => s.centerLat);
  const centerLng = useLifeMapStore((s) => s.centerLng);

  const { curve, points } = useMemo(() => {
    const valid = nodes.filter((n) => !!n.position && isPersonalMemory(n));
    if (valid.length < 2) return { curve: null, points: [] };

    // Sort chronologically; tie-break by importance desc so primary events lead
    const allSorted = [...valid].sort((a, b) =>
      a.year !== b.year ? a.year - b.year : b.importance - a.importance,
    );

    // Reduce density: keep only high-importance nodes when there are many
    // Always keep first and last; sample the rest by importance
    let sorted = allSorted;
    if (allSorted.length > 20) {
      const high = allSorted.filter((n) => n.importance >= 6);
      sorted =
        high.length >= 6
          ? high
          : allSorted.filter(
              (_, i) => i % 2 === 0 || i === allSorted.length - 1,
            );
    }

    // Match CityNode positioning per view mode so the line actually touches the spheres
    const birthYear = inferBirthYear(allSorted);
    const vecs = sorted.map((n) => {
      return new THREE.Vector3(
        ...nodeScenePosition(
          n,
          viewMode,
          birthYear,
          centerLat,
          centerLng,
          nodes,
        ),
      );
    });

    // CatmullRom spline — tension 0.5 gives a smooth but faithful curve
    const curve = new THREE.CatmullRomCurve3(vecs, false, "catmullrom", 0.5);
    const segments = Math.max(120, vecs.length * 16);
    const points = curve.getPoints(segments);
    return { curve, points };
  }, [nodes, viewMode, centerLat, centerLng]);

  if (!curve || points.length === 0) return null;

  return (
    <group>
      {/* Soft outer glow — raycast disabled so clicks pass through to nodes */}
      <Line
        points={points}
        color={GOLD}
        lineWidth={5}
        toneMapped={false}
        depthWrite={false}
        transparent
        opacity={0.16}
        raycast={() => {}}
      />
      {/* Main golden thread */}
      <Line
        points={points}
        color={GOLD}
        lineWidth={1.7}
        toneMapped={false}
        depthWrite={false}
        transparent
        opacity={0.9}
        raycast={() => {}}
      />
      {/* Bright inner highlight */}
      <Line
        points={points}
        color={GOLD_BRIGHT}
        lineWidth={0.7}
        toneMapped={false}
        depthWrite={false}
        transparent
        opacity={0.95}
        raycast={() => {}}
      />

      {/* Flowing light particles — reduced to 3 for performance */}
      {[0, 0.33, 0.67].map((offset) => (
        <ThreadParticle
          key={offset}
          curve={curve}
          offset={offset}
          speed={0.1}
        />
      ))}
    </group>
  );
}
