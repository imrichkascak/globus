"use client";

import dynamic from "next/dynamic";
import BlastInfo from "./ui/BlastInfo";
import CountryCard from "./ui/CountryCard";
import CursorReadout from "./ui/CursorReadout";
import HoverTooltip from "./ui/HoverTooltip";
import LayerPanel from "./ui/LayerPanel";
import LoadingOverlay from "./ui/LoadingOverlay";
import MobileBlastFab from "./ui/MobileBlastFab";
import SearchBox from "./ui/SearchBox";
import TopBar from "./ui/TopBar";
import ViewPresets from "./ui/ViewPresets";

// WebGL scéna sa načíta až na klientovi (žiadne SSR pre three.js)
const GlobeScene = dynamic(() => import("./globe/GlobeScene"), {
  ssr: false,
  loading: () => null,
});

export default function GlobeApp() {
  return (
    <main className="relative h-dvh w-full overflow-hidden bg-[#03050c] font-sans text-zinc-100">
      <div className="absolute inset-0 cursor-grab active:cursor-grabbing">
        <GlobeScene />
      </div>

      {/* jemná vignette pre hĺbku */}
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_center,transparent_58%,rgba(1,3,8,0.6)_100%)]" />

      <TopBar />
      <SearchBox />
      <LayerPanel />
      <MobileBlastFab />
      <ViewPresets />
      <CountryCard />
      <BlastInfo />
      <CursorReadout />
      <HoverTooltip />
      <LoadingOverlay />
    </main>
  );
}
