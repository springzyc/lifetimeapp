"use client";
import { useReplayStore } from "@/store/useReplayStore";
import { replayMemories } from "@/lib/lifeReplay";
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
  const chapters = useMemo(
    () =>
      new Map(
        personalChapters(allNodes, size.width < 768).map((c) => [
          c.node.id,
          c.ids,
        ]),
      ),
    [allNodes, size.width],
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
    const count = chapters.get(n.id)?.length ?? 1;
    if (count > 1 && !replayActive)
      return `${chapterRanges.get(n.id)} · ${count} ${locale === "en" ? "memories ↗" : "段记忆 ↗"}`;
    return `${n.year} · ${memorySource(n) === "era" ? (locale === "en" ? "Era context" : "时代背景") : locale === "en" ? n.cityEn || n.city : n.city}`;
  };
  const selectNode = useLifeMapStore((s) => s.setSelectedNode);
  const viewMode = useLifeMapStore((s) => s.viewMode);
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
    const count = size.width < 768 ? 10 : 14;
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
      .slice(0, size.width < 768 ? 2 : 3);
    const current = replayActive ? replayHighlight : null;
    const focused = [current, selected, touring, hovered]
      .map((id) => nodes.find((n) => n.id === id))
      .filter(
        (n): n is EraNode =>
          !!n && (!replayActive || (isPersonalMemory(n) && n.year <= cursor)),
      );
    return [
      ...new Map([...focused, ...key, ...era].map((n) => [n.id, n])).values(),
    ];
  }, [
    nodes,
    selected,
    touring,
    hovered,
    size.width,
    replayActive,
    replayHighlight,
    cursor,
  ]);
  const captionWidth = (n: EraNode) => {
    const title = locale === "en" ? n.titleEn || n.title : n.title;
    const sub = subtitle(n);
    const measure = (s: string, pixels: number) =>
      [...s].reduce(
        (sum, c) => sum + (c.charCodeAt(0) > 255 ? pixels : pixels * 0.55),
        0,
      );
    return Math.min(
      size.width < 768 ? 144 : 188,
      Math.max(86, measure(title, 13) + 12, measure(sub, 10) + 12),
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
    const anchors = candidates.flatMap((n) => {
      const p = obstacles.find((p) => p.id === n.id);
      return p ? [{ ...p, labelWidth: captionWidth(n) }] : [];
    });
    const placed = placeSceneLabels(
      anchors,
      obstacles,
      size.width,
      size.height,
      {
        top: 74,
        bottom: replayActive
          ? 150
          : touring
            ? immersive
              ? 120
              : 180
            : immersive
              ? 24
              : 84,
      },
    );
    for (const [id, element] of elements.current) {
      const p = placed.find((p) => p.id === id);
      element.style.visibility = p ? "visible" : "hidden";
      const anchor = obstacles.find((a) => a.id === id);
      if (anchor) {
        element.dataset.starX = String(anchor.x);
        element.dataset.starY = String(anchor.y);
        element.dataset.starRadius = String(anchor.radius);
      }
      if (p)
        element.style.transform = `translate3d(${Math.round(p.x)}px, ${Math.round(p.y)}px, 0)`;
    }
  });
  return (
    <Html
      position={[0, viewMode === "galaxy" ? 40 : 57, 0]}
      calculatePosition={() => [0, 0]}
      zIndexRange={[3, 0]}
      style={{ pointerEvents: "none", width: size.width, height: size.height }}
    >
      {candidates.map((n) => (
        <button
          type="button"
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
          className={`constellation-caption ${memorySource(n) === "era" ? "is-era" : ""}`}
          data-node-id={n.id}
          data-chapter-size={chapters.get(n.id)?.length ?? 1}
          style={{ visibility: "hidden", width: captionWidth(n) }}
        >
          <strong>{locale === "en" ? n.titleEn || n.title : n.title}</strong>
          <span>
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
