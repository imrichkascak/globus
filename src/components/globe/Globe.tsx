"use client";

import { use, useEffect, useMemo, useRef } from "react";
import { useFrame, useLoader, type ThreeEvent } from "@react-three/fiber";
import * as THREE from "three";
import { TAP_SETTLE_MS, isDoubleTap } from "@/lib/blast";
import { countryAt, sunDirForUtcHour, vec3ToLatLon } from "@/lib/geo";
import { useGlobeStore } from "@/store/globe-store";

// ------------------------------------------------------------------ shadery

const VERTEX = /* glsl */ `
varying vec2 vUv;
varying vec3 vNormalW;
varying vec3 vPosW;

void main() {
  vUv = uv;
  vNormalW = normalize(mat3(modelMatrix) * normal);
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vPosW = wp.xyz;
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`;

const FRAGMENT = /* glsl */ `
uniform sampler2D uDayTex;
uniform sampler2D uNightTex;
uniform sampler2D uElevTex;
uniform vec3 uSunDir;
uniform float uShowDay;
uniform float uShowNight;
uniform float uShowRelief;

varying vec2 vUv;
varying vec3 vNormalW;
varying vec3 vPosW;

vec3 toLinear(vec3 c) { return pow(c, vec3(2.2)); }

// Hypsometrická škála (sRGB hodnoty prevedené do lineárneho priestoru)
vec3 hypso(float h) {
  vec3 c1 = toLinear(vec3(0.16, 0.35, 0.24));
  vec3 c2 = toLinear(vec3(0.35, 0.50, 0.27));
  vec3 c3 = toLinear(vec3(0.63, 0.60, 0.37));
  vec3 c4 = toLinear(vec3(0.73, 0.54, 0.33));
  vec3 c5 = toLinear(vec3(0.53, 0.39, 0.31));
  vec3 c6 = toLinear(vec3(0.62, 0.58, 0.54));
  vec3 c7 = toLinear(vec3(0.96, 0.96, 0.94));
  vec3 c = mix(c1, c2, smoothstep(40.0, 450.0, h));
  c = mix(c, c3, smoothstep(450.0, 950.0, h));
  c = mix(c, c4, smoothstep(950.0, 1700.0, h));
  c = mix(c, c5, smoothstep(1700.0, 2700.0, h));
  c = mix(c, c6, smoothstep(2700.0, 3700.0, h));
  c = mix(c, c7, smoothstep(3700.0, 5000.0, h));
  return c;
}

void main() {
  vec3 N = normalize(vNormalW);
  vec3 V = normalize(cameraPosition - vPosW);
  float ndl = dot(N, uSunDir);
  float dayMix = smoothstep(-0.10, 0.16, ndl);

  vec3 dayCol = texture2D(uDayTex, vUv).rgb;
  float elevM = texture2D(uElevTex, vUv).r * 6000.0;
  float land = step(2.0, elevM);

  // Reliéf: hypsometrická tint + hillshade z výškovej textúry
  if (uShowRelief > 0.5) {
    vec2 px = vec2(1.0 / 2048.0, 1.0 / 1024.0);
    float hE = texture2D(uElevTex, vUv + vec2(px.x, 0.0)).r * 6000.0;
    float hW = texture2D(uElevTex, vUv - vec2(px.x, 0.0)).r * 6000.0;
    float hN = texture2D(uElevTex, vUv + vec2(0.0, px.y)).r * 6000.0;
    float hS = texture2D(uElevTex, vUv - vec2(0.0, px.y)).r * 6000.0;
    float dx = (hE - hW) / (2.0 * 19500.0);
    float dy = (hN - hS) / (2.0 * 19500.0);
    float k = 22.0;
    vec3 n = normalize(vec3(-dx * k, -dy * k, 1.0));
    vec3 L = normalize(vec3(-0.55, 0.45, 0.70));
    float shade = clamp(dot(n, L) / L.z, 0.3, 1.55);
    vec3 rel = hypso(elevM) * mix(1.0, shade, 0.9);
    dayCol = mix(dayCol, rel, 0.92 * land);
  }

  vec3 base = vec3(0.010, 0.016, 0.030);
  vec3 dayFinal = mix(base, dayCol * (0.20 + 0.95 * max(ndl, 0.0)), uShowDay);

  // odlesk slnka na hladine oceánu (oceán = výška 0)
  float ocean = 1.0 - land;
  vec3 H = normalize(uSunDir + V);
  float spec = pow(max(dot(N, H), 0.0), 420.0) * ocean * 0.5 * uShowDay * smoothstep(0.0, 0.25, ndl);
  dayFinal += vec3(0.85, 0.92, 1.0) * spec;

  vec3 nightTex = texture2D(uNightTex, vUv).rgb;
  vec3 nightFinal = base + nightTex * vec3(1.55, 1.35, 1.05) * uShowNight;

  vec3 col = mix(nightFinal, dayFinal, dayMix);

  float rim = pow(1.0 - max(dot(N, V), 0.0), 3.0);
  col += vec3(0.10, 0.22, 0.45) * rim * (0.25 + 0.75 * dayMix);

  // manuálna gama korekcia (ShaderMaterial nerobí output colorspace sám)
  gl_FragColor = vec4(pow(col, vec3(1.0 / 2.2)), 1.0);
}
`;

// ------------------------------------------------------------------ výšková textúra

/**
 * TextureLoader, ktorý hneď po načítaní nastaví sRGB a anizotropiu.
 * (Nastavenie vlastností three textúry mimo komponentu - React Compiler
 * nedovolí mutovať hodnoty vrátené z hookov.)
 */
class EarthTextureLoader extends THREE.TextureLoader {
  override load(...args: Parameters<THREE.TextureLoader["load"]>) {
    const tex = super.load(...args);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 8;
    return tex;
  }
}

/** Zapíše stav vrstiev a polohu slnka do uniformov shaderu (volané každý frame). */
function syncUniforms(uniforms: Record<string, THREE.IUniform>, state: ReturnType<typeof useGlobeStore.getState>) {
  uniforms.uShowDay.value = state.layers.day ? 1 : 0;
  uniforms.uShowNight.value = state.layers.night ? 1 : 0;
  uniforms.uShowRelief.value = state.layers.relief ? 1 : 0;
  const [x, y, z] = sunDirForUtcHour(state.sunUtc);
  (uniforms.uSunDir.value as THREE.Vector3).set(x, y, z);
}

let elevationPromise: Promise<THREE.DataTexture> | null = null;

/** Načíta elevation.bin ako jednokanálovú DataTexture (2048×1024, uint8, 0..6000 m). */
function loadElevationTexture(): Promise<THREE.DataTexture> {
  if (!elevationPromise) {
    const p = fetch("/data/elevation.bin")
      .then((r) => {
        if (!r.ok) throw new Error(`elevation.bin: HTTP ${r.status}`);
        return r.arrayBuffer();
      })
      .then((buf) => {
        const tex = new THREE.DataTexture(
          new Uint8Array(buf),
          2048,
          1024,
          THREE.RedFormat,
          THREE.UnsignedByteType,
        );
        tex.wrapS = THREE.RepeatWrapping;
        tex.wrapT = THREE.ClampToEdgeWrapping;
        tex.minFilter = THREE.LinearFilter;
        tex.magFilter = THREE.LinearFilter;
        tex.colorSpace = THREE.NoColorSpace;
        tex.needsUpdate = true;
        return tex;
      });
    p.catch(() => {
      if (elevationPromise === p) elevationPromise = null;
    });
    elevationPromise = p;
  }
  return elevationPromise;
}

// ------------------------------------------------------------------ komponent

/** Zemegula so shaderom: deň/noc podľa slnka, reliéf, odlesk oceána; pickovanie štátov. */
export default function Globe() {
  const [dayTex, nightTex] = useLoader(EarthTextureLoader, [
    "/data/earth-day.webp",
    "/data/earth-night.webp",
  ]);
  const elevTex = use(loadElevationTexture());
  const markAsset = useGlobeStore((s) => s.markAsset);
  const clickTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastTap = useRef<{ t: number; x: number; y: number } | null>(null);
  /** Začiatok stlačenia (na rozlíšenie ťapu od rotácie a multi-dotyku). */
  const press = useRef<{ x: number; y: number; multi: boolean } | null>(null);

  useEffect(
    () => () => {
      if (clickTimer.current) clearTimeout(clickTimer.current);
    },
    [],
  );

  // Ak pointerup skončí mimo glóbus (napr. počas rotácie), stav stlačenia sa musí vyčistiť.
  useEffect(() => {
    const clearPress = () => {
      press.current = null;
    };
    window.addEventListener("pointerup", clearPress);
    window.addEventListener("pointercancel", clearPress);
    return () => {
      window.removeEventListener("pointerup", clearPress);
      window.removeEventListener("pointercancel", clearPress);
    };
  }, []);

  useEffect(() => {
    markAsset("textures");
  }, [markAsset]);

  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: VERTEX,
        fragmentShader: FRAGMENT,
        uniforms: {
          uDayTex: { value: dayTex },
          uNightTex: { value: nightTex },
          uElevTex: { value: elevTex },
          uSunDir: { value: new THREE.Vector3(1, 0, 0) },
          uShowDay: { value: 1 },
          uShowNight: { value: 1 },
          uShowRelief: { value: 0 },
        },
      }),
    [dayTex, nightTex, elevTex],
  );

  useEffect(() => () => material.dispose(), [material]);

  // store → uniformy (každý frame, bez re-renderu)
  useFrame(() => {
    syncUniforms(material.uniforms, useGlobeStore.getState());
  });

  const handlePointerMove = (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation();
    const { lat, lon } = vec3ToLatLon(e.point.x, e.point.y, e.point.z);
    const s = useGlobeStore.getState();
    s.setCursor({ lat, lon });
    s.setHover(s.countries.length > 0 ? countryAt(s.countries, lat, lon) : null);
  };

  const handlePointerOut = () => {
    const s = useGlobeStore.getState();
    s.setCursor(null);
    s.setHover(null);
  };

  const handleClick = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    if (e.delta > 8) return; // bol to ťah (rotácia glóbu), nie klik
    const s = useGlobeStore.getState();
    if (s.nukeMode) return; // výbuch rieši pointerup (funguje aj pre dotyk)
    const { lat, lon } = vec3ToLatLon(e.point.x, e.point.y, e.point.z);
    s.setSelected(countryAt(s.countries, lat, lon));
  };

  const handlePointerDown = (e: ThreeEvent<PointerEvent>) => {
    const { clientX: x, clientY: y } = e.nativeEvent;
    if (press.current) {
      press.current = { ...press.current, multi: true }; // druhý prst = pinch, nie ťap
    } else {
      press.current = { x, y, multi: false };
    }
  };

  const cancelPending = () => {
    if (clickTimer.current) {
      clearTimeout(clickTimer.current);
      clickTimer.current = null;
    }
  };

  /**
   * Ťap na glóbus v režime výbuchu (myš aj dotyk). Druhé ťapnutie do
   * TAP_WINDOW_MS na blízkych súradniciach = dvojklik/dvojtap → 2× silná bomba;
   * inak po TAP_SETTLE_MS jedna bomba. Pointer eventy sú spoľahlivé aj na
   * mobile (tam býva dblclick/click pri dvojtape potlačený).
   */
  const handlePointerUp = (e: ThreeEvent<PointerEvent>) => {
    const start = press.current;
    press.current = null;
    const s = useGlobeStore.getState();
    if (!s.nukeMode || !start || start.multi) return;

    const { clientX: x, clientY: y } = e.nativeEvent;
    if (Math.hypot(x - start.x, y - start.y) > 8) return; // bol to ťah, nie ťap
    e.stopPropagation();

    const { lat, lon } = vec3ToLatLon(e.point.x, e.point.y, e.point.z);
    const now = performance.now();
    if (isDoubleTap(lastTap.current, now, x, y)) {
      lastTap.current = null;
      cancelPending();
      s.detonate(lat, lon, 2);
      return;
    }
    lastTap.current = { t: now, x, y };
    // počkaj na prípadné druhé ťapnutie (to odpáli 2× silnejšiu bombu)
    cancelPending();
    clickTimer.current = setTimeout(() => {
      clickTimer.current = null;
      useGlobeStore.getState().detonate(lat, lon, 1);
    }, TAP_SETTLE_MS);
  };

  return (
    <mesh
      onPointerMove={handlePointerMove}
      onPointerOut={handlePointerOut}
      onPointerDown={handlePointerDown}
      onPointerUp={handlePointerUp}
      onClick={handleClick}
    >
      <sphereGeometry args={[1, 160, 80]} />
      <primitive object={material} attach="material" />
    </mesh>
  );
}
