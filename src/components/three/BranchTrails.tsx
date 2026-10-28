"use client";
import { useDisplayStore } from "@/store/useDisplayStore";

import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { Line, Html } from "@react-three/drei";
import * as THREE from "three";
import { useLifeMapStore } from "@/store/useLifeMapStore";
import { branchSceneView } from "@/lib/scenePositions";
import { inferBirthYear } from "@/lib/galaxyLayout";
import { useBranchStore } from "@/store/useBranchStore";
import type { Branch, BranchNode } from "@/types/branch";

export const BRANCH_COLOR_PARALLEL = "#F59E0B"; // amber
export const BRANCH_COLOR_FUTURE = "#10B981"; // emerald

function branchColor(type: Branch["type"]) {
  return type === "parallel" ? BRANCH_COLOR_PARALLEL : BRANCH_COLOR_FUTURE;
}

/** Semi-transparent ghost sphere for a branch node */
function GhostNode({
  node,
  color,
  meshesRef,
  haloRefs,
  index,
}: {
  node: BranchNode;
  color: string;
  meshesRef: React.MutableRefObject<(THREE.Mesh | null)[]>;
  haloRefs: React.MutableRefObject<(THREE.Mesh | null)[]>;
  index: number;
}) {
  const size = 0.12 + (node.importance / 10) * 0.22;

  return (
    <group position={node.position}>
      {/* Outer diffuse halo */}
      <mesh
        ref={(el) => {
          haloRefs.current[index] = el;
        }}
      >
        <sphereGeometry args={[size * 2.2, 10, 10]} />
        <meshBasicMaterial
          color={color}
          transparent
          opacity={0.06}
          depthWrite={false}
          blending={THREE.AdditiveBlending}
          toneMapped={false}
        />
      </mesh>
      {/* Core ghost sphere */}
      <mesh
        ref={(el) => {
          meshesRef.current[index] = el;
        }}
      >
        <sphereGeometry args={[size, 14, 14]} />
        <meshStandardMaterial
          color={color}
          emissive={color}
          emissiveIntensity={1.2}
          transparent
          opacity={0.55}
          toneMapped={false}
          depthWrite={false}
        />
      </mesh>
    </group>
  );
}

/** Pulsing anchor ring at branch divergence point */
function AnchorRing({
  position,
  color,
}: {
  position: [number, number, number];
  color: string;
}) {
  const ringRef = useRef<THREE.Mesh>(null);
  useFrame((state) => {
    if (!ringRef.current) return;
    const t = state.clock.elapsedTime;
    const s = 1 + Math.sin(t * 2.0) * 0.18;
    ringRef.current.scale.setScalar(s);
    (ringRef.current.material as THREE.MeshBasicMaterial).opacity =
      0.25 + Math.sin(t * 2.0) * 0.12;
  });
  return (
    <mesh ref={ringRef} position={position}>
      <ringGeometry args={[0.18, 0.26, 28]} />
      <meshBasicMaterial
        color={color}
        transparent
        opacity={0.25}
        depthWrite={false}
        blending={THREE.AdditiveBlending}
        toneMapped={false}
        side={THREE.DoubleSide}
      />
    </mesh>
  );
}

/** One branch: pivot line + dashed segments + ghost nodes + label */
function BranchGroup({ branch, locale }: { branch: Branch; locale: string }) {
  const color = branchColor(branch.type);
  const isZh = locale !== "en";
  const meshesRef = useRef<(THREE.Mesh | null)[]>([]);
  const haloRefs = useRef<(THREE.Mesh | null)[]>([]);
  const dashOffset = useRef(0);
  const lineRefs = useRef<THREE.Line[]>([]);

  // Build curve points between consecutive nodes (anchor + branch nodes)
  const segments = useMemo(() => {
    const all = [{ position: branch.anchorPosition }, ...branch.nodes];

    return all.slice(0, -1).map((from, i) => {
      const to = all[i + 1];
      const start = new THREE.Vector3(...from.position);
      const end = new THREE.Vector3(...to.position);
      const mid = new THREE.Vector3()
        .addVectors(start, end)
        .multiplyScalar(0.5);
      mid.y += 0.4;
      return new THREE.QuadraticBezierCurve3(start, mid, end).getPoints(22);
    });
  }, [branch]);

  // Animate dashes flowing forward + ghost node pulse
  useFrame((state, delta) => {
    dashOffset.current = (dashOffset.current + delta * 0.4) % 1;
    const t = state.clock.elapsedTime;
    // Pulse ghost nodes + halos
    meshesRef.current.forEach((mesh, i) => {
      if (!mesh) return;
      const mat = mesh.material as THREE.MeshStandardMaterial;
      mat.opacity = 0.4 + Math.sin(t * 1.3 + i * 0.8) * 0.18;
    });
    haloRefs.current.forEach((mesh, i) => {
      if (!mesh) return;
      const mat = mesh.material as THREE.MeshBasicMaterial;
      mat.opacity = 0.04 + Math.sin(t * 1.0 + i * 0.6) * 0.03;
    });
    // Animate dash offset for flowing effect via material userData
    lineRefs.current.forEach((line) => {
      if (!line) return;
      // LineDashedMaterial from drei's Line2 uses a different offset API
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const mat = line.material as any;
      if (mat && "dashOffset" in mat) {
        mat.dashOffset = -dashOffset.current * 2;
      }
    });
  });

  if (branch.nodes.length === 0) return null;

  const lastNode = branch.nodes[branch.nodes.length - 1];

  return (
    <group>
      {/* Pulsing ring at anchor/divergence point */}
      <AnchorRing position={branch.anchorPosition} color={color} />

      {/* Dashed lines connecting anchor → nodes */}
      {segments.map((pts, i) => (
        <Line
          key={i}
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          ref={(el: any) => {
            if (el) lineRefs.current[i] = el;
          }}
          points={pts}
          color={color}
          lineWidth={i === 0 ? 1.4 : 1.6}
          transparent
          opacity={i === 0 ? 0.5 : 0.7}
          dashed
          dashSize={0.25}
          gapSize={0.12}
        />
      ))}

      {/* Ghost nodes */}
      {branch.nodes.map((node, i) => (
        <GhostNode
          key={node.id}
          node={node}
          color={color}
          meshesRef={meshesRef}
          haloRefs={haloRefs}
          index={i}
        />
      ))}

      {/* Label at the LAST branch node (shows destination) */}
      <Html
        position={[
          lastNode.position[0],
          lastNode.position[1] + 0.65,
          lastNode.position[2],
        ]}
        center
        distanceFactor={14}
        style={{ pointerEvents: "none" }}
      >
        <div
          style={{
            background: `${color}1a`,
            border: `1px solid ${color}60`,
            color,
            backdropFilter: "blur(10px)",
            boxShadow: `0 0 16px ${color}35, inset 0 1px 0 ${color}20`,
            padding: "4px 10px",
            borderRadius: "8px",
            fontSize: "11px",
            fontWeight: 600,
            whiteSpace: "nowrap",
            letterSpacing: "0.02em",
          }}
        >
          {isZh ? branch.title : branch.titleEn || branch.title}
        </div>
      </Html>
    </group>
  );
}

export function BranchTrails({ locale }: { locale: string }) {
  const sceneFrame = useDisplayStore((s) => s.sceneFrame);
  const branches = useBranchStore((s) => s.branches);
  const { nodes, centerLat, centerLng } = useLifeMapStore();
  const visible = useMemo(
    () =>
      branches
        .filter((b) => b.isVisible && b.nodes.length > 0)
        .map((b) =>
          branchSceneView(
            b,
            nodes.find((n) => n.id === b.anchorNodeId),
            inferBirthYear(nodes),
            centerLat,
            centerLng,
            nodes,
            sceneFrame,
          ),
        ),
    [branches, nodes, centerLat, centerLng, sceneFrame],
  );

  if (!visible.length) return null;

  return (
    <group>
      {visible.map((branch) => (
        <BranchGroup key={branch.id} branch={branch} locale={locale} />
      ))}
    </group>
  );
}
