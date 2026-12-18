"use client";

import { useEffect, useMemo } from "react";
import * as THREE from "three";
import { latLonToVec3 } from "@/lib/geo";
import { useGlobeStore } from "@/store/globe-store";

const RADIUS = 1.0008;

/** Kartografická mriežka: poludníky a rovnobežky po 15°. */
function buildGraticule(): Float32Array {
  const pts: number[] = [];
  const push = (lat1: number, lon1: number, lat2: number, lon2: number) => {
    pts.push(...latLonToVec3(lat1, lon1, RADIUS), ...latLonToVec3(lat2, lon2, RADIUS));
  };
  for (let lon = -180; lon < 180; lon += 15) {
    for (let lat = -80; lat < 80; lat += 5) push(lat, lon, lat + 5, lon);
  }
  for (let lat = -75; lat <= 75; lat += 15) {
    for (let lon = -180; lon < 180; lon += 5) push(lat, lon, lat, lon + 5);
  }
  return new Float32Array(pts);
}

export default function Graticule() {
  const visible = useGlobeStore((s) => s.layers.grid);

  const geometry = useMemo(() => {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(buildGraticule(), 3));
    return g;
  }, []);

  useEffect(() => () => geometry.dispose(), [geometry]);

  const material = useMemo(
    () =>
      new THREE.LineBasicMaterial({
        color: new THREE.Color(0.45, 0.68, 0.95),
        transparent: true,
        opacity: 0.22,
        depthWrite: false,
      }),
    [],
  );

  useEffect(() => () => material.dispose(), [material]);

  return <lineSegments geometry={geometry} material={material} visible={visible} frustumCulled={false} />;
}
