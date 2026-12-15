// app/(site)/[lang]/layout.tsx — mise en page racine du site : langue, sens (RTL miroir), polices auto-hébergées, fond WebGL
import type { Metadata } from "next";
import "@fontsource-variable/bricolage-grotesque";
import "@fontsource/noto-sans/400.css"; import "@fontsource/noto-sans/600.css";
import "@fontsource/noto-sans-arabic/400.css"; import "@fontsource/noto-sans-arabic/600.css"; import "@fontsource/noto-kufi-arabic/600.css";
import "@fontsource/pinyon-script/400.css";
import "../../globals.css";
import GlassField from "@/components/GlassField";
import { LANGS, RTL, SITE_NAME, SITE_URL, type Lang } from "@/lib/config";
import { isLang } from "@/lib/i18n";
import { notFound } from "next/navigation";

export const generateStaticParams = () => LANGS.map((lang) => ({ lang }));
export const metadata: Metadata = { metadataBase: new URL(SITE_URL), applicationName: SITE_NAME };

export default async function Layout({ children, params }: { children: React.ReactNode; params: Promise<{ lang: string }> }) {
  const { lang } = await params; if (!isLang(lang)) notFound();
  return (
    <html lang={lang} dir={RTL[lang as Lang] ? "rtl" : "ltr"}>
      <head><meta name="color-scheme" content="light" /><meta name="theme-color" content="#dadada" /></head>
      <body><GlassField />{children}</body>
    </html>
  );
}
