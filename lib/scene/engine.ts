// lib/scene/engine.ts — moteur WebGL (Three.js) : cœur de mots instanciés (GPU) + rendu ASCII plein écran + bloom.
// Toute l'animation est une fonction pure du temps `t` et de graines : renderAt(t) est identique en direct et hors ligne.
import * as THREE from "three";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { ShaderPass } from "three/examples/jsm/postprocessing/ShaderPass.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import { AsciiScene, CHARSET, TIMELINE } from "./ascii.ts";
import { buildGlyphAtlas, buildWordAtlas, scriptOf, type WordAtlas } from "./atlas.ts";
import { drawOverlay, layoutZones, type OverlayCfg, type Zones } from "./overlay.ts";
import { FONT_VARIANTS, LOVE_WORDS, layoutHeart, type Word } from "../words.ts";
import { OCCASIONS, occasionById, shapeKey, type Decor } from "../occasions.ts";
import { hashString } from "../rng.ts";
import { loadFonts } from "../fonts.ts";

THREE.ColorManagement.enabled = false;

import { detectTier, type Tier } from "./env.ts";
import { cine as cinePath } from "./cine.ts";
import { dict } from "../i18n.ts";
import { SITE_HANDLE } from "../config.ts";
export { detectTier, isInAppBrowser, webglOk, type Tier } from "./env.ts";
export interface SceneConfig {
  occasion: string; name: string; message: string; sender: string; lang: "en" | "fr" | "ar";
  palette: string; decor: Decor; intro: "default" | "terminal"; terminalStyle?: "off" | "intro" | "full";
  multilingual: boolean; singleLang?: string; keywords: string[]; hud?: boolean;
  settings?: Record<string, string>; seed?: number;
  detail?: number;                 // quantité d'éléments (0,6 à 2) : résolution du dessin
  decorAmount?: number; decorAnimated?: boolean; decorSpeed?: number;
  fx?: { bloom?: number; ca?: number; vignette?: number; grain?: number; scan?: number };
  font?: string; fontStyle?: "metal" | "glow"; nameScale?: number;
  wordScale?: number;               // taille des mots (cœur), indépendante de la quantité
  cine?: boolean; cineWord?: boolean;   // caméra cinématique (désactivée par défaut : rendu identique sinon)
}
export interface EngineOpts { tier?: Tier; reduced?: boolean; onTier?: (t: Tier) => void }

const TIERS: Record<Tier, { rows: number; dpr: number; bloom: boolean; dof: boolean; cellPx: number }> = {
  low: { rows: 60, dpr: 1, bloom: true, dof: true, cellPx: 11 }, // le bloom et la profondeur de champ restent actifs partout : la qualité visuelle ne baisse jamais en cours de route
  mid: { rows: 84, dpr: 1.5, bloom: true, dof: true, cellPx: 8.8 },
  high: { rows: 116, dpr: 2, bloom: true, dof: true, cellPx: 7.2 },
};
const WORDS_VS = /* glsl */ `
attribute vec3 aPos; attribute vec3 aNor; attribute vec2 aSize; attribute vec4 aSeed; attribute float aOrder;
uniform float uWordScale, uFixed, uHide, uTime, uFontVar, uWordCount, uKwStart, uKwCount, uKwProb, uSingle, uConv0, uConvDur, uSpread, uSweep, uFocus, uRange, uDof, uLive;
uniform mat3 uRot; uniform vec2 uAtlasGrid, uSweepDir; uniform vec3 uPal0, uPal1, uPal2, uPal3, uPulse; uniform vec4 uTrail[8];
varying vec2 vUv; varying vec4 vCol; varying float vBias;
float h11(float n){ return fract(sin(n*127.1)*43758.5453123); }
void main(){
  float s0=aSeed.x, s1=aSeed.y, s2=aSeed.z, s3=aSeed.w;
  float x = clamp((uTime-(uConv0+aOrder*uSpread))/uConvDur,0.,1.);
  float e = x*x*x*(x*(x*6.-15.)+10.);
  vec3 dir = vec3(h11(s0*13.1+1.),h11(s1*7.7+2.),h11(s2*3.3+3.))*2.-1.;
  float ca = uTime*(0.12+0.18*s3);
  // chaque rangée de mots glisse depuis le côté vers sa place, de la pointe du cœur vers le haut
  vec3 pc = vec3(aPos.x + (s0<0.5?-1.:1.)*(1.6+abs(dir.x)*1.4), aPos.y+dir.y*0.18, dir.z*0.9);
  pc.xz = mat2(cos(ca*0.3),-sin(ca*0.3),sin(ca*0.3),cos(ca*0.3))*pc.xz;
  vec3 pt = uRot*aPos; vec3 nT = normalize(uRot*aNor); vec3 nC = normalize(vec3(dir.xy*0.5,1.0));
  vec3 p = mix(pc,pt,e); vec3 n = normalize(mix(nC,nT,e));
  for(int i=0;i<8;i++){ vec4 tr=uTrail[i]; vec2 d=p.xy-tr.xy; float f=exp(-dot(d,d)*9.)*tr.z; p.xy += normalize(d+vec2(1e-4))*f*0.55; p.z += f*0.3; }
  float dt = uTime-uPulse.x; float dp = length(p.xy-uPulse.yz);
  float wave = exp(-pow((dp-dt*1.6)*4.,2.))*step(0.,dt)*exp(-dt*1.5)*uLive;
  float sc = 1.+wave*0.7; p += n*wave*0.08;
  vec4 mvc = modelViewMatrix*vec4(p,1.);
  float far = clamp((-mvc.z-uFocus)/uRange,0.,1.)*uDof;
  sc *= 1.-0.28*far;
  vec3 up0 = abs(n.y)>0.95 ? vec3(1.,0.,0.) : vec3(0.,1.,0.);
  vec3 right = normalize(cross(up0,n)); vec3 up = cross(n,right);
  vec3 wp = p + right*position.x*aSize.x*sc*uWordScale + up*position.y*aSize.y*sc*uWordScale;
  gl_Position = projectionMatrix*modelViewMatrix*vec4(wp,1.);
  float facing = dot(n,normalize(cameraPosition-p));
  float vis = smoothstep(-0.02,0.28,facing);
  float per = 1.6+s1*3.4; float ph = uTime/per+s2*20.; float k = floor(ph);
  float r1=h11(s3*91.7+k*17.31), r2=h11(s0*57.3+k*3.1), r3=h11(s1*13.7+k*5.7), r4=h11(s2*29.1+k*2.3);
  float idx = floor(r1*uWordCount);
  if(uSingle>=0.) idx=uSingle;
  if(uKwCount>0. && r2<uKwProb) idx = uKwStart+floor(r3*uKwCount);
  float fixedW = step(1.5,s0); if(fixedW>0.5) idx=uFixed; // mot central fixe : même taille, ne change jamais
  float cell = idx*uFontVar+(fixedW>0.5?0.:floor(r4*uFontVar));
  vec2 cr = vec2(mod(cell,uAtlasGrid.x), floor(cell/uAtlasGrid.x));
  vUv = (cr+vec2(position.x+0.5,0.5-position.y))/uAtlasGrid;
  float g = clamp((aPos.y+1.1)/2.4+(min(s0,1.)-0.5)*0.35,0.,1.);
  vec3 col = g<0.33 ? mix(uPal0,uPal1,g/0.33) : g<0.66 ? mix(uPal1,uPal2,(g-0.33)/0.33) : mix(uPal2,uPal3,(g-0.66)/0.34);
  float diff = max(dot(n,normalize(vec3(-0.4,0.6,0.7))),0.);
  float band = exp(-pow((dot(p.xy,uSweepDir)-uSweep)*2.4,2.));
  float fl = exp(-fract(ph)*7.)*0.9*(1.-fixedW);
  vec3 c = col*(0.32+0.85*diff)*(1.-0.55*far) + vec3(1.)*band*0.8*vis + col*fl;
  c = c*(1.+0.7*fixedW*(0.8+0.2*sin(uTime*2.)))+vec3(0.25)*fixedW;
  vCol = vec4(c, vis*(1.-0.4*far)*e*(1.-uHide));
  vBias = clamp(far*2.5+(1.-facing)*0.5,0.,4.);
}`;
const WORDS_FS = /* glsl */ `
uniform sampler2D uAtlas; varying vec2 vUv; varying vec4 vCol; varying float vBias;
void main(){ float a = texture2D(uAtlas,vUv,vBias).a; gl_FragColor = vec4(vCol.rgb*1.55, a*vCol.a); }`;

const DUST_VS = /* glsl */ `
attribute vec3 aP; attribute vec4 aS; uniform float uTime, uMove, uKind, uSize, uFade, uHide; uniform mat3 uRot;
varying vec2 vQ; varying float vA;
void main(){
  vec3 p = aP; float a = 1.; float sz = uSize*(0.5+aS.z);
  if(uKind>0.5 && uKind<1.5){ p.y = mod(p.y-uMove*(0.12+aS.x*0.25)+2.2,4.4)-2.2; p.x += sin(uMove*0.5+aS.y*20.)*0.1; }
  else if(uKind>1.5 && uKind<2.5){ float life=fract(uMove*(0.08+aS.x*0.1)+aS.y); p.y += life*0.9; p.xz += (aS.zw-0.5)*life*0.4; a = sin(life*3.14159); }
  else if(uKind>2.5){ p = uRot*p; }
  p.x += sin(uMove*0.25+aS.y*9.)*0.12*step(uKind,0.5);
  float tw = pow(max(0.,sin(uTime*(0.6+aS.x*2.)+aS.y*40.)),4.);
  if(uKind<0.5 || uKind>2.5){ a *= 0.25+0.75*tw; sz *= 0.6+0.8*tw; }
  vec4 mv = modelViewMatrix*vec4(p,1.); mv.xy += position.xy*sz; gl_Position = projectionMatrix*mv;
  vQ = position.xy*2.; vA = a*uFade*(1.-uHide);
}`;
const DUST_FS = /* glsl */ `
uniform vec3 uCol; uniform float uKind; varying vec2 vQ; varying float vA;
void main(){
  float d=length(vQ); float core=exp(-d*d*(uKind==1.?10.:40.));
  float cr=exp(-abs(vQ.x)*45.)*exp(-abs(vQ.y)*4.5)+exp(-abs(vQ.y)*45.)*exp(-abs(vQ.x)*4.5);
  if(uKind==1.) cr=0.;
  gl_FragColor = vec4(uCol*(core+cr*0.9), vA);
}`;
const BG_VS = `varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }`;
const BG_FS = `uniform vec3 uA, uB; varying vec2 vUv; void main(){ gl_FragColor=vec4(mix(uB,uA,vUv.y),1.); }`;
const ASCII_FS = /* glsl */ `
uniform sampler2D uData, uGlyph; uniform vec2 uGrid; varying vec2 vUv;
void main(){
  vec2 p = vec2(vUv.x*uGrid.x, (1.-vUv.y)*uGrid.y); vec2 cell=floor(p); vec2 f=fract(p);
  vec4 d = texture2D(uData,(cell+0.5)/uGrid); float idx = floor(d.r*255.+0.5);
  if(idx<0.5){ gl_FragColor=vec4(0.); return; }
  vec2 g = (vec2(mod(idx,16.),floor(idx/16.))+f)/16.;
  float a = texture2D(uGlyph,g).a;
  gl_FragColor = vec4(d.gba*a*1.35, a);
}`;
const hex = (h: string) => new THREE.Color(h);

export class SceneEngine {
  readonly canvas: HTMLCanvasElement; readonly overlay: HTMLCanvasElement;
  private renderer!: THREE.WebGLRenderer; private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(32, 1, 0.1, 50);
  private composer: EffectComposer | null = null; private bloom: UnrealBloomPass | null = null;
  private tier: Tier; private reduced: boolean; private cfg: SceneConfig;
  private W = 1; private H = 1; private dpr = 1; private zones!: Zones;
  private words: Word[] = []; private atlas?: WordAtlas;
  private wordsMat?: THREE.ShaderMaterial; private dustMats: THREE.ShaderMaterial[] = [];
  private ascii?: AsciiScene; private asciiTex?: THREE.DataTexture; private asciiMat?: THREE.ShaderMaterial;
  private glyphTex?: THREE.CanvasTexture; private disposables: { dispose(): void }[] = [];
  private raf = 0; private t0 = 0; private running = false; private frames: number[] = [];
  // interaction (live uniquement)
  private ptrN: { nx: number; ny: number; t: number; b: number }[] = []; private trail: { x: number; y: number; t: number }[] = []; private drag = { x: 0, y: 0 }; private zoom = 1; private tilt = { x: 0, y: 0 }; private tiltT = { x: 0, y: 0 };
  private pulse = { t: -99, x: 0, y: 0 }; private pointer: { x: number; y: number } | null = null;
  live = true; hudOverride?: boolean; watermark?: string; extraDraw?: (ctx: CanvasRenderingContext2D, w: number, h: number) => void;
  private heartCenter: [number, number, number] = [0, 0.1, 0.6]; private glintS?: Float32Array; private fpsEma = 60; fpsOverride?: number; private baseDpr = 1; private capturing = false; private heartCount = 0; private fxPass?: ShaderPass; private lowStreak = 0; private ready = false; private resizeTimer = 0; private overlayCfg!: OverlayCfg; private oc: Record<string, unknown> = {};

  constructor(canvas: HTMLCanvasElement, overlay: HTMLCanvasElement, cfg: SceneConfig, opts: EngineOpts = {}) {
    this.canvas = canvas; this.overlay = overlay; this.cfg = cfg; this.tier = opts.tier ?? detectTier();
    this.reduced = opts.reduced ?? (typeof matchMedia !== "undefined" && matchMedia("(prefers-reduced-motion: reduce)").matches);
    this.onTier = opts.onTier;
  }
  private onTier?: (t: Tier) => void;
  get currentTier() { return this.tier; }
  get isReady() { return this.ready; }

  async init() {
    const T = TIERS[this.tier];
    this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: false, alpha: false, powerPreference: "high-performance" });
    this.renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
    await loadFonts(this.cfg.font, this.cfg.name + this.cfg.message);
    this.baseDpr = Math.min(window.devicePixelRatio || 1, T.dpr); this.dpr = this.baseDpr;
    await this.buildScene();
    this.resize(this.canvas.clientWidth || 360, this.canvas.clientHeight || 640);
    this.ready = true;
  }

  /** Détail effectif : jusqu'à 4 sur les appareils puissants, plafonné sur les autres (choisi au démarrage, jamais dégradé ensuite). */
  private effDetail() { return Math.min(this.cfg.detail ?? 1, this.tier === "high" ? 4 : this.tier === "mid" ? 3 : 2); }
  private occ() { return occasionById(this.cfg.occasion) ?? OCCASIONS[0]; }
  private palette() { const o = this.occ(); return o.palettes.find((p) => p.id === this.cfg.palette) ?? o.palettes[0]; }

  private async buildScene() {
    const o = this.occ(), pal = this.palette();
    this.scene.clear(); this.dustMats = [];
    const bgPlain = this.cfg.decor === "plain";
    // fond
    const bg = new THREE.ShaderMaterial({ vertexShader: BG_VS, fragmentShader: BG_FS, depthTest: false, depthWrite: false, uniforms: { uA: { value: hex(bgPlain ? pal.bg[0] : pal.bg[1]) }, uB: { value: hex(pal.bg[0]) } } });
    const bgMesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), bg); bgMesh.frustumCulled = false; bgMesh.renderOrder = -10; this.scene.add(bgMesh);
    this.disposables.push(bg, bgMesh.geometry);
    if (o.kind === "words") await this.buildHeart(); else this.buildAscii();
    this.setupComposer();
  }

  private async buildHeart() {
    const o = this.occ(), pal = this.palette(), T = TIERS[this.tier];
    const kw: Word[] = this.cfg.keywords.filter(Boolean).slice(0, 5).map((t) => ({ lang: "kw", text: t, script: scriptOf(t), rtl: /[\u0590-\u08FF]/.test(t) }));
    this.words = [...LOVE_WORDS, ...kw];
    this.atlas = await buildWordAtlas(this.words);
    const tex = new THREE.CanvasTexture(this.atlas.canvas);
    tex.generateMipmaps = true; tex.minFilter = THREE.LinearMipmapLinearFilter; tex.magFilter = THREE.LinearFilter; tex.anisotropy = Math.min(8, this.renderer.capabilities.getMaxAnisotropy()); tex.flipY = false; tex.needsUpdate = true;
    void this.atlas.refresh().then(() => { tex.needsUpdate = true; }); // polices Noto chargées en arrière-plan : le cœur apparaît tout de suite, puis s'affine
    const L = layoutHeart(Math.round(T.rows * Math.pow(this.effDetail(), 0.8)), (this.cfg.seed ?? 1) + 11); this.heartCount = L.count; this.heartCenter = L.center;
    const g = new THREE.InstancedBufferGeometry();
    const q = new THREE.PlaneGeometry(1, 1); g.index = q.index; g.setAttribute("position", q.getAttribute("position"));
    g.setAttribute("aPos", new THREE.InstancedBufferAttribute(L.pos, 3)); g.setAttribute("aNor", new THREE.InstancedBufferAttribute(L.nor, 3));
    g.setAttribute("aSize", new THREE.InstancedBufferAttribute(L.size, 2)); g.setAttribute("aSeed", new THREE.InstancedBufferAttribute(L.seed, 4)); g.setAttribute("aOrder", new THREE.InstancedBufferAttribute(L.order, 1));
    g.instanceCount = L.count;
    const single = !this.cfg.multilingual ? Math.max(0, LOVE_WORDS.findIndex((w) => w.lang === (this.cfg.singleLang || this.cfg.lang))) : -1;
    const c = pal.colors.map((h) => hex(h));
    const trail = Array.from({ length: 8 }, () => new THREE.Vector4(0, 0, 0, 0));
    const m = new THREE.ShaderMaterial({
      vertexShader: WORDS_VS, fragmentShader: WORDS_FS, transparent: true, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending,
      uniforms: {
        uAtlas: { value: tex }, uAtlasGrid: { value: new THREE.Vector2(this.atlas.cols, this.atlas.rows) }, uTime: { value: 0 }, uFontVar: { value: FONT_VARIANTS },
        uWordCount: { value: LOVE_WORDS.length }, uWordScale: { value: 1 }, uFixed: { value: Math.max(0, LOVE_WORDS.findIndex((w) => w.lang === "en")) }, // mot central toujours « I love you » (universel), jamais traduit uKwStart: { value: LOVE_WORDS.length }, uKwCount: { value: kw.length }, uKwProb: { value: kw.length ? 0.1 + 0.05 * kw.length : 0 },
        uSingle: { value: single }, uConv0: { value: 0.3 }, uConvDur: { value: 1.3 }, uSpread: { value: 1.9 }, uHide: { value: 0 }, uSweep: { value: 0 }, uSweepDir: { value: new THREE.Vector2(0.8, 0.6) },
        uFocus: { value: 6 }, uRange: { value: 1.6 }, uDof: { value: T.dof ? 1 : 0 }, uLive: { value: 1 }, uRot: { value: new THREE.Matrix3() },
        uPal0: { value: c[0] }, uPal1: { value: c[1] }, uPal2: { value: c[2] }, uPal3: { value: c[3] }, uPulse: { value: new THREE.Vector3(-99, 0, 0) }, uTrail: { value: trail },
      },
    });
    const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; this.scene.add(mesh); this.wordsMat = m;
    this.disposables.push(g, m, tex, q);
    // reflets / décor : poussière lumineuse
    const accent = hex(pal.accent);
    const cnt = (n: number) => Math.round((this.tier === "low" ? n / 2 : n) * (this.cfg.decorAmount ?? 1.4));
    const glintPts = new Float32Array(cnt(46) * 3);
    for (let i = 0; i < glintPts.length / 3; i++) { const k = Math.floor(((hashString("g" + i) % L.count) / 2)) * 2; glintPts.set([L.pos[k * 3] * 1.02, L.pos[k * 3 + 1] * 1.02, L.pos[k * 3 + 2] + 0.04], i * 3); }
    this.glintS = this.addDust(glintPts, 3, accent, 0.11, 1);
    const d = this.cfg.decor;
    if (d === "stars" || d === "snow" || d === "sparks") {
      const n = cnt(d === "snow" ? 130 : 110), P = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) P.set([(Math.random() * 2 - 1) * 3.2, (Math.random() * 2 - 1) * 2.2, -1.2 - Math.random() * 1.2], i * 3);
      this.addDust(P, d === "snow" ? 1 : d === "sparks" ? 2 : 0, new THREE.Color("#ffffff"), d === "snow" ? 0.05 : 0.07, 0.8, 7);
    }
    void o;
  }

  private addDust(P: Float32Array, kind: number, color: THREE.Color, size: number, fade: number, seed = 3): Float32Array {
    const n = P.length / 3, g = new THREE.InstancedBufferGeometry(), q = new THREE.PlaneGeometry(1, 1);
    g.index = q.index; g.setAttribute("position", q.getAttribute("position")); g.setAttribute("aP", new THREE.InstancedBufferAttribute(P, 3));
    const S = new Float32Array(n * 4); let s = seed * 9973; for (let i = 0; i < S.length; i++) { s = (s * 1664525 + 1013904223) >>> 0; S[i] = s / 4294967296; }
    g.setAttribute("aS", new THREE.InstancedBufferAttribute(S, 4)); g.instanceCount = n;
    const m = new THREE.ShaderMaterial({ vertexShader: DUST_VS, fragmentShader: DUST_FS, transparent: true, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uTime: { value: 0 }, uMove: { value: 0 }, uHide: { value: 0 }, uKind: { value: kind }, uSize: { value: size }, uFade: { value: fade }, uCol: { value: color }, uRot: { value: new THREE.Matrix3() } } });
    const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; this.scene.add(mesh); this.dustMats.push(m); this.disposables.push(g, m, q);
    return S;
  }

  private buildAscii() {
    this.glyphTex = new THREE.CanvasTexture(buildGlyphAtlas(CHARSET));
    this.glyphTex.generateMipmaps = false; this.glyphTex.minFilter = THREE.LinearFilter; this.glyphTex.magFilter = THREE.LinearFilter; this.glyphTex.flipY = false;
    this.disposables.push(this.glyphTex);
    // le DataTexture est créé à la première mise à l'échelle (dépend de la grille)
  }

  private makeAscii() {
    const o = this.occ(), pal = this.palette();
    const cellH = (TIERS[this.tier].cellPx * (this.W < 500 ? 1 : 1.15)) / Math.pow(this.effDetail(), 0.6), cellW = cellH * 0.5;
    const cols = Math.max(24, Math.round(this.W / cellW)), rows = Math.max(24, Math.round(this.H / cellH));
    const term = this.terminalMode();
    const zones = layoutZones(this.W, this.H, o.namePos, term);
    this.zones = zones;
    this.ascii = new AsciiScene({ shape: shapeKey(o, this.cfg.settings), opts: { sign: this.cfg.settings?.sign && this.cfg.settings.sign !== "none" ? Number(this.cfg.settings.sign) : undefined, preset: this.cfg.settings?.preset, pose: this.cfg.settings?.pose }, cols, rows, seed: this.cfg.seed ?? 1, zone: zones.shape, decor: this.cfg.decor === "gradient" ? "plain" : (this.cfg.decor as "plain" | "stars" | "snow" | "sparks"), accent: [parseInt(pal.accent.slice(1, 3), 16), parseInt(pal.accent.slice(3, 5), 16), parseInt(pal.accent.slice(5, 7), 16)], pointBoost: (this.tier === "low" ? 0.75 : 1.1) * (this.cfg.cine ? (this.tier === "low" ? 1.8 : 2.8) : 1), colors: pal.colors, decorAmount: this.cfg.decorAmount ?? 1.4, decorAnimated: this.cfg.decorAnimated ?? true, decorSpeed: this.cfg.decorSpeed ?? 1 });
    if (this.asciiTex) { this.asciiTex.dispose(); }
    this.asciiTex = new THREE.DataTexture(this.ascii.frame.data as unknown as Uint8Array<ArrayBuffer>, cols, rows, THREE.RGBAFormat);
    this.asciiTex.magFilter = THREE.NearestFilter; this.asciiTex.minFilter = THREE.NearestFilter; this.asciiTex.needsUpdate = true;
    if (!this.asciiMat) {
      this.asciiMat = new THREE.ShaderMaterial({ vertexShader: BG_VS, fragmentShader: ASCII_FS, transparent: true, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uData: { value: this.asciiTex }, uGlyph: { value: this.glyphTex }, uGrid: { value: new THREE.Vector2(cols, rows) } } });
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.asciiMat); mesh.frustumCulled = false; mesh.renderOrder = 5; this.scene.add(mesh); this.disposables.push(this.asciiMat, mesh.geometry);
    }
    this.asciiMat.uniforms.uData.value = this.asciiTex; (this.asciiMat.uniforms.uGrid.value as THREE.Vector2).set(cols, rows);
  }

  /** Le code s'écrit en entier (2,8 s) ; le visuel ne commence que 200 ms après la fin du code. */
  private delay() { return this.terminalMode() !== "off" ? 3.0 : 0; }
  private terminalMode(): "off" | "intro" | "full" {
    return this.cfg.terminalStyle ?? (this.cfg.intro === "terminal" ? "intro" : "off");
  }

  private setupComposer() {
    this.composer?.dispose(); this.composer = null; this.bloom = null; this.fxPass = undefined;
    const T = TIERS[this.tier];
    void T;
    this.composer = new EffectComposer(this.renderer);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    const ascii = this.occ().kind === "ascii";
    this.bloom = new UnrealBloomPass(new THREE.Vector2(this.W / 2, this.H / 2), ascii ? 0.85 : 0.7, 0.65, ascii ? 0.12 : 0.22);
    this.composer.addPass(this.bloom);
    // effets additionnels au choix de l'expéditeur : aberration chromatique, vignette, grain, lignes de balayage
    this.fxPass = new ShaderPass({ uniforms: { tDiffuse: { value: null }, uCA: { value: 0 }, uVig: { value: 0 }, uGrain: { value: 0 }, uScan: { value: 0 }, uTime: { value: 0 } },
      vertexShader: "varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }",
      fragmentShader: `uniform sampler2D tDiffuse; uniform float uCA,uVig,uGrain,uScan,uTime; varying vec2 vUv;
void main(){ vec2 c=vUv-.5; float d=length(c); vec2 off=c*uCA*0.014*(0.3+d*2.);
 vec3 col=vec3(texture2D(tDiffuse,vUv+off).r,texture2D(tDiffuse,vUv).g,texture2D(tDiffuse,vUv-off).b);
 col*=1.-uVig*smoothstep(.3,.85,d)*1.15;
 col+=(fract(sin(dot(vUv*vec2(1000.,800.)+uTime,vec2(12.9898,78.233)))*43758.5453)-.5)*uGrain*.2;
 col*=1.-uScan*.28*(.5+.5*sin(vUv.y*880.));
 gl_FragColor=vec4(col,1.); }` });
    this.composer.addPass(this.fxPass);
  }

  resize(w: number, h: number) {
    this.W = Math.max(2, Math.floor(w)); this.H = Math.max(2, Math.floor(h));
    if (!this.capturing) this.dpr = Math.min(this.baseDpr, Math.max(1, Math.sqrt(2.6e6 / (this.W * this.H)))); // budget de pixels fixe, jamais réduit ensuite
    this.renderer.setPixelRatio(this.dpr); this.renderer.setSize(this.W, this.H, false);
    this.canvas.style.width = this.W + "px"; this.canvas.style.height = this.H + "px";
    this.overlay.width = Math.round(this.W * this.dpr); this.overlay.height = Math.round(this.H * this.dpr); this.overlay.style.width = this.W + "px"; this.overlay.style.height = this.H + "px";
    this.composer?.setPixelRatio(this.dpr); this.composer?.setSize(this.W, this.H); this.bloom?.setSize((this.W * this.dpr) / 2, (this.H * this.dpr) / 2); // bloom en demi-résolution : même rendu, coût divisé par 4
    this.camera.aspect = this.W / this.H;
    const o = this.occ();
    if (o.kind === "ascii") this.makeAscii();
    else {
      this.zones = layoutZones(this.W, this.H, o.namePos, this.terminalMode());
      const fov = (this.camera.fov * Math.PI) / 180, zoneH = (this.zones.shape[1] - this.zones.shape[0]), zc = (this.zones.shape[0] + this.zones.shape[1]) / 2;
      const dH = 2.5 / (zoneH * 2 * Math.tan(fov / 2)), dW = 2.6 / (0.94 * 2 * Math.tan(fov / 2) * this.camera.aspect);
      this.camDist = Math.max(dH, dW); const viewH = 2 * this.camDist * Math.tan(fov / 2);
      this.camY = 0.1 + (zc - 0.5) * viewH; this.viewH = viewH;
      if (this.wordsMat) { this.wordsMat.uniforms.uFocus.value = this.camDist; this.wordsMat.uniforms.uRange.value = 1.5; }
    }
    this.camera.updateProjectionMatrix();
  }
  private camDist = 7; private camY = 0; private viewH = 4;

  // -------- interaction (live)
  pointerMove(nx: number, ny: number) { // coordonnées normalisées 0..1 (haut-gauche)
    if (this.occ().kind !== "words") { this.ptrN.push({ nx, ny, t: performance.now() / 1000, b: 1 }); if (this.ptrN.length > 8) this.ptrN.shift(); return; }
    this.trail.push({ x: (nx - 0.5) * this.viewH * this.camera.aspect * this.zoom, y: this.camY + (0.5 - ny) * this.viewH * this.zoom, t: performance.now() / 1000 });
    if (this.trail.length > 8) this.trail.shift();
  }
  dragBy(dx: number, dy: number) { this.drag.x += dx * 0.006; this.drag.y = Math.max(-0.6, Math.min(0.6, this.drag.y + dy * 0.004)); }
  pinch(scale: number) { this.zoom = Math.max(0.6, Math.min(1.8, this.zoom / scale)); }
  /** Inclinaison de l'appareil normalisée (-1..1) ; la caméra la suit en douceur (parallaxe). */
  setTilt(nx: number, ny: number) { this.tiltT.x = Math.max(-1, Math.min(1, nx)); this.tiltT.y = Math.max(-1, Math.min(1, ny)); }
  tap(nx: number, ny: number, sceneT: number) { if (this.occ().kind !== "words") { this.ptrN.push({ nx, ny, t: performance.now() / 1000, b: 2.4 }); if (this.ptrN.length > 8) this.ptrN.shift(); } this.pulse = { t: sceneT, x: (nx - 0.5) * this.viewH * this.camera.aspect, y: this.camY + (0.5 - ny) * this.viewH }; this.sparkAt = { nx, ny, at: performance.now() }; }
  private sparkAt?: { nx: number; ny: number; at: number };

  // -------- rendu : fonction pure de t (hors interaction `live`)
  renderAt(t: number) {
    if (!this.ready) return;
    this.tilt.x += (this.tiltT.x - this.tilt.x) * 0.14; this.tilt.y += (this.tiltT.y - this.tilt.y) * 0.14;
    const o = this.occ(), delay = this.delay(), tr = t, tt = this.reduced ? 20 + t * 0.15 : t - delay, hide = tt < 0 && !this.reduced ? 1 : 0;
    const dX = this.live ? this.drag.x + this.tilt.x * 0.45 : 0, dY = this.live ? this.drag.y + this.tilt.y * 0.28 : 0, z = this.live ? this.zoom : 1;
    let stats = { letters: 0, glints: 0, rotation: 0 };
    if (o.kind === "words" && this.wordsMat) {
      let th = this.reduced ? 0.35 : 0.6 * tt - 0.75 * Math.sin(0.6 * tt);
      const cineOn = !!this.cfg.cine && !this.reduced && tt > 0, cam = cineOn ? cinePath(Math.max(0, tt - 3.6), !!this.cfg.cineWord) : null;
      if (cam) { const k = Math.min(1, Math.max(0, (tt - 3.6) / 2.5)); th = th + (0.3 * Math.sin(0.35 * tt) - th) * k; } // plan face au cœur pendant la caméra
      const ang = th + dX, ct = Math.cos(ang), st = Math.sin(ang), cx = Math.cos(dY + 0.08), sx = Math.sin(dY + 0.08);
      // Rx * Ry
      const m = new THREE.Matrix3(); m.set(ct, 0, st, sx * st, cx, -sx * ct, -cx * st, sx, cx * ct);
      const U = this.wordsMat.uniforms;
      U.uTime.value = Math.max(tt, 0); U.uHide.value = hide; U.uWordScale.value = Math.min(1.6, Math.max(0.6, this.cfg.wordScale ?? 1)); (U.uRot.value as THREE.Matrix3).copy(m); U.uSweep.value = ((tt * 0.35) % 1) * 4.2 - 2.1; U.uLive.value = this.live ? 1 : 0;
      const now = performance.now() / 1000, tr = U.uTrail.value as THREE.Vector4[];
      for (let i = 0; i < 8; i++) { const s = this.live ? this.trail[this.trail.length - 1 - i] : undefined; if (s) tr[i].set(s.x, s.y, Math.exp(-(now - s.t) * 2.4), 0); else tr[i].set(0, 0, 0, 0); }
      (U.uPulse.value as THREE.Vector3).set(this.live ? this.pulse.t : -99, this.pulse.x, this.pulse.y);
      const mv = this.cfg.decorAnimated === false ? 0 : (this.cfg.decorSpeed ?? 1) * Math.max(tt, 0);
      for (const d of this.dustMats) { d.uniforms.uTime.value = Math.max(tt, 0); d.uniforms.uMove.value = mv; d.uniforms.uHide.value = hide; (d.uniforms.uRot.value as THREE.Matrix3).copy(m); }
      let lit = 0; if (this.glintS) for (let i = 0; i < this.glintS.length / 4; i++) if (Math.pow(Math.max(0, Math.sin(Math.max(tt, 0) * (0.6 + this.glintS[i * 4] * 2) + this.glintS[i * 4 + 1] * 40)), 4) > 0.3) lit++;
      stats = { letters: this.heartCount, glints: lit, rotation: (((ang * 180) / Math.PI) % 360 + 360) % 360 };
      if (cam) {
        const ww = this.cfg.cineWord ? Math.min(1, Math.max(0, (cam.zoom - 3.4) / 1.6)) : 0, h = 1.2, tx = (cam.px * h) * (1 - ww) + this.heartCenter[0] * ww, ty = this.camY + (cam.py * h) * (1 - ww) + (this.heartCenter[1] - 0.1) * ww;
        const R = (this.camDist * z) / cam.zoom, cp = Math.cos(cam.pitch);
        this.camera.position.set(tx + R * Math.sin(cam.yaw) * cp, ty + R * Math.sin(cam.pitch), R * Math.cos(cam.yaw) * cp); this.camera.lookAt(tx, ty, 0);
        U.uFocus.value = R; U.uRange.value = 1.5 * (R / this.camDist);
      } else {
        this.camera.position.set(this.live ? this.tilt.x * 0.35 : 0, this.camY + (this.live ? this.tilt.y * -0.3 : 0), this.camDist * z); this.camera.lookAt(this.live ? this.tilt.x * 0.1 : 0, this.camY, 0);
        if (this.cfg.cine === false || this.cfg.cine === undefined) { U.uFocus.value = this.camDist; U.uRange.value = 1.5; }
      }
    } else if (this.ascii && this.asciiTex) {
      const acam = this.cfg.cine && !this.reduced && tt > 0 ? cinePath(Math.max(0, tt - 3.6), false) : undefined;
      const nowS = performance.now() / 1000, A = this.ascii.cfg, trailA = this.live ? this.ptrN.map((q) => ({ x: q.nx * A.cols * 0.5, y: q.ny * A.rows, s: q.b * Math.exp(-(nowS - q.t) * 2.4) })).filter((q) => q.s > 0.04) : [];
      const F = this.ascii.render(hide ? -1 : tt, { rotX: dY, rotY: dX, reduced: this.reduced, cam: acam, trail: trailA });
      this.asciiTex.needsUpdate = true; stats = { letters: F.letters, glints: F.glints, rotation: F.rotation };
    }
    const fx = this.cfg.fx ?? {};
    if (this.bloom) this.bloom.strength = (o.kind === "ascii" ? 0.85 : 0.7) * (fx.bloom ?? 1);
    if (this.fxPass) { const u = this.fxPass.uniforms; u.uCA.value = fx.ca ?? 0; u.uVig.value = fx.vignette ?? 0; u.uGrain.value = fx.grain ?? 0; u.uScan.value = fx.scan ?? 0; u.uTime.value = (tr % 10); }
    if (this.composer) this.composer.render(); else this.renderer.render(this.scene, this.camera);
    this.drawOverlayAt(tt, stats, tr, delay);
    void TIMELINE;
  }

  private drawOverlayAt(t: number, stats: { letters: number; glints: number; rotation: number }, tRaw: number, delay: number) {
    const o = this.occ(), pal = this.palette(), ctx = this.overlay.getContext("2d")!;
    const cfg: OverlayCfg = { name: this.cfg.name, message: this.cfg.message, sender: this.cfg.sender, accent: pal.accent, accent2: pal.colors[0], namePos: o.namePos, ascii: o.kind === "ascii", hud: this.hudOverride ?? this.cfg.hud ?? true, terminal: this.terminalMode(), hudName: "heart.py", rtlUi: this.cfg.lang === "ar", watermark: this.watermark, stats, reduced: this.reduced, font: this.cfg.font, fontStyle: this.cfg.fontStyle, nameScale: this.cfg.nameScale, tRaw, delay, hudUnit: o.kind === "ascii" ? "letters" : "words", fps: this.fpsOverride ?? Math.round(this.fpsEma), hudL: dict.en.hud, handle: SITE_HANDLE };
    if (this.ascii) cfg.hudName = this.ascii.def.hudName;
    ctx.setTransform(this.overlay.width / this.W, 0, 0, this.overlay.height / this.H, 0, 0);
    drawOverlay(ctx, this.W, this.H, t, cfg);
    if (this.sparkAt && this.live) { // étincelles au toucher (2D, éphémères)
      const age = (performance.now() - this.sparkAt.at) / 700;
      if (age < 1) { ctx.save(); ctx.globalAlpha = 1 - age; ctx.strokeStyle = pal.accent; ctx.lineWidth = 2; for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2, r0 = 8 + age * 50, r1 = r0 + 10 * (1 - age); const x = this.sparkAt.nx * this.W, y = this.sparkAt.ny * this.H; ctx.beginPath(); ctx.moveTo(x + Math.cos(a) * r0, y + Math.sin(a) * r0); ctx.lineTo(x + Math.cos(a) * r1, y + Math.sin(a) * r1); ctx.stroke(); } ctx.restore(); } else this.sparkAt = undefined;
    }
    this.extraDraw?.(ctx, this.W, this.H);
  }

  /** Temps de scène courant (secondes) depuis start(). */
  get now() { return (performance.now() - this.t0) / 1000; }
  start() {
    if (this.running) return; this.running = true; this.t0 = performance.now(); let last = performance.now();
    const loop = () => {
      if (!this.running) return;
      const n = performance.now(), dtf = n - last; this.frames.push(dtf); last = n; if (dtf > 0 && dtf < 500) this.fpsEma += (1000 / dtf - this.fpsEma) * 0.08; if (this.frames.length > 90) { this.frames.shift(); this.adapt(); }
      this.renderAt(this.now); this.raf = requestAnimationFrame(loop);
    };
    this.raf = requestAnimationFrame(loop);
  }
  stop() { this.running = false; cancelAnimationFrame(this.raf); }
  restart() { this.t0 = performance.now(); }
  /** Qualité adaptative : si la cadence chute, on baisse d'un cran (bloom, résolution, densité). */
  /** Plus aucune dégradation en cours de route : le niveau est choisi une fois au démarrage (decision produit : le rendu ne baisse jamais). */
  private adapt() { this.frames = []; }
  async rebuild() { this.disposeAll(); this.asciiMat = undefined; this.asciiTex = undefined; await this.buildScene(); this.resize(this.W, this.H); }
  setConfig(cfg: Partial<SceneConfig>) { this.cfg = { ...this.cfg, ...cfg }; }
  async reconfigure(cfg: Partial<SceneConfig>) { this.cfg = { ...this.cfg, ...cfg }; this.ready = false; void loadFonts(this.cfg.font, this.cfg.name + this.cfg.message); await this.rebuild(); this.ready = true; this.restart(); }
  /** Taille de rendu temporaire (capture) : retourne une fonction de restauration. */
  withSize(w: number, h: number, dpr = 1): () => void {
    const pw = this.W, ph = this.H; this.capturing = true; this.dpr = dpr; this.resize(w, h);
    return () => { this.capturing = false; this.resize(pw, ph); };
  }
  /** Canvas composite (WebGL + overlay) pour export image/vidéo. */
  composite(into?: HTMLCanvasElement): HTMLCanvasElement {
    const c = into ?? document.createElement("canvas");
    if (c.width !== this.canvas.width) { c.width = this.canvas.width; c.height = this.canvas.height; }
    const g = c.getContext("2d")!; g.drawImage(this.canvas, 0, 0, c.width, c.height); g.drawImage(this.overlay, 0, 0, c.width, c.height); return c;
  }
  get maxTextureSize() { return this.renderer.capabilities.maxTextureSize; }

  private disposeAll() { this.composer?.dispose(); this.composer = null; this.disposables.forEach((d) => { try { d.dispose(); } catch { /* ignore */ } }); this.disposables = []; this.scene.clear(); this.wordsMat = undefined; }
  dispose() { this.stop(); this.disposeAll(); this.asciiTex?.dispose(); this.renderer?.dispose(); this.renderer?.forceContextLoss?.(); }
}
