import { useEffect, useMemo, useState } from "react";
import type { GameState, TerritoryId, ResourceType } from "../engine/types";
import { createNewGame } from "../engine/setup";
import { applyCommand, getMarchDestinations, getSailDestinations, type Command } from "../engine/commands";
import { getRemainingRecruitmentCapacity } from "../systems/settlements/recruitment";
import { MapView } from "../components/MapView";
import { NEUTRAL_OWNER } from "../systems/elimination/elimination";
import { gather, getEligibleGatheringRegions, previewGathering } from "../systems/resources/gathering";
import { marketProblem, marketTerms, TRADE_GOODS, type TradeGood } from "../systems/resources/market";
import { FINAL_ROUND, calculateScores, rankScores } from "../systems/scoring/scoring";
import { cardType, type CardContext } from "../data/cards/bonusCards";
import { nextComputerCommand } from "../ai/bot";
import { discoveryType } from "../systems/exploration/discoveries";
import { calculateOutpostCost, calculateSettlementUpgradeCost, calculateTotalSettlementDevelopment } from "../systems/settlements/settlements";
import { getPortConstructionCost } from "../systems/ports/port";
import { LONGBOAT_WARRIOR_CAPACITY } from "../systems/longboats/longboats";
import { availableProvisions } from "../systems/resources/provisions";
import { getStore, SPOILS_PER_LEVEL } from "../systems/resources/stores";
import {
  ENVOYS_SILVER_COST,
  christianInfluence,
  hasChristianContact,
  influenceThreshold,
  lastRound,
  missingPrerequisites,
  mustChooseReligion,
} from "../systems/endgame/christianisation";
import { crusadeBlockers, crusadeTotals, sideOf } from "../systems/endgame/crusade";
import { RAGNAROK_MAX, RAGNAROK_STAGE_NAMES, RAGNAROK_STAGE_THRESHOLDS, expeditionCost, ragnarokLevel, ragnarokStage } from "../systems/endgame/ragnarok";

/** The shared Christian Influence Track (D-058) and, once triggered, the final round (§10). */
function InfluenceTrack({ state, playerId }: { state: GameState; playerId: string }) {
  const level = christianInfluence(state);
  const threshold = influenceThreshold(state);
  if (state.crusade) {
    const totals = crusadeTotals(state);
    return (
      <span className="influence triggered" title="Crusade points: captures from the other side.">
        ⚔ Crusade until Round {state.crusade.endRound} · {totals.crusader}–{totals.opposer}
      </span>
    );
  }
  if (state.christianisation) {
    const by = state.players.find((p) => p.id === state.christianisation!.triggeredBy)?.name;
    const final = state.round >= state.christianisation.finalRound;
    return (
      <span className="influence triggered" title={`Christianisation triggered by ${by} in Round ${state.christianisation.triggerRound}.`}>
        ✝ {final ? "Final round" : `Final round is Round ${state.christianisation.finalRound}`}
      </span>
    );
  }
  const missing = missingPrerequisites(state, playerId);
  const contributions = state.players
    .map((p) => `${p.name} ${state.influenceContributed?.[p.id] ?? 0}`)
    .join(", ");
  const tip = [
    `Christian Influence ${level}/${threshold}. When a clan's contribution reaches ${threshold}, Christianisation triggers if that clan qualifies.`,
    `Contributed: ${contributions}.`,
    missing.length ? `You still need to: ${missing.join("; ")}.` : "You meet every prerequisite.",
  ].join("\n");
  return (
    <span className="influence" title={tip}>
      ✝ Influence <b>{level}</b>/{threshold}
    </span>
  );
}

/** D-063: Fish may pay for Provisions, so costs say so. */
const provisionLabel = (n: number) => `${n} Provision${n === 1 ? "" : "s"} or Fish`;

const SHORT: Record<string, string> = { timber: "Timber", iron: "Iron", provisions: "Provisions", fish: "Fish", silver: "Silver" };

function costText(cost: Partial<Record<string, number>>): string {
  const parts = Object.entries(cost).filter(([, n]) => (n ?? 0) > 0).map(([k, n]) => `${n} ${SHORT[k]}`);
  return parts.length ? parts.join(", ") : "free";
}

/** What is still missing to pay a cost from the clan's store (Fish counts for Provisions, D-063). */
function missingText(inv: Record<string, number> | undefined, cost: Partial<Record<string, number>>): string {
  const have = inv ?? { timber: 0, iron: 0, provisions: 0, fish: 0, silver: 0 };
  const short: string[] = [];
  for (const key of ["timber", "iron", "silver"]) {
    const need = cost[key] ?? 0;
    if (have[key] < need) short.push(`${need - have[key]} more ${SHORT[key]}`);
  }
  const needP = cost.provisions ?? 0;
  const haveP = availableProvisions({ provisions: have.provisions, fish: have.fish - (cost.fish ?? 0) });
  if (haveP < needP) short.push(`${needP - haveP} more Provisions or Fish`);
  return short.length ? `Needs ${short.join(", ")}` : "";
}

/**
 * Building options for the selected territory, always shown with their cost
 * and, when blocked, the exact reason, so the requirements are clear.
 */
function BuildOptions({ state, playerId, territoryId, send }: { state: GameState; playerId: string; territoryId: string; send: (command: Command) => void }) {
  const territory = state.territories.find((t) => t.id === territoryId)!;
  const inv = getStore(state, playerId);
  const settlement = state.settlements.find((s) => s.territoryId === territoryId);
  const port = state.ports.find((p) => p.territoryId === territoryId);
  const warriorHere = state.armies.some((a) => a.ownerId === playerId && a.territoryId === territoryId && !a.longboatId);
  const controlled = territory.ownerId === playerId;
  const dev = calculateTotalSettlementDevelopment(state.settlements.filter((s) => s.ownerId === playerId).map((s) => s.level));
  const options: Array<{ label: string; cost: Partial<Record<string, number>>; blocked: string; command: Command }> = [];

  if (settlement?.ownerId === playerId && settlement.level !== "town") {
    const cost: Partial<Record<string, number>> = { ...(calculateSettlementUpgradeCost(settlement.level, dev) ?? {}) };
    options.push({ label: "Upgrade settlement", cost, blocked: missingText(inv, cost), command: { type: "upgradeSettlement", playerId, settlementId: settlement.id } });
  }
  if (!settlement && (controlled || warriorHere)) {
    const cost: Partial<Record<string, number>> = { ...calculateOutpostCost(dev) };
    const blocked = !controlled
      ? "Your warriors must hold this territory for a full turn first (control comes at the start of your next turn)"
      : !warriorHere
        ? "Needs one of your warriors here"
        : missingText(inv, cost);
    options.push({ label: "Build Outpost", cost, blocked, command: { type: "buildOutpost", playerId, territoryId } });
  }
  if (territory.portSite && !port && (controlled || warriorHere)) {
    const cost: Partial<Record<string, number>> = { ...getPortConstructionCost(state, playerId, territoryId) };
    const blocked = !controlled ? "You must control this territory first" : !warriorHere ? "Needs one of your warriors here" : missingText(inv, cost);
    options.push({ label: "Build port", cost, blocked, command: { type: "buildPort", playerId, territoryId } });
  }
  if (!options.length) return null;
  return (
    <div className="build-options">
      {options.map((o) => (
        <div key={o.label} className="build-option">
          <button disabled={Boolean(o.blocked)} onClick={() => send(o.command)}>
            {o.label} · {costText(o.cost)}
          </button>
          {o.blocked && <small>{o.blocked}.</small>}
        </div>
      ))}
      <small className="muted">Paid from your store ({costText(inv as Record<string, number>)}). Fish can pay for Provisions.</small>
    </div>
  );
}

const SIDE_LABEL = { crusader: "Crusader", opposer: "Opposes", neutral: "Neutral" } as const;

/** Crusade (D-062): declaring with a supporter, choosing sides, joining, withdrawing and the running score. */
function CrusadePanel({ state, playerId, send }: { state: GameState; playerId: string; send: (command: Command) => void }) {
  const [supporterId, setSupporterId] = useState("");
  const [asking, setAsking] = useState(false);
  const crusade = state.crusade;
  const nameOf = (id: string) => state.players.find((p) => p.id === id)?.name ?? id;
  const me = state.players.find((p) => p.id === playerId)!;

  if (!crusade) {
    const inFinalRound = state.christianisation && state.round === state.christianisation.finalRound;
    if (!inFinalRound || !me.religionChosen || me.religion !== "christian") return null;
    const blockers = crusadeBlockers(state, playerId);
    const others = state.players.filter((p) => p.id !== playerId && !p.eliminated);
    const chosen = others.find((p) => p.id === supporterId)?.id ?? others[0]?.id ?? "";
    return (
      <div className="crusade-panel">
        <h3>⚔ Crusade</h3>
        {blockers.length ? (
          <p className="muted small">You cannot declare a Crusade: {blockers.join("; ")}.</p>
        ) : asking ? (
          <>
            <p><b>{nameOf(chosen)}</b>, do you formally support {me.name}'s Crusade? Support does not oblige you to fight; you choose your side afterwards.</p>
            <div className="row">
              <button className="primary" onClick={() => { send({ type: "declareCrusade", playerId, supporterId: chosen }); setAsking(false); }}>Support</button>
              <button onClick={() => setAsking(false)}>Refuse</button>
            </div>
          </>
        ) : (
          <>
            <p className="muted small">An action. Two more rounds follow; captures from the other side score Crusade points. Ragnarök +7.</p>
            <label className="card-select">
              Ask for support from
              <select value={chosen} onChange={(e) => setSupporterId(e.target.value)}>
                {others.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
              </select>
            </label>
            <button className="primary" disabled={state.remainingActions < 1} onClick={() => setAsking(true)}>Declare a Crusade</button>
          </>
        )}
      </div>
    );
  }

  const pending = crusade.pendingSideChoices[0];
  const totals = crusadeTotals(state);
  const mySide = sideOf(state, playerId);
  const canJoin = mySide === "neutral" && !crusade.withdrawn.includes(playerId) && state.round === crusade.declaredRound + 1;
  return (
    <div className="crusade-panel">
      <h3>⚔ Crusade · until Round {crusade.endRound}</h3>
      {pending && (
        <div className="side-choice">
          <p><b>{nameOf(pending)}</b>: {nameOf(crusade.declaredBy)} has declared a Crusade. Choose your side.</p>
          <div className="row">
            <button onClick={() => send({ type: "crusadeSide", playerId: pending, side: "crusader" })}>Join</button>
            <button onClick={() => send({ type: "crusadeSide", playerId: pending, side: "opposer" })}>Oppose</button>
            <button onClick={() => send({ type: "crusadeSide", playerId: pending, side: "neutral" })}>Stay neutral</button>
          </div>
        </div>
      )}
      <table className="crusade-table">
        <tbody>
          {state.players.map((p) => (
            <tr key={p.id} className={p.eliminated ? "eliminated" : ""}>
              <td style={{ color: p.color }}>{p.name}</td>
              <td>{crusade.pendingSideChoices.includes(p.id) ? "choosing…" : `${SIDE_LABEL[sideOf(state, p.id)]}${crusade.withdrawn.includes(p.id) ? " (withdrew)" : ""}`}</td>
              <td>{crusade.points[p.id] ?? 0} pts</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="small">Crusaders <b>{totals.crusader}</b> – <b>{totals.opposer}</b> Opponents</p>
      {!pending && canJoin && (
        <div className="row">
          <button onClick={() => send({ type: "crusadeSide", playerId, side: "crusader" })}>Join the Crusade</button>
          <button onClick={() => send({ type: "crusadeSide", playerId, side: "opposer" })}>Oppose it</button>
        </div>
      )}
      {!pending && mySide !== "neutral" && (
        <button className="ghost small" onClick={() => send({ type: "crusadeSide", playerId, side: "neutral" })}>Withdraw (keep your points, lose the 3 VP reward)</button>
      )}
    </div>
  );
}

/** Christianisation final round: the permanent choice, made first (§10, D-060). */
function ReligionChoice({ state, playerId, send }: { state: GameState; playerId: string; send: (command: Command) => void }) {
  if (!mustChooseReligion(state, playerId)) return null;
  return (
    <div className="religion-choice">
      <h3>The final round: choose your faith</h3>
      <p>This choice is permanent. Christian and pagan clans may still fight, trade and ally freely.</p>
      <button onClick={() => send({ type: "chooseReligion", playerId, religion: "christian" })}>
        <b>✝ Convert to Christianity</b>
        <span>Trading Posts and Towns yield +1 Silver each round; may declare or join a Crusade.</span>
      </button>
      <button onClick={() => send({ type: "chooseReligion", playerId, religion: "pagan" })}>
        <b>ᛟ Remain true to the old gods</b>
        <span>Recruit warriors for 1 Provision each, no Silver.</span>
      </button>
    </div>
  );
}

/** The public Ragnarök track (D-059): 18 steps, stage marks at 6, 12 and 18. */
function RagnarokTrack({ state }: { state: GameState }) {
  const level = ragnarokLevel(state);
  const stage = ragnarokStage(state);
  const effects: Record<number, string> = {
    0: "Calm. Captures and eliminations push the track on; a round without captures eases it by 1.",
    1: "Omens: Gathering gives 1 less per region; each recruit costs 1 more Provision.",
    2: "Fimbulwinter: Gathering halved; expeditions cost 2 Provisions per warrior; no ocean crossings; ports produce no Fish.",
    3: "Ragnarök: the world has ended.",
  };
  const marks = new Set<number>([RAGNAROK_STAGE_THRESHOLDS.omens, RAGNAROK_STAGE_THRESHOLDS.fimbulwinter, RAGNAROK_STAGE_THRESHOLDS.ragnarok]);
  return (
    <div className={`ragnarok stage-${stage}`} title={effects[stage]}>
      <span className="ragnarok-label">Ragnarök <b>{level}</b>/{RAGNAROK_MAX} · {RAGNAROK_STAGE_NAMES[stage]}</span>
      <span className="ragnarok-steps">
        {Array.from({ length: RAGNAROK_MAX }, (_, i) => (
          <i key={i} className={`${i < level ? "on" : ""}${marks.has(i + 1) ? " mark" : ""}`} />
        ))}
      </span>
    </div>
  );
}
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
  /** First clan human, the rest computer by default (solo play); click to switch. */
  const [computer, setComputer] = useState([false, true, true, true, true]);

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
          <div key={i} className="name-row">
            <input
              className="name-input"
              value={name}
              onChange={(e) => setNames(names.map((n, j) => (j === i ? e.target.value : n)))}
            />
            <button className={`chip${computer[i] ? " active" : ""}`} onClick={() => setComputer(computer.map((c, j) => (j === i ? !c : c)))}>
              {computer[i] ? "Computer" : "Human"}
            </button>
          </div>
        ))}
        <label className="dev-toggle">
          <input type="checkbox" checked={devMode} onChange={(e) => setDevMode(e.target.checked)} />
          Developer test mode: 20 of every resource at start (for playtesting, not a rule)
        </label>
        <button
          className="primary"
          onClick={() => {
            const game = createNewGame(names.slice(0, count).map((n, i) => n.trim() || `Clan ${i + 1}`), Math.random, { developerTestMode: devMode });
            onStart({ ...game, players: game.players.map((p, i) => ({ ...p, isComputer: computer[i] })) });
          }}
        >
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
        <p className="note">Human clans share one screen (hot-seat); computer clans play themselves. Starting resources, warriors and costs are placeholders.</p>
      </section>
    </main>
  );
}

function EconomyPanel({ state, playerId, send, marketDay }: { state: GameState; playerId: string; send: (command: Command) => void; marketDay: boolean }) {
  const gatherPreview = previewGathering(state, playerId);
  const eligible = getEligibleGatheringRegions(state, playerId);
  const totals = new Map<string, number>();
  for (const r of gatherPreview) totals.set(r.resource, (totals.get(r.resource) ?? 0) + r.amount);
  // D-070: goods to sell at the market with this Gather (one entry per Silver).
  const [sales, setSales] = useState<(TradeGood | "")[]>([]);
  const terms = marketTerms(marketDay);
  const market = sales.slice(0, terms.cap).filter((g): g is TradeGood => Boolean(g));
  const canGather = gatherPreview.length > 0 && !state.gatheredThisTurn;
  const storeAfter = canGather ? getStore(gather(state, playerId).state, playerId) : getStore(state, playerId);
  const problem = market.length ? marketProblem(storeAfter, market, terms) : null;

  return (
    <>
      <h3>Economy</h3>
      <button
        className="econ-btn"
        disabled={!canGather || Boolean(problem)}
        title={problem ?? `Gathers 1 secondary resource from every territory you control (${[...eligible].map((id) => state.regions.find((r) => r.id === id)?.name).join(", ")})`}
        onClick={() => {
          send({ type: "gather", playerId, ...(market.length ? { market } : {}) });
          setSales([]);
        }}
      >
        Gather{state.gatheredThisTurn ? " (done this turn: one Gather per turn)" : gatherPreview.length ? `: +${[...totals].map(([res, n]) => `${n} ${LABEL[res]}`).join(", +")}${market.length ? `, +${market.length} Silver` : ""}` : ragnarokStage(state) > 0 ? ` (${RAGNAROK_STAGE_NAMES[ragnarokStage(state)]}: nothing to gather)` : " (you control no territory)"}
      </button>
      {canGather && (
        <div className="market">
          <span className="market-label" title="D-070: each Gather may also sell goods for Silver">
            Market{marketDay ? " (Market Day)" : ""}: {terms.rate} goods → 1 Silver, up to {terms.cap}
          </span>
          {Array.from({ length: terms.cap }, (_, i) => (
            <select
              key={i}
              value={sales[i] ?? ""}
              aria-label={`Silver ${i + 1}: goods to sell`}
              onChange={(e) => {
                const next = [...sales];
                next[i] = e.target.value as TradeGood | "";
                setSales(next);
              }}
            >
              <option value="">No sale</option>
              {TRADE_GOODS.map((g) => (
                <option key={g} value={g}>
                  {terms.rate} {LABEL[g]} → 1 Silver
                </option>
              ))}
            </select>
          ))}
          {problem && <p className="market-problem">{problem}</p>}
        </div>
      )}

      <EnvoysButton state={state} playerId={playerId} send={send} />
    </>
  );
}

function EnvoysButton({ state, playerId, send }: { state: GameState; playerId: string; send: (command: Command) => void }) {
  const contact = hasChristianContact(state, playerId);
  if (state.christianisation) return null;
  const why = !contact
    ? "Needs a settlement or port in Christian lands"
    : getStore(state, playerId).silver < ENVOYS_SILVER_COST
      ? `Needs ${ENVOYS_SILVER_COST} Silver`
      : "";
  return (
    <div className="envoys">
      <button
        className="econ-btn"
        disabled={Boolean(why)}
        title={why || "Diplomacy action: +1 Christian influence"}
        onClick={() => send({ type: "sendEnvoys", playerId })}
      >
        Send Envoys: {ENVOYS_SILVER_COST} Silver → +1 influence{why ? ` (${why.toLowerCase()})` : ""}
      </button>
    </div>
  );
}

function ScoreTable({ state }: { state: GameState }) {
  const { ranked } = rankScores(calculateScores(state));
  const nameOf = (id: string) => state.players.find((p) => p.id === id)?.name ?? id;
  const colorOf = (id: string) => state.players.find((p) => p.id === id)?.color;
  return (
    <table className="scores">
      <thead>
        <tr><th>Clan</th><th>Terr.</th><th>Settl.</th><th>Ports</th><th>Regions</th><th>Silver</th><th>Captures</th><th>Disc.</th><th>Endgame</th><th>Total</th></tr>
      </thead>
      <tbody>
        {ranked.map((s) => (
          <tr key={s.playerId} className={s.eliminated ? "eliminated" : ""}>
            <td><i style={{ background: colorOf(s.playerId) }} /> {nameOf(s.playerId)}{s.eliminated ? " (eliminated)" : ""}</td>
            <td>{s.territories}</td><td>{s.settlements}</td><td>{s.ports}</td><td>{s.regions}</td><td>{s.silver}</td><td>{s.military}</td><td>{s.discoveries}</td><td>{s.endgame}</td>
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
  const [attackCard, setAttackCard] = useState("");
  const handOf = (id: string) => state.players.find((p) => p.id === id)?.actionCardIds ?? [];
  const attackerCards = handOf(battle.attackerId).filter((id) => {
    const kind = cardType(id)?.kind;
    if (battle.stage === "settlement-event") return kind === "plunder" && !battle.plunder;
    if (kind === "siege-engineers") return Boolean(battle.settlementId) && !battle.siegeEngineers;
    if (kind === "plunder") return !battle.plunder;
    return kind === "battle-fury" || kind === "berserkers";
  });
  const defenderCards = handOf(battle.defenderId).filter((id) => {
    const kind = cardType(id)?.kind;
    if (kind === "shield-wall") return !battle.defenderShieldWall;
    if (kind === "ambush") return battle.rounds.length === 0 && !battle.ambush;
    return false;
  });
  const chosen = attackerCards.includes(attackCard) ? attackCard : "";
  // D-065: the attacker chooses which resource to take first if the settlement falls.
  const [spoilsFirst, setSpoilsFirst] = useState<ResourceType>("silver");
  const target = battle.settlementId ? state.settlements.find((x) => x.id === battle.settlementId) : undefined;
  const spoilsAmount = target && target.ownerId !== NEUTRAL_OWNER ? SPOILS_PER_LEVEL[target.level] : 0;
  const withCard = <T extends Command>(command: T): T => ({ ...command, ...(chosen ? { cardId: chosen } : {}), ...(spoilsAmount ? { spoilsFirst } : {}) });
  const effects = [
    battle.siegeEngineers && "Siege Engineers",
    battle.plunder && "Plunder",
    battle.ambush && battle.rounds.length === 0 && "Ambush (attacker −1 die)",
    battle.defenderShieldWall && "Shield Wall (+1 defence)",
  ].filter(Boolean);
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
      <p className="muted small">Highest dice are compared in pairs; defender wins ties. The settlement die (with its level bonus) is compared with the attacker's highest die. Card bonuses are included in the dice shown.</p>
      {effects.length > 0 && <p className="card-effects">In play: {effects.join(" · ")}</p>}

      {battle.stage === "fighting" && defenderCards.length > 0 && (
        <div className="defender-cards">
          <small>{state.players.find((p) => p.id === battle.defenderId)?.name}, defending: play a card before the roll?</small>
          {defenderCards.map((id) => (
            <button key={id} onClick={() => send({ type: "defend", playerId: battle.defenderId, cardId: id })}>
              {cardType(id)!.name}: {cardType(id)!.effect}
            </button>
          ))}
        </div>
      )}

      {spoilsAmount > 0 && (
        <label className="card-select">
          If you capture the settlement, take {spoilsAmount} resource{spoilsAmount > 1 ? "s" : ""} from {state.players.find((p) => p.id === target!.ownerId)?.name}'s store, starting with
          <select value={spoilsFirst} onChange={(e) => setSpoilsFirst(e.target.value as ResourceType)}>
            {RESOURCES.map((res) => <option key={res} value={res}>{LABEL[res]}</option>)}
          </select>
        </label>
      )}

      {attackerCards.length > 0 && (
        <label className="card-select">
          Attacker's card
          <select value={chosen} onChange={(e) => setAttackCard(e.target.value)}>
            <option value="">No card</option>
            {attackerCards.map((id) => <option key={id} value={id}>{cardType(id)!.name}: {cardType(id)!.effect}</option>)}
          </select>
        </label>
      )}

      {battle.stage === "fighting" && (
        <div className="actions">
          <button className="attack-btn" onClick={() => { send(withCard({ type: "battleRound", playerId: battle.attackerId })); setAttackCard(""); }}>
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
          <button className="primary" onClick={() => { send(withCard({ type: "resolveSettlementEvent", playerId: battle.attackerId })); setAttackCard(""); }}>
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
  /** A Bonus Card the active clan has readied for its next matching action. */
  const [armedCard, setArmedCard] = useState<string | null>(null);
  /** Cards picked for a hand-limit discard (hand limit 7, §9). */
  const [discardPick, setDiscardPick] = useState<string[]>([]);
  /** Sea mode: which boat, whether an army boards first, and whether to land on arrival. */
  const [sail, setSail] = useState<{ boatId: string; embarkArmyId?: string; embarkWarriors?: number; land: boolean } | null>(null);
  /** How many warriors of the selected army to send (the rest stay behind). */
  const [marchCount, setMarchCount] = useState<number | undefined>(undefined);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);

  const me = state.players[state.activePlayerIndex];
  const colorOf = new Map(state.players.map((p) => [p.id, p.color]));
  const nameOf = new Map<string, string>([...state.players.map((p) => [p.id, p.name] as [string, string]), [NEUTRAL_OWNER, "Neutral"]]);

  const armedKind = armedCard ? cardType(armedCard)?.kind : undefined;
  const marchRoutes = useMemo(
    () => (marchArmyId ? getMarchDestinations(state, marchArmyId, armedKind === "forced-march" ? 4 : 3) : new Map<TerritoryId, TerritoryId[]>()),
    [state, marchArmyId, armedKind],
  );

  const isComputer = (id: string) => Boolean(state.players.find((p) => p.id === id)?.isComputer);
  const botCommand = useMemo(() => nextComputerCommand(state, isComputer), [state]); // eslint-disable-line react-hooks/exhaustive-deps
  // A human defender facing a computer attacker gets the chance to play Shield Wall or Ambush first.
  const [defenderPassed, setDefenderPassed] = useState("");
  const battleKey = state.pendingBattle ? `${state.pendingBattle.territoryId}-${state.pendingBattle.rounds.length}` : "";
  const humanDefenderMayPlay = Boolean(
    state.pendingBattle &&
      state.pendingBattle.stage === "fighting" &&
      !isComputer(state.pendingBattle.defenderId) &&
      defenderPassed !== battleKey &&
      (state.players.find((p) => p.id === state.pendingBattle!.defenderId)?.actionCardIds ?? []).some((id) => {
        const kind = cardType(id)?.kind;
        return (kind === "shield-wall" && !state.pendingBattle!.defenderShieldWall) || (kind === "ambush" && state.pendingBattle!.rounds.length === 0 && !state.pendingBattle!.ambush);
      }),
  );
  const botWaiting = Boolean(botCommand && botCommand.type === "battleRound" && humanDefenderMayPlay);

  // Computer clans act on their own, one command at a time, so the human can follow.
  useEffect(() => {
    if (!botCommand || botWaiting || state.gameOver) return;
    const timer = setTimeout(() => {
      const actor = state.players.find((p) => p.id === botCommand.playerId)?.name ?? "";
      let result = applyCommand(state, botCommand);
      if (!result.ok) {
        // A rejected choice must never stall the game: the computer ends its turn instead.
        const active = state.players[state.activePlayerIndex];
        result = applyCommand(state, active.isComputer && !state.pendingBattle ? { type: "endTurn", playerId: active.id } : { type: "withdraw", playerId: active.id });
        if (!result.ok) return;
      }
      setState(result.state);
      setMessage({ ok: true, text: `${actor} (computer): ${result.summary}` });
    }, botCommand.type === "endTurn" ? 700 : 450);
    return () => clearTimeout(timer);
  }, [botCommand, botWaiting, state]);

  function send(command: Command) {
    // While a computer clan is acting, the human's controls are paused (except defence cards and side choices).
    if (botCommand && !botWaiting && command.type !== "defend" && command.type !== "crusadeSide") return;
    // A readied card is played with the next action it fits (§9); battle and defence cards are chosen in the battle panel.
    const fits = armedCard && !("cardId" in command && command.cardId) && cardType(armedCard)?.contexts.includes(command.type as CardContext);
    const toSend = fits ? ({ ...command, cardId: armedCard } as Command) : command;
    const result = applyCommand(state, toSend);
    setMessage({ ok: result.ok, text: result.ok ? result.summary : result.reason });
    if (result.ok) {
      setState(result.state);
      if (fits || command.type === "endTurn") setArmedCard(null);
    }
    setMarchArmyId(null);
    setSail(null);
  }

  const sea = useMemo(
    () => (sail ? getSailDestinations(state, sail.boatId, armedKind === "fair-winds" ? 7 : 5) : { coastal: new Map<TerritoryId, number>(), ocean: new Set<TerritoryId>() }),
    [state, sail, armedKind],
  );

  function select(id: TerritoryId) {
    if (sail && (sea.coastal.has(id) || sea.ocean.has(id))) {
      const base = { playerId: me.id, longboatId: sail.boatId, destinationId: id, embarkArmyId: sail.embarkArmyId, embarkWarriors: sail.embarkWarriors, land: sail.land };
      send(sea.ocean.has(id) && !sea.coastal.has(id) ? { type: "oceanVoyage", ...base } : { type: "sail", ...base });
      setSelectedId(id);
      return;
    }
    if (marchArmyId && marchRoutes.has(id)) {
      send({ type: "march", playerId: me.id, armyId: marchArmyId, route: marchRoutes.get(id)!, warriors: marchCount });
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
  const myArmies = armiesHere.filter((a) => a.ownerId === me.id);
  const myArmy = myArmies.slice().sort((a, b) => b.warriorCount - a.warriorCount)[0];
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

  const myStore = getStore(state, me.id);

  return (
    <div className="game">
      <header className="topbar">
        <div className="brand">NORTHMEN</div>
        <div className="turn">
          <span className="round">Round {state.round} / {lastRound(state, FINAL_ROUND)}</span>
          <span className="clan" style={{ borderColor: me.color }}>
            <i style={{ background: me.color }} /> {me.name}
          </span>
          {me.isComputer && !state.gameOver && <span className="computer-turn">computer playing…</span>}
          <span>Actions <b>{state.remainingActions}</b> / {state.turnActionAllowance ?? 2}</span>
          <span>Bonus Cards <b>{me.actionCardIds.length}</b></span>
          <InfluenceTrack state={state} playerId={me.id} />
          <RagnarokTrack state={state} />
        </div>
        <div className="top-actions">
          <button className="primary" disabled={Boolean(battle) || Boolean(state.gameOver) || Boolean(me.isComputer)} onClick={() => { send({ type: "endTurn", playerId: me.id }); setSelectedId(null); }}>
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
              <span className="clan-name">
                {p.name}
                {p.isComputer && <span className="muted small"> (AI)</span>}
                {p.religionChosen && <span className="faith" title={p.religion === "christian" ? "Christian" : "Pagan"}>{p.religion === "christian" ? " ✝" : " ᛟ"}</span>}
              </span>
              <span className="stats">{p.eliminated ? "Eliminated" : `${owned} terr · ${settlements} sett · ${warriors} warr${p.fourActionsUnlocked ? " · 4 act" : ""}`}</span>
              <span className="vp" title="Victory points if the game ended now">{liveScores.get(p.id) ?? 0} VP</span>
            </div>
          );
        })}

        <ReligionChoice state={state} playerId={me.id} send={send} />
        <CrusadePanel state={state} playerId={me.id} send={send} />

        <h3>{me.name}'s store</h3>
        <div className="store">
          <div className="store-res">
            {RESOURCES.map((res) => (
              <span key={res} className={myStore[res] ? "" : "zero"}>{LABEL[res].slice(0, 4)} {myStore[res]}</span>
            ))}
          </div>
          <small className="muted">One store for your whole clan, usable anywhere. Fish can pay for Provisions.</small>
        </div>

        <EconomyPanel key={me.id} state={state} playerId={me.id} send={send} marketDay={armedKind === "market-day"} />

        <h3>{me.name}'s Bonus Cards</h3>
        {state.pendingActionCardSelection?.playerId === me.id && (
          <div className="discard-box">
            <p>Hand limit is 7. Choose {state.pendingActionCardSelection.discardCount} card(s) to discard ({discardPick.length} chosen).</p>
            <button
              className="primary"
              disabled={discardPick.length !== state.pendingActionCardSelection.discardCount}
              onClick={() => {
                const discarded = applyCommand(state, { type: "discardCards", playerId: me.id, cardIds: discardPick });
                if (!discarded.ok) { setMessage({ ok: false, text: discarded.reason }); return; }
                const ended = applyCommand(discarded.state, { type: "endTurn", playerId: me.id });
                setState(ended.ok ? ended.state : discarded.state);
                setMessage({ ok: ended.ok, text: ended.ok ? `${discarded.summary} ${ended.summary}` : ended.reason });
                setDiscardPick([]);
                setArmedCard(null);
              }}
            >
              Discard and end turn
            </button>
          </div>
        )}
        {me.actionCardIds.length === 0 && <p className="muted">No cards yet. You draw 1 at the end of each turn.</p>}
        <div className="hand">
          {me.actionCardIds.map((id) => {
            const type = cardType(id);
            if (!type) return null;
            const defensive = type.contexts.includes("defend");
            const discarding = state.pendingActionCardSelection?.playerId === me.id;
            const battleOnly = type.contexts.every((c) => c === "battleRound" || c === "resolveSettlementEvent");
            return (
              <button
                key={id}
                className={`bonus-card${armedCard === id ? " armed" : ""}${discardPick.includes(id) ? " to-discard" : ""}`}
                disabled={!discarding && (defensive || battleOnly)}
                title={defensive ? "Played when another clan attacks you (in the battle panel)" : battleOnly ? "Chosen in the battle panel" : "Ready this card for your next matching action"}
                onClick={() =>
                  discarding
                    ? setDiscardPick(discardPick.includes(id) ? discardPick.filter((c) => c !== id) : [...discardPick, id])
                    : setArmedCard(armedCard === id ? null : id)
                }
              >
                <b>{type.name}</b>
                <small>{type.playedWith}</small>
                <span>{type.effect}</span>
              </button>
            );
          })}
        </div>
        {armedCard && <p className="armed-note">Ready: {cardType(armedCard)?.name} will be played with your next {cardType(armedCard)?.playedWith} action.</p>}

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
            <p>
              {state.gameOver.reason === "last-clan-standing"
                ? "The last clan standing. Every rival has been eliminated."
                : state.gameOver.reason === "ragnarok"
                  ? "Ragnarök has come and the world ends. Final scoring as it stands."
                  : state.gameOver.reason === "christianisation"
                    ? "The faith has come to the north. Final scoring after the last round."
                    : state.gameOver.reason === "crusade"
                      ? "The Crusade is over. Crusade rewards are in the Endgame column."
                  : `Final scoring after Round ${FINAL_ROUND}.`}
            </p>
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
          <span><i className="lg christian" /> Christian land</span>
          <span><i className="lg discovery">?</i> Discovery</span>
          {sail && <span className="hint">Choose a coast (up to 5 links; dashed = ocean crossing; red = landing attack) · <label><input type="checkbox" checked={sail.land} onChange={(e) => setSail({ ...sail, land: e.target.checked })} /> land on arrival</label> · <a onClick={() => setSail(null)}>cancel</a></span>}
          {marchArmyId && <span className="hint">Choose a highlighted territory (up to 3 away; red = attack) · <a onClick={() => setMarchArmyId(null)}>cancel</a></span>}
        </div>
        {message && <div className={`toast ${message.ok ? "ok" : "err"}`}>{message.text}</div>}
      </main>

      <aside className="right">
        {battle && <BattlePanel state={state} send={send} />}
        {botWaiting && (
          <div className="bot-wait">
            <p>{state.players.find((p) => p.id === state.pendingBattle!.defenderId)?.name}, you are being attacked. Play a defence card above, or let the attack proceed.</p>
            <button className="primary" onClick={() => setDefenderPassed(battleKey)}>Let the attack proceed</button>
          </div>
        )}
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
              {(state.discoveries?.[territory.id] || state.discoveriesClaimed?.some((d) => d.territoryId === territory.id)) && (
                <>
                  <dt>Discovery</dt>
                  <dd>
                    {state.discoveries?.[territory.id]
                      ? "Undiscovered: the first clan to control this territory finds it"
                      : (() => {
                          const d = state.discoveriesClaimed!.find((x) => x.territoryId === territory.id)!;
                          return `${discoveryType(d.tokenId)?.name} · found by ${nameOf.get(d.playerId)} in Round ${d.round}`;
                        })()}
                  </dd>
                </>
              )}
              <dt>Port</dt><dd>{port ? `Built · ${nameOf.get(port.ownerId)}` : territory.portSite ? "Port site" : "—"}</dd>
              <dt>Warriors</dt><dd>{armiesHere.length ? armiesHere.map((a) => `${a.warriorCount} (${nameOf.get(a.ownerId)})`).join(", ") : "None"}</dd>
              <dt>Longboats</dt><dd>{boatsHere.length ? boatsHere.map((b) => {
                const aboard = state.armies.find((a) => a.longboatId === b.id);
                return `${b.ownerId ? nameOf.get(b.ownerId) : "Neutral"}${aboard ? ` (${aboard.warriorCount} aboard)` : " (empty)"}`;
              }).join(", ") : "None"}</dd>
              <dt>Links</dt><dd className="links">{territory.connections.map((c) => `${state.territories.find((t) => t.id === c.territoryId)?.name} (${c.type})`).join(", ")}</dd>
            </dl>

            <div className="actions">
              {myArmies.map((army) => (
                <div key={army.id} className="march-row">
                  {marchArmyId === army.id ? (
                    <button onClick={() => setMarchArmyId(null)}>Cancel march</button>
                  ) : (
                    <>
                      {army.warriorCount > 1 && (
                        <select
                          title="How many warriors to send; the rest stay here"
                          defaultValue={army.warriorCount}
                          onChange={(e) => setMarchCount(Number(e.target.value))}
                          id={`send-${army.id}`}
                        >
                          {Array.from({ length: army.warriorCount }, (_, i) => i + 1).map((n) => (
                            <option key={n} value={n}>{n === army.warriorCount ? `all ${n}` : `${n} of ${army.warriorCount}`}</option>
                          ))}
                        </select>
                      )}
                      <button
                        onClick={() => {
                          const chosen = Number((document.getElementById(`send-${army.id}`) as HTMLSelectElement | null)?.value ?? army.warriorCount);
                          setMarchCount(chosen);
                          setMarchArmyId(army.id);
                        }}
                      >
                        March ({provisionLabel(expeditionCost(state, army.warriorCount))})
                      </button>
                    </>
                  )}
                </div>
              ))}
              {myArmies.length > 0 && !marchArmyId && <p className="muted small">Send part of an army to claim land and keep the rest behind to guard or build.</p>}
              {settlement?.ownerId === me.id && capacity > 0 && (
                <button onClick={() => send({ type: "recruit", playerId: me.id, settlementId: settlement.id, count: 1 })}>
                  Recruit 1 warrior ({capacity} left)
                </button>
              )}
              <BuildOptions state={state} playerId={me.id} territoryId={territory.id} send={send} />
              {port?.ownerId === me.id && !state.longboats.some((b) => b.homePortId === port.id || b.portId === port.id) && (
                <button onClick={() => send({ type: "buildLongboat", playerId: me.id, portId: port.id })}>
                  Build longboat (3 Timber, 1 Iron, 2 Prov, 2 Silver)
                </button>
              )}
              {myBoat && !crew && myArmy && (
                <button
                  onClick={() =>
                    setSail({ boatId: myBoat.id, embarkArmyId: myArmy.id, embarkWarriors: Math.min(myArmy.warriorCount, LONGBOAT_WARRIOR_CAPACITY), land: true })
                  }
                >
                  Sail with {Math.min(myArmy.warriorCount, LONGBOAT_WARRIOR_CAPACITY)}
                  {myArmy.warriorCount > LONGBOAT_WARRIOR_CAPACITY ? ` of ${myArmy.warriorCount}` : ""} warriors ({provisionLabel(expeditionCost(state, myArmy.warriorCount))})
                </button>
              )}
              {myBoat && crew && (
                <button onClick={() => setSail({ boatId: myBoat.id, land: true })}>
                  Sail with the {crew.warriorCount} aboard ({provisionLabel(expeditionCost(state, crew.warriorCount))})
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

            </div>
          </>
        )}
      </aside>
    </div>
  );
}
