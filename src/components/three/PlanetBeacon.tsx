"use client";
import { Billboard } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { useRef } from "react";
import * as THREE from "three";
export function PlanetBeacon({
  radius,
  reduced,
}: {
  radius: number;
  reduced: boolean;
}) {
  const mesh = useRef<THREE.Mesh>(null);
  useFrame(({ clock }) => {
    if (mesh.current)
      mesh.current.scale.setScalar(
        reduced ? 1 : 1 + Math.sin(clock.elapsedTime * 2) * 0.045,
      );
  });
  return (
    <Billboard>
      <mesh name="active-planet-beacon" ref={mesh} raycast={() => {}}>
        <ringGeometry args={[radius * 1.35, radius * 1.39, 64]} />
        <meshBasicMaterial
          color="#ffe1a0"
          transparent
          opacity={0.85}
          depthWrite={false}
          toneMapped={false}
        />
      </mesh>
    </Billboard>
  );
}
