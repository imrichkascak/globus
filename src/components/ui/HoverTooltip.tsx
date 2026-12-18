"use client";

import { useEffect, useRef } from "react";
import { countryNameSk } from "@/lib/geo";
import { useGlobeStore } from "@/store/globe-store";

/** Tooltip s názvom štátu, ktorý sa drží pri kurzore (bez re-renderu na pohyb). */
export default function HoverTooltip() {
  const hover = useGlobeStore((s) => s.hover);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      const el = ref.current;
      if (el) el.style.transform = `translate3d(${e.clientX + 14}px, ${e.clientY + 16}px, 0)`;
    };
    window.addEventListener("pointermove", onMove);
    return () => window.removeEventListener("pointermove", onMove);
  }, []);

  if (!hover) return null;

  return (
    <div
      ref={ref}
      className="pointer-events-none fixed left-0 top-0 z-30 rounded-full border border-white/10 bg-slate-950/80 px-3 py-1 text-xs font-medium text-white shadow-lg backdrop-blur-md"
    >
      {countryNameSk(hover)}
    </div>
  );
}
