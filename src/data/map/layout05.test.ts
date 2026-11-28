import { describe, expect, it } from "vitest";
import {
  ISLAND_TERRITORY_IDS,
  LAYOUT_05_EDGES,
  LAYOUT_05_REGIONS,
  LAYOUT_05_TERRITORIES,
  buildConnectionIndex,
  type MapEdge,
} from "./layout05";

const ids = new Set(LAYOUT_05_TERRITORIES.map((t) => t.id));
const regionOf = new Map(LAYOUT_05_TERRITORIES.map((t) => [t.id, t.regionId]));

function reachable(edges: MapEdge[], start: string): Set<string> {
  const seen = new Set([start]);
  const queue = [start];
  while (queue.length) {
    const current = queue.shift()!;
    for (const e of edges) {
      const next = e.a === current ? e.b : e.b === current ? e.a : null;
      if (next && !seen.has(next)) {
        seen.add(next);
        queue.push(next);
      }
    }
  }
  return seen;
}

describe("Layout 0.5 map data", () => {
  it("has 66 territories in 17 regions, each region with 3–5 territories", () => {
    expect(LAYOUT_05_TERRITORIES).toHaveLength(66);
    expect(LAYOUT_05_REGIONS).toHaveLength(17);
    for (const region of LAYOUT_05_REGIONS) {
      const count = LAYOUT_05_TERRITORIES.filter((t) => t.regionId === region.id).length;
      expect(count, region.name).toBeGreaterThanOrEqual(3);
      expect(count, region.name).toBeLessThanOrEqual(5);
    }
  });

  it("has unique territory ids and codes", () => {
    expect(ids.size).toBe(66);
    expect(new Set(LAYOUT_05_TERRITORIES.map((t) => t.code)).size).toBe(66);
  });

  it("only connects territories that exist, never to themselves", () => {
    for (const e of LAYOUT_05_EDGES) {
      expect(ids.has(e.a), `${e.a}`).toBe(true);
      expect(ids.has(e.b), `${e.b}`).toBe(true);
      expect(e.a).not.toBe(e.b);
    }
  });

  it("has no duplicate connection of the same type", () => {
    const keys = LAYOUT_05_EDGES.map((e) => `${e.type}:${[e.a, e.b].sort().join("|")}`);
    expect(new Set(keys).size).toBe(keys.length);
  });

  it("never lists a pair as both coastal and open ocean", () => {
    const coastal = new Set(LAYOUT_05_EDGES.filter((e) => e.type === "coastal").map((e) => [e.a, e.b].sort().join("|")));
    const ocean = LAYOUT_05_EDGES.filter((e) => e.type === "open-ocean").map((e) => [e.a, e.b].sort().join("|"));
    for (const key of ocean) expect(coastal.has(key), key).toBe(false);
  });

  it("gives island territories no land links", () => {
    for (const e of LAYOUT_05_EDGES.filter((edge) => edge.type === "land")) {
      expect(ISLAND_TERRITORY_IDS.includes(e.a), `${e.a}–${e.b}`).toBe(false);
      expect(ISLAND_TERRITORY_IDS.includes(e.b), `${e.a}–${e.b}`).toBe(false);
    }
  });

  it("keeps Iceland's land links inside Iceland", () => {
    for (const e of LAYOUT_05_EDGES.filter((edge) => edge.type === "land")) {
      const inIceland = [e.a, e.b].map((id) => regionOf.get(id) === "iceland");
      expect(inIceland[0], `${e.a}–${e.b}`).toBe(inIceland[1]);
    }
  });

  it("makes every territory reachable using all connection types", () => {
    expect(reachable(LAYOUT_05_EDGES, "jutland").size).toBe(66);
  });

  it("connects the whole coastal network without needing open ocean", () => {
    const coastal = LAYOUT_05_EDGES.filter((e) => e.type === "coastal");
    const coastalIds = new Set(coastal.flatMap((e) => [e.a, e.b]));
    const fromJutland = reachable(coastal, "jutland");
    const outside = [...coastalIds].filter((id) => !fromJutland.has(id)).sort();
    // The Iceland and Greenland coasts are separate by design: only open ocean reaches them.
    expect(outside).toEqual([
      "east-iceland", "greenland-east", "greenland-west",
      "north-iceland", "reykjavik-southwest", "west-iceland",
    ]);
  });

  it("builds a symmetric connection index", () => {
    const index = buildConnectionIndex();
    for (const [id, connections] of Object.entries(index)) {
      for (const c of connections) {
        expect(index[c.territoryId].some((back) => back.territoryId === id && back.type === c.type)).toBe(true);
      }
    }
  });
});
