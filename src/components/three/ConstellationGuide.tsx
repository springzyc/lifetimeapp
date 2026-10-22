"use client";
import { useMemo } from "react";
import { Line } from "@react-three/drei";
import * as THREE from "three";

/** One open celestial plane gives a depth reference without enclosing the memories. */
export function ConstellationGuide() {
  const points = useMemo(() => {
    const rotation = new THREE.Euler(-0.35, 0.3, -0.55);
    return Array.from({ length: 100 }, (_, i) => {
      const t = (i / 99) * Math.PI * 1.55 + 0.3;
      return new THREE.Vector3(Math.cos(t) * 17, 0, Math.sin(t) * 15)
        .applyEuler(rotation)
        .add(new THREE.Vector3(0, 57, 0));
    });
  }, []);
  return (
    <Line
      points={points}
      color="#819eaf"
      lineWidth={0.6}
      transparent
      opacity={0.17}
      depthWrite={false}
      raycast={() => {}}
    />
  );
}
