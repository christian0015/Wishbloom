# CLAUDE.md — Cartes de vœux 3D (nom de travail : SITE_NAME dans lib/config.ts)

> Ce fichier remplace le brief initial et décrit l'état réel du projet.

## État réel (lire en premier)
Vérifié (v1.7) : `npm install`, `tsc --noEmit` (0 erreur), `next build` (42 pages), 19 tests Node, et un vrai Chromium headless (WebGL logiciel) pour : landing, studio, enveloppe, carte sans son, menu mobile, répulsion ASCII, export vidéo hors ligne (2K 24 fps et 1080p 90 fps, chemins « bloc » et « flux direct »). Pas testé : GPU réel, encodeur H.264 matériel (le Chromium de test utilise VP9), appareils tactiles réels, HTTPS/gyroscope, MongoDB/R2/Google/e-mail (pas de clés).
Pages de test sans base : `ENABLE_DEV_TESTS=1` puis `/dev/card?sound=preset|none&o=<occasion>` et `/dev/capture?o=<occasion>`.

## Stack
Next.js 15 (App Router) + React 19, Three.js (shaders maison, sans R3F), MongoDB Atlas, Cloudflare R2 (S3), Resend (e-mail), Turnstile (facultatif). Compatible Vercel (cron dans vercel.json). Polices Noto auto-hébergées via @fontsource (`scripts/fetch-fonts.mjs`, postinstall).

## Carte des fichiers
- `lib/config.ts` : SITE_NAME, langues, limites, constantes de limitation (RATE) et de capture.
- `lib/occasions.ts` : REGISTRE UNIQUE des occasions (forme, palettes, décors, position du prénom, intro, musique, reflets, textes SEO en/fr/ar).
- `lib/shapes.ts` + `lib/scene/mesh.ts` : formes 3D ASCII (bague, diamants, sapin, astral, gâteau, amitié symbole/duo, rose) par maillages et surfaces gonflées échantillonnées.
- `lib/scene/ascii.ts` : rasteriseur ASCII pur (z-buffer, ombrage, contours `/ \ | -`, étoiles à branches, reflet de sol, flamme dynamique). `lib/words.ts` : 82 langues du « je t'aime » + disposition du cœur en rangées de mots sur deux faces.
- `lib/scene/engine.ts` : moteur Three (cœur = mots instanciés GPU, atlas de mots Canvas 2D ; ASCII = quad plein écran + texture de données ; bloom, profondeur de champ, qualité adaptative, interaction). `atlas.ts`, `overlay.ts` (prénom, message, HUD, panneau de code en Canvas 2D).
- `lib/capture.ts`, `lib/audio.ts` : capture image/vidéo (direct MediaRecorder ; rendu hors ligne WebCodecs + mp4-muxer) ; sons (mp3 sinon boucles Web Audio) et YouTube IFrame officiel.
- `lib/security.ts` (pur, testé) et `lib/server.ts` (MongoDB, limitation persistante TTL, sessions signées, R2, cascade, agrégats admin). `lib/i18n.ts` : en/fr/ar.
- `app/(site)/[lang]/…` : landing, studio, occasions/[slug] (SEO), legal, account. `app/(card)/c/[id]` : carte (noindex). `app/(plain)/admin`. `app/api/*` : cards, report, track, auth, account, admin, cron. `middleware.ts` : préfixe de langue.
- `components/` : GlassField (fond WebGL + verre), SceneView, Studio, CardView, CapturePanel, SoundPlayer, Landing, Account, Icons.

## Réglages d'une carte (v1.1)
Studio en 5 étapes : occasion, mots (prénom, message, police), style et effets (palette, décor + quantité + mouvement + vitesse, détail, effets post-traitement : lueur, franges de couleur, coins sombres, grain, balayage), son et intro (écoute avant validation, code intro/plein, détails techniques), partage. Tout est stocké dans `card.style` (validé et borné dans `parseCardInput`). Polices : Pinyon Script (défaut, rendu « étain qui fond » en Canvas 2D), Great Vibes, Playfair, Cormorant, Cinzel, Syne ; Aref Ruqaa pour la calligraphie arabe.
Chronologie : si le code est affiché, il défile 2 s, puis le visuel démarre 200 ms après (`SceneEngine.delay`). Assemblage ~3,4 s ; chaque forme a sa propre construction (`order` + `spawn` dans lib/shapes.ts : bague bas→griffes→gemme, sapin tronc→feuillage→guirlande→boules→cadeau→étoile, rose tige→feuilles→pétales du centre).
Les palettes colorent réellement les formes via `role` des pièces. Qualité : `detail` multiplie la grille et les points ; la qualité adaptative ne dégrade qu'après 3 fenêtres lentes (et jamais pendant les 4 premières secondes) pour ne plus éteindre le bloom.

## v1.2
Qualité : plus aucune dégradation en cours de route (le « adaptateur » qui coupait le bloom est supprimé ; bloom et profondeur de champ actifs sur tous les niveaux, bloom en demi-résolution, budget de pixels fixe). Code d'intro : écrit en entier en 2,8 s, le visuel démarre 200 ms après. YouTube : `t=` / `start=` pris en compte (lib/youtube.ts), la boucle revient à l'instant choisi. Verre WebGL : chaque élément `[data-glass]` a son propre canvas enfant (forme = celle de l'élément), fini le décalage. Signe zodiacal : marqueur agrandi, anneaux, rayons et faisceau. Gouttes d'étain : nées au bas réel des lettres (lecture des pixels).

## v1.3
- **Premier chargement :** le moteur three.js est importé à la demande (`await import` dans SceneView) ; `lib/scene/env.ts` porte les helpers légers ; la feuille de polices Noto n'est plus bloquante (injectée par `ensureSceneFontCss`) ; l'atlas de mots est dessiné tout de suite avec les polices système puis redessiné quand les Noto sont chargées ; une affiche (`public/occasions/images/<id>.webp`) s'affiche instantanément et s'efface quand la 3D est prête. `npm run dev` utilise Turbopack ; mesurer le vrai temps avec `npm run preview` (build de production) : le mode dev compile à la volée et gonfle les temps.
- **Caméra cinématique** (`lib/scene/cine.ts`, option Off par défaut ; Off = rendu strictement identique) : boucle de 7 plans (rapprochement, changement d'angle et de hauteur, glissé sur la matière), jamais plus loin que la distance initiale. Cœur : caméra 3D réelle + option plan sur le mot central. ASCII : zoom tempéré + plus de points (`pointBoost`).
- **Mot central du cœur :** un « I love you » fixe par face (toujours en anglais, jamais traduit), même taille que les autres, qui ne change jamais.
- **HUD :** libellés en en/fr/ar, i/s (fps) mesurés en direct, affichés sous t ; le « 30 fps » du panneau de code suit la même mesure (ou la cadence de capture). Éclats = nombre de points de reflet brillants à l'instant t.
- **Export :** bouton visible sur la carte et dans l'aperçu du studio. Vidéo écrite en flux sur le disque (File System Access, sinon OPFS) via mp4-muxer `StreamTarget`, contre-pression, niveau H.264 calculé selon macroblocs/s (4K 120 = niveau 6.0) avec repli VP9. Mémoire en dernier recours (petits fichiers).
- **Nom de l'app :** `NEXT_PUBLIC_SITE_NAME` (ou `SITE_NAME`), lu à la compilation : redémarrer après modification. Utilisé partout, y compris le HUD.
- `scripts/make-posters.py` (illustrations hors navigateur) et `scripts/capture-occasions.mjs` (vraies captures, Playwright, à lancer une fois le site compilé).

## v1.4
Galerie de la landing : images seules (aucune scène concurrente) ; la scène live reste sur la page de chaque occasion. Hero, studio et page d'occasion : barre de chargement fine aux couleurs de l'occasion (étapes réelles : import du moteur, initialisation, première image) au lieu d'une affiche. HUD et panneau de code : libellés en anglais dans toutes les langues, fps = valeur mesurée. Menu de la carte : capture, langue, signaler. Studio : plus de bouton d'enregistrement (réservé à la carte).

## v1.5
- Header de la landing : bouton « Compte » (menu : Compte / Modifier une carte avec son identifiant puis son code). `canUseExpiry` : « sans expiration » réservé aux comptes (POST et PATCH, côté serveur + message dans le studio).
- Taille des mots (cœur) : `style.wordScale` 0,6-1,6, indépendante de la quantité (`detail` = nombre de rangées, inchangé). Détail 0,6-4 (défaut 1,5), plafonné par niveau d'appareil au démarrage (low 2, mid 3, high 4). Effets par défaut : franges 0,7, grain 0,3, balayage 0,3.
- Carte : aucune fenêtre d'ouverture sans son (le gyroscope iOS est alors demandé au premier toucher). Avec son : enveloppe (rabat 3D, doublure à motif, sceau « Ouvrir » localisé) + bouton son activé/coupé. Gyroscope : neutre = position à l'ouverture, lissage, amplitude accrue ; exige HTTPS sur mobile.

## v1.6
- Espace compte : chaque carte a « Modifier » → `/<lang>/studio?edit=<id>` ; le propriétaire (session) arrive pré-rempli, sans code (`GET /api/cards/:id` renvoie `owned` pour la session ou un code valide, tentatives limitées). Le code de modification reste pour les non-connectés. L'expiration n'est envoyée que si l'utilisateur la change (sinon elle est conservée) ; un fichier audio ne peut être associé que par son propriétaire. Suppression : confirmation avant carte et fichier.
- Loaders : `components/Loader.tsx` (barre indéterminée + lignes d'attente) dans le compte (session, cartes, fichiers) et `app/(plain)/admin/loading.tsx` : plus d'état « vide » qui clignote.

## v1.7 (corrections trouvées en testant dans un vrai navigateur)
- **Export lourd :** cause réelle de l'échec sur tout ce qui est > 1080p ou > 60 i/s : le muxeur MP4 exigeait une durée sur chaque image vidéo (`VideoFrame.duration`), absente. Mon message « espace insuffisant » était trompeur (« colorSpace » contient « space ») : les messages ne sont plus devinés par regex, la vraie cause est affichée. Petits fichiers : MP4 assemblé puis écrit d'un bloc (comme les options légères) ; > 64 Mo : flux direct sur disque.
- **Polices auto-hébergées :** le script ne reconnaissait pas le format des feuilles fontsource (404) ; corrigé (`npm install` régénère `public/fonts`, ~19 Mo, non versionné).
- **Studio :** `Radio` était utilisé avant sa déclaration (plantage serveur 500) ; composants sortis du rendu.
- Canvas tactiles du hero, du studio et de la page d'occasion : `touch-action: pan-y` (le défilement vertical reste au navigateur ; glissement horizontal = rotation, toucher = pulsation). Menu mobile unique (carte+) : Créer / Langue / Compte + modifier. Répulsion des caractères au survol/toucher sur toutes les formes ASCII.

## Flux
Création : Studio → POST /api/cards (champ piège, Turnstile, limitation, validation par liste blanche) → id `prenom-ab1234` (crypto, collisions gérées) + code de modification affiché une fois (HMAC stocké). Ouverture : /c/id → réponse neutre identique si absent/expiré/supprimé/bloqué ; 10 ids inexistants en 10 min → blocage 1 h (MongoDB TTL). Expiration : lecture refusée dès la date, cron quotidien supprime cartes + fichiers R2, TTL +7 j en filet. Compte : Google ou e-mail (scrypt) ; audio perso réservé aux comptes, signature de fichier vérifiée. Capture : légères en direct, lourdes en hors ligne avec estimation chronométrée.

## Ajouter une occasion
Ajouter une entrée dans `OCCASIONS` (lib/occasions.ts) ; si besoin une fonction dans `lib/shapes.ts` et son `case` dans `buildShape`. Landing, studio, SEO, sitemap et admin suivent automatiquement.

## Variables d'environnement
Voir `.env.example` (MongoDB, AUTH_SECRET, OWNER_EMAIL, Google, Resend, R2, Turnstile, CRON_SECRET, SITE_URL, NEXT_PUBLIC_SITE_NAME).

## Commandes
`npm install` · `npm run dev` · `npm run build` · `npm test` · `npm run preview:ascii -- rose 9 104 100 /tmp/f.json`

## Décisions
Studio à `/<lang>/studio` (préfixe de langue). Cœur = mots ; autres occasions = ASCII (demande de l'owner). Message dessiné en texte lumineux tapé (lisibilité d'abord) et non avec les mots eux-mêmes. HUD « letters/glints/rotation » et panneau de code (intro 2 s, ou plein) pour retrouver le style des références. Fond du site et boutons en shader (réfraction, dispersion chromatique par canal, alpha) via un seul canvas. Mots de passe : scrypt. Sessions : cookie signé maison (pas de NextAuth).

## Limites connues
- Fond de verre WebGL : le décalage DOM/WebGL au défilement est réduit (rendu synchrone sur `scroll`, verre retiré des grandes surfaces) mais pas supprimé par construction ; à valider visuellement.
- Aucun test navigateur ni profil mobile émulé : fluidité 60 fps non mesurée ; GLSL non compilé.
- 82 langues (< 100 visées) : traductions retenues seulement si sûres, à faire relire avant publication.
- Duo de silhouettes et gemmes : géométrie à affiner en direction artistique (le duo « dos à dos » se fond en bloc).
- Audio YouTube : jamais capturé ; mp3 non fournis (boucles générées). Durée audio vérifiée côté serveur seulement pour mp3.
- Rendu hors ligne : l'audio n'est pas mixé image par image (vidéo muette hors direct) ; WebCodecs requis, repli direct sinon. L'encodage 4K 120 i/s dépend de l'encodeur matériel de la machine.
- Affiches : illustrations générées hors navigateur (le cœur y est approximatif) ; à remplacer par de vraies captures.
- Admin : tableaux simples, graphiques à ajouter.
