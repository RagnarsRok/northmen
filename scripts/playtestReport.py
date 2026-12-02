# Aggregates several simulate.ts runs (one JSON file per clan count) into playtest tables.
import json,sys,statistics as st,collections
def avg(x): return round(sum(x)/len(x),1) if x else 0
for path in sys.argv[1:]:
    d=json.load(open(path)); n=len(d); clans=len(d[0]['scores'])
    print(f"\n### {clans} clans, {n} games")
    print("end:",dict(collections.Counter(g['reason'] for g in d)))
    ur=[r for g in d for r in g['unlockRounds']]
    print("4 actions: %d%% of clans, median round %s" % (round(len(ur)/(n*clans)*100), st.median(ur) if ur else "-"))
    for r in (5,10,15):
        rows=[g['timeline'].get(str(r)) for g in d if str(r) in g['timeline']]
        if not rows: continue
        print(f"R{r}: VP lead {avg([max(x['vp']) for x in rows])}, VP last {avg([min(x['vp']) for x in rows])}, terr/clan {avg([t for x in rows for t in x['territories']])}, warriors/clan {avg([w for x in rows for w in x['warriors']])}, ragnarok {avg([x['ragnarok'] for x in rows])}, influence {avg([x['influence'] for x in rows])}")
    print("final: winner",avg([g['scores'][0] for g in d]),"2nd",avg([g['scores'][1] for g in d]),"last",avg([g['scores'][-1] for g in d]),"| margin 1st-2nd",avg([g['scores'][0]-g['scores'][1] for g in d]))
    print("battles/game",avg([g['counts'].get('battleRound',0) for g in d]),"captures/game",avg([g['captures'] for g in d]),"eliminations/game",avg([g['eliminated'] for g in d]))
    print("cards played/game",avg([g['cardsPlayed'] for g in d]),"discards/game",avg([g['counts'].get('discardCards',0) for g in d]),"envoys/game",avg([g['envoys'] for g in d]))
    print("christianised",sum(1 for g in d if g['christianisedRound']),"crusades",sum(1 for g in d if g['crusade']),"ragnarok max",max(g['ragnarok'] for g in d),"influence final avg",avg([g['influence'] for g in d]))
    seats=collections.Counter(s for g in d for s in g['winnerSeat']); print("wins by seat",dict(sorted(seats.items())))
    acts=collections.Counter()
    for g in d: acts.update({k:v for k,v in g['counts'].items() if k in ('gather','march','recruit','buildOutpost','upgradeSettlement','buildPort','buildLongboat','sail','oceanVoyage','sendEnvoys','declareCrusade')})
    tot=sum(acts.values()); print("actions:",", ".join(f"{k} {round(v/tot*100)}%" for k,v in acts.most_common()))
    cov=collections.defaultdict(list)
    for g in d:
        for r,v in g.get('regionCoverage',{}).items(): cov[r].append(v)
    if cov: print("region coverage:",", ".join(f"{r} {round(sum(v)/len(v)*100)}%" for r,v in sorted(cov.items(), key=lambda x: sum(x[1]))))
    sea=sum(g['counts'].get(k,0) for g in d for k in ('sail','oceanVoyage','buildLongboat','land'))
    print("sea actions/game", round(sea/n,1))
    if 'discoveriesFound' in d[0]: print("discoveries found/game (of 9)", avg([g['discoveriesFound'] for g in d]))
