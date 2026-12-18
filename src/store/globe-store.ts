import { create } from "zustand";
import type { Country } from "@/lib/geo";

export type LayerId = "day" | "night" | "clouds" | "relief" | "contours" | "borders" | "grid";
export type AssetId = "textures" | "data";

/** Cieľ animovaného letu kamery. `distance <= 0` = automatické prispôsobenie (celý glóbus). */
export type FlyTarget = { lat: number; lon: number; distance: number; nonce: number };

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

  assets: Record<AssetId, boolean>;
  markAsset: (id: AssetId) => void;
};

/** Aktuálny UTC čas ako desatinné hodiny (0–24). */
export function currentUtcHours(): number {
  const now = new Date();
  return now.getUTCHours() + now.getUTCMinutes() / 60;
}

let flyNonce = 0;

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

  assets: { textures: false, data: false },
  markAsset: (id) => set((s) => (s.assets[id] ? s : { assets: { ...s.assets, [id]: true } })),
}));
