// lib/server.ts — couche serveur : MongoDB, limitation persistante, sessions, e-mail, R2, Turnstile, suppressions en cascade
import "server-only";
import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { cookies, headers } from "next/headers";
import { MongoClient, type Collection, type Db } from "mongodb";
import { DeleteObjectCommand, PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { CARD_ID_RE, createLimiter, isExpired, type RateStore } from "./security.ts";
import { RATE, SESSION_DAYS, SITE_NAME, SITE_URL } from "./config.ts";

export type CardDoc = {
  _id: string; name: string; sender: string; message: string; keywords: string[]; occasion: string; palette: string; decor: string; intro: string; terminalStyle: string;
  multilingual: boolean; singleLang?: string; settings: Record<string, string>; lang: string; hud: boolean; sound: { kind: "none" | "preset" | "youtube" | "file"; id?: string; start?: number };
  style?: { detail: number; wordScale?: number; decorAmount: number; decorAnimated: boolean; decorSpeed: number; font: string; fontStyle: string; cine?: boolean; cineWord?: boolean; fx: Record<string, number> };
  editHash: string; ownerId?: string; createdAt: Date; updatedAt: Date; expiresAt: Date | null; opens: number;
};
export type UserDoc = { _id: string; email: string; name?: string; passHash?: string; googleId?: string; lang: string; createdAt: Date; lastSeen: Date; role: "user" | "owner" };
export type FileDoc = { _id: string; ownerId: string; key: string; name: string; bytes: number; createdAt: Date };

export const env = (k: string) => process.env[k] || "";
export const secret = () => env("AUTH_SECRET") || (process.env.NODE_ENV === "production" ? "" : "dev-secret-change-me");

// ------------------------------------------------------------------ base de données
let clientP: Promise<MongoClient> | null = null; let indexed = false;
export async function db(): Promise<Db> {
  if (!env("MONGODB_URI")) throw new Error("MONGODB_URI manquant");
  clientP ??= new MongoClient(env("MONGODB_URI"), { maxPoolSize: 5 }).connect();
  const d = (await clientP).db(env("MONGODB_DB") || "voeux3d");
  if (!indexed) {
    indexed = true;
    await Promise.all([
      d.collection("ratelimits").createIndex({ expireAt: 1 }, { expireAfterSeconds: 0 }),
      d.collection("cards").createIndex({ expiresAt: 1 }, { expireAfterSeconds: 7 * 86400, partialFilterExpression: { expiresAt: { $type: "date" } } }), // filet de sécurité : le nettoyage cron supprime d'abord les fichiers
      d.collection("cards").createIndex({ ownerId: 1 }),
      d.collection("users").createIndex({ email: 1 }, { unique: true }),
      d.collection("files").createIndex({ ownerId: 1 }),
      d.collection("resets").createIndex({ expireAt: 1 }, { expireAfterSeconds: 0 }),
      d.collection("visitors").createIndex({ expireAt: 1 }, { expireAfterSeconds: 0 }),
      d.collection("events").createIndex({ day: 1, type: 1, key: 1 }, { unique: true }),
    ]).catch((e) => console.error("[db] index", e));
  }
  return d;
}
export const col = async <T extends object>(n: string): Promise<Collection<T>> => (await db()).collection<T>(n);

const mongoStore: RateStore = {
  async incr(key, windowSec) {
    const c = await col<{ _id: string; n: number; expireAt: Date }>("ratelimits"), now = new Date();
    const r = await c.findOneAndUpdate({ _id: key, expireAt: { $gt: now } }, { $inc: { n: 1 } }, { returnDocument: "after" });
    if (r) return r.n;
    await c.replaceOne({ _id: key }, { _id: key, n: 1, expireAt: new Date(now.getTime() + windowSec * 1000) }, { upsert: true });
    return 1;
  },
  async get(key) { return (await (await col<{ _id: string; n: number }>("ratelimits")).findOne({ _id: key }))?.n ?? 0; },
  async setBlock(key, sec) { await (await col<{ _id: string; n: number; expireAt: Date }>("ratelimits")).replaceOne({ _id: key }, { _id: key, n: 1, expireAt: new Date(Date.now() + sec * 1000) }, { upsert: true }); },
  async isBlocked(key) { return !!(await (await col<{ _id: string; expireAt: Date }>("ratelimits")).findOne({ _id: key, expireAt: { $gt: new Date() } })); },
};
export const limiter = createLimiter(mongoStore);

export async function clientIp(): Promise<string> {
  const h = await headers();
  return (h.get("x-forwarded-for")?.split(",")[0] || h.get("x-real-ip") || "0.0.0.0").trim();
}
export function sameOrigin(req: Request): boolean {
  const o = req.headers.get("origin"); if (!o) return req.headers.get("sec-fetch-site") !== "cross-site";
  try { return new URL(o).host === new URL(SITE_URL).host || new URL(o).host === req.headers.get("host"); } catch { return false; }
}

// ------------------------------------------------------------------ sessions (cookie signé, expiration, SameSite=Lax + contrôle d'origine)
const b64 = (b: Buffer | string) => Buffer.from(b).toString("base64url");
const sign = (p: string) => createHmac("sha256", secret()).update(p).digest("base64url");
export function makeSession(uid: string): string { const p = b64(JSON.stringify({ uid, exp: Date.now() + SESSION_DAYS * 86400000 })); return `${p}.${sign(p)}`; }
export function readSession(tok: string | undefined): string | null {
  if (!tok || !secret()) return null; const [p, s] = tok.split("."); if (!p || !s) return null;
  const a = Buffer.from(sign(p)), b = Buffer.from(s); if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  try { const j = JSON.parse(Buffer.from(p, "base64url").toString()); return j.exp > Date.now() ? j.uid : null; } catch { return null; }
}
export async function setSessionCookie(uid: string) { (await cookies()).set("sid", makeSession(uid), { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", maxAge: SESSION_DAYS * 86400 }); }
export async function clearSession() { (await cookies()).delete("sid"); }
export async function currentUser(): Promise<UserDoc | null> {
  const uid = readSession((await cookies()).get("sid")?.value); if (!uid) return null;
  return (await col<UserDoc>("users")).findOne({ _id: uid });
}
export const isOwner = (u: UserDoc | null) => !!u && !!env("OWNER_EMAIL") && u.email.toLowerCase() === env("OWNER_EMAIL").toLowerCase();

// ------------------------------------------------------------------ services externes (dégradation propre si pas de clé)
export const services = () => ({ google: !!(env("GOOGLE_CLIENT_ID") && env("GOOGLE_CLIENT_SECRET")), mail: !!env("RESEND_API_KEY"), r2: !!(env("R2_BUCKET") && env("R2_ACCOUNT_ID") && env("R2_ACCESS_KEY_ID") && env("R2_SECRET_ACCESS_KEY")), turnstile: !!env("TURNSTILE_SECRET") });
export async function verifyTurnstile(token: string | undefined, ip: string): Promise<boolean> {
  if (!env("TURNSTILE_SECRET")) return true; if (!token) return false;
  try { const r = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", { method: "POST", body: new URLSearchParams({ secret: env("TURNSTILE_SECRET"), response: token, remoteip: ip }) }); return !!(await r.json()).success; } catch { return false; }
}
export async function sendMail(to: string, subject: string, text: string): Promise<boolean> {
  if (!env("RESEND_API_KEY")) return false;
  try { const r = await fetch("https://api.resend.com/emails", { method: "POST", headers: { Authorization: `Bearer ${env("RESEND_API_KEY")}`, "Content-Type": "application/json" }, body: JSON.stringify({ from: env("MAIL_FROM") || `${SITE_NAME} <no-reply@${new URL(SITE_URL).hostname}>`, to, subject, text }) }); return r.ok; } catch { return false; }
}
let s3: S3Client | null = null;
const r2 = () => (s3 ??= new S3Client({ region: "auto", endpoint: `https://${env("R2_ACCOUNT_ID")}.r2.cloudflarestorage.com`, credentials: { accessKeyId: env("R2_ACCESS_KEY_ID"), secretAccessKey: env("R2_SECRET_ACCESS_KEY") } }));
export async function r2Put(key: string, body: Buffer, type: string) { await r2().send(new PutObjectCommand({ Bucket: env("R2_BUCKET"), Key: key, Body: body, ContentType: type })); }
export async function r2Delete(key: string): Promise<boolean> { try { await r2().send(new DeleteObjectCommand({ Bucket: env("R2_BUCKET"), Key: key })); return true; } catch (e) { console.error("[r2] delete", key, e); return false; } }
export const fileUrl = (key: string) => `${env("R2_PUBLIC_URL").replace(/\/$/, "")}/${key}`;

// ------------------------------------------------------------------ cartes
/** Lecture publique : inexistante, expirée, supprimée et bloquée renvoient toutes null (réponse neutre identique). */
export async function getPublicCard(id: string): Promise<CardDoc | null> {
  const ip = await clientIp();
  if (await limiter.blocked(ip)) return null;
  if (!CARD_ID_RE.test(id)) { await limiter.miss(ip); return null; }
  const c = await (await col<CardDoc>("cards")).findOne({ _id: id });
  if (!c || isExpired(c.expiresAt)) { await limiter.miss(ip); return null; }
  return c;
}
/** Supprime la carte puis ses fichiers cloud ; si le cloud échoue, le fichier reste référencé pour le nettoyage (pas d'état incohérent). */
export async function deleteCard(c: CardDoc) {
  const cards = await col<CardDoc>("cards");
  await cards.deleteOne({ _id: c._id });
  await col("reports").deleteMany({ cardId: c._id });
  if (c.sound.kind === "file" && c.sound.id) {
    const files = await col<FileDoc>("files"), others = await cards.countDocuments({ "sound.id": c.sound.id });
    if (!others) { const f = await files.findOne({ _id: c.sound.id }); if (f && (await r2Delete(f.key))) await files.deleteOne({ _id: f._id }); }
  }
}
export async function deleteFile(f: FileDoc) {
  if (!(await r2Delete(f.key))) return false;
  await (await col<FileDoc>("files")).deleteOne({ _id: f._id });
  await (await col<CardDoc>("cards")).updateMany({ "sound.id": f._id }, { $set: { sound: { kind: "none" } } });
  return true;
}
export async function deleteUserCascade(uid: string) {
  for (const c of await (await col<CardDoc>("cards")).find({ ownerId: uid }).toArray()) await deleteCard(c);
  for (const f of await (await col<FileDoc>("files")).find({ ownerId: uid }).toArray()) await deleteFile(f);
  await (await col<UserDoc>("users")).deleteOne({ _id: uid });
}
/** Nettoyage : cartes expirées (avec fichiers), fichiers orphelins. Appelé par le cron. */
export async function cleanup() {
  const cards = await col<CardDoc>("cards"), files = await col<FileDoc>("files");
  let expired = 0, orphans = 0;
  for (const c of await cards.find({ expiresAt: { $lte: new Date() } }).limit(500).toArray()) { await deleteCard(c); expired++; }
  const used = new Set((await cards.find({ "sound.kind": "file" }, { projection: { "sound.id": 1 } }).toArray()).map((c) => c.sound.id));
  for (const f of await files.find({ createdAt: { $lt: new Date(Date.now() - 86400000) } }).limit(500).toArray()) if (!used.has(f._id) && (await r2Delete(f.key))) { await files.deleteOne({ _id: f._id }); orphans++; }
  return { expired, orphans };
}

// ------------------------------------------------------------------ mesure d'audience sans cookie ni donnée personnelle
export async function track(type: string, key = "", extra?: { visitor?: string }) {
  try {
    const day = new Date().toISOString().slice(0, 10), ev = await col<{ day: string; type: string; key: string; n: number }>("events");
    await ev.updateOne({ day, type, key }, { $inc: { n: 1 } }, { upsert: true });
    if (extra?.visitor) {
      const v = await col<{ _id: string; expireAt: Date }>("visitors"), id = createHmac("sha256", secret() + day).update(extra.visitor).digest("hex").slice(0, 20);
      const r = await v.updateOne({ _id: id }, { $setOnInsert: { expireAt: new Date(Date.now() + 2 * 86400000) } }, { upsert: true });
      if (r.upsertedCount) await ev.updateOne({ day, type: "visitor", key: "" }, { $inc: { n: 1 } }, { upsert: true });
    }
  } catch (e) { console.error("[track]", e); }
}
export const newId = () => randomBytes(12).toString("hex");

// ------------------------------------------------------------------ admin : agrégats (l'admin ne lit pas les messages)
export async function adminStats(from: string, to: string) {
  const ev = await col<{ day: string; type: string; key: string; n: number }>("events");
  const rows = await ev.find({ day: { $gte: from, $lte: to } }).toArray();
  const sum = (type: string) => { const m: Record<string, number> = {}; for (const r of rows) if (r.type === type) m[r.key] = (m[r.key] ?? 0) + r.n; return m; };
  const perDay = (type: string) => { const m: Record<string, number> = {}; for (const r of rows) if (r.type === type) m[r.day] = (m[r.day] ?? 0) + r.n; return m; };
  const [users, cards, files, reports, bytes] = await Promise.all([
    (await col("users")).countDocuments(), (await col("cards")).countDocuments(), (await col("files")).countDocuments(), (await col("reports")).countDocuments({ open: true }),
    (await col<FileDoc>("files")).aggregate([{ $group: { _id: null, b: { $sum: "$bytes" } } }]).toArray(),
  ]);
  return {
    cardsPerDay: perDay("card_created"), byOccasion: sum("card_created"), byLang: sum("card_lang"), opensPerDay: perDay("card_opened"), visitorsPerDay: perDay("visitor"),
    funnel: { landing: Object.values(sum("landing")).reduce((a, b) => a + b, 0), studio: Object.values(sum("studio_start")).reduce((a, b) => a + b, 0), created: Object.values(sum("card_created")).reduce((a, b) => a + b, 0), shared: Object.values(sum("link_shared")).reduce((a, b) => a + b, 0), opened: Object.values(sum("card_opened")).reduce((a, b) => a + b, 0) },
    captures: sum("capture"), renderMs: sum("render_ms"), tiers: sum("tier"), countries: sum("country"), langs: sum("ui_lang"), blocks: sum("rl_block"), errors: sum("error"),
    totals: { users, cards, files, openReports: reports, storageBytes: (bytes[0] as { b?: number } | undefined)?.b ?? 0, signups: Object.values(sum("signup")).reduce((a, b) => a + b, 0) },
  };
}
