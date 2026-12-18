"use client";

import { RotateCw } from "lucide-react";
import { useState } from "react";
import { useGlobeStore } from "@/store/globe-store";

/**
 * Prednastavené pohľady. `d = 0` znamená automatickú vzdialenosť pre celý glóbus,
 * `sun` (hoci UTC) nastaví slnko tak, aby bol región pekne osvetlený.
 */
const VIEWS: { label: string; lat: number; lon: number; d: number; sun?: number }[] = [
  { label: "Svet", lat: 22, lon: 10, d: 0 },
  { label: "Slovensko", lat: 48.7, lon: 19.5, d: 1.5, sun: 10.5 },
  { label: "Európa", lat: 50, lon: 15, d: 2.15, sun: 11 },
  { label: "Afrika", lat: 2, lon: 20, d: 2.6, sun: 11 },
  { label: "Severná Amerika", lat: 43, lon: -98, d: 2.7, sun: 18 },
  { label: "Južná Amerika", lat: -16, lon: -60, d: 2.7, sun: 16 },
  { label: "Ázia", lat: 34, lon: 92, d: 2.7, sun: 6.5 },
  { label: "Austrália", lat: -25, lon: 134, d: 2.5, sun: 3 },
  { label: "Antarktída", lat: -72, lon: 10, d: 2.7, sun: 12 },
];

export default function ViewPresets() {
  const [active, setActive] = useState("Svet");
  const flyTo = useGlobeStore((s) => s.flyTo);
  const setSunUtc = useGlobeStore((s) => s.setSunUtc);
  const autoRotate = useGlobeStore((s) => s.autoRotate);
  const toggleAutoRotate = useGlobeStore((s) => s.toggleAutoRotate);

  return (
    <div className="pointer-events-none absolute inset-x-0 bottom-4 z-20 flex justify-center px-3 sm:bottom-6">
      <div className="glass pointer-events-auto flex max-w-full items-center gap-1 rounded-full p-1.5">
        <div className="no-scrollbar flex items-center gap-0.5 overflow-x-auto">
          {VIEWS.map((v) => (
            <button
              key={v.label}
              onClick={() => {
                setActive(v.label);
                if (v.sun !== undefined) setSunUtc(v.sun);
                flyTo(v.lat, v.lon, v.d);
              }}
              className={`whitespace-nowrap rounded-full px-3 py-1.5 text-[12.5px] transition-colors ${
                active === v.label
                  ? "bg-sky-300 font-medium text-slate-950"
                  : "text-zinc-300 hover:bg-white/10 hover:text-white"
              }`}
            >
              {v.label}
            </button>
          ))}
        </div>
        <div className="mx-0.5 h-5 w-px shrink-0 bg-white/10" />
        <button
          onClick={toggleAutoRotate}
          title={autoRotate ? "Pozastaviť rotáciu" : "Spustiť rotáciu"}
          aria-label={autoRotate ? "Pozastaviť rotáciu" : "Spustiť rotáciu"}
          className={`grid size-8 shrink-0 place-items-center rounded-full transition-colors ${
            autoRotate ? "bg-white/10 text-sky-200" : "text-zinc-400 hover:bg-white/10 hover:text-white"
          }`}
        >
          <RotateCw className={`size-3.5 ${autoRotate ? "animate-spin [animation-duration:3.5s]" : ""}`} />
        </button>
      </div>
    </div>
  );
}
