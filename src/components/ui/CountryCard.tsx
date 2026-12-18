"use client";

import { MapPin, Users, X } from "lucide-react";
import { useEffect } from "react";
import { continentSk, countryNameSk, formatNumber } from "@/lib/geo";
import { useGlobeStore } from "@/store/globe-store";

/** Karta vybraného štátu (klik na glóbus). Zatvára sa Esc alebo X. */
export default function CountryCard() {
  const selected = useGlobeStore((s) => s.selected);
  const setSelected = useGlobeStore((s) => s.setSelected);

  useEffect(() => {
    if (!selected) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setSelected(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [selected, setSelected]);

  if (!selected) return null;

  const name = countryNameSk(selected);
  const continent = continentSk(selected.cont);

  return (
    <div className="glass absolute bottom-20 left-4 right-16 z-20 rounded-2xl p-4 sm:bottom-24 sm:left-7 sm:right-auto sm:w-72">
      <button
        onClick={() => setSelected(null)}
        aria-label="Zavrieť detail"
        className="absolute right-3 top-3 text-zinc-400 transition-colors hover:text-white"
      >
        <X className="size-4" />
      </button>

      <p className="pr-6 font-display text-lg font-semibold leading-tight text-white">{name}</p>

      <div className="mt-1.5 flex flex-wrap items-center gap-2 text-[11px] text-zinc-400">
        {selected.a3 && (
          <span className="rounded-md border border-white/10 bg-white/[0.05] px-1.5 py-0.5 font-mono tracking-wide">
            {selected.a3}
          </span>
        )}
        {continent && (
          <span className="flex items-center gap-1">
            <MapPin className="size-3" />
            {continent}
          </span>
        )}
      </div>

      {selected.pop != null && (
        <div className="mt-3 flex items-baseline gap-2 border-t border-white/10 pt-3">
          <Users className="size-4 translate-y-0.5 text-sky-300" strokeWidth={1.75} />
          <span className="text-base tabular-nums text-zinc-100">{formatNumber(selected.pop)}</span>
          <span className="text-xs text-zinc-500">obyvateľov</span>
        </div>
      )}
    </div>
  );
}
