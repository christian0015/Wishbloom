// app/sitemap.ts — pages publiques uniquement (landing + une page par occasion) ; jamais de carte
import type { MetadataRoute } from "next";
import { LANGS, SITE_URL } from "@/lib/config";
import { OCCASIONS } from "@/lib/occasions";
export default function sitemap(): MetadataRoute.Sitemap {
  const alt = (p: string) => ({ languages: Object.fromEntries(LANGS.map((l) => [l, `${SITE_URL}/${l}${p}`])) });
  return [...LANGS.map((l) => ({ url: `${SITE_URL}/${l}`, alternates: alt("") })), ...LANGS.flatMap((l) => OCCASIONS.map((o) => ({ url: `${SITE_URL}/${l}/occasions/${o.id}`, alternates: alt(`/occasions/${o.id}`) })))];
}
