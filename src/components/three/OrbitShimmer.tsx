"use client";
import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { useReplayStore } from "@/store/useReplayStore";
import * as THREE from "three";

/** A moving highlight scans a real inclined ring; its back half is occluded
 * by the planet. Phase offsets keep the universe from blinking in unison. */
export function OrbitShimmer({
  color,
  phase,
  reduced,
  dimmed,
  inner = 1.32,
  outer = 1.35,
}: {
  color: string;
  phase: number;
  reduced: boolean;
  dimmed: boolean;
  inner?: number;
  outer?: number;
}) {
  const elapsed = useRef(0);
  const uniforms = useMemo(
    () => ({
      uColor: { value: new THREE.Color(color) },
      uTime: { value: 0 },
      uPhase: { value: phase },
      uMotion: { value: reduced ? 0 : 1 },
      uDim: { value: dimmed ? 0.25 : 1 },
    }),
    [color, phase, reduced, dimmed],
  );
  useFrame((_, delta) => {
    const moving = !reduced && !useReplayStore.getState().active;
    if (moving) elapsed.current += Math.min(delta, 0.1);
    uniforms.uTime.value = elapsed.current;
    uniforms.uMotion.value = moving ? 1 : 0;
  });
  return (
    <mesh name="planet-orbit-shimmer" raycast={() => {}}>
      <ringGeometry args={[inner, outer, 96]} />
      <shaderMaterial
        uniforms={uniforms}
        transparent
        depthWrite={false}
        side={THREE.DoubleSide}
        blending={THREE.AdditiveBlending}
        toneMapped={false}
        vertexShader={`varying vec2 vRing;void main(){vRing=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`}
        fragmentShader={`varying vec2 vRing;uniform vec3 uColor;uniform float uTime,uPhase,uMotion,uDim;
        void main(){float angle=atan(vRing.y,vRing.x);float phase=mod(angle-uTime*1.15+uPhase+12.56637,6.283185);
          float sweep=exp(-phase*2.4)*uMotion;
          float glint=pow(max(0.,sin(angle*5.+uTime*1.8+uPhase)),24.)*uMotion;
          float alpha=(.24+sweep*1.1+glint*.35)*uDim;
          vec3 color=mix(uColor,vec3(1.,.94,.78),sweep*.85+glint*.15);
          gl_FragColor=vec4(color,alpha);}`}
      />
    </mesh>
  );
}
