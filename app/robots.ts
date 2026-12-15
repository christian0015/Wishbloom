// app/robots.ts — les cartes, l'admin, l'API et le studio ne sont jamais indexés
import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/config";
export default function robots(): MetadataRoute.Robots { return { rules: [{ userAgent: "*", allow: "/", disallow: ["/c/", "/admin", "/api/", "/*/studio", "/*/account"] }], sitemap: `${SITE_URL}/sitemap.xml` }; }
