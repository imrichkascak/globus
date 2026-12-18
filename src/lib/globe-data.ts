import type { Country } from "./geo";

/** Mierka int16 súradníc vo vrstevniciach (musí zodpovedať scripts/build-data.mjs). */
export const CONTOUR_QUANT = 180;

/** Jedna vrstevnica: `coords` = [lon, lat, lon, lat, ...] v stupňoch. */
export type ContourLine = { level: number; coords: Float32Array };
export type ContourSet = ContourLine[];

export type GlobeData = { contours: ContourSet; countries: Country[] };

/**
 * Dekóduje contours.bin.
 * Formát: u32 počet línií; každá línia: f32 level, u32 n, n× (i16 lon*180, i16 lat*180).
 */
export function parseContours(buffer: ArrayBuffer): ContourSet {
  const dv = new DataView(buffer);
  const count = dv.getUint32(0, true);
  let off = 4;
  const lines: ContourSet = [];
  for (let i = 0; i < count; i++) {
    const level = dv.getFloat32(off, true);
    const n = dv.getUint32(off + 4, true);
    off += 8;
    const coords = new Float32Array(n * 2);
    for (let j = 0; j < n; j++) {
      coords[j * 2] = dv.getInt16(off + j * 4, true) / CONTOUR_QUANT;
      coords[j * 2 + 1] = dv.getInt16(off + j * 4 + 2, true) / CONTOUR_QUANT;
    }
    off += n * 4;
    lines.push({ level, coords });
  }
  return lines;
}

let cached: Promise<GlobeData> | null = null;

/** Načíta statické dáta glóbusu (vrstevnice + hranice). Promise je cachovaná naprieč komponentmi. */
export function loadGlobeData(): Promise<GlobeData> {
  if (!cached) {
    const p = Promise.all([
      fetch("/data/contours.bin").then((r) => {
        if (!r.ok) throw new Error(`contours.bin: HTTP ${r.status}`);
        return r.arrayBuffer();
      }),
      fetch("/data/borders.json").then((r) => {
        if (!r.ok) throw new Error(`borders.json: HTTP ${r.status}`);
        return r.json() as Promise<Country[]>;
      }),
    ]).then(([cb, countries]) => ({ contours: parseContours(cb), countries }));
    p.catch(() => {
      if (cached === p) cached = null;
    });
    cached = p;
  }
  return cached;
}
