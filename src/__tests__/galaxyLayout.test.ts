import { describe, it, expect } from 'vitest';
import {
  inferBirthYear,
  galaxyPosition,
  spiralPoints,
  galaxyLifespan,
  GALAXY_PLANE_Y,
} from '@/lib/galaxyLayout';

const CURRENT_YEAR = new Date().getFullYear();

describe('inferBirthYear', () => {
  it('derives birth year from year - userAge', () => {
    const nodes = [
      { year: 2010, userAge: 15 },
      { year: 2020, userAge: 25 },
    ];
    expect(inferBirthYear(nodes)).toBe(1995);
  });

  it('ignores insane values and falls back for empty input', () => {
    expect(inferBirthYear([])).toBe(CURRENT_YEAR - 25);
    expect(inferBirthYear([{ year: 2020, userAge: 500 }])).toBe(CURRENT_YEAR - 25);
  });
});

describe('galaxyPosition', () => {
  const birthYear = 1995;
  const node = { year: 2015, lat: 30.25, lng: 120.17 };

  it('is deterministic', () => {
    expect(galaxyPosition(node, birthYear)).toEqual(galaxyPosition(node, birthYear));
  });

  it('stays near the galactic disc plane', () => {
    const [, y] = galaxyPosition(node, birthYear);
    expect(Math.abs(y - GALAXY_PLANE_Y)).toBeLessThan(3);
  });

  it('radius grows with years since birth', () => {
    const early = galaxyPosition({ ...node, year: 1996 }, birthYear);
    const late = galaxyPosition({ ...node, year: CURRENT_YEAR }, birthYear);
    const r = (p: [number, number, number]) => Math.hypot(p[0], p[2]);
    expect(r(late)).toBeGreaterThan(r(early));
  });

  it('places future nodes beyond the current-year radius', () => {
    const now = galaxyPosition({ ...node, year: CURRENT_YEAR }, birthYear);
    const future = galaxyPosition({ ...node, year: CURRENT_YEAR + 10 }, birthYear);
    const r = (p: [number, number, number]) => Math.hypot(p[0], p[2]);
    expect(r(future)).toBeGreaterThan(r(now));
  });

  it('separates same-year nodes from different cities', () => {
    const a = galaxyPosition({ year: 2015, lat: 30.25, lng: 120.17 }, birthYear);
    const b = galaxyPosition({ year: 2015, lat: 39.9, lng: 116.4 }, birthYear);
    const dist = Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
    expect(dist).toBeGreaterThan(0.1);
  });
});

describe('spiralPoints', () => {
  it('returns segments+1 points on the disc plane', () => {
    const pts = spiralPoints(1995, 0, galaxyLifespan(1995), 100);
    expect(pts).toHaveLength(101);
    for (const [, y] of pts) expect(y).toBe(GALAXY_PLANE_Y);
  });

  it('spirals monotonically outward', () => {
    const pts = spiralPoints(1995, 0, galaxyLifespan(1995), 50);
    const radii = pts.map(([x, , z]) => Math.hypot(x, z));
    for (let i = 1; i < radii.length; i++) {
      expect(radii[i]).toBeGreaterThan(radii[i - 1]);
    }
  });
});
