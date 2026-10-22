'use client';

import { useEffect, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { useLifeMapStore } from '@/store/useLifeMapStore';
import { useFlyoverStore } from '@/store/useFlyoverStore';
import { GALAXY_CAMERA_POSITION, GALAXY_CAMERA_TARGET } from '@/lib/galaxyLayout';
import { CAMERA_INITIAL_POSITION } from '@/lib/constants';

const AXIS_CAMERA_TARGET: [number, number, number] = [0, 52, 0];

/**
 * Flies the camera to the matching overview preset whenever the view mode
 * changes, then releases control back to OrbitControls.
 */
export function GalaxyCameraRig() {
  const viewMode = useLifeMapStore((s) => s.viewMode);
  const isFlyingOver = useFlyoverStore((s) => s.isFlyingOver);
  const { camera } = useThree();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const controls = useThree((s) => (s as any).controls);

  const animatingRef = useRef(false);
  const prevModeRef = useRef(viewMode);
  const destPos = useRef(new THREE.Vector3());
  const destTarget = useRef(new THREE.Vector3());

  useEffect(() => {
    if (prevModeRef.current === viewMode) return;
    prevModeRef.current = viewMode;
    if (viewMode === 'galaxy') {
      destPos.current.set(...GALAXY_CAMERA_POSITION);
      destTarget.current.set(...GALAXY_CAMERA_TARGET);
    } else {
      destPos.current.set(...CAMERA_INITIAL_POSITION);
      destTarget.current.set(...AXIS_CAMERA_TARGET);
    }
    animatingRef.current = true;
  }, [viewMode]);

  useFrame(() => {
    if (!animatingRef.current || isFlyingOver) return;

    camera.position.lerp(destPos.current, 0.05);
    if (controls?.target) {
      (controls.target as THREE.Vector3).lerp(destTarget.current, 0.05);
      controls.update?.();
    }

    if (camera.position.distanceTo(destPos.current) < 0.3) {
      animatingRef.current = false;
    }
  });

  return null;
}
