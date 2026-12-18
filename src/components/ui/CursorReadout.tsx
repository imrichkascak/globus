"use client";

import { formatCoords } from "@/lib/geo";
import { useGlobeStore } from "@/store/globe-store";

/** Zemepisné súradnice bodu pod kurzorom (desktop). */
export default function CursorReadout() {
  const cursor = useGlobeStore((s) => s.cursor);

  return (
    <div className="pointer-events-none absolute bottom-24 right-7 z-10 hidden font-mono text-[11px] tracking-wide text-zinc-500 lg:block">
      {cursor ? formatCoords(cursor.lat, cursor.lon) : "pohybuj kurzorom po glóbuse"}
    </div>
  );
}
