import { NextRequest, NextResponse } from "next/server";
// Report review handler: accepts last 50 filtered messages. No DB by design —
// in production forward to your moderation queue (e.g. Cloudflare KV / email webhook).
export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const reason = String(body?.reason ?? "unknown").slice(0, 64);
    const messages = Array.isArray(body?.messages) ? body.messages.slice(-50) : [];
    console.log("[report]", reason, "messages:", messages.length);
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ ok: false }, { status: 400 });
  }
}
