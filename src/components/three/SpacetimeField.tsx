"use client";
import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { useLifeMapStore } from "@/store/useLifeMapStore";
import { GALAXY_PLANE_Y } from "@/lib/galaxyLayout";

const noRaycast = () => {};
const nebulaVertex = `varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`;
const nebulaFragment = `
  varying vec2 vUv;
  uniform float uTime; uniform float uOpacity; uniform vec3 uColor;
  float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
  float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
  float field(vec2 p){float sum=0.,amp=.5;for(int i=0;i<3;i++){sum+=noise(p)*amp;p=p*2.03+3.7;amp*=.5;}return sum;}
  void main(){
    vec2 p=(vUv-.5)*2.;float r=length(p);
    float edge=1.-smoothstep(.45,1.,r);
    float cloud=field(p*3.7+vec2(uTime*.008,-uTime*.005));
    float fold=sin(p.x*5.+p.y*2.+cloud*5.+uTime*.025);
    float ribbon=pow(max(0.,1.-abs(p.y+.22*fold)),2.5);
    float density=(.08+cloud*.85)*ribbon*edge;
    // Leave the center transparent so the personal nodes remain legible.
    float hollow=mix(.45,1.,smoothstep(.05,.4,r));
    float a=density*uOpacity*hollow;
    if(a<.002)discard;
    gl_FragColor=vec4(uColor*(.6+cloud),a);
  }`;

function NebulaSheet({
  position,
  rotation,
  scale,
  color,
  opacity,
  reduced,
}: {
  position: [number, number, number];
  rotation: [number, number, number];
  scale: [number, number, number];
  color: string;
  opacity: number;
  reduced: boolean;
}) {
  const material = useRef<THREE.ShaderMaterial>(null);
  const uniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uColor: { value: new THREE.Color(color) },
      uOpacity: { value: opacity },
    }),
    [color, opacity],
  );
  useFrame(({ clock }) => {
    if (material.current)
      material.current.uniforms.uTime.value = reduced ? 0 : clock.elapsedTime;
  });
  return (
    <mesh
      position={position}
      rotation={rotation}
      scale={scale}
      raycast={noRaycast}
      renderOrder={-5}
    >
      <planeGeometry args={[1, 1]} />
      <shaderMaterial
        ref={material}
        uniforms={uniforms}
        vertexShader={nebulaVertex}
        fragmentShader={nebulaFragment}
        transparent
        depthWrite={false}
        side={THREE.DoubleSide}
        blending={THREE.AdditiveBlending}
      />
    </mesh>
  );
}

const dustVertex = `
  attribute float aPhase;attribute float aSize;attribute vec3 aColor;
  uniform float uTime;uniform float uPixelRatio;varying vec3 vColor;varying float vAlpha;
  void main(){vec3 p=position;float wave=uTime*.035+aPhase;
    p.x+=sin(wave)*.32;p.z+=cos(wave*.7)*.4;
    vec4 mv=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*mv;
    gl_PointSize=clamp(aSize*uPixelRatio*150./max(1.,-mv.z),.65*uPixelRatio,2.2*uPixelRatio);
    vColor=aColor;vAlpha=.28+.10*sin(wave+aPhase);
  }`;
const dustFragment = `varying vec3 vColor;varying float vAlpha;void main(){float r=length(gl_PointCoord-.5)*2.;float a=pow(max(0.,1.-r),2.)*vAlpha;if(a<.008)discard;gl_FragColor=vec4(vColor,a);}`;

/** Decorative time surfaces have no hit targets and never modify memory coordinates. */
export function SpacetimeField({
  low,
  reduced,
}: {
  low: boolean;
  reduced: boolean;
}) {
  const mode = useLifeMapStore((s) => s.viewMode),
    selected = useLifeMapStore((s) => s.selectedNodeId);
  const galaxy = mode === "galaxy";
  const orbitRef = useRef<THREE.Group>(null),
    dustRef = useRef<THREE.ShaderMaterial>(null);
  const dust = useMemo(() => {
    const palette = ["#7699af", "#9babb6", "#c3ac83"];
    const count = galaxy ? (low ? 800 : 1800) : low ? 360 : 850,
      positions = new Float32Array(count * 3),
      phases = new Float32Array(count),
      sizes = new Float32Array(count),
      dustColors = new Float32Array(count * 3);
    let seed = 173;
    const random = () => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 4294967296;
    };
    for (let i = 0; i < count; i++) {
      const t = random(),
        a = t * Math.PI * (galaxy ? 4 : 3.5) + (i % 2) * Math.PI,
        width = (random() + random() - 1) * (galaxy ? 4.5 : 2);
      const radius = galaxy ? 3 + t * 25 : 10 + Math.sin(t * Math.PI) * 2;
      positions[i * 3] = Math.cos(a) * radius + width;
      positions[i * 3 + 1] = galaxy
        ? Math.sin(a) * 2.8 + (random() + random() - 1) * 3
        : (t - 0.5) * 31;
      positions[i * 3 + 2] =
        Math.sin(a) * radius + (random() - 0.5) * 3 - (galaxy ? 0 : 7);
      phases[i] = random() * 6.28;
      sizes[i] = 0.7 + random() * 1.5;
      const color = new THREE.Color(palette[i % 3]);
      dustColors[i * 3] = color.r;
      dustColors[i * 3 + 1] = color.g;
      dustColors[i * 3 + 2] = color.b;
    }
    const dust = new THREE.BufferGeometry();
    dust.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    dust.setAttribute("aPhase", new THREE.BufferAttribute(phases, 1));
    dust.setAttribute("aSize", new THREE.BufferAttribute(sizes, 1));
    dust.setAttribute("aColor", new THREE.BufferAttribute(dustColors, 3));
    return dust;
  }, [galaxy, low]);
  useEffect(
    () => () => {
      dust.dispose();
    },
    [dust],
  );
  const uniforms = useMemo(
    () => ({ uTime: { value: 0 }, uPixelRatio: { value: 1 } }),
    [low],
  );
  useFrame(({ clock, gl }) => {
    uniforms.uPixelRatio.value = gl.getPixelRatio();
    const time = reduced ? 0 : clock.elapsedTime;
    if (orbitRef.current)
      orbitRef.current.rotation.y = Math.sin(time * 0.035) * 0.09;
    if (dustRef.current) dustRef.current.uniforms.uTime.value = time;
  });
  const centerY = galaxy ? GALAXY_PLANE_Y : 57;
  return (
    <group position={[0, centerY, 0]}>
      <group ref={orbitRef}>
        <points geometry={dust} raycast={noRaycast}>
          <shaderMaterial
            ref={dustRef}
            uniforms={uniforms}
            vertexShader={dustVertex}
            fragmentShader={dustFragment}
            transparent
            depthWrite={false}
            blending={THREE.AdditiveBlending}
          />
        </points>
      </group>
      {galaxy ? (
        <>
          <NebulaSheet
            position={[0, -3, 0]}
            rotation={[-Math.PI / 2, 0.15, 0.3]}
            scale={[80, 64, 1]}
            color="#537ba8"
            opacity={selected ? 0.025 : 0.085}
            reduced={reduced}
          />
          <NebulaSheet
            position={[-3, 3, -5]}
            rotation={[-1.05, -0.25, -0.5]}
            scale={[65, 48, 1]}
            color="#758b9e"
            opacity={selected ? 0.018 : 0.055}
            reduced={reduced}
          />
          {!low && (
            <NebulaSheet
              position={[4, 0, 3]}
              rotation={[-1.9, 0.15, 0.7]}
              scale={[56, 44, 1]}
              color="#bba079"
              opacity={0.025}
              reduced={reduced}
            />
          )}
        </>
      ) : (
        <>
          <NebulaSheet
            position={[-2, 1, -12]}
            rotation={[0.05, 0.12, 0.7]}
            scale={[48, 72, 1]}
            color="#577fae"
            opacity={selected ? 0.018 : 0.055}
            reduced={reduced}
          />
          <NebulaSheet
            position={[4, -6, -7]}
            rotation={[0.12, -0.35, -0.85]}
            scale={[38, 62, 1]}
            color="#728a9e"
            opacity={selected ? 0.015 : 0.035}
            reduced={reduced}
          />
          {!low && (
            <NebulaSheet
              position={[-5, 9, -16]}
              rotation={[-0.2, 0.25, 0.25]}
              scale={[30, 54, 1]}
              color="#b69c79"
              opacity={0.018}
              reduced={reduced}
            />
          )}
        </>
      )}
    </group>
  );
}
