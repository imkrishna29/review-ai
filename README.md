# ORIGIN Review System

Customer flow (4 steps): 1 star -> 2 service -> 3 review -> 4 Post.
The review is copied and the Google review page opens; the customer taps the stars, pastes, and presses Post.
(Google does not allow any website to pre-fill stars or post on a customer's behalf. This is the shortest compliant flow.)

## Files (all in the repo root)
index.html, server.js, package.json, package-lock.json, render.yaml, .env.example, .gitignore, README.md

## Run locally
    npm install
    node --env-file=.env server.js      (copy .env.example to .env first)
Open http://localhost:3000
Admin funnel: /admin (any username, password = ADMIN_PASS). QR code: /qr.png

## Deploy free on Render
New + -> Web Service -> pick this repo.
Build Command: npm install   Start Command: node server.js   Instance: Free
Environment variable: ADMIN_PASS = your password (required). Nothing else is needed.
Free services sleep after ~15 min idle (first load ~30-60 s) and files can reset on restart.

## Features
- 5 stars x 10 honest reviews, written to match the rating and the chosen service (app / website / AI / custom software)
- Funnel analytics (views, ratings, copies, Google opened) and an admin page
- QR code generator (/qr.png), rate limiting, input validation, XSS-safe admin
- Optional: ANTHROPIC_API_KEY enables a server endpoint for AI drafts (not shown on the page now)

## Static-only hosting (no stats, no admin)
Upload just index.html to Cloudflare Pages, Netlify, GitHub Pages or Vercel.
