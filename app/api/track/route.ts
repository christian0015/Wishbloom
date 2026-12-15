// app/api/track/route.ts — mesure d'audience anonyme : compteurs journaliers, sans cookie ni donnée personnelle
import { NextResponse } from "next/server";
import { clientIp, track } from "@/lib/server";
import { headers } from "next/headers";

const ALLOWED = new Set(["landing", "studio_start", "link_shared", "tier", "capture", "render_ms", "error"]);
export const runtime = "nodejs";
export async function POST(req: Request) {
  const b = (await req.json().catch(() => ({}))) as { type?: string; key?: string; n?: number };
  if (!b.type || !ALLOWED.has(b.type)) return NextResponse.json({ ok: true });
  const h = await headers(), ip = await clientIp(), ua = h.get("user-agent") ?? "";
  const key = String(b.key ?? "").slice(0, 40);
  await track(b.type, key, b.type === "landing" ? { visitor: ip + ua } : undefined);
  if (b.type === "landing") { await track("country", (h.get("x-vercel-ip-country") || "??").slice(0, 2)); await track("ui_lang", (h.get("accept-language") || "").slice(0, 2).toLowerCase()); }
  return NextResponse.json({ ok: true });
}
