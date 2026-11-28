import { describe, expect, it } from "vitest";
import { LAYOUT_05_TERRITORIES } from "./layout05";
import { LAYOUT_05_ATTRIBUTES, STARTING_CANDIDATE_IDS } from "./layout05Attributes";
import { createLayout05Map, selectStartingTerritories } from "./layout05Map";

describe("Layout 0.5 attributes", () => {
  it("has attributes for exactly the 66 territories", () => {
    const ids = LAYOUT_05_TERRITORIES.map((t) => t.id).sort();
    expect(Object.keys(LAYOUT_05_ATTRIBUTES).sort()).toEqual(ids);
  });

  it("never assigns Silver as a territorial resource", () => {
    for (const [id, a] of Object.entries(LAYOUT_05_ATTRIBUTES)) {
      expect(a.primaryResource, id).not.toBe("silver");
      expect(a.secondaryResource, id).not.toBe("silver");
    }
  });

  it("uses two different resources in each territory", () => {
    for (const [id, a] of Object.entries(LAYOUT_05_ATTRIBUTES)) {
      expect(a.primaryResource, id).not.toBe(a.secondaryResource);
    }
  });

  it("only places port sites on territories with sea links", () => {
    const { territories } = createLayout05Map([]);
    for (const t of territories.filter((item) => item.portSite)) {
      expect(
        t.connections.some((c) => c.type !== "land"),
        t.id,
      ).toBe(true);
    }
  });

  it("has 36 port sites and 6 Iron-primary territories", () => {
    const values = Object.values(LAYOUT_05_ATTRIBUTES);
    expect(values.filter((a) => a.portSite)).toHaveLength(36);
    expect(values.filter((a) => a.primaryResource === "iron")).toHaveLength(6);
  });
});

describe("createLayout05Map", () => {
  it("builds 17 regions with empty storage per player and 66 territories", () => {
    const { regions, territories } = createLayout05Map(["p1", "p2", "p3"]);

    expect(regions).toHaveLength(17);
    expect(territories).toHaveLength(66);
    expect(regions[0].storage.p1).toEqual({ timber: 0, iron: 0, provisions: 0, fish: 0, silver: 0 });
    expect(regions.reduce((sum, r) => sum + r.territoryIds.length, 0)).toBe(66);
  });

  it("gives Jutland its approved land and sea links", () => {
    const { territories } = createLayout05Map([]);
    const jutland = territories.find((t) => t.id === "jutland")!;

    expect(jutland.connections).toEqual(
      expect.arrayContaining([
        { territoryId: "frisia", type: "land" },
        { territoryId: "saxony", type: "land" },
        { territoryId: "frisia", type: "coastal" },
        { territoryId: "danish-isles", type: "coastal" },
      ]),
    );
  });
});

describe("selectStartingTerritories (G-022)", () => {
  it("draws distinct territories from the candidate pool", () => {
    for (const count of [3, 4, 5]) {
      const picks = selectStartingTerritories(count);
      expect(picks).toHaveLength(count);
      expect(new Set(picks).size).toBe(count);
      for (const id of picks) expect(STARTING_CANDIDATE_IDS).toContain(id);
    }
  });

  it("never places two clans in the same region", () => {
    const { territories } = createLayout05Map([]);
    const regionOf = new Map(territories.map((t) => [t.id, t.regionId]));
    const regions = STARTING_CANDIDATE_IDS.map((id) => regionOf.get(id));

    expect(new Set(regions).size).toBe(STARTING_CANDIDATE_IDS.length);
  });

  it("is reproducible with an injected random source", () => {
    const seq = () => {
      let i = 0;
      const values = [0.1, 0.7, 0.3, 0.9];
      return () => values[i++ % values.length];
    };

    expect(selectStartingTerritories(4, seq())).toEqual(selectStartingTerritories(4, seq()));
  });

  it("rejects unsupported player counts", () => {
    expect(() => selectStartingTerritories(2)).toThrow();
    expect(() => selectStartingTerritories(6)).toThrow();
  });
});
