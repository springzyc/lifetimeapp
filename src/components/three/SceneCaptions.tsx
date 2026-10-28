"use client";
import { useReplayStore } from "@/store/useReplayStore";
import { replayMemories } from "@/lib/lifeReplay";
import { storyComposition, storyTypography } from "@/lib/storyScene";
import { personalChapters } from "@/lib/scenePresentation";
import { planetAppearance } from "@/lib/planetAppearance";
import { useMemo, useRef } from "react";
import { Html } from "@react-three/drei";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import type { EraNode } from "@/types/node";
import { isPersonalMemory, memorySource } from "@/lib/memories";
import { placeSceneLabels, type SceneAnchor } from "@/lib/sceneLabels";
import { useDisplayStore } from "@/store/useDisplayStore";
import { useLifeMapStore } from "@/store/useLifeMapStore";

export function SceneCaptions({
  nodes,
  locale,
}: {
  nodes: EraNode[];
  locale: string;
}) {
  const { size, scene, camera } = useThree();
  const allNodes = useLifeMapStore((s) => s.nodes);
  const composition = useMemo(
    () => storyComposition(allNodes, size),
    [allNodes, size.width, size.height],
  );
  const chapters = useMemo(
    () =>
      new Map(
        personalChapters(allNodes, size.width < 768, {
          width: size.width,
          height: size.height,
        }).map((c) => [c.node.id, c.ids]),
      ),
    [allNodes, size.width, size.height],
  );
  const chapterRanges = useMemo(() => {
    const years = new Map(allNodes.map((n) => [n.id, n.year]));
    return new Map(
      [...chapters].map(([id, ids]) => {
        const from = Math.min(...ids.map((id) => years.get(id)!)),
          to = Math.max(...ids.map((id) => years.get(id)!));
        return [id, from === to ? String(from) : `${from}–${to}`];
      }),
    );
  }, [allNodes, chapters]);
  const subtitle = (n: EraNode) => {
    if (n.capsule) {
      const year = n.capsuleUnlockYear ?? n.year;
      const title = locale === "en" ? n.titleEn || n.title : n.title;
      return title.includes(String(year))
        ? `${locale === "en" ? "For your future self" : "写给未来"}${n.city ? ` · ${locale === "en" ? n.cityEn || n.city : n.city}` : ""}`
        : `${year} · ${locale === "en" ? "For your future self" : "写给未来"}`;
    }
    const count = chapters.get(n.id)?.length ?? 1;
    if (count > 1 && !replayActive)
      return `${chapterRanges.get(n.id)} · ${count} ${locale === "en" ? "memories ↗" : "段记忆 ↗"}`;
    return `${n.year} · ${memorySource(n) === "era" ? (locale === "en" ? "Era context" : "时代背景") : locale === "en" ? n.cityEn || n.city : n.city}`;
  };
  const selectNode = useLifeMapStore((s) => s.setSelectedNode);
  const viewMode = useLifeMapStore((s) => s.viewMode);
  const typography =
    viewMode === "axis"
      ? storyTypography(size.width, size.height)
      : { title: 13, subtitle: 10, height: 42, leading: 1.45 };
  const selected = useLifeMapStore((s) => s.selectedNodeId);
  const replayActive = useReplayStore((s) => s.active);
  const replayHighlight = useReplayStore((s) => s.highlightId);
  const cursor = useReplayStore((s) => Math.floor(s.timeCursorYear));
  const immersive = useDisplayStore((s) => s.immersive);
  const touring = useDisplayStore((s) => s.tourNodeId);
  const hovered = useLifeMapStore((s) => s.hoveredNodeId);
  const elements = useRef(new Map<string, HTMLButtonElement>());
  const point = useMemo(() => new THREE.Vector3(), []);
  const viewPoint = useMemo(() => new THREE.Vector3(), []);
  const scale = useMemo(() => new THREE.Vector3(), []);
  const candidates = useMemo(() => {
    const personal = (
      replayActive
        ? replayMemories(nodes).filter((n) => n.year <= cursor)
        : nodes.filter(isPersonalMemory)
    ).sort((a, b) => a.year - b.year || a.id.localeCompare(b.id));
    const count = size.width < 768 ? 12 : 18;
    const key =
      personal.length <= count
        ? personal
        : Array.from(
            { length: count },
            (_, i) =>
              personal[Math.round((i * (personal.length - 1)) / (count - 1))],
          );
    const era = nodes
      .filter((n) => !replayActive && memorySource(n) === "era")
      .sort((a, b) => b.importance - a.importance || a.year - b.year)
      .slice(
        0,
        viewMode === "axis"
          ? composition.sparse
            ? nodes.length
            : 0
          : size.width < 768
            ? 2
            : 3,
      );
    const capsules = nodes
      .filter((n) => n.capsule && !replayActive)
      .slice(0, 3);
    const current = replayActive ? replayHighlight : null;
    const focused = [current, selected, touring, hovered]
      .map((id) => nodes.find((n) => n.id === id))
      .filter(
        (n): n is EraNode =>
          !!n && (!replayActive || (isPersonalMemory(n) && n.year <= cursor)),
      );
    return [
      ...new Map(
        [
          ...focused,
          ...key.filter(
            (n) =>
              personal.length <= 3 ||
              n.importance >= 5 ||
              n.id === personal[0]?.id ||
              n.id === personal.at(-1)?.id,
          ),
          ...capsules,
          ...era,
        ].map((n) => [n.id, n]),
      ).values(),
    ];
  }, [
    nodes,
    selected,
    touring,
    hovered,
    size.width,
    viewMode,
    composition.sparse,
    replayActive,
    replayHighlight,
    cursor,
  ]);
  const focused = (id: string) =>
    id === selected || id === touring || id === hovered;
  const captionType = (n: EraNode) =>
    viewMode === "axis" && memorySource(n) === "era" && !focused(n.id)
      ? {
          title: typography.title - 2,
          subtitle: typography.subtitle - 1,
          height: typography.height - 4,
          leading: 1.4,
        }
      : typography;
  const captionWidth = (n: EraNode) => {
    const type = captionType(n);
    const title = locale === "en" ? n.titleEn || n.title : n.title;
    const sub = subtitle(n);
    const measure = (s: string, pixels: number) =>
      [...s].reduce(
        (sum, c) => sum + (c.charCodeAt(0) > 255 ? pixels : pixels * 0.55),
        0,
      );
    return Math.min(
      viewMode === "axis"
        ? size.width < 768
          ? 182
          : 260
        : size.width < 768
          ? 144
          : 188,
      Math.max(
        86,
        measure(title, type.title) + 4,
        measure(sub, type.subtitle) + 4,
      ),
    );
  };
  useFrame(() => {
    const obstacles: SceneAnchor[] = [];
    for (const node of nodes) {
      const object = scene.getObjectByName(`memory-node:${node.id}`);
      if (!object || !object.visible) continue;
      const sphere = object.getObjectByName(`memory-sphere:${node.id}`);
      if (!sphere) continue;
      sphere.getWorldPosition(point);
      const depth = -viewPoint
        .copy(point)
        .applyMatrix4(camera.matrixWorldInverse).z;
      sphere.getWorldScale(scale);
      const projectedRadius =
        (scale.x * size.height) /
        (2 *
          Math.max(1, depth) *
          Math.tan(((camera as THREE.PerspectiveCamera).fov * Math.PI) / 360));
      point.project(camera);
      if (point.z < -1 || point.z > 1) continue;
      obstacles.push({
        id: node.id,
        x: ((point.x + 1) * size.width) / 2,
        y: ((1 - point.y) * size.height) / 2,
        radius: projectedRadius,
      });
    }
    const routeObstacles: { x: number; y: number; radius: number }[] = [];
    const curve = scene.getObjectByName("life-thread")?.userData.curve as
      THREE.Curve<THREE.Vector3> | undefined;
    if (viewMode === "axis" && !replayActive && curve) {
      for (let i = 0; i <= 48; i++) {
        curve.getPoint(i / 48, point).project(camera);
        if (point.z >= -1 && point.z <= 1)
          routeObstacles.push({
            x: ((point.x + 1) * size.width) / 2,
            y: ((1 - point.y) * size.height) / 2,
            radius: 3,
          });
      }
    }
    const anchors = candidates.flatMap((n) => {
      const p = obstacles.find((p) => p.id === n.id);
      return p
        ? [
            {
              ...p,
              labelWidth: captionWidth(n),
              labelHeight: captionType(n).height,
              labelObstacles:
                memorySource(n) === "era" ? routeObstacles : undefined,
              labelRadius:
                p.radius * (planetAppearance(n).ring ? 1.35 : 1) + 12,
              preferredSide:
                viewMode === "axis"
                  ? p.x < size.width / 2
                    ? ("right" as const)
                    : ("left" as const)
                  : undefined,
            },
          ]
        : [];
    });
    const placed = placeSceneLabels(
      anchors,
      obstacles,
      size.width,
      size.height,
      {
        top: 74,
        bottom: replayActive
          ? immersive
            ? 90
            : 150
          : touring
            ? immersive
              ? 120
              : 180
            : immersive
              ? 24
              : 84,
      },
    );
    if (viewMode === "axis" && composition.sparse) {
      const limit = size.width < 768 ? 1 : 2;
      let contexts = 0;
      for (let i = 0; i < placed.length; i++) {
        const node = nodes.find((n) => n.id === placed[i].id);
        if (node && memorySource(node) === "era" && ++contexts > limit) {
          placed.splice(i, 1);
          i--;
        }
      }
    }
    for (const [id, element] of elements.current) {
      const p = placed.find((p) => p.id === id);
      element.style.visibility = p ? "visible" : "hidden";
      const anchor = obstacles.find((a) => a.id === id);
      if (anchor) {
        element.dataset.starX = String(anchor.x);
        element.dataset.starY = String(anchor.y);
        element.dataset.starRadius = String(anchor.radius);
      }
      if (p) {
        element.style.textAlign = p.align;
        element.dataset.labelAlign = p.align;
        element.style.transform = `translate3d(${Math.round(p.x)}px, ${Math.round(p.y)}px, 0)`;
      }
    }
  });
  return (
    <Html
      position={[0, viewMode === "galaxy" ? 40 : 57, 0]}
      calculatePosition={() => [0, 0]}
      zIndexRange={[3, 0]}
      style={{ pointerEvents: "none", width: size.width, height: size.height }}
    >
      {nodes.map((n) => (
        <button
          type="button"
          tabIndex={
            candidates.some((candidate) => candidate.id === n.id) ? 0 : -1
          }
          onClick={() => {
            const replay = useReplayStore.getState();
            if (replay.active) replay.seek(n.year, n.id);
            else if ((chapters.get(n.id)?.length ?? 0) > 1)
              useDisplayStore.getState().setChapter(chapters.get(n.id)!);
            else selectNode(n.id);
          }}
          title={`${locale === "en" ? n.titleEn || n.title : n.title} · ${subtitle(n)}${planetAppearance(n).peopleCount ? (locale === "en" ? ` · ${planetAppearance(n).peopleCount} named people; up to 3 moons` : ` · 记录了 ${planetAppearance(n).peopleCount} 位同行者，最多展示 3 颗卫星`) : ""}`}
          key={n.id}
          ref={(element) => {
            if (element) elements.current.set(n.id, element);
            else elements.current.delete(n.id);
          }}
          className={`constellation-caption ${memorySource(n) === "era" ? "is-era" : ""} ${viewMode === "axis" ? "is-story" : ""} ${focused(n.id) ? "is-focused" : ""}`}
          data-node-id={n.id}
          data-chapter-size={chapters.get(n.id)?.length ?? 1}
          style={{
            visibility: "hidden",
            width: captionWidth(n),
            height: captionType(n).height,
            fontSize: captionType(n).title,
            lineHeight: captionType(n).leading,
          }}
        >
          <strong>{locale === "en" ? n.titleEn || n.title : n.title}</strong>
          <span style={{ fontSize: captionType(n).subtitle }}>
            {n.timePrecision === "unknown"
              ? locale === "en"
                ? "Date to add"
                : "时间待补充"
              : subtitle(n)}
          </span>
        </button>
      ))}
    </Html>
  );
}
