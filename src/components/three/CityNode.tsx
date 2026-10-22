"use client";

import { useRef, useState, useMemo, useCallback, useEffect } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { useDisplayStore } from "@/store/useDisplayStore";
import { PlanetBeacon } from "./PlanetBeacon";
import { StarGlow } from "./StarGlow";
import { useSpring, animated, to } from "@react-spring/three";
import * as THREE from "three";
import { isReplayMemory } from "@/lib/lifeReplay";
import { planetAppearance } from "@/lib/planetAppearance";
import { useReplayStore } from "@/store/useReplayStore";
import { nodeScenePosition } from "@/lib/scenePositions";
import type { EraNode } from "@/types/node";
import { isPersonalMemory, memorySource } from "@/lib/memories";
import { CATEGORY_COLORS } from "@/types/node";
import { nodeBaseRadius, nodeDisplayRadius } from "@/lib/scenePresentation";
import { useLifeMapStore } from "@/store/useLifeMapStore";

const TONE_COLORS: Record<string, string> = {
  warm: "#FF8C42",
  exciting: "#C77DFF",
  cool: "#48CAE4",
  neutral: "#94A3B8",
};

/** Blend two hex colors. weight=0 → all a, weight=1 → all b */
function blendHex(a: string, b: string, weight: number): string {
  const ca = new THREE.Color(a);
  const cb = new THREE.Color(b);
  ca.lerp(cb, weight);
  return `#${ca.getHexString()}`;
}

interface CityNodeProps {
  node: EraNode;
  locale: string;
  /** Birth year inferred from all nodes — used for galaxy layout */
  birthYear: number;
  peers: EraNode[];
  lightweight?: boolean;
  reduced?: boolean;
}

export function CityNode({
  node,
  birthYear,
  peers,
  lightweight = false,
  reduced = false,
}: CityNodeProps) {
  const rootRef = useRef<THREE.Group>(null);
  const readableRef = useRef<THREE.Group>(null);
  const worldPoint = useMemo(() => new THREE.Vector3(), []);
  const meshRef = useRef<THREE.Mesh>(null);
  const floatRef = useRef<THREE.Group>(null);
  const [hovered, setHovered] = useState(false);
  const [squashing, setSquashing] = useState(false);
  const {
    setSelectedNode,
    setHoveredNode,
    selectedNodeId,
    connections,
    viewMode,
    centerLat,
    centerLng,
  } = useLifeMapStore();
  const { camera, size } = useThree();

  const isRediscovered =
    useDisplayStore((s) => s.rediscoveryNodeId === node.id) &&
    selectedNodeId === node.id;
  const isTouring = useDisplayStore((s) => s.tourNodeId === node.id);
  const isReplayFocus = useReplayStore(
    (s) => s.active && s.highlightId === node.id,
  );
  const isSelected = selectedNodeId === node.id;
  const personal = isPersonalMemory(node) || !!node.capsule;
  const replayEligible = useMemo(() => isReplayMemory(node), [node]);
  const isCapsule = !!(node as typeof node & { capsule?: boolean }).capsule;

  // Dim this node if another node is selected and they share no connection
  const isDimmed =
    selectedNodeId !== null &&
    !isSelected &&
    !connections.some(
      (c) =>
        (c.fromNodeId === node.id || c.toNodeId === node.id) &&
        (c.fromNodeId === selectedNodeId || c.toNodeId === selectedNodeId),
    );

  const appearance = useMemo(() => planetAppearance(node), [node]);
  const color =
    personal && !isCapsule
      ? appearance.color
      : node.source === "era"
        ? blendHex(CATEGORY_COLORS[node.category], "#8BAFCB", 0.55)
        : CATEGORY_COLORS[node.category];
  const baseSize = nodeBaseRadius(node);

  const blendedColor = useMemo(
    () => blendHex(color, TONE_COLORS[node.emotionalTone] ?? "#94A3B8", 0.3),
    [color, node.emotionalTone],
  );

  // ── Drag state ──────────────────────────────────────────────────────────
  const dragState = useRef({ active: false, startX: 0, startY: 0 });

  const [{ dragX, dragY }, dragApi] = useSpring(() => ({
    dragX: 0,
    dragY: 0,
    config: { mass: 2.5, tension: 180, friction: 22 },
  }));

  // Use refs for handlers so onDragEnd always removes the currently-registered
  // listener even if camera/size change between pointerdown and pointerup.
  const onDragMoveRef = useRef<(e: PointerEvent) => void>(() => {});
  const onDragEndRef = useRef<() => void>(() => {});

  const onDragMove = useCallback(
    (e: PointerEvent) => {
      if (!dragState.current.active) return;
      const fovFactor =
        (2 *
          Math.tan(((camera as THREE.PerspectiveCamera).fov * Math.PI) / 360)) /
        size.height;
      const dist = camera.position.length();
      const s = fovFactor * dist * 0.9;
      dragApi.start({
        dragX: (e.clientX - dragState.current.startX) * s,
        dragY: -(e.clientY - dragState.current.startY) * s,
        config: { mass: 1, tension: 500, friction: 30 },
      });
    },
    [camera, size.height, dragApi],
  );

  const onDragEnd = useCallback(() => {
    dragState.current.active = false;
    dragApi.start({
      dragX: 0,
      dragY: 0,
      config: { mass: 2.5, tension: 180, friction: 22 },
    });
    window.removeEventListener("pointermove", onDragMoveRef.current);
    window.removeEventListener("pointerup", onDragEndRef.current);
  }, [dragApi]);

  // Keep refs in sync with latest callbacks
  useEffect(() => {
    onDragMoveRef.current = onDragMove;
  }, [onDragMove]);
  useEffect(() => {
    onDragEndRef.current = onDragEnd;
  }, [onDragEnd]);

  // Cleanup: remove dangling listeners if component unmounts during an active drag
  useEffect(() => {
    return () => {
      window.removeEventListener("pointermove", onDragMoveRef.current);
      window.removeEventListener("pointerup", onDragEndRef.current);
    };
  }, []);

  // ── Springs ─────────────────────────────────────────────────────────────

  // Subtle focus feedback keeps the solid planet silhouette.
  const { scale } = useSpring({
    scale:
      hovered || isSelected || isTouring || isReplayFocus
        ? baseSize * 1.16
        : baseSize,
    config: hovered
      ? { mass: 1, tension: 300, friction: 28 }
      : { mass: 1, tension: 300, friction: 22 }, // smooth settle on leave
    immediate: reduced,
  });

  // Brief press feedback; reduced motion applies immediately.
  const { squashY } = useSpring({
    squashY: squashing ? 0.96 : 1,
    config: { mass: 1, tension: 400, friction: 30 },
    immediate: reduced,
    onRest: () => setSquashing(false),
  });

  // Full-document coordinates are independent of visibility and the replay cursor.
  // Only changing view mode morphs the constellation into another projection.
  const targetPos = useMemo<[number, number, number]>(() => {
    if (!node.position) return [0, 0, 0];
    return nodeScenePosition(
      node,
      viewMode,
      birthYear,
      centerLat,
      centerLng,
      peers,
    );
  }, [node, viewMode, birthYear, centerLat, centerLng, peers]);

  const { basePos } = useSpring({
    basePos: targetPos,
    config: { mass: 1.6, tension: 48, friction: 26 },
    immediate: reduced,
  });

  useFrame((state) => {
    const replay = useReplayStore.getState();
    if (rootRef.current)
      rootRef.current.visible =
        !replay.active ||
        (replayEligible && node.year <= replay.timeCursorYear);
    if (rootRef.current && readableRef.current) {
      rootRef.current.getWorldPosition(worldPoint);
      worldPoint.applyMatrix4(camera.matrixWorldInverse);
      const radius = nodeDisplayRadius(
        baseSize,
        -worldPoint.z,
        (camera as THREE.PerspectiveCamera).fov,
        size.height,
        personal,
      );
      readableRef.current.scale.setScalar(radius / baseSize);
    }
    if (!reduced && floatRef.current && node.position) {
      const t = state.clock.elapsedTime;
      floatRef.current.position.x =
        viewMode === "galaxy"
          ? Math.sin(t * 0.5 + node.position[2] * 1.3) * 0.06
          : 0;
    }
  });

  if (!node.position) return null;

  return (
    <animated.group
      ref={rootRef}
      name={`memory-node:${node.id}`}
      userData={{ nodeId: node.id, source: memorySource(node) }}
      position={
        to([basePos, dragX, dragY], (p, x, y) => {
          const base = p as [number, number, number];
          return [base[0] + (x as number), base[1] + (y as number), base[2]];
        }) as unknown as [number, number, number]
      }
    >
      <group ref={readableRef}>
        {(isTouring || isRediscovered || isReplayFocus) && (
          <PlanetBeacon radius={baseSize} reduced={reduced} />
        )}
        <StarGlow
          radius={baseSize}
          color={personal ? color : blendedColor}
          personal={personal}
          selected={isSelected || isTouring || isReplayFocus}
          dimmed={isDimmed}
          reduced={reduced}
        />

        {/* Separate orbital drift from the interaction scale. */}
        <group ref={floatRef}>
          {/* Squash wrapper — Y axis compresses on click then bounces back */}
          <animated.group scale-y={squashY}>
            {/* Lit, textured spheres retain depth on the lightweight renderer. */}
            <animated.group
              scale={scale}
              onPointerOver={(e) => {
                e.stopPropagation();
                setHovered(true);
                setHoveredNode(node.id);
                document.body.style.cursor = "grab";
              }}
              onPointerOut={() => {
                if (dragState.current.active) return;
                setHovered(false);
                setHoveredNode(null);
                document.body.style.cursor = "auto";
              }}
              onPointerDown={(e) => {
                e.stopPropagation();
                dragState.current = {
                  active: true,
                  startX: e.clientX,
                  startY: e.clientY,
                };
                document.body.style.cursor = "grabbing";
                window.addEventListener("pointermove", onDragMoveRef.current);
                window.addEventListener("pointerup", onDragEndRef.current);
              }}
              onClick={(e) => {
                e.stopPropagation();
                // Only fire click if barely moved (not a drag)
                const dx = Math.abs(e.clientX - dragState.current.startX);
                const dy = Math.abs(e.clientY - dragState.current.startY);
                if (dx < 6 && dy < 6) {
                  const replay = useReplayStore.getState();
                  if (replay.active) {
                    replay.seek(node.year, node.id);
                    return;
                  }
                  setSquashing(true);
                  setSelectedNode(isSelected ? null : node.id);
                }
              }}
            >
              <mesh ref={meshRef} name={`memory-sphere:${node.id}`}>
                <sphereGeometry
                  args={[1, lightweight ? 24 : 40, lightweight ? 20 : 32]}
                />
                <PlanetMaterial
                  color={isCapsule ? "#E8C681" : color}
                  appearance={appearance}
                  dimmed={isDimmed}
                  inferred={memorySource(node) === "inferred"}
                  active={isTouring || isSelected || isReplayFocus}
                />
              </mesh>
              {appearance.ring && (
                <group rotation={[1.05 + appearance.tilt, 0.18, -0.2]}>
                  <mesh raycast={() => {}}>
                    <ringGeometry args={[1.35, 1.8, lightweight ? 48 : 80]} />
                    <meshBasicMaterial
                      color={color}
                      transparent
                      opacity={isDimmed ? 0.18 : 0.5}
                      side={THREE.DoubleSide}
                      depthWrite={false}
                    />
                  </mesh>
                  <mesh raycast={() => {}}>
                    <ringGeometry args={[1.88, 1.91, 64]} />
                    <meshBasicMaterial
                      color={color}
                      transparent
                      opacity={0.26}
                      side={THREE.DoubleSide}
                      depthWrite={false}
                    />
                  </mesh>
                </group>
              )}
              {Array.from({ length: appearance.moons }, (_, i) => {
                const angle = appearance.seed * Math.PI * 2 + i * 2.39996;
                return (
                  <mesh
                    key={i}
                    name={`memory-moon:${node.id}:${i}`}
                    position={[
                      Math.cos(angle) * 1.95,
                      Math.sin(angle) * 0.9,
                      Math.sin(angle) * 1.45,
                    ]}
                    raycast={() => {}}
                  >
                    <sphereGeometry args={[0.13 + i * 0.015, 12, 8]} />
                    <meshStandardMaterial color="#B7C5D2" roughness={0.8} />
                  </mesh>
                );
              })}
              {/* Invisible touch target. It shares the same click handlers as the sphere. */}
              <mesh scale={personal ? 1.22 : 1.45}>
                <sphereGeometry args={[1, 12, 10]} />
                <meshBasicMaterial
                  transparent
                  opacity={0}
                  depthWrite={false}
                  colorWrite={false}
                />
              </mesh>
            </animated.group>
          </animated.group>
        </group>
      </group>
    </animated.group>
  );
}

/** Procedural surface and a clear terminator remain visible without mobile bloom. */
function PlanetMaterial({
  color,
  dimmed,
  inferred,
  active,
  appearance,
}: {
  color: string;
  dimmed: boolean;
  inferred: boolean;
  active: boolean;
  appearance: ReturnType<typeof planetAppearance>;
}) {
  const uniforms = useMemo(
    () => ({
      uColor: { value: new THREE.Color(color) },
      uDim: { value: dimmed ? 0.4 : 1 },
      uActive: { value: active ? 1 : 0 },
      uSeed: { value: appearance.seed },
      uPattern: { value: appearance.pattern },
      uBands: { value: appearance.bands },
      uTilt: { value: appearance.tilt },
    }),
    [color, dimmed, active, appearance],
  );
  return (
    <shaderMaterial
      wireframe={inferred}
      uniforms={uniforms}
      vertexShader={`
        varying vec3 vNormal, vLocal, vView, vLight;
        void main(){
          vNormal=normalize(normalMatrix*normal);vLocal=normal;
          vLight=mat3(viewMatrix)*normalize(vec3(-.8,.65,.9));
          vec4 mv=modelViewMatrix*vec4(position,1.);
          vView=normalize(-mv.xyz);gl_Position=projectionMatrix*mv;
        }
      `}
      fragmentShader={`
        uniform vec3 uColor; uniform float uDim,uActive,uSeed,uPattern,uBands,uTilt;
        varying vec3 vNormal, vLocal, vView, vLight;
        void main(){
          vec3 n=normalize(vNormal), light=normalize(vLight), view=normalize(vView);
          float ndl=dot(n,light);
          float diffuse=max(0.,ndl);
          float spec=pow(max(0.,dot(n,normalize(light+view))),48.);
          float rim=pow(1.-max(0.,dot(n,view)),4.);
          float latitude=vLocal.y*cos(uTilt)+vLocal.x*sin(uTilt);
          float wave=sin(latitude*uBands*3.14159+sin(vLocal.z*6.+uSeed*30.)*.55);
          float clouds=sin(vLocal.x*8.+uSeed*20.)*sin(vLocal.z*7.+latitude*5.);
          float grain=sin(vLocal.x*39.+vLocal.z*23.)*sin(latitude*31.);
          float detail=uPattern<.5 ? wave*.18 : (uPattern<1.5 ? wave*.12+clouds*.12 : clouds*.2);
          vec3 surface=uColor*(.95+detail+grain*.018);
          surface=mix(surface,vec3(.89,.85,.74),smoothstep(.58,.93,wave)*.1);
          vec3 lit=surface*(.055+diffuse*.97);
          vec3 result=lit+vec3(1.,.94,.83)*spec*.38
            +vec3(.18,.29,.39)*rim*.14;
          gl_FragColor=vec4((result+surface*uActive*.15)*uDim,1.);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }
      `}
    />
  );
}
