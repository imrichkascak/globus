import { describe, expect, it } from "vitest";
import {
  countryAt,
  countryNameSk,
  formatCoords,
  formatUtc,
  isFrontFacing,
  latLonToVec3,
  pointInRings,
  sunDirection,
  vec3ToLatLon,
  type Country,
} from "../geo";

describe("latLonToVec3 / vec3ToLatLon", () => {
  it("maps key points to expected axes", () => {
    const [x0, y0, z0] = latLonToVec3(0, 0);
    expect(x0).toBeCloseTo(1);
    expect(y0).toBeCloseTo(0);
    expect(z0).toBeCloseTo(0);

    const [x1, y1, z1] = latLonToVec3(90, 0);
    expect(x1).toBeCloseTo(0);
    expect(y1).toBeCloseTo(1);
    expect(z1).toBeCloseTo(0);

    const [, , z2] = latLonToVec3(0, 90);
    expect(z2).toBeCloseTo(-1);
  });

  it("round-trips coordinates", () => {
    const pts: [number, number][] = [
      [48.15, 17.11],
      [-33.87, 151.21],
      [40.71, -74.01],
      [-75, -120],
      [0, -180],
      [12.5, 179.9],
    ];
    for (const [lat, lon] of pts) {
      const [x, y, z] = latLonToVec3(lat, lon, 1);
      const back = vec3ToLatLon(x, y, z);
      expect(back.lat).toBeCloseTo(lat, 4);
      expect(back.lon).toBeCloseTo(lon, 4);
    }
  });
});

describe("sunDirection", () => {
  it("at March equinox noon UTC the sun is near equator/Greenwich", () => {
    const [x, y, z] = sunDirection(new Date("2026-03-20T12:00:00Z"));
    expect(x).toBeGreaterThan(0.98);
    expect(Math.abs(y)).toBeLessThan(0.03);
    expect(Math.abs(z)).toBeLessThan(0.05);
  });

  it("at 00:00 UTC subsolar point is on the opposite meridian", () => {
    const [x, , z] = sunDirection(new Date("2026-06-21T00:00:00Z"));
    expect(x).toBeLessThan(-0.8);
    expect(Math.abs(z)).toBeLessThan(0.1);
  });
});

describe("isFrontFacing", () => {
  it("is true only when the camera is on the point's hemisphere", () => {
    expect(isFrontFacing([1, 0, 0], [3, 0, 0])).toBe(true);
    expect(isFrontFacing([1, 0, 0], [-3, 0, 0])).toBe(false);
    expect(isFrontFacing([1, 0, 0], [0, 3, 0])).toBe(false);
  });

  it("handles a point near the limb", () => {
    expect(isFrontFacing([0, 0, 1], [0.1, 0, 2])).toBe(true);
    expect(isFrontFacing([0, 0, 1], [2, 0, 0.05])).toBe(false);
  });
});

describe("pointInRings / countryAt", () => {
  const square = [0, 0, 100, 0, 100, 100, 0, 100];
  const donut = [square, [25, 25, 75, 25, 75, 75, 25, 75]];

  it("handles simple square and a hole", () => {
    expect(pointInRings([square], 50, 50)).toBe(true);
    expect(pointInRings([square], 150, 50)).toBe(false);
    expect(pointInRings(donut, 50, 50)).toBe(false);
    expect(pointInRings(donut, 10, 10)).toBe(true);
  });

  it("finds a country by lat/lon and returns null on ocean", () => {
    const country: Country = {
      n: "Testland",
      a2: "SK",
      a3: "SVK",
      pop: 1,
      cont: "Europe",
      sub: "Central Europe",
      bbox: [0, 0, 100, 100],
      rings: [square],
    };
    expect(countryAt([country], 0.5, 0.5)?.a2).toBe("SK");
    expect(countryAt([country], 5, 5)).toBeNull();
  });
});

describe("formatters", () => {
  it("formats UTC hours", () => {
    expect(formatUtc(14.5)).toBe("14:30 UTC");
    expect(formatUtc(0.25)).toBe("00:15 UTC");
    expect(formatUtc(25)).toBe("01:00 UTC");
  });

  it("formats coordinates in Slovak cartographic style", () => {
    expect(formatCoords(48.1486, 17.1077)).toBe("48,15° s. š. · 17,11° v. d.");
    expect(formatCoords(-33.87, -70.66)).toBe("33,87° j. š. · 70,66° z. d.");
  });

  it("resolves Slovak country name from ISO code", () => {
    const c: Country = {
      n: "Slovakia",
      a2: "SK",
      a3: "SVK",
      pop: 1,
      cont: "Europe",
      sub: "",
      bbox: [0, 0, 0, 0],
      rings: [],
    };
    expect(countryNameSk(c)).toBe("Slovensko");
    expect(countryNameSk({ ...c, a2: "", n: "Kosovo" })).toBe("Kosovo");
  });
});
