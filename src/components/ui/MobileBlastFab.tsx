"use client";

import { Bomb } from "lucide-react";
import { YIELDS_KT, formatYield } from "@/lib/blast";
import { useGlobeStore } from "@/store/globe-store";

/**
 * Mobilné rýchle ovládanie výbuchu: plávajúce tlačidlo vpravo dole (len < sm).
 * Jeden ťap zapne/vypne režim bez otvárania panela vrstiev; keď je aktívny,
 * nad ním sa ukáže sila (ťap cyklí 15 kt → 100 kt → 1 Mt) a nápoveda dvojtap = 2×.
 */
export default function MobileBlastFab() {
  const nukeMode = useGlobeStore((s) => s.nukeMode);
  const toggleNukeMode = useGlobeStore((s) => s.toggleNukeMode);
  const yieldKt = useGlobeStore((s) => s.yieldKt);
  const setYieldKt = useGlobeStore((s) => s.setYieldKt);

  const cycleYield = () => {
    const i = YIELDS_KT.findIndex((k) => k === yieldKt);
    setYieldKt(YIELDS_KT[(i + 1) % YIELDS_KT.length]);
  };

  return (
    <div className="absolute bottom-[72px] right-4 z-30 flex flex-col items-end gap-2 sm:hidden">
      {nukeMode && (
        <div className="flex items-center gap-1.5">
          <span className="glass pointer-events-none rounded-full px-2.5 py-1 text-[10px] leading-none text-zinc-300">
            dvojtap = 2×
          </span>
          <button
            onClick={cycleYield}
            aria-label={`Sila bomby ${formatYield(yieldKt)} - zmeniť`}
            className="glass rounded-full px-2.5 py-1 font-mono text-[11px] leading-none text-orange-200"
          >
            {formatYield(yieldKt)}
          </button>
        </div>
      )}
      <button
        role="switch"
        aria-checked={nukeMode}
        aria-label={nukeMode ? "Vypnúť režim výbuchu" : "Zapnúť režim výbuchu"}
        onClick={toggleNukeMode}
        className={`relative grid size-12 place-items-center rounded-full transition-colors ${
          nukeMode
            ? "bg-orange-400 text-slate-950 shadow-[0_0_22px_rgba(251,146,60,0.55)]"
            : "glass text-zinc-200"
        }`}
      >
        {nukeMode && (
          <span className="pointer-events-none absolute inset-0 animate-ping rounded-full bg-orange-400/30 motion-reduce:animate-none" />
        )}
        <Bomb className="relative size-5" strokeWidth={1.9} />
      </button>
    </div>
  );
}
