#!/usr/bin/env node
// Stiahnu surové dáta (textúry, hranice, výškové dlaždice) do scripts/.cache
// a pripraví textúry do public/data. Dá sa púšťať opakovane - hotové súbory preskočí.
import { mkdir, stat, writeFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import { spawnSync } from "node:child_process";
import path from "node:path";

const ROOT = path.resolve(import.meta.dirname, "..");
const CACHE = path.join(ROOT, "scripts/.cache");
const OUT = path.join(ROOT, "public/data");
const Z = 4; // 16x16 dlaždíc = 4096x4096 px svetová výšková mriežka

const THREE_TEX = "https://raw.githubusercontent.com/mrdoob/three.js/dev/examples/textures/planets";
const BORDERS_URL =
  "https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_50m_admin_0_countries.geojson";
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

async function main() {
  await mkdir(path.join(CACHE, "terrain"), { recursive: true });
  await mkdir(OUT, { recursive: true });

  // 1) Textúry dňa a noci (three.js examples, public domain / NASA-derived)
  console.log("→ textúry");
  const day = await download(`${THREE_TEX}/earth_day_4096.jpg`, path.join(CACHE, "earth-day.jpg"));
  const night = await download(`${THREE_TEX}/earth_night_4096.jpg`, path.join(CACHE, "earth-night.jpg"));
  cwebp(day, path.join(OUT, "earth-day.webp"), ["-q", "84", "-m", "6"]);
  cwebp(night, path.join(OUT, "earth-night.webp"), ["-q", "80"]);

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
