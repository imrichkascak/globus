"use client";

import { OrbitControls, PerspectiveCamera } from "@react-three/drei";
import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useLayoutEffect, useRef } from "react";
import * as THREE from "three";
import type { OrbitControls as OrbitControlsImpl } from "three-stdlib";
import { latLonToVec3 } from "@/lib/geo";
import { useGlobeStore } from "@/store/globe-store";

declare global {
  interface Window {
    __globus?: {
      camera: THREE.PerspectiveCamera | null;
      controls: OrbitControlsImpl | null;
      store: typeof useGlobeStore;
    };
  }
}

const IDENTITY = new THREE.Quaternion();

const easeInOutCubic = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

function fovForAspect(aspect: number): number {
  if (aspect < 0.8) return 58;
  if (aspect < 1.15) return 44;
  return 35;
}

/** Vzdialenosť kamery, pri ktorej sa celý glóbus vmestí do záberu (podľa fov a pomeru strán). */
export function worldDistance(width: number, height: number): number {
  const aspect = width / Math.max(1, height);
  const vHalf = (fovForAspect(aspect) * Math.PI) / 360;
  const hHalf = Math.atan(Math.tan(vHalf) * aspect);
  const half = Math.min(vHalf, hHalf);
  return 1.07 / Math.sin(half * 0.95);
}

type Flight = {
  dirFrom: THREE.Vector3;
  q: THREE.Quaternion;
  fromD: number;
  toD: number;
  t: number;
  dur: number;
};

/**
 * Ovládanie kamery: deklaratívna PerspectiveCamera (adaptívny FOV podľa pomeru strán),
 * OrbitControls + animovaný let (fly-to) po najkratšej veľkej kružnici
 * a automatické posúvanie slnka.
 */
export default function CameraRig() {
  const controlsRef = useRef<OrbitControlsImpl | null>(null);
  const camRef = useRef<THREE.PerspectiveCamera | null>(null);
  const size = useThree((s) => s.size);
  const fly = useGlobeStore((s) => s.fly);
  const autoRotate = useGlobeStore((s) => s.autoRotate);
  const sunAuto = useGlobeStore((s) => s.sunAuto);
  const flight = useRef<Flight | null>(null);
  const inited = useRef(false);
  const sizeRef = useRef({ width: 0, height: 0 });
  const sunAcc = useRef(0);

  const aspect = size.width / Math.max(1, size.height);
  const fov = fovForAspect(aspect);

  useEffect(() => {
    sizeRef.current = { width: size.width, height: size.height };
  }, [size]);

  // debug handle pre konzolu / testy (kamera, controls, store)
  useEffect(() => {
    window.__globus = { camera: camRef.current, controls: controlsRef.current, store: useGlobeStore };
    return () => {
      delete window.__globus;
    };
  }, []);

  // počiatočná kamera: celý glóbus (pred prvým vykreslením, cez layout effect)
  useLayoutEffect(() => {
    if (inited.current) return;
    const cam = camRef.current;
    if (!cam) return;
    inited.current = true;
    const d = worldDistance(size.width, size.height);
    const [x, y, z] = latLonToVec3(22, 10, d);
    cam.position.set(x, y, z);
    cam.lookAt(0, 0, 0);
    controlsRef.current?.update();
  }, [size]);

  // spustenie letu na cieľ (fly-to)
  useEffect(() => {
    if (!fly) return;
    const cam = camRef.current;
    const ctrl = controlsRef.current;
    if (!cam) return;
    const fromDir = cam.position.clone().normalize();
    const toDir = new THREE.Vector3(...latLonToVec3(fly.lat, fly.lon, 1)).normalize();
    const q = new THREE.Quaternion().setFromUnitVectors(fromDir, toDir);
    const { width, height } = sizeRef.current;
    const toD = fly.distance > 0 ? fly.distance : worldDistance(width, height);
    flight.current = {
      dirFrom: fromDir,
      q,
      fromD: cam.position.length(),
      toD,
      t: 0,
      dur: 1.6,
    };
    if (ctrl) {
      ctrl.enabled = false;
      ctrl.autoRotate = false;
    }
  }, [fly]);

  useFrame((_, delta) => {
    const cam = camRef.current;
    const ctrl = controlsRef.current;
    if (!cam) return;

    const f = flight.current;
    if (f) {
      f.t = Math.min(1, f.t + delta / f.dur);
      const e = easeInOutCubic(f.t);
      const q = new THREE.Quaternion().slerpQuaternions(IDENTITY, f.q, e);
      const dir = f.dirFrom.clone().applyQuaternion(q);
      const d = f.fromD + (f.toD - f.fromD) * e;
      cam.position.copy(dir.multiplyScalar(d));
      cam.lookAt(0, 0, 0);
      ctrl?.update();
      if (f.t >= 1) {
        flight.current = null;
        if (ctrl) {
          ctrl.enabled = true;
          ctrl.autoRotate = useGlobeStore.getState().autoRotate;
        }
      }
      return;
    }

    if (sunAuto) {
      sunAcc.current += delta;
      if (sunAcc.current >= 0.08) {
        const st = useGlobeStore.getState();
        st.setSunUtc((st.sunUtc + sunAcc.current * 2.2) % 24);
        sunAcc.current = 0;
      }
    }
  });

  return (
    <>
      <PerspectiveCamera ref={camRef} makeDefault fov={fov} near={0.05} far={300} />
      <OrbitControls
        ref={controlsRef}
        makeDefault
        enablePan={false}
        enableDamping
        dampingFactor={0.08}
        rotateSpeed={0.55}
        zoomSpeed={0.75}
        minDistance={1.16}
        maxDistance={8}
        minPolarAngle={0.04}
        maxPolarAngle={Math.PI - 0.04}
        autoRotate={autoRotate}
        autoRotateSpeed={0.35}
      />
    </>
  );
}
