const ODDS_API_KEY = process.env.ODDS_API_KEY || "9f7a664d0f79865eeb3590154709c882";
const SPORT = "basketball_ncaab";

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "s-maxage=60, stale-while-revalidate=30");
  try {
    const url = `https://api.the-odds-api.com/v4/sports/${SPORT}/odds?regions=us&markets=h2h,spreads,totals&oddsFormat=american&apiKey=${ODDS_API_KEY}&bookmakers=draftkings,fanduel`;
    const r = await fetch(url);
    if (!r.ok) {
      const err = await r.json().catch(() => ({}));
      return res.status(r.status).json({ error: err.message || `Odds API error ${r.status}` });
    }
    const data = await r.json();

    // Filter to today's games only
    const today = new Date().toISOString().split("T")[0];
    const todayGames = data.filter(g => g.commence_time.startsWith(today));
    const games = todayGames.length > 0 ? todayGames : data.slice(0, 16);

    // Parse into clean shape
    const parsed = games.map(g => {
      let spread = null, total = null, ml = null;
      for (const bm of g.bookmakers || []) {
        for (const market of bm.markets || []) {
          if (market.key === "spreads" && !spread) {
            const h = market.outcomes.find(o => o.name === g.home_team);
            const a = market.outcomes.find(o => o.name === g.away_team);
            if (h && a) {
              const favIsHome = h.point < 0;
              spread = {
                fav: favIsHome ? g.home_team : g.away_team,
                line: favIsHome ? h.point : a.point,
                favOdds: favIsHome ? h.price : a.price,
                dogOdds: favIsHome ? a.price : h.price,
              };
            }
          }
          if (market.key === "totals" && !total) {
            const ov = market.outcomes.find(o => o.name === "Over");
            const un = market.outcomes.find(o => o.name === "Under");
            if (ov && un) total = { line: ov.point, overOdds: ov.price, underOdds: un.price };
          }
          if (market.key === "h2h" && !ml) {
            const h = market.outcomes.find(o => o.name === g.home_team);
            const a = market.outcomes.find(o => o.name === g.away_team);
            if (h && a) {
              const favIsHome = h.price <= a.price;
              ml = {
                fav: favIsHome ? g.home_team : g.away_team,
                favOdds: favIsHome ? h.price : a.price,
                dogOdds: favIsHome ? a.price : h.price,
              };
            }
          }
        }
        if (spread && total && ml) break;
      }

      function parseSeedName(name) {
        const m = name.match(/^(\d+)\s+(.+)$/);
        return m ? { seed: parseInt(m[1]), name: m[2] } : { seed: null, name };
      }

      return {
        id: g.id,
        commenceTime: g.commence_time,
        away: parseSeedName(g.away_team),
        home: parseSeedName(g.home_team),
        spread,
        total,
        ml,
      };
    });

    res.json({ games: parsed });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
}
