import { useState, useEffect, useCallback, useRef } from "react";
import Head from "next/head";

// ─── Helpers ──────────────────────────────────────────────────────────────────
function fmtOdds(o) {
  if (o == null) return "";
  return o > 0 ? `+${o}` : `${o}`;
}
function fmtSpread(line) {
  if (line == null) return "";
  return line > 0 ? `+${line}` : `${line}`;
}
function dogName(game) {
  if (!game.spread) return game.away?.name;
  return game.spread.fav === game.home?.name ? game.away?.name : game.home?.name;
}
function gameSortKey(g) {
  if (!g.espn) return 2;
  if (g.espn.status === "live")  return 1;
  if (g.espn.status === "pre")   return 2;
  return 3;
}
function timeRemainingVal(g) {
  if (!g.espn || g.espn.status !== "live") return 9999;
  return (10 - (g.espn.period || 1)) * 10000 + (g.espn.secsRemaining || 999);
}
function sortGames(games) {
  return [...games].sort((a, b) => {
    const pd = gameSortKey(a) - gameSortKey(b);
    if (pd !== 0) return pd;
    if (a.espn?.status === "live") return timeRemainingVal(a) - timeRemainingVal(b);
    return new Date(a.commenceTime) - new Date(b.commenceTime);
  });
}
function formatClock(espn) {
  if (!espn) return "";
  if (espn.status === "final") return "FINAL";
  if (espn.status === "pre")   return espn.startTime || "";
  const p = espn.period;
  const label = p <= 2 ? `${p}H` : p === 3 ? "OT" : `${p - 2}OT`;
  return espn.clock ? `${espn.clock} · ${label}` : label;
}
function uid() { return Math.random().toString(36).slice(2) + Date.now().toString(36); }

// Merge ESPN scores into games by fuzzy team name match
function mergeScores(games, scores) {
  return games.map(g => {
    const homeKey = g.home?.name?.split(" ").slice(-1)[0].toLowerCase() || "";
    const awayKey = g.away?.name?.split(" ").slice(-1)[0].toLowerCase() || "";
    let matched = null;
    for (const s of scores) {
      const sh = s.homeTeam.toLowerCase();
      const sa = s.awayTeam.toLowerCase();
      const homeMatch = sh.includes(homeKey) || homeKey.includes(sh.split(" ").slice(-1)[0]);
      const awayMatch = sa.includes(awayKey) || awayKey.includes(sa.split(" ").slice(-1)[0]);
      if (homeMatch && awayMatch) { matched = s; break; }
    }
    return { ...g, espn: matched };
  });
}

// ─── Pick Button ──────────────────────────────────────────────────────────────
function PickBtn({ pick, rgb, selected, onToggle }) {
  const sel = selected;
  return (
    <button onClick={() => onToggle(pick)} style={{
      background: sel ? `rgba(${rgb},0.18)` : "rgba(255,255,255,0.03)",
      border: sel ? `2px solid rgba(${rgb},0.9)` : "1px solid rgba(255,255,255,0.09)",
      borderRadius: 5, padding: "10px 8px", cursor: "pointer", textAlign: "left",
      width: "100%", transition: "all 0.1s",
    }}>
      <div style={{ fontFamily: "'Oswald',sans-serif", fontSize: 14, color: "#f5e6c8", fontWeight: 500, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
        {pick.label}
      </div>
      <div style={{ fontFamily: "'IBM Plex Mono',monospace", fontSize: 11, color: sel ? `rgba(${rgb},1)` : (pick.odds > 0 ? "#6aff8a" : "#7a6540"), marginTop: 3 }}>
        {fmtOdds(pick.odds)}
      </div>
    </button>
  );
}

// ─── Game Card (entry) ────────────────────────────────────────────────────────
function GameCard({ game, selections, onToggle, myBets }) {
  const { away, home, spread, total, ml, espn } = game;
  const clock = formatClock(espn);
  const dog = dogName(game);
  const favLine = spread?.line ?? 0;
  const gameLabel = `${away?.name} @ ${home?.name}`;
  const isLive = espn?.status === "live";
  const isFinal = espn?.status === "final";

  const spreadPicks = spread ? [
    { id: "spr_fav", type: "spread", label: `${spread.fav} ${fmtSpread(favLine)}`, odds: spread.favOdds },
    { id: "spr_dog", type: "spread", label: `${dog} ${fmtSpread(-favLine)}`,       odds: spread.dogOdds },
  ] : [];
  const totalPicks = total ? [
    { id: "tot_ov", type: "total", label: `Over ${total.line}`,  odds: total.overOdds  },
    { id: "tot_un", type: "total", label: `Under ${total.line}`, odds: total.underOdds },
  ] : [];
  const mlPicks = ml ? [
    { id: "ml_fav", type: "ml", label: `${ml.fav} ML`,  odds: ml.favOdds },
    { id: "ml_dog", type: "ml", label: `${dog} ML`,     odds: ml.dogOdds },
  ] : [];

  const myBetsHere = myBets.filter(b => b.gameId === game.id);

  return (
    <div style={{ background: "rgba(255,255,255,0.025)", border: `1px solid ${isLive ? "rgba(224,64,64,0.3)" : "rgba(200,146,42,0.12)"}`, borderRadius: 8, overflow: "hidden", marginBottom: 12 }}>
      {/* Header */}
      <div style={{ background: isLive ? "rgba(224,64,64,0.08)" : "rgba(200,146,42,0.06)", borderBottom: "1px solid rgba(200,146,42,0.12)", padding: "10px 14px" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
          <div style={{ flex: 1 }}>
            <div style={{ fontFamily: "'Oswald',sans-serif", fontSize: 14, fontWeight: 600, lineHeight: 1.3 }}>
              <span style={{ color: "#8a7040" }}>({away?.seed}) </span>{away?.name}
            </div>
            <div style={{ fontFamily: "'Oswald',sans-serif", fontSize: 14, fontWeight: 600, lineHeight: 1.3 }}>
              <span style={{ color: "#8a7040" }}>({home?.seed}) </span>{home?.name}
            </div>
          </div>
          <div style={{ textAlign: "right", marginLeft: 12, flexShrink: 0 }}>
            {isLive  && <div style={{ fontFamily: "'IBM Plex Mono',monospace", fontSize: 9, color: "#e04040", letterSpacing: 2, fontWeight: 700 }}>● LIVE</div>}
            {isFinal && <div style={{ fontFamily: "'IBM Plex Mono',monospace", fontSize: 9, color: "#5a4020", letterSpacing: 2 }}>FINAL</div>}
            {(isLive || isFinal) && espn?.homeScore != null && (
              <div style={{ fontFamily: "'Bebas Neue',sans-serif", fontSize: 22, color: isFinal ? "#7a6540" : "#f5e6c8", lineHeight: 1.1 }}>
                {espn.awayScore}–{espn.homeScore}
              </div>
            )}
            <div style={{ fontFamily: "'IBM Plex Mono',monospace", fontSize: 9, color: "#5a4020", marginTop: 1 }}>{clock}</div>
          </div>
        </div>
        {myBetsHere.length > 0 && (
          <div style={{ marginTop: 6, display: "flex", flexWrap: "wrap", gap: 4 }}>
            {myBetsHere.map(b => (
              <div key={b.id} style={{ fontFamily: "'IBM Plex Mono',monospace", fontSize: 9, color: "#c8922a", background: "rgba(200,146,42,0.1)", border: "1px solid rgba(200,146,42,0.25)", borderRadius: 10, padding: "1px 8px", letterSpacing: 1 }}>
                ✓ {b.label}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Picks */}
      <div style={{ padding: "10px 12px", display: "flex", flexDirection: "column", gap: 8 }}>
        {spreadPicks.length > 0 && (
          <div>
            <div style={{ fontFamily: "'IBM Plex Mono',monospace", fontSize: 8, color: "#5a4020", letterSpacing: 2, marginBottom: 5 }}>SPREAD</div>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 5 }}>
              {spreadPicks.map(p => (
                <PickBtn key={p.id} pick={{ ...p, gameId: game.id, gameLabel }} rgb="106,176,255"
                  selected={!!selections[`${game.id}|${p.id}`]} onToggle={onToggle} />
              ))}
            </div>
          </div>
        )}
        {totalPicks.length > 0 && (
          <div>
            <div style={{ fontFamily: "'IBM Plex Mono',monospace", fontSize: 8, color: "#5a4020", letterSpacing: 2, marginBottom: 5 }}>TOTAL · {total?.line}</div>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 5 }}>
              {totalPicks.map(p => (
                <PickBtn key={p.id} pick={{ ...p, gameId: game.id, gameLabel }} rgb="106,255,138"
                  selected={!!selections[`${game.id}|${p.id}`]} onToggle={onToggle} />
              ))}
            </div>
          </div>
        )}
        {mlPicks.length > 0 && (
          <div>
            <div style={{ fontFamily: "'IBM Plex Mono',monospace", fontSize: 8, color: "#5a4020", letterSpacing: 2, marginBottom: 5 }}>MONEYLINE</div>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 5 }}>
              {mlPicks.map(p => (
                <PickBtn key={p.id} pick={{ ...p, gameId: game.id, gameLabel }} rgb="255,154,106"
                  selected={!!selections[`${game.id}|${p.id}`]} onToggle={onToggle} />
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

// ─── Board View ───────────────────────────────────────────────────────────────
function BoardView({ games, bets, myName, onDelete, onAddBets }) {
  const TYPE_C = { spread: { bg:"#0e2a4a", text:"#6ab0ff" }, total: { bg:"#0e3a1a", text:"#6aff8a" }, ml: { bg:"#2a1010", text:"#ff9a6a" } };

  // Group bets by game+pickId
  const grouped = {};
  for (const b of bets) {
    const key = `${b.gameId}|${b.pickId}`;
    if (!grouped[key]) grouped[key] = { ...b, bettors: [], ids: [] };
    grouped[key].bettors.push(b.bettor);
    grouped[key].ids.push({ id: b.id, bettor: b.bettor });
  }

  const byGame = {};
  for (const g of Object.values(grouped)) {
    if (!byGame[g.gameId]) byGame[g.gameId] = { game: games.find(x => x.id === g.gameId), picks: [] };
    byGame[g.gameId].picks.push(g);
  }

  const gameIds = Object.keys(byGame).sort((a, b) => {
    const ga = byGame[a].game, gb = byGame[b].game;
    if (!ga || !gb) return 0;
    const pd = gameSortKey(ga) - gameSortKey(gb);
    if (pd !== 0) return pd;
    if (ga.espn?.status === "live") return timeRemainingVal(ga) - timeRemainingVal(gb);
    return new Date(ga.commenceTime) - new Date(gb.commenceTime);
  });

  const bettorMap = {};
  for (const b of bets) bettorMap[b.bettor] = (bettorMap[b.bettor] || 0) + 1;
  const topBettors = Object.entries(bettorMap).sort((a,b)=>b[1]-a[1]).slice(0, 8);

  if (bets.length === 0) return (
    <div style={{ textAlign: "center", padding: "60px 20px", opacity: 0.4 }}>
      <div style={{ fontFamily: "'Bebas Neue',sans-serif", fontSize: 36, letterSpacing: 3 }}>NO BETS YET</div>
      <div style={{ fontFamily: "'IBM Plex Mono',monospace", fontSize: 11, marginTop: 6 }}>be the first to lock one in</div>
      <button onClick={onAddBets} style={{ marginTop: 20, background: "linear-gradient(135deg,#8B0000,#c8922a)", border: "none", borderRadius: 4, color: "#fff", padding: "12px 28px", fontFamily: "'Bebas Neue',sans-serif", fontSize: 18, letterSpacing: 3, cursor: "pointer" }}>ADD YOUR BETS →</button>
    </div>
  );

  return (
    <div>
      {/* Bettor pills */}
      {topBettors.length > 0 && (
        <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginBottom: 16 }}>
          {topBettors.map(([name, count]) => (
            <div key={name} style={{ fontFamily: "'IBM Plex Mono',monospace", fontSize: 10, color: name === myName ? "#f0d060" : "#c8922a", background: name === myName ? "rgba(240,208,96,0.12)" : "rgba(200,146,42,0.08)", border: `1px solid ${name === myName ? "rgba(240,208,96,0.4)" : "rgba(200,146,42,0.2)"}`, borderRadius: 20, padding: "3px 10px" }}>
              {name} · {count}
            </div>
          ))}
        </div>
      )}

      {gameIds.map(gameId => {
        const { game, picks } = byGame[gameId];
        if (!game) return null;
        const isLive = game.espn?.status === "live";
        const isFinal = game.espn?.status === "final";
        const clock = formatClock(game.espn);

        return (
          <div key={gameId} style={{ marginBottom: 24 }}>
            <div style={{ display: "flex", alignItems: "flex-start", gap: 8, marginBottom: 8, paddingBottom: 8, borderBottom: `1px solid ${isLive ? "rgba(224,64,64,0.3)" : "rgba(200,146,42,0.2)"}` }}>
              <div style={{ flex: 1 }}>
                <div style={{ fontFamily: "'Bebas Neue',sans-serif", fontSize: 16, letterSpacing: 1, color: "#c8922a", lineHeight: 1.2 }}>
                  ({game.away?.seed}) {game.away?.name?.toUpperCase()} @ ({game.home?.seed}) {game.home?.name?.toUpperCase()}
                </div>
              </div>
              <div style={{ textAlign: "right", flexShrink: 0 }}>
                {isLive  && <div style={{ fontFamily: "'IBM Plex Mono',monospace", fontSize: 9, color: "#e04040", fontWeight: 700, letterSpacing: 2 }}>● LIVE</div>}
                {isFinal && <div style={{ fontFamily: "'IBM Plex Mono',monospace", fontSize: 9, color: "#5a4020", letterSpacing: 2 }}>FINAL</div>}
                {(isLive || isFinal) && game.espn?.homeScore != null && (
                  <div style={{ fontFamily: "'Bebas Neue',sans-serif", fontSize: 18, color: isFinal ? "#7a6540" : "#f5e6c8", lineHeight: 1 }}>
                    {game.espn.awayScore}–{game.espn.homeScore}
                  </div>
                )}
                <div style={{ fontFamily: "'IBM Plex Mono',monospace", fontSize: 9, color: "#5a4020", marginTop: 1 }}>{clock}</div>
              </div>
            </div>

            <div style={{ display: "flex", flexDirection: "column", gap: 5 }}>
              {picks.sort((a,b) => b.bettors.length - a.bettors.length).map((pick, i) => {
                const hot = pick.bettors.length >= 3;
                const warm = pick.bettors.length === 2;
                const tc = TYPE_C[pick.type] || TYPE_C.ml;
                const typeLabel = pick.type === "total" ? (pick.label.includes("Over") ? "OVER" : "UNDR") : pick.type === "spread" ? "SPR" : "ML";
                const myId = pick.ids.find(x => x.bettor === myName)?.id;

                return (
                  <div key={i} style={{ display: "flex", alignItems: "center", background: hot ? "rgba(180,120,20,0.13)" : warm ? "rgba(200,146,42,0.05)" : "rgba(255,255,255,0.02)", border: hot ? "1px solid rgba(200,146,42,0.38)" : "1px solid rgba(255,255,255,0.05)", borderLeft: hot ? "4px solid #c8922a" : warm ? "4px solid #4a3818" : "4px solid rgba(255,255,255,0.04)", borderRadius: 4, padding: "8px 10px", position: "relative", overflow: "hidden" }}>
                    {hot && <div style={{ position: "absolute", top: 0, right: 0, background: "#c8922a", color: "#0d0a06", fontFamily: "'IBM Plex Mono',monospace", fontSize: 8, fontWeight: 700, padding: "2px 8px", letterSpacing: 2 }}>🔥</div>}
                    <div style={{ background: tc.bg, color: tc.text, fontFamily: "'IBM Plex Mono',monospace", fontSize: 8, fontWeight: 700, padding: "2px 6px", borderRadius: 2, minWidth: 34, textAlign: "center", marginRight: 8, flexShrink: 0, letterSpacing: 1 }}>{typeLabel}</div>
                    <div style={{ flex: 1, fontFamily: "'Oswald',sans-serif", fontSize: 15, fontWeight: 600, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{pick.label}</div>
                    <div style={{ fontFamily: "'IBM Plex Mono',monospace", fontSize: 12, fontWeight: 700, color: pick.odds > 0 ? "#6aff8a" : "#e8d8b8", marginLeft: 6, marginRight: 8, flexShrink: 0 }}>{fmtOdds(pick.odds)}</div>
                    <div style={{ fontFamily: "'Bebas Neue',sans-serif", fontSize: 20, color: hot ? "#c8922a" : "#4a3818", marginRight: 6, flexShrink: 0, lineHeight: 1 }}>{pick.bettors.length}x</div>
                    <div style={{ display: "flex", flexWrap: "wrap", gap: 3, justifyContent: "flex-end", maxWidth: 140, flexShrink: 0 }}>
                      {pick.bettors.map((b, j) => (
                        <div key={j} style={{ fontFamily: "'IBM Plex Mono',monospace", fontSize: 9, color: b === myName ? "#f0d060" : "#c8922a", background: b === myName ? "rgba(240,208,96,0.1)" : "rgba(200,146,42,0.08)", border: `1px solid ${b === myName ? "rgba(240,208,96,0.3)" : "rgba(200,146,42,0.18)"}`, borderRadius: 20, padding: "2px 7px", fontWeight: b === myName ? 700 : 400 }}>{b}</div>
                      ))}
                    </div>
                    {myId && (
                      <button onClick={() => onDelete(myId)} style={{ marginLeft: 5, background: "none", border: "none", color: "#5a3020", cursor: "pointer", fontSize: 13, padding: "2px 3px", flexShrink: 0, lineHeight: 1 }} title="Remove my bet">✕</button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        );
      })}
    </div>
  );
}

// ─── Entry View ───────────────────────────────────────────────────────────────
function EntryView({ games, bets, myName, onSubmit, onChangeName }) {
  const [selections, setSelections] = useState({});
  const [step, setStep] = useState("pick"); // pick | confirm | done
  const [saving, setSaving] = useState(false);

  const myBets = bets.filter(b => b.bettor === myName);
  const selectedList = Object.values(selections);

  function toggle(pick) {
    const key = `${pick.gameId}|${pick.id}`;
    setSelections(prev => {
      const next = { ...prev };
      if (next[key]) {
        delete next[key];
      } else {
        // Remove other picks of same type for this game
        for (const k of Object.keys(next)) {
          if (next[k].gameId === pick.gameId && next[k].type === pick.type) delete next[k];
        }
        next[key] = pick;
      }
      return next;
    });
  }

  async function handleSubmit() {
    setSaving(true);
    await onSubmit(selectedList.map(p => ({
      id: uid(),
      gameId: p.gameId,
      pickId: p.id,
      type: p.type,
      label: p.label,
      odds: p.odds,
      gameLabel: p.gameLabel,
      bettor: myName,
      placedAt: new Date().toISOString(),
    })));
    setSelections({});
    setStep("done");
    setSaving(false);
  }

  const sorted = sortGames(games);

  if (step === "done") return (
    <div style={{ textAlign: "center", padding: "50px 20px" }}>
      <div style={{ fontSize: 52, marginBottom: 10 }}>🏀</div>
      <div style={{ fontFamily: "'Bebas Neue',sans-serif", fontSize: 38, letterSpacing: 4, color: "#c8922a" }}>LOCKED IN!</div>
      <div style={{ fontFamily: "'IBM Plex Mono',monospace", fontSize: 11, color: "#6a5535", marginTop: 5 }}>bets placed for {myName}</div>
      <button onClick={() => setStep("pick")} style={{ marginTop: 22, background: "linear-gradient(135deg,#8B0000,#c8922a)", border: "none", borderRadius: 4, color: "#fff", padding: "12px 28px", fontFamily: "'Bebas Neue',sans-serif", fontSize: 18, letterSpacing: 3, cursor: "pointer" }}>ADD MORE BETS</button>
    </div>
  );

  if (step === "confirm") return (
    <div>
      <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 18 }}>
        <button onClick={() => setStep("pick")} style={{ background: "none", border: "none", color: "#c8922a", cursor: "pointer", fontSize: 20, padding: 0 }}>←</button>
        <div>
          <div style={{ fontFamily: "'Bebas Neue',sans-serif", fontSize: 22, letterSpacing: 3 }}>CONFIRM SLIPS</div>
          <div style={{ fontFamily: "'IBM Plex Mono',monospace", fontSize: 9, color: "#6a5535", letterSpacing: 1 }}>{myName.toUpperCase()}</div>
        </div>
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: 7, marginBottom: 22 }}>
        {selectedList.map((p, i) => (
          <div key={i} style={{ background: "rgba(200,146,42,0.07)", border: "1px solid rgba(200,146,42,0.2)", borderRadius: 5, padding: "10px 14px", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <div>
              <div style={{ fontFamily: "'IBM Plex Mono',monospace", fontSize: 8, color: "#6a5535", letterSpacing: 2, textTransform: "uppercase" }}>{p.gameLabel}</div>
              <div style={{ fontFamily: "'Oswald',sans-serif", fontSize: 16, fontWeight: 600, marginTop: 2 }}>{p.label}</div>
            </div>
            <div style={{ fontFamily: "'IBM Plex Mono',monospace", fontSize: 13, fontWeight: 700, color: p.odds > 0 ? "#6aff8a" : "#f5e6c8" }}>{fmtOdds(p.odds)}</div>
          </div>
        ))}
      </div>
      <button onClick={handleSubmit} disabled={saving} style={{ width: "100%", background: "linear-gradient(135deg,#8B0000,#c8922a)", border: "none", borderRadius: 5, color: "#fff", padding: "15px", fontFamily: "'Bebas Neue',sans-serif", fontSize: 21, letterSpacing: 4, cursor: "pointer" }}>
        {saving ? "PLACING..." : "🏀 PLACE BETS"}
      </button>
    </div>
  );

  return (
    <div>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 14 }}>
        <div>
          <div style={{ fontFamily: "'Bebas Neue',sans-serif", fontSize: 20, letterSpacing: 2 }}>PICK 'EM, {myName.toUpperCase()}</div>
          <div style={{ fontFamily: "'IBM Plex Mono',monospace", fontSize: 8, color: "#6a5535", letterSpacing: 1 }}>TAP TO SELECT · TAP AGAIN TO DESELECT</div>
        </div>
        <button onClick={onChangeName} style={{ background: "none", border: "1px solid rgba(200,146,42,0.22)", color: "#7a6040", padding: "4px 10px", fontFamily: "'IBM Plex Mono',monospace", fontSize: 8, letterSpacing: 1, cursor: "pointer", borderRadius: 2 }}>
          NOT {myName.split(" ")[0].toUpperCase()}?
        </button>
      </div>

      {sorted.map(game => (
        <GameCard key={game.id} game={game} selections={selections} onToggle={toggle} myBets={myBets} />
      ))}

      {selectedList.length > 0 && (
        <div style={{ position: "sticky", bottom: 0, background: "linear-gradient(transparent,#0d0a06 35%)", padding: "20px 0 16px" }}>
          <button onClick={() => setStep("confirm")} style={{ width: "100%", background: "linear-gradient(135deg,#8B0000,#c8922a)", border: "none", borderRadius: 5, color: "#fff", padding: "14px", fontFamily: "'Bebas Neue',sans-serif", fontSize: 20, letterSpacing: 4, cursor: "pointer" }}>
            LOCK IN {selectedList.length} BET{selectedList.length !== 1 ? "S" : ""} →
          </button>
        </div>
      )}
    </div>
  );
}

// ─── Name Screen ──────────────────────────────────────────────────────────────
function NameScreen({ onSave }) {
  const [name, setName] = useState("");
  return (
    <div style={{ padding: "64px 20px", textAlign: "center" }}>
      <div style={{ fontSize: 52, marginBottom: 10 }}>🏀</div>
      <div style={{ fontFamily: "'Bebas Neue',sans-serif", fontSize: 34, letterSpacing: 4, color: "#c8922a", marginBottom: 4 }}>MARCH MADNESS</div>
      <div style={{ fontFamily: "'IBM Plex Mono',monospace", fontSize: 10, color: "#5a4020", letterSpacing: 3, marginBottom: 32 }}>WATCH PARTY · LOCK YOUR BETS</div>
      <input value={name} onChange={e => setName(e.target.value)} onKeyDown={e => e.key === "Enter" && name.trim() && onSave(name.trim())}
        placeholder="Enter your name..." autoFocus
        style={{ width: "100%", background: "rgba(255,255,255,0.05)", border: "2px solid rgba(200,146,42,0.4)", borderRadius: 5, color: "#f5e6c8", padding: "14px 18px", fontSize: 22, fontWeight: 500, outline: "none", letterSpacing: 1, marginBottom: 12 }} />
      <button onClick={() => name.trim() && onSave(name.trim())} disabled={!name.trim()} style={{ width: "100%", background: name.trim() ? "linear-gradient(135deg,#8B0000,#c8922a)" : "rgba(255,255,255,0.04)", border: "none", borderRadius: 5, color: name.trim() ? "#fff" : "#333", padding: "14px", fontFamily: "'Bebas Neue',sans-serif", fontSize: 20, letterSpacing: 4, cursor: name.trim() ? "pointer" : "default" }}>
        LET'S GO →
      </button>
    </div>
  );
}

// ─── Root ─────────────────────────────────────────────────────────────────────
export default function Home() {
  const [myName, setMyName] = useState(null);
  const [games, setGames] = useState([]);
  const [bets, setBets] = useState([]);
  const [tab, setTab] = useState("board");
  const [status, setStatus] = useState("loading");
  const [liveCount, setLiveCount] = useState(0);
  const pollRef = useRef(null);
  const betsPollRef = useRef(null);

  // Load name from localStorage
  useEffect(() => {
    const saved = localStorage.getItem("mm_name") || "";
    setMyName(saved);
  }, []);

  // Fetch games + scores
  const fetchGames = useCallback(async () => {
    try {
      const [oddsRes, scoresRes] = await Promise.all([
        fetch("/api/odds"),
        fetch("/api/scores"),
      ]);
      const { games: rawGames, error: oddsErr } = await oddsRes.json();
      if (oddsErr) throw new Error(oddsErr);
      const { scores } = await scoresRes.json().catch(() => ({ scores: [] }));
      const merged = mergeScores(rawGames, scores || []);
      setGames(merged);
      setLiveCount(merged.filter(g => g.espn?.status === "live").length);
      setStatus("ok");
    } catch (e) {
      setStatus("error: " + e.message);
    }
  }, []);

  // Fetch bets from server
  const fetchBets = useCallback(async () => {
    try {
      const r = await fetch("/api/bets");
      const { bets: b } = await r.json();
      setBets(b || []);
    } catch {}
  }, []);

  useEffect(() => {
    fetchGames();
    fetchBets();
    pollRef.current = setInterval(fetchGames, 60000);
    betsPollRef.current = setInterval(fetchBets, 10000);
    return () => { clearInterval(pollRef.current); clearInterval(betsPollRef.current); };
  }, [fetchGames, fetchBets]);

  async function handleSaveName(name) {
    setMyName(name);
    localStorage.setItem("mm_name", name);
  }

  async function handleSubmitBets(newBets) {
    const r = await fetch("/api/bets", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ bets: newBets }),
    });
    const { bets: updated } = await r.json();
    setBets(updated || []);
  }

  async function handleDelete(betId) {
    const r = await fetch(`/api/bets?id=${betId}`, { method: "DELETE" });
    const { bets: updated } = await r.json();
    setBets(updated || []);
  }

  const TAB = (t, label) => (
    <button onClick={() => setTab(t)} style={{ flex: 1, padding: "11px 0", textAlign: "center", fontFamily: "'IBM Plex Mono',monospace", fontSize: 10, letterSpacing: 2, cursor: "pointer", background: "none", border: "none", borderBottom: tab === t ? "2px solid #c8922a" : "2px solid transparent", color: tab === t ? "#c8922a" : "#5a4020" }}>
      {label}
    </button>
  );

  if (myName === null) return null;

  return (
    <>
      <Head>
        <title>March Madness Board</title>
        <meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1" />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link href="https://fonts.googleapis.com/css2?family=Oswald:wght@300;400;500;600;700&family=Bebas+Neue&family=IBM+Plex+Mono:wght@400;600&display=swap" rel="stylesheet" />
        <style>{`* { box-sizing: border-box; -webkit-tap-highlight-color: transparent; } body { margin: 0; background: #0d0a06; color: #f5e6c8; } input, button { font-family: inherit; } ::-webkit-scrollbar { width: 4px; } ::-webkit-scrollbar-thumb { background: rgba(200,146,42,0.3); border-radius: 2px; }`}</style>
      </Head>

      <div style={{ minHeight: "100vh", background: "#0d0a06", maxWidth: 600, margin: "0 auto", fontFamily: "'Oswald',sans-serif", color: "#f5e6c8" }}>

        {!myName ? (
          <NameScreen onSave={handleSaveName} />
        ) : (
          <>
            {/* Header */}
            <div style={{ background: "linear-gradient(135deg,#8B0000 0%,#6b0000 40%,#2a1500 100%)", borderBottom: "3px solid #c8922a", padding: "11px 16px", display: "flex", alignItems: "center", justifyContent: "space-between", position: "sticky", top: 0, zIndex: 10 }}>
              <div>
                <div style={{ fontFamily: "'Bebas Neue',sans-serif", fontSize: 24, letterSpacing: 4, lineHeight: 1 }}>🏀 MARCH MADNESS</div>
                <div style={{ fontFamily: "'IBM Plex Mono',monospace", fontSize: 9, color: "#c8922a", letterSpacing: 2, marginTop: 1 }}>
                  {status === "loading" ? "LOADING..." : status.startsWith("error") ? "⚠ " + status.slice(7) : liveCount > 0 ? `${liveCount} LIVE · ${games.length} GAMES` : `${games.length} GAMES TODAY`}
                </div>
              </div>
              <div style={{ textAlign: "right" }}>
                <div style={{ fontFamily: "'IBM Plex Mono',monospace", fontSize: 11, color: "#8a7040" }}>{myName}</div>
                <div style={{ fontFamily: "'IBM Plex Mono',monospace", fontSize: 9, color: "#5a4020", marginTop: 1 }}>{bets.filter(b => b.bettor === myName).length} bets</div>
              </div>
            </div>

            {/* Tabs */}
            <div style={{ display: "flex", borderBottom: "1px solid rgba(200,146,42,0.15)", position: "sticky", top: 58, zIndex: 9, background: "#0d0a06" }}>
              {TAB("board", "THE BOARD")}
              {TAB("entry", "MY BETS")}
              {TAB("tv",    "📺 TV")}
            </div>

            {/* Content */}
            <div style={{ padding: "16px 14px 100px" }}>
              {tab === "board" && <BoardView games={games} bets={bets} myName={myName} onDelete={handleDelete} onAddBets={() => setTab("entry")} />}
              {tab === "entry" && <EntryView games={games} bets={bets} myName={myName} onSubmit={handleSubmitBets} onChangeName={() => { setMyName(""); localStorage.removeItem("mm_name"); }} />}
              {tab === "tv"    && <BoardView games={games} bets={bets} myName={myName} onDelete={handleDelete} onAddBets={() => setTab("entry")} />}
            </div>
          </>
        )}
      </div>
    </>
  );
}
