"use client";
import { useEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import type { EraNode } from "@/types/node";
import { useDisplayStore } from "@/store/useDisplayStore";
import { useLifeMapStore } from "@/store/useLifeMapStore";
import { nodeScenePosition } from "@/lib/scenePositions";
import { inferBirthYear } from "@/lib/galaxyLayout";

export const TOUR_DWELL_SECONDS = 5;
/** Visits real visible planets chronologically, with an independent highlight, not a selection dialog. */
export function PlanetTour({
  nodes,
  reduced,
}: {
  nodes: EraNode[];
  reduced: boolean;
}) {
  const sceneFrame = useDisplayStore((s) => s.sceneFrame);
  const { camera, controls, size } = useThree();
  const immersive = useDisplayStore((s) => s.immersive);
  const orbiting = useDisplayStore((s) => s.orbiting),
    setTourNode = useDisplayStore((s) => s.setTourNode);
  const { nodes: allNodes, viewMode, centerLat, centerLng } = useLifeMapStore();
  const targets = useMemo(() => {
    const birth = inferBirthYear(allNodes);
    return [...nodes]
      .filter((n) => n.position)
      .sort(
        (a, b) =>
          a.year - b.year ||
          (a.date ?? "").localeCompare(b.date ?? "") ||
          a.id.localeCompare(b.id),
      )
      .map((n) => ({
        id: n.id,
        position: new THREE.Vector3(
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
      }));
  }, [nodes, allNodes, viewMode, centerLat, centerLng, sceneFrame]);
  const elapsed = useRef(0),
    last = useRef(-1),
    center = useRef(new THREE.Vector3()),
    distance = useRef(50),
    elevation = useRef(0.3),
    yawNow = useRef(0),
    distanceNow = useRef(50);
  const targetLook = useMemo(() => new THREE.Vector3(), []),
    destination = useMemo(() => new THREE.Vector3(), []);
  const direction = useMemo(() => new THREE.Vector3(), []),
    right = useMemo(() => new THREE.Vector3(), []),
    up = useMemo(() => new THREE.Vector3(), []),
    relative = useMemo(() => new THREE.Vector3(), []);
  useEffect(() => {
    elapsed.current = 0;
    last.current = -1;
    const orbit = controls as unknown as { target?: THREE.Vector3 };
    center.current.copy(orbit?.target ?? new THREE.Vector3(0, 57, 0));
    distance.current = camera.position.distanceTo(center.current);
    distanceNow.current = distance.current;
    yawNow.current = Math.atan2(
      camera.position.x - center.current.x,
      camera.position.z - center.current.z,
    );
    elevation.current = Math.max(
      0.15,
      Math.min(
        0.75,
        (camera.position.y - center.current.y) / Math.max(1, distance.current),
      ),
    );
    if (!orbiting || reduced) setTourNode(null);
    return () => setTourNode(null);
  }, [orbiting, reduced, targets, controls, camera, setTourNode]);
  useFrame((_, delta) => {
    if (!orbiting || reduced || !targets.length) return;
    elapsed.current += Math.min(delta, 0.1);
    const index =
        Math.floor(elapsed.current / TOUR_DWELL_SECONDS) % targets.length,
      target = targets[index];
    if (index !== last.current) {
      last.current = index;
      setTourNode(target.id);
    }
    const yaw =
      Math.atan2(
        target.position.x - center.current.x,
        target.position.z - center.current.z,
      ) + 0.3;
    const alpha = 1 - Math.exp(-delta * 1.2);
    const diff = Math.atan2(
      Math.sin(yaw - yawNow.current),
      Math.cos(yaw - yawNow.current),
    );
    yawNow.current += diff * alpha;
    const horizontal = Math.sqrt(1 - elevation.current ** 2);
    direction.set(
      Math.sin(yawNow.current) * horizontal,
      elevation.current,
      Math.cos(yawNow.current) * horizontal,
    );
    const orbit = controls as unknown as {
      target?: THREE.Vector3;
      update?: () => void;
    };
    targetLook.copy(center.current).lerp(target.position, 0.16);
    orbit?.target?.lerp(targetLook, alpha);
    const look = orbit?.target ?? targetLook;
    right.crossVectors(camera.up, direction).normalize();
    up.crossVectors(direction, right).normalize();
    const tanV = Math.tan(
        ((camera as THREE.PerspectiveCamera).fov * Math.PI) / 360,
      ),
      tanH = ((tanV * size.width) / Math.max(1, size.height)) * 0.94;
    const safeTanV =
      tanV *
      Math.max(0.4, (size.height - (immersive ? 180 : 230)) / size.height);
    let fit = 25;
    for (const planet of targets) {
      relative.subVectors(planet.position, look);
      const depth = relative.dot(direction);
      fit = Math.max(
        fit,
        (Math.abs(relative.dot(right)) + 2) / tanH + depth,
        (Math.abs(relative.dot(up)) + 2) / safeTanV + depth,
      );
    }
    fit = fit * 1.15 + 2;
    distanceNow.current = Math.max(
      fit,
      THREE.MathUtils.lerp(distanceNow.current, fit, alpha),
    );
    destination.copy(look).addScaledVector(direction, distanceNow.current);
    camera.position.copy(destination);
    camera.lookAt(look);
    orbit?.update?.();
  });
  return null;
}
