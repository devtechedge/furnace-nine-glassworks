import { describe, expect, it } from "vitest";
import { FORM_BLUEPRINTS, GATHER_RADII, K, cloneRadii } from "../geometry/vesselProfile";
import { SIM } from "./constants";
import { computeMetrics, craftScore, emptyToolCounts } from "./metrics";
import {
  buildShareUrl,
  decodeShareToken,
  encodeShareToken,
  makeSpecimen,
  parseSpecimenImport,
  readShareTokenFromSearch,
  serializeSpecimen,
  validateSpecimen,
} from "./specimen";

describe("craft metrics", () => {
  it("scores a centred, shaped, well-annealed vessel highly", () => {
    const counts = { block: 2, jacks: 2, shears: 1, paddle: 1, marver: 2 };
    const good = craftScore({
      radii: FORM_BLUEPRINTS.vase.radii,
      heightScale: 0.98,
      wobble: 0.02,
      form: "vase",
      counts,
      annealQuality: 1,
    });
    const rough = craftScore({
      radii: GATHER_RADII,
      heightScale: 0.3,
      wobble: 0.8,
      form: "vase",
      counts: emptyToolCounts(),
      annealQuality: 0.3,
    });
    expect(good.score).toBeGreaterThan(85);
    expect(good.grade).toBe("S");
    expect(rough.score).toBeLessThan(45);
    expect(rough.grade).toBe("C");
  });

  it("computes consistent metrics for a finished vase", () => {
    const m = computeMetrics(FORM_BLUEPRINTS.vase.radii, 0.98, 0.05, "vase", {
      block: 1,
      jacks: 2,
      shears: 1,
      paddle: 0,
      marver: 1,
    });
    expect(m.form).toBe("vase");
    expect(m.formLabel).toBe("Narrow-necked vase");
    expect(m.symmetry).toBeCloseTo(0.95, 2);
    expect(m.heightCm).toBeGreaterThan(28);
    expect(m.heightCm).toBeLessThan(33);
    expect(m.volumeMl).toBeGreaterThan(100);
    expect(m.strokes).toBe(5);
    expect(m.distinctTools).toBe(4);
    expect(m.neckRatio).toBeLessThan(0.5);
  });
});

describe("specimens", () => {
  const counts = { block: 1, jacks: 2, shears: 1, paddle: 1, marver: 1 };
  const specimen = makeSpecimen({
    radii: FORM_BLUEPRINTS.bottle.radii,
    heightScale: 0.94,
    wobble: 0.04,
    colour: "cobalt",
    intendedForm: "bottle",
    counts,
    annealQuality: 1,
    peakTemp: 1180,
    entryTemp: 590,
    cycleSeconds: 30,
    index: 3,
    now: Date.UTC(2026, 11, 17, 10, 0, 0),
  });

  it("builds a named, classified record with local source", () => {
    expect(specimen.name).toBe("Cobalt Rounded bottle No. 3");
    expect(specimen.form).toBe("bottle");
    expect(specimen.colour).toBe("cobalt");
    expect(specimen.radii).toHaveLength(K);
    expect(specimen.score).toBeGreaterThan(80);
    expect(specimen.source).toBe("local");
    expect(specimen.id).toMatch(/^piece-/);
  });

  it("round-trips through export JSON and validation", () => {
    const json = serializeSpecimen(specimen);
    const res = parseSpecimenImport(json);
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(res.specimens).toHaveLength(1);
    const back = res.specimens[0]!;
    expect(back.id).toBe(specimen.id);
    expect(back.name).toBe(specimen.name);
    expect(back.radii).toEqual(specimen.radii);
    expect(back.score).toBe(specimen.score);
    expect(back.source).toBe("imported");
  });

  it("rejects invalid imports without throwing", () => {
    expect(parseSpecimenImport("").ok).toBe(false);
    expect(parseSpecimenImport("{not json").ok).toBe(false);
    expect(parseSpecimenImport("42").ok).toBe(false);
    expect(parseSpecimenImport("[]").ok).toBe(false);
    const tooMany = JSON.stringify(new Array(SIM.maxSpecimens + 1).fill(JSON.parse(serializeSpecimen(specimen))));
    expect(parseSpecimenImport(tooMany).ok).toBe(false);
    const badRadii = validateSpecimen({ ...JSON.parse(serializeSpecimen(specimen)), radii: [1, 2, 3] });
    expect(badRadii.ok).toBe(false);
    const outOfRange = validateSpecimen({
      ...JSON.parse(serializeSpecimen(specimen)),
      radii: new Array(K).fill(9),
    });
    expect(outOfRange.ok).toBe(false);
    const badHeight = validateSpecimen({ ...JSON.parse(serializeSpecimen(specimen)), heightScale: 50 });
    expect(badHeight.ok).toBe(false);
  });

  it("sanitizes hostile strings and clamps loose fields", () => {
    const raw = JSON.parse(serializeSpecimen(specimen));
    raw.name = "  Evil\u0000\u0007 " + "x".repeat(200) + "\n<script>alert(1)</script>  ";
    raw.colour = "plasma";
    raw.annealQuality = 99;
    raw.toolCounts = { jacks: 1e9, shears: -5, block: "lots" };
    raw.createdAt = "not-a-date";
    raw.score = 100;
    raw.radii = raw.radii.map((r: number) => r + 0.0001);
    const res = validateSpecimen(raw);
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    const s = res.specimen;
    expect(s.name.length).toBeLessThanOrEqual(60);
    expect(s.name).not.toContain("\u0000");
    expect(s.name).not.toContain("<");
    expect(s.colour).toBe("amber");
    expect(s.annealQuality).toBe(1);
    expect(s.toolCounts.jacks).toBe(999);
    expect(s.toolCounts.shears).toBe(0);
    expect(s.toolCounts.block).toBe(0);
    expect(Number.isFinite(Date.parse(s.createdAt))).toBe(true);
    // Score is recomputed rather than trusted.
    expect(s.score).toBeLessThanOrEqual(100);
  });

  it("accepts wrapped arrays and caps list length", () => {
    const one = JSON.parse(serializeSpecimen(specimen));
    const wrapped = JSON.stringify({ specimens: [one, { ...one, id: "piece-2" }] });
    const res = parseSpecimenImport(wrapped);
    expect(res.ok).toBe(true);
    if (res.ok) expect(res.specimens).toHaveLength(2);
  });

  it("encodes and decodes bounded share tokens", () => {
    const token = encodeShareToken(specimen);
    expect(token.length).toBeLessThan(400);
    expect(token).toMatch(/^[A-Za-z0-9_-]+$/);
    const decoded = decodeShareToken(token);
    expect(decoded).not.toBeNull();
    expect(decoded!.colour).toBe("cobalt");
    expect(decoded!.radii).toHaveLength(K);
    expect(decoded!.radii[4]).toBeCloseTo(specimen.radii[4]!, 3);
    expect(decoded!.name).toBe(specimen.name);
    expect(decoded!.source).toBe("shared");

    const url = buildShareUrl(specimen, "https://furnace-nine.vercel.app/", "/");
    const search = new URL(url).search;
    const fromUrl = readShareTokenFromSearch(search);
    expect(fromUrl).not.toBeNull();
    expect(fromUrl!.colour).toBe("cobalt");
  });

  it("rejects malformed or hostile share tokens", () => {
    expect(decodeShareToken("")).toBeNull();
    expect(decodeShareToken("short")).toBeNull();
    expect(decodeShareToken("!!!!not-base64!!!!")).toBeNull();
    expect(readShareTokenFromSearch("?piece=%%%")).toBeNull();
    expect(readShareTokenFromSearch("")).toBeNull();
    const bad = Buffer.from(JSON.stringify({ v: 1, c: "cobalt", r: [1, 2, 3] })).toString("base64url");
    expect(decodeShareToken(bad)).toBeNull();
    const huge = Buffer.from(JSON.stringify({ v: 1, r: new Array(5000).fill(0.2) })).toString("base64url");
    expect(decodeShareToken(huge)).toBeNull();
    const wrongVersion = Buffer.from(
      JSON.stringify({ v: 2, c: "amber", f: "bottle", r: cloneRadii(GATHER_RADII), h: 0.9 }),
    ).toString("base64url");
    expect(decodeShareToken(wrongVersion)).toBeNull();
  });
});
