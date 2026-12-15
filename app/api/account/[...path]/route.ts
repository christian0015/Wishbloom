// app/api/account/[...path]/route.ts — mes cartes, mes fichiers audio, envoi audio (R2), export, suppression du compte
import { NextResponse } from "next/server";
import { LIMITS, RATE } from "@/lib/config";
import { safeFileName, sniffAudio } from "@/lib/security";
import { clientIp, col, currentUser, deleteFile, deleteUserCascade, clearSession, limiter, newId, r2Put, sameOrigin, services, type CardDoc, type FileDoc, type UserDoc, fileUrl } from "@/lib/server";

export const runtime = "nodejs";
type Ctx = { params: Promise<{ path: string[] }> };
const J = (d: unknown, s = 200) => NextResponse.json(d, { status: s });

/** Durée estimée d'un mp3 CBR depuis l'en-tête (octets / débit). Pour m4a/ogg : plafond de taille + durée annoncée par le client. */
function mp3Seconds(b: Buffer): number | null {
  let i = 0; if (b.slice(0, 3).toString() === "ID3") i = 10 + ((b[6] << 21) | (b[7] << 14) | (b[8] << 7) | b[9]);
  for (; i < Math.min(b.length - 4, i + 4096); i++) if (b[i] === 0xff && (b[i + 1] & 0xe0) === 0xe0) {
    const br = [0, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320][(b[i + 2] >> 4) & 15]; if (!br) return null; return (b.length * 8) / (br * 1000);
  }
  return null;
}
export async function GET(_: Request, { params }: Ctx) {
  const u = await currentUser(); if (!u) return J({ error: "auth" }, 401); const [a] = (await params).path;
  if (a === "cards") { const l = await (await col<CardDoc>("cards")).find({ ownerId: u._id }).sort({ createdAt: -1 }).limit(200).project({ editHash: 0 }).toArray(); return J({ cards: l }); }
  if (a === "files") { const l = await (await col<FileDoc>("files")).find({ ownerId: u._id }).toArray(); return J({ files: l.map((f) => ({ id: f._id, name: f.name, bytes: f.bytes, url: services().r2 ? fileUrl(f.key) : null })) }); }
  if (a === "export") {
    const { passHash, ...user } = (await (await col<UserDoc>("users")).findOne({ _id: u._id }))!; void passHash;
    const cards = await (await col<CardDoc>("cards")).find({ ownerId: u._id }).project({ editHash: 0 }).toArray(), files = await (await col<FileDoc>("files")).find({ ownerId: u._id }).toArray();
    return new NextResponse(JSON.stringify({ user, cards, files }, null, 2), { headers: { "Content-Type": "application/json", "Content-Disposition": 'attachment; filename="my-data.json"' } });
  }
  return J({ error: "not_found" }, 404);
}
export async function POST(req: Request, { params }: Ctx) {
  if (!sameOrigin(req)) return J({ error: "origin" }, 403);
  const u = await currentUser(); if (!u) return J({ error: "auth" }, 401); const [a] = (await params).path;
  if (a === "lang") { const b = await req.json().catch(() => ({})); if (["en", "fr", "ar"].includes(b.lang)) await (await col<UserDoc>("users")).updateOne({ _id: u._id }, { $set: { lang: b.lang } }); return J({ ok: true }); }
  if (a === "upload") {
    if (!services().r2) return J({ error: "storage_off" }, 503);
    if (!(await limiter.allow("upload", await clientIp(), RATE.upload.max, RATE.upload.windowSec))) return J({ error: "rate" }, 429);
    const f = (await req.formData()).get("file"); if (!(f instanceof File)) return J({ error: "invalid" }, 400);
    if (f.size > LIMITS.audioBytes || f.size < 1024) return J({ error: "size" }, 400);
    const buf = Buffer.from(await f.arrayBuffer()), kind = sniffAudio(buf); if (!kind) return J({ error: "type" }, 400);
    const sec = kind === "mp3" ? mp3Seconds(buf) : null; if (sec && sec > LIMITS.audioSeconds) return J({ error: "duration" }, 400);
    const files = await col<FileDoc>("files"); if ((await files.countDocuments({ ownerId: u._id })) >= 10) return J({ error: "quota" }, 400);
    const id = newId().slice(0, 24), key = `audio/${u._id}/${id}.${kind}`;
    await r2Put(key, buf, { mp3: "audio/mpeg", m4a: "audio/mp4", ogg: "audio/ogg" }[kind]);
    await files.insertOne({ _id: id, ownerId: u._id, key, name: safeFileName(f.name), bytes: buf.length, createdAt: new Date() });
    return J({ id, url: fileUrl(key) });
  }
  return J({ error: "not_found" }, 404);
}
export async function DELETE(req: Request, { params }: Ctx) {
  if (!sameOrigin(req)) return J({ error: "origin" }, 403);
  const u = await currentUser(); if (!u) return J({ error: "auth" }, 401); const [a] = (await params).path;
  if (a === "files") { const id = new URL(req.url).searchParams.get("id") ?? ""; const f = await (await col<FileDoc>("files")).findOne({ _id: id, ownerId: u._id }); if (!f) return J({ error: "not_found" }, 404); return (await deleteFile(f)) ? J({ ok: true }) : J({ error: "cloud" }, 502); }
  if (a === "me") { await deleteUserCascade(u._id); await clearSession(); return J({ ok: true }); }
  return J({ error: "not_found" }, 404);
}
