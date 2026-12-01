import { useEffect, useMemo, useState } from "react";
import type { GameState, TerritoryId, ResourceType } from "../engine/types";
import { createNewGame } from "../engine/setup";
import { applyCommand, getMarchDestinations, getSailDestinations, type Command } from "../engine/commands";
import { getRemainingRecruitmentCapacity } from "../systems/settlements/recruitment";
import { MapView } from "../components/MapView";
import { NEUTRAL_OWNER } from "../systems/elimination/elimination";
import { getEligibleGatheringRegions, previewGathering } from "../systems/resources/gathering";
import { FINAL_ROUND, calculateScores, rankScores } from "../systems/scoring/scoring";
import {
  AUTOSAVE_SLOT,
  MANUAL_SLOTS,
  browserStorage,
  listSaves,
  loadGame,
  saveGame,
  type StorageLike,
} from "../services/persistence/saves";
import "../styles/game.css";

const RESOURCES: ResourceType[] = ["timber", "iron", "provisions", "fish", "silver"];
const LABEL: Record<string, string> = {
  timber: "Timber", iron: "Iron", provisions: "Provisions", fish: "Fish", silver: "Silver",
  "arctic-tundra": "Arctic/Tundra", "open-plains": "Open Plains", forest: "Forest", mountains: "Mountains",
  farmland: "Farmland", coastal: "Coastal", marshland: "Marshland",
  outpost: "Outpost", village: "Village", "trading-post": "Trading Post", town: "Town",
};

export default function App() {
  const [game, setGame] = useState<GameState | null>(null);
  const storage = useMemo(browserStorage, []);
  return game
    ? <GameScreen initial={game} storage={storage} onQuit={() => setGame(null)} />
    : <SetupScreen storage={storage} onStart={setGame} />;
}

function SetupScreen({ storage, onStart }: { storage: StorageLike | null; onStart: (state: GameState) => void }) {
  const saves = storage ? listSaves(storage) : [];
  const [loadError, setLoadError] = useState<string | null>(null);
  const open = (slot: string) => {
    try {
      onStart(loadGame(storage!, slot));
    } catch (error) {
      setLoadError((error as Error).message);
    }
  };
  const [names, setNames] = useState(["Ragnar", "Astrid", "Bjørn", "Sigrid", "Ivar"]);
  const [count, setCount] = useState(3);
  const [devMode, setDevMode] = useState(false);

  return (
    <main className="shell">
      <header>
        <p className="eyebrow">A STRATEGIC BOARD GAME</p>
        <h1>NORTHMEN</h1>
        <p className="subtitle">THE VIKING AGE</p>
      </header>
      <section>
        <small>PLAYABLE PROTOTYPE · LAYOUT 0.5</small>
        <h2>Gather the clans</h2>
        <div className="setup-row">
          {[3, 4, 5].map((n) => (
            <button key={n} className={n === count ? "chip active" : "chip"} onClick={() => setCount(n)}>
              {n} clans
            </button>
          ))}
        </div>
        {names.slice(0, count).map((name, i) => (
          <input
            key={i}
            className="name-input"
            value={name}
            onChange={(e) => setNames(names.map((n, j) => (j === i ? e.target.value : n)))}
          />
        ))}
        <label className="dev-toggle">
          <input type="checkbox" checked={devMode} onChange={(e) => setDevMode(e.target.checked)} />
          Developer test mode: 20 of every resource at start (for playtesting, not a rule)
        </label>
        <button className="primary" onClick={() => onStart(createNewGame(names.slice(0, count).map((n, i) => n.trim() || `Clan ${i + 1}`), Math.random, { developerTestMode: devMode }))}>
          Begin the saga
        </button>
        {saves.length > 0 && (
          <div className="saves">
            <h3>Continue a saga</h3>
            {saves.map((s) => (
              <button key={s.slot} className="save-row" onClick={() => open(s.slot)}>
                <b>{s.slot === AUTOSAVE_SLOT ? "Autosave" : `Slot ${s.slot.slice(-1)}`}</b>
                <span>{s.label}</span>
                <small>{new Date(s.savedAt).toLocaleString()}</small>
              </button>
            ))}
            {loadError && <p className="load-error">{loadError}</p>}
          </div>
        )}
        {!storage && <p className="note">Saving is unavailable in this browser.</p>}
        <p className="note">Hot-seat play on one screen. Starting resources, warriors and costs are placeholders.</p>
      </section>
    </main>
  );
}

function EconomyPanel({ state, playerId, send }: { state: GameState; playerId: string; send: (command: Command) => void }) {
  const gatherPreview = previewGathering(state, playerId);
  const eligible = getEligibleGatheringRegions(state, playerId);
  const totals = new Map<string, number>();
  for (const r of gatherPreview) totals.set(r.resource, (totals.get(r.resource) ?? 0) + r.amount);

  const settlementRegions = state.regions.filter((r) =>
    state.settlements.some((s) => s.ownerId === playerId && state.territories.find((t) => t.id === s.territoryId)?.regionId === r.id),
  );
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [amounts, setAmounts] = useState<Record<string, number>>({});
  const fromId = from || settlementRegions[0]?.id || "";
  const toId = to || settlementRegions.find((r) => r.id !== fromId)?.id || "";
  const source = state.regions.find((r) => r.id === fromId)?.storage[playerId];

  return (
    <>
      <h3>Economy</h3>
      <button
        className="econ-btn"
        disabled={!gatherPreview.length}
        title={`Eligible regions: ${[...eligible].map((id) => state.regions.find((r) => r.id === id)?.name).join(", ")}`}
        onClick={() => send({ type: "gather", playerId })}
      >
        Gather{gatherPreview.length ? `: +${[...totals].map(([res, n]) => `${n} ${LABEL[res]}`).join(", +")}` : " (nothing eligible)"}
      </button>

      {settlementRegions.length >= 2 && (
        <div className="transport">
          <div className="transport-row">
            <select value={fromId} onChange={(e) => setFrom(e.target.value)}>
              {settlementRegions.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
            </select>
            <span>→</span>
            <select value={toId} onChange={(e) => setTo(e.target.value)}>
              {settlementRegions.filter((r) => r.id !== fromId).map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
            </select>
          </div>
          <div className="transport-amounts">
            {RESOURCES.map((res) => (
              <label key={res}>
                {LABEL[res].slice(0, 4)}
                <input
                  type="number"
                  min={0}
                  max={source?.[res] ?? 0}
                  value={amounts[res] ?? 0}
                  onChange={(e) => setAmounts({ ...amounts, [res]: Math.max(0, Number(e.target.value) || 0) })}
                />
              </label>
            ))}
          </div>
          <button
            className="econ-btn"
            onClick={() => {
              send({ type: "transport", playerId, fromRegionId: fromId, toRegionId: toId, amounts });
              setAmounts({});
            }}
          >
            Transport (1 action)
          </button>
        </div>
      )}
    </>
  );
}

function ScoreTable({ state }: { state: GameState }) {
  const { ranked } = rankScores(calculateScores(state));
  const nameOf = (id: string) => state.players.find((p) => p.id === id)?.name ?? id;
  const colorOf = (id: string) => state.players.find((p) => p.id === id)?.color;
  return (
    <table className="scores">
      <thead>
        <tr><th>Clan</th><th>Terr.</th><th>Settl.</th><th>Ports</th><th>Regions</th><th>Silver</th><th>Captures</th><th>Total</th></tr>
      </thead>
      <tbody>
        {ranked.map((s) => (
          <tr key={s.playerId} className={s.eliminated ? "eliminated" : ""}>
            <td><i style={{ background: colorOf(s.playerId) }} /> {nameOf(s.playerId)}{s.eliminated ? " (eliminated)" : ""}</td>
            <td>{s.territories}</td><td>{s.settlements}</td><td>{s.ports}</td><td>{s.regions}</td><td>{s.silver}</td><td>{s.military}</td>
            <td><b>{s.total}</b></td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function Dice({ values, kind }: { values: number[]; kind: "att" | "def" | "set" }) {
  return (
    <span className="dice">
      {values.map((v, i) => <b key={i} className={`die ${kind}`}>{v}</b>)}
    </span>
  );
}

function BattlePanel({ state, send }: { state: GameState; send: (command: Command) => void }) {
  const battle = state.pendingBattle!;
  const nameOf = (id: string) => state.players.find((p) => p.id === id)?.name ?? id;
  const colorOf = (id: string) => state.players.find((p) => p.id === id)?.color;
  const place = (id: string) => state.territories.find((t) => t.id === id)?.name ?? id;
  const attackers = state.armies.find((a) => a.id === battle.attackingArmyId)?.warriorCount ?? 0;
  const defenders = battle.defendingArmyId ? state.armies.find((a) => a.id === battle.defendingArmyId)?.warriorCount ?? 0 : 0;
  const settlement = battle.settlementId ? state.settlements.find((s) => s.id === battle.settlementId) : undefined;
  const card = state.activeSettlementEvent;

  return (
    <div className="battle">
      <p className="region">Battle</p>
      <h2>{place(battle.territoryId)}</h2>
      <div className="sides">
        <div style={{ borderColor: colorOf(battle.attackerId) }}>
          <small>Attacker</small>
          <strong>{nameOf(battle.attackerId)}</strong>
          <span>{attackers} warriors</span>
        </div>
        <div style={{ borderColor: colorOf(battle.defenderId) }}>
          <small>Defender</small>
          <strong>{nameOf(battle.defenderId)}</strong>
          <span>{defenders} warriors{settlement && settlement.ownerId !== battle.attackerId ? ` + ${LABEL[settlement.level]}` : ""}</span>
        </div>
      </div>

      <ol className="rounds">
        {battle.rounds.map((r, i) => (
          <li key={i}>
            <span className="rn">R{i + 1}</span>
            <Dice values={r.attackerRolls} kind="att" />
            <span className="vs">vs</span>
            <Dice values={r.defenderRolls} kind="def" />
            {r.settlementTotal !== undefined && <Dice values={[r.settlementTotal]} kind="set" />}
            <span className="loss">−{r.attackerLosses} / −{r.defenderLosses}</span>
          </li>
        ))}
      </ol>
      <p className="muted small">Highest dice are compared in pairs; defender wins ties. The settlement die (with its level bonus) is compared with the attacker's highest die.</p>

      {battle.stage === "fighting" && (
        <div className="actions">
          <button className="attack-btn" onClick={() => send({ type: "battleRound", playerId: battle.attackerId })}>
            {battle.rounds.length ? "Fight on: roll again" : "Roll the dice"}
          </button>
          {battle.rounds.length > 0 && (
            <button onClick={() => send({ type: "withdraw", playerId: battle.attackerId })}>
              Withdraw to {place(battle.entryTerritoryId)}
            </button>
          )}
        </div>
      )}

      {battle.stage === "settlement-event" && (
        <div className="event-card">
          <small>Settlement Event</small>
          <strong>{card?.name ?? "—"}</strong>
          <p>{card?.description ?? ""}</p>
          <button className="primary" onClick={() => send({ type: "resolveSettlementEvent", playerId: battle.attackerId })}>
            Resolve and take the settlement
          </button>
        </div>
      )}
    </div>
  );
}

function GameScreen({ initial, storage, onQuit }: { initial: GameState; storage: StorageLike | null; onQuit: () => void }) {
  const [state, setState] = useState(initial);
  const [saveMenu, setSaveMenu] = useState(false);
  const [, refreshSaves] = useState(0);

  // D-026: autosave after every completed action (and when a game starts or is loaded).
  useEffect(() => {
    if (!storage) return;
    try {
      saveGame(storage, AUTOSAVE_SLOT, state);
    } catch {
      // Storage full or blocked: keep playing; the save menu will report it.
    }
  }, [state, storage]);

  function saveTo(slot: string) {
    if (!storage) return;
    try {
      saveGame(storage, slot, state);
      setMessage({ ok: true, text: `Saved to slot ${slot.slice(-1)}.` });
    } catch {
      setMessage({ ok: false, text: "The game could not be saved (browser storage full or blocked)." });
    }
    setSaveMenu(false);
    refreshSaves((n) => n + 1);
  }
  const [selectedId, setSelectedId] = useState<TerritoryId | null>(null);
  const [marchArmyId, setMarchArmyId] = useState<string | null>(null);
  /** Sea mode: which boat, whether an army boards first, and whether to land on arrival. */
  const [sail, setSail] = useState<{ boatId: string; embarkArmyId?: string; land: boolean } | null>(null);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);

  const me = state.players[state.activePlayerIndex];
  const colorOf = new Map(state.players.map((p) => [p.id, p.color]));
  const nameOf = new Map<string, string>([...state.players.map((p) => [p.id, p.name] as [string, string]), [NEUTRAL_OWNER, "Neutral"]]);

  const marchRoutes = useMemo(
    () => (marchArmyId ? getMarchDestinations(state, marchArmyId) : new Map<TerritoryId, TerritoryId[]>()),
    [state, marchArmyId],
  );

  function send(command: Command) {
    const result = applyCommand(state, command);
    setMessage({ ok: result.ok, text: result.ok ? result.summary : result.reason });
    if (result.ok) setState(result.state);
    setMarchArmyId(null);
    setSail(null);
  }

  const sea = useMemo(
    () => (sail ? getSailDestinations(state, sail.boatId) : { coastal: new Map<TerritoryId, number>(), ocean: new Set<TerritoryId>() }),
    [state, sail],
  );

  function select(id: TerritoryId) {
    if (sail && (sea.coastal.has(id) || sea.ocean.has(id))) {
      const base = { playerId: me.id, longboatId: sail.boatId, destinationId: id, embarkArmyId: sail.embarkArmyId, land: sail.land };
      send(sea.ocean.has(id) && !sea.coastal.has(id) ? { type: "oceanVoyage", ...base } : { type: "sail", ...base });
      setSelectedId(id);
      return;
    }
    if (marchArmyId && marchRoutes.has(id)) {
      send({ type: "march", playerId: me.id, armyId: marchArmyId, route: marchRoutes.get(id)! });
      setSelectedId(id);
      return;
    }
    setMarchArmyId(null);
    setSail(null);
    setSelectedId(id);
  }

  const territory = state.territories.find((t) => t.id === selectedId);
  const region = territory && state.regions.find((r) => r.id === territory.regionId);
  const settlement = territory && state.settlements.find((s) => s.territoryId === territory.id);
  const port = territory && state.ports.find((p) => p.territoryId === territory.id);
  const armiesHere = territory ? state.armies.filter((a) => a.territoryId === territory.id && !a.longboatId) : [];
  const myArmy = armiesHere.find((a) => a.ownerId === me.id);
  const capacity = settlement ? getRemainingRecruitmentCapacity(state, settlement.id) : 0;
  const myBoat = territory && state.longboats.find((b) => b.territoryId === territory.id && b.ownerId === me.id);
  const crew = myBoat && state.armies.find((a) => a.longboatId === myBoat.id);
  const boatsHere = territory ? state.longboats.filter((b) => b.territoryId === territory.id) : [];

  const battle = state.pendingBattle;
  const liveScores = new Map(calculateScores(state).map((sc) => [sc.playerId, sc.total]));
  const hostileFor = (id: TerritoryId) =>
    state.armies.some((a) => a.territoryId === id && a.ownerId !== me.id && !a.longboatId) ||
    state.settlements.some((s) => s.territoryId === id && s.ownerId !== me.id);
  const seaAttackTargets = new Set(
    sail?.land && (sail.embarkArmyId || state.armies.some((a) => a.longboatId === sail.boatId))
      ? [...sea.coastal.keys(), ...sea.ocean].filter(hostileFor)
      : [],
  );
  const attackTargets = new Set(
    [...marchRoutes.keys()].filter(
      (id) =>
        state.armies.some((a) => a.territoryId === id && a.ownerId !== me.id && !a.longboatId) ||
        state.settlements.some((s) => s.territoryId === id && s.ownerId !== me.id),
    ),
  );

  const myRegions = state.regions
    .map((r) => ({ region: r, inv: r.storage[me.id] }))
    .filter(({ inv }) => inv && RESOURCES.some((res) => inv[res] > 0));

  return (
    <div className="game">
      <header className="topbar">
        <div className="brand">NORTHMEN</div>
        <div className="turn">
          <span className="round">Round {state.round} / {FINAL_ROUND}</span>
          <span className="clan" style={{ borderColor: me.color }}>
            <i style={{ background: me.color }} /> {me.name}
          </span>
          <span>Actions <b>{state.remainingActions}</b> / {state.turnActionAllowance ?? 2}</span>
          <span>Bonus Cards <b>{me.actionCardIds.length}</b></span>
        </div>
        <div className="top-actions">
          <button className="primary" disabled={Boolean(battle) || Boolean(state.gameOver)} onClick={() => { send({ type: "endTurn", playerId: me.id }); setSelectedId(null); }}>
            End turn
          </button>
          {storage && (
            <div className="save-menu-wrap">
              <button className="ghost" onClick={() => setSaveMenu(!saveMenu)}>Save</button>
              {saveMenu && (
                <div className="save-menu">
                  <small>Autosaved after every action</small>
                  {MANUAL_SLOTS.map((slot) => {
                    const existing = listSaves(storage).find((s) => s.slot === slot);
                    return (
                      <button key={slot} onClick={() => saveTo(slot)}>
                        <b>Slot {slot.slice(-1)}</b>
                        <span>{existing ? `Overwrite: ${existing.label}` : "Empty"}</span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          )}
          <button className="ghost" onClick={onQuit}>Quit</button>
        </div>
      </header>

      <aside className="left">
        <h3>Clans</h3>
        {state.players.map((p) => {
          const owned = state.territories.filter((t) => t.ownerId === p.id).length;
          const settlements = state.settlements.filter((s) => s.ownerId === p.id).length;
          const warriors = state.armies.filter((a) => a.ownerId === p.id).reduce((n, a) => n + a.warriorCount, 0);
          return (
            <div key={p.id} className={`clan-row${p.id === me.id ? " active" : ""}${p.eliminated ? " eliminated" : ""}`}>
              <i style={{ background: p.color }} />
              <span className="clan-name">{p.name}</span>
              <span className="stats">{p.eliminated ? "Eliminated" : `${owned} terr · ${settlements} sett · ${warriors} warr${p.fourActionsUnlocked ? " · 4 act" : ""}`}</span>
              <span className="vp" title="Victory points if the game ended now">{liveScores.get(p.id) ?? 0} VP</span>
            </div>
          );
        })}

        <h3>{me.name}'s stores</h3>
        {myRegions.length === 0 && <p className="muted">No resources.</p>}
        {myRegions.map(({ region: r, inv }) => (
          <div key={r.id} className="store">
            <div className="store-name">{r.name}</div>
            <div className="store-res">
              {RESOURCES.map((res) => (
                <span key={res} className={inv[res] ? "" : "zero"}>{LABEL[res].slice(0, 4)} {inv[res]}</span>
              ))}
            </div>
          </div>
        ))}

        <EconomyPanel state={state} playerId={me.id} send={send} />

        <h3>Chronicle</h3>
        <ol className="log">
          {[...(state.history ?? [])].reverse().slice(0, 14).map((h, i) => (
            <li key={i}><b style={{ color: colorOf.get(h.playerId) }}>{nameOf.get(h.playerId)}</b> R{h.round}: {h.summary}</li>
          ))}
        </ol>
      </aside>

      <main className="board">
        {state.gameOver && (
          <div className="game-over">
            <small>The saga ends · Round {state.gameOver.round}</small>
            <h2>
              {state.gameOver.winnerIds.map((id, i) => (
                <span key={id} style={{ color: colorOf.get(id) }}>{i ? " & " : ""}{nameOf.get(id)}</span>
              ))}
              {state.gameOver.winnerIds.length > 1 ? " share the victory" : " wins"}
            </h2>
            <p>{state.gameOver.reason === "last-clan-standing" ? "The last clan standing. Every rival has been eliminated." : `Final scoring after Round ${FINAL_ROUND}.`}</p>
            <ScoreTable state={state} />
            <button className="primary" onClick={onQuit}>New game</button>
          </div>
        )}
        <MapView
          state={state}
          selectedId={selectedId}
          destinations={sail ? new Set([...sea.coastal.keys(), ...sea.ocean]) : new Set(marchRoutes.keys())}
          attackTargets={sail ? seaAttackTargets : attackTargets}
          oceanTargets={sail ? new Set([...sea.ocean].filter((id) => !sea.coastal.has(id))) : undefined}
          onSelect={select}
        />
        <div className="legend">
          <span><i className="lg land" /> land</span>
          <span><i className="lg coastal" /> coastal</span>
          <span><i className="lg ocean" /> open ocean</span>
          <span>■ port site</span>
          {sail && <span className="hint">Choose a coast (up to 5 links; dashed = ocean crossing; red = landing attack) · <label><input type="checkbox" checked={sail.land} onChange={(e) => setSail({ ...sail, land: e.target.checked })} /> land on arrival</label> · <a onClick={() => setSail(null)}>cancel</a></span>}
          {marchArmyId && <span className="hint">Choose a highlighted territory (up to 3 away; red = attack) · <a onClick={() => setMarchArmyId(null)}>cancel</a></span>}
        </div>
        {message && <div className={`toast ${message.ok ? "ok" : "err"}`}>{message.text}</div>}
      </main>

      <aside className="right">
        {battle && <BattlePanel state={state} send={send} />}
        {!battle && !territory && <p className="muted">Select a territory on the map.</p>}
        {!battle && territory && region && (
          <>
            <h2>{territory.name}</h2>
            <p className="region">{region.name}</p>
            <dl>
              <dt>Terrain</dt><dd>{LABEL[territory.terrain]}</dd>
              <dt>Produces</dt><dd>{LABEL[territory.primaryResource]} · gather {LABEL[territory.secondaryResource]}</dd>
              <dt>Controlled by</dt><dd>{territory.ownerId ? nameOf.get(territory.ownerId) : "No one"}</dd>
              {state.occupations?.[territory.id] && <><dt>Occupied by</dt><dd>{nameOf.get(state.occupations[territory.id])} (control next turn)</dd></>}
              <dt>Settlement</dt><dd>{settlement ? `${LABEL[settlement.level]}${settlement.isMainSettlement ? " (main)" : ""} · ${nameOf.get(settlement.ownerId)}` : "None"}</dd>
              <dt>Port</dt><dd>{port ? `Built · ${nameOf.get(port.ownerId)}` : territory.portSite ? "Port site" : "—"}</dd>
              <dt>Warriors</dt><dd>{armiesHere.length ? armiesHere.map((a) => `${a.warriorCount} (${nameOf.get(a.ownerId)})`).join(", ") : "None"}</dd>
              <dt>Longboats</dt><dd>{boatsHere.length ? boatsHere.map((b) => {
                const aboard = state.armies.find((a) => a.longboatId === b.id);
                return `${b.ownerId ? nameOf.get(b.ownerId) : "Neutral"}${aboard ? ` (${aboard.warriorCount} aboard)` : " (empty)"}`;
              }).join(", ") : "None"}</dd>
              <dt>Links</dt><dd className="links">{territory.connections.map((c) => `${state.territories.find((t) => t.id === c.territoryId)?.name} (${c.type})`).join(", ")}</dd>
            </dl>

            <div className="actions">
              {myArmy && (
                <button onClick={() => setMarchArmyId(marchArmyId ? null : myArmy.id)}>
                  {marchArmyId ? "Cancel march" : `March ${myArmy.warriorCount} warriors (${myArmy.warriorCount} Provisions)`}
                </button>
              )}
              {settlement?.ownerId === me.id && capacity > 0 && (
                <button onClick={() => send({ type: "recruit", playerId: me.id, settlementId: settlement.id, count: 1 })}>
                  Recruit 1 warrior ({capacity} left)
                </button>
              )}
              {settlement?.ownerId === me.id && settlement.level !== "town" && (
                <button onClick={() => send({ type: "upgradeSettlement", playerId: me.id, settlementId: settlement.id })}>
                  Upgrade settlement
                </button>
              )}
              {!settlement && territory.ownerId === me.id && (
                <button onClick={() => send({ type: "buildOutpost", playerId: me.id, territoryId: territory.id })}>
                  Build Outpost
                </button>
              )}
              {port?.ownerId === me.id && !state.longboats.some((b) => b.homePortId === port.id || b.portId === port.id) && (
                <button onClick={() => send({ type: "buildLongboat", playerId: me.id, portId: port.id })}>
                  Build longboat (3 Timber, 1 Iron, 2 Prov, 2 Silver)
                </button>
              )}
              {myBoat && !crew && myArmy && myArmy.warriorCount <= 5 && (
                <button onClick={() => setSail({ boatId: myBoat.id, embarkArmyId: myArmy.id, land: true })}>
                  Sail with {myArmy.warriorCount} warriors ({myArmy.warriorCount} Provisions)
                </button>
              )}
              {myBoat && crew && (
                <button onClick={() => setSail({ boatId: myBoat.id, land: true })}>
                  Sail with the {crew.warriorCount} aboard ({crew.warriorCount} Provisions)
                </button>
              )}
              {myBoat && crew && (
                <button onClick={() => send({ type: "land", playerId: me.id, longboatId: myBoat.id })}>
                  Land the {crew.warriorCount} aboard here
                </button>
              )}
              {myBoat && !crew && (
                <button onClick={() => setSail({ boatId: myBoat.id, land: false })}>
                  Sail the empty longboat
                </button>
              )}
              {territory.portSite && !port && territory.ownerId === me.id && (
                <button onClick={() => send({ type: "buildPort", playerId: me.id, territoryId: territory.id })}>
                  Build port
                </button>
              )}
            </div>
          </>
        )}
      </aside>
    </div>
  );
}
