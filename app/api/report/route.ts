// app/api/report/route.ts — signalement d'une carte (file de signalements pour l'owner)
import { NextResponse } from "next/server";
import { RATE } from "@/lib/config";
import { CARD_ID_RE, clean } from "@/lib/security";
import { clientIp, col, limiter, sameOrigin, track } from "@/lib/server";

export const runtime = "nodejs";
export async function POST(req: Request) {
  if (!sameOrigin(req)) return NextResponse.json({ error: "origin" }, { status: 403 });
  const ip = await clientIp(); if (!(await limiter.allow("report", ip, RATE.report.max, RATE.report.windowSec))) return NextResponse.json({ error: "rate" }, { status: 429 });
  const b = (await req.json().catch(() => ({}))) as { id?: string; reason?: string };
  if (!b.id || !CARD_ID_RE.test(b.id)) return NextResponse.json({ ok: true }); // réponse neutre
  await (await col<{ cardId: string; reason: string; at: Date; open: boolean }>("reports")).insertOne({ cardId: b.id, reason: clean(b.reason, 200), at: new Date(), open: true }); await track("report");
  return NextResponse.json({ ok: true });
}
