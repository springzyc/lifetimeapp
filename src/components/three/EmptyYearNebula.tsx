'use client';

import { useEffect, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { useLifeMapStore } from '@/store/useLifeMapStore';
import { useOnboardingStore } from '@/store/useOnboardingStore';
import { yearToY } from '@/lib/geo/coordinates';

const PARTICLES_EMPTY  = 35;   // per empty year — dimmer cloud
const PARTICLES_FILLED = 6;    // per year with nodes — sparse bright accent
const SPREAD_XZ        = 4.5;  // horizontal particle spread radius

function buildGeometry(
  birthYear: number,
  nodes: { year: number }[]
): { geo: THREE.BufferGeometry; mat: THREE.PointsMaterial } {
  const currentYear  = new Date().getFullYear();
  const coveredYears = new Set(nodes.map((n) => n.year));

  const years: Array<{ year: number; isEmpty: boolean }> = [];
  for (let y = birthYear; y <= currentYear; y++) {
    years.push({ year: y, isEmpty: !coveredYears.has(y) });
  }

  const total = years.reduce(
    (s, { isEmpty }) => s + (isEmpty ? PARTICLES_EMPTY : PARTICLES_FILLED),
    0
  );

  const positions = new Float32Array(total * 3);
  const colors    = new Float32Array(total * 3);
  let idx = 0;

  const emptyColor  = new THREE.Color('#1e1e3a');
  const filledColor = new THREE.Color('#3a2a5a');

  for (const { year, isEmpty } of years) {
    const yCenter = yearToY(year, birthYear);
    const count   = isEmpty ? PARTICLES_EMPTY : PARTICLES_FILLED;
    const base    = isEmpty ? emptyColor : filledColor;
    const bMin    = isEmpty ? 0.5 : 0.8;
    const bMax    = isEmpty ? 0.9 : 1.3;

    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const r     = Math.sqrt(Math.random()) * SPREAD_XZ;
      positions[idx * 3]     = Math.cos(angle) * r;
      positions[idx * 3 + 1] = yCenter + (Math.random() - 0.5) * 0.9;
      positions[idx * 3 + 2] = Math.sin(angle) * r;

      const bright = bMin + Math.random() * (bMax - bMin);
      colors[idx * 3]     = base.r * bright;
      colors[idx * 3 + 1] = base.g * bright;
      colors[idx * 3 + 2] = base.b * bright;
      idx++;
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('color',    new THREE.BufferAttribute(colors,    3));

  const mat = new THREE.PointsMaterial({
    size: 0.07,
    sizeAttenuation: true,
    vertexColors: true,
    transparent: true,
    opacity: 0.55,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });

  return { geo, mat };
}

/**
 * Renders dim particle clouds over year ranges with no nodes, and sparse bright
 * particles over covered years, creating a Zeigarnik-effect visual incentive to
 * fill the "dark" gaps on the timeline.
 *
 * Uses useEffect + explicit dispose() to avoid GPU memory leaks when nodes change.
 */
export function EmptyYearNebula() {
  const nodes     = useLifeMapStore((s) => s.nodes);
  const birthYear = useOnboardingStore((s) => s.profile?.birthYear);
  const pointsRef = useRef<THREE.Points>(null);
  const geoRef    = useRef<THREE.BufferGeometry | null>(null);
  const matRef    = useRef<THREE.PointsMaterial | null>(null);

  // Rebuild geometry/material when nodes or birthYear change; dispose old GPU resources.
  useEffect(() => {
    if (!birthYear || nodes.length === 0) return;

    const { geo, mat } = buildGeometry(birthYear, nodes);

    // Dispose previous GPU resources before replacing
    geoRef.current?.dispose();
    matRef.current?.dispose();
    geoRef.current = geo;
    matRef.current = mat;

    // Apply to the points object directly (R3F keeps the <points> mounted)
    if (pointsRef.current) {
      pointsRef.current.geometry = geo;
      pointsRef.current.material = mat;
    }

    return () => {
      // Dispose when the component unmounts
      geo.dispose();
      mat.dispose();
    };
  }, [nodes, birthYear]);

  // Slow rotation + gentle opacity pulse (Zeigarnik draw)
  useFrame((state) => {
    if (!pointsRef.current) return;
    pointsRef.current.rotation.y = state.clock.elapsedTime * 0.006;
    (pointsRef.current.material as THREE.PointsMaterial).opacity =
      0.45 + Math.sin(state.clock.elapsedTime * 0.4) * 0.10;
  });

  if (!birthYear || nodes.length === 0) return null;

  // Initialise with empty geometry; useEffect populates it after mount
  return (
    <points ref={pointsRef}>
      <bufferGeometry />
      <pointsMaterial vertexColors transparent depthWrite={false} />
    </points>
  );
}
