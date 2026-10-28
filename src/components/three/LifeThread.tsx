"use client";
import { useDisplayStore } from "@/store/useDisplayStore";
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
import { lifeThreadCurve } from "@/lib/lifeThreadCurve";
import { storyRoute } from "@/lib/storyScene";
import { RouteFlow } from "./RouteFlow";
import { contextOrbit } from "@/lib/spatialContext";

/** Geometry is built once; one cursor reveals existing segments without re-laying out planets. */
export function LifeThread({ reduced = false }: { reduced?: boolean }) {
  const sceneFrame = useDisplayStore((s) => s.sceneFrame);
  const { nodes, viewMode, centerLat, centerLng } = useLifeMapStore();
  const { overviewNodes } = useScenePresentation();
  const active = useReplayStore((s) => s.active);
  const group = useRef<THREE.Group>(null);
  const outer = useRef<Line2>(null),
    main = useRef<Line2>(null),
    inner = useRef<Line2>(null);
  const { curve, points, years, futurePoints, travelEnd, branches } =
    useMemo(() => {
      if (viewMode === "axis" && sceneFrame.routeIds) {
        const route = storyRoute(nodes, sceneFrame);
        const past = route.entries.filter((e) => !e.node.capsule);
        if (route.entries.length < 2)
          return {
            curve: null,
            points: [],
            years: [],
            futurePoints: [],
            travelEnd: 0,
            branches: [],
          };
        const end = active ? 1 : route.futureStart;
        const count = Math.max(240, route.entries.length * 32);
        const points =
          past.length < 2
            ? []
            : Array.from({ length: count + 1 }, (_, i) =>
                route.curve.getPoint((end * i) / count),
              );
        const years = points.map((_, i) => {
          const progress = (end * i) / count;
          const after = past.findIndex((e) => e.progress >= progress);
          const a = past[Math.max(0, (after < 0 ? past.length : after) - 1)];
          const b = past[after < 0 ? past.length - 1 : after];
          return THREE.MathUtils.lerp(
            a.node.year,
            b.node.year,
            a.progress === b.progress
              ? 0
              : (progress - a.progress) / (b.progress - a.progress),
          );
        });
        const futurePoints =
          !active && route.entries.some((e) => e.node.capsule)
            ? Array.from({ length: 121 }, (_, i) =>
                route.curve.getPoint(end + ((1 - end) * i) / 120),
              )
            : [];
        return {
          curve: route.curve,
          points,
          years,
          futurePoints,
          travelEnd: end,
          branches: active
            ? []
            : route.entries
                .filter((e) => e.node.source === "era")
                .map((e) => {
                  return {
                    id: e.node.id,
                    points: contextOrbit(e, route.curve).getPoints(32),
                  };
                }),
        };
      }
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
      if (sorted.length < 2)
        return {
          curve: null,
          points: [],
          years: [],
          futurePoints: [],
          travelEnd: 0,
          branches: [],
        };
      const birth = inferBirthYear(nodes);
      const curve = lifeThreadCurve(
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
                sceneFrame,
              ),
            ),
        ),
        viewMode,
      )!;
      const segments = Math.max(120, (sorted.length - 1) * 20);
      const years = Array.from({ length: segments + 1 }, (_, i) => {
        const index = (i / segments) * (sorted.length - 1),
          a = Math.floor(index),
          b = Math.min(a + 1, sorted.length - 1);
        return THREE.MathUtils.lerp(sorted[a].year, sorted[b].year, index - a);
      });
      return {
        curve,
        points: curve.getPoints(segments),
        years,
        futurePoints: [],
        travelEnd: 1,
        branches: [],
      };
    }, [
      nodes,
      overviewNodes,
      viewMode,
      centerLat,
      centerLng,
      active,
      sceneFrame,
    ]);
  useFrame((state) => {
    if (!curve) return;
    const replay = useReplayStore.getState();
    let count = Math.max(0, points.length - 1);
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
  });
  if (!curve) return null;
  return (
    <group ref={group} name="life-thread" userData={{ curve }}>
      {branches.map((branch) => (
        <Line
          key={branch.id}
          name={`context-orbit:${branch.id}`}
          points={branch.points}
          color="#85ABC4"
          lineWidth={0.65}
          transparent
          opacity={0.25}
          toneMapped={false}
          depthWrite={false}
          raycast={() => {}}
        />
      ))}
      {points.length > 1 && (
        <group name="past-time-route">
          <Line
            ref={outer}
            points={points}
            color="#C9A84C"
            lineWidth={2}
            toneMapped={false}
            depthWrite={false}
            transparent
            opacity={0.045}
            raycast={() => {}}
          />
          <Line
            ref={main}
            points={points}
            color="#D7BA73"
            lineWidth={0.8}
            toneMapped={false}
            depthWrite={false}
            transparent
            opacity={0.65}
            raycast={() => {}}
          />
          <Line
            ref={inner}
            points={points}
            color="#FFE8AF"
            lineWidth={0.3}
            toneMapped={false}
            depthWrite={false}
            transparent
            opacity={0.55}
            raycast={() => {}}
          />
        </group>
      )}
      {futurePoints.length > 1 && (
        <Line
          name="future-time-route"
          points={futurePoints}
          color="#C3AD7B"
          lineWidth={0.7}
          toneMapped={false}
          depthWrite={false}
          transparent
          opacity={0.5}
          dashed
          dashSize={0.6}
          gapSize={0.4}
          raycast={() => {}}
        />
      )}
      {points.length > 1 && !reduced && !active && (
        <RouteFlow curve={curve} end={travelEnd} />
      )}
    </group>
  );
}
