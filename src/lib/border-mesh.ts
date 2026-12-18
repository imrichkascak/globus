import { latLonToVec3, type Country } from "./geo";

export type BorderBuffers = { positions: Float32Array; vertexCount: number };

/**
 * Z hrán štátov (Natural Earth, ints ×100) postaví úsečky na guli.
 * Preskakuje skoky cez antimeridián (|Δlon| > 180°).
 */
export function buildBorderBuffers(countries: Country[], radius = 1.002): BorderBuffers {
  let segments = 0;
  for (const c of countries) for (const ring of c.rings) segments += ring.length / 2;
  const positions = new Float32Array(segments * 6);
  let vi = 0;
  for (const c of countries) {
    for (const ring of c.rings) {
      const n = ring.length / 2;
      for (let i = 0; i < n; i++) {
        const j = (i + 1) % n;
        const lon1 = ring[i * 2] / 100;
        const lat1 = ring[i * 2 + 1] / 100;
        const lon2 = ring[j * 2] / 100;
        const lat2 = ring[j * 2 + 1] / 100;
        if (Math.abs(lon2 - lon1) > 180) continue;
        positions.set(latLonToVec3(lat1, lon1, radius), vi * 3);
        vi++;
        positions.set(latLonToVec3(lat2, lon2, radius), vi * 3);
        vi++;
      }
    }
  }
  return { positions, vertexCount: vi };
}
