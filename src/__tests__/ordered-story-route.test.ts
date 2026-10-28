import { describe, expect, it } from "vitest";
import { starterMap } from "@/lib/starterMap";
import { selectSceneNodes } from "@/lib/scenePresentation";
import { nodeScenePosition } from "@/lib/scenePositions";
import { storyRoute, storyCamera, storyPlanetPixels } from "@/lib/storyScene";
import { isPersonalMemory } from "@/lib/memories";
import * as THREE from "three";
import { contextOrbit } from "@/lib/spatialContext";

const base = starterMap(
  { birthYear: 1995, birthCity: "武汉", currentCity: "武汉" },
  "zh",
).nodes[0];
const personal = [
  { ...base, id: "birth", title: "出生在武汉", year: 1995 },
  { ...base, id: "college", title: "1995年上大学", year: 1995, city: "哈尔滨" },
];
const era = Array.from({ length: 40 }, (_, i) => ({
  ...base,
  id: `era-${i}`,
  source: "era" as const,
  year: 1996 + (i % 30),
  importance: 3 + (i % 6),
}));
const capsule = {
  ...base,
  id: "future",
  year: 2031,
  capsule: true,
  capsuleUnlockYear: 2031,
};
const nodes = [...personal, ...era, capsule];
const frame = { width: 393, height: 772 };

describe("ordered story route", () => {
  it("turns the route horizontally on a short landscape screen", () => {
    const viewport = { width: 740, height: 360 };
    const visible = selectSceneNodes(nodes, "curated", true, null, viewport);
    const routeFrame = { ...viewport, routeIds: visible.map((n) => n.id) };
    const route = storyRoute(nodes, routeFrame),
      camera = storyCamera(nodes, routeFrame);
    const points = route.entries.map((e) => route.curve.getPoint(e.progress));
    for (let i = 1; i < points.length; i++)
      expect(points[i].x).toBeGreaterThan(points[i - 1].x);
    for (const p of points) {
      const y = 180 - (p.y - camera.centerY) / camera.pixelsToWorld;
      expect(y).toBeGreaterThan(85);
      expect(y).toBeLessThan(265);
    }
  });
  it("orders the junctions chronologically while allowing era planets to leave the spine", () => {
    const visible = selectSceneNodes(nodes, "curated", true, null, frame);
    const routeFrame = { ...frame, routeIds: visible.map((n) => n.id) };
    const ordered = [...visible].sort(
      (a, b) => a.year - b.year || a.id.localeCompare(b.id),
    );
    const route = storyRoute(nodes, routeFrame);
    const points = ordered.map((n) =>
      route.entries.find((e) => e.node.id === n.id)!.anchor.toArray(),
    );
    for (let i = 1; i < points.length; i++)
      expect(points[i][1], ordered[i].id).toBeGreaterThan(points[i - 1][1]);
    expect(JSON.stringify(nodes)).toBe(
      JSON.stringify([...personal, ...era, capsule]),
    );
  });
  it("connects offset era worlds with smooth branches and continues into the future", () => {
    const visible = selectSceneNodes(nodes, "curated", true, null, frame);
    const routeFrame = { ...frame, routeIds: visible.map((n) => n.id) };
    const route = storyRoute(nodes, routeFrame);
    expect(route.entries).toHaveLength(13);
    for (const e of route.entries) {
      expect(
        route.curve.getPoint(e.progress).distanceTo(e.anchor),
      ).toBeLessThan(1e-7);
      expect(
        new THREE.Vector3(
          ...nodeScenePosition(
            e.node,
            "axis",
            1995,
            30,
            114,
            nodes,
            routeFrame,
          ),
        ).distanceTo(e.position),
      ).toBeLessThan(1e-7);
      if (e.node.source === "era") {
        expect(e.position.distanceTo(e.anchor)).toBeGreaterThan(1);
        const branch = contextOrbit(e, route.curve);
        expect(branch.getPoint(0).distanceTo(e.anchor)).toBeLessThan(1e-7);
        expect(branch.getPoint(1).distanceTo(e.position)).toBeLessThan(1e-7);
        expect(
          branch.getTangent(0).dot(route.curve.getTangent(e.progress)),
        ).toBeGreaterThan(0.99);
      }
    }
    for (let i = 1; i < 500; i++) {
      expect(
        route.curve
          .getTangent((i - 1) / 500)
          .dot(route.curve.getTangent(i / 500)),
      ).toBeGreaterThan(0.995);
      expect(route.curve.getPoint(i / 500).y).toBeGreaterThan(
        route.curve.getPoint((i - 1) / 500).y,
      );
    }
    expect(route.entries.at(-1)?.node.id).toBe("future");
    expect(route.futureStart).toBe(route.entries.at(-2)?.progress);
    expect(route.futureStart).toBeLessThan(1);
  });
  it("leaves visible room between adjacent sphere silhouettes on the phone", () => {
    const visible = selectSceneNodes(nodes, "curated", true, null, frame);
    const routeFrame = { ...frame, routeIds: visible.map((n) => n.id) };
    const route = storyRoute(nodes, routeFrame),
      camera = storyCamera(nodes, routeFrame);
    const projected = (p: THREE.Vector3) => {
      const scale =
        camera.distance / (camera.distance - p.z) / camera.pixelsToWorld;
      return new THREE.Vector2(p.x * scale, (p.y - camera.centerY) * scale);
    };
    for (let i = 1; i < route.entries.length; i++) {
      const a = route.entries[i - 1],
        b = route.entries[i];
      const radius = (n: typeof base) =>
        storyPlanetPixels(
          n.importance,
          frame.width,
          isPersonalMemory(n) || !!n.capsule,
          frame.height,
          2,
        );
      expect(
        projected(a.position).distanceTo(projected(b.position)),
        b.node.id,
      ).toBeGreaterThan(radius(a.node) + radius(b.node) + 3);
    }
  });
  it("keeps the overview fixed while revealing a hidden search result and leaves all record values intact", () => {
    const visible = selectSceneNodes(nodes, "curated", true, null, frame);
    const routeFrame = { ...frame, routeIds: visible.map((n) => n.id) };
    const before = JSON.stringify(nodes),
      route = storyRoute(nodes, routeFrame);
    const hidden = era.find((n) => !routeFrame.routeIds.includes(n.id))!;
    expect(
      nodeScenePosition(hidden, "axis", 1995, 30, 114, nodes, routeFrame).every(
        Number.isFinite,
      ),
    ).toBe(true);
    for (const e of route.entries)
      expect(
        nodeScenePosition(
          e.node,
          "axis",
          1995,
          30,
          114,
          [...nodes].reverse(),
          routeFrame,
        ),
      ).toEqual(
        nodeScenePosition(e.node, "axis", 1995, 30, 114, nodes, routeFrame),
      );
    expect(JSON.stringify(nodes)).toBe(before);
  });
});
