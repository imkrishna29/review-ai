# ORIGIN Review System

Customer flow: pick stars -> pick service + what stood out -> choose a draft (templates, or unique AI drafts) -> edit -> "Copy & Post" -> Google review page opens, customer taps the stars, pastes, presses Post.
(Google does not allow any website to pre-fill stars or post on a customer's behalf. This is the shortest compliant flow.)

## Run
    npm install
    cp .env.example .env   # fill values (export them, or use: node --env-file=.env server.js)
    node --env-file=.env server.js
Open http://localhost:3000 . Admin funnel: /admin (any username, password = ADMIN_PASS). QR code: /qr.png

## Deploy (free): Render.com -> New Web Service -> connect repo
Build: `npm install`  Start: `node server.js`  Add the env vars from .env.example.
Note: free hosts reset files on restart; for permanent stats attach a disk and set DATA_FILE.

## Features
- 5 stars x 10 honest templates, service-aware (app / website / AI / custom software)
- "Fresh with AI": unique drafts in English / Hindi / Hinglish, grounded only in aspects the customer ticks
- Funnel analytics (views -> ratings -> copies -> Google opened), admin dashboard
- Optional private note to your team for any rating (additional to Google, never instead of it)
- QR generator (/qr.png), rate limiting, input validation, XSS-safe admin

## Free hosting options
- Render.com (full system, free web service, render.yaml included; sleeps after ~15 min idle, first load ~30-60s)
- Koyeb / Railway trial / Fly.io (full system, free or trial tiers)
- Static only (no AI, no stats, no admin): upload the `public` folder to Cloudflare Pages, Netlify, GitHub Pages or Vercel. Fully free, always fast.

## Git + Render steps (repo root = this folder)
    git init && git add . && git commit -m "ORIGIN review system"
    git branch -M main
    git remote add origin https://github.com/<you>/origin-review.git
    git push -u origin main
Render: New + -> Blueprint (reads render.yaml) or Web Service. Set ADMIN_PASS (required). ANTHROPIC_API_KEY is optional.
