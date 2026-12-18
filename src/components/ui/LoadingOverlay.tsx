"use client";

import { Globe2 } from "lucide-react";
import { useEffect, useState } from "react";
import { useGlobeStore } from "@/store/globe-store";

/** Úvodná clona, kým sa nenačítajú textúry a dáta. */
export default function LoadingOverlay() {
  const assets = useGlobeStore((s) => s.assets);
  const loaded = assets.textures && assets.data;
  const [visible, setVisible] = useState(true);

  useEffect(() => {
    if (!loaded) return;
    const t = setTimeout(() => setVisible(false), 750);
    return () => clearTimeout(t);
  }, [loaded]);

  if (!visible) return null;

  return (
    <div
      className={`fixed inset-0 z-50 flex items-center justify-center bg-[#03050c] transition-opacity duration-700 ${
        loaded ? "pointer-events-none opacity-0" : "opacity-100"
      }`}
    >
      <div className="flex flex-col items-center gap-5">
        <div className="relative size-14">
          <div className="absolute inset-0 rounded-full border border-white/10" />
          <div className="absolute inset-0 animate-spin rounded-full border-2 border-transparent border-t-sky-300 [animation-duration:1.1s]" />
          <Globe2 className="absolute inset-0 m-auto size-6 text-sky-200/80" strokeWidth={1.5} />
        </div>
        <p className="font-display text-sm font-medium tracking-[0.35em] text-zinc-200">GLOBUS</p>
        <p className="text-xs text-zinc-500">{loaded ? "Pripravené" : "Načítavam planétu…"}</p>
      </div>
    </div>
  );
}
