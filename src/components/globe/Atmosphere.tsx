"use client";

import { useEffect, useMemo } from "react";
import * as THREE from "three";
import { sunDirForUtcHour } from "@/lib/geo";
import { useGlobeStore } from "@/store/globe-store";

const VERTEX = /* glsl */ `
varying vec3 vNormalV;
varying vec3 vNormalW;
void main() {
  vNormalV = normalize(normalMatrix * normal);
  vNormalW = normalize(mat3(modelMatrix) * normal);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

const FRAGMENT = /* glsl */ `
uniform vec3 uSunDir;
varying vec3 vNormalV;
varying vec3 vNormalW;
void main() {
  float i = pow(max(0.62 - dot(vNormalV, vec3(0.0, 0.0, 1.0)), 0.0), 3.0);
  float sun = smoothstep(-0.7, 0.6, dot(normalize(vNormalW), uSunDir));
  vec3 col = vec3(0.32, 0.56, 1.0) * i * (0.35 + 0.95 * sun);
  gl_FragColor = vec4(pow(col, vec3(1.0 / 2.2)), 1.0);
}
`;

/** Atmosférický obal — additívny fresnel halo, jasnejší na strane dňa. */
export default function Atmosphere() {
  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: VERTEX,
        fragmentShader: FRAGMENT,
        uniforms: { uSunDir: { value: new THREE.Vector3(1, 0, 0) } },
        side: THREE.BackSide,
        blending: THREE.AdditiveBlending,
        transparent: true,
        depthWrite: false,
      }),
    [],
  );

  useEffect(() => () => material.dispose(), [material]);

  useEffect(() => {
    const apply = (s: ReturnType<typeof useGlobeStore.getState>) => {
      const [x, y, z] = sunDirForUtcHour(s.sunUtc);
      material.uniforms.uSunDir.value.set(x, y, z);
    };
    apply(useGlobeStore.getState());
    return useGlobeStore.subscribe(apply);
  }, [material]);

  return (
    <mesh material={material}>
      <sphereGeometry args={[1.05, 64, 32]} />
    </mesh>
  );
}
