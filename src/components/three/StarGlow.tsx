"use client";
import { useMemo } from "react";
import * as THREE from "three";

/** A thin 3D atmosphere leaves the sphere's dark side and silhouette intact. */
export function StarGlow({
  radius,
  color,
  personal,
  selected,
  dimmed,
}: {
  radius: number;
  color: string;
  personal: boolean;
  selected: boolean;
  dimmed: boolean;
  reduced: boolean;
}) {
  const uniforms = useMemo(
    () => ({
      uColor: { value: new THREE.Color(color) },
      uOpacity: {
        value: dimmed ? 0.025 : selected ? 0.38 : personal ? 0.13 : 0.065,
      },
    }),
    [color, personal, selected, dimmed],
  );
  return (
    <mesh scale={radius * 1.065} raycast={() => {}}>
      <sphereGeometry args={[1, 32, 24]} />
      <shaderMaterial
        uniforms={uniforms}
        transparent
        depthWrite={false}
        blending={THREE.AdditiveBlending}
        vertexShader={`varying vec3 vNormal,vView;void main(){vNormal=normalize(normalMatrix*normal);vec4 mv=modelViewMatrix*vec4(position,1.);vView=normalize(-mv.xyz);gl_Position=projectionMatrix*mv;}`}
        fragmentShader={`varying vec3 vNormal,vView;uniform vec3 uColor;uniform float uOpacity;void main(){float rim=pow(1.-max(0.,dot(normalize(vNormal),normalize(vView))),3.5);gl_FragColor=vec4(uColor,rim*uOpacity);}`}
      />
    </mesh>
  );
}
