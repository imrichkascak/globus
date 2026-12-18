"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Html } from "@react-three/drei";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { isFrontFacing, latLonToVec3 } from "@/lib/geo";

/** Fallback, keď geolokácia nie je dostupná alebo je zamietnutá (Bratislava). */
export const HERE_FALLBACK = { lat: 48.1486, lon: 17.1077 };

const RADIUS = 1.006; // nad oblakmi (1.0045)
const SIZE = 0.12; // veľkosť billboardu v svetových jednotkách
const DESIRED_PX = 64; // konštantná veľkosť markera na obrazovke (ako mapová špendlíková ikona)

const VERTEX = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

// Červený „you are here" marker: jadro + dva pulzujúce prstence + jemný glow.
// Farby sú sRGB-ish priamo (ShaderMaterial nerobí konverziu).
const FRAGMENT = /* glsl */ `
uniform float uTime;
varying vec2 vUv;

void main() {
  vec2 p = vUv * 2.0 - 1.0;
  float r = length(p);

  float core = smoothstep(0.26, 0.16, r);
  float glow = smoothstep(0.62, 0.0, r) * 0.32;

  float rings = 0.0;
  for (int i = 0; i < 2; i++) {
    float ph = fract(uTime * 0.45 + float(i) * 0.5);
    float rad = 0.28 + ph * 0.66;
    float w = 0.055 * (1.0 - ph * 0.55);
    rings += smoothstep(w, 0.0, abs(r - rad)) * (1.0 - ph) * 0.85;
  }

  float a = clamp(core + glow + rings, 0.0, 1.0);
  if (a < 0.004) discard;

  vec3 col = mix(vec3(1.0, 0.86, 0.84), vec3(1.0, 0.15, 0.12), clamp(core + rings, 0.0, 1.0));
  gl_FragColor = vec4(col, a * 0.95);
}
`;

/** Zapíše čas animácie do uniformu (mimo komponentu — React Compiler nedovolí
 *  priraďovať do hodnôt z hookov priamo v useFrame). */
function setTime(uniforms: Record<string, THREE.IUniform>, t: number) {
  uniforms.uTime.value = t;
}

/**
 * Červený bod „Tu si" na povrchu glóbu.
 * Poloha = geolokácia prehliadača; ak nie je, použije sa Bratislava.
 */
export default function YouAreHere() {
  const [here, setHere] = useState(HERE_FALLBACK);
  const meshRef = useRef<THREE.Mesh>(null);
  const labelRef = useRef<HTMLDivElement>(null);
  const camera = useThree((s) => s.camera);

  useEffect(() => {
    if (!navigator.geolocation) return;
    let alive = true;
    navigator.geolocation.getCurrentPosition(
      (p) => {
        if (alive) setHere({ lat: p.coords.latitude, lon: p.coords.longitude });
      },
      () => {
        /* zamietnuté / nedostupné → zostane fallback */
      },
      { timeout: 6000, maximumAge: 600_000 },
    );
    return () => {
      alive = false;
    };
  }, []);

  const position = useMemo(() => {
    const [x, y, z] = latLonToVec3(here.lat, here.lon, RADIUS);
    return new THREE.Vector3(x, y, z);
  }, [here]);

  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: VERTEX,
        fragmentShader: FRAGMENT,
        transparent: true,
        depthWrite: false,
        uniforms: { uTime: { value: 0 } },
      }),
    [],
  );

  useEffect(() => () => material.dispose(), [material]);

  const reducedMotion = useMemo(
    () => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches,
    [],
  );

  useFrame((state) => {
    const mesh = meshRef.current;
    if (!mesh) return;
    mesh.quaternion.copy(camera.quaternion); // billboard — vždy čelí kamere
    // konštantná veľkosť na obrazovke bez ohľadu na vzdialenosť kamery
    const cam = state.camera as THREE.PerspectiveCamera;
    const dist = cam.position.distanceTo(position);
    const worldPerPx = (2 * Math.tan((cam.fov * Math.PI) / 360) * dist) / state.size.height;
    mesh.scale.setScalar((DESIRED_PX * worldPerPx) / SIZE);
    setTime(material.uniforms, reducedMotion ? 0.2 : state.clock.elapsedTime);

    const label = labelRef.current;
    if (label) {
      const facing = isFrontFacing(
        [position.x, position.y, position.z],
        [camera.position.x, camera.position.y, camera.position.z],
      );
      label.style.opacity = facing ? "1" : "0";
    }
  });

  return (
    <group position={position}>
      <mesh ref={meshRef} renderOrder={6}>
        <planeGeometry args={[SIZE, SIZE]} />
        <primitive object={material} attach="material" />
      </mesh>
      <Html center zIndexRange={[25, 0]} style={{ pointerEvents: "none" }}>
        <div
          ref={labelRef}
          data-testid="here-label"
          className="glass -translate-y-8 whitespace-nowrap rounded-full px-2.5 py-1 text-[11px] font-medium leading-none text-red-100 shadow-lg transition-opacity duration-200"
        >
          <span className="mr-1.5 inline-block size-1.5 rounded-full bg-red-500 align-middle" />
          Tu si
        </div>
      </Html>
    </group>
  );
}
