#!/usr/bin/env node
// Stiahnu surové dáta (textúry, hranice, výškové dlaždice) do scripts/.cache
// a pripraví textúry do public/data. Dá sa púšťať opakovane - hotové súbory preskočí.
import { mkdir, readFile, stat, writeFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import { spawnSync } from "node:child_process";
import path from "node:path";
import { PNG } from "pngjs";

const ROOT = path.resolve(import.meta.dirname, "..");
const CACHE = path.join(ROOT, "scripts/.cache");
const OUT = path.join(ROOT, "public/data");
const Z = 4; // 16x16 dlaždíc = 4096x4096 px svetová výšková mriežka

const THREE_TEX = "https://raw.githubusercontent.com/mrdoob/three.js/dev/examples/textures/planets";
const BORDERS_URL =
  "https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_50m_admin_0_countries.geojson";
const CLOUDS_URL =
  "https://raw.githubusercontent.com/turban/webgl-earth/master/images/fair_clouds_4k.png";
const CLOUDS_WIDTH = 2048;
const terrariumUrl = (z, x, y) =>
  `https://s3.amazonaws.com/elevation-tiles-prod/terrarium/${z}/${x}/${y}.png`;

async function download(url, file) {
  if (existsSync(file)) {
    const s = await stat(file);
    if (s.size > 0) return file;
  }
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${res.status} ${url}`);
  await mkdir(path.dirname(file), { recursive: true });
  await writeFile(file, Buffer.from(await res.arrayBuffer()));
  return file;
}

// Jednoduchý pool - súbežne max `limit` úloh.
async function mapLimit(items, limit, fn) {
  let next = 0;
  const workers = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (next < items.length) {
      const i = next++;
      await fn(items[i], i);
    }
  });
  await Promise.all(workers);
}

function cwebp(src, dst, args) {
  const res = spawnSync("cwebp", ["-quiet", ...args, src, "-o", dst], { stdio: "inherit" });
  if (res.status !== 0) throw new Error(`cwebp zlyhalo pre ${src}`);
}

/**
 * Prevedie 4096×2048 RGBA oblakovú mapu (biela + alfa = pokrytie) na 2048×1024
 * šedú PNG (intenzita v R=G=B), ktorú potom cwebp skomprimuje do webp.
 */
async function buildCloudsPng(src, dstPng) {
  const png = PNG.sync.read(await readFile(src));
  const w = CLOUDS_WIDTH;
  const h = w / 2;
  const scale = png.width / w;
  const out = new PNG({ width: w, height: h });
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      let sum = 0;
      for (let dy = 0; dy < scale; dy++) {
        for (let dx = 0; dx < scale; dx++) {
          const i = ((y * scale + dy) * png.width + (x * scale + dx)) * 4;
          sum += png.data[i + 3]; // alfa kanál = pokrytie oblakmi
        }
      }
      const v = Math.round(sum / (scale * scale));
      const o = (y * w + x) * 4;
      out.data[o] = out.data[o + 1] = out.data[o + 2] = v;
      out.data[o + 3] = 255;
    }
  }
  await writeFile(dstPng, PNG.sync.write(out));
}

async function main() {
  await mkdir(path.join(CACHE, "terrain"), { recursive: true });
  await mkdir(OUT, { recursive: true });

  // 1) Textúry dňa a noci (three.js examples, public domain / NASA-derived)
  console.log("→ textúry");
  const day = await download(`${THREE_TEX}/earth_day_4096.jpg`, path.join(CACHE, "earth-day.jpg"));
  const night = await download(`${THREE_TEX}/earth_night_4096.jpg`, path.join(CACHE, "earth-night.jpg"));
  cwebp(day, path.join(OUT, "earth-day.webp"), ["-q", "84", "-m", "6"]);
  cwebp(night, path.join(OUT, "earth-night.webp"), ["-q", "80"]);

  // 1b) Oblaky (fair_clouds_4k.png z turban/webgl-earth, NASA-derived)
  console.log("→ oblaky");
  const clouds = await download(CLOUDS_URL, path.join(CACHE, "fair-clouds-4k.png"));
  const cloudsPng = path.join(CACHE, "clouds-2048.png");
  await buildCloudsPng(clouds, cloudsPng);
  cwebp(cloudsPng, path.join(OUT, "earth-clouds.webp"), ["-q", "78", "-m", "6"]);

  // 2) Hranice štátov (Natural Earth 1:50m, public domain)
  console.log("→ hranice štátov");
  await download(BORDERS_URL, path.join(CACHE, "countries.geojson"));

  // 3) Výškové dlaždice (AWS Terrain Tiles / Terrarium, z=4)
  console.log(`→ výškové dlaždice z=${Z}`);
  const n = 2 ** Z;
  const tiles = [];
  for (let x = 0; x < n; x++) for (let y = 0; y < n; y++) tiles.push({ x, y });
  let done = 0;
  await mapLimit(tiles, 16, async ({ x, y }) => {
    await download(terrariumUrl(Z, x, y), path.join(CACHE, "terrain", String(Z), String(x), `${y}.png`));
    done++;
    if (done % 64 === 0) console.log(`   ${done}/${tiles.length}`);
  });
  console.log("hotovo");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
