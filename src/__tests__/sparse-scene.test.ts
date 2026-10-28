import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { lifeThreadCurve } from "@/lib/lifeThreadCurve";
import { nodeScenePosition } from "@/lib/scenePositions";
import {
  storyComposition,
  storyFutureOrbit,
  storyCapsuleAngle,
  storyOrbitPoint,
  storyCamera,
} from "@/lib/storyScene";
import { starterMap } from "@/lib/starterMap";
const base = starterMap(
  { birthYear: 1995, birthCity: "武汉", currentCity: "武汉" },
  "zh",
).nodes[0];
const frame = { width: 393, height: 772 };
const pair = [
  { ...base, id: "birth-wuhan" },
  { ...base, id: "college-harbin", title: "1995年上大学", city: "哈尔滨" },
];
describe("sparse mobile universe", () => {
  it("keeps two same-year memories close enough to read as a shared period", () => {
    const points = pair.map((n) =>
      nodeScenePosition(n, "axis", 1995, 30, 114, pair, frame),
    );
    expect(Math.abs(points[0][1] - points[1][1])).toBeLessThan(25);
    expect(Math.abs(points[0][0] - points[1][0])).toBeGreaterThan(7);
  });
  it("renders a short curved link for two memories, with exact endpoints and no fake nodes", () => {
    const start = new THREE.Vector3(6, 65, 0),
      end = new THREE.Vector3(-6, 81, 0.3);
    const curve = lifeThreadCurve([start, end], "axis")!;
    expect(curve.getPoint(0).distanceTo(start)).toBeLessThan(1e-8);
    expect(curve.getPoint(1).distanceTo(end)).toBeLessThan(1e-8);
    const midpoint = curve.getPoint(0.5);
    const onChord = new THREE.Line3(start, end).closestPointToPoint(
      midpoint,
      true,
      new THREE.Vector3(),
    );
    expect(midpoint.distanceTo(onChord)).toBeGreaterThan(1.5);
    expect(lifeThreadCurve([start], "axis")).toBeNull();
  });
  it("grounds the future capsule on its own orbit while retaining its date", () => {
    const capsule = {
      ...base,
      id: "future-capsule",
      capsule: true,
      year: 2031,
      capsuleUnlockYear: 2031,
    };
    const nodes = [...pair, capsule],
      before = JSON.stringify(nodes);
    const point = nodeScenePosition(
      capsule,
      "axis",
      1995,
      30,
      114,
      nodes,
      frame,
    );
    const c = storyComposition(nodes, frame),
      orbit = storyFutureOrbit(nodes, frame);
    const route = Array.from({ length: 97 }, (_, i) =>
      storyOrbitPoint(
        orbit,
        Math.PI * 0.12 + (Math.PI * 0.56 * i) / 96,
        c.centerY,
      ),
    );
    expect(
      Math.min(
        ...route.map((p) => Math.hypot(...p.map((v, i) => v - point[i]))),
      ),
    ).toBeLessThan(0.35);
    expect(point).toEqual(
      storyOrbitPoint(orbit, storyCapsuleAngle(0, 1), c.centerY),
    );
    expect(JSON.stringify(nodes)).toBe(before);
    const camera = storyCamera(nodes, frame);
    expect(camera.distance).toBeGreaterThan(30);
    expect(Number.isFinite(camera.pixelsToWorld)).toBe(true);
  });
});
