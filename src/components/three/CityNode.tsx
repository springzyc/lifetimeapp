"use client";

import { useRef, useState, useMemo, useCallback, useEffect } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { useDisplayStore } from "@/store/useDisplayStore";
import { PlanetBeacon } from "./PlanetBeacon";
import { StarGlow } from "./StarGlow";
import { OrbitShimmer } from "./OrbitShimmer";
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
  const personalCount = useLifeMapStore(
    (s) => s.nodes.filter(isPersonalMemory).length,
  );
  const sceneFrame = useDisplayStore((s) => s.sceneFrame);
  const rootRef = useRef<THREE.Group>(null);
  const readableRef = useRef<THREE.Group>(null);
  const worldPoint = useMemo(() => new THREE.Vector3(), []);
  const meshRef = useRef<THREE.Mesh>(null);
  const ringRef = useRef<THREE.Group>(null);
  const moonsRef = useRef<THREE.Group>(null);
  const motionTime = useRef(0);
  const hitRef = useRef<THREE.Mesh>(null);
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
        ? blendHex(CATEGORY_COLORS[node.category], appearance.color, 0.62)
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
      sceneFrame,
    );
  }, [node, viewMode, birthYear, centerLat, centerLng, peers, sceneFrame]);

  const { basePos } = useSpring({
    basePos: targetPos,
    config: { mass: 1.6, tension: 48, friction: 26 },
    immediate: reduced || viewMode === "axis",
  });

  useFrame((state, delta) => {
    const replay = useReplayStore.getState();
    if (!reduced && !replay.active) {
      motionTime.current += Math.min(delta, 0.1);
      if (meshRef.current)
        meshRef.current.rotation.y =
          motionTime.current * (personal ? 0.2 : 0.15);
      if (moonsRef.current)
        moonsRef.current.rotation.y = motionTime.current * 0.17;
      if (ringRef.current)
        ringRef.current.rotation.z =
          appearance.tilt * 0.7 +
          Math.sin(motionTime.current * 0.3 + appearance.seed * 6.28) * 0.05;
    }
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
        viewMode === "axis"
          ? {
              width: size.width,
              height: size.height,
              importance: node.importance,
              personalCount,
            }
          : undefined,
      );
      readableRef.current.scale.setScalar(radius / baseSize);
      if (hitRef.current) {
        let hitScale = personal ? 1.22 : 1.45;
        if (!personal && viewMode === "axis") {
          const pixels =
            (radius * size.height) /
            (2 *
              Math.max(1, -worldPoint.z) *
              Math.tan(
                ((camera as THREE.PerspectiveCamera).fov * Math.PI) / 360,
              ));
          // Context becomes quieter visually while retaining a 44px touch target.
          hitScale = Math.max(1.3, 22 / pixels);
        }
        hitRef.current.scale.setScalar(hitScale);
      }
    }
    if (floatRef.current) {
      const t = motionTime.current,
        phase = appearance.seed * Math.PI * 2;
      if (!reduced && !replay.active)
        floatRef.current.position.set(
          Math.sin(t * 0.7 + phase) * baseSize * 0.07,
          Math.sin(t * 0.95 + phase) * baseSize * 0.1,
          Math.sin(t * 0.5 + phase) * baseSize * 0.04,
        );
      else floatRef.current.position.set(0, 0, 0);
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
        <group ref={floatRef}>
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
            phase={appearance.seed * Math.PI * 2}
          />

          {/* Separate orbital drift from the interaction scale. */}
          {/* Squash wrapper — Y axis compresses on click then bounces back */}
          <animated.group scale-y={squashY}>
            {/* Lit, textured spheres retain depth on the lightweight renderer. */}
            <animated.group
              scale={scale}
              onPointerOver={(e) => {
                e.stopPropagation();
                setHovered(true);
                setHoveredNode(node.id);
                document.body.style.cursor =
                  viewMode === "axis" ? "pointer" : "grab";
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
                  active: viewMode !== "axis",
                  startX: e.clientX,
                  startY: e.clientY,
                };
                // Story planets stay on their shared spine during a gesture.
                // Their original elastic drag remains available in the galaxy.
                if (viewMode === "axis") return;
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
                  args={[1, lightweight ? 32 : 40, lightweight ? 24 : 32]}
                />
                <PlanetMaterial
                  color={isCapsule ? "#E8C681" : color}
                  appearance={appearance}
                  story={viewMode === "axis"}
                  future={isCapsule}
                  context={memorySource(node) === "era"}
                  dimmed={isDimmed}
                  inferred={memorySource(node) === "inferred"}
                  active={isTouring || isSelected || isReplayFocus}
                />
              </mesh>
              {((personal && !appearance.ring) ||
                (!personal &&
                  node.importance >= 7 &&
                  appearance.seed > 0.58)) && (
                <group rotation={[1.0, 0.18, appearance.tilt]}>
                  <OrbitShimmer
                    color={color}
                    phase={appearance.seed * 6.28}
                    reduced={reduced}
                    dimmed={isDimmed}
                  />
                </group>
              )}
              {appearance.ring && (
                <group
                  ref={ringRef}
                  rotation={[
                    1.24 + appearance.tilt * 0.35,
                    0.12,
                    appearance.tilt * 0.7,
                  ]}
                >
                  <mesh raycast={() => {}}>
                    <ringGeometry args={[1.48, 1.78, lightweight ? 48 : 80]} />
                    <meshBasicMaterial
                      color={color}
                      transparent
                      opacity={isDimmed ? 0.035 : 0.1}
                      side={THREE.DoubleSide}
                      depthWrite={false}
                    />
                  </mesh>
                  <OrbitShimmer
                    inner={1.71}
                    outer={1.76}
                    color={color}
                    phase={appearance.seed * 6.28}
                    reduced={reduced}
                    dimmed={isDimmed}
                  />
                  <mesh raycast={() => {}}>
                    <ringGeometry args={[2.04, 2.065, 80]} />
                    <meshBasicMaterial
                      color={color}
                      transparent
                      opacity={isDimmed ? 0.06 : 0.25}
                      side={THREE.DoubleSide}
                      depthWrite={false}
                    />
                  </mesh>
                </group>
              )}
              <group ref={moonsRef}>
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
                      <sphereGeometry args={[0.07 + i * 0.007, 12, 8]} />
                      <meshStandardMaterial color="#B7C5D2" roughness={0.8} />
                    </mesh>
                  );
                })}
              </group>
              {/* Invisible touch target. It shares the same click handlers as the sphere. */}
              <mesh ref={hitRef} scale={personal ? 1.22 : 1.45}>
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
  story,
  future,
  context,
}: {
  color: string;
  dimmed: boolean;
  inferred: boolean;
  active: boolean;
  appearance: ReturnType<typeof planetAppearance>;
  story: boolean;
  future: boolean;
  context: boolean;
}) {
  const uniforms = useMemo(
    () => ({
      uColor: { value: new THREE.Color(color) },
      uDim: { value: dimmed ? 0.4 : 1 },
      uActive: { value: active ? 1 : 0 },
      uStory: { value: story ? 1 : 0 },
      uFuture: { value: future ? 1 : 0 },
      uContext: { value: context && story ? 1 : 0 },
      uSeed: { value: appearance.seed },
      uPattern: { value: appearance.pattern },
      uBands: { value: appearance.bands },
      uTilt: { value: appearance.tilt },
    }),
    [color, dimmed, active, appearance, story, future, context],
  );
  return (
    <shaderMaterial
      wireframe={inferred}
      uniforms={uniforms}
      vertexShader={`
        uniform float uStory;
        varying vec3 vNormal, vLocal, vView, vLight;
        void main(){
          vNormal=normalize(normalMatrix*normal);vLocal=normal;
          vLight=mix(mat3(viewMatrix)*normalize(vec3(-.8,.65,.9)),normalize(vec3(-.62,.56,.57)),uStory);
          vec4 mv=modelViewMatrix*vec4(position,1.);
          vView=normalize(-mv.xyz);gl_Position=projectionMatrix*mv;
        }
      `}
      fragmentShader={`
        uniform vec3 uColor; uniform float uDim,uActive,uSeed,uPattern,uBands,uTilt,uFuture,uContext;
        varying vec3 vNormal, vLocal, vView, vLight;
        void main(){
          vec3 n=normalize(vNormal), light=normalize(vLight), view=normalize(vView);
          float ndl=dot(n,light);
          float diffuse=max(0.,ndl);
          float spec=pow(max(0.,dot(n,normalize(light+view))),64.);
          float facing=max(0.,dot(n,view));
          float rim=pow(1.-facing,5.);
          float latitude=vLocal.y*cos(uTilt)+vLocal.x*sin(uTilt)+vLocal.z*.12;
          float longitude=atan(vLocal.z,vLocal.x)+uSeed*5.;
          float warp=sin(longitude*3.+latitude*6.)*.045+sin(longitude*7.+uSeed*21.)*.018;
          float belt=sin((latitude+warp)*uBands*4.2+uSeed*15.);
          float fine=sin((latitude+warp*.4)*uBands*12.+uSeed*50.);
          float band=smoothstep(-.42,.55,belt);
          vec3 cream=mix(uColor,vec3(.88,.83,.70),.10);
          vec3 surface=mix(uColor*.80,cream*1.06,.25+band*.5)*(1.+fine*.022);
          float storm=exp(-pow((vLocal.x-.22)/.16,2.)-pow((latitude+.16)/.075,2.))*smoothstep(0.,.4,vLocal.z);
          surface=mix(surface,uColor*.6,storm*.28*step(1.5,uPattern));
          float etch=pow(.5+.5*sin(longitude*12.),18.)*.06;
          surface=mix(surface,uColor*(.9+etch),uFuture*.32);
          float daylight=smoothstep(-.10,.12,ndl);
          vec3 lit=surface*(.035+diffuse*1.08)*(.78+.22*sqrt(facing));
          lit=mix(lit*.65,lit,daylight);
          vec3 edge=mix(uColor,vec3(.82,.88,.96),.45);
          vec3 result=lit+vec3(1.,.94,.83)*spec*.10
            +edge*rim*smoothstep(-.1,.45,ndl)*.48;
          result*=mix(1.,.64,uContext*(1.-uActive));
          gl_FragColor=vec4((result+surface*uActive*(.02+diffuse*.12))*uDim,1.);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }
      `}
    />
  );
}
