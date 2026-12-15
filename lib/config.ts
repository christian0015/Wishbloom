// lib/config.ts — constantes uniques du produit (nom, limites, durées). Rien n'est codé en dur ailleurs.
// Nom du produit : NEXT_PUBLIC_SITE_NAME (visible côté client, lu à la compilation) ou SITE_NAME (serveur). Redémarrer/recompiler après changement.
export const SITE_NAME = process.env.NEXT_PUBLIC_SITE_NAME || process.env.SITE_NAME || "Voeux3D";
export const SITE_HANDLE = SITE_NAME.toLowerCase().replace(/[^a-z0-9]+/g, "") || "app";
export const LANGS = ["en", "fr", "ar"] as const;
export type Lang = (typeof LANGS)[number];
export const DEFAULT_LANG: Lang = "en";
export const RTL: Record<Lang, boolean> = { en: false, fr: false, ar: true };

export const LIMITS = {
  name: 40, sender: 40, message: 280, keyword: 24, keywords: 5,
  audioBytes: 10 * 1024 * 1024, audioSeconds: 300,
  editCodeLen: 12,
};
export const EXPIRY_CHOICES = { "7d": 7, "30d": 30, "90d": 90, "1y": 365, never: 0 } as const;
export type ExpiryChoice = keyof typeof EXPIRY_CHOICES;

/** Limitation persistante (MongoDB, TTL). Valeurs réglables. */
export const RATE = {
  missWindowSec: 10 * 60, missMax: 10, blockSec: 60 * 60,
  create: { max: 12, windowSec: 60 * 60 },
  edit: { max: 30, windowSec: 60 * 60 },
  auth: { max: 10, windowSec: 15 * 60 },
  report: { max: 6, windowSec: 60 * 60 },
  upload: { max: 10, windowSec: 60 * 60 },
  mail: { max: 5, windowSec: 60 * 60 },
};

export const CAPTURE = {
  ratios: { "16:9": [16, 9], "9:16": [9, 16] } as Record<string, [number, number]>,
  heights: { "720p": 720, "1080p": 1080, "2K": 1440, "4K": 2160 } as Record<string, number>,
  fps: [24, 30, 60, 90, 120], durations: [5, 10, 15, 30], defaultDuration: 10,
  light: { res: ["720p", "1080p"], fps: [24, 30, 60] },
};
export const SESSION_DAYS = 30;
export const SITE_URL = process.env.SITE_URL || "http://localhost:3000";
