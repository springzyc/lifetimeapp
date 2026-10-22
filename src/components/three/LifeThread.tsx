"use client";
import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { Line } from "@react-three/drei";
import type { Line2 } from "three-stdlib";
import * as THREE from "three";
import { useLifeMapStore } from "@/store/useLifeMapStore";
import { useReplayStore } from "@/store/useReplayStore";
import { nodeScenePosition } from "@/lib/scenePositions";
import { isPersonalMemory } from "@/lib/memories";
import { replayMemories } from "@/lib/lifeReplay";
import { inferBirthYear } from "@/lib/galaxyLayout";
import { useScenePresentation } from "@/hooks/useScenePresentation";

/** Geometry is built once; one cursor reveals existing segments without re-laying out planets. */
export function LifeThread({ reduced = false }: { reduced?: boolean }) {
  const { nodes, viewMode, centerLat, centerLng } = useLifeMapStore();
  const { overviewNodes } = useScenePresentation();
  const active = useReplayStore((s) => s.active);
  const group = useRef<THREE.Group>(null);
  const outer = useRef<Line2>(null),
    main = useRef<Line2>(null),
    inner = useRef<Line2>(null);
  const particle = useRef<THREE.Mesh>(null);
  const { curve, points, years } = useMemo(() => {
    const sorted = (
      active
        ? replayMemories(overviewNodes)
        : overviewNodes
            .filter(isPersonalMemory)
            .sort(
              (a, b) =>
                a.year - b.year ||
                (a.date ?? "").localeCompare(b.date ?? "") ||
                a.id.localeCompare(b.id),
            )
    ).filter((n) => n.position);
    if (sorted.length < 2) return { curve: null, points: [], years: [] };
    const birth = inferBirthYear(nodes);
    const curve = new THREE.CatmullRomCurve3(
      sorted.map(
        (n) =>
          new THREE.Vector3(
            ...nodeScenePosition(
              n,
              viewMode,
              birth,
              centerLat,
              centerLng,
              nodes,
            ),
          ),
      ),
      false,
      "centripetal",
    );
    const segments = Math.max(120, (sorted.length - 1) * 20);
    const years = Array.from({ length: segments + 1 }, (_, i) => {
      const index = (i / segments) * (sorted.length - 1),
        a = Math.floor(index),
        b = Math.min(a + 1, sorted.length - 1);
      return THREE.MathUtils.lerp(sorted[a].year, sorted[b].year, index - a);
    });
    return { curve, points: curve.getPoints(segments), years };
  }, [nodes, overviewNodes, viewMode, centerLat, centerLng, active]);
  useFrame((state) => {
    if (!curve) return;
    const replay = useReplayStore.getState();
    let count = points.length - 1;
    if (replay.active) {
      let lo = 0,
        hi = years.length;
      while (lo < hi) {
        const mid = (lo + hi) >>> 1;
        if (years[mid] <= replay.timeCursorYear) lo = mid + 1;
        else hi = mid;
      }
      count = Math.max(0, lo - 1);
    }
    for (const line of [outer.current, main.current, inner.current])
      if (line) line.geometry.instanceCount = count;
    if (group.current) group.current.userData.visibleSegments = count;
    if (particle.current) {
      particle.current.visible = !reduced && !replay.active;
      if (particle.current.visible)
        particle.current.position.copy(
          curve.getPoint((state.clock.elapsedTime * 0.08) % 1),
        );
    }
  });
  if (!curve) return null;
  return (
    <group ref={group} name="life-thread">
      <Line
        ref={outer}
        points={points}
        color="#C9A84C"
        lineWidth={5}
        toneMapped={false}
        depthWrite={false}
        transparent
        opacity={0.15}
        raycast={() => {}}
      />
      <Line
        ref={main}
        points={points}
        color="#D7BA73"
        lineWidth={1.8}
        toneMapped={false}
        depthWrite={false}
        transparent
        opacity={0.9}
        raycast={() => {}}
      />
      <Line
        ref={inner}
        points={points}
        color="#FFE8AF"
        lineWidth={0.7}
        toneMapped={false}
        depthWrite={false}
        transparent
        opacity={0.95}
        raycast={() => {}}
      />
      <mesh ref={particle} raycast={() => {}}>
        <sphereGeometry args={[0.065, 6, 6]} />
        <meshBasicMaterial
          color="#FFE8AF"
          toneMapped={false}
          depthWrite={false}
        />
      </mesh>
    </group>
  );
}
