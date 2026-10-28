import * as THREE from "three";

/** Shared by the rendered thread and its geometry regression tests. */
export function lifeThreadCurve(
  points: THREE.Vector3[],
  mode: string,
): THREE.Curve<THREE.Vector3> | null {
  if (points.length < 2) return null;
  if (mode === "axis" && points.length === 2) {
    const [start, end] = points;
    const chord = end.clone().sub(start);
    const normal = new THREE.Vector3(chord.y, -chord.x, 0).normalize();
    const control = start
      .clone()
      .lerp(end, 0.5)
      .addScaledVector(
        normal,
        Math.min(4.2, Math.max(2, chord.length() * 0.22)),
      );
    return new THREE.QuadraticBezierCurve3(start, control, end);
  }
  return new THREE.CatmullRomCurve3(points, false, "centripetal");
}
