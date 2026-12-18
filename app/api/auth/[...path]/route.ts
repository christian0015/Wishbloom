// app/api/auth/[...path]/route.ts — inscription, connexion, mot de passe oublié, Google (OAuth code flow), déconnexion
import { createHash, randomBytes } from "node:crypto";
import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { RATE, SITE_URL } from "@/lib/config";
import { checkPassword, clean, emailOk, hashPassword } from "@/lib/security";
import { clearSession, clientIp, col, currentUser, env, isOwner, limiter, newId, sameOrigin, sendMail, services, setSessionCookie, track, type UserDoc } from "@/lib/server";

export const runtime = "nodejs";
type Ctx = { params: Promise<{ path: string[] }> };
const J = (d: unknown, s = 200) => NextResponse.json(d, { status: s });
const sha = (s: string) => createHash("sha256").update(s).digest("hex");

export async function GET(req: Request, { params }: Ctx) {
  const [a, b] = (await params).path;
  if (a === "me") { const u = await currentUser(); return J({ user: u && { email: u.email, name: u.name, lang: u.lang, owner: isOwner(u) }, services: services() }); }
  if (a === "google" && !b) {
    if (!services().google) return J({ error: "google_off" }, 503);
    const state = randomBytes(16).toString("hex"); (await cookies()).set("oauth_state", state, { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", maxAge: 600, path: "/" });
    const q = new URLSearchParams({ client_id: env("GOOGLE_CLIENT_ID"), redirect_uri: `${SITE_URL}/api/auth/google/callback`, response_type: "code", scope: "openid email profile", state, prompt: "select_account" });
    return NextResponse.redirect(`https://accounts.google.com/o/oauth2/v2/auth?${q}`);
  }
  if (a === "google" && b === "callback") {
    const url = new URL(req.url), st = (await cookies()).get("oauth_state")?.value;
    if (!st || st !== url.searchParams.get("state") || !url.searchParams.get("code")) return NextResponse.redirect(`${SITE_URL}/?auth=error`);
    try {
      const t = await (await fetch("https://oauth2.googleapis.com/token", { method: "POST", body: new URLSearchParams({ code: url.searchParams.get("code")!, client_id: env("GOOGLE_CLIENT_ID"), client_secret: env("GOOGLE_CLIENT_SECRET"), redirect_uri: `${SITE_URL}/api/auth/google/callback`, grant_type: "authorization_code" }) })).json();
      const info = await (await fetch("https://openidconnect.googleapis.com/v1/userinfo", { headers: { Authorization: `Bearer ${t.access_token}` } })).json();
      if (!info.email || !info.email_verified) throw new Error("email");
      const users = await col<UserDoc>("users"), email = String(info.email).toLowerCase();
      let u = await users.findOne({ email });
      if (!u) { u = { _id: newId(), email, name: clean(info.name, 60), googleId: info.sub, lang: "en", createdAt: new Date(), lastSeen: new Date(), role: "user" }; await users.insertOne(u); await track("signup"); }
      else await users.updateOne({ _id: u._id }, { $set: { lastSeen: new Date(), googleId: info.sub } });
      await setSessionCookie(u._id); (await cookies()).delete("oauth_state");
      return NextResponse.redirect(`${SITE_URL}/${u.lang || "en"}/account`);
    } catch (e) { console.error("[auth] google", e); return NextResponse.redirect(`${SITE_URL}/?auth=error`); }
  }
  return J({ error: "not_found" }, 404);
}

export async function POST(req: Request, { params }: Ctx) {
  if (!sameOrigin(req)) return J({ error: "origin" }, 403);
  const [a] = (await params).path; const ip = await clientIp();
  if (a === "logout") { await clearSession(); return J({ ok: true }); }
  if (!(await limiter.allow("auth", ip, RATE.auth.max, RATE.auth.windowSec))) { await track("rl_block", "auth"); return J({ error: "rate" }, 429); }
  if (!services().mail) return J({ error: "mail_off" }, 503); // sans e-mail : connexion Google seule
  const b = (await req.json().catch(() => ({}))) as Record<string, string>, users = await col<UserDoc>("users");
  const email = String(b.email ?? "").trim().toLowerCase();
  if (a === "register") {
    if (!emailOk(email) || String(b.password ?? "").length < 8 || b.password.length > 200) return J({ error: "invalid" }, 400);
    if (await users.findOne({ email })) return J({ error: "exists" }, 409);
    const u: UserDoc = { _id: newId(), email, passHash: await hashPassword(b.password), lang: ["en", "fr", "ar"].includes(b.lang) ? b.lang : "en", createdAt: new Date(), lastSeen: new Date(), role: "user" };
    await users.insertOne(u); await track("signup"); await setSessionCookie(u._id); return J({ ok: true });
  }
  if (a === "login") {
    const u = await users.findOne({ email });
    if (!u?.passHash || !(await checkPassword(String(b.password ?? ""), u.passHash))) return J({ error: "credentials" }, 401);
    await users.updateOne({ _id: u._id }, { $set: { lastSeen: new Date() } }); await setSessionCookie(u._id); return J({ ok: true });
  }
  if (a === "forgot") {
    if (!(await limiter.allow("mail", ip, RATE.mail.max, RATE.mail.windowSec))) return J({ error: "rate" }, 429);
    const u = await users.findOne({ email });
    if (u) { const tok = randomBytes(24).toString("hex"); await (await col<{ _id: string; uid: string; expireAt: Date }>("resets")).insertOne({ _id: sha(tok), uid: u._id, expireAt: new Date(Date.now() + 3600_000) }); await sendMail(email, "Password reset", `${SITE_URL}/en/account?reset=${tok}`); }
    return J({ ok: true }); // réponse identique, qu'on connaisse l'adresse ou non
  }
  if (a === "reset") {
    const r = await (await col<{ _id: string; uid: string; expireAt: Date }>("resets")).findOneAndDelete({ _id: sha(String(b.token ?? "")), expireAt: { $gt: new Date() } });
    if (!r || String(b.password ?? "").length < 8) return J({ error: "invalid" }, 400);
    await users.updateOne({ _id: r.uid }, { $set: { passHash: await hashPassword(b.password) } }); return J({ ok: true });
  }
  return J({ error: "not_found" }, 404);
}
