# GLOBUS — interaktívny 3D glóbus

Interaktívny 3D glóbus Zeme postavený na **Next.js 16 + React Three Fiber + Tailwind CSS 4**.
Deň/noc podľa reálnej polohy slnka, **oblaky**, reliéf, **reálne vrstevnice** z výškových dát, hranice štátov s pickovaním, prednastavené pohľady s plynulým letom kamery a vyhľadávanie miest.

> **Next.js vs. iné metaframeworky:** zvolený Next.js (App Router) — Vercel-native deploy, serverový shell s metadátami a statické dáta v `public/`. Vite + React by bol o čosi ľahší, ale bez Vercel výhod; MapLibre/Cesium by vedeli rastrové dlaždice, no custom shadery (terminátor, atmosféra, hypsometria) a „wow" efekt sú na R3F prirodzenejšie.

## Funkcie

- **Glóbus so shaderom** — deň/noc blend podľa smeru slnka (skutočná deklinácia + UTC hodina), zlatá modrá linka terminátora, odlesk slnka na oceáne, fresnel rim, atmosférický halo, hviezdne pozadie.
- **Vrstvy** (prepínateľné, predvolene zapnuté: satelit, noc, oblaky, vrstevnice, hranice):
  - Satelitná mapa (deň) — 4096×2048
  - Nočné svetlá (noc) — 4096×2048
  - Oblaky — polopriesvitná vrstva nad povrchom (2048×1024), nasvietená slnkom, pomaly sa posúva na východ (~9 min na obeh)
  - Reliéf — hypsometrická tint + hillshade z výškovej textúry (shader)
  - Vrstevnice — 250 / 500 / 1000 / 1500 / 2000 / 3000 / 4000 m, vygenerované marching squares z DEM (4096² mriežka)
  - Hranice štátov — Natural Earth 1:50m, zjednodušené
  - Mriežka — poludníky a rovnobežky po 15°
- **Slnko** — slider 0–24 h UTC, animácia „Deň v 10 s", tlačidlo „Teraz"; predvolená hodnota je aktuálny UTC čas, takže terminátor sedí na realitu.
- **Pohľady** — Svet, Slovensko, Európa, Afrika, Severná Amerika, Južná Amerika, Ázia, Austrália, Antarktída; plynulý let po najkratšej veľkej kružnici (1,6 s), preset nastaví aj vhodnú hodinu slnka a zastaví rotáciu.
- **Interakcia** — ťahanie = rotácia, scroll/pinch = zoom, hover nad štátom = tooltip, klik = karta štátu (slovenský názov cez `Intl.DisplayNames`, ISO kód, kontinent, populácia), Esc zatvorí.
- **Vyhľadávanie** — ~70 miest (slovenské aj svetové) bez ohľadu na diakritiku, Enter/klik = fly-to.
- **Súradnice pod kurzorom** v kartografickom tvare (`48,70° s. š. · 19,11° v. d.`).
- **„Tu si"** — červený pulzujúci bod s štítkom na tvojej polohe (geolokácia prehliadača, fallback Bratislava); konštantná veľkosť na obrazovke, na odvrátenej strane glóbu skrytý.
- **Simulácia výbuchu** — switch „Výbuch na klik" v paneli: klik na glóbus odpáli bombu (biely záblesk, ohnivá guľa, tlaková vlna, zóny 20 / 5 / 1 psi + tepelné popáleniny 3. st.), **dvojklik = 2× silnejšia**; na výber 15 kt / 100 kt / 1 Mt a typ výbuchu **vzdušný** (optimálna výška 240 m × Y^⅓, OTA 1979) / **povrchový** (Kinney-Graham: vyšší blízky tlak, menší ďaleký dosah), max 6 výbuchov, karta s reálnymi polomermi v km, výškou výbuchu a zdrojom modelu. Polomery sú na glóbuse schematicky ×80 (reálne km sú sub-pixel), v karte sú skutočné hodnoty.
- **Výbuch na mobile** — plávajúce tlačidlo ☢ vpravo dole: jeden ťap zapne/vypne režim bez otvárania panela vrstiev (keď je aktívne, svieti oranžovo a nad ním je chip sily — ťap cyklí 15 kt → 100 kt → 1 Mt — a nápoveda „dvojtap = 2×"); **dvojtap = 2× silná bomba** (detekcia cez pointer eventy, okno 300 ms), rotácia ani pinch bombu nezhodia; zapnutie switchu v mobilnom sheete sheet automaticky zavrie.
- **Kompaktná karta výbuchu na mobile** — karta je na mobile úzka (šírka obrazovky, ~95 px vysoká): sila + typ výbuchu + súradnice v jednom riadku a zóny ako čipy (20 psi · 5 psi · 3. st. · 1 psi · oheň) v dvoch riadkoch namiesto piatich riadkov s hintmi; na desktope zostáva detailná verzia s poznámkou o modeli.
- **Responzívne** — desktop panel vľavo, mobilný bottom sheet, adaptívny FOV kamery (glóbus sa vždy vmestí), sklenené (glass) panely.

## Spustenie

```bash
pnpm install
pnpm dev        # http://localhost:3000
```

Produkčný build:

```bash
pnpm build && pnpm start
```

Kontroly:

```bash
pnpm test       # vitest (13 testov: geo výpočty, parser, geometrie)
pnpm lint       # eslint (vrátane React Compiler pravidiel)
pnpm exec tsc --noEmit
```

## Dáta

Dáta sú v repe (`public/data/`, ~5 MB) a dajú sa kedykoľvek znovu vygenerovať:

```bash
pnpm data       # = data:fetch + data:build (~1 min, surové dáta sa cachujú v scripts/.cache)
```

| Súbor | Formát | Pôvod |
| --- | --- | --- |
| `earth-day.webp` | 4096×2048, sRGB | three.js examples `earth_day_4096.jpg` (NASA Blue Marble) |
| `earth-night.webp` | 4096×2048, sRGB | three.js examples `earth_night_4096.jpg` (NASA Black Marble) |
| `earth-clouds.webp` | 2048×1024, šedá (intenzita) | `fair_clouds_4k.png` z turban/webgl-earth (NASA-derived); alfa kanál → intenzita, downsample 2× |
| `elevation.bin` | 2048×1024 uint8, 0–6000 m, equirect | AWS Terrain Tiles (Terrarium) z=4 → 4096² web-mercator mriežka |
| `contours.bin` | polyline: `u32 počet`, potom pre každú líniu `f32 level`, `u32 n`, `n× (i16 lon×180, i16 lat×180)` | marching squares nad DEM, Douglas-Peucker (0,02°) |
| `borders.json` | `[{ n, a2, a3, pop, cont, sub, bbox, rings }]`, súradnice ×100 | Natural Earth 1:50m admin 0 countries, Douglas-Peucker (0,03°) |

`scripts/fetch-data.mjs` sťahuje surové súbory (textúry, GeoJSON, 256 výškových dlaždíc) do `scripts/.cache/` (gitignored), `scripts/build-data.mjs` z nich vyrobí výsledné súbory. Skripty sú bez závislostí okrem `pngjs` (dekódovanie výškových dlaždíc a oblakovej mapy).

Vrstevnice: pri z=4 vzniklo 34 284 línií s 381 004 bodmi (1,8 MB). Oceán je v Terrarium dátach výška 0, preto sú hladiny len kladné; najnižšia 250 m je zároveň najhustejšia.

## Ako to funguje

```
src/
  app/                    layout (fonty, metadata), page, globals.css (Tailwind 4 + .glass)
  components/
    GlobeApp.tsx          "use client" shell + dynamický import scény (ssr: false)
    globe/
      GlobeScene.tsx      <Canvas> + hviezdy + Suspense
      Globe.tsx           ShaderMaterial glóbusu, načítanie textúr, pickovanie štátov
      Clouds.tsx          polopriesvitná vrstva oblakov (shader, osvetlenie slnkom, drift)
      Atmosphere.tsx      additívny fresnel halo (BackSide)
      BorderLines.tsx     LineSegments hraníc + načítanie dát
      ContourLines.tsx    LineSegments vrstevníc (vertex colors podľa výšky)
      Graticule.tsx       mriežka po 15°
      YouAreHere.tsx      červený „Tu si" marker (geolokácia, billboard shader, pulz)
      BlastLayer.tsx      výbuchy — aditívny shader na guli (záblesk, ohnivá guľa, vlna, zóny)
      CameraRig.tsx       PerspectiveCamera (adaptívny FOV), OrbitControls, fly-to, auto-slnko
    ui/                   TopBar, LayerPanel, MobileBlastFab, BlastInfo, ViewPresets, SearchBox, CountryCard,
                          HoverTooltip, CursorReadout, LoadingOverlay
  lib/
    blast.ts              rozmery zón z yieldu (vzdušný OTA 1979 / povrchový Kinney-Graham), výška výbuchu, schematické uhlové polomery, formátovanie
    geo.ts                lat/lon ↔ 3D vektor, poloha slnka, bod-in-polygón, isFrontFacing, SK formáty
    globe-data.ts         fetch + dekódovanie contours.bin / borders.json (cachovaná promise)
    contour-mesh.ts       polyline → BufferGeometry (pozície + farby)
    border-mesh.ts        hranice → úsečky (preskakuje skoky cez antimeridián)
  store/globe-store.ts    zustand: vrstvy, slnko, fly-to, hover/selected, načítané assety
  data/cities.ts          zoznam miest pre vyhľadávanie
```

- **Shader glóbusu** (`Globe.tsx`): `ndl = dot(N, sunDir)` → `smoothstep` dá `dayMix`; deň = textúra × (ambient + difúz), noc = tmavá báza + nočná textúra; relief prepíše `dayCol` hypsometrickou škálou × hillshade (gradient výškovej textúry 2048×1024, 5 tapov); odlesk = Blinn-Phong `pow 420` len na oceáne (`elevation == 0`). Výstup je manuálne gama-korigovaný (ShaderMaterial nerobí colorspace conversion sám).
- **Oblaky** (`Clouds.tsx`): samostatná guľa s polomerom 1.0045 (nad hranicami aj vrstevnicami), `ShaderMaterial` s `transparent: true, depthWrite: false`. Intenzita z šedej textúry, `light = smoothstep(-0.18, 0.42, ndl)` — cez deň biele, v noci takmer neviditeľné. `mesh.rotation.y += delta * 0.012` = pomalý posun na východ.
- **Mapovanie súradníc** je rovnaké ako `THREE.SphereGeometry` + equirect textúra: `latLonToVec3` a inverzný `vec3ToLatLon` sú v `lib/geo.ts` a testované round-tripom.
- **Pickovanie**: raycast bod na guli → lat/lon → `countryAt()` (even-odd cez všetky prstence, bbox prefiltrovanie). Klik ignoruje ťah (`e.delta > 6`).
- **Uniformy**: `Globe` ich synchronizuje v `useFrame` zo zustand storu (žiadny re-render pri slideri slnka). React Compiler pravidlá (eslint) nedovolia mutovať hodnoty z hookov — preto vlastná `EarthTextureLoader` podtrieda a `syncUniforms` helper mimo komponentu.
- **Kamera**: `fly-to` interpoluje smer cez quaternion slerp a vzdialenosť cez `easeInOutCubic`; počas letu sú `OrbitControls` vypnuté. `worldDistance()` počíta vzdialenosť tak, aby sa glóbus vmestil podľa fov a pomeru strán (portrait má fov 58°, landscape 35°).
- **Debug handle**: `window.__globus = { camera, controls, store }` — používané pri overení (vzdialenosť kamery, smer, fov, stav storu).

## Overenie

Overené v produkčnom builde (`pnpm build && PORT=3040 pnpm start`) cez CDP v skutočnom prehliadači:

- canvas 1440×900, všetky zdroje 200, žiadny 404 (aj `/_not-found` vracia 404);
- fly-to „Slovensko": kamera `dist 1.50`, `lat 48.7`, `lon 19.5`, rotácia zastavená, slnko 10:30 UTC;
- hover nad Slovenskom → tooltip „Slovensko", readout `48,70° s. š. · 19,11° v. d.`;
- klik → karta štátu (napr. `Rakúsko · AUT · Európa · 8 877 067 obyvateľov`), Esc kartu zatvorí;
- reliéf + slnko 10:30 → hypsometrická mapa (Alpy biele, nížiny zelené), screenshot skontrolovaný;
- vyhľadávanie „kos" → Košice → fly-to;
- oblaky: vrstva viditeľná (posunú sa aj po vypnutí/zapnutí cez panel), toggle ju skryje; pri statickej kamere a zastavenej rotácii sa medzi dvoma screenshotmi (5 s) zmenilo 103 726 px v kruhu glóbu = drift oblakov;
- „Tu si": bez geolokácie marker na fallbacku (Bratislava, label x=611 po presete Slovensko), s `Emulation.setGeolocationOverride` (Košice) sa posunul na x=750; po lete na odvrátenú stranu (Pacifik) má label `opacity: 0`; veľkosť markera je na obrazovke konštantná (64 px) pri každom zoome;
- simulácia výbuchu: switch v paneli (`nukeMode`), klik na glóbus → `blasts=[{100 kt, air}]` (po 300 ms debounce), dvojklik → `200 kt, double:true, surface` (karta „200 kt ×2 DVOJKLIK"); vzdušný 100 kt karta `20 psi 0,6 km · 5 psi 3,2 km · 3. st. 3,9 km · 1 psi 8,6 km · oheň 0,43 km` + „výška 1,1 km" (OTA), povrchový 100 kt `1,1 / 2,1 / 3 / 6,2 / 0,56 km` (Kinney-Graham; 20 psi väčšie, 5/1 psi menšie než vzdušný); výber 1 Mt → 1000 kt; tlačidlo Vyčistiť → 0 výbuchov; po vypnutí switchu klik znova vyberá štát (Niger/NE); screenshoty v záblesku (0,3 s) aj s prstencami (1,8 s); žiadny text v karte nie je orezaný (`truncated: []`);
- mobil 390×844 (DPR 2): canvas 390×844, bez horizontálneho scrollu, FOV 58, init vzdialenosť 4.53, sheet vrstiev funguje, preset Slovensko → dist 1.50.
- mobil – výbuch: plávajúce tlačidlo (FAB) viditeľné len < sm, ťap = `nukeMode:true` (label sa zmení na „Vypnúť režim výbuchu", pribudnú chipy „dvojtap = 2×" a „100 kt"); chip sily cyklí `100 → 1000 → 15 → 100 kt`; ťap na glóbus → `[{100 kt, dvojklik:false}]`, dvojtap (`Input.synthesizeTapGesture tapCount=2`) → `[{200 kt, dvojklik:true}]`; ťah prstom aj ťah mimo glóbus → 0 výbuchov a ďalší ťap funguje; switch v mobilnom sheete → režim zapnutý a sheet sa zavrel; FAB vypne režim a chipy zmiznú.
- mobil – dvojtap: detekcia cez pointer eventy (pointerup s `delta ≤ 8 px`, okno `TAP_WINDOW_MS = 300 ms`, vzdialenosť `< 28 px`), pretože `dblclick`/druhý `click` býva na dotyku potlačený; `isDoubleTap` má 3 unit testy (30 testov spolu) vrátane invariantu `TAP_SETTLE_MS ≥ TAP_WINDOW_MS`; na desktope myšou dvojklik stále dá jednu 200 kt bombu.
- mobil – karta výbuchu: `x 16, y 112, 358×95 px` (predtým 236 px široká, ~330 px vysoká), text `100 kt | vzdušný · výška 1,1 km · 19,87° s. š. · 5,68° v. d. | 20 psi 0,6 km · 5 psi 3,2 km · 3. st. 3,9 km · 1 psi 8,6 km · oheň 0,43 km`, čipy v 2 riadkoch, bez horizontálneho overflow (`scrollWidth = clientWidth = 356`), neprekrýva tlačidlo Vrstvy (`y 68–102` vs. karta od 112); desktop karta bez zmeny (`256×261`, s poznámkou OTA).

## Checklist

- [x] M1 — scaffold Next.js 16 (App Router, TS) + Tailwind 4 + Vercel config (bez `cacheComponents`)
- [x] M2 — dátový pipeline: 4096 textúry, Natural Earth hranice, Terrarium z=4 → `elevation.bin`, `contours.bin` (marching squares), `borders.json`
- [x] M3 — 3D scéna: vlastný shader (deň/noc, reliéf, odlesk), atmosféra, hviezdy, OrbitControls s dampingom
- [x] M4 — vrstvy (satelit, noc, oblaky, reliéf, vrstevnice, hranice, mriežka) + slnko (UTC slider, animácia, Teraz)
- [x] M5 — UI: panel vrstiev (desktop + mobile sheet), presety s fly-to, vyhľadávanie, tooltip, karta štátu, readout súradníc, loading overlay
- [x] M6 — testy (vitest), lint, tsc, produkčný build, README, Vercel deploy
- [x] M7 — simulácia výbuchu: switch, klik/dvojklik (2× sila), sily 15 kt / 100 kt / 1 Mt, vzdušný/povrchový výbuch (OTA 1979 vs Kinney-Graham, výška 240 m × Y^⅓), tlaková vlna + zóny 20/5/1 psi + popáleniny 3. st., karta s reálnymi km, vyčistenie
- [x] M8 — mobil: plávajúce tlačidlo výbuchu (FAB) s cyklom sily, dvojtap = 2× (pointer eventy, okno 300 ms), ochrana proti rotácii/pinchu, auto-zatvorenie sheetu po zapnutí režimu
- [x] M9 — mobil: kompaktná karta výbuchu (celá šírka, 95 px, čipy zón v 2 riadkoch), desktop karta bez zmeny

## Obmedzenia a ďalšie kroky

- Textúry sú 4096 px — pri najbližšom zoome (d ≈ 1.2) sú mäkké; 8k by pomohlo (väčší prenos).
- Výšková mriežka je z=4 (~20 km/px pri rovníku) — vrstevnice sú na globálne meradlo, nie na turistické mapy; regionálny detail by chcel z=8+ dlaždice pre vybraný výrez.
- Polomery výbuchu sú orientačné — vzdušný výbuch v optimálnej výške (OTA 1979, škálovanie Y^⅓) alebo povrchový výbuch (Kinney-Graham); na glóbuse schematicky ×80. Zóny: 20 / 5 / 1 psi, ohnivá guľa (Glasstone §2.127) a tepelné popáleniny 3. st. (fit tabuľky §7.96, jasný deň) — nie sú to presné dáta NUKEMAP-u (chýba časť efektov ako EMP, rádioaktívny spad, tiene budov).
- Odlesk slnka je priblížený (nie fyzikálne Merkátorové skreslenie) — na efekt stačí.
- Nápady: tiene oblakov na povrch, time-lapse terminátora, export screenshotu (canvas.toBlob), URL stav (pohľad + vrstvy), PWA.

## Atribúcie a licencie

- Textúry dňa/noci: three.js examples (`earth_day_4096.jpg`, `earth_night_4096.jpg`) — NASA Visible Earth (Blue Marble / Black Marble), public domain.
- Oblaky: `fair_clouds_4k.png` z [turban/webgl-earth](https://github.com/turban/webgl-earth) — NASA-derived cloud cover, voľne použiteľné.
- Hranice: [Natural Earth](https://www.naturalearthdata.com/) 1:50m Admin 0 Countries, public domain.
- Výšky: [AWS Terrain Tiles](https://registry.opendata.aws/terrain-tiles/) (Mapzen Terrarium), zdrojové dáta SRTM / GMTED2010 / ETOPO1 a i.
- Model výbuchu: US Office of Technology Assessment (1979), *The Effects of Nuclear Weapons* — Glasstone & Dolan (3. vyd. 1977, §2.127 ohnivá guľa, §7.96 tepelné žiarenie), Kinney-Graham (tlak povrchového výbuchu); škálovanie a tabuľky podľa verejne publikovaných modelov (nukeblastsimulator.com, monitorworld.app). Orientačné hodnoty pre vzdelávacie účely.
- Fonty: Inter, Space Grotesk (SIL Open Font License) cez `next/font`.
- Ikony: [lucide](https://lucide.dev) (ISC).
