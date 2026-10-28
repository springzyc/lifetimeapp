import { describe, it, expect } from "vitest";
import { placeSceneLabels, type SceneAnchor } from "@/lib/sceneLabels";
const anchors: SceneAnchor[] = Array.from({ length: 8 }, (_, i) => ({
  id: String(i),
  x: 48 + (i % 3) * 105,
  y: 65 + Math.floor(i / 3) * 130,
  radius: 12,
}));
describe("constellation label placement", () => {
  it("makes a small vertical adjustment before abandoning the inward label lane", () => {
    const anchor = {
      id: "memory",
      x: 100,
      y: 150,
      radius: 20,
      labelWidth: 130,
      labelHeight: 32,
      preferredSide: "right" as const,
    };
    const nearby = { id: "next", x: 220, y: 180, radius: 12 };
    const label = placeSceneLabels([anchor], [anchor, nearby], 390, 600)[0];
    expect(label.align).toBe("left");
    expect(label.x).toBeGreaterThan(120);
    expect(label.y).toBeLessThan(134);
    expect(Math.abs(label.y + 16 - anchor.y)).toBeLessThanOrEqual(14);
  });
  it("keeps labels in the screen and away from other labels and stars", () => {
    const placed = placeSceneLabels(anchors, anchors, 390, 600);
    expect(placed.length).toBeGreaterThan(3);
    for (const a of placed) {
      expect(a.x).toBeGreaterThanOrEqual(10);
      expect(a.y).toBeGreaterThanOrEqual(12);
      expect(a.x + a.width).toBeLessThanOrEqual(380);
      expect(a.y + a.height).toBeLessThanOrEqual(588);
      for (const b of placed.filter((b) => b.id !== a.id))
        expect(
          a.x + a.width <= b.x ||
            b.x + b.width <= a.x ||
            a.y + a.height <= b.y ||
            b.y + b.height <= a.y,
        ).toBe(true);
      for (const p of anchors)
        expect(
          a.x + a.width <= p.x - p.radius ||
            a.x >= p.x + p.radius ||
            a.y + a.height <= p.y - p.radius ||
            a.y >= p.y + p.radius,
        ).toBe(true);
    }
  });
  it("omits offscreen and overcrowded captions without moving the underlying stars", () => {
    const data = [
      { id: "offscreen", x: -10, y: 20, radius: 12 },
      ...Array.from({ length: 20 }, (_, i) => ({
        id: String(i),
        x: 180,
        y: 200,
        radius: 12,
      })),
    ];
    const original = JSON.stringify(data),
      placed = placeSceneLabels(data, data, 390, 600);
    expect(placed.some((p) => p.id === "offscreen")).toBe(false);
    expect(placed.length).toBeLessThan(20);
    expect(JSON.stringify(data)).toBe(original);
  });
  it("keeps context text off the personal route without suppressing the personal caption", () => {
    const route = { x: 180, y: 200, radius: 4 };
    const personal = {
      id: "memory",
      x: 100,
      y: 200,
      radius: 20,
      labelWidth: 100,
    };
    const context = {
      id: "era",
      x: 100,
      y: 200,
      radius: 6,
      labelWidth: 100,
      labelObstacles: [route],
    };
    const primary = placeSceneLabels([personal], [personal], 390, 600)[0];
    const secondary = placeSceneLabels([context], [context], 390, 600)[0];
    expect(primary.y).toBe(179);
    expect(secondary).toBeDefined();
    expect(
      secondary.y + secondary.height < route.y || secondary.y > route.y,
    ).toBe(true);
  });
});
