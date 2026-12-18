"use client";

import { useEffect, useMemo, useRef } from "react";
import { useFrame, useLoader } from "@react-three/fiber";
import * as THREE from "three";
import { sunDirForUtcHour } from "@/lib/geo";
import { useGlobeStore } from "@/store/globe-store";

const VERTEX = /* glsl */ `
varying vec2 vUv;
varying vec3 vNormalW;

void main() {
  vUv = uv;
  vNormalW = normalize(mat3(modelMatrix) * normal);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

// Oblaky sú sRGB-ish hodnoty priamo (ShaderMaterial nerobí konverziu;
// rovnaký prístup ako manuálna gama korekcia v Globe.tsx).
const FRAGMENT = /* glsl */ `
uniform sampler2D uCloudTex;
uniform vec3 uSunDir;
uniform float uOpacity;

varying vec2 vUv;
varying vec3 vNormalW;

void main() {
  float c = texture2D(uCloudTex, vUv).r;
  float ndl = dot(normalize(vNormalW), uSunDir);
  float light = smoothstep(-0.18, 0.42, ndl);
  vec3 col = mix(vec3(0.13, 0.17, 0.26), vec3(0.97, 0.96, 0.93), light);
  float alpha = c * uOpacity * mix(0.10, 0.9, light);
  gl_FragColor = vec4(col, alpha);
}
`;

/** Textúra oblakov je šedá (intenzita v R=G=B), bez sRGB konverzie a s wrapom cez antimeridián. */
class CloudTextureLoader extends THREE.TextureLoader {
  override load(...args: Parameters<THREE.TextureLoader["load"]>) {
    const tex = super.load(...args);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
    tex.anisotropy = 4;
    return tex;
  }
}

const RADIUS = 1.0045; // nad povrchom, hranicami (1.002) aj vrstevnicami (1.0012)
const DRIFT = 0.012; // rad/s ≈ 9 minút na celý obeh

/** Vrstva oblakov: polopriesvitná guľa nad povrchom, ktorá sa pomaly posúva na východ. */
export default function Clouds() {
  const tex = useLoader(CloudTextureLoader, "/data/earth-clouds.webp");
  const meshRef = useRef<THREE.Mesh>(null);
  const markAsset = useGlobeStore((s) => s.markAsset);

  useEffect(() => {
    markAsset("textures");
  }, [markAsset]);

  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: VERTEX,
        fragmentShader: FRAGMENT,
        transparent: true,
        depthWrite: false,
        uniforms: {
          uCloudTex: { value: tex },
          uSunDir: { value: new THREE.Vector3(1, 0, 0) },
          uOpacity: { value: 1 },
        },
      }),
    [tex],
  );

  useEffect(() => () => material.dispose(), [material]);

  // store → viditeľnosť, poloha slnka a drift (každý frame, bez re-renderu)
  useFrame((_, delta) => {
    const mesh = meshRef.current;
    if (!mesh) return;
    const state = useGlobeStore.getState();
    mesh.visible = state.layers.clouds;
    if (!mesh.visible) return;
    const [x, y, z] = sunDirForUtcHour(state.sunUtc);
    (material.uniforms.uSunDir.value as THREE.Vector3).set(x, y, z);
    mesh.rotation.y = (mesh.rotation.y + delta * DRIFT) % (Math.PI * 2);
  });

  return (
    <mesh ref={meshRef} renderOrder={2}>
      <sphereGeometry args={[RADIUS, 128, 64]} />
      <primitive object={material} attach="material" />
    </mesh>
  );
}
