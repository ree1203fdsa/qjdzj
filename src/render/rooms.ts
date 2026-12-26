import { lookTier } from '../game/data/facilities';
import type { FacId } from '../game/types';
import { box, disc, hazard, leaf, line, pipe, poly, rect, rr, screen, shade, tank, type G } from './prims';

export const RW = 200, RH = 124, GAP = 8;
export const roomW = (size: number) => (size === 2 ? RW * 2 + GAP : RW);

interface Art {
  wall: string; floor: string; light: string;
  back?: (g: G, w: number, h: number, lv: number) => void;
  mid: (g: G, w: number, h: number, lv: number) => void;
  live?: (g: G, w: number, h: number, lv: number, t: number, eff: number) => void;
}
/** 레벨에 따라 늘어나는 설비 개수 */
const n = (lv: number, a: number, b: number) => Math.round(a + ((b - a) * (lv - 1)) / 9);
const each = (c: number, f: (i: number) => void) => { for (let i = 0; i < c; i++) f(i); };
const blink = (g: G, x: number, y: number, t: number, seed: number, on: string, r = 1.4) => { if (Math.sin(t * (2 + (seed % 3)) + seed * 2.1) > -0.2) disc(g, x, y, r, on); };
const TEAL = '#4fd0c0', BLUE = '#5aa2ea', AMBER = '#e8ab4e', GREEN = '#7fcf83', RED = '#e05a4e';
const STEEL = '#6f7f8e', DARK = '#2c3743';

function console_(g: G, x: number, h: number, w: number, c: string, glow: string, kind = 0) {
  box(g, x, h, w, 17, c, 5);
  poly(g, [x + 1, h - 17, x + w - 1, h - 17, x + w - 4, h - 25, x + 4, h - 25], shade(c, -0.25));
  each(Math.floor(w / 6), (i) => rect(g, x + 5 + i * 5.6, h - 22 + (i % 2) * 2, 3, 1.4, i % 4 === 0 ? AMBER : glow));
  screen(g, x + w * 0.2, h - 44, w * 0.6, 15, glow, kind);
  rect(g, x + w / 2 - 1.5, h - 28, 3, 5, '#1b222b');
}
function chair(g: G, x: number, h: number, c: string) { rect(g, x + 4, h - 9, 2, 8, '#20262d'); rr(g, x, h - 12, 11, 3.5, 1, c); rr(g, x - 1, h - 25, 3, 14, 1, c); rect(g, x + 1, h - 1.5, 9, 1.5, '#20262d'); }
function shelf(g: G, x: number, h: number, w: number, tall: number, rows: number, fill: (x: number, y: number, i: number) => void) {
  rect(g, x, h - tall, w, tall, 'rgba(0,0,0,.3)');
  each(rows, (r) => {
    const y = h - 4 - (r * (tall - 4)) / rows;
    for (let i = 0; i * 10 + 10 <= w - 4; i++) fill(x + 3 + i * 10, y, i + r * 7);
    rect(g, x, y, w, 2, STEEL);
  });
  rect(g, x, h - tall, 2.5, tall, shade(STEEL, 0.15)); rect(g, x + w - 2.5, h - tall, 2.5, tall, shade(STEEL, -0.2));
}
function bed(g: G, x: number, y: number, w: number, blanket: string) {
  rect(g, x, y - 3, w, 3, STEEL); rr(g, x + 1, y - 8, w - 2, 5.5, 1.5, '#d8d3c6'); rr(g, x + w * 0.32, y - 9, w * 0.66, 6.5, 1.5, blanket);
  rect(g, x + w * 0.32, y - 9, 2.5, 6.5, shade(blanket, 0.3)); rr(g, x + 2.5, y - 10.5, 9, 4, 1.8, '#f0ece1');
}
function rack(g: G, x: number, h: number, tall: number, lv: number, c = '#1d2732') {
  box(g, x, h, 22, tall, c, 5);
  each(Math.floor((tall - 8) / 7), (i) => { rect(g, x + 2.5, h - tall + 4 + i * 7, 17, 5, '#0f161e'); rect(g, x + 4, h - tall + 6 + i * 7, lv > 6 ? 9 : 5, 1.2, lv > 6 ? BLUE : '#3c5063'); });
}
function planter(g: G, x: number, y: number, w: number, c: string, seed: number, r = 7) {
  rr(g, x, y - 5, w, 6, 1.5, '#cfd8d6'); rect(g, x, y - 1, w, 2, '#8fa09d');
  for (let i = 0; i * 9 + 8 < w; i++) leaf(g, x + 6 + i * 9, y - 5, r, c, seed + i);
}
function turbine(g: G, x: number, h: number, w: number, c: string) {
  box(g, x - 4, h, w + 8, 10, '#3a444e', 4);
  const y = h - 34, gr = g.createLinearGradient(0, y - 22, 0, y + 24);
  gr.addColorStop(0, shade(c, 0.35)); gr.addColorStop(0.35, c); gr.addColorStop(1, shade(c, -0.55));
  g.fillStyle = gr; g.beginPath(); g.roundRect(x, y - 21, w, 45, 9); g.fill();
  each(3, (i) => rect(g, x + w * (0.3 + i * 0.2), y - 21, 2, 45, 'rgba(0,0,0,.28)'));
  disc(g, x + 13, y + 1, 15, shade(c, -0.5)); disc(g, x + 13, y + 1, 12.5, '#161c23');
  rect(g, x + w * 0.45, y - 27, w * 0.3, 7, shade(c, -0.25));
}
function fan(g: G, x: number, y: number, r: number, t: number, c: string, blades = 5) {
  g.save(); g.translate(x, y); g.rotate(t);
  each(blades, () => { g.rotate((Math.PI * 2) / blades); g.fillStyle = c; g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(r * 0.55, -r * 0.45, r, -r * 0.1); g.lineTo(r * 0.9, r * 0.2); g.closePath(); g.fill(); });
  disc(g, 0, 0, r * 0.24, '#aab6bf'); g.restore();
}
function table(g: G, x: number, h: number, w: number, c: string) { rect(g, x + 4, h - 14, 2.5, 14, DARK); rect(g, x + w - 7, h - 14, 2.5, 14, DARK); poly(g, [x, h - 14, x + w, h - 14, x + w - 4, h - 19, x + 4, h - 19], shade(c, 0.2)); rect(g, x, h - 14, w, 3, c); }

const ART: Record<FacId, Art> = {
  command: {
    wall: '#2d4a5e', floor: '#3a4a58', light: '#bfe9ea',
    back: (g, w, _h, lv) => {
      screen(g, w * 0.24, 18, w * 0.52, 44, TEAL, 2);
      each(n(lv, 1, 3), (i) => { screen(g, w * 0.05, 20 + i * 18, w * 0.13, 12, BLUE, i % 4); screen(g, w * 0.82, 20 + i * 18, w * 0.13, 12, AMBER, (i + 1) % 4); });
      rect(g, w * 0.24, 66, w * 0.52, 3, '#1b222b');
    },
    mid: (g, w, h, lv) => { console_(g, 14, h, 46, '#455868', TEAL, 1); console_(g, w - 60, h, 46, '#455868', BLUE, 3); if (lv >= 4) console_(g, w / 2 - 22, h, 44, '#51697a', AMBER, 0); chair(g, 64, h, '#8c3f38'); if (lv >= 7) chair(g, w - 76, h, '#8c3f38'); },
    live: (g, w, _h, _l, t) => { g.save(); g.translate(w / 2, 41); g.rotate(t * 1.2); g.globalAlpha = 0.5; poly(g, [0, 0, 17, -6, 18, 0], TEAL); g.restore(); },
  },
  generator: {
    wall: '#4a4540', floor: '#3b3a3a', light: '#ffd9a0',
    back: (g, w, h) => { pipe(g, [0, 24, w * 0.4, 24, w * 0.4, h], '#a5652f', 7); pipe(g, [w, 36, w * 0.68, 36, w * 0.68, h], '#5f7382', 6); hazard(g, 0, h - 12, w, 5); disc(g, w * 0.86, 62, 9, '#d8dcd8'); line(g, [w * 0.86, 62, w * 0.86 + 5, 57], RED, 1.4); },
    mid: (g, _w, h, lv) => { turbine(g, 20, h, 78, lv >= 7 ? '#3f86a0' : lv >= 4 ? '#5d7f58' : '#b0702f'); if (lv >= 4) turbine(g, 112, h, 66, lv >= 7 ? '#3f86a0' : '#5d7f58'); else { box(g, 124, h, 40, 42, '#5a6672'); screen(g, 131, h - 36, 26, 10, AMBER, 1); } },
    live: (g, w, h, lv, t, e) => { fan(g, 33, h - 33, 11, t * 7 * e, '#8b98a3'); if (lv >= 4) fan(g, 125, h - 33, 11, -t * 7 * e, '#8b98a3'); blink(g, w - 16, h - 60, t, 1, e > 0.4 ? GREEN : RED, 2); },
  },
  foodStore: {
    wall: '#54493c', floor: '#4a4138', light: '#ffe2b4',
    mid: (g, w, h, lv) => {
      const cols = ['#b5533c', '#d8a94a', '#7d8f4e', '#c9c2ae', '#8a5a3a'], k = n(lv, 2, 4), sw = (w - 24) / k - 6;
      each(k, (i) => shelf(g, 12 + i * (sw + 6), h, sw, n(lv, 58, 88), n(lv, 3, 5), (x, y, q) => (q % 3 === 0 ? rr(g, x, y - 9, 8, 9, 1, cols[q % 5]) : (rr(g, x, y - 11, 7, 11, 2, cols[q % 5]), rect(g, x, y - 8, 7, 4, '#efe8d6')))));
    },
    live: () => {},
  },
  waterTank: {
    wall: '#35505f', floor: '#33434e', light: '#c6e8f2',
    back: (g, w) => { pipe(g, [0, 22, w, 22], '#4f7d96', 7); each(4, (i) => pipe(g, [w * (0.17 + i * 0.22), 22, w * (0.17 + i * 0.22), 50], '#4f7d96', 5)); },
    mid: (g, w, h, lv) => { const k = n(lv, 2, 4), tw = (w - 26) / k - 8; each(k, (i) => { const x = 14 + i * (tw + 8); tank(g, x, h, tw, n(lv, 58, 84), lv >= 7 ? '#8fa9b5' : '#5f8296'); rr(g, x + tw / 2 - 3.5, h - 46, 7, 36, 2, '#0e2530'); }); },
    live: (g, w, h, lv, t) => { const k = n(lv, 2, 4), tw = (w - 26) / k - 8; each(k, (i) => { const lvH = 22 + Math.sin(t * 0.7 + i) * 2; rect(g, 14 + i * (tw + 8) + tw / 2 - 2.5, h - 11 - lvH, 5, lvH, '#49b7e0'); }); },
  },
  dorm: {
    wall: '#5d4f4a', floor: '#55463d', light: '#ffd8a0',
    back: (g, w, _h, lv) => { each(n(lv, 1, 3), (i) => { rr(g, 40 + i * 55, 28, 24, 17, 1, '#d9cdb4'); poly(g, [42 + i * 55, 43, 50 + i * 55, 34, 57 + i * 55, 40, 62 + i * 55, 36, 62 + i * 55, 43], ['#5f8a7a', '#b5704a', '#5b7a9c'][i]); }); if (lv >= 5) rect(g, 0, 54, w, 2, '#c49a5c'); },
    mid: (g, w, h, lv) => {
      const k = lv >= 6 ? 4 : 3, bw = (w - 28) / k - 7, cs = ['#4c7690', '#a75c45', '#6c8456', '#a98a48'];
      each(k, (i) => { const x = 14 + i * (bw + 7); rect(g, x, h - 58, 2.5, 58, STEEL); rect(g, x + bw - 2.5, h - 58, 2.5, 58, shade(STEEL, -0.25)); bed(g, x, h - 5, bw, cs[i % 4]); bed(g, x, h - 33, bw, cs[(i + 1) % 4]); if (lv >= 4) { disc(g, x + bw - 6, h - 49, 2, '#ffe3a6'); } });
    },
    live: () => {},
  },
  canteen: {
    wall: '#64503f', floor: '#58483b', light: '#ffdca6',
    back: (g, w, _h, lv) => { rr(g, w * 0.55, 26, w * 0.38, 28, 1, '#26322f'); each(4, (i) => rect(g, w * 0.58, 31 + i * 5, w * (0.12 + ((i * 7) % 4) * 0.05), 1.6, '#dcd8c4')); rect(g, 0, 60, w, 3, '#8a6a48'); if (lv >= 4) each(3, (i) => { line(g, [24 + i * 28, 14, 24 + i * 28, 30], '#1f1a16', 1); poly(g, [18 + i * 28, 36, 30 + i * 28, 36, 26 + i * 28, 30, 22 + i * 28, 30], '#c5653b'); }); },
    mid: (g, _w, h, lv) => { box(g, 10, h, 54, 27, '#93a0a6'); each(3, (i) => { tank(g, 14 + i * 16, h - 28, 12, 9, '#b9c2c6'); }); each(n(lv, 2, 3), (i) => { const x = 74 + i * (lv >= 6 ? 41 : 60); table(g, x, h, lv >= 6 ? 36 : 48, '#a9764a'); rect(g, x + 9, h - 22, 7, 2.5, '#e9e4d6'); rect(g, x + 24, h - 22, 7, 2.5, '#e9e4d6'); }); },
    live: (g, _w, h, _l, t) => { g.globalAlpha = 0.25; each(3, (i) => { const k = (t * 0.5 + i * 0.33) % 1; disc(g, 20 + i * 16 + Math.sin(t + i) * 2, h - 42 - k * 18, 2 + k * 3, '#fff'); }); g.globalAlpha = 1; },
  },
  toilet: {
    wall: '#4d6a6d', floor: '#48595c', light: '#dff5f0',
    back: (g, w, h) => { for (let y = 30; y < h; y += 9) for (let x = (y / 9) % 2 ? 0 : 6; x < w; x += 12) rect(g, x, y, 11, 8, (x * 7 + y * 3) % 5 === 0 ? '#5b7b7d' : '#547275'); },
    mid: (g, w, h, lv) => { const k = n(lv, 3, 5), cw = (w * 0.6) / k; each(k, (i) => { const x = 10 + i * cw; rect(g, x, h - 60, cw - 2, 56, lv >= 7 ? '#d9dfdc' : '#7fa3a0'); rect(g, x + cw - 4, h - 62, 3, 62, '#39494b'); disc(g, x + cw - 9, h - 32, 1.5, '#39494b'); }); each(2, (i) => { const x = w * 0.68 + i * 28; rr(g, x, h - 62, 20, 22, 1, '#b8d5dc'); poly(g, [x + 3, h - 42, x + 12, h - 60, x + 17, h - 60, x + 8, h - 42], '#d8eaee'); rr(g, x - 1, h - 32, 22, 6, 2.5, '#e7ecea'); rect(g, x + 8, h - 26, 4, 26, '#c3cbc9'); }); },
  },
  medbay: {
    wall: '#5f8184', floor: '#56696c', light: '#f0ffff',
    back: (g, w) => { rr(g, w * 0.43, 22, 26, 26, 2, '#e8eeec'); rect(g, w * 0.43 + 10, 26, 6, 18, '#c8483f'); rect(g, w * 0.43 + 4, 32, 18, 6, '#c8483f'); rect(g, 0, 62, w, 3, '#8fc4bf'); },
    mid: (g, w, h, lv) => { const k = n(lv, 2, 3), bw = (w - 30) / k - 12; each(k, (i) => { const x = 14 + i * (bw + 12); each(2, (j) => rect(g, x + 4 + j * (bw - 11), h - 12, 2.5, 12, STEEL)); bed(g, x, h - 11, bw, lv >= 7 ? '#77b9c4' : '#9dc6bb'); rect(g, x + bw + 2, h - 56, 1.8, 56, '#c5cfd1'); rr(g, x + bw - 1, h - 58, 7, 10, 2, '#e6f2ee'); if (lv >= 4) screen(g, x + 4, h - 54, 20, 12, GREEN, 1); }); },
    live: (g, w, h, lv, t) => { if (lv >= 4) each(n(lv, 2, 3), (i) => blink(g, 20 + i * ((w - 30) / n(lv, 2, 3)), h - 38, t, i, RED, 1.3)); },
  },
  hydro: {
    wall: '#3a5146', floor: '#37463e', light: '#e6f5c8',
    back: (g, w) => { pipe(g, [0, 20, w, 20], '#6d9aa3', 4); },
    mid: (g, w, h, lv) => { const cols = lv >= 6 ? 3 : 2, rows = lv >= 3 ? 3 : 2, cw = (w - 22) / cols - 7; each(cols, (c) => { const x = 12 + c * (cw + 7); rect(g, x, h - rows * 30 - 4, 2.5, rows * 30 + 4, '#a9b8b2'); rect(g, x + cw - 2.5, h - rows * 30 - 4, 2.5, rows * 30 + 4, '#7f908a'); each(rows, (r) => { const y = h - 6 - r * 30; rect(g, x + 3, y - 25, cw - 6, 2, lv >= 7 ? '#f7d8f0' : '#fbf3cf'); poly(g, [x + 3, y - 23, x + cw - 3, y - 23, x + cw - 1, y - 6, x + 1, y - 6], lv >= 7 ? 'rgba(240,170,230,.13)' : 'rgba(255,244,190,.13)'); planter(g, x, y, cw, ['#6fae4b', '#8fbf4f', '#4f9a5b'][(c + r) % 3], c * 3 + r, 9); if ((c + r) % 2) each(3, (i) => disc(g, x + 10 + (i * (cw - 14)) / 3, y - 9, 1.8, '#d9503f')); }); }); },
    live: (g, w, h, _l, t) => { g.globalAlpha = 0.7; each(4, (i) => { const k = (t * 0.6 + i * 0.27) % 1; rect(g, 20 + ((i * 47) % (w - 30)), h - 30 + k * 22, 1, 3, '#9fdcf0'); }); g.globalAlpha = 1; },
  },
  foodProc: {
    wall: '#55585a', floor: '#45494c', light: '#fff0d2',
    back: (g, w) => { pipe(g, [0, 26, w * 0.3, 26, w * 0.3, 60], '#a9b2b5', 8); },
    mid: (g, w, h, lv) => { box(g, 12, h, 46, 60, '#9aa7ab'); poly(g, [18, h - 78, 52, h - 78, 44, h - 62, 26, h - 62], '#b9c4c7'); screen(g, 22, h - 48, 24, 10, AMBER, 3); rect(g, 58, h - 24, w - 72, 6, '#23292e'); rect(g, 58, h - 18, w - 72, 3, STEEL); each(6, (i) => rect(g, 66 + (i * (w - 90)) / 5, h - 15, 3, 15, DARK)); if (lv >= 5) { box(g, w - 52, h, 34, 54, lv >= 7 ? '#c96f3c' : '#7e8c92'); } },
    live: (g, w, h, lv, t, e) => { const L = w - (lv >= 5 ? 124 : 80); each(5, (i) => { const k = (t * 0.12 * Math.min(1, e) + i / 5) % 1; rr(g, 60 + k * L, h - 34, 9, 10, 2, '#c8cdc9'); rect(g, 60 + k * L, h - 31, 9, 4, '#b5533c'); }); each(6, (i) => disc(g, 64 + (i * (w - 86)) / 5, h - 19, 2.2, '#7b8a94')); },
  },
  purifier: {
    wall: '#33535f', floor: '#31434c', light: '#c9f0f2',
    back: (g, w) => { pipe(g, [0, 20, w * 0.85, 20, w * 0.85, 60], '#3f8f9c', 7); pipe(g, [0, 34, w * 0.5, 34, w * 0.5, 60], '#7d8f99', 5); },
    mid: (g, w, h, lv) => { const k = n(lv, 2, 4); tank(g, 12, h, 50, n(lv, 56, 74), '#4a93a0'); each(k, (i) => { const x = 74 + i * ((w - 88) / k), tw = (w - 88) / k - 8; rr(g, x, h - 60, tw, 54, 5, '#0f2a35'); rect(g, x - 1, h - 64, tw + 2, 6, STEEL); rect(g, x - 1, h - 8, tw + 2, 8, STEEL); }); },
    live: (g, w, h, lv, t, e) => { const k = n(lv, 2, 4); each(k, (i) => { const x = 74 + i * ((w - 88) / k), tw = (w - 88) / k - 8; rect(g, x + 2, h - 50, tw - 4, 42, ['#5d8f8a', '#4aa6b8', '#58c2de', '#7ad6ee'][Math.min(3, Math.round((i * 3) / Math.max(1, k - 1)))]); each(4, (j) => { const p = (t * 0.5 * Math.max(0.1, e) + j * 0.25 + i * 0.1) % 1; disc(g, x + 5 + ((j * 7) % Math.max(4, tw - 9)), h - 10 - p * 38, 1.3, 'rgba(230,250,255,.8)'); }); }); },
  },
  oxygen: {
    wall: '#46606c', floor: '#3d4d57', light: '#e2f6ff',
    back: (g, w) => { rr(g, w * 0.36, 20, w * 0.28, 26, 2, '#1c2730'); each(6, (i) => rect(g, w * 0.375, 23 + i * 4, w * 0.25, 1.5, '#55697a')); },
    mid: (g, w, h, lv) => { box(g, w / 2 - 28, h, 56, 40, '#5d7787'); screen(g, w / 2 - 18, h - 34, 36, 12, BLUE, 1); each(n(lv, 2, 4), (i) => { tank(g, 10 + i * 15, h, 14, n(lv, 50, 70), '#dfe8ea'); rect(g, 10 + i * 15, h - 30, 14, 5, '#3f8fce'); tank(g, w - 24 - i * 15, h, 14, n(lv, 50, 70), '#dfe8ea'); rect(g, w - 24 - i * 15, h - 30, 14, 5, '#3f8fce'); }); pipe(g, [22, h - n(lv, 52, 72), 22, 30, w - 18, 30, w - 18, h - n(lv, 52, 72)], '#9fb4bf', 3); },
    live: (g, w, h, _l, t, e) => { disc(g, w / 2, h - 56, 12, '#1a242c'); fan(g, w / 2, h - 56, 10.5, t * 5 * e, '#8fb6c9', 6); },
  },
  recycler: {
    wall: '#4b4f45', floor: '#3f413a', light: '#f4e6bd',
    back: (g, w, h) => hazard(g, 0, h - 10, w, 4),
    mid: (g, w, h, lv) => { poly(g, [14, h, 66, h, 58, h - 13, 46, h - 22, 32, h - 18, 22, h - 9], '#6a6255'); each(9, (i) => rect(g, 20 + ((i * 17) % 40), h - 6 - ((i * 5) % 10), 6, 3, ['#8f5f3b', '#7b8a94', '#a3834d'][i % 3])); box(g, 78, h, 58, 58, lv >= 7 ? '#3f7d83' : '#8c6a34'); poly(g, [82, h - 76, 132, h - 76, 122, h - 60, 92, h - 60], '#59626a'); rect(g, 92, h - 34, 30, 18, '#14181c'); each(n(lv, 1, 3), (i) => { box(g, w - 54, h - i * 13, 40, 11, i % 2 ? '#b3683c' : '#7f8c96', 3); }); },
    live: (g, _w, h, _l, t, e) => { if (e > 0) { g.globalAlpha = 0.75; rect(g, 94, h - 32, 26, 14, Math.sin(t * 9) > 0 ? '#e98a3a' : '#cf6a2c'); g.globalAlpha = 1; each(4, (i) => { const k = (t * 1.6 + i * 0.25) % 1; disc(g, 107 + Math.sin(i * 9) * 14 * k, h - 60 - Math.sin(k * 3) * 14, 1, '#ffcf73'); }); } },
  },
  lab: {
    wall: '#4e6b78', floor: '#46565f', light: '#effcff',
    back: (g, w) => { rr(g, w * 0.08, 24, w * 0.3, 30, 1, '#dfe7e6'); line(g, [w * 0.11, 46, w * 0.18, 34, w * 0.24, 42, w * 0.34, 29], '#3f7d9c', 1.4); each(3, (i) => rect(g, w * 0.5, 28 + i * 11, w * 0.4, 2, '#8fa3ac')); each(9, (i) => rr(g, w * 0.52 + (i % 5) * 14, 20 + Math.floor(i / 5) * 11, 6, 8, 1.5, ['#58b7a8', '#d08a45', '#5c8fce', '#b9c6ca'][i % 4])); },
    mid: (g, w, h, lv) => { box(g, 12, h, 88, 25, '#d5dddc'); [['#4fc3b0', 20], ['#e0a04a', 36], ['#6a9fe0', 52]].forEach(([c, x]) => { poly(g, [+x, h - 30, +x + 11, h - 30, +x + 7, h - 40, +x + 4, h - 40], c as string); rect(g, +x + 3.5, h - 46, 4, 7, '#cfe3e6'); }); box(g, 72, h - 26, 16, 6, '#38444e', 2); line(g, [80, h - 32, 86, h - 46], '#38444e', 4); console_(g, 112, h, 42, '#7d929c', BLUE, 1); if (lv >= 5) { tank(g, w - 38, h, 28, 72, '#a6bcc4'); rr(g, w - 33, h - 60, 18, 44, 6, '#123440'); } },
    live: (g, w, h, lv, t) => { if (lv >= 5) { rr(g, w - 31, h - 58, 14, 40, 5, '#2b9c95'); each(3, (i) => disc(g, w - 24 + Math.sin(t + i * 2) * 4, h - 22 - ((t * 9 + i * 13) % 34), 1.6, '#c9fff4')); } const k = (t * 0.7) % 1; disc(g, 41.5 + Math.sin(t * 3), h - 46 - k * 9, 1.4 * (1 - k), '#ffe0ae'); },
  },
  server: {
    wall: '#26374b', floor: '#253342', light: '#a9d2ff',
    back: (g, w) => { each(3, (i) => line(g, [0, 18 + i * 4, w, 18 + i * 4], ['#3c6fa0', '#b06a3a', '#4b8f88'][i], 1.6)); },
    mid: (g, w, h, lv) => { const k = n(lv, 4, 7); each(k, (i) => rack(g, 10 + (i * (w - 42)) / (k - 1), h, n(lv, 60, 78), lv)); },
    live: (g, w, h, lv, t, e) => { const k = n(lv, 4, 7), tall = n(lv, 60, 78); if (e > 0) each(k, (i) => each(Math.floor((tall - 8) / 7), (j) => blink(g, 27 + (i * (w - 42)) / (k - 1), h - tall + 6.5 + j * 7, t * 2, i * 5 + j * 3, j % 5 === 0 ? AMBER : TEAL, 1.1))); },
  },
  comms: {
    wall: '#3c4c62', floor: '#36424f', light: '#d6e6ff',
    back: (g, w) => { screen(g, w * 0.3, 18, w * 0.42, 36, BLUE, 1); disc(g, w * 0.14, 38, 13, '#cfd8dc'); disc(g, w * 0.14 + 3, 36, 9, '#93a3ad'); line(g, [w * 0.14, 38, w * 0.14 + 13, 26], '#e4eaec', 1.6); },
    mid: (g, w, h, lv) => { console_(g, 14, h, 50, '#5a6c80', AMBER, 1); console_(g, 74, h, 50, '#5a6c80', BLUE, 2); chair(g, 128, h, '#3d6b8a'); rack(g, w - 34, h, 72, lv); if (lv >= 6) rack(g, w - 58, h, 72, lv); },
    live: (g, w, h, _l, t) => { each(3, (i) => { const k = (t * 0.6 + i / 3) % 1; g.globalAlpha = 1 - k; g.strokeStyle = '#9cc8ff'; g.lineWidth = 1; g.beginPath(); g.arc(w * 0.14 + 13, 26, 3 + k * 13, -1.4, 0.3); g.stroke(); }); g.globalAlpha = 1; blink(g, w - 18, h - 62, t, 3, GREEN); },
  },
  training: {
    wall: '#4d5058', floor: '#5a4a3a', light: '#ffeccc',
    back: (g, w) => { rr(g, w * 0.56, 22, w * 0.36, 34, 1, '#9fc0c9'); poly(g, [w * 0.6, 56, w * 0.74, 22, w * 0.8, 22, w * 0.66, 56], '#c2dbe1'); each(3, (i) => rect(g, 14, 26 + i * 9, 40, 2, '#a9764a')); },
    mid: (g, w, h, lv) => { line(g, [44, 12, 44, h - 62], '#1b1f24', 1.6); rr(g, 36, h - 64, 16, 40, 6, '#a3463a'); rect(g, 36, h - 48, 16, 3, '#7a3028'); box(g, 72, h, 44, 8, '#2d3640', 3); line(g, [110, h - 8, 118, h - 40, 104, h - 42], '#aab4ba', 3); rect(g, 132, h - 30, 3, 30, STEEL); rect(g, 164, h - 30, 3, 30, STEEL); line(g, [122, h - 30, 178, h - 30], '#c5cdd2', 2.4); [124, 129, 169, 174].forEach((x) => rr(g, x, h - 40, 4, 20, 1, '#1c2127')); if (lv >= 5) box(g, w - 18, h, 14, 46, '#4a7a86'); },
    live: (g, _w, _h, _l, t) => { void t; g.globalAlpha = 1; },
  },
  security: {
    wall: '#3d4650', floor: '#373e46', light: '#dfe8f0',
    back: (g, w, _h, lv) => { each(n(lv, 6, 10), (i) => screen(g, 14 + (i % 5) * ((w - 24) / 5), 17 + Math.floor(i / 5) * 21, (w - 24) / 5 - 7, 14, i % 3 ? '#8fb3bd' : TEAL, i % 4)); },
    mid: (g, w, h, lv) => { console_(g, 16, h, 60, '#56626e', TEAL, 0); chair(g, 80, h, '#2f3d4c'); each(n(lv, 3, 4), (i) => { const x = w - 82 + i * 18; box(g, x, h, 16, 60, lv >= 7 ? '#37566b' : '#58646c', 4); each(3, (j) => rect(g, x + 4, h - 54 + j * 3, 8, 1, '#2a3138')); disc(g, x + 13, h - 30, 1.2, '#c3a24c'); }); },
    live: (g, w, _h, _l, t) => blink(g, w - 9, 16, t, 2, RED, 2.2),
  },
  control: {
    wall: '#2a3f52', floor: '#2f3d49', light: '#bfe0f0',
    back: (g, w, _h, lv) => { rr(g, w * 0.08, 16, w * 0.84, 48, 2, '#0f1b26'); const y0 = 22; each(5, (i) => line(g, [w * 0.12, y0 + i * 8, w * 0.88, y0 + i * 8], '#2f5a70', 1)); each(n(lv, 9, 20), (i) => rect(g, w * 0.13 + ((i * 41) % (w * 0.7)), y0 - 2 + (i % 5) * 8, 9, 4, [TEAL, BLUE, AMBER][i % 3])); },
    mid: (g, w, h, lv) => { console_(g, 12, h, 54, '#4b6072', TEAL, 3); console_(g, w - 66, h, 54, '#4b6072', BLUE, 0); if (lv >= 4) console_(g, w / 2 - 25, h, 50, '#4b6072', AMBER, 1); else chair(g, w / 2 - 6, h, '#3d6b8a'); },
    live: (g, w, _h, _l, t) => { const x = w * 0.1 + ((t * 22) % (w * 0.8)); rect(g, x, 18, 1.2, 44, 'rgba(140,240,230,.5)'); },
  },
  bigPlant: {
    wall: '#3f4a50', floor: '#363c40', light: '#d8f3f0',
    back: (g, w, h) => { pipe(g, [0, 22, w * 0.36, 22, w * 0.36, h], '#a9b8c0', 10); pipe(g, [w, 22, w * 0.64, 22, w * 0.64, h], '#a9b8c0', 10); hazard(g, 0, h - 12, w, 6); each(5, (i) => screen(g, w * 0.7 + i * 22, 38, 17, 12, i % 2 ? TEAL : AMBER, i % 4)); },
    mid: (g, w, h, lv) => { turbine(g, 24, h, 92, lv >= 7 ? '#4a8f9c' : '#7f8f56'); const cx = w / 2; box(g, cx - 56, h, 112, 14, '#4d5a63', 6); tank(g, cx - 42, h - 14, 84, 80, '#8b9ca6'); rr(g, cx - 24, h - 78, 48, 50, 8, '#0c2a2e'); each(4, (i) => rect(g, cx - 42 + i * 27, h - 98, 3, 10, '#c39a2d')); turbine(g, w - 118, h, 92, lv >= 7 ? '#4a8f9c' : '#7f8f56'); },
    live: (g, w, h, lv, t, e) => { const cx = w / 2, p = 0.65 + 0.35 * Math.sin(t * 2.2); g.globalAlpha = Math.min(1, 0.3 + e * 0.5) * p; const gr = g.createRadialGradient(cx, h - 53, 2, cx, h - 53, 30); gr.addColorStop(0, '#e7fffb'); gr.addColorStop(0.4, '#53dccb'); gr.addColorStop(1, 'rgba(20,120,120,0)'); g.fillStyle = gr; g.fillRect(cx - 24, h - 78, 48, 50); g.globalAlpha = 1; each(3, (i) => rect(g, cx - 14 + i * 12, h - 76, 4, 28 + Math.sin(t * 0.6 + i) * 6, '#dbe5e8')); fan(g, 37, h - 33, 11, t * 8 * e, '#9aa8b2'); fan(g, w - 105, h - 33, 11, -t * 8 * e, '#9aa8b2'); void lv; },
  },
  medCenter: {
    wall: '#6b9096', floor: '#5f757a', light: '#f4ffff',
    back: (g, w) => { rect(g, 0, 60, w, 4, '#4bb0a8'); rr(g, w * 0.3, 18, w * 0.4, 38, 2, '#b9dbe0'); poly(g, [w * 0.36, 56, w * 0.46, 18, w * 0.52, 18, w * 0.42, 56], '#d3eaed'); each(2, (i) => screen(g, w * (0.08 + i * 0.7), 24, 44, 24, i ? GREEN : BLUE, 1)); },
    mid: (g, w, h, lv) => { bed(g, w / 2 - 34, h - 14, 68, '#7fc4c0'); rect(g, w / 2 - 6, h - 14, 12, 14, '#c9d4d6'); line(g, [w / 2 + 6, 8, w / 2 + 6, 28, w / 2 - 14, 38], '#dbe4e6', 3); g.fillStyle = '#eef6f6'; g.beginPath(); g.ellipse(w / 2 - 16, 40, 17, 5, 0, 0, 7); g.fill(); g.strokeStyle = '#e4ecee'; g.lineWidth = 9; g.beginPath(); g.arc(62, h - 32, 25, 0, 7); g.stroke(); g.strokeStyle = '#4bb0a8'; g.lineWidth = 1.5; g.beginPath(); g.arc(62, h - 32, 20, 0, 7); g.stroke(); bed(g, 48, h - 24, 56, '#e0e8e8'); each(n(lv, 2, 3), (i) => { const x = w - 136 + i * 44; bed(g, x, h - 11, 36, '#77b9c4'); rect(g, x + 3, h - 11, 2, 11, STEEL); rect(g, x + 31, h - 11, 2, 11, STEEL); screen(g, x + 8, h - 52, 20, 12, GREEN, 1); }); },
    live: (g, w, h, lv, t) => { g.globalAlpha = 0.14; poly(g, [w / 2 - 28, 42, w / 2 - 4, 42, w / 2 + 26, h - 22, w / 2 - 38, h - 22], '#ffffff'); g.globalAlpha = 1; each(n(lv, 2, 3), (i) => blink(g, w - 124 + i * 44, h - 34, t, i + 4, GREEN)); },
  },
  robots: {
    wall: '#46505e', floor: '#3b424c', light: '#dceaff',
    back: (g, w, h) => { rect(g, 0, 20, w, 5, '#2a313a'); hazard(g, 0, h - 9, w, 4); each(8, (i) => rect(g, 18 + i * 9, 40 + (i % 3) * 2, 3, 14, '#93a3ad')); },
    mid: (g, w, h, lv) => { each(n(lv, 2, 3), (i) => { const x = 12 + i * 34; box(g, x, h, 28, 6, '#c39a2d', 3); rr(g, x + 5, h - 34, 18, 17, 3, '#d5dcdf'); rr(g, x + 8, h - 45, 12, 10, 3, '#aebbc2'); rect(g, x + 10, h - 42, 8, 3, TEAL); line(g, [x + 9, h - 18, x + 8, h - 7], '#5d6b76', 4); line(g, [x + 19, h - 18, x + 20, h - 7], '#5d6b76', 4); }); box(g, w - 80, h, 66, 22, '#5f6d79'); if (lv >= 5) rack(g, w - 28, h - 22, 40, lv); },
    live: (g, w, h, _l, t, e) => { const a = Math.sin(t * 1.4) * 0.5 * (e > 0 ? 1 : 0), x = w - 58; line(g, [x, 24, x + Math.sin(a) * 26, 50], '#d08a3a', 6); const x2 = x + Math.sin(a) * 26; line(g, [x2, 50, x2 + 12, h - 32], '#e0a050', 4.5); disc(g, x2, 50, 4, '#39434d'); if (Math.sin(t * 5) > 0.3 && e > 0) each(4, (i) => line(g, [x2 + 12, h - 30, x2 + 12 + Math.cos(i * 1.7 + t * 9) * 9, h - 32 - Math.abs(Math.sin(i + t * 7)) * 8], '#ffe39a', 0.9)); },
  },
  greenhouse: {
    wall: '#4c6a55', floor: '#4a4636', light: '#fff3c4',
    back: (g, w, h) => { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#fbe9ae'); gr.addColorStop(0.5, '#9fc3a0'); gr.addColorStop(1, '#4c6a55'); g.fillStyle = gr; g.fillRect(0, 12, w, h); each(9, (i) => rect(g, (i * w) / 8 - 1.5, 12, 3, h, 'rgba(50,80,70,.55)')); rect(g, 0, 46, w, 2.5, 'rgba(50,80,70,.55)'); disc(g, w / 2, 22, 12, '#fffbe6'); },
    mid: (g, w, h, lv) => { rect(g, 6, h - 9, w - 12, 9, '#5b4631'); each(n(lv, 4, 7), (i) => { const x = 28 + (i * (w - 56)) / (n(lv, 4, 7) - 1), t = 44 + ((i * 13) % 18); line(g, [x, h - 8, x + 1, h - t], '#6a4d33', 4); [[0, 0, 15], [-11, 7, 11], [11, 6, 11], [0, -9, 10]].forEach(([a, b, r], j) => disc(g, x + a, h - t + b, r, shade(i % 2 ? '#4f8f4a' : '#6ba04a', j * 0.07 - 0.12))); each(5, (j) => disc(g, x - 10 + ((j * 11) % 23), h - t - 4 + ((j * 7) % 14), 2, i % 2 ? '#d9503f' : '#eaa23e')); }); each(Math.floor(w / 13), (i) => leaf(g, 12 + i * 13, h - 8, 10, i % 3 ? '#8fb84b' : '#5c9a4e', i)); },
    live: (g, w, h, _l, t) => { each(4, (i) => { const x = (w * (0.1 + i * 0.25) + Math.sin(t * 0.8 + i * 2) * 26) , y = h - 46 + Math.sin(t * 1.3 + i) * 14, f = Math.abs(Math.sin(t * 9 + i)) * 2.4; g.fillStyle = '#fff4d2'; g.beginPath(); g.ellipse(x - 1.5, y, f, 2, 0.5, 0, 7); g.ellipse(x + 1.5, y, f, 2, -0.5, 0, 7); g.fill(); }); },
  },
  nexus: {
    wall: '#1f3a4c', floor: '#29404e', light: '#c8f4ff',
    back: (g, w) => { rr(g, w * 0.14, 14, w * 0.72, 54, 3, '#0a1822'); each(4, (i) => screen(g, w * 0.17 + (i % 2) * w * 0.52, 20 + Math.floor(i / 2) * 23, w * 0.13, 17, [TEAL, BLUE, AMBER, BLUE][i], i)); each(6, (i) => line(g, [w * 0.34, 20 + i * 8, w * 0.66, 20 + i * 8], '#1e5064', 0.8)); },
    mid: (g, w, h, lv) => { each(2, (i) => { console_(g, 18 + i * 58, h, 50, '#46647a', i ? BLUE : TEAL, i); console_(g, w - 68 - i * 58, h, 50, '#46647a', i ? AMBER : TEAL, i + 2); }); poly(g, [w / 2 - 38, h, w / 2 + 38, h, w / 2 + 26, h - 14, w / 2 - 26, h - 14], '#5d7e92'); g.fillStyle = '#9fe6e0'; g.beginPath(); g.ellipse(w / 2, h - 14, 24, 4, 0, 0, 7); g.fill(); if (lv >= 5) each(2, (i) => rack(g, i ? w - 24 : 2, h, 80, lv)); },
    live: (g, w, h, _l, t) => { g.save(); g.translate(w / 2, h - 46); g.strokeStyle = 'rgba(110,235,220,.75)'; g.lineWidth = 1; g.beginPath(); g.arc(0, 0, 25, 0, 7); g.stroke(); each(4, (i) => { g.beginPath(); g.ellipse(0, 0, Math.abs(Math.cos(t * 0.6 + (i * Math.PI) / 4)) * 25, 25, 0, 0, 7); g.stroke(); }); [-12, 0, 12].forEach((y) => { g.beginPath(); g.ellipse(0, y, Math.sqrt(625 - y * y), 4, 0, 0, 7); g.stroke(); }); g.restore(); },
  },
};
export const artOf = (id: FacId) => ART[id];

/* ---------- 층(back/mid)별 스프라이트 캐시 ---------- */
const SCALE = 2.5;
const sprites = new Map<string, HTMLCanvasElement>();
function make(key: string, w: number, h: number, draw: (g: G) => void) {
  let c = sprites.get(key);
  if (!c) {
    c = document.createElement('canvas'); c.width = w * SCALE; c.height = h * SCALE;
    const g = c.getContext('2d')!; g.scale(SCALE, SCALE); draw(g);
    if (sprites.size > 160) sprites.delete(sprites.keys().next().value!);
    sprites.set(key, c);
  }
  return c;
}
function wallBase(g: G, w: number, h: number, c: string, tier: number, light: string) {
  const gr = g.createLinearGradient(0, 0, 0, h);
  gr.addColorStop(0, shade(c, 0.16)); gr.addColorStop(1, shade(c, -0.22)); g.fillStyle = gr; g.fillRect(0, 0, w, h);
  if (tier === 0) {
    each(26, (i) => rect(g, (i * 71) % w, (i * 43) % h, 3 + ((i * 7) % 16), 1, 'rgba(0,0,0,.1)'));
    each(3, (i) => { const x = (i * 83 + 30) % w; poly(g, [x, 0, x + 9, 0, x + 6, 44, x + 3, 38], 'rgba(0,0,0,.1)'); });
    for (let x = 66; x < w; x += 66) rect(g, x, 0, 1, h, 'rgba(0,0,0,.25)');
  } else {
    const s = tier === 1 ? 40 : 50;
    for (let x = 0; x < w; x += s) { rect(g, x, 0, 1, h, 'rgba(0,0,0,.3)'); rect(g, x + 1, 0, 1, h, 'rgba(255,255,255,.08)'); if (tier === 1) [6, h - 18].forEach((y) => { disc(g, x + 5, y, 1, 'rgba(0,0,0,.4)'); disc(g, x + s - 5, y, 1, 'rgba(0,0,0,.4)'); }); }
    if (tier >= 2) rect(g, 0, h * 0.62, w, 1.5, 'rgba(255,255,255,.14)');
  }
  // 천장등과 벽에 떨어지는 빛
  const k = w > RW ? 4 : 2;
  each(k, (i) => {
    const x = (w * (i + 0.5)) / k, rg = g.createRadialGradient(x, 4, 2, x, 4, 80);
    rg.addColorStop(0, light); rg.addColorStop(1, 'rgba(0,0,0,0)');
    g.globalAlpha = 0.36 + tier * 0.05; g.fillStyle = rg; g.fillRect(0, 0, w, h); g.globalAlpha = 1;
    rr(g, x - 20, 2, 40, 5, 1.5, '#1c232b'); rect(g, x - 18, 5, 36, 2.4, shade(light, 0.4));
  });
  if (tier === 3) { rect(g, 0, h - 16, w, 2, '#7fe7da'); g.globalAlpha = 0.16; rect(g, 0, h - 26, w, 22, '#7fe7da'); g.globalAlpha = 1; }
}
export function backSprite(id: FacId | 'empty', size: number, lv: number) {
  const w = roomW(size), tier = lookTier(lv);
  return make(`b|${id}|${size}|${lv}`, w, RH, (g) => {
    if (id === 'empty') { wallBase(g, w, RH, '#4a5058', 0, '#ffe6bd'); return; }
    const a = ART[id]; wallBase(g, w, RH, a.wall, tier, a.light); a.back?.(g, w, RH, lv);
  });
}
export const midSprite = (id: FacId, size: number, lv: number) => make(`m|${id}|${size}|${lv}`, roomW(size), RH, (g) => ART[id].mid(g, roomW(size), RH, lv));

/** 원근이 있는 방 하나를 그린다. (vx, vy)는 -1~1 범위의 시점 치우침이다. */
export function drawRoom(g: G, x: number, y: number, id: FacId | 'empty', size: number, lv: number, vx: number, vy: number, t: number, eff: number, dim: number, between?: (px: (u: number) => number, floorY: number) => void) {
  const w = roomW(size), a = id === 'empty' ? null : ART[id];
  const wall = a?.wall ?? '#4a5058', fl = a?.floor ?? '#43484e';
  const at = (k: number) => { const bw = w * (size === 2 ? 1 - (1 - k) / 2 : k), bh = RH * k; return [x + (w - bw) / 2 + vx * (1 - k) * 62, y + (RH - bh) / 2 + vy * (1 - k) * 34 - (1 - k) * 26, bw, bh] as const; };
  const [bx, by, bw, bh] = at(0.84);
  poly(g, [x, y, x + w, y, bx + bw, by, bx, by], shade(wall, -0.55));
  poly(g, [x, y, bx, by, bx, by + bh, x, y + RH], shade(wall, -0.36));
  poly(g, [x + w, y, bx + bw, by, bx + bw, by + bh, x + w, y + RH], shade(wall, -0.46));
  const fg = g.createLinearGradient(0, by + bh, 0, y + RH); fg.addColorStop(0, shade(fl, -0.15)); fg.addColorStop(1, shade(fl, 0.14));
  g.fillStyle = fg; g.beginPath(); g.moveTo(x, y + RH); g.lineTo(x + w, y + RH); g.lineTo(bx + bw, by + bh); g.lineTo(bx, by + bh); g.fill();
  const seams = size * 5;
  for (let i = 1; i < seams; i++) line(g, [x + (w * i) / seams, y + RH, bx + (bw * i) / seams, by + bh], 'rgba(0,0,0,.18)', 0.7);
  g.drawImage(backSprite(id, size, lv), bx, by, bw, bh);
  if (a && id !== 'empty') {
    const [mx, my, mw, mh] = at(0.93);
    g.drawImage(midSprite(id, size, lv), mx, my, mw, mh);
    if (a.live) { g.save(); g.translate(mx, my); g.scale(mw / w, mh / RH); a.live(g, w, RH, lv, t, eff); g.restore(); }
    between?.((u) => x + 14 + u * (w - 28), y + RH - 5);
  } else between?.((u) => x + 14 + u * (w - 28), y + RH - 5);
  if (dim > 0) { g.fillStyle = `rgba(5,10,18,${dim})`; g.fillRect(x, y, w, RH); }
}
