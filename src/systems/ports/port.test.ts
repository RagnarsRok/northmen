
import { describe, expect, it } from "vitest";
import {
  createEmptyGameState,
} from "../../engine/initialState";
import type {
  GameState,
  PortId,
} from "../../engine/types";
import {
  PORT_CONSTRUCTION_COST,
  PORT_RIVAL_PRESENCE_SURCHARGE,
  getPortConstructionCost,
  canConstructPort,
  constructPort,
  capturePort,
} from "./port";

function createPortTestState(): GameState {
  const state = createEmptyGameState([
    "Ragnar",
    "Player 2",
    "Player 3",
  ]);

  return {
    ...state,
    regions: [
      {
        id: "region-1",
        name: "Test Region",
        territoryIds: ["territory-1"],
        storage: {
          "player-1": {
            timber: 10,
            iron: 10,
            provisions: 10,
            fish: 10,
            silver: 10,
          },
        },
      },
    ],
    territories: [
      {
        id: "territory-1",
        name: "Coastal Territory",
        regionId: "region-1",
        terrain: "coastal",
        primaryResource: "timber",
        secondaryResource: "iron",
        connections: [],
        portSite: true,
        ownerId: "player-1",
      },
    ],
    armies: [
      {
        id: "army-1",
        ownerId: "player-1",
        territoryId: "territory-1",
        warriorCount: 2,
      },
    ],
    ports: [],
  };
}

describe("Port construction", () => {
  it("uses the placeholder base construction cost", () => {
    expect(PORT_CONSTRUCTION_COST).toEqual({
      timber: 2,
      iron: 1,
      provisions: 1,
      fish: 0,
      silver: 0,
    });
  });

  it("allows construction in an eligible coastal territory", () => {
    const state = createPortTestState();

    expect(
      canConstructPort(state, "player-1", "territory-1")
    ).toBe(true);
  });

  it("rejects construction outside a designated port site", () => {
    const state = createPortTestState();

    state.territories[0].portSite = false;

    expect(
      canConstructPort(state, "player-1", "territory-1")
    ).toBe(false);
  });

  it("rejects construction in territory owned by another player", () => {
    const state = createPortTestState();

    state.territories[0].ownerId = "player-2";

    expect(
      canConstructPort(state, "player-1", "territory-1")
    ).toBe(false);
  });

  it("rejects construction without a friendly warrior present (D-042)", () => {
    const state = createPortTestState();

    state.armies = [];

    expect(
      canConstructPort(state, "player-1", "territory-1")
    ).toBe(false);
  });

  it("does not count warriors still aboard a longboat as present", () => {
    const state = createPortTestState();

    state.armies = [{ ...state.armies[0], longboatId: "boat-1" }];

    expect(
      canConstructPort(state, "player-1", "territory-1")
    ).toBe(false);
  });

  it("rejects construction in a territory the player does not control", () => {
    const state = createPortTestState();

    state.territories[0].ownerId = undefined;

    expect(
      canConstructPort(state, "player-1", "territory-1")
    ).toBe(false);
  });

  it("rejects a second port in the same territory", () => {
    const state = createPortTestState();

    state.ports = [
      {
        id: "existing-port",
        ownerId: "player-1",
        territoryId: "territory-1",
      },
    ];

    expect(
      canConstructPort(state, "player-1", "territory-1")
    ).toBe(false);
  });

  it("rejects construction when resources are insufficient", () => {
    const state = createPortTestState();

    state.regions[0].storage["player-1"].iron = 0;

    expect(
      canConstructPort(state, "player-1", "territory-1")
    ).toBe(false);
  });

  it("constructs a port and deducts the correct resources", () => {
    const state = createPortTestState();

    const result = constructPort(
      state,
      "player-1",
      "territory-1",
      "port-1" as PortId
    );

    expect(result.ports).toHaveLength(1);
    expect(result.ports[0]).toEqual({
      id: "port-1",
      ownerId: "player-1",
      territoryId: "territory-1",
    });

    const inventory =
      result.regions[0].storage["player-1"];

    expect(inventory.timber).toBe(8);
    expect(inventory.iron).toBe(9);
    expect(inventory.provisions).toBe(9);
    expect(inventory.fish).toBe(10);
    expect(inventory.silver).toBe(10);
  });

  it("does not construct a port with an existing port ID", () => {
    const state = createPortTestState();

    state.ports = [
      {
        id: "port-1",
        ownerId: "player-2",
        territoryId: "another-territory",
      },
    ];

    const result = constructPort(
      state,
      "player-1",
      "territory-1",
      "port-1" as PortId
    );

    expect(result).toBe(state);
  });

  it("does not modify the original state", () => {
    const state = createPortTestState();

    const originalTimber =
      state.regions[0].storage["player-1"].timber;

    const result = constructPort(
      state,
      "player-1",
      "territory-1",
      "port-1" as PortId
    );

    expect(result).not.toBe(state);
    expect(state.ports).toHaveLength(0);
    expect(
      state.regions[0].storage["player-1"].timber
    ).toBe(originalTimber);
  });
});

describe("Port capture", () => {
  it("transfers ownership without changing territory ownership", () => {
    const state = createPortTestState();

    state.ports = [
      {
        id: "port-1",
        ownerId: "player-1",
        territoryId: "territory-1",
      },
    ];

    const result = capturePort(
      state,
      "player-2",
      "port-1" as PortId
    );

    expect(result.ports[0].ownerId).toBe("player-2");
    expect(result.territories[0].ownerId).toBe("player-1");
  });


  it("captures a docked longboat when the new port owner has a warrior occupying it", () => {
    const state = createPortTestState();
    state.ports = [{ id: "port-1", ownerId: "player-1", territoryId: "territory-1" }];
    state.longboats = [{ id: "boat-1", ownerId: "player-1", territoryId: "territory-1", location: "at-port", portId: "port-1", homePortId: "port-1" }];
    state.armies.push({ id: "army-2", ownerId: "player-2", territoryId: "territory-1", warriorCount: 1 });

    const result = capturePort(state, "player-2", "port-1" as PortId);

    expect(result.ports[0].ownerId).toBe("player-2");
    expect(result.longboats[0].ownerId).toBe("player-2");
  });

  it("does not change ownership of a settlement in the territory", () => {
    const state = createPortTestState();

    state.ports = [
      {
        id: "port-1",
        ownerId: "player-1",
        territoryId: "territory-1",
      },
    ];

    state.settlements = [
      {
        id: "settlement-1",
        ownerId: "player-1",
        territoryId: "territory-1",
        level: "town",
        isMainSettlement: true,
      },
    ];

    const result = capturePort(
      state,
      "player-2",
      "port-1" as PortId
    );

    expect(result.ports[0].ownerId).toBe("player-2");
    expect(result.settlements[0].ownerId).toBe("player-1");
  });

  it("does not modify the original state", () => {
    const state = createPortTestState();

    state.ports = [
      {
        id: "port-1",
        ownerId: "player-1",
        territoryId: "territory-1",
      },
    ];

    const result = capturePort(
      state,
      "player-2",
      "port-1" as PortId
    );

    expect(result).not.toBe(state);
    expect(state.ports[0].ownerId).toBe("player-1");
  });

  it("returns the original state if the port does not exist", () => {
    const state = createPortTestState();

    const result = capturePort(
      state,
      "player-2",
      "missing-port" as PortId
    );

    expect(result).toBe(state);
  });

  it("returns the original state if the owner is unchanged", () => {
    const state = createPortTestState();

    state.ports = [
      {
        id: "port-1",
        ownerId: "player-1",
        territoryId: "territory-1",
      },
    ];

    const result = capturePort(
      state,
      "player-1",
      "port-1" as PortId
    );

    expect(result).toBe(state);
  });
});

describe("Port rival-presence surcharge", () => {
  function withRivalSettlement(): GameState {
    const state = createPortTestState();
    state.regions[0].territoryIds.push("territory-2");
    state.territories.push({
      id: "territory-2",
      name: "Inland Territory",
      regionId: "region-1",
      terrain: "forest",
      primaryResource: "timber",
      secondaryResource: "iron",
      connections: [],
      ownerId: "player-2",
    });
    state.settlements = [
      {
        id: "rival-settlement",
        ownerId: "player-2",
        territoryId: "territory-2",
        level: "outpost",
        isMainSettlement: false,
      },
    ];
    return state;
  }

  it("charges only the base cost when no rival is in the region", () => {
    const state = createPortTestState();

    expect(getPortConstructionCost(state, "player-1", "territory-1")).toEqual(
      PORT_CONSTRUCTION_COST,
    );
  });

  it("adds the surcharge when a rival clan has a settlement in the region", () => {
    const state = withRivalSettlement();
    const cost = getPortConstructionCost(state, "player-1", "territory-1");

    expect(cost.silver).toBe(
      PORT_CONSTRUCTION_COST.silver + PORT_RIVAL_PRESENCE_SURCHARGE.silver,
    );
  });

  it("adds the surcharge when a rival clan has a port in the region", () => {
    const state = createPortTestState();
    state.regions[0].territoryIds.push("territory-2");
    state.territories.push({
      ...state.territories[0],
      id: "territory-2",
      ownerId: "player-2",
    });
    state.ports = [{ id: "rival-port", ownerId: "player-2", territoryId: "territory-2" }];

    const cost = getPortConstructionCost(state, "player-1", "territory-1");

    expect(cost.silver).toBe(PORT_RIVAL_PRESENCE_SURCHARGE.silver);
  });

  it("deducts the surcharge when constructing", () => {
    const state = withRivalSettlement();
    const result = constructPort(state, "player-1", "territory-1", "port-1" as PortId);

    expect(result.ports).toHaveLength(1);
    expect(result.regions[0].storage["player-1"].silver).toBe(
      10 - PORT_RIVAL_PRESENCE_SURCHARGE.silver,
    );
  });

  it("rejects construction when the surcharge cannot be paid", () => {
    const state = withRivalSettlement();
    state.regions[0].storage["player-1"].silver = 0;

    expect(canConstructPort(state, "player-1", "territory-1")).toBe(false);
  });
});
