"use client";
// components/GlassField.tsx — fond WebGL du site (papier #dadada, lignes, lueurs) + verre des éléments [data-glass].
// Chaque élément reçoit SON PROPRE canvas (enfant .glass-face) : la forme est celle de l'élément (aucun décalage possible avec le DOM) ;
// le shader y dessine réfraction, dispersion chromatique par canal, franges spectrales et alpha, puis le résultat est copié dans ce canvas.
import { useEffect, useRef } from "react";

const MAX = 16;
const VS = `attribute vec2 p; void main(){ gl_Position=vec4(p,0.,1.); }`;
const FS = `precision highp float;
uniform vec2 uRes; uniform float uTime, uScroll; uniform vec2 uPtr; uniform vec4 uRect[${MAX}]; uniform vec4 uPar[${MAX}]; uniform int uN, uOnly;
float sdBox(vec2 p, vec2 c, vec2 h, float r){ vec2 d=abs(p-c)-h+r; return length(max(d,0.))+min(max(d.x,d.y),0.)-r; }
float line(float d, float w){ return smoothstep(w,0.,abs(d)); }
vec3 spec(float x){ return 0.5+0.5*cos(6.28318*(x+vec3(0.0,0.33,0.67))); }
vec3 bg(vec2 q){
  vec2 u=q/uRes.y; float t=uTime*0.05; vec3 col=vec3(0.855);
  vec2 s=vec2(0.,uScroll/uRes.y*0.35);
  col=mix(col,vec3(0.50,0.45,0.95),0.30*smoothstep(0.7,0.0,length(u-s*.4-vec2(0.25+0.1*sin(t*3.),0.3))));
  col=mix(col,vec3(0.95,0.55,0.72),0.28*smoothstep(0.8,0.0,length(u-s*.7-vec2(1.15+0.1*cos(t*2.),0.75))));
  col=mix(col,vec3(0.56,0.85,0.90),0.30*smoothstep(0.7,0.0,length(u-s-vec2(0.7,1.5+0.1*sin(t*4.)))));
  float ink=0.;
  for(int i=0;i<5;i++){ float r=0.32+float(i)*0.16; ink+=line((length(u-vec2(1.6,-0.2)-s)-r)*uRes.y,1.1)*0.16; }
  ink+=line((u.y-0.55-0.22*sin(u.x*3.1+t*2.)-s.y)*uRes.y*.8,1.)*0.14;
  ink+=line((u.x*0.7+u.y-0.9-s.y*.5)*uRes.y*.7,.9)*0.09;
  ink+=line((abs(fract(u.x*4.-s.y*0.1)-.5)-.5)*uRes.y/4.,.6)*0.04;
  return col-ink*vec3(0.85,0.85,0.8);
}
void main(){
  vec2 q=vec2(gl_FragCoord.x,uRes.y-gl_FragCoord.y); vec3 outc=bg(q);
  for(int i=0;i<${MAX};i++){ if(i>=uN) break; if(uOnly>=0 && i!=uOnly) continue;
    vec4 R=uRect[i]; vec4 P=uPar[i]; vec2 c=R.xy+R.zw*.5; vec2 h=R.zw*.5; float rad=min(P.x,min(h.x,h.y));
    float d=sdBox(q,c,h,rad); if(d>1.5) continue;
    float e=1.-smoothstep(0.,-P.y,d);
    vec2 g=normalize(vec2(sdBox(q+vec2(1.,0.),c,h,rad)-sdBox(q-vec2(1.,0.),c,h,rad), sdBox(q+vec2(0.,1.),c,h,rad)-sdBox(q-vec2(0.,1.),c,h,rad))+1e-5);
    float k=pow(e,1.25)*P.z*1.9;
    vec3 refr=vec3(bg(q-g*k*0.6).r, bg(q-g*k*1.0).g, bg(q-g*k*1.6).b); // dispersion : un décalage différent par canal
    vec3 tint=P.w<0.5?vec3(1.):P.w<1.5?vec3(0.07,0.07,0.1):vec3(0.55,0.5,0.98);
    float tintA=P.w<0.5?0.10:P.w<1.5?0.88:0.36; // alpha de la teinte
    vec3 glass=mix(refr,tint,tintA);
    float rim=pow(e,2.6);
    glass+=spec(e*1.3+uTime*0.06+float(i)*0.17)*rim*(P.w>0.5&&P.w<1.5?0.75:0.5); // franges spectrales (aberration chromatique)
    glass+=vec3(1.)*exp(-pow(length((q-uPtr)/max(h.y*2.4,70.)),2.))*0.10;
    outc=mix(outc,glass,1.-smoothstep(-2.,0.,d));
  }
  gl_FragColor=vec4(outc,1.);
}`;

type Item = { el: HTMLElement; face: HTMLCanvasElement; x: number; y: number; w: number; h: number };
export default function GlassField() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const cv = ref.current!, gl = cv.getContext("webgl", { antialias: false, alpha: false, powerPreference: "low-power" });
    if (!gl) { document.documentElement.classList.add("no-gl"); return; }
    const sh = (t: number, s: string) => { const o = gl.createShader(t)!; gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) console.warn(gl.getShaderInfoLog(o)); return o; };
    const pr = gl.createProgram()!; gl.attachShader(pr, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(pr);
    if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) { document.documentElement.classList.add("no-gl"); return; }
    gl.useProgram(pr); const buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(pr, "p"); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    const U = (n: string) => gl.getUniformLocation(pr, n);
    const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches, dpr = Math.min(devicePixelRatio || 1, 1.5);
    const ptr = { x: -9999, y: -9999 }; let raf = 0, W = 0, H = 0;
    const size = () => { W = innerWidth; H = innerHeight; cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); gl.viewport(0, 0, cv.width, cv.height); };
    const rects = new Float32Array(MAX * 4), pars = new Float32Array(MAX * 4);
    const faceOf = (el: HTMLElement) => { let f = el.querySelector<HTMLCanvasElement>(":scope > canvas.glass-face"); if (!f) { f = document.createElement("canvas"); f.className = "glass-face"; f.setAttribute("aria-hidden", "true"); el.prepend(f); } return f; };
    const frame = (ms: number) => {
      const items: Item[] = [];
      for (const el of document.querySelectorAll<HTMLElement>("[data-glass]")) {
        if (items.length >= MAX) break; const r = el.getBoundingClientRect();
        if (r.bottom < 0 || r.top > H || r.right < 0 || r.left > W || r.width < 8 || r.height < 8) continue;
        items.push({ el, face: faceOf(el), x: r.left, y: r.top, w: r.width, h: r.height });
      }
      gl.uniform2f(U("uRes"), cv.width, cv.height); gl.uniform1f(U("uTime"), reduced ? 4 : ms / 1000); gl.uniform1f(U("uScroll"), scrollY * dpr); gl.uniform2f(U("uPtr"), ptr.x * dpr, ptr.y * dpr);
      items.forEach((it, n) => { const kind = it.el.dataset.glass, rad = parseFloat(getComputedStyle(it.el).borderTopLeftRadius) || 20;
        rects.set([it.x * dpr, it.y * dpr, it.w * dpr, it.h * dpr], n * 4); pars.set([rad * dpr, (kind === "panel" ? 30 : 24) * dpr, (kind === "panel" ? 20 : 26) * dpr, kind === "dark" ? 1 : kind === "iris" ? 2 : 0], n * 4); });
      gl.uniform4fv(U("uRect"), rects); gl.uniform4fv(U("uPar"), pars); gl.uniform1i(U("uN"), items.length);
      // passe A : un dessin par élément (ciseau = sa boîte), copié dans son canvas
      gl.enable(gl.SCISSOR_TEST);
      items.forEach((it, n) => {
        const x = Math.max(0, Math.floor(it.x * dpr)), y = Math.max(0, Math.floor(it.y * dpr)), w = Math.min(cv.width - x, Math.ceil(it.w * dpr)), h = Math.min(cv.height - y, Math.ceil(it.h * dpr));
        if (w < 2 || h < 2) return;
        gl.scissor(x, cv.height - y - h, w, h); gl.uniform1i(U("uOnly"), n); gl.drawArrays(gl.TRIANGLES, 0, 3);
        const cw = Math.ceil(it.w * dpr), ch = Math.ceil(it.h * dpr); if (it.face.width !== cw || it.face.height !== ch) { it.face.width = cw; it.face.height = ch; }
        if (x === Math.floor(it.x * dpr) && y === Math.floor(it.y * dpr)) it.face.getContext("2d")!.drawImage(cv, x, y, w, h, 0, 0, w, h);
      });
      // passe B : fond seul (sans verre) affiché à l'écran
      gl.disable(gl.SCISSOR_TEST); gl.uniform1i(U("uN"), 0); gl.uniform1i(U("uOnly"), -1); gl.drawArrays(gl.TRIANGLES, 0, 3);
    };
    const loop = (ms: number) => { frame(ms); raf = requestAnimationFrame(loop); };
    size(); addEventListener("resize", size);
    const sync = () => frame(performance.now()); addEventListener("scroll", sync, { passive: true });
    const mv = (e: PointerEvent) => { ptr.x = e.clientX; ptr.y = e.clientY; }; addEventListener("pointermove", mv, { passive: true });
    raf = requestAnimationFrame(loop);
    const vis = () => { if (document.hidden) cancelAnimationFrame(raf); else raf = requestAnimationFrame(loop); }; document.addEventListener("visibilitychange", vis);
    return () => { cancelAnimationFrame(raf); removeEventListener("scroll", sync); removeEventListener("resize", size); removeEventListener("pointermove", mv); document.removeEventListener("visibilitychange", vis); gl.getExtension("WEBGL_lose_context")?.loseContext(); };
  }, []);
  return <canvas id="glass-bg" ref={ref} aria-hidden="true" />;
}
