/**
 * The tooth behind the login page's gold dust, as pure math: a signed distance
 * function (negative inside, positive outside) turned into a smooth mesh.
 * No three.js here, so it can be tested on its own.
 */

export type DistanceFn = (x: number, y: number, z: number) => number;

export interface SurfaceMesh {
  positions: Float32Array;
  normals: Float32Array;
  indices: Uint32Array;
}

/** Union of two shapes with a soft, rounded seam of width k. */
function smoothUnion(a: number, b: number, k: number): number {
  const h = Math.max(k - Math.abs(a - b), 0) / k;
  return Math.min(a, b) - h * h * k * 0.25;
}

function smoothstep(from: number, to: number, value: number): number {
  const t = Math.min(Math.max((value - from) / (to - from), 0), 1);
  return t * t * (3 - 2 * t);
}

/** Distance to a tapered capsule: a rounded limb between two points, each with its own radius. */
function limb(x: number, y: number, z: number, from: readonly number[], to: readonly number[]): number {
  const [x0, y0, r0] = from;
  const [x1, y1, r1] = to;
  const dx = x1 - x0;
  const dy = y1 - y0;
  const t = Math.min(Math.max(((x - x0) * dx + (y - y0) * dy) / (dx * dx + dy * dy), 0), 1);
  return Math.hypot(x - x0 - dx * t, y - y0 - dy * t, z) - (r0 + (r1 - r0) * t);
}

/** The tooth from Dentra's logo: two rounded shoulders with a dip between them, and two short legs. */
export function toothDistance(x: number, y: number, z: number): number {
  const depth = z * 1.25; // A little flatter than it is wide.
  const legs = smoothUnion(
    limb(x, y, depth, [-0.42, 0.45, 0.66], [-0.4, -1.05, 0.2]),
    limb(x, y, depth, [0.42, 0.45, 0.66], [0.4, -1.05, 0.2]),
    0.28,
  );
  return smoothUnion(legs, Math.hypot(x, (y - 0.25) * 1.1, depth) - 0.62, 0.3);
}

/** Turns a distance function into a smooth mesh (the "surface nets" method). */
export function buildSurface(
  distance: DistanceFn,
  min: readonly [number, number, number],
  max: readonly [number, number, number],
  step: number,
): SurfaceMesh {
  const nx = Math.ceil((max[0] - min[0]) / step) + 1;
  const ny = Math.ceil((max[1] - min[1]) / step) + 1;
  const nz = Math.ceil((max[2] - min[2]) / step) + 1;
  const at = (i: number, j: number, k: number) => i + nx * (j + ny * k);

  const field = new Float32Array(nx * ny * nz);
  for (let k = 0; k < nz; k++)
    for (let j = 0; j < ny; j++)
      for (let i = 0; i < nx; i++)
        field[at(i, j, k)] = distance(min[0] + i * step, min[1] + j * step, min[2] + k * step);

  // One vertex per cell the surface passes through, at the average crossing point.
  const vertexOf = new Int32Array(nx * ny * nz).fill(-1);
  const positions: number[] = [];
  const normals: number[] = [];
  const e = step * 0.5;
  for (let k = 0; k < nz - 1; k++)
    for (let j = 0; j < ny - 1; j++)
      for (let i = 0; i < nx - 1; i++) {
        let sx = 0, sy = 0, sz = 0, crossings = 0;
        for (let corner = 0; corner < 8; corner++) {
          const ax = corner & 1, ay = (corner >> 1) & 1, az = corner >> 2;
          const a = field[at(i + ax, j + ay, k + az)];
          for (let axis = 0; axis < 3; axis++) {
            if ((corner >> axis) & 1) continue;
            const bx = ax + (axis === 0 ? 1 : 0), by = ay + (axis === 1 ? 1 : 0), bz = az + (axis === 2 ? 1 : 0);
            const b = field[at(i + bx, j + by, k + bz)];
            if (a < 0 === b < 0) continue;
            const t = a / (a - b);
            sx += ax + (bx - ax) * t;
            sy += ay + (by - ay) * t;
            sz += az + (bz - az) * t;
            crossings++;
          }
        }
        if (crossings === 0) continue;
        const x = min[0] + (i + sx / crossings) * step;
        const y = min[1] + (j + sy / crossings) * step;
        const z = min[2] + (k + sz / crossings) * step;
        const gx = distance(x + e, y, z) - distance(x - e, y, z);
        const gy = distance(x, y + e, z) - distance(x, y - e, z);
        const gz = distance(x, y, z + e) - distance(x, y, z - e);
        const length = Math.hypot(gx, gy, gz) || 1;
        vertexOf[at(i, j, k)] = positions.length / 3;
        positions.push(x, y, z);
        normals.push(gx / length, gy / length, gz / length);
      }

  // One quad per grid edge the surface crosses, facing outward.
  const indices: number[] = [];
  const quad = (a: number, b: number, c: number, d: number, flip: boolean) => {
    if (flip) indices.push(a, c, b, a, d, c);
    else indices.push(a, b, c, a, c, d);
  };
  for (let k = 1; k < nz - 1; k++)
    for (let j = 1; j < ny - 1; j++)
      for (let i = 1; i < nx - 1; i++) {
        const inside = field[at(i, j, k)] < 0;
        if (inside !== field[at(i + 1, j, k)] < 0)
          quad(vertexOf[at(i, j - 1, k - 1)], vertexOf[at(i, j, k - 1)], vertexOf[at(i, j, k)], vertexOf[at(i, j - 1, k)], !inside);
        if (inside !== field[at(i, j + 1, k)] < 0)
          quad(vertexOf[at(i - 1, j, k - 1)], vertexOf[at(i - 1, j, k)], vertexOf[at(i, j, k)], vertexOf[at(i, j, k - 1)], !inside);
        if (inside !== field[at(i, j, k + 1)] < 0)
          quad(vertexOf[at(i - 1, j - 1, k)], vertexOf[at(i, j - 1, k)], vertexOf[at(i, j, k)], vertexOf[at(i - 1, j, k)], !inside);
      }

  return {
    positions: new Float32Array(positions),
    normals: new Float32Array(normals),
    indices: new Uint32Array(indices),
  };
}

/** Picks points spread evenly over a surface, larger triangles getting more of them. */
export function scatterOnSurface({ positions: p, indices }: SurfaceMesh, count: number, random: () => number): Float32Array {
  const cumulative = new Float64Array(indices.length / 3);
  let total = 0;
  for (let i = 0; i < cumulative.length; i++) {
    const [a, b, c] = [indices[i * 3] * 3, indices[i * 3 + 1] * 3, indices[i * 3 + 2] * 3];
    const [ux, uy, uz] = [p[b] - p[a], p[b + 1] - p[a + 1], p[b + 2] - p[a + 2]];
    const [vx, vy, vz] = [p[c] - p[a], p[c + 1] - p[a + 1], p[c + 2] - p[a + 2]];
    total += Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx);
    cumulative[i] = total;
  }

  const points = new Float32Array(count * 3);
  for (let n = 0; n < count; n++) {
    const target = random() * total;
    let low = 0;
    let high = cumulative.length - 1;
    while (low < high) {
      const middle = (low + high) >> 1;
      if (cumulative[middle] < target) low = middle + 1;
      else high = middle;
    }
    const [a, b, c] = [indices[low * 3] * 3, indices[low * 3 + 1] * 3, indices[low * 3 + 2] * 3];
    let u = random();
    let v = random();
    if (u + v > 1) {
      u = 1 - u;
      v = 1 - v;
    }
    for (let axis = 0; axis < 3; axis++)
      points[n * 3 + axis] = p[a + axis] + (p[b + axis] - p[a + axis]) * u + (p[c + axis] - p[a + axis]) * v;
  }
  return points;
}

/** Length of one gather-hold-scatter loop, in seconds. */
export const DUST_LOOP = 12;

/** How scattered the dust is (0 = a whole tooth, 1 = fully scattered) at a moment in the loop. */
export function dustSpread(seconds: number): number {
  const t = (((seconds % DUST_LOOP) + DUST_LOOP) % DUST_LOOP) / DUST_LOOP;
  return 1 - smoothstep(0, 0.24, t) + smoothstep(0.82, 1, t);
}
