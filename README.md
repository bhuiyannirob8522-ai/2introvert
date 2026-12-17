# 2introvert
Anonymous, text-only random chat. No signup, no login, no profiles, no ads, no tracking cookies.

## Run (demo mode — simulated stranger, no backend needed)
```bash
npm install
npm run dev        # http://localhost:3000
```

## Run with real realtime backend
```bash
npm run server     # Socket.io on :4000 (server/index.mjs)
NEXT_PUBLIC_WS_URL=http://localhost:4000 npm run dev
```
Backend design: in-memory matchmaking queue by region (Worldwide / Only Bangladesh),
in-memory rooms, zero DB writes for normal chats, chat deleted when both leave
(max 2-minute TTL), report capture = last 50 filtered messages, per-socket rate
limiting, block-list IDs passed on join, online count broadcast.

## Cloudflare alternative
For production scale, port `server/index.mjs` logic to Cloudflare Workers +
Durable Objects: one DO for the matchmaking queue, one DO per chat room
(WebSocket hibernation, in-memory state, alarm-based 2-minute TTL cleanup).
The frontend only needs `NEXT_PUBLIC_WS_URL` pointed at the Worker.

## Optional env
- `NEXT_PUBLIC_WS_URL` — empty = demo stranger mode
- `NEXT_PUBLIC_TURNSTILE_SITE_KEY` — Cloudflare Turnstile hook placeholder; empty = skipped gracefully

## Privacy & safety
- Saved chats (max 5/day, 24h auto-delete), friends, blocks (30 days), settings: browser localStorage only.
- Phone numbers (English + Bangla digits), emails, URLs, WhatsApp/Telegram refs redacted to `***`.
- Social handles masked until both users sent 10 messages. Mild profanity blurred.
- Late-night (12–5am) safety tip. Report modal + `/api/report` review handler (no DB).
- Ban/appeal UI: Settings → "Preview ban screen" or `?ban=1`. Crisis card: 999, Kaan Pete Roi +880 9612-119911.

Built following ECC workflows (planner, frontend-patterns, backend-patterns, api-design, security-review, coding-standards). See PLAN.md.
