// lib/scene/env.ts — détection d'environnement, sans dépendance à three (le moteur est chargé à la demande)
export type Tier = "low" | "mid" | "high";
export function isInAppBrowser(): boolean { return typeof navigator !== "undefined" && /FBAN|FBAV|Instagram|TikTok|musical_ly|Line\/|WhatsApp|Snapchat|MicroMessenger/i.test(navigator.userAgent); }
export function webglOk(): boolean { try { return !!document.createElement("canvas").getContext("webgl2"); } catch { return false; } }
export function detectTier(): Tier {
  if (typeof navigator === "undefined") return "mid";
  const n = navigator as Navigator & { deviceMemory?: number };
  let score = (n.hardwareConcurrency || 4) + (n.deviceMemory || 4);
  if (/Android|iPhone|iPad|Mobile/i.test(n.userAgent)) score -= 2;
  if (isInAppBrowser()) score -= 2;
  return score <= 6 ? "low" : score <= 10 ? "mid" : "high";
}
