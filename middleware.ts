// middleware.ts — routage par préfixe de langue (détection mémorisée) ; en-tête noindex sur les cartes
import { NextResponse, type NextRequest } from "next/server";

const LANGS = ["en", "fr", "ar"];
export function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;
  const first = pathname.split("/")[1];
  if (LANGS.includes(first)) { const res = NextResponse.next(); res.cookies.set("lang", first, { path: "/", maxAge: 31536000, sameSite: "lax" }); return res; }
  const saved = req.cookies.get("lang")?.value;
  let lang = saved && LANGS.includes(saved) ? saved : "";
  if (!lang) for (const part of (req.headers.get("accept-language") ?? "").split(",")) { const l = part.trim().slice(0, 2).toLowerCase(); if (LANGS.includes(l)) { lang = l; break; } }
  const url = req.nextUrl.clone(); url.pathname = `/${lang || "en"}${pathname === "/" ? "" : pathname}`;
  return NextResponse.redirect(url);
}
export const config = { matcher: ["/((?!api|_next|c/|dev/|admin|fonts|sounds|favicon|.*\\..*).*)"] };
