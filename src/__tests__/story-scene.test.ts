import { describe, expect, it } from "vitest";
import { starterMap } from "@/lib/starterMap";
import { nodeScenePosition, branchSceneView } from "@/lib/scenePositions";
import {
  personalChapters,
  selectSceneNodes,
  nodeDisplayRadius,
} from "@/lib/scenePresentation";
import { storyCamera } from "@/lib/storyScene";
import { placeSceneLabels } from "@/lib/sceneLabels";
const base = starterMap(
  { birthYear: 1995, birthCity: "杭州", currentCity: "上海" },
  "zh",
).nodes[0];
const years = [
  1995, 2003, 2008, 2011, 2013, 2015, 2016, 2019, 2020, 2022, 2026,
];
const memories = years.map((year, i) => ({
  ...base,
  id: `story-${i}`,
  year,
  userAge: year - 1995,
  importance: 7,
}));
const contexts = Array.from({ length: 80 }, (_, i) => ({
  ...base,
  id: `context-${i}`,
  source: "era" as const,
  year: 1995 + (i % 31),
  userAge: i % 31,
}));
const frame = { width: 390, height: 844 };
const position = (i: number, nodes = memories, viewport = frame) =>
  nodeScenePosition(memories[i], "axis", 1995, 30, 120, nodes, viewport);

describe("story scene composition", () => {
  it("forms a chronological S with open space around the middle of the page across portrait and desktop sizes", () => {
    for (const viewport of [
      frame,
      { width: 578, height: 775 },
      { width: 1150, height: 1300 },
      { width: 1440, height: 960 },
    ]) {
      const points = memories.map((_, i) => position(i, memories, viewport));
      expect(points[0][0]).toBeLessThan(0);
      expect(points[2][0]).toBeGreaterThan(0);
      expect(points[6][0]).toBeLessThan(0);
      expect(points.at(-1)![0]).toBeGreaterThan(0);
      expect(points.map((p) => p[1])).toEqual(
        points.map((p) => p[1]).sort((a, b) => a - b),
      );
      expect(points.at(-1)![1] - points[0][1]).toBeGreaterThan(60);
      for (let i = 1; i < points.length; i++)
        expect(points[i][1] - points[i - 1][1]).toBeGreaterThan(5);
    }
  });
  it("does not move personal planets when era context, array order or prose changes", () => {
    const complete = [...memories, ...contexts],
      saved = JSON.stringify(complete);
    for (let i = 0; i < memories.length; i++) {
      expect(position(i, complete)).toEqual(position(i));
      expect(position(i, [...complete].reverse())).toEqual(position(i));
      const edited = complete.map((n) => ({
        ...n,
        title: "编辑后的标题",
        description: "补写的原文",
        city: "武汉",
      }));
      expect(
        nodeScenePosition(edited[i], "axis", 1995, 30, 120, edited, frame),
      ).toEqual(position(i));
    }
    expect(JSON.stringify(complete)).toBe(saved);
    const shownContexts = selectSceneNodes(
      complete,
      "expanded",
      true,
      null,
      frame,
    ).filter((n) => n.source === "era");
    const camera = storyCamera(complete, frame);
    const projected = (p: number[]) => {
      const scale = camera.distance / (camera.distance - p[2]);
      return [p[0] * scale, camera.centerY + (p[1] - camera.centerY) * scale];
    };
    const personalPoints = memories.map((_, i) => projected(position(i)));
    const contextPoints = shownContexts.map((node) =>
      nodeScenePosition(node, "axis", 1995, 30, 120, complete, frame),
    );
    for (const p of contextPoints) {
      expect(p[2]).toBeLessThan(-5);
      const q = projected(p);
      expect(
        Math.min(
          ...personalPoints.map((r) => Math.hypot(q[0] - r[0], q[1] - r[1])),
        ),
      ).toBeGreaterThan(3);
    }
    expect(
      new Set(contextPoints.map((p) => Math.floor(p[0] / 2.5))).size,
    ).toBeGreaterThanOrEqual(6);
  });
  it("retains the independent 3D galaxy and attaches branch anchors to the actual story position", () => {
    expect(
      nodeScenePosition(memories[3], "galaxy", 1995, 30, 120, memories, frame),
    ).toEqual(
      nodeScenePosition(memories[3], "galaxy", 1995, 30, 120, memories),
    );
    const branch = {
      id: "branch",
      type: "parallel" as const,
      title: "另一条路",
      titleEn: "Alternative",
      hypothesis: "fixture",
      anchorNodeId: memories[3].id,
      anchorPosition: [0, 50, 0] as [number, number, number],
      nodes: [],
      isVisible: true,
      createdAt: 0,
    };
    expect(
      branchSceneView(branch, memories[3], 1995, 30, 120, memories, frame)
        .anchorPosition,
    ).toEqual(position(3));
  });
  it("keeps future capsules outside the personal thread and separates coeval capsules", () => {
    const capsules = ["future-a", "future-b"].map((id) => ({
      ...base,
      id,
      capsule: true,
      year: 2031,
    }));
    const nodes = [...memories, ...capsules];
    const a = nodeScenePosition(
        capsules[0],
        "axis",
        1995,
        30,
        120,
        nodes,
        frame,
      ),
      b = nodeScenePosition(capsules[1], "axis", 1995, 30, 120, nodes, frame);
    expect(a[0]).toBeGreaterThan(
      Math.max(...memories.map((_, i) => position(i)[0])) + 2,
    );
    expect(Math.hypot(...a.map((v, i) => v - b[i]))).toBeGreaterThan(10);
  });
  it("handles empty and single-memory scenes without generating personal events", () => {
    expect(personalChapters(contexts, true, frame)).toEqual([]);
    expect(
      nodeScenePosition(base, "axis", 1995, 30, 120, [base], frame).every(
        Number.isFinite,
      ),
    ).toBe(true);
  });
  it("uses the viewport to budget large collections, while retaining every record and revealing a chosen result", () => {
    const nodes = Array.from({ length: 100 }, (_, i) => ({
      ...base,
      id: `dense-${i}`,
      year: 1995 + Math.floor(i / 4),
      importance: i % 10,
    }));
    for (const [viewport, narrow, count] of [
      [frame, true, 12],
      [{ width: 578, height: 775 }, true, 11],
      [{ width: 1440, height: 960 }, false, 14],
    ] as const) {
      const chapters = personalChapters(nodes, narrow, viewport);
      expect(chapters).toHaveLength(count);
      expect(chapters.flatMap((c) => c.ids).sort()).toEqual(
        nodes.map((n) => n.id).sort(),
      );
      const hidden = nodes.find(
        (n) => !chapters.some((c) => c.node.id === n.id),
      )!;
      expect(
        selectSceneNodes(nodes, "curated", narrow, hidden.id, viewport),
      ).toContain(hidden);
    }
  });
  it("gives important personal spheres a clear size advantage while keeping small screens usable", () => {
    const radius = (importance: number, personal: boolean, height = 844) =>
      nodeDisplayRadius(1, 100, 55, height, personal, {
        width: 390,
        height,
        importance,
      });
    const pixels = (r: number, height = 844) =>
      (r * height) / (200 * Math.tan((55 * Math.PI) / 360));
    expect(pixels(radius(10, true))).toBeGreaterThan(pixels(radius(4, true)));
    expect(pixels(radius(10, true))).toBeGreaterThanOrEqual(25);
    expect(pixels(radius(10, true))).toBeGreaterThan(
      pixels(radius(10, false)) * 2,
    );
    expect(pixels(radius(4, true, 700), 700)).toBeGreaterThanOrEqual(18 - 1e-8);
  });
  it("places labels toward the open center with the correct text alignment", () => {
    const anchors = [
      {
        id: "left",
        x: 100,
        y: 150,
        radius: 20,
        labelWidth: 130,
        labelHeight: 32,
        preferredSide: "right" as const,
      },
      {
        id: "right",
        x: 480,
        y: 250,
        radius: 20,
        labelWidth: 130,
        labelHeight: 32,
        preferredSide: "left" as const,
      },
    ];
    const labels = placeSceneLabels(anchors, anchors, 578, 775);
    expect(labels).toHaveLength(2);
    expect(labels[0]).toMatchObject({ id: "left", align: "left" });
    expect(labels[0].x).toBeGreaterThan(120);
    expect(labels[1]).toMatchObject({ id: "right", align: "right" });
    expect(labels[1].x + labels[1].width).toBeLessThan(460);
  });
});
