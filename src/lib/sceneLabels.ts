export interface SceneAnchor {
  id: string;
  x: number;
  y: number;
  radius: number;
  labelWidth?: number;
}
export interface SceneLabel {
  id: string;
  x: number;
  y: number;
  width: number;
  height: number;
}

/** Projected labels avoid both stars and previously placed labels as the camera turns. */
export function placeSceneLabels(
  anchors: SceneAnchor[],
  obstacles: SceneAnchor[],
  width: number,
  height: number,
  safeArea: { top: number; bottom: number } = { top: 12, bottom: 12 },
): SceneLabel[] {
  const result: SceneLabel[] = [];
  const h = 42,
    gap = 7;
  const intersects = (a: SceneLabel, b: SceneLabel) =>
    a.x < b.x + b.width + gap &&
    a.x + a.width + gap > b.x &&
    a.y < b.y + b.height + gap &&
    a.y + a.height + gap > b.y;
  for (const anchor of anchors) {
    const w = Math.min(
      anchor.labelWidth ?? (width < 768 ? 144 : 188),
      width - 20,
    );
    if (anchor.x < 0 || anchor.x > width || anchor.y < 0 || anchor.y > height)
      continue;
    const r = anchor.radius + 10;
    const positions = [
      [r, -h / 2],
      [-w - r, -h / 2],
      [-w / 2, -h - r],
      [-w / 2, r],
      [r, -h - r],
      [-w - r, r],
    ];
    for (const [dx, dy] of positions) {
      const label = {
        id: anchor.id,
        x: Math.max(10, Math.min(width - 10 - w, anchor.x + dx)),
        y: anchor.y + dy,
        width: w,
        height: h,
      };
      if (
        label.x < 10 ||
        label.y < safeArea.top ||
        label.x + w > width - 10 ||
        label.y + h > height - safeArea.bottom
      )
        continue;
      if (result.some((other) => intersects(label, other))) continue;
      if (
        obstacles.some((p) =>
          intersects(label, {
            id: p.id,
            x: p.x - p.radius,
            y: p.y - p.radius,
            width: p.radius * 2,
            height: p.radius * 2,
          }),
        )
      )
        continue;
      result.push(label);
      break;
    }
  }
  return result;
}
