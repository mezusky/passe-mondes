// Le héros qui court : vrai visage du personnage, corps, cape et lanterne animés en code.
// hero(x, {px, py, h, sexe, look, phase, mode, vy, t}) : px,py = position des pieds, h = hauteur en pixels
{
const HEADS = new Image(); HEADS.src = 'img/passage/tetes.webp';
const P = { bleu: '#2c3558', bleuF: '#1d2440', bleuC: '#42507e', galon: '#a8835a', creme: '#efe2c8', cuir: '#6b412a', cuirF: '#472a1b', or: '#e6b955', pant: '#4a4c55', pantF: '#33353c', cape: '#b5202f', capeF: '#7d1220', capeC: '#dc4150', peau: '#d99a70', acier: '#5c6379', acierC: '#8b94ad', nuit: '#15131a' };
const TAU = Math.PI * 2;
function limb(x, a, b, w1, w2, col, ol) { // segment arrondi de a vers b
  const an = Math.atan2(b[1] - a[1], b[0] - a[0]); const nx = -Math.sin(an); const ny = Math.cos(an);
  x.beginPath(); x.arc(a[0], a[1], w1, an + Math.PI / 2, an - Math.PI / 2); x.lineTo(b[0] - nx * -w2 * -1, b[1] - ny * -w2 * -1); x.arc(b[0], b[1], w2, an - Math.PI / 2, an + Math.PI / 2); x.closePath(); x.lineWidth = 2.4; x.strokeStyle = ol || P.nuit; x.stroke(); x.fillStyle = col; x.fill();
}
const pol = (o, a, l) => [o[0] + Math.sin(a) * l, o[1] + Math.cos(a) * l]; // 0 = vers le bas, positif = vers l'avant
function boot(x, k, an) { x.save(); x.translate(k[0], k[1]); x.rotate(-an); x.lineWidth = 2.4; x.strokeStyle = P.nuit; x.fillStyle = P.cuir; x.beginPath(); x.moveTo(-5.5, -9); x.lineTo(5, -9); x.lineTo(5.5, -1); x.quadraticCurveTo(14, 0, 13.5, 6.5); x.lineTo(-6, 6.5); x.closePath(); x.stroke(); x.fill(); x.fillStyle = P.cuirF; x.fillRect(-6, 4, 19.5, 2.8); x.fillStyle = P.or; x.fillRect(-1.5, -6.5, 3.4, 3.2); x.restore(); }
function leg(x, hip, th, kn, back) { const c = back ? P.pantF : P.pant; const k = pol(hip, th, 15.5); const f = pol(k, th - kn, 15); limb(x, hip, k, 6.6, 5.2, c); limb(x, k, f, 5.2, 4.4, c); boot(x, f, (th - kn) * .8 + (kn > .6 ? -.35 : 0)); }
function cape(x, s, o, len) { // ruban qui flotte derrière
  const n = 7; const up = []; const dn = []; const back = o.mode === 'air' ? (o.vy > 0 ? .35 : 1.15) : .95;
  for (let i = 0; i <= n; i++) { const k = i / n; const w = Math.sin(o.t * 11 - k * 4.4) * 5.5 * k; const lx = s[0] - k * len * (.62 + .38 * back) ; const ly = s[1] + k * len * (.62 - .34 * back) + w; const th = 3 + k * (9 + len * .13); up.push([lx, ly - th * .55]); dn.push([lx + 2, ly + th]); }
  x.beginPath(); x.moveTo(s[0] + 3, s[1] - 4); for (const p of up) x.lineTo(p[0], p[1]); const e = up[n]; const f = dn[n]; x.quadraticCurveTo(e[0] - 7, (e[1] + f[1]) / 2 - 3, f[0], f[1]); for (let i = n; i >= 0; i--) x.lineTo(dn[i][0], dn[i][1]); x.closePath(); x.lineWidth = 2.6; x.strokeStyle = P.nuit; x.lineJoin = 'round'; x.stroke();
  const g = x.createLinearGradient(s[0], s[1], s[0] - len, s[1] + 10); g.addColorStop(0, P.capeC); g.addColorStop(.4, P.cape); g.addColorStop(1, P.capeF); x.fillStyle = g; x.fill();
  x.strokeStyle = '#ffffff22'; x.lineWidth = 2; x.beginPath(); for (let i = 1; i <= n; i++) x.lineTo((up[i][0] * .6 + dn[i][0] * .4), up[i][1] * .6 + dn[i][1] * .4); x.stroke();
}
window.hero = (x, o) => {
  const look = o.look || 0; const girl = o.sexe === 'fille'; const s = o.h / 104; const run = o.mode === 'run'; const air = o.mode === 'air'; const p = o.phase || 0; const idle = !run && !air;
  x.save(); x.translate(o.px, o.py); x.scale(s, s); x.lineCap = 'round'; x.lineJoin = 'round'; const sq = o.sq || 0; x.scale(1 + sq * .6, 1 - sq);
  const bob = run ? Math.abs(Math.cos(p)) * 4.5 : idle ? Math.sin(o.t * 2.4) * .9 : 0; const lean = run ? .2 : air ? (o.vy > 0 ? .12 : .02) : .02;
  const hip = [0, -36 - bob]; const thA = run ? [Math.sin(p) * 1 + .1, Math.sin(p + Math.PI) * 1 + .1] : air ? (o.vy > 0 ? [1.15, -.25] : [.55, -.55]) : [.1, -.12];
  const knA = run ? [.2 + 1.3 * Math.max(0, Math.cos(p)), .2 + 1.3 * Math.max(0, Math.cos(p + Math.PI))] : air ? (o.vy > 0 ? [1.5, 1.1] : [.5, .9]) : [.04, .04];
  if (look === 3) { const g = x.createRadialGradient(0, -52, 8, 0, -52, 70); g.addColorStop(0, '#ffd77a66'); g.addColorStop(1, '#ffd77a00'); x.fillStyle = g; x.fillRect(-80, -130, 160, 150); }
  // haut du corps : repère penché
  const T = (u, v) => { const c = Math.cos(lean); const d = Math.sin(lean); return [hip[0] + u * c - v * d * -1 * -1, hip[1] + v * c + u * d * .4]; };
  const up = (u, v) => [hip[0] + u - v * Math.sin(lean), hip[1] + v * Math.cos(lean)];
  const sh = up(1, -25); const sw = run ? Math.sin(p) : air ? .5 : 0;
  leg(x, [hip[0] - 1, hip[1]], thA[1], knA[1], true);
  // bras arrière, avec l'épée dès la 2e tenue
  const bA = run ? sw * 1.05 - .15 : air ? -.9 : -.1; const e1 = pol([sh[0] - 5, sh[1] + 1], bA, 12); const h1 = pol(e1, bA + .95, 11);
  if (look > 0) { x.save(); x.translate(h1[0], h1[1]); x.rotate(-(bA + 2.2)); x.fillStyle = look === 3 ? '#ffe9a6' : '#cfd6e6'; x.strokeStyle = P.nuit; x.lineWidth = 2.2; x.beginPath(); x.moveTo(-2, 0); x.lineTo(-1.3, 38); x.lineTo(0, 43); x.lineTo(1.3, 38); x.lineTo(2, 0); x.closePath(); x.stroke(); x.fill(); x.fillStyle = P.or; x.beginPath(); x.ellipse(0, 1, 7, 2.6, 0, 0, TAU); x.stroke(); x.fill(); x.restore(); }
  cape(x, [sh[0] - 3, sh[1] - 1], o, [30, 38, 44, 54][look]);
  limb(x, [sh[0] - 5, sh[1] + 1], e1, 5.2, 4.6, P.bleuF); limb(x, e1, h1, 4.2, 3.6, look ? P.cuirF : P.peau); 
  // pans du manteau
  for (const [d, c] of [[-1, P.bleuF], [1, P.bleu]]) { const a = up(d * 7, -3); const fl = run || air ? 1 : .25; const w = Math.sin(o.t * 13 + d) * 3 * fl; x.beginPath(); x.moveTo(a[0] - 6, a[1]); x.lineTo(a[0] + 7, a[1]); x.quadraticCurveTo(a[0] + 5 - fl * 4, a[1] + 12, a[0] + 1 - fl * (d < 0 ? 17 : 7) + w, a[1] + 21 - fl * 4); x.lineTo(a[0] - 10 - fl * (d < 0 ? 14 : 5) + w, a[1] + 18 - fl * 4); x.closePath(); x.lineWidth = 2.4; x.strokeStyle = P.nuit; if (d < 0) { x.stroke(); x.fillStyle = c; x.fill(); } else o._pan = () => { x.stroke(); x.fillStyle = c; x.fill(); x.strokeStyle = P.galon; x.lineWidth = 1.6; x.beginPath(); x.moveTo(a[0] + 1 - fl * 7 + w, a[1] + 20 - fl * 4); x.lineTo(a[0] - 10 - fl * 5 + w, a[1] + 17 - fl * 4); x.stroke(); }; if (d > 0) { leg(x, [hip[0] + 1.5, hip[1]], thA[0], knA[0], false); x.beginPath(); x.moveTo(a[0] - 6, a[1]); x.lineTo(a[0] + 7, a[1]); x.quadraticCurveTo(a[0] + 5 - fl * 4, a[1] + 12, a[0] + 1 - fl * 7 + w, a[1] + 21 - fl * 4); x.lineTo(a[0] - 10 - fl * 5 + w, a[1] + 18 - fl * 4); x.closePath(); x.lineWidth = 2.4; x.strokeStyle = P.nuit; o._pan(); } }
  // buste
  const q = [up(-9.5, 1), up(-11.5, -27), up(9.5, -28), up(9.5, 1)]; x.beginPath(); x.moveTo(...q[0]); x.quadraticCurveTo(...up(-13, -14), ...q[1]); x.quadraticCurveTo(...up(0, -32), ...q[2]); x.quadraticCurveTo(...up(13, -14), ...q[3]); x.closePath(); x.lineWidth = 2.6; x.strokeStyle = P.nuit; x.stroke(); x.fillStyle = look >= 2 ? P.acier : P.bleu; x.fill();
  if (look < 2) { x.fillStyle = P.creme; x.beginPath(); x.moveTo(...up(1, -28)); x.lineTo(...up(8.5, -27)); x.quadraticCurveTo(...up(10.5, -14), ...up(8, -2)); x.lineTo(...up(4.5, -2)); x.closePath(); x.fill(); x.strokeStyle = P.galon; x.lineWidth = 1.7; x.beginPath(); x.moveTo(...up(1, -28)); x.lineTo(...up(4.5, -2)); x.stroke(); } else { x.strokeStyle = P.acierC; x.lineWidth = 2; x.beginPath(); x.moveTo(...up(5, -27)); x.quadraticCurveTo(...up(10, -14), ...up(6, -3)); x.stroke(); x.strokeStyle = P.or; x.lineWidth = 1.6; x.beginPath(); x.moveTo(...up(-9, -9)); x.lineTo(...up(10, -8)); x.stroke(); if (look === 3) { const c = up(4, -18); x.fillStyle = P.or; x.beginPath(); for (let i = 0; i < 8; i++) { const r = i % 2 ? 1.6 : 5; x.lineTo(c[0] + Math.sin(i * TAU / 8) * r, c[1] - Math.cos(i * TAU / 8) * r); } x.fill(); } }
  x.fillStyle = P.cuir; x.beginPath(); x.moveTo(...up(-10, -4)); x.lineTo(...up(10, -4)); x.lineTo(...up(10, 1.5)); x.lineTo(...up(-10, 1.5)); x.closePath(); x.fill(); const bk = up(4, -1.2); x.fillStyle = P.or; x.fillRect(bk[0] - 2.6, bk[1] - 2.6, 5.2, 5.2); x.fillStyle = P.cuirF; x.fillRect(bk[0] - 1.1, bk[1] - 1.1, 2.2, 2.2);
  // col
  x.fillStyle = P.bleuF; x.strokeStyle = P.nuit; x.lineWidth = 2; x.beginPath(); x.moveTo(...up(-11, -25)); x.lineTo(...up(-13, -36)); x.lineTo(...up(4, -30)); x.lineTo(...up(9, -26)); x.closePath(); x.stroke(); x.fill();
  // tête
  const hd = up(3, -29); const tilt = run ? Math.sin(p * 2) * .035 + .06 : air ? (o.vy > 0 ? -.08 : .1) : Math.sin(o.t * 1.6) * .02;
  if (girl) { const n = 6; x.lineWidth = 0; let b = [hd[0] - 13, hd[1] - 6]; for (let i = 0; i < n; i++) { const k = i / n; const an = (run || air ? 1.05 : .2) + Math.sin(o.t * 9 - i * .7) * (run || air ? .3 : .06); b = [b[0] - Math.sin(an) * 5, b[1] + Math.cos(an) * 5]; const r = 5 - k * 1.7; x.fillStyle = P.nuit; x.beginPath(); x.arc(b[0], b[1], r + 1.3, 0, TAU); x.fill(); x.fillStyle = i % 2 ? '#5a3826' : '#6d4630'; x.beginPath(); x.arc(b[0], b[1], r, 0, TAU); x.fill(); } }
  if (HEADS.complete && HEADS.naturalWidth) { x.save(); x.translate(hd[0], hd[1]); x.rotate(tilt); const W = 52; const H = W * 150 / 170; x.shadowColor = P.nuit; x.shadowBlur = 0; x.drawImage(HEADS, ((girl ? 4 : 0) + look) * 170, 0, 170, 150, -W * .56, -H * .86, W, H); x.restore(); }
  // épaulières
  if (look > 0) for (const u of look > 1 ? [-10, 9] : [-10]) { const c = up(u, -25); x.fillStyle = look === 1 ? P.cuir : P.acier; x.strokeStyle = P.nuit; x.lineWidth = 2; x.beginPath(); x.ellipse(c[0], c[1], 7, 5.6, .1, Math.PI, TAU); x.lineTo(c[0] + 7, c[1] + 4); x.lineTo(c[0] - 7, c[1] + 4); x.closePath(); x.stroke(); x.fill(); x.strokeStyle = look === 3 ? P.or : look === 2 ? P.or : P.galon; x.lineWidth = 1.5; x.beginPath(); x.moveTo(c[0] - 6.5, c[1] + 3); x.lineTo(c[0] + 6.5, c[1] + 3); x.stroke(); }
  // fibule
  const fb = up(-2, -26); x.fillStyle = P.or; x.beginPath(); x.arc(fb[0], fb[1], 2.7, 0, TAU); x.fill();
  // bras avant et lanterne
  const fA = run ? -sw * .8 + .35 : air ? 1.5 : .25; const s2 = up(3, -23); const e2 = pol(s2, fA, 12); const h2 = pol(e2, fA + (run ? 1 : air ? .5 : .5), 11); limb(x, s2, e2, 5.6, 4.9, look >= 2 ? P.acier : P.bleuC); limb(x, e2, h2, 4.4, 3.8, look ? P.cuir : P.peau);
  const ls = (run ? Math.sin(p * 2 + 1) * .35 : Math.sin(o.t * 3) * .1); x.save(); x.translate(h2[0], h2[1] + 2); x.rotate(ls); const gl = x.createRadialGradient(0, 11, 2, 0, 11, 34); gl.addColorStop(0, '#ffd27a99'); gl.addColorStop(1, '#ffd27a00'); x.fillStyle = gl; x.fillRect(-36, -25, 72, 72); x.strokeStyle = P.nuit; x.lineWidth = 2; x.fillStyle = '#ffdc82'; x.beginPath(); x.roundRect(-4.6, 6, 9.2, 11, 2); x.stroke(); x.fill(); x.fillStyle = '#fff6d6'; x.beginPath(); x.ellipse(0, 12.500, 1.9, 3.4, 0, 0, TAU); x.fill(); x.fillStyle = P.or; x.beginPath(); x.moveTo(-6, 6.5); x.lineTo(-2.5, 2); x.lineTo(2.5, 2); x.lineTo(6, 6.5); x.closePath(); x.fill(); x.fillRect(-5.8, 16, 11.6, 3); x.strokeStyle = P.or; x.lineWidth = 1.6; x.beginPath(); x.arc(0, 1, 3.2, Math.PI, TAU); x.stroke(); x.restore();
  x.restore();
};
window.heroReady = HEADS.decode().catch(() => {});
}
