"use client";

import { useDisplayStore } from "@/store/useDisplayStore";
import { useRef, useEffect } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { useLifeMapStore } from "@/store/useLifeMapStore";
import { useFlyoverStore } from "@/store/useFlyoverStore";
import { nodeScenePosition } from "@/lib/scenePositions";
import { useScenePresentation } from "@/hooks/useScenePresentation";
import { isPersonalMemory } from "@/lib/memories";
import { galaxyPosition, inferBirthYear } from "@/lib/galaxyLayout";

const FLYOVER_DURATION = 28; // seconds

/** Maps linear flyover progress (0→1) to curve position using importance-weighted breakpoints */
function mapProgress(t: number, breakpoints: number[]): number {
  const nodeCount = breakpoints.length - 1;
  if (nodeCount <= 0) return t;
  for (let i = 0; i < nodeCount; i++) {
    const segStart = breakpoints[i];
    const segEnd = breakpoints[i + 1];
    if (t <= segEnd || i === nodeCount - 1) {
      const segT =
        segEnd - segStart > 0 ? (t - segStart) / (segEnd - segStart) : 0;
      const curveStart = i / nodeCount;
      const curveEnd = (i + 1) / nodeCount;
      return curveStart + segT * (curveEnd - curveStart);
    }
  }
  return 1;
}

export function FlyoverCamera() {
  const { camera } = useThree();
  const { visibleNodes: nodes } = useScenePresentation();
  const { isFlyingOver, setFlyingOver, setFlyoverProgress, setFlyoverNode } =
    useFlyoverStore();

  const elapsed = useRef(0);
  const snapshotRef = useRef<Array<{ title: string; year: number }>>([]);
  const curveRef = useRef<THREE.CatmullRomCurve3 | null>(null);
  const lookAtCurveRef = useRef<THREE.CatmullRomCurve3 | null>(null);
  const savedCamPos = useRef<THREE.Vector3 | null>(null);
  const weightsRef = useRef<number[]>([]);

  // Keep a stable ref to current nodes so the flyover effect doesn't restart
  // when nodes are added mid-flight (e.g. user adds a memory during flyover).
  const nodesRef = useRef(nodes);
  useEffect(() => {
    nodesRef.current = nodes;
  }, [nodes]);

  useEffect(() => {
    if (!isFlyingOver) return;

    // Snapshot nodes at flyover start — ignore subsequent additions
    const snapshot = nodesRef.current
      .filter((n) => n.position && isPersonalMemory(n))
      .sort((a, b) => a.year - b.year);

    // Need at least 2 positioned nodes to build a valid curve
    if (snapshot.length < 2) {
      setFlyingOver(false);
      return;
    }

    // Follow whichever layout is active so the flyover traces the visible map
    const { viewMode, centerLat, centerLng } = useLifeMapStore.getState();
    const birthYear = inferBirthYear(snapshot);
    const positions = snapshot.map((n) =>
      nodeScenePosition(
        n,
        viewMode,
        birthYear,
        centerLat,
        centerLng,
        useLifeMapStore.getState().nodes,
        useDisplayStore.getState().sceneFrame,
      ),
    );

    const camPoints = positions.map(
      (p) => new THREE.Vector3(p[0] + 1.5, p[1] + 2.5, p[2] + 6),
    );
    const lookPoints = positions.map(
      (p) => new THREE.Vector3(p[0], p[1], p[2]),
    );

    // Cinematic intro and outro
    const first = camPoints[0];
    const last = camPoints[camPoints.length - 1];
    camPoints.unshift(
      new THREE.Vector3(first.x - 5, first.y + 10, first.z + 25),
    );
    camPoints.push(new THREE.Vector3(last.x, last.y + 12, last.z - 15));
    lookPoints.unshift(lookPoints[0].clone());
    lookPoints.push(lookPoints[lookPoints.length - 1].clone());

    snapshotRef.current = snapshot.map((n) => ({
      title: n.title,
      year: n.year,
    }));
    curveRef.current = new THREE.CatmullRomCurve3(
      camPoints,
      false,
      "catmullrom",
      0.5,
    );
    lookAtCurveRef.current = new THREE.CatmullRomCurve3(
      lookPoints,
      false,
      "catmullrom",
      0.5,
    );
    elapsed.current = 0;

    // Build importance-weighted time breakpoints (importance 1-10 → weight 1.0→3.0)
    const importanceWeights = snapshot.map(
      (n) => 1 + ((n.importance - 1) / 9) * 2,
    );
    const totalWeight = importanceWeights.reduce((a, b) => a + b, 0);
    const breakpoints: number[] = [0];
    let acc = 0;
    for (const w of importanceWeights) {
      acc += w / totalWeight;
      breakpoints.push(acc);
    }
    weightsRef.current = breakpoints;
    weightsRef.current[weightsRef.current.length - 1] = 1; // ensure exact 1.0

    // Save camera position to restore after flyover
    savedCamPos.current = camera.position.clone();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isFlyingOver, camera, setFlyingOver]);
  // `nodes` intentionally omitted — use nodesRef snapshot to prevent mid-flight restarts

  useFrame((_, delta) => {
    if (!isFlyingOver || !curveRef.current || !lookAtCurveRef.current) return;

    elapsed.current += delta;
    const t = Math.min(elapsed.current / FLYOVER_DURATION, 1);

    // Smooth ease-in/out (standard quadratic)
    const eased = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
    setFlyoverProgress(t);

    const weighted = mapProgress(eased, weightsRef.current);

    // Emit which node the camera is near — use `weighted` to stay in sync with camera position
    const snap = snapshotRef.current;
    if (snap.length > 0) {
      const inner = Math.max(0, Math.min(1, (weighted - 0.1) / 0.8));
      const idx = Math.min(Math.floor(inner * snap.length), snap.length - 1);
      setFlyoverNode(snap[idx].title, snap[idx].year);
    }
    const camPos = curveRef.current.getPoint(weighted);
    const lookAt = lookAtCurveRef.current.getPoint(
      Math.min(weighted + 0.03, 1),
    );

    camera.position.lerp(camPos, 0.04);
    camera.lookAt(lookAt);

    if (t >= 1) {
      // Restore camera to where it was before flyover
      if (savedCamPos.current) {
        camera.position.copy(savedCamPos.current);
      }
      curveRef.current = null;
      lookAtCurveRef.current = null;
      setFlyoverNode("", null);
      setFlyingOver(false);
    }
  });

  return null;
}
