"use client";

import {
  Bomb,
  Cloud,
  Grid3X3,
  Layers,
  LocateFixed,
  Map as MapIcon,
  Mountain,
  Moon,
  Pause,
  Play,
  Satellite,
  SlidersHorizontal,
  Spline,
  Sun,
  X,
  type LucideIcon,
} from "lucide-react";
import { useState } from "react";
import { BURST_LABELS, YIELDS_KT, blastHeightKm, formatHeight, formatYield, type BurstType } from "@/lib/blast";
import { formatUtc } from "@/lib/geo";
import { currentUtcHours, useGlobeStore, type LayerId } from "@/store/globe-store";

const LAYERS: { id: LayerId; label: string; hint: string; icon: LucideIcon }[] = [
  { id: "day", label: "Satelitná mapa", hint: "denná strana", icon: Satellite },
  { id: "night", label: "Nočné svetlá", hint: "nočná strana", icon: Moon },
  { id: "clouds", label: "Oblaky", hint: "posun na východ", icon: Cloud },
  { id: "relief", label: "Reliéf", hint: "hypsometria", icon: Mountain },
  { id: "contours", label: "Vrstevnice", hint: "250 – 4000 m", icon: Spline },
  { id: "borders", label: "Hranice štátov", hint: "klik = detail krajiny", icon: MapIcon },
  { id: "grid", label: "Mriežka", hint: "poludníky po 15°", icon: Grid3X3 },
];

/** Obsah panela: prepínače vrstiev + ovládanie slnka (zdieľaný desktop/mobil). */
function PanelContent({ onClose }: { onClose?: () => void }) {
  const layers = useGlobeStore((s) => s.layers);
  const toggleLayer = useGlobeStore((s) => s.toggleLayer);
  const sunUtc = useGlobeStore((s) => s.sunUtc);
  const setSunUtc = useGlobeStore((s) => s.setSunUtc);
  const sunAuto = useGlobeStore((s) => s.sunAuto);
  const toggleSunAuto = useGlobeStore((s) => s.toggleSunAuto);
  const nukeMode = useGlobeStore((s) => s.nukeMode);
  const toggleNukeMode = useGlobeStore((s) => s.toggleNukeMode);
  const yieldKt = useGlobeStore((s) => s.yieldKt);
  const setYieldKt = useGlobeStore((s) => s.setYieldKt);
  const burst = useGlobeStore((s) => s.burst);
  const setBurst = useGlobeStore((s) => s.setBurst);

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <h2 className="flex items-center gap-2 font-display text-[13px] font-medium uppercase tracking-[0.18em] text-zinc-300">
          <Layers className="size-4 text-sky-300" strokeWidth={1.75} />
          Vrstvy
        </h2>
        {onClose && (
          <button onClick={onClose} aria-label="Zavrieť" className="text-zinc-400 hover:text-white">
            <X className="size-4" />
          </button>
        )}
      </div>

      <ul className="flex flex-col gap-0.5">
        {LAYERS.map(({ id, label, hint, icon: Icon }) => {
          const on = layers[id];
          return (
            <li key={id}>
              <button
                role="switch"
                aria-checked={on}
                onClick={() => toggleLayer(id)}
                className="flex w-full items-center gap-3 rounded-xl px-2 py-2 text-left transition-colors hover:bg-white/[0.06]"
              >
                <Icon
                  className={`size-4 shrink-0 transition-colors ${on ? "text-sky-300" : "text-zinc-500"}`}
                  strokeWidth={1.75}
                />
                <span className="min-w-0 flex-1">
                  <span className={`block text-[13px] leading-tight ${on ? "text-zinc-100" : "text-zinc-400"}`}>
                    {label}
                  </span>
                  <span className="block truncate text-[11px] leading-tight text-zinc-500">{hint}</span>
                </span>
                <span
                  className={`relative h-5 w-9 shrink-0 rounded-full transition-colors ${
                    on ? "bg-sky-300/85" : "bg-white/10"
                  }`}
                >
                  <span
                    className={`absolute top-0.5 size-4 rounded-full bg-white shadow-sm transition-transform ${
                      on ? "translate-x-[18px]" : "translate-x-0.5"
                    }`}
                  />
                </span>
              </button>
            </li>
          );
        })}
      </ul>

      <div className="h-px bg-white/10" />

      <div className="flex flex-col gap-2.5">
        <div className="flex items-center justify-between">
          <h2 className="flex items-center gap-2 font-display text-[13px] font-medium uppercase tracking-[0.18em] text-zinc-300">
            <Sun className="size-4 text-amber-200" strokeWidth={1.75} />
            Slnko
          </h2>
          <span className="font-mono text-[11px] tabular-nums text-zinc-400">{formatUtc(sunUtc)}</span>
        </div>

        <input
          type="range"
          min={0}
          max={24}
          step={0.05}
          value={sunUtc}
          onChange={(e) => setSunUtc(Number(e.target.value))}
          aria-label="Poloha slnka (UTC)"
          className="sun-range w-full cursor-pointer"
        />

        <div className="flex items-center justify-between gap-2">
          <button
            onClick={toggleSunAuto}
            className="flex items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.04] px-2.5 py-1 text-[11px] text-zinc-300 transition-colors hover:bg-white/10"
          >
            {sunAuto ? <Pause className="size-3" /> : <Play className="size-3" />}
            {sunAuto ? "Pozastaviť" : "Deň v 10 s"}
          </button>
          <button
            onClick={() => setSunUtc(currentUtcHours())}
            className="flex items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.04] px-2.5 py-1 text-[11px] text-zinc-300 transition-colors hover:bg-white/10"
          >
            <LocateFixed className="size-3" />
            Teraz
          </button>
        </div>
      </div>

      <div className="h-px bg-white/10" />

      <div className="flex flex-col gap-2.5">
        <div className="flex items-center justify-between">
          <h2 className="flex items-center gap-2 font-display text-[13px] font-medium uppercase tracking-[0.18em] text-zinc-300">
            <Bomb className="size-4 text-orange-300" strokeWidth={1.75} />
            Simulácia
          </h2>
          {nukeMode && (
            <span className="rounded-full bg-orange-400/15 px-2 py-0.5 text-[10px] font-medium uppercase tracking-wider text-orange-300">
              aktívna
            </span>
          )}
        </div>

        <button
          role="switch"
          aria-checked={nukeMode}
          aria-label="Výbuch na klik"
          onClick={() => {
            toggleNukeMode();
            // po zapnutí režimu zavri mobilný sheet, nech sa dá hneď ťapnúť na glóbus
            if (!nukeMode) onClose?.();
          }}
          className="flex w-full items-center gap-3 rounded-xl px-2 py-2 text-left transition-colors hover:bg-white/[0.06]"
        >
          <span className="min-w-0 flex-1">
            <span className={`block text-[13px] leading-tight ${nukeMode ? "text-zinc-100" : "text-zinc-400"}`}>
              Výbuch na klik
            </span>
            <span className="block truncate text-[11px] leading-tight text-zinc-500">
              dvojklik = 2× silnejšia
            </span>
          </span>
          <span
            className={`relative h-5 w-9 shrink-0 rounded-full transition-colors ${
              nukeMode ? "bg-orange-400/80" : "bg-white/10"
            }`}
          >
            <span
              className={`absolute top-0.5 size-4 rounded-full bg-white shadow-sm transition-transform ${
                nukeMode ? "translate-x-[18px]" : "translate-x-0.5"
              }`}
            />
          </span>
        </button>

        <div className="flex items-center gap-1.5" role="group" aria-label="Sila bomby">
          {YIELDS_KT.map((kt) => (
            <button
              key={kt}
              onClick={() => setYieldKt(kt)}
              aria-pressed={yieldKt === kt}
              className={`flex-1 rounded-full border px-2 py-1 text-[11px] transition-colors ${
                yieldKt === kt
                  ? "border-orange-300/60 bg-orange-400/15 text-orange-200"
                  : "border-white/10 bg-white/[0.04] text-zinc-400 hover:bg-white/10 hover:text-white"
              }`}
            >
              {formatYield(kt)}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-1.5" role="group" aria-label="Typ výbuchu">
          {(["air", "surface"] as BurstType[]).map((b) => (
            <button
              key={b}
              onClick={() => setBurst(b)}
              aria-pressed={burst === b}
              className={`flex-1 rounded-full border px-2 py-1 text-[11px] transition-colors ${
                burst === b
                  ? "border-white/30 bg-white/[0.12] text-zinc-100"
                  : "border-white/10 bg-white/[0.04] text-zinc-400 hover:bg-white/10 hover:text-white"
              }`}
            >
              {BURST_LABELS[b]}
            </button>
          ))}
        </div>
        <p className="-mt-1 text-[10px] leading-snug text-zinc-500">
          {burst === "air"
            ? `optimálna výška ${formatHeight(blastHeightKm(yieldKt, "air"))} · najväčší dosah 5 a 1 psi`
            : "kontakt so zemou · vyšší blízky tlak (20 psi), menší ďaleký dosah"}
        </p>
      </div>
    </div>
  );
}

/** Panel vrstiev: na desktope fixne vľavo, na mobile ako bottom sheet. */
export default function LayerPanel() {
  const [open, setOpen] = useState(false);

  return (
    <>
      <aside className="absolute left-7 top-24 z-20 hidden w-64 sm:block">
        <div className="glass rounded-2xl p-4">
          <PanelContent />
        </div>
      </aside>

      <button
        onClick={() => setOpen(true)}
        aria-label="Otvoriť vrstvy"
        className="glass absolute right-4 top-[68px] z-20 flex items-center gap-2 rounded-full px-3.5 py-2 text-xs text-zinc-200 sm:hidden"
      >
        <SlidersHorizontal className="size-3.5" />
        Vrstvy
      </button>

      {open && (
        <div className="fixed inset-0 z-40 sm:hidden">
          <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={() => setOpen(false)} />
          <div className="glass absolute inset-x-4 bottom-4 max-h-[80dvh] overflow-y-auto rounded-2xl p-4">
            <PanelContent onClose={() => setOpen(false)} />
          </div>
        </div>
      )}
    </>
  );
}
