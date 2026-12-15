// app/(plain)/layout.tsx — racine pour l'admin et les erreurs (sans fond WebGL)
import "../globals.css";
export const metadata = { robots: { index: false, follow: false } };
export default function Layout({ children }: { children: React.ReactNode }) { return <html lang="en"><body>{children}</body></html>; }
