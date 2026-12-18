#!/usr/bin/env node
// Z výškových dlaždíc (Terrarium, z=4) vyrobí:
//   public/data/elevation.bin  - equirect 2048x1024, uint8, 0..6000 m (pre shader reliéfu)
//   public/data/contours.bin   - vrstevnice cez marching squares (polyline, int16 lon/lat*180)
//   public/data/borders.json   - zjednodušené hranice štátov (Natural Earth 1:50m, ints*100)
import { readFile, writeFile, mkdir } from "node:fs/promises";
import path from "node:path";
import { PNG } from "pngjs";

const ROOT = path.resolve(import.meta.dirname, "..");
const CACHE = path.join(ROOT, "scripts/.cache");
const OUT = path.join(ROOT, "public/data");

const Z = 4;
const N = 2 ** Z; // 16 dlaždíc na os
const GRID = N * 256; // 4096 px web-mercator mriežka
const LEVELS = [250, 500, 1000, 1500, 2000, 3000, 4000];
const MAX_ELEV = 6000;
const EQU_W = 2048;
const EQU_H = 1024;
const SIMPLIFY_TOL_DEG = 0.02;
const BORDER_TOL_DEG = 0.03;
const QUANT = 180; // int16 mierka pre vrstevnice (1/180° ≈ 620 m)

// ---------------------------------------------------------------- heights

async function loadHeights() {
  const h = new Float32Array(GRID * GRID);
  const T = 256;
  for (let tx = 0; tx < N; tx++) {
    for (let ty = 0; ty < N; ty++) {
      const p = path.join(CACHE, "terrain", String(Z), String(tx), `${ty}.png`);
      const png = PNG.sync.read(await readFile(p));
      for (let py = 0; py < T; py++) {
        const srcRow = py * T * 4;
        const dstRow = (ty * T + py) * GRID + tx * T;
        for (let px = 0; px < T; px++) {
          const i = srcRow + px * 4;
          h[dstRow + px] = png.data[i] * 256 + png.data[i + 1] + png.data[i + 2] / 256 - 32768;
        }
      }
    }
  }
  return h;
}

function sampleBilinear(h, w, hgt, x, y) {
  const x0 = Math.max(0, Math.min(w - 2, Math.floor(x)));
  const y0 = Math.max(0, Math.min(hgt - 2, Math.floor(y)));
  const fx = Math.max(0, Math.min(1, x - x0));
  const fy = Math.max(0, Math.min(1, y - y0));
  const i = y0 * w + x0;
  const a = h[i],
    b = h[i + 1],
    c = h[i + w],
    d = h[i + w + 1];
  return a * (1 - fx) * (1 - fy) + b * fx * (1 - fy) + c * (1 - fx) * fy + d * fx * fy;
}

function buildElevation(heights) {
  const elev = new Uint8Array(EQU_W * EQU_H);
  for (let ey = 0; ey < EQU_H; ey++) {
    const lat = 90 - ((ey + 0.5) / EQU_H) * 180;
    let gy;
    if (Math.abs(lat) > 84.9) {
      gy = lat > 0 ? 0 : GRID - 1;
    } else {
      const latRad = (lat * Math.PI) / 180;
      const yMerc = Math.log(Math.tan(Math.PI / 4 + latRad / 2));
      gy = ((1 - yMerc / Math.PI) / 2) * GRID - 0.5;
    }
    for (let ex = 0; ex < EQU_W; ex++) {
      const lon = ((ex + 0.5) / EQU_W) * 360 - 180;
      const gx = ((lon + 180) / 360) * GRID - 0.5;
      const v = Math.max(0, sampleBilinear(heights, GRID, GRID, gx, gy));
      elev[ey * EQU_W + ex] = Math.max(0, Math.min(255, Math.round((v / MAX_ELEV) * 255)));
    }
  }
  return elev;
}

// ---------------------------------------------------------------- marching squares

// Vráti zoznam úsečiek ako dvojice ID hrán mriežky. ID hrany = (idx << 1) | orientácia,
// kde idx = y * GRID + x je ľavý/herný pixel hrany, 0 = horizontálna (+x), 1 = vertikálna (+y).
function marchingSquares(heights, level) {
  const W = GRID;
  const segA = [];
  const segB = [];
  const push = (a, b) => {
    segA.push(a);
    segB.push(b);
  };
  for (let y = 0; y < GRID - 1; y++) {
    const row = y * W;
    for (let x = 0; x < W - 1; x++) {
      const i = row + x;
      const a = heights[i];
      const b = heights[i + 1];
      const d = heights[i + W];
      const c = heights[i + W + 1];
      const mn = Math.min(a, b, c, d);
      const mx = Math.max(a, b, c, d);
      if (mn > level || mx <= level) continue;
      const code = (a > level ? 1 : 0) | (b > level ? 2 : 0) | (c > level ? 4 : 0) | (d > level ? 8 : 0);
      if (code === 0 || code === 15) continue;
      const TOP = (row + x) << 1;
      const RIGHT = ((row + x + 1) << 1) | 1;
      const BOTTOM = (row + W + x) << 1;
      const LEFT = ((row + x) << 1) | 1;
      switch (code) {
        case 1:
        case 14:
          push(TOP, LEFT);
          break;
        case 2:
        case 13:
          push(TOP, RIGHT);
          break;
        case 3:
        case 12:
          push(LEFT, RIGHT);
          break;
        case 4:
        case 11:
          push(RIGHT, BOTTOM);
          break;
        case 6:
        case 9:
          push(TOP, BOTTOM);
          break;
        case 7:
        case 8:
          push(LEFT, BOTTOM);
          break;
        case 5: {
          const center = (a + b + c + d) / 4;
          if (center > level) {
            push(TOP, RIGHT);
            push(BOTTOM, LEFT);
          } else {
            push(TOP, LEFT);
            push(RIGHT, BOTTOM);
          }
          break;
        }
        case 10: {
          const center = (a + b + c + d) / 4;
          if (center > level) {
            push(TOP, LEFT);
            push(RIGHT, BOTTOM);
          } else {
            push(TOP, RIGHT);
            push(BOTTOM, LEFT);
          }
          break;
        }
      }
    }
  }
  return { segA, segB };
}

function chainSegments(segA, segB) {
  const n = segA.length;
  const first = new Map();
  const second = new Map();
  for (let i = 0; i < n; i++) {
    for (const id of [segA[i], segB[i]]) {
      if (!first.has(id)) first.set(id, i);
      else second.set(id, i);
    }
  }
  const visited = new Uint8Array(n);
  const otherEnd = (seg, id) => (segA[seg] === id ? segB[seg] : segA[seg]);
  const otherSeg = (id, prev) => {
    const s1 = first.get(id);
    if (s1 !== undefined && s1 !== prev && !visited[s1]) return s1;
    const s2 = second.get(id);
    if (s2 !== undefined && s2 !== prev && !visited[s2]) return s2;
    return -1;
  };
  const chains = [];
  for (let start = 0; start < n; start++) {
    if (visited[start]) continue;
    visited[start] = 1;
    const forward = [segA[start], segB[start]];
    let at = segB[start];
    let prev = start;
    for (;;) {
      const nxt = otherSeg(at, prev);
      if (nxt === -1) break;
      visited[nxt] = 1;
      at = otherEnd(nxt, at);
      forward.push(at);
      prev = nxt;
    }
    const backward = [];
    at = segA[start];
    prev = start;
    for (;;) {
      const nxt = otherSeg(at, prev);
      if (nxt === -1) break;
      visited[nxt] = 1;
      at = otherEnd(nxt, at);
      backward.push(at);
      prev = nxt;
    }
    backward.reverse();
    chains.push(backward.concat(forward));
  }
  return chains;
}

function edgePoint(id, heights, level, out) {
  const idx = id >> 1;
  const x = idx % GRID;
  const y = (idx / GRID) | 0;
  if ((id & 1) === 0) {
    const h0 = heights[idx];
    const h1 = heights[idx + 1];
    out[0] = x + (level - h0) / (h1 - h0);
    out[1] = y;
  } else {
    const h0 = heights[idx];
    const h1 = heights[idx + GRID];
    out[0] = x;
    out[1] = y + (level - h0) / (h1 - h0);
  }
  return out;
}

const lonOf = (gx) => (gx / GRID) * 360 - 180;
const latOf = (gy) => (Math.atan(Math.sinh(Math.PI * (1 - (2 * gy) / GRID))) * 180) / Math.PI;

// Douglas-Peucker nad bodmi [lon, lat] v stupňoch.
function douglasPeucker(pts, tol) {
  const n = pts.length;
  if (n < 3) return pts;
  const keep = new Uint8Array(n);
  keep[0] = 1;
  keep[n - 1] = 1;
  const tol2 = tol * tol;
  const stack = [[0, n - 1]];
  while (stack.length) {
    const [a, b] = stack.pop();
    const ax = pts[a][0],
      ay = pts[a][1],
      bx = pts[b][0],
      by = pts[b][1];
    const dx = bx - ax,
      dy = by - ay;
    const len2 = dx * dx + dy * dy;
    let maxD = -1;
    let idx = -1;
    for (let i = a + 1; i < b; i++) {
      const px = pts[i][0] - ax,
        py = pts[i][1] - ay;
      let t = len2 === 0 ? 0 : (px * dx + py * dy) / len2;
      t = t < 0 ? 0 : t > 1 ? 1 : t;
      const ex = px - t * dx,
        ey = py - t * dy;
      const d = ex * ex + ey * ey;
      if (d > maxD) {
        maxD = d;
        idx = i;
      }
    }
    if (maxD > tol2) {
      keep[idx] = 1;
      stack.push([a, idx], [idx, b]);
    }
  }
  const out = [];
  for (let i = 0; i < n; i++) if (keep[i]) out.push(pts[i]);
  return out;
}

function buildContours(heights) {
  const all = [];
  const tmp = [0, 0];
  for (const level of LEVELS) {
    const { segA, segB } = marchingSquares(heights, level);
    const chains = chainSegments(segA, segB);
    let kept = 0;
    for (const chain of chains) {
      if (chain.length < 3) continue;
      const ll = [];
      for (const id of chain) {
        edgePoint(id, heights, level, tmp);
        ll.push([lonOf(tmp[0]), latOf(tmp[1])]);
      }
      const simp = douglasPeucker(ll, SIMPLIFY_TOL_DEG);
      if (simp.length < 2) continue;
      all.push({ level, pts: simp });
      kept++;
    }
    console.log(`  level ${level}: ${chains.length} chains → ${kept} lines`);
  }
  return all;
}

function packContours(lines) {
  const parts = [];
  const head = Buffer.alloc(4);
  head.writeUInt32LE(lines.length, 0);
  parts.push(head);
  for (const line of lines) {
    const meta = Buffer.alloc(8);
    meta.writeFloatLE(line.level, 0);
    meta.writeUInt32LE(line.pts.length, 4);
    const pts = Buffer.alloc(line.pts.length * 4);
    for (let i = 0; i < line.pts.length; i++) {
      pts.writeInt16LE(Math.round(line.pts[i][0] * QUANT), i * 4);
      pts.writeInt16LE(Math.round(line.pts[i][1] * QUANT), i * 4 + 2);
    }
    parts.push(meta, pts);
  }
  return Buffer.concat(parts);
}

// ---------------------------------------------------------------- borders

function buildBorders(geojson) {
  const countries = [];
  for (const f of geojson.features) {
    const p = f.properties || {};
    const geom = f.geometry;
    if (!geom) continue;
    const polys =
      geom.type === "Polygon" ? [geom.coordinates] : geom.type === "MultiPolygon" ? geom.coordinates : [];
    const rings = [];
    let minX = 18000,
      minY = 9000,
      maxX = -18000,
      maxY = -9000;
    for (const poly of polys) {
      for (const ring of poly) {
        const pts = ring.map(([lon, lat]) => [lon, lat]);
        if (pts.length > 1 && pts[0][0] === pts[pts.length - 1][0] && pts[0][1] === pts[pts.length - 1][1]) pts.pop();
        const simp = douglasPeucker(pts, BORDER_TOL_DEG);
        if (simp.length < 3) continue;
        const flat = [];
        for (const [lon, lat] of simp) {
          const xi = Math.round(lon * 100);
          const yi = Math.round(lat * 100);
          flat.push(xi, yi);
          if (xi < minX) minX = xi;
          if (xi > maxX) maxX = xi;
          if (yi < minY) minY = yi;
          if (yi > maxY) maxY = yi;
        }
        rings.push(flat);
      }
    }
    if (!rings.length) continue;
    const iso2 = p.ISO_A2_EH && p.ISO_A2_EH !== "-99" ? p.ISO_A2_EH : p.ISO_A2;
    const iso3 = p.ISO_A3_EH && p.ISO_A3_EH !== "-99" ? p.ISO_A3_EH : p.ISO_A3;
    countries.push({
      n: p.NAME_EN || p.NAME || "",
      a2: iso2 && iso2 !== "-99" ? iso2 : "",
      a3: iso3 && iso3 !== "-99" ? iso3 : "",
      pop: typeof p.POP_EST === "number" ? Math.round(p.POP_EST) : null,
      cont: p.CONTINENT || "",
      sub: p.SUBREGION || "",
      bbox: [minX, minY, maxX, maxY],
      rings,
    });
  }
  return countries;
}

// ---------------------------------------------------------------- main

async function main() {
  await mkdir(OUT, { recursive: true });

  console.time("heights");
  const heights = await loadHeights();
  console.timeEnd("heights");

  console.time("elevation");
  await writeFile(path.join(OUT, "elevation.bin"), buildElevation(heights));
  console.timeEnd("elevation");

  console.time("contours");
  const lines = buildContours(heights);
  const cbuf = packContours(lines);
  await writeFile(path.join(OUT, "contours.bin"), cbuf);
  const pts = lines.reduce((s, l) => s + l.pts.length, 0);
  console.log(`  ${lines.length} línií, ${pts} bodov, ${(cbuf.length / 1e6).toFixed(2)} MB`);
  console.timeEnd("contours");

  console.time("borders");
  const geo = JSON.parse(await readFile(path.join(CACHE, "countries.geojson"), "utf8"));
  const borders = buildBorders(geo);
  const bjson = JSON.stringify(borders);
  await writeFile(path.join(OUT, "borders.json"), bjson);
  console.log(`  ${borders.length} krajín, ${(bjson.length / 1e6).toFixed(2)} MB`);
  console.timeEnd("borders");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
