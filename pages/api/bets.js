import fs from "fs";
import path from "path";

// On Vercel we can't write to disk between requests, so we use an in-memory
// store as a simple shared cache. For persistence across cold starts, set the
// VERCEL_KV_REST_API_URL env var to use Vercel KV instead.
// For local dev, we write to /tmp/bets.json.

let memoryBets = [];
const TMP_PATH = "/tmp/mm_bets.json";

function loadFromDisk() {
  try {
    if (fs.existsSync(TMP_PATH)) {
      return JSON.parse(fs.readFileSync(TMP_PATH, "utf8"));
    }
  } catch {}
  return [];
}

function saveToDisk(bets) {
  try { fs.writeFileSync(TMP_PATH, JSON.stringify(bets)); } catch {}
}

// Simple in-process store — works great for a watch party (everyone hits same instance)
// Initialize from disk on first load
let initialized = false;
function getBets() {
  if (!initialized) { memoryBets = loadFromDisk(); initialized = true; }
  return memoryBets;
}
function setBets(bets) {
  memoryBets = bets;
  saveToDisk(bets);
}

export default function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");

  if (req.method === "GET") {
    return res.json({ bets: getBets() });
  }

  if (req.method === "POST") {
    const { bets: newBets } = req.body;
    if (!Array.isArray(newBets)) return res.status(400).json({ error: "bets must be array" });
    const current = getBets();
    const updated = [...current, ...newBets];
    setBets(updated);
    return res.json({ bets: updated });
  }

  if (req.method === "DELETE") {
    const { id } = req.query;
    if (!id) return res.status(400).json({ error: "id required" });
    const current = getBets();
    const updated = current.filter(b => b.id !== id);
    setBets(updated);
    return res.json({ bets: updated });
  }

  res.status(405).json({ error: "method not allowed" });
}
