import express from "express";
import QRCode from "qrcode";
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { fileURLToPath } from "node:url";

const __dir = path.dirname(fileURLToPath(import.meta.url));
const { PORT = 3000, ANTHROPIC_API_KEY, ANTHROPIC_URL = "https://api.anthropic.com/v1/messages", MODEL = "claude-sonnet-5-5", ADMIN_PASS = "change-me",
  GOOGLE_REVIEW_URL = "https://g.page/r/CYGvf3Rx2hmREBM/review",
  DATA_FILE = path.join(__dir, "data.json") } = process.env;

const db = fs.existsSync(DATA_FILE) ? JSON.parse(fs.readFileSync(DATA_FILE, "utf8")) : { events: [], feedback: [] };
const save = () => fs.writeFileSync(DATA_FILE, JSON.stringify(db));
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

const app = express();
app.set("trust proxy", 1);
app.use(express.json({ limit: "20kb" }));
const PUB = path.join(__dir, "public");
if (fs.existsSync(path.join(PUB, "index.html"))) app.use(express.static(PUB));
else app.get("/", (req, res) => res.sendFile(path.join(__dir, "index.html")));

// tiny in-memory rate limiter
const hits = new Map();
const limit = (max, ms) => (req, res, next) => {
  const k = req.ip + req.path, now = Date.now();
  const a = (hits.get(k) || []).filter(t => now - t < ms);
  if (a.length >= max) return res.status(429).json({ error: "Too many requests" });
  a.push(now); hits.set(k, a); next();
};

const ASPECTS = ["communication", "design quality", "delivery speed", "technical skill", "support after launch", "value for money", "understanding my idea"];
const LANGS = { en: "English", hi: "Hindi (Devanagari script)", hinglish: "Hinglish (Hindi written in Roman letters)" };

app.get("/api/config", (_, res) => res.json({ link: GOOGLE_REVIEW_URL, ai: !!ANTHROPIC_API_KEY, aspects: ASPECTS }));

// funnel analytics: view -> rate -> copy -> open
app.post("/api/event", limit(60, 60000), (req, res) => {
  const { type, rating, service } = req.body || {};
  if (!["view", "rate", "copy", "open"].includes(type)) return res.sendStatus(400);
  db.events.push({ t: Date.now(), type, rating: Number(rating) || null, service: String(service || "").slice(0, 30) });
  save(); res.sendStatus(204);
});

// private note to the team (offered to everyone, never replaces Google)
app.post("/api/feedback", limit(5, 60000), (req, res) => {
  const { rating, message, contact } = req.body || {};
  if (!message || String(message).trim().length < 3) return res.sendStatus(400);
  db.feedback.push({ t: Date.now(), rating: Number(rating) || null, message: String(message).slice(0, 1000), contact: String(contact || "").slice(0, 100) });
  save(); res.sendStatus(204);
});

// AI drafts: grounded ONLY in what the customer ticked, tone must match the rating
app.post("/api/drafts", limit(10, 60000), async (req, res) => {
  const { rating, service = "project", aspects = [], lang = "en" } = req.body || {};
  const r = Number(rating);
  if (!(r >= 1 && r <= 5) || !ANTHROPIC_API_KEY) return res.status(503).json({ error: "unavailable" });
  const asp = [].concat(aspects).filter(a => ASPECTS.includes(a)).slice(0, 5);
  const prompt = `Write 10 different short Google review drafts (1-3 sentences each) for the software company "ORIGIN Pvt. Ltd" (apps, web, AI, custom software).
Star rating: ${r}/5. Service used: ${String(service).slice(0, 30)}. Aspects the customer says stood out: ${asp.join(", ") || "none given"}.
Language: ${LANGS[lang] || LANGS.en}.
Rules: first person; tone must honestly match ${r} stars (1-2 = polite, constructive criticism; 3 = mixed; 4-5 = positive); mention only the given aspects; never invent names, prices, dates or numbers; each draft must sound different.
Return ONLY a JSON array of 10 strings.`;
  try {
    const resp = await fetch(ANTHROPIC_URL, {
      method: "POST",
      headers: { "content-type": "application/json", "x-api-key": ANTHROPIC_API_KEY, "anthropic-version": "2023-06-01" },
      body: JSON.stringify({ model: MODEL, max_tokens: 1500, messages: [{ role: "user", content: prompt }] })
    });
    const j = await resp.json();
    const txt = j.content?.find(c => c.type === "text")?.text || "";
    const drafts = JSON.parse(txt.replace(/```json|```/g, "").trim()).slice(0, 10).map(String);
    res.json({ drafts });
  } catch { res.status(502).json({ error: "ai_failed" }); }
});

// QR code of the helper page (print it / put it on the NFC keychain)
app.get("/qr.png", async (req, res) => {
  const url = req.query.url || `${req.protocol}://${req.get("host")}/`;
  res.type("png").send(await QRCode.toBuffer(String(url), { width: 700, margin: 2, color: { dark: "#0a1f5c", light: "#ffffff" } }));
});

// admin dashboard (password via HTTP Basic auth)
app.get("/admin", (req, res) => {
  const given = Buffer.from((req.headers.authorization || "").split(" ")[1] || "", "base64").toString().split(":").slice(1).join(":");
  const a = Buffer.from(given), b = Buffer.from(ADMIN_PASS);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return res.set("WWW-Authenticate", 'Basic realm="ORIGIN"').sendStatus(401);
  const cnt = (type, r) => db.events.filter(e => e.type === type && (r == null || e.rating === r)).length;
  const rows = [5, 4, 3, 2, 1].map(r => `<tr><td>${r}\u2605</td><td>${cnt("rate", r)}</td><td>${cnt("copy", r)}</td></tr>`).join("");
  const fb = db.feedback.slice(-50).reverse().map(f => `<li><b>${f.rating || "-"}\u2605</b> ${esc(f.message)} <i>${esc(f.contact)}</i> <small>${new Date(f.t).toLocaleString()}</small></li>`).join("");
  res.send(`<!doctype html><meta name=viewport content="width=device-width,initial-scale=1"><title>ORIGIN Admin</title>
<body style="font-family:system-ui;max-width:720px;margin:24px auto;padding:0 16px;color:#0a1a4a">
<h1>ORIGIN review funnel</h1>
<p>Page views: <b>${cnt("view")}</b> &middot; Ratings picked: <b>${cnt("rate")}</b> &middot; Reviews copied: <b>${cnt("copy")}</b> &middot; Google opened: <b>${cnt("open")}</b></p>
<table border=1 cellpadding=8 style="border-collapse:collapse"><tr><th>Stars</th><th>Picked</th><th>Copied</th></tr>${rows}</table>
<h2>Private feedback</h2><ul>${fb || "<li>None yet</li>"}</ul></body>`);
});

if (ADMIN_PASS === "change-me") console.warn("WARNING: set ADMIN_PASS before going live");
app.listen(PORT, () => console.log(`ORIGIN review system on http://localhost:${PORT}  (AI ${ANTHROPIC_API_KEY ? "on" : "off"})`));
