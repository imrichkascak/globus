"use client";

import { Bomb, Trash2 } from "lucide-react";
import {
  blastHeightKm,
  blastNote,
  blastZones,
  formatHeight,
  formatKm,
  formatYield,
} from "@/lib/blast";
import { formatCoords } from "@/lib/geo";
import { useGlobeStore } from "@/store/globe-store";

const ZONE_ROWS = [
  { key: "psi20Km", label: "20 psi", hint: "úplná deštrukcia", dot: "bg-red-500" },
  { key: "psi5Km", label: "5 psi", hint: "ťažko poškodené", dot: "bg-orange-400" },
  { key: "thermalKm", label: "3. st.", hint: "popáleniny kože", dot: "bg-fuchsia-400" },
  { key: "psi1Km", label: "1 psi", hint: "rozbité okná", dot: "bg-yellow-300" },
  { key: "fireballKm", label: "oheň", hint: "ohnivá guľa", dot: "bg-amber-100" },
] as const;

/**
 * Karta posledného výbuchu: reálne rozmery zón (km), typ výbuchu + vyčistenie.
 * Na mobile je kompaktná (šírka obrazovky, chipy zón namiesto riadkov s hintmi),
 * aby nezakrývala polovicu glóbu; od `sm` hore je detailná verzia s poznámkou.
 */
export default function BlastInfo() {
  const blasts = useGlobeStore((s) => s.blasts);
  const clearBlasts = useGlobeStore((s) => s.clearBlasts);
  const last = blasts[blasts.length - 1];
  if (!last) return null;

  const zones = blastZones(last.yieldKt, last.burst);
  const burstLine =
    last.burst === "air"
      ? `vzdušný výbuch · výška ${formatHeight(blastHeightKm(last.yieldKt, last.burst))}`
      : "povrchový výbuch · kontakt so zemou";
  const mobileSub = `${burstLine.replace(" výbuch", "")} · ${formatCoords(last.lat, last.lon)}`;

  return (
    <div className="glass absolute inset-x-4 top-[112px] z-20 rounded-2xl p-2.5 sm:inset-x-auto sm:right-7 sm:top-24 sm:w-64 sm:p-3.5">
      <div className="flex items-start justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          <Bomb className="size-4 shrink-0 text-orange-300" strokeWidth={1.75} />
          <div className="min-w-0">
            <p className="font-display text-[15px] font-semibold leading-none text-white">
              {formatYield(last.yieldKt)}
              {last.double && (
                <span className="ml-2 rounded-full bg-orange-400/15 px-1.5 py-0.5 align-middle text-[10px] font-medium uppercase tracking-wider text-orange-300">
                  ×2 dvojklik
                </span>
              )}
            </p>
            {/* mobil: typ výbuchu + súradnice v jednom riadku */}
            <p className="mt-1 truncate text-[10px] leading-tight text-zinc-400 sm:hidden">{mobileSub}</p>
            {/* desktop: súradnice + typ výbuchu zvlášť */}
            <p className="mt-1 hidden font-mono text-[10px] tracking-wide text-zinc-500 sm:block">
              {formatCoords(last.lat, last.lon)}
            </p>
            <p className="mt-0.5 hidden text-[10px] leading-tight text-zinc-400 sm:block">{burstLine}</p>
          </div>
        </div>
        <button
          onClick={clearBlasts}
          aria-label="Vyčistiť výbuchy"
          title="Vyčistiť výbuchy"
          className="shrink-0 rounded-full p-1 text-zinc-400 transition-colors hover:bg-white/10 hover:text-white"
        >
          <Trash2 className="size-3.5" />
        </button>
      </div>

      {/* mobil: kompaktné chipy zón (bez hintov) */}
      <ul className="mt-2 flex flex-wrap gap-x-2.5 gap-y-1 border-t border-white/10 pt-2 sm:hidden">
        {ZONE_ROWS.map(({ key, label, dot }) => (
          <li key={key} className="flex items-center gap-1 text-[10px] leading-none">
            <span className={`size-1.5 shrink-0 rounded-full ${dot}`} />
            <span className="font-mono text-zinc-300">{label}</span>
            <span className="tabular-nums text-zinc-100">{formatKm(zones[key])}</span>
          </li>
        ))}
      </ul>

      {/* desktop: riadky s hintom */}
      <ul className="mt-3 hidden flex-col gap-1.5 border-t border-white/10 pt-3 sm:flex">
        {ZONE_ROWS.map(({ key, label, hint, dot }) => (
          <li key={key} className="flex items-center gap-2 text-[11px]">
            <span className={`size-1.5 shrink-0 rounded-full ${dot}`} />
            <span className="w-10 shrink-0 font-mono text-zinc-300">{label}</span>
            <span className="min-w-0 flex-1 truncate text-zinc-500">{hint}</span>
            <span className="shrink-0 tabular-nums text-zinc-200">{formatKm(zones[key])}</span>
          </li>
        ))}
      </ul>

      <p className="mt-2.5 hidden text-[10px] leading-snug text-zinc-500 sm:block">{blastNote(last.burst)}</p>
    </div>
  );
}
