'use client';

import { useMemo } from 'react';
import { Line, Points, PointMaterial } from '@react-three/drei';
import * as THREE from 'three';
import { useLifeMapStore } from '@/store/useLifeMapStore';
import {
  inferBirthYear,
  galaxyLifespan,
  spiralPoints,
  FUTURE_ARM_YEARS,
} from '@/lib/galaxyLayout';

const DUST_COUNT = 1600;
/** Era color ramp along the arm: warm gold (childhood) → cool blue (now) */
const COLOR_EARLY = new THREE.Color('#FFD9A0');
const COLOR_LATE = new THREE.Color('#7AADFF');
const FUTURE_COLOR = '#B48CFF';

/**
 * The spiral arm of the life galaxy:
 * - a faint guide line tracing the lived spiral (warm→cool gradient dust around it)
 * - a dimmer dashed "future arm" extending beyond the current year
 */
export function GalaxySpiralArm() {
  const nodes = useLifeMapStore((s) => s.nodes);

  const { pastLine, futureLine, dustPositions, dustColors } = useMemo(() => {
    const birthYear = inferBirthYear(nodes);
    const lifespan = galaxyLifespan(birthYear);

    const pastLine = spiralPoints(birthYear, 0, lifespan, 240).map(
      (p) => new THREE.Vector3(...p)
    );
    const futureLine = spiralPoints(birthYear, lifespan, lifespan + FUTURE_ARM_YEARS, 80).map(
      (p) => new THREE.Vector3(...p)
    );

    // Dust: gaussian-ish scatter around the lived arm, colored by era
    const samples = spiralPoints(birthYear, 0, lifespan, DUST_COUNT);
    const positions = new Float32Array(DUST_COUNT * 3);
    const colors = new Float32Array(DUST_COUNT * 3);
    const c = new THREE.Color();
    const gauss = () => (Math.random() + Math.random() + Math.random() - 1.5);
    for (let i = 0; i < DUST_COUNT; i++) {
      // Random progress along the arm (denser toward the outside, like real arms)
      const f = Math.pow(Math.random(), 0.7);
      const idx = Math.min(Math.floor(f * DUST_COUNT), DUST_COUNT - 1);
      const [bx, by, bz] = samples[idx];
      positions[i * 3] = bx + gauss() * 1.5;
      positions[i * 3 + 1] = by + gauss() * 0.7;
      positions[i * 3 + 2] = bz + gauss() * 1.5;
      c.copy(COLOR_EARLY).lerp(COLOR_LATE, f);
      colors[i * 3] = c.r;
      colors[i * 3 + 1] = c.g;
      colors[i * 3 + 2] = c.b;
    }

    return { pastLine, futureLine, dustPositions: positions, dustColors: colors };
  }, [nodes]);

  return (
    <group>
      {/* Lived arm — soft guide line */}
      <Line
        points={pastLine}
        color="#9DB4FF"
        lineWidth={1.0}
        transparent
        opacity={0.16}
        depthWrite={false}
        raycast={() => {}}
      />

      {/* Future arm — dim, dashed, violet: "your future is not yet lit" */}
      <Line
        points={futureLine}
        color={FUTURE_COLOR}
        lineWidth={1.2}
        transparent
        opacity={0.10}
        dashed
        dashSize={0.8}
        gapSize={0.6}
        depthWrite={false}
        raycast={() => {}}
      />

      {/* Era-gradient stardust along the arm */}
      <Points positions={dustPositions} colors={dustColors} stride={3} frustumCulled={false}>
        <PointMaterial
          transparent
          vertexColors
          size={0.07}
          sizeAttenuation
          depthWrite={false}
          opacity={0.5}
        />
      </Points>
    </group>
  );
}
