// app/api/cards/[id]/route.ts — lecture publique (réponse neutre), modification et suppression (code ou propriétaire)
import { NextResponse } from "next/server";
import { RATE } from "@/lib/config";
import { canUseExpiry, clean, parseCardInput, verifyEditCode, expiryDate } from "@/lib/security";
import { clientIp, col, currentUser, deleteCard, getPublicCard, limiter, sameOrigin, secret, track, type CardDoc, type FileDoc } from "@/lib/server";

export const runtime = "nodejs";
const NEUTRAL = () => NextResponse.json({ error: "unavailable" }, { status: 404 });
type Ctx = { params: Promise<{ id: string }> };

export async function GET(req: Request, { params }: Ctx) {
  const { id } = await params; const c = await getPublicCard(id);
  if (!c) return NEUTRAL();
  const { editHash, ownerId, _id, ...pub } = c;
  // owned = le visiteur est le propriétaire (session) ou fournit le bon code de modification (tentatives limitées)
  let owned = false; const user = await currentUser(); if (user && ownerId === user._id) owned = true;
  const code = req.headers.get("x-edit-code");
  if (!owned && code) { if (!(await limiter.allow("edit", await clientIp(), RATE.edit.max, RATE.edit.windowSec))) return NextResponse.json({ error: "rate" }, { status: 429 }); owned = verifyEditCode(code, editHash, secret()); }
  return NextResponse.json({ id: _id, ...pub, owned });
}
async function authorize(req: Request, id: string) {
  const ip = await clientIp();
  if (!(await limiter.allow("edit", ip, RATE.edit.max, RATE.edit.windowSec))) return { err: NextResponse.json({ error: "rate" }, { status: 429 }) };
  const c = await (await col<CardDoc>("cards")).findOne({ _id: id }); if (!c) { await limiter.miss(ip); return { err: NEUTRAL() }; }
  const user = await currentUser(); const code = req.headers.get("x-edit-code") || "";
  if ((user && c.ownerId === user._id) || (code && verifyEditCode(code, c.editHash, secret()))) return { c };
  return { err: NextResponse.json({ error: "forbidden" }, { status: 403 }) };
}
export async function PATCH(req: Request, { params }: Ctx) {
  if (!sameOrigin(req)) return NextResponse.json({ error: "origin" }, { status: 403 });
  const { id } = await params; const a = await authorize(req, id); if (a.err) return a.err;
  const b = (await req.json().catch(() => ({}))) as Record<string, unknown>; const p = parseCardInput({ ...a.c, ...b, occasion: a.c!.occasion });
  if ("error" in p) return NextResponse.json({ error: p.error }, { status: 400 });
  const me = await currentUser(), owner = !!me && a.c!.ownerId === me._id;
  if (typeof b.expiry === "string" && !canUseExpiry(p.value.expiry, owner)) return NextResponse.json({ error: "account" }, { status: 403 });
  if (p.value.sound.kind === "file") { const f = owner && (await (await col<FileDoc>("files")).findOne({ _id: p.value.sound.id!, ownerId: me!._id })); if (!f) return NextResponse.json({ error: "account" }, { status: 403 }); }
  const v = p.value, set: Partial<CardDoc> = { name: v.name, sender: v.sender, message: v.message, keywords: v.keywords, palette: v.palette, decor: v.decor, intro: v.intro, terminalStyle: v.terminalStyle, multilingual: v.multilingual, singleLang: v.singleLang, settings: v.settings, lang: v.lang, hud: v.hud, style: v.style, updatedAt: new Date() };
  if (b.sound) set.sound = v.sound; if (typeof b.expiry === "string") set.expiresAt = expiryDate(v.expiry);
  await (await col<CardDoc>("cards")).updateOne({ _id: id }, { $set: set });
  return NextResponse.json({ ok: true });
}
export async function DELETE(req: Request, { params }: Ctx) {
  if (!sameOrigin(req)) return NextResponse.json({ error: "origin" }, { status: 403 });
  const { id } = await params; const a = await authorize(req, id); if (a.err) return a.err;
  await deleteCard(a.c!); return NextResponse.json({ ok: true });
}
export async function POST(_: Request, { params }: Ctx) { // ouverture (compteur), sans donnée personnelle
  const { id } = await params; const c = await getPublicCard(id); if (!c) return NEUTRAL();
  await (await col<CardDoc>("cards")).updateOne({ _id: id }, { $inc: { opens: 1 } }); await track("card_opened", c.occasion); void clean;
  return NextResponse.json({ ok: true });
}
