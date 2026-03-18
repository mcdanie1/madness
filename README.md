# 🏀 March Madness Board

Mobile-first watch party betting board. Everyone opens it on their phone, picks spreads/totals/moneylines on live tournament games, and sees the group board update in real time.

## Deploy to Vercel (5 minutes)

### Option A — Drag & Drop (no git needed)
1. Go to [vercel.com](https://vercel.com) and sign up / log in (free)
2. Click **Add New → Project**
3. Click **"Import from your computer"** or drag this folder in
4. Leave all settings default, click **Deploy**
5. You get a URL like `https://march-madness-board.vercel.app` — text it to your crew

### Option B — GitHub
1. Push this folder to a new GitHub repo
2. Go to [vercel.com](https://vercel.com) → **Add New → Project**
3. Import the repo, click **Deploy**

## Environment Variables (optional)
The Odds API key is already baked in. If you want to keep it out of your code, set:
```
ODDS_API_KEY=9f7a664d0f79865eeb3590154709c882
```
in Vercel's **Settings → Environment Variables**.

## How it works
- `/api/odds` — proxies The Odds API (server-side, no CORS)
- `/api/scores` — proxies ESPN scoreboard (server-side, no CORS)
- `/api/bets` — in-memory + /tmp store for shared bets
- Front-end polls bets every 10s, odds+scores every 60s
- Live games float to top sorted by time remaining

## Local dev
```bash
npm install
npm run dev
# open http://localhost:3000
```

## Notes
- Bets are stored in Vercel's serverless memory + /tmp. They persist within a session but may reset on cold starts. For a full party this is fine — if you want true persistence, add Vercel KV (free tier) and swap the bets API route.
- The Odds API free tier = 500 requests/month. At 1 req/min that's ~8 hours of polling, plenty for a party.
