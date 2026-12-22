import { describe, expect, it } from "vitest";
import {
  TAP_SETTLE_MS,
  TAP_WINDOW_MS,
  angularRadius,
  blastHeightKm,
  blastNote,
  blastZones,
  formatHeight,
  formatKm,
  formatYield,
  isDoubleTap,
  type BurstType,
} from "../blast";

const BURSTS: BurstType[] = ["air", "surface"];

describe("blastZones", () => {
  it("scales pressure zones with the cube root of yield", () => {
    for (const burst of BURSTS) {
      const a = blastZones(100, burst);
      const b = blastZones(800, burst); // 8× sila → 2× polomery tlakových zón
      expect(b.psi5Km / a.psi5Km).toBeCloseTo(2, 5);
      expect(b.psi20Km / a.psi20Km).toBeCloseTo(2, 5);
      expect(b.psi1Km / a.psi1Km).toBeCloseTo(2, 5);
    }
  });

  it("keeps radius ordering fireball < 20 psi < 5 psi < burns < 1 psi", () => {
    for (const burst of BURSTS) {
      for (const y of [15, 100, 1000, 2000]) {
        const z = blastZones(y, burst);
        expect(z.fireballKm).toBeGreaterThan(0);
        expect(z.fireballKm).toBeLessThan(z.psi20Km);
        expect(z.psi20Km).toBeLessThan(z.psi5Km);
        expect(z.psi5Km).toBeLessThan(z.thermalKm);
        expect(z.thermalKm).toBeLessThan(z.psi1Km);
      }
    }
  });

  it("reproduces published airburst values (OTA): 15 kt Hiroshima and 100 kt", () => {
    const hiroshima = blastZones(15, "air");
    // Little Boy ~15 kt: 20 psi 0,32 km; 5 psi 1,7 km; 1 psi 4,6 km; popáleniny 2,1 km
    expect(hiroshima.psi20Km).toBeCloseTo(0.32, 2);
    expect(hiroshima.psi5Km).toBeCloseTo(1.7, 1);
    expect(hiroshima.psi1Km).toBeCloseTo(4.6, 1);
    expect(hiroshima.thermalKm).toBeCloseTo(2.1, 1);
    expect(hiroshima.fireballKm).toBeCloseTo(0.2, 2);

    const w100 = blastZones(100, "air");
    // W76 ~100 kt: 20 psi 0,60 km; 5 psi 3,2 km; 1 psi 8,6 km; popáleniny 4,0 km; oheň 0,43 km
    expect(w100.psi20Km).toBeCloseTo(0.6, 2);
    expect(w100.psi5Km).toBeCloseTo(3.2, 1);
    expect(w100.psi1Km).toBeCloseTo(8.6, 1);
    // popáleniny: vyhladený fit tabuľky (4,0 km) — do 5 %
    expect(w100.thermalKm).toBeGreaterThan(3.8);
    expect(w100.thermalKm).toBeLessThan(4.1);
    expect(w100.fireballKm).toBeCloseTo(0.43, 2);
  });

  it("reproduces published surface-burst values: 100 kt", () => {
    const z = blastZones(100, "surface");
    // Kinney-Graham: 20 psi 1,1 km; 5 psi 2,1 km; 1 psi 6,2 km; popáleniny 3,2 km; oheň 0,56 km
    expect(z.psi20Km).toBeCloseTo(1.1, 1);
    expect(z.psi5Km).toBeCloseTo(2.1, 1);
    expect(z.psi1Km).toBeCloseTo(6.2, 1);
    // popáleniny: vyhladený fit tabuľky (3,2 km) — do 5 %
    expect(z.thermalKm).toBeGreaterThan(2.95);
    expect(z.thermalKm).toBeLessThan(3.3);
    expect(z.fireballKm).toBeCloseTo(0.56, 2);
  });

  it("surface burst boosts near-field 20 psi but shrinks far-field 5/1 psi", () => {
    const air = blastZones(100, "air");
    const ground = blastZones(100, "surface");
    expect(ground.psi20Km).toBeGreaterThan(air.psi20Km);
    expect(ground.psi5Km).toBeLessThan(air.psi5Km);
    expect(ground.psi1Km).toBeLessThan(air.psi1Km);
  });

  it("defaults to the airburst model", () => {
    expect(blastZones(100)).toEqual(blastZones(100, "air"));
  });
});

describe("blastHeightKm", () => {
  it("uses the OTA scaled burst height for airbursts and zero for surface", () => {
    expect(blastHeightKm(1, "air")).toBeCloseTo(0.24, 5);
    expect(blastHeightKm(15, "air")).toBeCloseTo(0.592, 2); // Hirošima ~580 m
    expect(blastHeightKm(100, "air")).toBeCloseTo(1.114, 2);
    expect(blastHeightKm(1000, "air")).toBeCloseTo(2.4, 2);
    expect(blastHeightKm(100, "surface")).toBe(0);
    expect(blastHeightKm(100)).toBe(blastHeightKm(100, "air"));
  });
});

describe("isDoubleTap", () => {
  const first = { t: 1000, x: 200, y: 300 };

  it("detects a second tap within the window and near the first", () => {
    expect(isDoubleTap(first, 1000 + TAP_WINDOW_MS - 1, 204, 303)).toBe(true);
    expect(isDoubleTap(first, 1000 + 80, 200, 300)).toBe(true);
  });

  it("ignores taps that are too late or too far away", () => {
    expect(isDoubleTap(first, 1000 + TAP_WINDOW_MS, 200, 300)).toBe(false); // presne na hranici
    expect(isDoubleTap(first, 1000 + 500, 200, 300)).toBe(false);
    expect(isDoubleTap(first, 1000 + 80, 240, 300)).toBe(false); // 40 px > 28 px
    expect(isDoubleTap(null, 1000, 200, 300)).toBe(false);
  });

  it("keeps the single-tap settle window at least as long as the double-tap window", () => {
    // inak by pri ťape v okne (TAP_SETTLE_MS, TAP_WINDOW_MS) vznikla 1× aj 2× bomba
    expect(TAP_SETTLE_MS).toBeGreaterThanOrEqual(TAP_WINDOW_MS);
  });
});

describe("angularRadius", () => {
  it("converts km to an exaggerated angular radius", () => {
    // 6371 km oblúka = 1 rad; predvolené zväčšenie ×80
    expect(angularRadius(6371 / 80)).toBeCloseTo(1, 6);
    expect(angularRadius(100)).toBeCloseTo((100 * 80) / 6371, 9);
  });
});

describe("formatters", () => {
  it("formats yields", () => {
    expect(formatYield(15)).toBe("15 kt");
    expect(formatYield(100)).toBe("100 kt");
    expect(formatYield(1000)).toBe("1 Mt");
    expect(formatYield(2000)).toBe("2 Mt");
  });

  it("formats distances in Slovak style", () => {
    expect(formatKm(0.42)).toBe("0,42 km");
    expect(formatKm(4.7)).toBe("4,7 km");
    expect(formatKm(22)).toBe("22 km");
  });

  it("formats burst heights in metres below 1 km", () => {
    expect(formatHeight(0)).toBe("0 m");
    expect(formatHeight(0.592)).toBe("592 m");
    expect(formatHeight(1.114)).toBe("1,1 km");
    expect(formatHeight(2.4)).toBe("2,4 km");
  });

  it("describes the model in the note", () => {
    expect(blastNote("air")).toContain("vzdušný");
    expect(blastNote("air")).toContain("OTA");
    expect(blastNote("surface")).toContain("povrchový");
    expect(blastNote("surface")).toContain("×80");
  });
});
