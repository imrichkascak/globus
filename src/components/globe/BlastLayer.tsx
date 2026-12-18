"use client";

import { useEffect, useMemo } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { angularRadius, blastZones } from "@/lib/blast";
import { latLonToVec3 } from "@/lib/geo";
import { useGlobeStore, type Blast } from "@/store/globe-store";

const RADIUS = 1.0065; // nad oblakmi (1.0045) aj „Tu si" markerom (1.006)
const geometry = new THREE.SphereGeometry(RADIUS, 96, 48);

const VERTEX = /* glsl */ `
varying vec3 vNormalW;
void main() {
  vNormalW = normalize(mat3(modelMatrix) * normal);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

// Aditívny efekt výbuchu na guli: záblesk, ohnivá guľa, tlaková vlna
// a trvalé prstence zón. Všetko v uhlovej vzdialenosti od epicentra (uCenter).
const FRAGMENT = /* glsl */ `
uniform vec3 uCenter; // jednotkový smer epicentra
uniform float uTime;  // sekundy od odpálenia
uniform float uFire;  // uhlový polomer ohnivej gule (rad, po schematickom zväčšení)
uniform float uR20;
uniform float uR5;
uniform float uR1;
uniform float uRT; // 3. st. popáleniny (medzi 5 a 1 psi)

varying vec3 vNormalW;

void main() {
  vec3 N = normalize(vNormalW);
  float ang = acos(clamp(dot(N, uCenter), -1.0, 1.0));

  // mimo najväčšej zóny (s rezervou) nič nekresliť
  if (ang > uR1 * 1.35 + 0.02) discard;

  // hrúbka linky ~ 1 px v radiánoch
  float px = fwidth(ang) * 1.2 + 0.0004;

  vec3 col = vec3(0.0);

  // 1) tlaková vlna — expanduje z 0 na 1 psi za 1,15 s (easeOutCubic)
  float tw = clamp(uTime / 1.15, 0.0, 1.0);
  float shockR = uR1 * (1.0 - pow(1.0 - tw, 3.0));
  float shockFade = 1.0 - smoothstep(0.65, 1.25, uTime);
  float shock = smoothstep(px * 3.0, 0.0, abs(ang - shockR)) * shockFade;
  col += vec3(0.85, 0.93, 1.0) * shock * 1.1;

  // rýchlejší jasný front (do 5 psi za 0,75 s)
  float tw2 = clamp(uTime / 0.75, 0.0, 1.0);
  float shock2R = uR5 * (1.0 - pow(1.0 - tw2, 3.0));
  float shock2 = smoothstep(px * 2.4, 0.0, abs(ang - shock2R)) * (1.0 - smoothstep(0.35, 0.85, uTime));
  col += vec3(1.0, 0.82, 0.55) * shock2 * 0.9;

  // 2) ohnivá guľa — vyrastie za 0,22 s, žiari ~2,8 s
  float tf = clamp(uTime / 0.22, 0.0, 1.0);
  float fireR = uFire * (0.45 + 0.55 * (1.0 - pow(1.0 - tf, 2.0)));
  float fireLife = 1.0 - smoothstep(1.1, 2.8, uTime);
  float core = smoothstep(fireR * 1.05, fireR * 0.55, ang);
  float glow = exp(-ang / max(fireR * 2.2, 0.0025)) * 0.5;
  vec3 hot = mix(vec3(1.0, 0.45, 0.12), vec3(1.0, 0.97, 0.88), smoothstep(fireR, 0.0, ang));
  col += (hot * core * 1.15 + vec3(1.0, 0.55, 0.2) * glow) * fireLife;

  // biely záblesk hneď po odpálení
  float flash = (1.0 - smoothstep(0.0, 0.22, uTime)) * smoothstep(uR5 * 1.2, 0.0, ang);
  col += vec3(1.0, 0.98, 0.94) * flash * 0.9;

  // 3) trvalé prstence zón — objavia sa, keď ich vlna dosiahne
  float z20 = smoothstep(px * 1.8, 0.0, abs(ang - uR20)) * step(uR20, shockR);
  float z5 = smoothstep(px * 1.8, 0.0, abs(ang - uR5)) * step(uR5, shockR);
  float zT = smoothstep(px * 1.8, 0.0, abs(ang - uRT)) * step(uRT, shockR);
  float z1 = smoothstep(px * 1.8, 0.0, abs(ang - uR1)) * step(uR1, shockR);
  col += vec3(1.0, 0.20, 0.16) * z20 * 0.9;
  col += vec3(1.0, 0.55, 0.12) * z5 * 0.8;
  col += vec3(1.0, 0.34, 0.80) * zT * 0.62;
  col += vec3(1.0, 0.86, 0.25) * z1 * 0.6;

  // jemný nádych vnútri 20 psi zóny
  col += vec3(1.0, 0.25, 0.15) * smoothstep(uR20, uR20 * 0.15, ang) * step(uR20, shockR) * 0.10;

  gl_FragColor = vec4(col, 1.0);
}
`;

/** Zapíše čas do uniformu (mimo komponentu — React Compiler nedovolí
 *  priraďovať do hodnôt z hookov priamo v useFrame). */
function setTime(uniforms: Record<string, THREE.IUniform>, t: number) {
  uniforms.uTime.value = t;
}

/** Jeden výbuch: vlastný aditívny shader na zdieľanej guli. */
function BlastMesh({ blast }: { blast: Blast }) {
  const reducedMotion = useMemo(
    () => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches,
    [],
  );

  const material = useMemo(() => {
    const zones = blastZones(blast.yieldKt, blast.burst);
    const [x, y, z] = latLonToVec3(blast.lat, blast.lon, 1);
    return new THREE.ShaderMaterial({
      vertexShader: VERTEX,
      fragmentShader: FRAGMENT,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uCenter: { value: new THREE.Vector3(x, y, z) },
        uTime: { value: 0 },
        uFire: { value: angularRadius(zones.fireballKm) },
        uR20: { value: angularRadius(zones.psi20Km) },
        uR5: { value: angularRadius(zones.psi5Km) },
        uR1: { value: angularRadius(zones.psi1Km) },
        uRT: { value: angularRadius(zones.thermalKm) },
      },
    });
  }, [blast]);

  useEffect(() => () => material.dispose(), [material]);

  useFrame(() => {
    // pri prefers-reduced-motion: rovno finálny stav (prstence bez animácie)
    setTime(material.uniforms, reducedMotion ? 30 : (performance.now() - blast.start) / 1000);
  });

  return (
    <mesh geometry={geometry} renderOrder={4}>
      <primitive object={material} attach="material" />
    </mesh>
  );
}

/** Všetky aktívne výbuchy (max 6, staršie sa pri novom odpálení zahodia). */
export default function BlastLayer() {
  const blasts = useGlobeStore((s) => s.blasts);
  if (blasts.length === 0) return null;
  return (
    <group>
      {blasts.map((b) => (
        <BlastMesh key={b.id} blast={b} />
      ))}
    </group>
  );
}
