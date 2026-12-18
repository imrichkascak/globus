import { Globe2 } from "lucide-react";

/** Hlavička s logom vľavo hore. */
export default function TopBar() {
  return (
    <header className="pointer-events-none absolute left-4 top-5 z-20 flex select-none items-center gap-2.5 sm:left-7 sm:top-6 sm:gap-3">
      <div className="grid size-9 place-items-center rounded-full border border-sky-300/30 bg-sky-300/10 text-sky-200 shadow-[0_0_30px_rgba(125,211,252,0.25)] backdrop-blur-md sm:size-10">
        <Globe2 className="size-4.5 sm:size-5" strokeWidth={1.5} />
      </div>
      <div>
        <h1 className="font-display text-base font-semibold leading-none tracking-[0.32em] text-white sm:text-lg">
          GLOBUS
        </h1>
        <p className="mt-1 hidden text-[11px] leading-none tracking-wide text-zinc-400 sm:block">
          interaktívny 3D glóbus Zeme
        </p>
      </div>
    </header>
  );
}
