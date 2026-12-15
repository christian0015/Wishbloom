// lib/youtube.ts — lecture d'un lien YouTube : identifiant + instant de départ (t=108, t=1m48s, start=108)
export function parseYouTube(u: string): { id: string; start: number } | null {
  try {
    const x = new URL(u.trim()), h = x.hostname.replace(/^www\.|^m\./, "");
    const id = h === "youtu.be" ? x.pathname.slice(1) : h === "youtube.com" || h === "music.youtube.com" ? (x.searchParams.get("v") ?? x.pathname.split("/").filter(Boolean).pop() ?? "") : "";
    if (!/^[A-Za-z0-9_-]{11}$/.test(id)) return null;
    const raw = x.searchParams.get("t") ?? x.searchParams.get("start") ?? (x.hash.match(/t=([^&]+)/)?.[1] ?? "");
    let start = 0;
    const m = raw.match(/^(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s?)?$/);
    if (m && raw) start = (+(m[1] ?? 0)) * 3600 + (+(m[2] ?? 0)) * 60 + (+(m[3] ?? 0));
    return { id, start: Math.min(start, 6 * 3600) };
  } catch { return null; }
}
