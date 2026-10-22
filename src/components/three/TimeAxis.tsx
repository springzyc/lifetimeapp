"use client";

import { useMemo } from "react";
import { Html } from "@react-three/drei";
import { useOnboardingStore } from "@/store/useOnboardingStore";
import { yearToY } from "@/lib/geo/coordinates";

export function TimeAxis() {
  const profile = useOnboardingStore((s) => s.profile);
  const birthYear = profile?.birthYear || 1990;
  const currentYear = new Date().getFullYear();

  const markers = useMemo(() => {
    const result = [];
    for (let year = birthYear; year <= currentYear; year += 5) {
      result.push({ year, y: yearToY(year, birthYear) });
    }
    return result;
  }, [birthYear]);

  return (
    <group>
      {markers.map(({ year, y }) => (
        <group key={year} position={[0, y, 0]}>
          {/* Horizontal tick — spans behind the node cluster */}
          <mesh position={[-1.8, 0, -0.5]}>
            <sphereGeometry args={[0.05, 6, 6]} />
            <meshBasicMaterial color="#334455" transparent opacity={0.4} />
          </mesh>
          {/* Year label — left of node cluster */}
          <Html
            position={[-8.5, 0, -0.5]}
            center
            zIndexRange={[2, 0]}
            style={{ pointerEvents: "none" }}
          >
            <span className="scene-year">{year}</span>
          </Html>
        </group>
      ))}
    </group>
  );
}
