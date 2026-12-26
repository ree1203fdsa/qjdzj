export type G = CanvasRenderingContext2D;
const cache = new Map<string, string>();
/** 색을 밝게(+)·어둡게(-) 옮긴다. */
export function shade(hex: string, k: number): string {
  const key = hex + k;
  let v = cache.get(key);
  if (!v) {
    const n = parseInt(hex.slice(1), 16);
    const f = (c: number) => Math.round(k > 0 ? c + (255 - c) * k : c * (1 + k));
    v = `#${[n >> 16, (n >> 8) & 255, n & 255].map((c) => f(c).toString(16).padStart(2, '0')).join('')}`;
    cache.set(key, v);
  }
  return v;
}
export const rect = (g: G, x: number, y: number, w: number, h: number, c: string) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
export function poly(g: G, pts: number[], c: string) {
  g.fillStyle = c; g.beginPath(); g.moveTo(pts[0], pts[1]);
  for (let i = 2; i < pts.length; i += 2) g.lineTo(pts[i], pts[i + 1]);
  g.closePath(); g.fill();
}
export function rr(g: G, x: number, y: number, w: number, h: number, r: number, c: string) {
  g.fillStyle = c; g.beginPath(); g.roundRect(x, y, w, h, r); g.fill();
}
export function disc(g: G, x: number, y: number, r: number, c: string) { g.fillStyle = c; g.beginPath(); g.arc(x, y, Math.max(0, r), 0, 7); g.fill(); }
export function line(g: G, pts: number[], c: string, w = 1) {
  g.strokeStyle = c; g.lineWidth = w; g.lineJoin = 'round'; g.lineCap = 'round'; g.beginPath(); g.moveTo(pts[0], pts[1]);
  for (let i = 2; i < pts.length; i += 2) g.lineTo(pts[i], pts[i + 1]);
  g.stroke();
}
/** 바닥(y=base)에 놓인 상자. 윗면과 그늘, 바닥 그림자까지 그린다. */
export function box(g: G, x: number, base: number, w: number, h: number, c: string, d = 5) {
  poly(g, [x - 2, base, x + w + 3, base, x + w + 7, base + 3, x + 3, base + 3], 'rgba(0,0,0,.35)');
  rect(g, x, base - h, w, h, c);
  poly(g, [x, base - h, x + w, base - h, x + w - d * 0.7, base - h - d, x + d * 0.7, base - h - d], shade(c, 0.22));
  rect(g, x + w * 0.72, base - h, w * 0.28, h, 'rgba(0,0,0,.16)');
  rect(g, x, base - h, w, 1, shade(c, 0.35));
  rect(g, x, base - 3, w, 3, 'rgba(0,0,0,.25)');
}
/** 세워 둔 원통 탱크 */
export function tank(g: G, x: number, base: number, w: number, h: number, c: string) {
  g.fillStyle = 'rgba(0,0,0,.35)'; g.beginPath(); g.ellipse(x + w / 2 + 2, base, w / 2 + 4, 4, 0, 0, 7); g.fill();
  const r = Math.min(w * 0.2, 7), gr = g.createLinearGradient(x, 0, x + w, 0);
  gr.addColorStop(0, shade(c, -0.35)); gr.addColorStop(0.28, shade(c, 0.28)); gr.addColorStop(0.55, c); gr.addColorStop(1, shade(c, -0.5));
  g.fillStyle = gr; g.beginPath(); g.moveTo(x, base - h + r); g.ellipse(x + w / 2, base - h + r, w / 2, r, 0, Math.PI, 0);
  g.lineTo(x + w, base - 2); g.ellipse(x + w / 2, base - 2, w / 2, 3, 0, 0, Math.PI); g.closePath(); g.fill();
  g.strokeStyle = 'rgba(0,0,0,.25)'; g.lineWidth = 1;
  for (const k of [0.35, 0.7]) { g.beginPath(); g.ellipse(x + w / 2, base - h * k, w / 2, 3, 0, 0, Math.PI); g.stroke(); }
}
export function pipe(g: G, pts: number[], c: string, w = 5) {
  line(g, pts, shade(c, -0.45), w + 1.5); line(g, pts, c, w);
  g.save(); g.translate(-w * 0.18, -w * 0.18); line(g, pts, shade(c, 0.4), w * 0.25); g.restore();
}
export function screen(g: G, x: number, y: number, w: number, h: number, glow: string, kind = 0) {
  rr(g, x - 2, y - 2, w + 4, h + 4, 1.5, '#1b222b');
  rect(g, x, y, w, h, shade(glow, -0.72));
  g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip();
  if (kind === 0) { for (let i = 0; i < h / 3.5; i++) rect(g, x + 2, y + 2 + i * 3.5, w * (0.3 + ((i * 37) % 11) / 18), 1.2, glow); }
  else if (kind === 1) { const p: number[] = []; for (let i = 0; i <= 10; i++) p.push(x + (w * i) / 10, y + h * (0.55 + 0.3 * Math.sin(i * 1.7))); line(g, p, glow, 1.2); }
  else if (kind === 2) { g.strokeStyle = glow; g.lineWidth = 0.8; for (const r of [0.2, 0.33, 0.45]) { g.beginPath(); g.arc(x + w / 2, y + h / 2, h * r, 0, 7); g.stroke(); } line(g, [x, y + h / 2, x + w, y + h / 2], shade(glow, -0.4), 0.6); }
  else { for (let i = 0; i < 5; i++) rect(g, x + 2 + (i * (w - 4)) / 5, y + h - h * (0.25 + ((i * 53) % 7) / 11), (w - 4) / 5 - 1, h, glow); }
  poly(g, [x, y, x + w * 0.45, y, x + w * 0.15, y + h, x, y + h], 'rgba(255,255,255,.06)');
  g.restore();
}
export function hazard(g: G, x: number, y: number, w: number, h: number) {
  g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); rect(g, x, y, w, h, '#c39a2d');
  for (let i = -h; i < w; i += h * 1.6) poly(g, [x + i, y + h, x + i + h, y, x + i + h * 1.8, y, x + i + h * 0.8, y + h], '#1d2024');
  g.restore();
}
export function leaf(g: G, x: number, y: number, r: number, c: string, seed = 0) {
  for (let i = 0; i < 5; i++) {
    const a = -Math.PI / 2 + (i - 2) * 0.5 + Math.sin(seed + i) * 0.15;
    g.save(); g.translate(x, y); g.rotate(a); g.fillStyle = shade(c, ((i + seed) % 3) * 0.13 - 0.12);
    g.beginPath(); g.ellipse(r * 0.6, 0, r * 0.62, r * 0.24, 0, 0, 7); g.fill(); g.restore();
  }
}
const SKIN = ['#e6b893', '#d9a37b', '#c68b62', '#f0c8a6'], HAIR = ['#23201f', '#3a2b22', '#5a4632', '#8b8780', '#1a1c22'];
/** 키 약 32의 사람. walk가 0이면 서 있다. */
export function person(g: G, x: number, y: number, suit: string, look: number, walk: number, dir = 1, k = 1) {
  g.save(); g.translate(x, y); g.scale(k * dir, k);
  g.fillStyle = 'rgba(0,0,0,.35)'; g.beginPath(); g.ellipse(0, 0, 6, 1.7, 0, 0, 7); g.fill();
  const sw = Math.sin(walk) * 3.6, bob = Math.abs(Math.cos(walk)) * (walk ? 0.8 : 0), dark = shade(suit, -0.45);
  g.lineCap = 'round';
  line(g, [0, -13, -sw, -1], shade(dark, -0.2), 3.4); line(g, [0, -13, sw, -1], dark, 3.4);
  line(g, [1.4, -21 - bob, 1 - sw * 0.8, -13.5], shade(suit, -0.35), 2.6);
  rr(g, -4.2, -24 - bob, 8.4, 12, 2.6, suit); rect(g, -4.2, -17 - bob, 2.6, 5, 'rgba(0,0,0,.14)'); rect(g, -4.2, -13.2 - bob, 8.4, 1.4, dark);
  line(g, [-1.6, -21.5 - bob, -1 + sw * 0.8, -13.5], shade(suit, 0.12), 2.6);
  const skin = SKIN[look % 4], hair = HAIR[(look >> 2) % 5];
  rect(g, -1.2, -26 - bob, 2.6, 3, shade(skin, -0.2)); disc(g, 0.3, -28.6 - bob, 3.5, skin);
  g.fillStyle = hair; g.beginPath(); g.arc(0, -29.4 - bob, 3.8, Math.PI * 0.95, Math.PI * 1.95); g.fill();
  if (look % 3 === 0) rr(g, -4, -29.5 - bob, 2.6, 6, 1.2, hair);
  g.restore();
}
