"use client";

import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";

const vertex = `
  attribute float aSize,aPhase; attribute vec3 aColor;
  uniform float uPixelRatio,uTime;varying vec3 vColor;varying float vAlpha;
  void main(){
    vec4 mv=modelViewMatrix*vec4(position,1.);
    gl_Position=projectionMatrix*mv;
    // Pixel-sized stars never turn into large fuzzy discs as the camera moves.
    gl_PointSize=aSize*uPixelRatio;
    vColor=aColor;vAlpha=.70+.22*sin(uTime*.85+aPhase);
  }
`;
const fragment = `
  varying vec3 vColor; varying float vAlpha;
  void main(){
    float d=length(gl_PointCoord-.5)*2.;
    float edge=1.-smoothstep(.48,1.,d);
    if(edge<.01)discard;
    gl_FragColor=vec4(vColor,edge*vAlpha);
    #include <colorspace_fragment>
  }
`;

/** A deterministic distant sky with sharp, resolution-aware stars and real parallax. */
export function StarField({
  low = false,
  reduced = false,
}: {
  low?: boolean;
  reduced?: boolean;
}) {
  const material = useRef<THREE.ShaderMaterial>(null);
  const field = useRef<THREE.Points>(null);
  const elapsed = useRef(0);
  const uniforms = useMemo(
    () => ({ uTime: { value: 0 }, uPixelRatio: { value: 1 } }),
    [],
  );
  const geometry = useMemo(() => {
    const count = low ? 4000 : 6500,
      positions = new Float32Array(count * 3),
      colors = new Float32Array(count * 3),
      sizes = new Float32Array(count),
      phases = new Float32Array(count);
    let seed = 492713;
    const random = () => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 4294967296;
    };
    const palette = ["#a5bacf", "#d8e2e9", "#c8d7e3", "#e0ccaa"].map(
      (c) => new THREE.Color(c),
    );
    for (let i = 0; i < count; i++) {
      const radius = 170 + random() * 90,
        angle = random() * Math.PI * 2,
        z = random() * 2 - 1,
        disc = Math.sqrt(1 - z * z);
      positions.set(
        [
          Math.cos(angle) * disc * radius,
          57 + z * radius,
          Math.sin(angle) * disc * radius,
        ],
        i * 3,
      );
      const color = palette[i % palette.length];
      colors.set([color.r, color.g, color.b], i * 3);
      const brightness = random();
      sizes[i] =
        brightness > 0.985
          ? 2.1
          : brightness > 0.85
            ? 1.35
            : 0.7 + random() * 0.35;
      phases[i] = random() * 6.28;
    }
    const result = new THREE.BufferGeometry();
    result.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    result.setAttribute("aColor", new THREE.BufferAttribute(colors, 3));
    result.setAttribute("aSize", new THREE.BufferAttribute(sizes, 1));
    result.setAttribute("aPhase", new THREE.BufferAttribute(phases, 1));
    return result;
  }, [low]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  useFrame(({ gl }, delta) => {
    if (!material.current) return;
    if (!reduced) elapsed.current += Math.min(delta, 0.1);
    material.current.uniforms.uTime.value = reduced ? 0 : elapsed.current;
    material.current.uniforms.uPixelRatio.value = gl.getPixelRatio();
    if (field.current)
      field.current.rotation.y = reduced ? 0 : elapsed.current * 0.002;
  });
  return (
    <points
      ref={field}
      name="distant-starfield"
      geometry={geometry}
      frustumCulled={false}
      raycast={() => {}}
    >
      <shaderMaterial
        ref={material}
        uniforms={uniforms}
        vertexShader={vertex}
        fragmentShader={fragment}
        transparent
        depthWrite={false}
      />
    </points>
  );
}
