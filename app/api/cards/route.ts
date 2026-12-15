// app/api/cards/route.ts — création d'une carte (anti-robots, limitation, validation serveur)
import { NextResponse } from "next/server";
import { RATE, SITE_URL } from "@/lib/config";
import { canUseExpiry, expiryDate, hashEditCode, makeEditCode, parseCardInput, uniqueCardId } from "@/lib/security";
import { clientIp, col, currentUser, env, limiter, sameOrigin, secret, track, verifyTurnstile, type CardDoc, type FileDoc } from "@/lib/server";

export const runtime = "nodejs";
export async function POST(req: Request) {
  if (!sameOrigin(req)) return NextResponse.json({ error: "origin" }, { status: 403 });
  const ip = await clientIp();
  const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body) return NextResponse.json({ error: "bad" }, { status: 400 });
  if (body.website) return NextResponse.json({ error: "bot" }, { status: 400 }); // champ piège
  if (!(await limiter.allow("create", ip, RATE.create.max, RATE.create.windowSec))) { await track("rl_block", "create"); return NextResponse.json({ error: "rate" }, { status: 429 }); }
  if (!(await verifyTurnstile(body.turnstile as string | undefined, ip))) return NextResponse.json({ error: "bot" }, { status: 400 });
  const p = parseCardInput(body);
  if ("error" in p) return NextResponse.json({ error: p.error }, { status: 400 });
  const v = p.value, user = await currentUser();
  if (!canUseExpiry(v.expiry, !!user)) return NextResponse.json({ error: "account" }, { status: 403 }); // pas de carte sans expiration sans compte
  if (v.sound.kind === "file") { // le fichier doit appartenir à l'utilisateur connecté
    const f = user && (await (await col<FileDoc>("files")).findOne({ _id: v.sound.id!, ownerId: user._id }));
    if (!f) return NextResponse.json({ error: "account" }, { status: 401 });
  }
  const cards = await col<CardDoc>("cards");
  const id = await uniqueCardId(v.name, async (x) => !!(await cards.findOne({ _id: x }, { projection: { _id: 1 } })));
  const code = makeEditCode(), now = new Date();
  await cards.insertOne({ _id: id, name: v.name, sender: v.sender, message: v.message, keywords: v.keywords, occasion: v.occasion, palette: v.palette, decor: v.decor, intro: v.intro, terminalStyle: v.terminalStyle, multilingual: v.multilingual, singleLang: v.singleLang, settings: v.settings, lang: v.lang, hud: v.hud, style: v.style, sound: v.sound, editHash: hashEditCode(code, secret()), ownerId: user?._id, createdAt: now, updatedAt: now, expiresAt: expiryDate(v.expiry, now), opens: 0 });
  await track("card_created", v.occasion); await track("card_lang", v.lang);
  return NextResponse.json({ id, code, url: `${SITE_URL}/c/${id}`, hasKey: !!env("MONGODB_URI") });
}
