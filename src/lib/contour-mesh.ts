import { latLonToVec3 } from "./geo";
import type { ContourSet } from "./globe-data";

/** Hlavné (zvýraznené) vrstevnice. */
export const CONTOUR_MAJOR_LEVELS = new Set([500, 1000, 2000, 4000]);

/**
 * Farba vrstevnice (v lineárnom priestore pre vertex colors):
 * teplá jantárová, s výškou prechádza do svetlejšej; vedľajšie sú tmavšie.
 */
export function contourColor(level: number): [number, number, number] {
  const t = Math.min(1, level / 4000);
  const sr = 0.88 + 0.1 * t;
  const sg = 0.64 + 0.28 * t;
  const sb = 0.3 + 0.46 * t;
  const k = CONTOUR_MAJOR_LEVELS.has(level) ? 1 : 0.34;
  // sRGB → lineárny priestor (vertex colors three interpretuje ako lineárne)
  return [Math.pow(sr * k, 2.2), Math.pow(sg * k, 2.2), Math.pow(sb * k, 2.2)];
}

export type ContourBuffers = {
  positions: Float32Array;
  colors: Float32Array;
  vertexCount: number;
};

/** Z polyline vrstevníc postaví úsečky (LineSegments) na guli s polomerom `radius`. */
export function buildContourBuffers(contours: ContourSet, radius = 1.0012): ContourBuffers {
  let vertexCount = 0;
  for (const line of contours) vertexCount += Math.max(0, line.coords.length / 2 - 1) * 2;
  const positions = new Float32Array(vertexCount * 3);
  const colors = new Float32Array(vertexCount * 3);
  let vi = 0;
  for (const line of contours) {
    const n = line.coords.length / 2;
    if (n < 2) continue;
    const [r, g, b] = contourColor(line.level);
    let prev = latLonToVec3(line.coords[1], line.coords[0], radius);
    for (let i = 1; i < n; i++) {
      const cur = latLonToVec3(line.coords[i * 2 + 1], line.coords[i * 2], radius);
      positions.set(prev, vi * 3);
      colors[vi * 3] = r;
      colors[vi * 3 + 1] = g;
      colors[vi * 3 + 2] = b;
      vi++;
      positions.set(cur, vi * 3);
      colors[vi * 3] = r;
      colors[vi * 3 + 1] = g;
      colors[vi * 3 + 2] = b;
      vi++;
      prev = cur;
    }
  }
  return { positions, colors, vertexCount: vi };
}
