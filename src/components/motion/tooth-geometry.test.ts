import { describe, expect, it } from "vitest";
import { buildSurface, DUST_LOOP, dustSpread, scatterOnSurface, toothDistance } from "./tooth-geometry";

describe("tooth geometry", () => {
  const mesh = buildSurface(toothDistance, [-1.4, -1.6, -0.9], [1.4, 1.6, 0.9], 0.07);

  it("builds a closed mesh: every edge is shared by exactly two triangles, in opposite directions", () => {
    const edges = new Map<string, number>();
    for (let i = 0; i < mesh.indices.length; i += 3) {
      const triangle = [mesh.indices[i], mesh.indices[i + 1], mesh.indices[i + 2]];
      for (let e = 0; e < 3; e++) {
        const key = `${triangle[e]}>${triangle[(e + 1) % 3]}`;
        edges.set(key, (edges.get(key) ?? 0) + 1);
      }
    }
    const unmatched = [...edges].filter(([key, count]) => edges.get(key.split(">").reverse().join(">")) !== count);
    expect(unmatched).toEqual([]);
  });

  it("faces outward (positive enclosed volume)", () => {
    const p = mesh.positions;
    let volume = 0;
    for (let i = 0; i < mesh.indices.length; i += 3) {
      const [a, b, c] = [mesh.indices[i] * 3, mesh.indices[i + 1] * 3, mesh.indices[i + 2] * 3];
      volume +=
        p[a] * (p[b + 1] * p[c + 2] - p[b + 2] * p[c + 1]) +
        p[a + 1] * (p[b + 2] * p[c] - p[b] * p[c + 2]) +
        p[a + 2] * (p[b] * p[c + 1] - p[b + 1] * p[c]);
    }
    expect(volume / 6).toBeGreaterThan(1);
  });

  it("scatters every point on the tooth's surface, on both sides", () => {
    let seed = 1;
    const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const points = scatterOnSurface(mesh, 2000, random);
    let left = 0;
    for (let i = 0; i < points.length; i += 3) {
      expect(Math.abs(toothDistance(points[i], points[i + 1], points[i + 2]))).toBeLessThan(0.04);
      if (points[i] < 0) left++;
    }
    expect(left / 2000).toBeGreaterThan(0.45);
    expect(left / 2000).toBeLessThan(0.55);
  });
});

describe("dust loop", () => {
  it("starts scattered, holds a whole tooth, and ends where it began", () => {
    expect(dustSpread(0)).toBe(1);
    expect(dustSpread(DUST_LOOP * 0.3)).toBe(0);
    expect(dustSpread(DUST_LOOP * 0.8)).toBe(0);
    expect(dustSpread(DUST_LOOP - 0.001)).toBeCloseTo(1, 3);
  });
});
