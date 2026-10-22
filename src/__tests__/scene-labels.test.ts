import { describe, it, expect } from "vitest";
import { placeSceneLabels, type SceneAnchor } from "@/lib/sceneLabels";
const anchors: SceneAnchor[] = Array.from({ length: 8 }, (_, i) => ({
  id: String(i),
  x: 48 + (i % 3) * 105,
  y: 65 + Math.floor(i / 3) * 130,
  radius: 12,
}));
describe("constellation label placement", () => {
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
});
