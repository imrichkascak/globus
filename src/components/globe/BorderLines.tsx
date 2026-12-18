"use client";

import { use, useEffect, useMemo } from "react";
import * as THREE from "three";
import { buildBorderBuffers } from "@/lib/border-mesh";
import { loadGlobeData } from "@/lib/globe-data";
import { useGlobeStore } from "@/store/globe-store";

/** Vrstva hraníc štátov (Natural Earth) + načítanie dát pre pickovanie. */
export default function BorderLines() {
  const data = use(loadGlobeData());
  const visible = useGlobeStore((s) => s.layers.borders);
  const setCountries = useGlobeStore((s) => s.setCountries);
  const markAsset = useGlobeStore((s) => s.markAsset);

  useEffect(() => {
    setCountries(data.countries);
    markAsset("data");
  }, [data, setCountries, markAsset]);

  const geometry = useMemo(() => {
    const { positions } = buildBorderBuffers(data.countries, 1.002);
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    return g;
  }, [data]);

  useEffect(() => () => geometry.dispose(), [geometry]);

  const material = useMemo(
    () =>
      new THREE.LineBasicMaterial({
        color: new THREE.Color(0.62, 0.78, 1.0),
        transparent: true,
        opacity: 0.55,
        depthWrite: false,
      }),
    [],
  );

  useEffect(() => () => material.dispose(), [material]);

  return <lineSegments geometry={geometry} material={material} visible={visible} frustumCulled={false} />;
}
