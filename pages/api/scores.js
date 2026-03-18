export default async function handler(req, res) {
  res.setHeader("Cache-Control", "s-maxage=30, stale-while-revalidate=15");
  try {
    const r = await fetch("https://site.api.espn.com/apis/site/v2/sports/basketball/mens-college-basketball/scoreboard");
    if (!r.ok) return res.status(r.status).json({ error: "ESPN error" });
    const data = await r.json();

    const scores = (data.events || []).map(event => {
      const comp = event.competitions?.[0];
      if (!comp) return null;
      const home = comp.competitors?.find(c => c.homeAway === "home");
      const away = comp.competitors?.find(c => c.homeAway === "away");
      const statusName = comp.status?.type?.name;
      const clock = comp.status?.displayClock || "";
      const period = comp.status?.period || 1;
      const parts = clock.split(":").map(Number);
      const secsRemaining = parts.length === 2 ? parts[0] * 60 + parts[1] : 999;

      return {
        id: event.id,
        homeTeam: home?.team?.shortDisplayName || home?.team?.displayName || "",
        awayTeam: away?.team?.shortDisplayName || away?.team?.displayName || "",
        homeScore: home?.score || "0",
        awayScore: away?.score || "0",
        status: statusName === "STATUS_IN_PROGRESS" ? "live"
              : statusName === "STATUS_FINAL" ? "final" : "pre",
        period,
        clock,
        secsRemaining,
        startTime: event.date
          ? new Date(event.date).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", timeZone: "America/Chicago" })
          : "",
      };
    }).filter(Boolean);

    res.json({ scores });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
}
