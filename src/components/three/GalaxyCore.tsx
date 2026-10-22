"use client";
import { Billboard } from "@react-three/drei";
import { GALAXY_PLANE_Y } from "@/lib/galaxyLayout";

/** A diffuse stellar glow, kept quieter than the user's memories. */
export function GalaxyCore() {
  return (
    <group position={[0, GALAXY_PLANE_Y, 0]}>
      <Billboard>
        <mesh raycast={() => {}}>
          <planeGeometry args={[12, 12]} />
          <shaderMaterial
            transparent
            depthWrite={false}
            vertexShader={`varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`}
            fragmentShader={`varying vec2 vUv;void main(){float r=length(vUv-.5)*2.;float halo=exp(-r*r*13.)*.20;float core=exp(-r*r*200.)*.85;gl_FragColor=vec4(vec3(.91,.72,.43),halo+core);}`}
          />
        </mesh>
      </Billboard>
      <pointLight color="#e0c18c" intensity={1.2} distance={20} decay={1.6} />
    </group>
  );
}
