import { describe, expect, it } from "vitest";
import { buildBorderBuffers } from "../border-mesh";
import { buildContourBuffers } from "../contour-mesh";
import { CONTOUR_QUANT, parseContours } from "../globe-data";
import type { Country } from "../geo";

function contoursBuffer(lines: { level: number; pts: [number, number][] }[]): ArrayBuffer {
  const size = 4 + lines.reduce((s, l) => s + 8 + l.pts.length * 4, 0);
  const buf = new ArrayBuffer(size);
  const dv = new DataView(buf);
  dv.setUint32(0, lines.length, true);
  let off = 4;
  for (const l of lines) {
    dv.setFloat32(off, l.level, true);
    dv.setUint32(off + 4, l.pts.length, true);
    off += 8;
    for (const [lon, lat] of l.pts) {
      dv.setInt16(off, Math.round(lon * CONTOUR_QUANT), true);
      dv.setInt16(off + 2, Math.round(lat * CONTOUR_QUANT), true);
      off += 4;
    }
  }
  return buf;
}

describe("parseContours", () => {
  it("decodes level and quantized coordinates", () => {
    const parsed = parseContours(
      contoursBuffer([
        { level: 500, pts: [[19.5, 49.1], [20, 49.2]] },
        { level: 1000, pts: [[0, 0], [1, 1], [2, 0]] },
      ]),
    );
    expect(parsed).toHaveLength(2);
    expect(parsed[0].level).toBe(500);
    expect(parsed[0].coords).toHaveLength(4);
    expect(parsed[0].coords[0]).toBeCloseTo(19.5, 2);
    expect(parsed[0].coords[1]).toBeCloseTo(49.1, 2);
    expect(parsed[1].coords).toHaveLength(6);
  });
});

describe("buildContourBuffers", () => {
  it("emits two vertices per segment on the sphere", () => {
    const b = buildContourBuffers([{ level: 500, coords: new Float32Array([0, 0, 1, 0, 2, 0]) }], 1);
    expect(b.vertexCount).toBe(4);
    expect(b.positions).toHaveLength(12);
    expect(b.colors).toHaveLength(12);
    expect(Math.hypot(b.positions[0], b.positions[1], b.positions[2])).toBeCloseTo(1, 5);
  });

  it("skips degenerate lines", () => {
    const b = buildContourBuffers([{ level: 100, coords: new Float32Array([10, 10]) }], 1);
    expect(b.vertexCount).toBe(0);
  });
});

describe("buildBorderBuffers", () => {
  it("skips antimeridian jumps", () => {
    const c: Country = {
      n: "",
      a2: "",
      a3: "",
      pop: null,
      cont: "",
      sub: "",
      bbox: [0, 0, 0, 0],
      rings: [[0, 0, 100, 0, 17900, 0, -17900, 0]],
    };
    // 4 hrany prstenca, jedna je skok cez antimeridián → 3 úsečky = 6 vrcholov
    const b = buildBorderBuffers([c], 1);
    expect(b.vertexCount).toBe(6);
  });
});
