"use client";
import { useEffect, useRef } from "react";

const VERT = `attribute vec2 p;varying vec2 uv;void main(){uv=p*.5+.5;gl_Position=vec4(p,0.,1.);}`;
// Слой «штукатурки» цвета фона: полосы шпателя (fbm по повёрнутым координатам) стираются слева направо.
const FRAG = `precision mediump float;varying vec2 uv;uniform float t;uniform vec3 c;uniform vec2 r;
float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float v=0.,a=.5;for(int k=0;k<4;k++){v+=a*n(p);p*=2.;a*=.5;}return v;}
void main(){vec2 q=uv;q.x*=r.x/r.y;mat2 m=mat2(.94,-.34,.34,.94);vec2 s=m*q;
float band=fbm(vec2(s.x*1.4,s.y*7.));float edge=uv.x*.62+band*.5;
float a=1.-smoothstep(t-.04,t+.04,edge*1.1-.05);float grain=h(gl_FragCoord.xy)*.035;
gl_FragColor=vec4((c-grain)*(1.-a),1.-a);}`;

/** Единственный WebGL-акцент: видео «проявляется» из-под штукатурки. На телефоне и при reduced-motion не рисуется. */
export function PlasterReveal() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const cv = ref.current;
    if (!cv) return;
    const off = () => cv.remove();
    if (!matchMedia("(min-width: 768px) and (prefers-reduced-motion: no-preference)").matches) return off();
    const gl = cv.getContext("webgl", { premultipliedAlpha: true, antialias: false });
    if (!gl) return off();
    const sh = (type: number, src: string) => { const s = gl.createShader(type)!; gl.shaderSource(s, src); gl.compileShader(s); return s; };
    const pr = gl.createProgram()!;
    gl.attachShader(pr, sh(gl.VERTEX_SHADER, VERT)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FRAG));
    gl.linkProgram(pr);
    if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) return off();
    gl.useProgram(pr);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(pr, "p");
    gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    const uT = gl.getUniformLocation(pr, "t"), uC = gl.getUniformLocation(pr, "c"), uR = gl.getUniformLocation(pr, "r");
    const bg = getComputedStyle(document.documentElement).getPropertyValue("--paper").trim();
    const hex = /^#([0-9a-f]{6})$/i.exec(bg)?.[1] ?? "f4f4f2";
    gl.uniform3f(uC, parseInt(hex.slice(0, 2), 16) / 255, parseInt(hex.slice(2, 4), 16) / 255, parseInt(hex.slice(4, 6), 16) / 255);

    const size = () => {
      const d = Math.min(devicePixelRatio, 1.5);
      cv.width = Math.round(cv.clientWidth * d); cv.height = Math.round(cv.clientHeight * d);
      gl.viewport(0, 0, cv.width, cv.height); gl.uniform2f(uR, cv.width, cv.height);
    };
    const draw = (t: number) => { gl.uniform1f(uT, t); gl.drawArrays(gl.TRIANGLES, 0, 3); };
    size(); draw(0);

    let raf = 0;
    const io = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return;
      io.disconnect();
      const start = performance.now(), dur = 1700;
      const tick = (now: number) => {
        const k = Math.min(1, (now - start) / dur);
        draw(1.25 * (1 - Math.pow(1 - k, 3)) - 0.05);
        if (k < 1) raf = requestAnimationFrame(tick); else off();
      };
      raf = requestAnimationFrame(tick);
    }, { threshold: 0.35 });
    io.observe(cv);
    return () => { io.disconnect(); cancelAnimationFrame(raf); };
  }, []);
  return <canvas ref={ref} aria-hidden className="pointer-events-none absolute inset-0 size-full" />;
}
