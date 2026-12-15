"use client";
// components/SoundPlayer.tsx — petit lecteur en bas à droite (~100 px) : titre discret, barres animées, lecture/pause
import { useEffect, useRef } from "react";
import { I } from "./Icons";

export function drawPlayerWidget(ctx: CanvasRenderingContext2D, w: number, h: number, title: string, level: number, t: number, playing: boolean) {
  const u = Math.min(w, h) / 400, ww = 100 * Math.max(1, u * 1.1), hh = 46 * Math.max(1, u * 1.1), x = w - ww - 12 * u - 6, y = h - hh - 12 * u - 6;
  ctx.save(); ctx.fillStyle = "rgba(14,15,24,.72)"; ctx.strokeStyle = "rgba(255,255,255,.18)"; ctx.lineWidth = 1; ctx.beginPath(); ctx.roundRect(x, y, ww, hh, hh / 3); ctx.fill(); ctx.stroke();
  ctx.font = `${Math.max(8, 8.5 * u)}px "Noto Sans",sans-serif`; ctx.fillStyle = "rgba(255,255,255,.7)"; ctx.textBaseline = "top"; ctx.textAlign = "left";
  let s = title; while (ctx.measureText(s).width > ww - 14 && s.length > 3) s = s.slice(0, -2); ctx.fillText(s === title ? s : s + "…", x + 8, y + 6 * u);
  for (let i = 0; i < 12; i++) { const a = playing ? 0.2 + (0.35 + level) * Math.abs(Math.sin(t * 5 + i * 1.7)) : 0.12, bh = a * hh * 0.45; ctx.fillStyle = "#fff"; ctx.fillRect(x + 8 + i * ((ww - 16) / 12), y + hh - 7 * u - bh, 3 * u, bh); }
  ctx.restore();
}

export default function SoundPlayer({ title, playing, level, onToggle, label }: { title: string; playing: boolean; level: () => number; onToggle: () => void; label: { play: string; pause: string } }) {
  const cv = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    let raf = 0; const c = cv.current!, g = c.getContext("2d")!;
    const loop = (ms: number) => { g.clearRect(0, 0, c.width, c.height); g.fillStyle = "#fff"; const lv = level(); for (let i = 0; i < 12; i++) { const a = playing ? 0.2 + (0.35 + lv) * Math.abs(Math.sin(ms / 200 + i * 1.7)) : 0.12, bh = a * 26; g.fillRect(2 + i * 6, 30 - bh, 3, bh); } raf = requestAnimationFrame(loop); };
    raf = requestAnimationFrame(loop); return () => cancelAnimationFrame(raf);
  }, [level, playing]);
  return (
    <div dir="ltr" style={{ position: "absolute", right: 12, bottom: 12, width: 104, background: "rgba(14,15,24,.72)", border: "1px solid rgba(255,255,255,.18)", borderRadius: 16, color: "#fff", padding: "6px 8px 6px", backdropFilter: "blur(8px)", zIndex: 5 }}>
      <div style={{ fontSize: 9, opacity: .7, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", lineHeight: 1.3 }}>{title}</div>
      <div style={{ display: "flex", alignItems: "flex-end", justifyContent: "space-between", gap: 4 }}>
        <canvas ref={cv} width={74} height={32} aria-hidden="true" />
        <button onClick={onToggle} aria-label={playing ? label.pause : label.play} style={{ all: "unset", cursor: "pointer", width: 48, height: 48, margin: "-8px -8px -6px 0", display: "grid", placeItems: "center" }}>
          <span style={{ width: 26, height: 26, borderRadius: 13, background: "#fff", color: "#111", display: "grid", placeItems: "center" }}>{playing ? <I.pause width={13} height={13} /> : <I.play width={13} height={13} />}</span>
        </button>
      </div>
    </div>
  );
}
