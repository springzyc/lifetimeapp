'use client';

import { useMemo, useEffect } from 'react';
import * as THREE from 'three';
import { useOnboardingStore } from '@/store/useOnboardingStore';

/**
 * Subtle vertical gradient plane behind the timeline that shifts color by life era.
 * Childhood = warm amber, Youth = blue-purple, Adult = cool blue.
 * Very low opacity so it doesn't overpower the nodes.
 */
export function EraGradient() {
  const birthYear = useOnboardingStore((s) => s.profile?.birthYear);

  const texture = useMemo(() => {
    if (!birthYear || typeof document === 'undefined') return null;

    const canvas = document.createElement('canvas');
    canvas.width = 1;
    canvas.height = 256;
    const ctx = canvas.getContext('2d')!;

    // Gradient from bottom (birth) to top (present)
    const gradient = ctx.createLinearGradient(0, 256, 0, 0);
    gradient.addColorStop(0.0, '#FF8C42');   // birth — warm amber
    gradient.addColorStop(0.15, '#FFB366');  // childhood — soft orange
    gradient.addColorStop(0.35, '#9B7DFF');  // youth — purple
    gradient.addColorStop(0.55, '#6C63FF');  // young adult — indigo
    gradient.addColorStop(0.75, '#48CAE4');  // adult — cyan
    gradient.addColorStop(1.0, '#2D6A8F');   // present — deep blue

    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 1, 256);

    const tex = new THREE.CanvasTexture(canvas);
    tex.needsUpdate = true;
    return tex;
  }, [birthYear]);

  useEffect(() => {
    return () => {
      texture?.dispose();
    };
  }, [texture]);

  if (!texture || !birthYear) return null;

  // Y range: 0 (birth) to ~(currentYear - birthYear) * 2.5
  const currentYear = new Date().getFullYear();
  const height = (currentYear - birthYear) * 2.5 + 10; // add padding
  const yCenter = height / 2;

  return (
    <mesh position={[-4, yCenter, -6]} renderOrder={-1}>
      {/* Wide enough that horizontal edges fall off-screen */}
      <planeGeometry args={[60, height]} />
      <meshBasicMaterial
        map={texture}
        transparent
        opacity={0.018}
        side={THREE.DoubleSide}
        depthWrite={false}
        blending={THREE.AdditiveBlending}
      />
    </mesh>
  );
}
