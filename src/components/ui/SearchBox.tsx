"use client";

import { Search, X } from "lucide-react";
import { useMemo, useRef, useState } from "react";
import { CITIES, type City } from "@/data/cities";
import { useGlobeStore } from "@/store/globe-store";

const normalize = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();

/** Vyhľadávanie mesta s fly-to (bez diakritiky). */
export default function SearchBox() {
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const flyTo = useGlobeStore((s) => s.flyTo);

  const results = useMemo(() => {
    const needle = normalize(q.trim());
    if (!needle) return [];
    return CITIES.filter((c) => normalize(c.name).includes(needle)).slice(0, 6);
  }, [q]);

  const go = (city: City) => {
    flyTo(city.lat, city.lon, 1.85);
    setQ("");
    setOpen(false);
    inputRef.current?.blur();
  };

  return (
    <div className="absolute right-4 top-5 z-30 w-40 sm:right-7 sm:top-6 sm:w-64">
      <div className="glass flex h-10 items-center gap-2 rounded-full px-3.5 focus-within:border-sky-300/40">
        <Search className="size-4 shrink-0 text-zinc-400" strokeWidth={1.75} />
        <input
          ref={inputRef}
          value={q}
          onChange={(e) => {
            setQ(e.target.value);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          onBlur={() => setTimeout(() => setOpen(false), 120)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && results[0]) go(results[0]);
            if (e.key === "Escape") {
              setQ("");
              setOpen(false);
              inputRef.current?.blur();
            }
          }}
          placeholder="Hľadaj mesto…"
          aria-label="Hľadať mesto"
          className="w-full bg-transparent text-sm text-zinc-100 placeholder:text-zinc-500 focus:outline-none"
        />
        {q && (
          <button onClick={() => setQ("")} aria-label="Vymazať" className="text-zinc-500 hover:text-white">
            <X className="size-3.5" />
          </button>
        )}
      </div>

      {open && results.length > 0 && (
        <ul className="glass absolute left-0 right-0 top-12 overflow-hidden rounded-2xl p-1">
          {results.map((c) => (
            <li key={c.name}>
              <button
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => go(c)}
                className="flex w-full items-center justify-between gap-3 rounded-xl px-3 py-2 text-left text-sm text-zinc-200 hover:bg-white/10"
              >
                <span>{c.name}</span>
                <span className="font-mono text-[10px] text-zinc-500">
                  {c.lat.toFixed(1)}°, {c.lon.toFixed(1)}°
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
