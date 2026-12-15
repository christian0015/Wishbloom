// app/api/cron/route.ts — nettoyage quotidien (cartes expirées + fichiers, fichiers orphelins). Protégé par CRON_SECRET.
import { NextResponse } from "next/server";
import { cleanup, env } from "@/lib/server";

export const runtime = "nodejs";
export async function GET(req: Request) {
  if (!env("CRON_SECRET") || req.headers.get("authorization") !== `Bearer ${env("CRON_SECRET")}`) return NextResponse.json({ error: "forbidden" }, { status: 403 });
  return NextResponse.json(await cleanup());
}
