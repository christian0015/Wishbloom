"use client";
// components/DevHarness.tsx — banc d'essai (désactivé hors ENABLE_DEV_TESTS=1) : expose le moteur et la capture à un navigateur automatisé
import { useEffect, useRef } from "react";
import SceneView from "./SceneView";
import { openSink, planVideo, recordLive, renderOffline } from "@/lib/capture";
import type { SceneConfig, SceneEngine } from "@/lib/scene/engine";

const cfg: SceneConfig = { occasion: "heart", name: "Angel", message: "Test", sender: "", lang: "en", palette: "rose", decor: "sparks", intro: "default", multilingual: true, keywords: [], hud: true, settings: {}, seed: 3, detail: 1.5 };
export default function DevHarness({ occasion = "heart" }: { occasion?: string }) {
  const eng = useRef<SceneEngine | null>(null);
  useEffect(() => {
    (window as unknown as { __h: unknown }).__h = {
      ready: () => !!eng.current?.isReady,
      async capture(o: { ratio: "16:9" | "9:16"; res: string; fps: number; seconds: number; stream?: boolean }) {
        (globalThis as { __capStreamMB?: number }).__capStreamMB = o.stream ? 0 : undefined; // force le chemin « flux direct » pour le test
        (window as unknown as { showSaveFilePicker?: unknown }).showSaveFilePicker = undefined; // force le repli OPFS (pas de sélecteur en mode automatisé)
        const e = eng.current!, opts = { ...o, watermark: "t", name: "t" }, plan = planVideo(opts), t0 = performance.now();
        try {
          const sink = await openSink("t." + plan.ext, plan.ext, plan.mime);
          const b = plan.offline ? await renderOffline(e, opts, sink) : await recordLive(e, opts, sink);
          const buf = new Uint8Array(await b!.arrayBuffer()), txt = (a: number) => String.fromCharCode(...buf.slice(a, a + 4));
          return { ok: true, plan, bytes: buf.length, ftyp: txt(4), hasMoov: new TextDecoder("latin1").decode(buf).includes("moov"), ms: Math.round(performance.now() - t0), kind: sink.kind };
        } catch (err) { return { ok: false, plan, error: String((err as Error).message), name: (err as Error).name, stack: String((err as Error).stack).split("\n").slice(0, 6).join(" | ") }; }
      },
    };
  }, []);
  return <SceneView cfg={{ ...cfg, occasion }} id="dev" interactive engineRef={eng} style={{ position: "fixed", inset: 0, background: "#000" }} />;
}
