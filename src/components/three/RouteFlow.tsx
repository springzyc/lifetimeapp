"use client";
import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";

const TAIL = 8;
const HEADS = 2;
/** Two small comets travel at constant arc speed. A single draw call updates
 * sixteen points; it does not rebuild the route or move its planets. */
export function RouteFlow({
  curve,
  end,
}: {
  curve: THREE.Curve<THREE.Vector3>;
  end: number;
}) {
  const mesh = useRef<THREE.Points>(null);
  const material = useRef<THREE.ShaderMaterial>(null);
  const elapsed = useRef(0);
  const point = useMemo(() => new THREE.Vector3(), []);
  const data = useMemo(() => {
    const positions = new Float32Array(HEADS * TAIL * 3);
    const sizes = new Float32Array(HEADS * TAIL);
    const alphas = new Float32Array(HEADS * TAIL);
    for (let i = 0; i < HEADS * TAIL; i++) {
      const tail = i % TAIL;
      sizes[i] = tail === 0 ? 9 : 6 - tail * 0.45;
      alphas[i] = tail === 0 ? 1 : 0.58 * (1 - tail / TAIL);
    }
    const lengths = curve.getLengths();
    const index = end * (lengths.length - 1),
      a = Math.floor(index),
      b = Math.min(a + 1, lengths.length - 1);
    const arcEnd =
      THREE.MathUtils.lerp(lengths[a], lengths[b], index - a) /
      Math.max(0.001, lengths.at(-1)!);
    return { positions, sizes, alphas, arcEnd };
  }, [curve, end]);
  const uniforms = useMemo(() => ({ uPixelRatio: { value: 1 } }), []);
  useFrame((state, delta) => {
    if (!mesh.current || !material.current) return;
    elapsed.current += Math.min(delta, 0.1);
    material.current.uniforms.uPixelRatio.value = state.gl.getPixelRatio();
    const attribute = mesh.current.geometry.getAttribute(
      "position",
    ) as THREE.BufferAttribute;
    for (let head = 0; head < HEADS; head++)
      for (let tail = 0; tail < TAIL; tail++) {
        const u =
          (((elapsed.current / 10 + head / HEADS - tail * 0.004) % 1) + 1) % 1;
        curve.getPoint(curve.getUtoTmapping(u * data.arcEnd, 0), point);
        attribute.setXYZ(head * TAIL + tail, point.x, point.y, point.z + 0.02);
      }
    attribute.needsUpdate = true;
  });
  return (
    <points
      ref={mesh}
      name="time-route-flow"
      frustumCulled={false}
      raycast={() => {}}
    >
      <bufferGeometry>
        <bufferAttribute
          attach="attributes-position"
          args={[data.positions, 3]}
          usage={THREE.DynamicDrawUsage}
        />
        <bufferAttribute attach="attributes-aSize" args={[data.sizes, 1]} />
        <bufferAttribute attach="attributes-aAlpha" args={[data.alphas, 1]} />
      </bufferGeometry>
      <shaderMaterial
        ref={material}
        uniforms={uniforms}
        transparent
        depthWrite={false}
        toneMapped={false}
        blending={THREE.AdditiveBlending}
        vertexShader={`attribute float aSize,aAlpha;uniform float uPixelRatio;varying float vAlpha;
        void main(){vAlpha=aAlpha;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);gl_PointSize=aSize*uPixelRatio;}`}
        fragmentShader={`varying float vAlpha;void main(){float d=length(gl_PointCoord-.5)*2.;if(d>1.)discard;
        float light=exp(-d*d*32.)+pow(1.-d,3.)*.22;gl_FragColor=vec4(1.,.86,.58,light*vAlpha);}`}
      />
    </points>
  );
}
