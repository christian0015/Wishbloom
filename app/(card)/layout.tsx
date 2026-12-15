// app/(card)/layout.tsx — racine des pages de cartes : noindex, aucun fond de site, polices Noto de la scène
import type { Metadata, Viewport } from "next";
import "@fontsource-variable/bricolage-grotesque";
import "@fontsource/noto-sans/400.css"; import "@fontsource/noto-sans/600.css"; import "@fontsource/noto-sans-arabic/400.css"; import "@fontsource/noto-kufi-arabic/600.css";
import "@fontsource/pinyon-script/400.css";
import "../globals.css";
export const metadata: Metadata = { robots: { index: false, follow: false, nocache: true }, referrer: "no-referrer" };
export const viewport: Viewport = { width: "device-width", initialScale: 1, viewportFit: "cover", themeColor: "#07080d" };
export default function Layout({ children }: { children: React.ReactNode }) {
  return <html lang="en"><head></head><body style={{ background: "#07080d" }}>{children}</body></html>;
}
