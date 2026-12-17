# 2introvert — Build Plan (ECC planner)
Anonymous text-only random chat. No signup/login/profiles/ads/tracking cookies.
Stack: Next.js 15 App Router, React 19, TS, Tailwind v4, lucide-react, socket.io-client.
Backend: server/ Node+Socket.io (in-memory queue/rooms, zero DB, 2-min TTL); Cloudflare DO alternative in README.
Demo mode when NEXT_PUBLIC_WS_URL unset: simulated stranger, full UI testable.
ECC skills applied: planner (this plan), frontend-patterns (composition, hooks, mobile-first),
backend-patterns (in-memory rooms, rate limit), api-design (report endpoint contract),
security-review (input redaction, no secrets, no tracking), coding-standards (TS strict, small modules).
