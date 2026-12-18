"use client";

import { use, useEffect, useMemo } from "react";
import * as THREE from "three";
import { buildContourBuffers } from "@/lib/contour-mesh";
import { loadGlobeData } from "@/lib/globe-data";
import { useGlobeStore } from "@/store/globe-store";

const CONTOUR_RADIUS = 1.0012;

/** Vrstva vrstevníc (marching squares z reálnych výškových dát). */
export default function ContourLines() {
  const data = use(loadGlobeData());
  const visible = useGlobeStore((s) => s.layers.contours);

  const geometry = useMemo(() => {
    const { positions, colors } = buildContourBuffers(data.contours, CONTOUR_RADIUS);
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    g.setAttribute("color", new THREE.BufferAttribute(colors, 3));
    return g;
  }, [data]);

  useEffect(() => () => geometry.dispose(), [geometry]);

  const material = useMemo(
    () =>
      new THREE.LineBasicMaterial({
        vertexColors: true,
        transparent: true,
        opacity: 0.85,
        depthWrite: false,
      }),
    [],
  );

  useEffect(() => () => material.dispose(), [material]);

  return <lineSegments geometry={geometry} material={material} visible={visible} frustumCulled={false} />;
}
