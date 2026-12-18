import { describe, expect, it } from "vitest";
import { angularRadius, blastZones, formatKm, formatYield } from "../blast";

describe("blastZones", () => {
  it("scales pressure zones with the cube root of yield", () => {
    const a = blastZones(100);
    const b = blastZones(800); // 8× sila → 2× polomery zón
    expect(b.psi5Km / a.psi5Km).toBeCloseTo(2, 5);
    expect(b.psi20Km / a.psi20Km).toBeCloseTo(2, 5);
    expect(b.psi1Km / a.psi1Km).toBeCloseTo(2, 5);
  });

  it("keeps zone ordering fireball < 20 psi < 5 psi < 1 psi", () => {
    for (const y of [15, 100, 1000]) {
      const z = blastZones(y);
      expect(z.fireballKm).toBeGreaterThan(0);
      expect(z.fireballKm).toBeLessThan(z.psi20Km);
      expect(z.psi20Km).toBeLessThan(z.psi5Km);
      expect(z.psi5Km).toBeLessThan(z.psi1Km);
    }
  });

  it("stays in a plausible range for 100 kt", () => {
    const z = blastZones(100);
    expect(z.psi20Km).toBeGreaterThan(0.7);
    expect(z.psi20Km).toBeLessThan(1.5);
    expect(z.psi5Km).toBeGreaterThan(2.5);
    expect(z.psi5Km).toBeLessThan(4.5);
    expect(z.psi1Km).toBeGreaterThan(8);
    expect(z.psi1Km).toBeLessThan(13);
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
});
