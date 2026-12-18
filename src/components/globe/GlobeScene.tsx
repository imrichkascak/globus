"use client";

import { Suspense } from "react";
import { Stars } from "@react-three/drei";
import { Canvas } from "@react-three/fiber";
import Atmosphere from "./Atmosphere";
import BlastLayer from "./BlastLayer";
import BorderLines from "./BorderLines";
import CameraRig from "./CameraRig";
import Clouds from "./Clouds";
import ContourLines from "./ContourLines";
import Globe from "./Globe";
import Graticule from "./Graticule";
import YouAreHere from "./YouAreHere";

/** Plátno scény: glóbus, atmosféra, vektorové vrstvy, hviezdy a kamera. */
export default function GlobeScene() {
  return (
    <Canvas
      dpr={[1, 2]}
      gl={{ antialias: true, powerPreference: "high-performance" }}
      camera={{ fov: 35, near: 0.05, far: 300 }}
    >
      <color attach="background" args={["#03050c"]} />
      <Stars radius={90} depth={60} count={7000} factor={3.4} saturation={0} fade speed={0.35} />
      <Suspense fallback={null}>
        <Globe />
        <Clouds />
        <Atmosphere />
        <BorderLines />
        <ContourLines />
        <Graticule />
        <YouAreHere />
        <BlastLayer />
      </Suspense>
      <CameraRig />
    </Canvas>
  );
}
