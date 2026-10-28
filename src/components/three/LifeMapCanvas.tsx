"use client";

import { useReplayStore } from "@/store/useReplayStore";
import {
  Suspense,
  useRef,
  useEffect,
  useLayoutEffect,
  useState,
  useMemo,
} from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import * as THREE from "three";
import { useScenePresentation } from "@/hooks/useScenePresentation";
import { storyCamera } from "@/lib/storyScene";
import { isPersonalMemory, memorySource } from "@/lib/memories";
import { replayMemories } from "@/lib/lifeReplay";
import { sceneDprCap } from "@/lib/scenePresentation";
import type { EraNode } from "@/types/node";
import { SpacetimeField } from "./SpacetimeField";
import { StarField } from "./StarField";
import { EraThreads } from "./EraThreads";
import { nodeScenePosition } from "@/lib/scenePositions";
import { inferBirthYear } from "@/lib/galaxyLayout";
import { CityNodes } from "./CityNodes";
import { ConnectionTrails } from "./ConnectionTrails";
import { PlanetTour } from "./PlanetTour";
import { SceneCaptions } from "./SceneCaptions";
import { LifeThread } from "./LifeThread";
import { BranchTrails } from "./BranchTrails";
import { FlyoverCamera } from "./FlyoverCamera";
import { EmotionalTerrain } from "./EmotionalTerrain";
import { GalaxyCore } from "./GalaxyCore";
import { GalaxySpiralArm } from "./GalaxySpiralArm";
import { useFlyoverStore } from "@/store/useFlyoverStore";
import { useDisplayStore } from "@/store/useDisplayStore";
import { useLifeMapStore } from "@/store/useLifeMapStore";
import { CAMERA_INITIAL_POSITION, CAMERA_FOV } from "@/lib/constants";

const EMPTY_STORY_FIT: EraNode[] = [];

/** Smoothly flies the camera to cameraTargetPosition set by search/era-chapter clicks. */
function CameraAnimator() {
  const target = useFlyoverStore((s) => s.cameraTargetPosition);
  const setCameraTarget = useFlyoverStore((s) => s.setCameraTarget);
  const { camera } = useThree();
  // makeDefault on OrbitControls registers it here so we can update its target
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const controls = useThree((s) => (s as any).controls);
  const arrivedRef = useRef(false);
  // Hoisted to avoid per-frame allocations
  const destVec = useRef(new THREE.Vector3());
  const lookAtVec = useRef(new THREE.Vector3());

  useFrame(() => {
    if (!target) {
      arrivedRef.current = false;
      return;
    }

    destVec.current.set(target[0] + 2, target[1] + 2, target[2] + 10);
    lookAtVec.current.set(target[0], target[1], target[2]);

    camera.position.lerp(destVec.current, 0.06);

    if (controls?.target) {
      (controls.target as THREE.Vector3).lerp(lookAtVec.current, 0.06);
      controls.update?.();
    }

    if (camera.position.distanceTo(destVec.current) < 0.15) {
      if (!arrivedRef.current) {
        arrivedRef.current = true;
        setCameraTarget(null);
      }
    }
  });

  return null;
}

function RenderPolicy({
  reduced,
  flying,
  overviewNodes,
}: {
  reduced: boolean;
  flying: boolean;
  overviewNodes: EraNode[];
}) {
  const { gl, setFrameloop, invalidate, camera, controls, size } = useThree();
  const reset = useDisplayStore((s) => s.resetCamera);
  const immersive = useDisplayStore((s) => s.immersive);
  const replayActive = useReplayStore((s) => s.active);
  const mode = useLifeMapStore((s) => s.viewMode);
  const personalCount = useLifeMapStore(
    (s) => s.nodes.filter(isPersonalMemory).length,
  );
  const fittingNodes = mode === "axis" ? EMPTY_STORY_FIT : overviewNodes;
  const routeIds = useMemo(
    () =>
      (replayActive
        ? replayMemories(overviewNodes)
        : overviewNodes.filter(
            (n) =>
              isPersonalMemory(n) || memorySource(n) === "era" || n.capsule,
          )
      )
        .map((n) => n.id)
        .sort(),
    [overviewNodes, replayActive],
  );
  const routeKey = routeIds.join("|");
  useLayoutEffect(() => {
    useDisplayStore
      .getState()
      .setSceneFrame({ width: size.width, height: size.height, routeIds });
  }, [size.width, size.height, routeKey]);
  useEffect(() => {
    const sync = () => {
      setFrameloop(
        document.hidden ? "never" : reduced && !flying ? "demand" : "always",
      );
      invalidate();
    };
    const lost = (e: Event) => {
      e.preventDefault();
      useDisplayStore.setState({ sceneError: "WebGL context lost" });
      useLifeMapStore.getState().setViewMode("timeline");
    };
    const interact = () => {
      useDisplayStore.getState().setOrbiting(false);
      useReplayStore.getState().pause();
    };
    sync();
    document.addEventListener("visibilitychange", sync);
    gl.domElement.addEventListener("webglcontextlost", lost);
    gl.domElement.addEventListener("pointerdown", interact);
    return () => {
      document.removeEventListener("visibilitychange", sync);
      gl.domElement.removeEventListener("webglcontextlost", lost);
      gl.domElement.removeEventListener("pointerdown", interact);
    };
  }, [gl, setFrameloop, invalidate, reduced, flying]);
  useEffect(() => {
    const state = useLifeMapStore.getState();
    const birth = inferBirthYear(state.nodes);
    if (mode === "axis") {
      const fit = storyCamera(
        state.nodes,
        { width: size.width, height: size.height, routeIds },
        immersive,
        replayActive,
      );
      const look = new THREE.Vector3(0, fit.centerY, 0);
      camera.up.set(0, 1, 0);
      camera.position.set(0, fit.centerY, fit.distance);
      camera.lookAt(look);
      const orbit = controls as unknown as {
        target?: THREE.Vector3;
        update?: () => void;
      };
      orbit?.target?.copy(look);
      orbit?.update?.();
      invalidate();
      return;
    }
    const points = fittingNodes
      .filter((n) => n.position)
      .map(
        (n) =>
          new THREE.Vector3(
            ...nodeScenePosition(
              n,
              mode,
              birth,
              state.centerLat,
              state.centerLng,
              state.nodes,
              { width: size.width, height: size.height },
            ),
          ),
      );
    const bounds = new THREE.Box3().setFromPoints(
      points.length
        ? points
        : [new THREE.Vector3(0, 37, 0), new THREE.Vector3(0, 77, 0)],
    );
    const center = bounds.getCenter(new THREE.Vector3());
    const fov = THREE.MathUtils.degToRad(
      (camera as THREE.PerspectiveCamera).fov,
    );
    const aspect = Math.max(0.3, size.width / Math.max(1, size.height));
    const direction =
      mode === "galaxy"
        ? new THREE.Vector3(0.26, 0.85, 1).normalize()
        : new THREE.Vector3(0, 0, 1);
    const preferredUp =
      aspect < 1
        ? new THREE.Vector3(mode === "galaxy" ? -0.7 : 0, 1, 0).normalize()
        : new THREE.Vector3(0, 1, 0);
    const right = new THREE.Vector3()
      .crossVectors(preferredUp, direction)
      .normalize();
    const up = new THREE.Vector3().crossVectors(direction, right).normalize();
    const tanV =
        Math.tan(fov / 2) *
        Math.max(0.4, (size.height - (immersive ? 112 : 164)) / size.height),
      tanH = Math.tan(fov / 2) * aspect * 0.94;
    let distance = 22;
    for (const point of points) {
      const relative = point.clone().sub(center),
        depth = relative.dot(direction);
      distance = Math.max(
        distance,
        Math.abs(relative.dot(right)) / tanH + depth,
        Math.abs(relative.dot(up)) / tanV + depth,
      );
    }
    distance = distance * 1.16 + 3;
    camera.up.copy(up);
    camera.position.copy(center).addScaledVector(direction, distance);
    const orbit = controls as unknown as {
      target?: THREE.Vector3;
      update?: () => void;
    };
    orbit?.target?.copy(center);
    camera.lookAt(center);
    orbit?.update?.();
    invalidate();
  }, [
    reset,
    immersive,
    replayActive,
    mode,
    camera,
    controls,
    invalidate,
    size.width,
    size.height,
    fittingNodes,
    personalCount,
    routeKey,
  ]);
  return null;
}

interface LifeMapCanvasProps {
  locale: string;
}

export function LifeMapCanvas({ locale }: LifeMapCanvasProps) {
  const { overviewNodes, visibleNodes } = useScenePresentation();
  const isEmotionalTerrainVisible = useFlyoverStore(
    (s) => s.isEmotionalTerrainVisible,
  );
  const isFlyingOver = useFlyoverStore((s) => s.isFlyingOver);
  const viewMode = useLifeMapStore((s) => s.viewMode);
  const isGalaxy = viewMode === "galaxy";
  const replayActive = useReplayStore((s) => s.active);
  const { quality, reducedMotion, spaceTime, orbiting, setOrbiting } =
    useDisplayStore();
  const [narrow, setNarrow] = useState(false);
  useEffect(() => {
    const m = matchMedia("(max-width: 767px)");
    const update = () => setNarrow(m.matches);
    update();
    m.addEventListener("change", update);
    return () => m.removeEventListener("change", update);
  }, []);
  const [systemReduced, setSystemReduced] = useState(false);
  useEffect(() => {
    const m = matchMedia("(prefers-reduced-motion: reduce)");
    const change = () => setSystemReduced(m.matches);
    change();
    m.addEventListener("change", change);
    return () => m.removeEventListener("change", change);
  }, []);
  const reduced = reducedMotion || systemReduced;
  const low =
    quality === "low" ||
    (quality === "auto" &&
      typeof window !== "undefined" &&
      (narrow || navigator.hardwareConcurrency <= 4));

  return (
    <Canvas
      key={`${low}-${isFlyingOver}`}
      dpr={[1, sceneDprCap(quality)]}
      fallback={
        <div className="scene-loading">
          <p>设备不支持星图 / 3D unavailable</p>
          <button
            onClick={() => useLifeMapStore.getState().setViewMode("timeline")}
          >
            查看时间线 / Open timeline
          </button>
        </div>
      }
      camera={{
        position: CAMERA_INITIAL_POSITION,
        fov: CAMERA_FOV,
        near: 0.1,
        far: 500,
      }}
      style={{ background: "#050510" }}
      gl={{
        antialias: true,
        alpha: false,
        preserveDrawingBuffer: isFlyingOver,
      }}
    >
      <color attach="background" args={["#050510"]} />
      {/* Soft ambient — dark enough that directional lights drive the shading */}
      <ambientLight intensity={0.32} />
      <hemisphereLight args={["#b7cde4", "#16121a", 0.65]} />
      {/* Warm key light: top-right-front — creates main specular highlight on spheres */}
      <directionalLight position={[8, 14, 6]} intensity={2.8} color="#fff8f0" />
      {/* Cool fill light: bottom-left-back — blue-ish edge shading */}
      <directionalLight
        position={[-6, -3, -8]}
        intensity={0.55}
        color="#b8ceff"
      />
      {/* Subtle top rim */}
      <pointLight position={[0, 22, 0]} intensity={0.6} color="#ffeedd" />

      <Suspense fallback={null}>
        <StarField low={low} reduced={reduced} />
        {spaceTime && <SpacetimeField low={low} reduced={reduced} />}
        {/* Axis-only ambient: time axis, era bands, empty-year nebula, branch
            trails — their positions are baked in axis space. Galaxy mode swaps
            in the spiral arm + galactic core instead. */}
        {!isGalaxy && <>{!replayActive && <BranchTrails locale={locale} />}</>}
        {isGalaxy && (
          <>
            <GalaxyCore />
            {!spaceTime && <GalaxySpiralArm />}
          </>
        )}
        <LifeThread reduced={reduced} />
        <CityNodes
          locale={locale}
          lightweight={low}
          nodes={visibleNodes}
          reduced={reduced}
        />
        {!replayActive && isGalaxy && <EraThreads nodes={visibleNodes} />}
        <SceneCaptions nodes={visibleNodes} locale={locale} />
        {!replayActive && <ConnectionTrails visibleNodes={visibleNodes} />}
      </Suspense>

      <RenderPolicy
        reduced={reduced}
        flying={isFlyingOver}
        overviewNodes={overviewNodes}
      />
      <PlanetTour nodes={visibleNodes} reduced={reduced} />
      <FlyoverCamera />
      <CameraAnimator />
      {isEmotionalTerrainVisible && !isGalaxy && (
        <EmotionalTerrain nodes={visibleNodes} />
      )}

      {/* Target Y=38 = mid-life (Y range is [18,58], mid = 38) */}
      <OrbitControls
        makeDefault
        enabled={!isFlyingOver}
        onStart={() => setOrbiting(false)}
        enableRotate={isGalaxy}
        mouseButtons={{
          LEFT: isGalaxy ? THREE.MOUSE.ROTATE : THREE.MOUSE.PAN,
          MIDDLE: THREE.MOUSE.DOLLY,
          RIGHT: THREE.MOUSE.PAN,
        }}
        touches={{
          ONE: isGalaxy ? THREE.TOUCH.ROTATE : THREE.TOUCH.PAN,
          TWO: THREE.TOUCH.DOLLY_PAN,
        }}
        enableDamping
        dampingFactor={0.05}
        minDistance={3}
        maxDistance={220}
        target={[0, 52, 0]}
      />
    </Canvas>
  );
}
