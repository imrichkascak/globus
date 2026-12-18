// Pomocné geografické výpočty: mapovanie zemepisných súradníc na guľu,
// poloha slnka (terminátor) a bod-in-polygón pre výber štátu.

export type LatLon = { lat: number; lon: number };

/**
 * Prevod zemepisnej šírky/dĺžky na bod na guli s polomerom `radius`.
 * Rovnaké mapovanie ako THREE.SphereGeometry + equirectangulárna textúra:
 * u = 0 zodpovedá lon −180°, sever je +Y.
 */
export function latLonToVec3(lat: number, lon: number, radius = 1): [number, number, number] {
  const phi = ((lon + 180) * Math.PI) / 180;
  const theta = ((90 - lat) * Math.PI) / 180;
  const s = Math.sin(theta) * radius;
  return [-Math.cos(phi) * s, Math.cos(theta) * radius, Math.sin(phi) * s];
}

/** Inverzné mapovanie: bod na guli → zemepisná šírka a dĺžka (stupne). */
export function vec3ToLatLon(x: number, y: number, z: number): LatLon {
  const r = Math.hypot(x, y, z) || 1;
  const lat = (Math.asin(Math.max(-1, Math.min(1, y / r))) * 180) / Math.PI;
  const phi = Math.atan2(z, -x);
  let lon = (phi * 180) / Math.PI - 180;
  if (lon < -180) lon += 360;
  return { lat, lon };
}

/**
 * Je bod na guli viditeľný z pozície kamery? Porovná normálu bodu
 * so smerom od bodu ku kamere (dot > threshold ≈ uhol < ~87°).
 */
export function isFrontFacing(
  point: readonly [number, number, number],
  camera: readonly [number, number, number],
  threshold = 0.05,
): boolean {
  const r = Math.hypot(point[0], point[1], point[2]) || 1;
  const dx = camera[0] - point[0];
  const dy = camera[1] - point[1];
  const dz = camera[2] - point[2];
  const d = Math.hypot(dx, dy, dz) || 1;
  return (point[0] * dx + point[1] * dy + point[2] * dz) / (r * d) > threshold;
}

/**
 * Smerový vektor slnka pre daný okamih (zjednodušený astronomický model):
 * deklinácia z dňa v roku, subsolárna dĺžka z UTC hodiny (12:00 UTC → 0°).
 */
export function sunDirection(date: Date): [number, number, number] {
  const startOfYear = Date.UTC(date.getUTCFullYear(), 0, 0);
  const dayOfYear = (date.getTime() - startOfYear) / 86_400_000;
  const declination = 23.44 * Math.sin((2 * Math.PI * (dayOfYear - 81)) / 365);
  const utcHours = date.getUTCHours() + date.getUTCMinutes() / 60 + date.getUTCSeconds() / 3600;
  const subLon = (12 - utcHours) * 15;
  return latLonToVec3(declination, subLon, 1);
}

/** Smer slnka pre hodinu UTC (0–24) v rámci dnešného dňa. */
export function sunDirForUtcHour(utcHours: number, day = new Date()): [number, number, number] {
  const d = new Date(Date.UTC(day.getUTCFullYear(), day.getUTCMonth(), day.getUTCDate()));
  d.setTime(d.getTime() + utcHours * 3_600_000);
  return sunDirection(d);
}

// ---------------------------------------------------------------- štáty

export type Country = {
  /** anglický názov z Natural Earth (fallback, keď ISO kód chýba) */
  n: string;
  /** ISO 3166-1 alpha-2 (alebo "") */
  a2: string;
  a3: string;
  pop: number | null;
  cont: string;
  sub: string;
  /** [minX, minY, maxX, maxY] v jednotkách ×100 (lon/lat) */
  bbox: [number, number, number, number];
  /** prstence: [lon*100, lat*100, ...] pre všetky časti aj diery */
  rings: number[][];
};

/**
 * Bod v polygóne metódou even-odd cez všetky prstence (diery aj viac častí).
 * Súradnice sú v rovnakých jednotkách ako prstence (lon/lat ×100).
 */
export function pointInRings(rings: number[][], x: number, y: number): boolean {
  let inside = false;
  for (const ring of rings) {
    const n = ring.length / 2;
    for (let i = 0, j = n - 1; i < n; j = i++) {
      const xi = ring[i * 2];
      const yi = ring[i * 2 + 1];
      const xj = ring[j * 2];
      const yj = ring[j * 2 + 1];
      if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) {
        inside = !inside;
      }
    }
  }
  return inside;
}

/** Nájde štát pod zadanou zemepisnou šírkou/dĺžkou (alebo null pre oceán). */
export function countryAt(countries: Country[], lat: number, lon: number): Country | null {
  const x = lon * 100;
  const y = lat * 100;
  for (const c of countries) {
    const [w, s, e, n] = c.bbox;
    if (x < w || x > e || y < s || y > n) continue;
    if (pointInRings(c.rings, x, y)) return c;
  }
  return null;
}

// ---------------------------------------------------------------- formátovanie

const regionNames = (() => {
  try {
    return new Intl.DisplayNames(["sk"], { type: "region" });
  } catch {
    return null;
  }
})();

/** Slovenský názov štátu z ISO kódu (fallback na anglický názov). */
export function countryNameSk(c: Country): string {
  try {
    if (regionNames && c.a2.length === 2) {
      const name = regionNames.of(c.a2);
      if (name && name !== c.a2) return name;
    }
  } catch {
    // neznámy kód → fallback na anglický názov
  }
  return c.n;
}

const CONTINENT_SK: Record<string, string> = {
  Europe: "Európa",
  Asia: "Ázia",
  Africa: "Afrika",
  "North America": "Severná Amerika",
  "South America": "Južná Amerika",
  Oceania: "Oceánia",
  Antarctica: "Antarktída",
  "Seven seas (open ocean)": "Otvorené more",
};

export function continentSk(continent: string): string {
  return CONTINENT_SK[continent] ?? continent;
}

/** Formátovanie čísla v slovenskom formáte (medzery ako oddeľovač tisícov). */
export function formatNumber(n: number): string {
  return new Intl.NumberFormat("sk-SK").format(n);
}

/** Zemepisné súradnice v slovenskej kartografickej podobe: 48,15° s. š. · 17,11° v. d. */
export function formatCoords(lat: number, lon: number): string {
  const ns = lat >= 0 ? "s. š." : "j. š.";
  const ew = lon >= 0 ? "v. d." : "z. d.";
  const fmt = (v: number) => Math.abs(v).toFixed(2).replace(".", ",");
  return `${fmt(lat)}° ${ns} · ${fmt(lon)}° ${ew}`;
}

/** Hodiny UTC (0–24, desatinné) → "14:35 UTC". */
export function formatUtc(hours: number): string {
  const h = ((hours % 24) + 24) % 24;
  const hh = Math.floor(h);
  const mm = Math.floor((h - hh) * 60);
  return `${String(hh).padStart(2, "0")}:${String(mm).padStart(2, "0")} UTC`;
}
