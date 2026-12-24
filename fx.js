// Passe-Mondes : animations du boss. Une seule image par boss, animée par déformation (WebGL). Aucune bibliothèque.
// Si WebGL manque, si l'appareil rame ou si « réduire les animations » est activé : l'image normale reste affichée.
(() => {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
  const R = (a = 1, b) => (b === undefined ? Math.random() * a : a + Math.random() * (b - a));
  const COL = { feu: [1, .48, .2], givre: [.5, .82, 1], foudre: [1, .85, .35], soin: [.36, .92, .55] };
  // Zones souples : [centre x, y, rayon, pivot x, y, amplitude en degrés, vitesse, décalage], en part de l'image
  const Z = {
    bernard: [[.855, .63, .17, .86, .5, 6, 1.7, 0], [.59, .27, .13, .55, .4, 2.5, 1.1, 1], [.1, .5, .15, .24, .62, 4, 1.3, 2], [.28, .47, .08, .28, .56, 3, .9, 0]],
    grimouille: [[.85, .47, .17, .85, .31, 6, 1.7, 0], [.455, .24, .17, .46, .4, 3.5, 1.2, 1], [.69, .62, .12, .58, .56, 9, 2.1, 2], [.1, .88, .14, .24, .82, 6, 1.5, 0]],
    'pie-rate': [[.88, .54, .15, .88, .41, 6, 1.7, 0], [.1, .4, .2, .27, .6, 7, 2.6, 1], [.7, .4, .17, .52, .6, 5, 2.6, 1.4], [.84, .72, .19, .58, .8, 5, 1.2, 2]],
    pingloo: [[.86, .48, .17, .86, .33, 7, 2.4, 0], [.455, .19, .13, .37, .3, 5, 2.4, 1], [.13, .88, .13, .25, .84, 6, 2.4, 2], [.72, .9, .11, .64, .86, 6, 2.4, 0]],
    'tire-bouc': [[.82, .57, .16, .82, .45, 6, 1.7, 0], [.33, .1, .17, .42, .27, 3, 1.4, 1], [.67, .12, .16, .58, .27, 3, 1.4, 2.2], [.7, .36, .11, .58, .33, 6, 1.9, 0]],
    velocirapoule: [[.855, .61, .17, .86, .45, 6, 2, 0], [.75, .27, .18, .6, .45, 5, 1.8, 1], [.3, .42, .22, .46, .62, 3, 1.3, 2]],
    pandastre: [[.12, .2, .2, .17, .46, 4, 1.1, 0], [.8, .6, .22, .66, .52, 2.5, 1, 1.5], [.5, .16, .16, .5, .32, 2.5, .8, 2.4], [.48, .72, .1, .48, .58, 5, 1.6, 0]],
    'king-congele': [[.2, .12, .19, .12, .4, 4, 1, 0], [.47, .85, .17, .55, .5, 5, 1.3, 1], [.55, .17, .17, .55, .36, 2.5, .8, 2], [.88, .8, .18, .8, .4, 2, .9, 0]],
    chatastrophe: [[.14, .22, .16, .24, .46, 5, 1.2, 0], [.08, .66, .19, .24, .82, 8, 1.4, 1], [.4, .08, .15, .53, .25, 5, 1, 2], [.91, .16, .2, .87, .9, 1.6, .8, 0], [.45, .92, .2, .5, .6, 2, .9, 1]],
    'jurassic-pork': [[.86, .4, .27, .6, .54, 7, 1.2, 0], [.18, .15, .22, .32, .42, 3.5, .9, 1], [.12, .36, .09, .2, .4, 7, 2, 2], [.36, .66, .13, .36, .45, 3, 1.3, 0]],
    codzilla: [[.9, .48, .26, .6, .64, 7, 1.1, 0], [.27, .14, .22, .4, .42, 3.5, .9, 1], [.55, .4, .12, .47, .3, 5, 1.4, 2]],
    tresorus: [[.5, .18, .34, .5, .42, 3, 1.5, 0], [.22, .56, .15, .4, .44, 7, 1.9, 1], [.88, .22, .12, .79, .42, 5, 1.6, 2]],
    krakalin: [[.2, .16, .22, .34, .55, 7, 1, 0], [.79, .16, .22, .65, .55, 7, 1, 1.6], [.1, .52, .19, .32, .66, 7, 1.2, 2.6], [.89, .52, .19, .68, .66, 7, 1.2, 4], [.5, .2, .18, .5, .45, 2.5, .8, 1]],
  };
  const NZ = 5;
  const VS = `attribute vec2 a;uniform vec4 uR,uZ[${NZ}];uniform vec3 uP[${NZ}];uniform vec4 uH;uniform vec4 uB;uniform vec2 uS;uniform float uA;varying vec2 v;
void main(){v=a;vec2 q=a;vec2 as=vec2(1.,uA);vec2 off=vec2(0.);
for(int i=0;i<${NZ};i++){vec2 d=(a-uZ[i].xy)*as;float w=exp(-dot(d,d)/(uZ[i].z*uZ[i].z));vec2 r=(a-uP[i].xy)*as;float g=uZ[i].w*w;float s=sin(g),c=cos(g);off+=(vec2(c*r.x-s*r.y,s*r.x+c*r.y)-r)/as;}
q+=off;float up=1.-a.y;q.x+=uB.x*up*up;q=vec2(.5+(q.x-.5)*uB.y,1.-(1.-q.y)*uB.z);
vec2 h=(a-uH.xy)*as;float l=length(h)+.001;q+=h/l*(uH.z*exp(-l*l*14.)+uH.w*sin(l*26.)*exp(-l*3.5))/as;
vec2 p=(uR.xy+q*uR.zw)/uS;gl_Position=vec4(p.x*2.-1.,1.-p.y*2.,0.,1.);}`;
  const FS = `precision mediump float;varying vec2 v;uniform sampler2D t;uniform vec4 uE,uT;uniform vec2 uC;uniform float uD,uG,uO,uX,uK;
float h(vec2 p){return fract(sin(dot(p,vec2(12.98,78.23)))*43758.5);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1.,0.)),f.x),mix(h(i+vec2(0.,1.)),h(i+vec2(1.,1.)),f.x),f.y);}
void main(){vec4 c=texture2D(t,v);if(c.a<.004)discard;vec2 d=(v-uC)*vec2(1.,uX);float r=length(d);float N=n(v*22.)*.6+n(v*51.)*.4;float L=dot(c.rgb,vec3(.3,.6,.1));
vec3 k=c.rgb;
float f=uE.x*smoothstep(.5,.0,r-N*.16);k+=c.a*f*(vec3(1.,.3,.05)*(.1+N*.75)+vec3(1.,.7,.2)*pow(N,5.)*2.2);
float g=uE.y*smoothstep(.0,.22,uE.y*1.15-r+N*.16);k=mix(k,c.a*(vec3(.4,.72,1.)*(.18+L*.95)+pow(N,6.)*1.1),g*.7);
float z=uE.z;k+=c.a*z*vec3(.95,.8,.42)*(.25+.75*smoothstep(.7,0.,r))+c.a*z*pow(n(v*30.+uK*3.),6.)*2.;
k+=c.a*uE.w*vec3(.12,.55,.25)*(.6+.4*sin(v.y*30.-uK*9.));
k+=c.a*uT.rgb*uT.a*smoothstep(.75,.0,r);
k=mix(k,vec3(dot(k,vec3(.3,.6,.1)))*.62,uG);
float a=c.a*uO;
if(uD>0.){float e=N*.55+(1.-v.y)*.45*.0+v.y*.45-uD*1.12+.06;if(e<0.)discard;float b=smoothstep(.09,0.,e);k=mix(k,vec3(1.5,.62,.18)*c.a,b);}
gl_FragColor=vec4(k*uO,a);}`;
  // Particules, éclairs et halos : p = position, c = couleur (alpha 0 = additif), s = taille, k = forme
  const PV = 'attribute vec2 p;attribute vec4 c;attribute vec3 s;uniform vec2 uS;uniform float uQ;varying vec4 C;varying vec2 K;void main(){vec2 q=p/uS;gl_Position=vec4(q.x*2.-1.,1.-q.y*2.,0.,1.);gl_PointSize=s.x*uQ;C=c;K=s.yz;}';
  const PF = `precision mediump float;varying vec4 C;varying vec2 K;void main(){vec2 q=gl_PointCoord*2.-1.;float c=cos(K.y),s=sin(K.y);q=vec2(c*q.x-s*q.y,s*q.x+c*q.y);float a;
if(K.x<.5){float r=length(q);a=max(0.,1.-r);a*=a;}else if(K.x<1.5){a=smoothstep(1.,.7,abs(q.x)*2.6+abs(q.y));a*=.65+.35*step(0.,q.x);}else if(K.x<2.5){float r=length(q);a=smoothstep(.09,0.,abs(r-.88));}else if(K.x<3.5){a=max(0.,1.-length(q*vec2(3.2,1.)));}else{a=smoothstep(.34,.28,min(abs(q.x),abs(q.y)))*step(max(abs(q.x),abs(q.y)),.95);}
gl_FragColor=vec4(C.rgb*a,C.a*a);}`;
  const LV = 'attribute vec2 p;attribute float e;uniform vec2 uS;varying float E;void main(){vec2 q=p/uS;gl_Position=vec4(q.x*2.-1.,1.-q.y*2.,0.,1.);E=e;}';
  const LF = 'precision mediump float;varying float E;uniform vec4 uC;void main(){float d=1.-abs(E);gl_FragColor=vec4(uC.rgb*d*d*uC.a+vec3(1.)*smoothstep(.72,.9,d)*uC.a,0.);}';
  // Portail : spirale lumineuse
  const OV = 'attribute vec2 a;uniform vec4 uR;uniform vec2 uS;varying vec2 v;void main(){v=a*2.-1.;vec2 p=(uR.xy+a*uR.zw)/uS;gl_Position=vec4(p.x*2.-1.,1.-p.y*2.,0.,1.);}';
  const OF = `precision mediump float;varying vec2 v;uniform float uK,uO;uniform vec3 uC;void main(){float r=length(v);if(r>1.)discard;float a=atan(v.y,v.x);float s=sin(a*3.+r*9.-uK*7.)*.5+.5;float s2=sin(a*5.-r*14.+uK*5.)*.5+.5;float ring=smoothstep(.13,0.,abs(r-.84));float body=smoothstep(.86,.3,r);
vec3 k=uC*(ring*1.1+body*(s*.55+s2*.3))+vec3(1.)*pow(ring,6.)*.55;gl_FragColor=vec4(k*uO,body*.85*uO);}`;

  let gl = null; let cv = null; let P = {}; let B = {}; let dead = false; // contexte
  let tex = null; let texKey = ''; let texReady = false; const cache = new Map();
  let stage = null; let img = null; let kind = ''; let aura = null; let W = 0; let H = 0; let Q = 1; let rect = [0, 0, 1, 1]; let asp = 1;
  let raf = 0; let last = 0; let T = 0; let slow = 0; let quality = 1; let visible = true; let idleSkip = 0;
  const st = {}; let parts = []; let bolts = []; let timers = [];
  const reset = () => Object.assign(st, { hx: .5, hy: .5, push: 0, pv: 0, wave: 0, sq: 0, sv: 0, lean: 0, lv: 0, fire: 0, ice: 0, zap: 0, heal: 0, glow: 0, gc: [1, .8, .3], dis: 0, gray: 0, op: 1, hold: 0, port: 0, scale: 1, sx: 0, mode: 'idle', mt: 0, cb: null });
  reset();

  function prog(vs, fs) {
    const mk = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(o)); return o; };
    const p = gl.createProgram(); gl.attachShader(p, mk(gl.VERTEX_SHADER, vs)); gl.attachShader(p, mk(gl.FRAGMENT_SHADER, fs)); gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error(gl.getProgramInfoLog(p));
    const u = {}; const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); for (let i = 0; i < n; i++) { const nm = gl.getActiveUniform(p, i).name.replace('[0]', ''); u[nm] = gl.getUniformLocation(p, nm); }
    const a = {}; const m = gl.getProgramParameter(p, gl.ACTIVE_ATTRIBUTES); for (let i = 0; i < m; i++) { const nm = gl.getActiveAttrib(p, i).name; a[nm] = gl.getAttribLocation(p, nm); }
    return { p, u, a };
  }
  function init() {
    if (gl || dead) return !!gl;
    cv = document.createElement('canvas'); cv.className = 'fx'; cv.setAttribute('aria-hidden', 'true');
    const opt = { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, powerPreference: 'low-power' };
    gl = cv.getContext('webgl', { ...opt, failIfMajorPerformanceCaveat: !window.PMFX_FORCE }) || cv.getContext('webgl', opt); // certains téléphones refusent la version exigeante : on prend la normale
    if (!gl) { dead = true; return false; }
    try { build(); } catch (e) { console.warn('Animations coupées :', e.message); dead = true; gl = null; return false; }
    cv.addEventListener('webglcontextlost', (e) => { e.preventDefault(); off(); dead = true; });
    return true;
  }
  function build() {
    P = { b: prog(VS, FS), p: prog(PV, PF), l: prog(LV, LF), o: prog(OV, OF) };
    const n = 26; const v = []; const ix = [];
    for (let y = 0; y <= n; y++) for (let x = 0; x <= n; x++) v.push(x / n, y / n);
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const i = y * (n + 1) + x; ix.push(i, i + 1, i + n + 1, i + 1, i + n + 2, i + n + 1); }
    B.g = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, B.g); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(v), gl.STATIC_DRAW);
    B.i = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, B.i); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(ix), gl.STATIC_DRAW); B.n = ix.length;
    B.q = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, B.q); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW);
    B.p = gl.createBuffer(); B.l = gl.createBuffer(); B.pd = new Float32Array(260 * 9);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.clearColor(0, 0, 0, 0);
  }
  function upload(im, key) {
    if (cache.has(key)) { tex = cache.get(key); texKey = key; texReady = true; return; }
    // une texture à la fois : on libère l'ancienne (mémoire des téléphones)
    for (const [k, t] of cache) { gl.deleteTexture(t); cache.delete(k); }
    tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    let src = im; const max = Math.round(Math.max(rect[2], rect[3]) * Q); const big = Math.max(im.naturalWidth, im.naturalHeight);
    if (max && big > max * 1.3) { const k = (max * 1.15) / big; const c = document.createElement('canvas'); c.width = Math.round(im.naturalWidth * k); c.height = Math.round(im.naturalHeight * k); const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(im, 0, 0, c.width, c.height); src = c; }
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src);
    for (const [a, b] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, a, b);
    cache.set(key, tex); texKey = key; texReady = true;
  }
  function measure() {
    W = stage.clientWidth; H = stage.clientHeight; Q = Math.min(window.devicePixelRatio || 1, 2) * quality; if (W * Q > 1500) Q = 1500 / W;
    const cw = Math.round(W * Q); const ch = Math.round(H * Q); if (cv.width !== cw || cv.height !== ch) { cv.width = cw; cv.height = ch; }
    asp = img.naturalHeight / img.naturalWidth || 1; const pad = 24; const h0 = H - pad * 2; let w = h0 / asp; let h = h0; if (w > W * .94) { w = W * .94; h = w * asp; }
    rect = [(W - w) / 2, (H - h) / 2, w, h];
  }

  // Branche les animations sur la carte du boss (rappelé à chaque nouvel affichage de la page)
  let pend = []; let ro = null;
  function attach(o) {
    if (reduce.matches || dead) return false;
    const im = o.stage && o.stage.querySelector('img'); if (!im) return false;
    if (!init()) return false;
    const fresh = kind !== o.kind; stage = o.stage; img = im; kind = o.kind; aura = o.aura || null;
    if (fresh) { reset(); parts = []; bolts = []; timers = []; texReady = false; }
    st.gray = o.dead && st.mode === 'idle' ? 1 : st.gray; if (!o.dead && st.mode === 'idle') { st.gray = 0; st.dis = 0; st.op = 1; }
    stage.insertBefore(cv, im.nextSibling);
    // la zone du boss change de taille sans que la fenêtre bouge (colonnes, bandeau, polices) : on remesure
    if (window.ResizeObserver) { ro = ro || new ResizeObserver(() => { if (stage && texReady) { measure(); start(); } }); ro.disconnect(); ro.observe(stage); }
    const key = im.getAttribute('src'); const go = () => { if (img !== im || !stage) return; measure(); upload(im, key); stage.classList.add('fxon'); if (o.enter && fresh) enter(); start(); const q = pend; pend = []; q.forEach((a, i) => setTimeout(() => attack(...a), 60 + i * 140)); };
    if (im.complete && im.naturalWidth) go(); else im.addEventListener('load', go, { once: true });
    return true;
  }
  function off() { cancelAnimationFrame(raf); raf = 0; if (stage) stage.classList.remove('fxon'); cv?.remove(); stage = null; }
  const start = () => { if (!raf && stage && visible && !document.hidden) { last = 0; raf = requestAnimationFrame(tick); } };

  const at = (d, f) => timers.push({ t: T + d, f });
  const px = (u, v) => [rect[0] + u * rect[2], rect[1] + v * rect[3]];
  const spawn = (n, f) => { n = Math.round(n * (quality < 1 ? .5 : 1)); for (let i = 0; i < n && parts.length < 240; i++) parts.push({ a: 0, g: 0, drag: 1, rot: R(6.3), vr: 0, k: 0, add: 1, ...f(i, n) }); };

  function burst(el, x, y, pw) {
    const c = COL[el]; const s = Math.min(W, 620) / 620; const ang = () => R(6.283);
    parts.push({ x, y, vx: 0, vy: 0, size: 60 * s, grow: 620 * s * pw, life: .38, a: 0, g: 0, drag: 1, rot: 0, vr: 0, k: 2, c, add: 1, al: .9 });
    parts.push({ x, y, vx: 0, vy: 0, size: 230 * s * pw, grow: 90, life: .26, a: 0, g: 0, drag: 1, rot: 0, vr: 0, k: 0, c, add: 1, al: .75 });
    if (el === 'feu') {
      spawn(26 * pw, () => { const a = ang(); const v = R(60, 330) * pw * s; return { x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 60, g: -260, drag: .94, size: R(26, 74) * s, grow: -30, life: R(.35, .8), c: [1, R(.3, .62), .1], al: .8 }; });
      spawn(18 * pw, () => { const a = ang(); const v = R(180, 520) * s; return { x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 80, g: 420, drag: .97, size: R(5, 11), life: R(.5, 1), c: [1, .75, .3], al: 1 }; });
      spawn(7, () => ({ x: x + R(-30, 30), y: y + R(-20, 20), vx: R(-20, 20), vy: R(-70, -30), size: R(50, 90) * s, grow: 60, life: R(.8, 1.2), dl: .16, c: [.1, .09, .1], add: 0, al: .32 }));
    } else if (el === 'givre') {
      spawn(20 * pw, () => { const a = ang(); const v = R(140, 480) * pw * s; return { x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 60, g: 780, drag: .97, size: R(14, 38) * s, life: R(.5, .95), k: 1, vr: R(-9, 9), c: [.62, .88, 1], add: .35, al: .95 }; });
      spawn(20 * pw, () => { const a = ang(); const v = R(20, 170) * s; return { x: x + R(-20, 20), y: y + R(-20, 20), vx: Math.cos(a) * v, vy: Math.sin(a) * v, g: 60, drag: .95, size: R(5, 15), life: R(.6, 1.3), c: [.8, .95, 1], al: .9 }; });
    } else if (el === 'foudre') {
      spawn(28 * pw, () => { const a = ang(); const v = R(240, 760) * pw * s; return { x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, g: 300, drag: .9, size: R(12, 30) * s, life: R(.18, .5), k: 3, face: 1, c: [1, .92, .55], al: 1 }; });
    }
  }
  function bolt(x0, y0, x1, y1, w, life, depth = 1) {
    const n = 9; const pts = []; const dx = x1 - x0; const dy = y1 - y0; const len = Math.hypot(dx, dy); const nx = -dy / len; const ny = dx / len;
    for (let i = 0; i <= n; i++) { const k = i / n; const j = i === 0 || i === n ? 0 : R(-1, 1) * len * .075; pts.push([x0 + dx * k + nx * j, y0 + dy * k + ny * j]); }
    bolts.push({ pts, w, life, t: 0 });
    if (depth) for (let b = 0; b < 3; b++) { const s = pts[2 + Math.floor(R(n - 4))]; bolt(s[0], s[1], s[0] + R(-1, 1) * len * .32, s[1] + R(.08, .3) * len, w * .5, life * .8, 0); }
  }
  function impact(el, u, v, pw) {
    const [x, y] = px(u, v); st.hx = u; st.hy = v; st.push = -.055 * pw; st.pv = 0; st.wave = .013 * pw; st.sv += -1.5 * pw; st.lv += (u < .5 ? 1 : -1) * R(.35, .6) * pw; burst(el, x, y, pw);
    if (el === 'feu') st.fire = Math.max(st.fire, .95); if (el === 'givre') { st.ice = 1; } if (el === 'foudre') st.zap = 1;
    st.hold = pw > 1.4 ? .085 : .03; shake(pw);
  }
  function shake(pw) { if (!stage) return; const a = Math.round(5 * pw); try { stage.animate([{ transform: 'none' }, { transform: `translate(${-a}px,${a * .5}px)` }, { transform: `translate(${a}px,${-a * .4}px)` }, { transform: `translate(${-a * .5}px,0)` }, { transform: 'none' }], { duration: 190 + 60 * pw }); } catch { /* */ } }

  // Une attaque : el = feu / givre / foudre ; res = normal, weak, heal, crit
  function attack(el, res = 'normal', org = null) {
    // L'image du boss n'est pas encore prête : on garde les tirs (3 au plus) et on les joue dès qu'elle l'est
    if (stage && !texReady && st.mode !== 'die' && st.mode !== 'flee') { if (pend.length < 3) pend.push([el, res, org]); return; }
    if (!stage || !texReady || st.mode === 'die' || st.mode === 'flee') return; start();
    // org : centre du bouton cliqué (coordonnées de l'écran). Sur ordinateur, les boutons sont à gauche du boss : le tir part de leur côté.
    let ox = null; let oy = null; if (org) { const r = stage.getBoundingClientRect(); ox = Math.max(-20, Math.min(W + 20, org[0] - r.left)); oy = Math.max(H * .15, Math.min(H + 20, org[1] - r.top)); }
    const u = R(.36, .64); const v = R(.32, .62); const [x, y] = px(u, v); const pw = res === 'crit' ? 1.8 : res === 'weak' ? 1.5 : 1;
    if (res === 'heal') return heal(u, v, el);
    if (el === 'foudre') {
      const sx = x + R(-90, 90); bolt(sx, -10, x, y, 9 * pw, .17); at(.07, () => bolt(sx + R(-40, 40), -10, x, y, 7 * pw, .16)); impact(el, u, v, pw); 
    } else {
      const side = el === 'feu' ? -.1 : 1.1; const sx = ox !== null ? ox + R(-12, 12) : W * (el === 'feu' ? R(.05, .3) : R(.7, .95)); const sy = oy !== null ? oy + R(-10, 10) : H + 20; const n = el === 'feu' ? 13 : 5; const d = el === 'feu' ? .19 : .16;
      if (el === 'feu') spawn(n, (i) => { const k = i / n; return { x: sx, y: sy, to: [x, y], from: [sx, sy], arc: side * 120, dl: k * .09, dur: d, size: (70 - k * 44), life: d + k * .09, c: [1, .55 - k * .2, .12], al: 1 }; });
      else spawn(n, (i) => ({ x: sx, y: sy, from: [sx + R(-70, 70), sy], to: [x + R(-26, 26), y + R(-26, 26)], arc: R(-60, 60), dl: i * .018, dur: d, size: R(34, 52), life: d + i * .018, k: 1, aim: 1, c: [.66, .9, 1], add: .3, al: 1 }));
      at(d, () => impact(el, u, v, pw));
    }
    if (pw > 1) at(.18, () => { st.gc = [1, .82, .32]; st.glow = .9; const [a, b] = px(st.hx, st.hy); parts.push({ x: a, y: b, vx: 0, vy: 0, size: 90, grow: 900, life: .5, a: 0, g: 0, drag: 1, rot: 0, vr: 0, k: 2, c: [1, .82, .35], add: 1, al: 1 }); });
  }
  function heal(u, v, el) {
    const [x, y] = px(u, v); const c = COL.soin; st.hx = u; st.hy = v;
    parts.push({ x, y, vx: 0, vy: 0, size: 420, grow: -1300, life: .3, a: 0, g: 0, drag: 1, rot: 0, vr: 0, k: 2, c: COL[el] || c, add: 1, al: .8 });
    at(.22, () => { st.heal = 1; st.sv += 2.1; st.push = .05; spawn(22, () => ({ x: rect[0] + R(.15, .85) * rect[2], y: rect[1] + R(.45, 1) * rect[3], vx: R(-14, 14), vy: R(-150, -70), size: R(12, 26), life: R(.7, 1.4), k: 4, rot: 0, c, add: .5, al: .95 })); });
  }
  function enter() { reset(); st.mode = 'enter'; st.mt = 0; st.scale = 0; st.op = 0; }
  function die(cb) { if (!stage || !texReady) { cb && cb(); return; } st.mode = 'die'; st.mt = 0; st.gray = 0; st.op = 1; st.cb = cb || null; st.gc = [1, .8, .4]; st.glow = 1; st.hold = .12; shake(2); start(); }
  function flee(cb) { if (!stage || !texReady) { cb && cb(); return; } st.mode = 'flee'; st.mt = 0; st.gray = 0; st.op = 1; st.cb = cb || null; start(); }

  function step(dt) {
    T += dt; if (st.hold > 0) { st.hold -= dt; dt *= .12; }
    for (let i = timers.length - 1; i >= 0; i--) if (timers[i].t <= T) { const f = timers[i].f; timers.splice(i, 1); f(); }
    const spr = (k, v, s, d) => { st[v] += (-s * st[k] - d * st[v]) * dt; st[k] += st[v] * dt; };
    spr('push', 'pv', 420, 17); spr('sq', 'sv', 260, 13); spr('lean', 'lv', 190, 11);
    st.wave *= Math.exp(-7 * dt); st.fire = Math.max(0, st.fire - dt * 1.5); st.ice = Math.max(0, st.ice - dt * 1.25); st.zap = Math.max(0, st.zap - dt * 3.6); st.heal = Math.max(0, st.heal - dt * 1.1); st.glow = Math.max(0, st.glow - dt * 2.2);
    st.mt += dt; const m = st.mt;
    if (st.mode === 'enter') {
      st.port = clamp(m / .35) * (1 - clamp((m - 1.15) / .4)); const k = clamp((m - .35) / .5); const b = 1 + 2.2 * Math.pow(k - 1, 3) + 1.2 * Math.pow(k - 1, 2); st.scale = k <= 0 ? 0 : Math.max(.02, b); st.op = clamp((m - .35) / .12); st.glow = Math.max(st.glow, .9 * (1 - k)); st.gc = [.5, .75, 1];
      if (m > .84 && !st.landed) { st.landed = 1; st.sv -= 2.4; shake(1.3); const [x, y] = px(.5, .98); spawn(18, () => ({ x: x + R(-.35, .35) * rect[2], y, vx: R(-190, 190), vy: R(-70, -10), drag: .93, size: R(30, 70), grow: 40, life: R(.4, .8), c: [.35, .36, .4], add: 0, al: .35 })); }
      if (m > 1.6) { st.mode = 'idle'; st.port = 0; st.scale = 1; st.op = 1; st.landed = 0; }
    } else if (st.mode === 'die') {
      st.dis = clamp((m - .35) / 1.5); if (m < .35) st.sq += Math.sin(m * 90) * .004;
      if (st.dis > 0 && st.dis < 1) { const fy = clamp((st.dis * 1.12 - .33) / .45); spawn(5, () => ({ x: rect[0] + R(.12, .88) * rect[2], y: rect[1] + clamp(fy + R(-.2, .2)) * rect[3], vx: R(-30, 60), vy: R(-170, -50), g: -60, drag: .98, size: R(5, 17), life: R(.6, 1.5), c: [1, R(.45, .8), .2], al: 1 })); }
      if (m > 2.15) { const cb = st.cb; st.cb = null; st.dis = 0; st.gray = 1; st.op = 0; st.mode = 'ghost'; st.mt = 0; cb && cb(); }
    } else if (st.mode === 'ghost') { st.op = clamp(m / .8); if (m > .9) st.mode = 'idle'; } else if (st.mode === 'flee') {
      st.port = clamp(m / .3) * (1 - clamp((m - 1.05) / .35)); const k = clamp((m - .35) / .45); if (m < .35) st.sq += (-.1 - st.sq) * .2; st.scale = Math.max(0, 1 - k * k * k); st.lean += k * .02; st.op = 1 - clamp((m - .72) / .1);
      if (m > 1.5) { const cb = st.cb; st.cb = null; st.scale = 1; st.gray = 1; st.op = 0; st.port = 0; st.mode = 'ghost'; st.mt = 0; cb && cb(); }
    }
    for (let i = parts.length - 1; i >= 0; i--) {
      const p = parts[i]; p.a += dt; if (p.a >= p.life) { parts.splice(i, 1); continue; }
      if (p.to) { const k = clamp((p.a - p.dl) / p.dur); const e = k * k * (2 - k); const ox = p.x; const oy = p.y; p.x = p.from[0] + (p.to[0] - p.from[0]) * e + Math.sin(k * 3.14) * p.arc; p.y = p.from[1] + (p.to[1] - p.from[1]) * e; if (p.aim && k > 0) p.rot = -Math.atan2(p.y - oy, p.x - ox) + 1.571; } else { const f = Math.pow(p.drag, dt * 60); p.vx *= f; p.vy = p.vy * f + p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.vr * dt; if (p.face) p.rot = Math.atan2(p.vx, p.vy) * -1; if (p.grow) p.size = Math.max(1, p.size + p.grow * dt); }
    }
    for (let i = bolts.length - 1; i >= 0; i--) { bolts[i].t += dt; if (bolts[i].t > bolts[i].life) bolts.splice(i, 1); }
  }
  function draw() {
    gl.viewport(0, 0, cv.width, cv.height); gl.clear(gl.COLOR_BUFFER_BIT); if (!texReady) return;
    const k = st.scale; const cx = rect[0] + rect[2] / 2; const cy = rect[1] + rect[3] / 2;
    if (st.port > .01) { const o = P.o; gl.useProgram(o.p); const s = Math.min(W * .9, H * 1.02) * st.port; gl.uniform4f(o.u.uR, cx - s / 2, cy - s / 2, s, s); gl.uniform2f(o.u.uS, W, H); gl.uniform1f(o.u.uK, T); gl.uniform1f(o.u.uO, st.port); gl.uniform3f(o.u.uC, .36, .6, 1); gl.bindBuffer(gl.ARRAY_BUFFER, B.q); gl.enableVertexAttribArray(o.a.a); gl.vertexAttribPointer(o.a.a, 2, gl.FLOAT, false, 0, 0); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); }
    if (aura && COL[aura] && !st.gray) points([{ x: cx, y: cy, size: Math.min(H, rect[2]) * (1.12 + .04 * Math.sin(T * 2)), k: 0, rot: 0, c: COL[aura], add: 1, al: .55, a: 0, life: 9 }], true);
    if (k > .01 && st.op > .01) {
      const b = P.b; gl.useProgram(b.p); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex); const live = (1 - st.gray) * (1 - clamp(st.ice * 1.6 - .3)); const br = Math.sin(T * 1.9) * live;
      const w = rect[2] * k; const h = rect[3] * k; const by = st.mode === 'idle' || st.mode === 'die' || st.mode === 'ghost' ? rect[1] + rect[3] - h : cy - h / 2 + (rect[1] + rect[3] / 2 - cy) + (rect[3] - h) * .0; const jit = st.zap > .25 ? R(-4, 4) * st.zap : 0;
      gl.uniform4f(b.u.uR, cx - w / 2 + jit, by, w, h); gl.uniform2f(b.u.uS, W, H); gl.uniform1f(b.u.uA, asp); gl.uniform1f(b.u.uX, asp);
      const z = Z[kind] || []; const za = new Float32Array(NZ * 4); const pa = new Float32Array(NZ * 3); const ex = 1 + Math.min(2, Math.abs(st.sv) * .7 + Math.abs(st.lv) * .8);
      for (let i = 0; i < NZ; i++) { const q = z[i]; if (!q) { za.set([9, 9, .1, 0], i * 4); continue; } za.set([q[0], q[1], q[2], (q[5] * Math.PI / 180) * Math.sin(T * q[6] + q[7]) * live * ex + st.lean * .5], i * 4); pa.set([q[3], q[4], 0], i * 3); }
      gl.uniform4fv(b.u.uZ, za); gl.uniform3fv(b.u.uP, pa); gl.uniform4f(b.u.uH, st.hx, st.hy, st.push, st.wave * Math.cos(T * 34));
      const sq = clamp(st.sq, -.2, .2); gl.uniform4f(b.u.uB, st.lean * .35 + Math.sin(T * .8) * .009 * live, 1 - br * .009 - sq * .55, 1 + br * .021 + sq, 0);
      gl.uniform4f(b.u.uE, st.fire, st.ice, st.zap, st.heal * (1 - Math.pow(1 - st.heal, 4) * 0)); gl.uniform4f(b.u.uT, st.gc[0], st.gc[1], st.gc[2], st.glow * .8); gl.uniform2f(b.u.uC, st.hx, st.hy); gl.uniform1f(b.u.uD, st.dis); gl.uniform1f(b.u.uG, st.gray); gl.uniform1f(b.u.uO, st.op); gl.uniform1f(b.u.uK, T);
      gl.bindBuffer(gl.ARRAY_BUFFER, B.g); gl.enableVertexAttribArray(b.a.a); gl.vertexAttribPointer(b.a.a, 2, gl.FLOAT, false, 0, 0); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, B.i); gl.drawElements(gl.TRIANGLES, B.n, gl.UNSIGNED_SHORT, 0);
    }
    if (parts.length) points(parts);
    if (bolts.length) {
      const o = P.l; gl.useProgram(o.p); gl.uniform2f(o.u.uS, W, H); gl.bindBuffer(gl.ARRAY_BUFFER, B.l);
      for (const b of bolts) { const d = []; const w = b.w * 1.5; for (let i = 0; i < b.pts.length; i++) { const a = b.pts[Math.max(0, i - 1)]; const c = b.pts[Math.min(b.pts.length - 1, i + 1)]; const l = Math.hypot(c[0] - a[0], c[1] - a[1]) || 1; const nx = (-(c[1] - a[1]) / l) * w; const ny = ((c[0] - a[0]) / l) * w; d.push(b.pts[i][0] + nx, b.pts[i][1] + ny, 1, b.pts[i][0] - nx, b.pts[i][1] - ny, -1); }
        gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(d), gl.STREAM_DRAW); gl.enableVertexAttribArray(o.a.p); gl.enableVertexAttribArray(o.a.e); gl.vertexAttribPointer(o.a.p, 2, gl.FLOAT, false, 12, 0); gl.vertexAttribPointer(o.a.e, 1, gl.FLOAT, false, 12, 8); gl.uniform4f(o.u.uC, 1, .82, .35, 1 - b.t / b.life); gl.drawArrays(gl.TRIANGLE_STRIP, 0, d.length / 3); }
    }
  }
  function points(l) {
    const o = P.p; const d = B.pd; let n = 0;
    for (const p of l) { if (p.dl && p.a < p.dl) continue; const f = p.to ? 1 : Math.min(1, p.a / .04 + .4) * (1 - Math.pow(p.a / p.life, 2)); const al = p.al * f; d.set([p.x, p.y, p.c[0] * al, p.c[1] * al, p.c[2] * al, (1 - p.add) * al, Math.min(p.size, 900), p.k, p.rot], n * 9); if (++n >= 259) break; }
    if (!n) return; gl.useProgram(o.p); gl.uniform2f(o.u.uS, W, H); gl.uniform1f(o.u.uQ, Q); gl.bindBuffer(gl.ARRAY_BUFFER, B.p); gl.bufferData(gl.ARRAY_BUFFER, d.subarray(0, n * 9), gl.STREAM_DRAW);
    for (const [a, s, f] of [['p', 2, 0], ['c', 4, 8], ['s', 3, 24]]) { gl.enableVertexAttribArray(o.a[a]); gl.vertexAttribPointer(o.a[a], s, gl.FLOAT, false, 36, f); }
    gl.drawArrays(gl.POINTS, 0, n);
  }
  const busy = () => parts.length || bolts.length || timers.length || st.mode !== 'idle' || st.fire > 0 || st.ice > 0 || st.zap > 0 || Math.abs(st.sv) > .02;
  function tick(now) {
    raf = 0; if (!stage || !stage.isConnected || document.hidden || !visible) return;
    const dt = last ? (now - last) / 1000 : .016;
    if (!busy()) { if (st.gray) { step(.001); draw(); return; } if (!last) last = now; else if (dt < .03) { raf = requestAnimationFrame(tick); return; } } // au repos : 30 images par seconde ; boss vaincu : image fixe
    else if (last && !window.PMFX_FORCE) { slow = slow * .92 + Math.min(dt, .1) * .08; if (slow > .045 && idleSkip++ > 40) { idleSkip = 0; slow = .016; if (quality > .5) { quality = quality > .8 ? .7 : .5; measure(); } } } // l'appareil rame : on allège (jamais coupé : avant, un téléphone lent ou en économie d'énergie perdait les animations jusqu'au rechargement)
    last = now; step(Math.min(dt, .05)); draw(); raf = requestAnimationFrame(tick);
  }
  document.addEventListener('visibilitychange', start);
  window.addEventListener('resize', () => { if (stage && texReady) { measure(); start(); } });
  if ('IntersectionObserver' in window) { const io = new IntersectionObserver((e) => { visible = e[e.length - 1].isIntersecting; start(); }); const oa = attach; attach = (o) => { const r = oa(o); io.disconnect(); if (r) io.observe(o.stage); else visible = true; return r; }; }
  reduce.addEventListener?.('change', () => { if (reduce.matches) off(); });
  window.PMFX = { attach: (o) => attach(o), attack, die, flee, enter: () => { enter(); start(); }, detach: off, ok: () => !!stage && texReady && !dead, _dbg: { step, draw, st, set: (s) => { quality = s; } } };
})();
