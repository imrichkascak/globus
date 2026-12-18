import { create } from "zustand";
import { DEFAULT_BURST, DEFAULT_YIELD_KT, MAX_BLASTS, type BurstType } from "@/lib/blast";
import type { Country } from "@/lib/geo";

export type LayerId = "day" | "night" | "clouds" | "relief" | "contours" | "borders" | "grid";
export type AssetId = "textures" | "data";

/** Cieľ animovaného letu kamery. `distance <= 0` = automatické prispôsobenie (celý glóbus). */
export type FlyTarget = { lat: number; lon: number; distance: number; nonce: number };

/** Jeden výbuch simulácie (poloha na glóbuse + sila + čas odpálenia). */
export type Blast = {
  id: number;
  lat: number;
  lon: number;
  /** výsledná sila v kilotonách (už vrátane ×2 z dvojkliku) */
  yieldKt: number;
  /** typ výbuchu v čase odpálenia (vzdušný / povrchový) */
  burst: BurstType;
  /** true = dvojklik (2× sila) */
  double: boolean;
  /** performance.now() v čase odpálenia */
  start: number;
};

type GlobeState = {
  layers: Record<LayerId, boolean>;
  toggleLayer: (id: LayerId) => void;

  sunUtc: number;
  setSunUtc: (hours: number) => void;
  sunAuto: boolean;
  toggleSunAuto: () => void;

  autoRotate: boolean;
  toggleAutoRotate: () => void;

  fly: FlyTarget | null;
  flyTo: (lat: number, lon: number, distance?: number) => void;

  hover: Country | null;
  setHover: (c: Country | null) => void;
  cursor: { lat: number; lon: number } | null;
  setCursor: (p: { lat: number; lon: number } | null) => void;

  selected: Country | null;
  setSelected: (c: Country | null) => void;

  countries: Country[];
  setCountries: (c: Country[]) => void;

  /** Simulácia výbuchu: zapnutý režim klik = bomba. */
  nukeMode: boolean;
  toggleNukeMode: () => void;
  yieldKt: number;
  setYieldKt: (kt: number) => void;
  burst: BurstType;
  setBurst: (burst: BurstType) => void;
  blasts: Blast[];
  /** Odpáli bombu na súradniciach; `mult` = 2 pri dvojkliku (2× sila). */
  detonate: (lat: number, lon: number, mult?: 1 | 2) => void;
  clearBlasts: () => void;

  assets: Record<AssetId, boolean>;
  markAsset: (id: AssetId) => void;
};

/** Aktuálny UTC čas ako desatinné hodiny (0–24). */
export function currentUtcHours(): number {
  const now = new Date();
  return now.getUTCHours() + now.getUTCMinutes() / 60;
}

let flyNonce = 0;
let blastNonce = 0;

export const useGlobeStore = create<GlobeState>((set) => ({
  layers: { day: true, night: true, clouds: true, relief: false, contours: true, borders: true, grid: false },
  toggleLayer: (id) => set((s) => ({ layers: { ...s.layers, [id]: !s.layers[id] } })),

  sunUtc: currentUtcHours(),
  setSunUtc: (hours) => set({ sunUtc: hours }),
  sunAuto: false,
  toggleSunAuto: () => set((s) => ({ sunAuto: !s.sunAuto })),

  autoRotate: true,
  toggleAutoRotate: () => set((s) => ({ autoRotate: !s.autoRotate })),

  fly: null,
  flyTo: (lat, lon, distance = 1.9) =>
    set({ fly: { lat, lon, distance, nonce: ++flyNonce }, autoRotate: false }),

  hover: null,
  setHover: (c) => set({ hover: c }),
  cursor: null,
  setCursor: (p) => set({ cursor: p }),

  selected: null,
  setSelected: (c) => set({ selected: c }),

  countries: [],
  setCountries: (c) => set({ countries: c }),

  nukeMode: false,
  toggleNukeMode: () => set((s) => ({ nukeMode: !s.nukeMode, selected: !s.nukeMode ? null : s.selected })),
  yieldKt: DEFAULT_YIELD_KT,
  setYieldKt: (kt) => set({ yieldKt: kt }),
  burst: DEFAULT_BURST,
  setBurst: (burst) => set({ burst }),
  blasts: [],
  detonate: (lat, lon, mult = 1) =>
    set((s) => ({
      blasts: [
        ...s.blasts.slice(-(MAX_BLASTS - 1)),
        {
          id: ++blastNonce,
          lat,
          lon,
          yieldKt: s.yieldKt * mult,
          burst: s.burst,
          double: mult === 2,
          start: performance.now(),
        },
      ],
    })),
  clearBlasts: () => set({ blasts: [] }),

  assets: { textures: false, data: false },
  markAsset: (id) => set((s) => (s.assets[id] ? s : { assets: { ...s.assets, [id]: true } })),
}));
