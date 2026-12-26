import { FACILITIES, MAX_FLOORS, SLOTS } from '../game/data/facilities';
import { JOBS } from '../game/data/staff';
import { digCost, floorReq } from '../game/engine/actions';
import { START_DATE } from '../game/engine/state';
import type { FacId, GameState, Room } from '../game/types';
import { store } from '../game/store';
import { disc, hazard, line, person, poly, rect, rr, shade, type G } from './prims';
import { GAP, RH, RW, drawRoom, roomW } from './rooms';

const SLAB = 24, SHAFT = 88, TOP = 74;
const HALF = 3 * RW + 2 * GAP;
export const WORLD_W = HALF * 2 + SHAFT + GAP * 2;
const PITCH = RH + SLAB;
const floorY = (n: number) => TOP + (n - 1) * PITCH;
const slotX = (s: number) => (s < 3 ? s * (RW + GAP) : HALF + GAP * 2 + SHAFT + (s - 3) * (RW + GAP));
const SHAFT_X = HALF + GAP;
const FONT = '"IBM Plex Sans KR", sans-serif', NUM = '"Barlow Semi Condensed", "IBM Plex Sans KR", sans-serif';
const COAT = ['#7b8f9e', '#8f6f5a', '#5f7f78', '#94634f', '#6b6f8f', '#8b875f', '#a08a76'];
const won = (v: number) => (v >= 1e8 ? `${(v / 1e8).toFixed(1)}억` : v >= 1e4 ? `${+(v / 1e4).toFixed(1)}만` : Math.round(v).toLocaleString());

export interface Insets { left: number; right: number; top: number; bottom: number }

export class Scene {
  cam = { x: WORLD_W / 2, y: 140, z: 1 };
  private want = { x: WORLD_W / 2, y: 140, z: 1 };
  hover: string | null = null;
  insets: Insets = { left: 0, right: 0, top: 0, bottom: 0 };
  private W = 0; private H = 0; private dpr = 1;
  private raf = 0;
  private g: G;
  private rock: CanvasPattern | null = null;
  private lift = { y: 0, to: 1, wait: 0, look: 3 };
  private t = 0; private last = 0;
  private ready = false;

  constructor(private canvas: HTMLCanvasElement) {
    this.g = canvas.getContext('2d')!;
    this.rock = this.makeRock();
    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - (this.last || now)) / 1000); this.last = now;
      this.frame(dt);
      this.raf = requestAnimationFrame(loop);
    };
    this.raf = requestAnimationFrame(loop);
  }
  destroy() { cancelAnimationFrame(this.raf); }

  resize(w: number, h: number, insets: Insets) {
    this.dpr = Math.min(2, window.devicePixelRatio || 1);
    this.W = w; this.H = h; this.insets = insets;
    this.canvas.width = w * this.dpr; this.canvas.height = h * this.dpr;
    if (!this.ready && w > 0) { this.ready = true; this.fit(true); }
  }
  private get view() { const i = this.insets; return { cx: i.left + (this.W - i.left - i.right) / 2, cy: i.top + (this.H - i.top - i.bottom) / 2, w: this.W - i.left - i.right, h: this.H - i.top - i.bottom }; }
  private minZ() { return Math.min(0.6, (this.view.w / (WORLD_W + 60)) * 0.9); }
  fit(now = false) {
    const v = this.view, z = Math.max(this.view.w < 700 ? 0.82 : 0.5, Math.min(1.35, v.w / (WORLD_W + 210)));
    this.want = { x: v.w < 700 ? slotX(0) + RW : WORLD_W / 2, y: Math.max(TOP + RH, v.h / z / 2 - 150), z };
    if (now) this.cam = { ...this.want };
  }
  goFloor(n: number) { this.want.y = floorY(n) + RH / 2; this.clampWant(); }
  /** 선택한 방이 옆 패널이나 하단 시트에 가리지 않게 옮긴다. */
  reveal(id: string) {
    const [f, s] = id.split('-').map(Number), x = slotX(s) + RW / 2, y = floorY(f) + RH / 2, v = this.view;
    const hw = v.w / 2 / this.want.z - RW * 0.7, hh = v.h / 2 / this.want.z - RH * 0.7;
    if (Math.abs(x - this.want.x) > hw) this.want.x = hw > 0 ? x - Math.sign(x - this.want.x) * hw : x;
    if (Math.abs(y - this.want.y) > hh) this.want.y = hh > 0 ? y - Math.sign(y - this.want.y) * hh : y;
  }
  pan(dx: number, dy: number) { this.want.x -= dx / this.cam.z; this.want.y -= dy / this.cam.z; this.clampWant(); this.cam.x = this.want.x; this.cam.y = this.want.y; }
  zoomAt(k: number, sx: number, sy: number) {
    const v = this.view, z0 = this.want.z, z1 = Math.max(this.minZ(), Math.min(2.4, z0 * k));
    this.want.x += (sx - v.cx) * (1 / z0 - 1 / z1); this.want.y += (sy - v.cy) * (1 / z0 - 1 / z1); this.want.z = z1; this.clampWant();
  }
  private clampWant() {
    const n = store.state?.floors.length ?? 1;
    this.want.x = Math.max(0, Math.min(WORLD_W, this.want.x));
    this.want.y = Math.max(-120, Math.min(floorY(n + 1) + RH, this.want.y));
  }
  private toWorld(sx: number, sy: number) { const v = this.view; return { x: (sx - v.cx) / this.cam.z + this.cam.x, y: (sy - v.cy) / this.cam.z + this.cam.y }; }
  /** 화면 좌표에 있는 방 id. 다음 층 자리는 'next'를 돌려준다. */
  pick(sx: number, sy: number): string | null {
    const s = store.state; if (!s) return null;
    const p = this.toWorld(sx, sy), n = Math.floor((p.y - TOP) / PITCH) + 1;
    if (p.x < 0 || p.x > WORLD_W || n < 1) return null;
    if (n === s.floors.length + 1 && n <= MAX_FLOORS) return 'next';
    if (n > s.floors.length || p.y - floorY(n) > RH + SLAB) return null;
    for (let i = 0; i < SLOTS; i++) if (p.x >= slotX(i) && p.x <= slotX(i) + RW) return `${n}-${s.floors[n - 1].rooms[i].state === 'linked' ? i - 1 : i}`;
    return null;
  }

  private makeRock() {
    const c = document.createElement('canvas'); c.width = 512; c.height = 512;
    const g = c.getContext('2d')!; g.clearRect(0, 0, 512, 512);
    let seed = 7; const r = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    // 가로로 누운 얇은 지층 결과 드문드문 박힌 돌
    for (let i = 0; i < 46; i++) { const y = r() * 512, x = r() * 512, w = 60 + r() * 190; line(g, [x, y, x + w * 0.4, y + r() * 5 - 2, x + w, y + r() * 7 - 3], r() > 0.5 ? 'rgba(0,0,0,.13)' : 'rgba(190,210,222,.05)', 1 + r() * 2.2); }
    for (let i = 0; i < 26; i++) {
      const x = r() * 460, y = r() * 490, w = 9 + r() * 24, h = w * (0.45 + r() * 0.25);
      poly(g, [x, y + h * 0.5, x + w * 0.3, y, x + w * 0.8, y + h * 0.12, x + w, y + h * 0.6, x + w * 0.65, y + h, x + w * 0.15, y + h * 0.85], 'rgba(0,0,0,.16)');
      poly(g, [x, y + h * 0.5, x + w * 0.3, y, x + w * 0.8, y + h * 0.12, x + w * 0.55, y + h * 0.45], 'rgba(190,210,222,.08)');
    }
    for (let i = 0; i < 260; i++) rect(g, r() * 512, r() * 512, 1 + r() * 3, 1 + r() * 2, r() > 0.5 ? 'rgba(210,220,225,.12)' : 'rgba(0,0,0,.25)');
    return this.g.createPattern(c, 'repeat');
  }

  private frame(dt: number) {
    const s = store.state; if (!s || !this.W) return;
    const calm = s.settings.reduceMotion || matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.t += dt * (s.speed === 0 ? 0 : 1) * (calm ? 0 : 1);
    if (store.focusFloor !== null) { if (store.focusFloor) this.goFloor(store.focusFloor); else this.fit(true); store.focusFloor = null; }
    const k = 1 - Math.exp(-dt * 11);
    for (const a of ['x', 'y', 'z'] as const) this.cam[a] += (this.want[a] - this.cam[a]) * k;
    const g = this.g, { x, y, z } = this.cam, v = this.view;
    g.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    g.save(); g.translate(v.cx, v.cy); g.scale(z, z); g.translate(-x, -y);
    const L = x - v.cx / z, T = y - v.cy / z, R = L + this.W / z, B = T + this.H / z;
    this.sky(s, L, T, R);
    this.ground(L, T, R, B, s);
    const first = Math.max(1, Math.floor((T - TOP) / PITCH) + 1), lastF = Math.min(s.floors.length, Math.floor((B - TOP) / PITCH) + 1);
    for (let n = first; n <= lastF; n++) this.floor(s, n, v);
    this.shaft(s, dt, T, B);
    this.next(s);
    this.surface(s);
    g.restore();
  }

  private sky(s: GameState, L: number, T: number, R: number) {
    if (T > 0) return;
    const g = this.g, hr = (new Date(START_DATE + s.time * 60000).getUTCHours() + new Date(START_DATE + s.time * 60000).getUTCMinutes() / 60);
    const day = Math.max(0, Math.sin(((hr - 5.5) / 13.5) * Math.PI)) * (hr > 5.5 && hr < 19 ? 1 : 0), dusk = Math.max(0, 1 - Math.abs(hr - 18.6) / 1.8) + Math.max(0, 1 - Math.abs(hr - 6.2) / 1.6);
    const mix = (a: number[], b: number[], k: number) => a.map((v, i) => v + (b[i] - v) * k);
    const rgb = (c: number[]) => `rgb(${c.map(Math.round).join(',')})`;
    const top = mix([8, 14, 28], [70, 100, 122], day), low = mix(mix([22, 38, 56], [158, 170, 168], day), [190, 112, 74], Math.min(1, dusk) * 0.75);
    const gr = g.createLinearGradient(0, -420, 0, 0); gr.addColorStop(0, rgb(top)); gr.addColorStop(1, rgb(low));
    g.fillStyle = gr; g.fillRect(L, T, R - L, -T + 2);
    if (day < 0.3) for (let i = 0; i < 70; i++) { g.globalAlpha = (0.3 - day) * 2; rect(g, L + ((i * 197.3) % (R - L)), -120 - ((i * 83.7) % 500), 1.4, 1.4, '#dfe9ee'); } g.globalAlpha = 1;
    const a = ((hr - 6) / 12.5) * Math.PI, ox = WORLD_W / 2;
    if (hr > 5.6 && hr < 19) disc(g, ox - Math.cos(a) * 620, -40 - Math.sin(a) * 250, 21, rgb(mix([240, 170, 110], [250, 240, 212], day)));
    else { const m = (((hr + 6) % 24) / 11) * Math.PI; disc(g, ox - Math.cos(m) * 560, -60 - Math.sin(m) * 220, 15, '#d5dde0'); disc(g, ox - Math.cos(m) * 560 + 6, -64 - Math.sin(m) * 220, 13, rgb(top)); }
    // 폐허가 된 도시. 먼 겹일수록 하늘색에 가깝다.
    for (const [layer, par, hgt] of [[0.62, 0.35, 118], [0.34, 0.16, 78]] as const) {
      const c = rgb(mix([15, 23, 33], low, layer)), off = (this.cam.x - WORLD_W / 2) * par;
      for (let i = -16; i < 44; i++) {
        const w = 26 + ((i * i * 13 + 90) % 30), h = hgt * (0.35 + (((i * 7919) % 97 + 97) % 97) / 130), bx = i * 46 + off - 60;
        if (bx > R || bx + w < L) continue;
        const cut = ((i * 31) % 17 + 17) % 17;
        poly(g, [bx, 2, bx, -h, bx + w * 0.3, -h + (cut % 5) * 3, bx + w * 0.55, -h - (cut % 3) * 5, bx + w, -h + cut, bx + w, 2], c);
      }
    }
  }
  private ground(L: number, T: number, R: number, B: number, s: GameState) {
    const g = this.g, y0 = Math.max(0, T); if (B < 0) return;
    const bands = [[0, '#41403c'], [TOP - 14, '#33404a'], [floorY(4), '#2a3946'], [floorY(9), '#22313f'], [floorY(15), '#1c2937'], [floorY(22), '#18222f'], [floorY(28), '#141b27']] as const;
    bands.forEach(([y, c], i) => { const e = bands[i + 1]?.[0] ?? 1e6; if (e > T && y < B) rect(g, L, Math.max(y, y0), R - L, Math.min(e, B) - Math.max(y, y0) + 1, c); });
    if (this.rock) { g.fillStyle = this.rock; g.fillRect(L, y0, R - L, B - y0); }
    bands.slice(1).forEach(([y, c]) => { if (y > T - 30 && y < B + 30) { g.fillStyle = shade(c, 0.05); g.beginPath(); g.moveTo(L, y + 14); for (let x = Math.floor(L / 40) * 40; x <= R + 40; x += 40) g.lineTo(x, y + Math.sin(x * 0.013) * 7 + Math.sin(x * 0.05) * 3); g.lineTo(R, y + 14); g.fill(); } });
    // 층 번호: 암반에 칠한 표식
    g.textBaseline = 'middle';
    for (let n = 1; n <= s.floors.length; n++) {
      const y = floorY(n) + RH / 2; if (y < T - 80 || y > B + 80) continue;
      g.font = `600 56px ${NUM}`; g.textAlign = 'right'; g.fillStyle = 'rgba(206,222,230,.3)'; g.fillText(`B${n}`, -24, y);
    }
    g.textAlign = 'left';
  }

  private floor(s: GameState, n: number, v: { cx: number; cy: number; w: number; h: number }) {
    const g = this.g, y = floorY(n), f = s.floors[n - 1];
    for (const [x0, a, b] of [[-GAP, 0, 3], [SHAFT_X + SHAFT, 3, 6]] as const) {
      const w = HALF + GAP * 2; let any = false;
      for (let i = a; i < b; i++) any ||= f.rooms[i].state !== 'rock';
      if (any) { rect(g, x0, y - 5, w, RH + SLAB + 4, '#1a222c'); }
      rect(g, x0, y + RH, w, SLAB, '#525c66'); rect(g, x0, y + RH, w, 2, '#8793a0'); rect(g, x0, y + RH + SLAB - 4, w, 4, '#39424b');
      rect(g, x0, y - 5, w, 5, '#66717c');
    }
    for (const r of f.rooms) {
      if (r.state === 'linked') continue;
      const x = slotX(r.slot), w = roomW(r.size);
      const px = Math.max(-1, Math.min(1, ((this.cam.x - (x + w / 2)) * this.cam.z) / (v.w / 2))), py = Math.max(-1, Math.min(1, ((this.cam.y - (y + RH / 2)) * this.cam.z) / (v.h / 2)));
      this.room(s, r, x, y, px, py);
    }
  }

  private room(s: GameState, r: Room, x: number, y: number, vx: number, vy: number) {
    const g = this.g, w = roomW(r.size), info = store.d.rooms[r.id], t = this.t, z = this.cam.z;
    const sel = store.selected === r.id, hov = this.hover === r.id;
    g.save(); g.beginPath(); g.rect(x, y, w, RH); g.clip();
    if (r.state === 'rock') {
      rect(g, x, y, w, RH, '#27333e'); if (this.rock) { g.fillStyle = this.rock; g.globalAlpha = 1; g.fillRect(x, y, w, RH); }
      poly(g, [x, y, x + w, y, x + w - 9, y + 8, x + 12, y + 6], 'rgba(0,0,0,.4)');
      if (hov || sel) this.centerText(x + w / 2, y + RH / 2, '굴착', `${won(digCost(r.floor))}원`);
    } else if (r.state === 'digging') {
      const p = 1 - r.hoursLeft / r.hoursTotal;
      rect(g, x, y, w, RH, '#27333e'); if (this.rock) { g.fillStyle = this.rock; g.fillRect(x, y, w, RH); }
      const e = 20 + (w - 30) * p; poly(g, [x, y + 6, x + e - 8, y + 4, x + e, y + 40, x + e - 12, y + 78, x + e + 3, y + RH, x, y + RH], '#141b23');
      for (let i = 0; i < 2; i++) person(g, x + e - 24 - i * 26, y + RH - 5, '#c9822e', i * 5, t * 9 + i, 1, 1.05);
      line(g, [x + e - 18, y + RH - 24, x + e - 3 + Math.sin(t * 40), y + RH - 34], '#9aa6af', 3.5);
      for (let i = 0; i < 7; i++) { const k = (t * 2 + i * 0.14) % 1; disc(g, x + e - 4 - k * 22, y + RH - 34 + k * k * 30 - Math.sin(i * 5) * 8, 1.6 - k, '#a9a294'); }
    } else {
      const id: FacId | 'empty' = r.state === 'empty' || r.state === 'building' ? 'empty' : r.fac!;
      const powered = s.supply.power, flick = powered < 0.9 ? (Math.sin(t * 13 + r.slot * 3) + Math.sin(t * 7.3)) * 0.06 : 0;
      const dim = id === 'empty' ? 0.28 : !r.enabled ? 0.66 : Math.max(0, Math.min(0.62, (1 - powered) * 0.6 + flick + (info?.faulted ? 0.3 : 0)));
      drawRoom(g, x, y, id, r.size, r.level, vx, vy, t + r.slot * 7 + r.floor * 3, r.enabled ? info?.eff ?? 0 : 0, dim, (px, fy) => this.crowd(s, r, px, fy));
      if (r.condition < 45 && r.fac) for (let i = 0; i < 4; i++) line(g, [x + 24 + i * 47, y + 8, x + 30 + i * 47, y + 26 + (i % 2) * 9, x + 25 + i * 47, y + 42], 'rgba(0,0,0,.45)', 1.2);
      if (r.state === 'building' || r.state === 'upgrading') this.works(r, x, y, w);
      if (r.state === 'empty') {
        line(g, [x + w / 2, y + 4, x + w / 2, y + 22], '#14181d', 1.2); disc(g, x + w / 2, y + 25, 3.4, '#ffe4ab');
        const free = store.placing && this.fits(s, r);
        if (hov || sel || free) this.centerText(x + w / 2, y + RH / 2 + 8, free ? '여기에 건설' : '빈 방', free ? '' : '눌러서 시설 선택');
      }
      this.trouble(s, r, x, y, w);
    }
    g.restore();
    const free = !!store.placing && this.fits(s, r);
    if (sel || hov || free) {
      g.strokeStyle = sel ? '#6fe0d2' : free ? '#6fb2f2' : 'rgba(220,235,240,.55)'; g.lineWidth = (sel || free ? 2.5 : 1.5) / z;
      if (free && !hov) g.setLineDash([9 / z, 6 / z]);
      g.strokeRect(x + 1 / z, y + 1 / z, w - 2 / z, RH - 2 / z); g.setLineDash([]);
    }
    if (r.fac) this.plate(r, x, y, w, sel);
  }
  fits(s: GameState, r: Room) {
    const id = store.placing as FacId | null; if (!id || r.state !== 'empty') return false;
    return FACILITIES[id].size === 1 || (r.slot % 3 !== 2 && s.floors[r.floor - 1].rooms[r.slot + 1].state === 'empty');
  }
  private centerText(x: number, y: number, a: string, b: string) {
    const g = this.g, k = Math.max(1, 0.8 / this.cam.z);
    g.save(); g.translate(x, y); g.scale(k, k); g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = `600 14px ${FONT}`; const w = Math.max(g.measureText(a).width, b.length * 11) + 26;
    rr(g, -w / 2, -15, w, b ? 38 : 26, 2, 'rgba(10,18,28,.86)'); g.fillStyle = '#e9f1f3'; g.fillText(a, 0, -1);
    if (b) { g.font = `400 12px ${FONT}`; g.fillStyle = '#a5b8c4'; g.fillText(b, 0, 14); }
    g.restore();
  }
  /** 슬래브에 붙은 시설 명판과 레벨 눈금 */
  private plate(r: Room, x: number, y: number, w: number, sel: boolean) {
    const g = this.g, z = this.cam.z, k = Math.min(1.5, Math.max(1, 0.86 / z)), py = y + RH + SLAB / 2 + 0.5;
    if (z < 0.36) return;
    g.save(); g.translate(x + 8, py); g.scale(k, k); g.textAlign = 'left'; g.textBaseline = 'middle';
    g.font = `600 12px ${FONT}`; const name = FACILITIES[r.fac!].name; g.fillStyle = sel ? '#8ff0e3' : '#f0f4f5'; g.fillText(name, 0, 0.5); g.restore();
    const pw = 5 * k, gap = 2 * k, total = 10 * (pw + gap);
    for (let i = 0; i < 10; i++) rect(g, x + w - 8 - total + i * (pw + gap), py - 4 * k, pw, 8 * k, i < r.level ? '#5cc9bc' : '#3a434d');
  }
  private works(r: Room, x: number, y: number, w: number) {
    const g = this.g, p = 1 - r.hoursLeft / r.hoursTotal;
    for (let i = 0; i <= w; i += 44) rect(g, x + i, y, 2.4, RH, '#b98a3a');
    for (const k of [0.3, 0.64]) rect(g, x, y + RH * k, w, 3.4, '#8f6a2e');
    for (let i = 0; i < w; i += 88) line(g, [x + i, y + RH * 0.64, x + i + 44, y + RH * 0.3], '#7a5c2c', 1.6);
    person(g, x + w * 0.3, y + RH * 0.64, '#c9822e', 2, 0, 1, 0.95); person(g, x + w * 0.62 + Math.sin(this.t) * 20, y + RH - 5, '#c9822e', 9, this.t * 8, Math.cos(this.t) > 0 ? 1 : -1);
    if (Math.sin(this.t * 6) > 0) for (let i = 0; i < 5; i++) line(g, [x + w * 0.35, y + RH * 0.5, x + w * 0.35 + Math.cos(i * 2 + this.t * 20) * 11, y + RH * 0.5 + Math.sin(i * 3 + this.t * 15) * 11], '#fff0b8', 1);
    hazard(g, x, y + RH - 11, w, 11); rect(g, x, y + RH - 11, w * p, 11, '#46b5a8');
  }
  private crowd(s: GameState, r: Room, px: (u: number) => number, fy: number) {
    const g = this.g; if (!r.fac || !r.enabled || r.state !== 'active' && r.state !== 'upgrading') return;
    const crew = store.d.rooms[r.id]?.crew ?? [];
    const walk = (seed: number) => {
      const c = (this.t * 0.055 + seed * 0.37) % 1, leg = c < 0.36 ? c / 0.36 : c < 0.5 ? 1 : c < 0.86 ? 1 - (c - 0.5) / 0.36 : 0;
      const moving = c < 0.36 || (c >= 0.5 && c < 0.86), a = 0.08 + ((seed * 0.29) % 0.5), b = Math.min(0.95, a + 0.25 + ((seed * 0.13) % 0.3));
      return { u: a + (b - a) * leg, w: moving ? this.t * 9 + seed : 0, dir: c < 0.43 ? 1 : -1 };
    };
    const spot: Partial<Record<FacId, number>> = { dorm: 3, canteen: 3, toilet: 1, medbay: 1, training: 2, greenhouse: 2, medCenter: 2 };
    const houses = s.floors.reduce((a, f) => a + f.rooms.filter((o) => o.fac && spot[o.fac]).length, 0) || 1;
    const guests = Math.min((spot[r.fac] ?? 0) + Math.floor(r.level / 4), Math.ceil(s.residents / houses));
    if (spot[r.fac]) for (let i = 0; i < guests; i++) { const seed = r.floor * 7 + r.slot * 13 + i * 5.3, m = walk(seed); person(g, px(m.u), fy - (i % 2) * 5, COAT[Math.floor(seed * 3) % COAT.length], Math.floor(seed * 11), m.w, m.dir, 1.08); }
    crew.forEach((p, i) => { if (p.status !== 'work') return; const m = walk(p.look % 97); person(g, px(m.u), fy + 1 - (i % 2) * 4, JOBS[p.job].color, p.look, m.w, m.dir, 1.12); });
  }
  private trouble(s: GameState, r: Room, x: number, y: number, w: number) {
    const g = this.g, t = performance.now() / 1000;
    for (const e of s.events) {
      if (e.roomId !== r.id) continue;
      if (e.type === 'fire') {
        const gl = g.createRadialGradient(x + w / 2, y + RH, 8, x + w / 2, y + RH, w * 0.6); gl.addColorStop(0, 'rgba(255,130,40,.55)'); gl.addColorStop(1, 'rgba(255,90,20,0)'); g.fillStyle = gl; g.fillRect(x, y, w, RH);
        for (let i = 0; i < 13 * r.size; i++) { const fx = x + 8 + i * 15, h = 26 + Math.sin(t * 7 + i * 2.4) * 11 + ((i * 7) % 4) * 6; for (const [k, c] of [[1, '#c8401f'], [0.68, '#ef8a2c'], [0.36, '#ffdf82']] as const) { g.fillStyle = c; g.beginPath(); g.moveTo(fx - 9 * k, y + RH); g.quadraticCurveTo(fx - 9 * k, y + RH - h * k * 0.6, fx + Math.sin(t * 5 + i) * 4, y + RH - h * k); g.quadraticCurveTo(fx + 9 * k, y + RH - h * k * 0.5, fx + 9 * k, y + RH); g.fill(); } }
        g.globalAlpha = 0.4; for (let i = 0; i < 7; i++) { const k = (t * 0.3 + i * 0.143) % 1; disc(g, x + ((i * 53) % w), y + RH - 40 - k * 80, 12 + k * 16, '#14161a'); } g.globalAlpha = 1;
      } else if (e.type === 'pipe') {
        for (let i = 0; i < 16; i++) { const k = (t * 1.7 + i * 0.0625) % 1; line(g, [x + w * 0.4 + k * 34 * Math.sin(i), y + 26 + k * k * 86, x + w * 0.4 + k * 36 * Math.sin(i), y + 32 + k * k * 86], 'rgba(150,215,240,.8)', 1.4); }
        g.fillStyle = 'rgba(80,165,205,.5)'; g.fillRect(x, y + RH - 13 + Math.sin(t * 2), w, 14);
      } else if (e.type === 'collapse') { line(g, [x + w * 0.3, y, x + w * 0.42, y + 28, x + w * 0.36, y + 52, x + w * 0.5, y + 84], '#0a0d11', 3.5); for (let i = 0; i < 7; i++) { const k = (t * 0.8 + i * 0.14) % 1; rect(g, x + w * 0.35 + ((i * 17) % 40), y + k * k * RH, 3, 3, '#8d969c'); } }
      const p = 0.5 + 0.5 * Math.sin(t * 5); g.fillStyle = `rgba(225,60,45,${0.09 + p * 0.13})`; g.fillRect(x, y, w, RH); disc(g, x + w - 13, y + 12, 5, p > 0.5 ? '#ff6a55' : '#7c2a22');
    }
  }

  private shaft(s: GameState, dt: number, T: number, B: number) {
    const g = this.g, n = s.floors.length, x = SHAFT_X, end = floorY(n) + RH;
    rect(g, x, 0, SHAFT, end + SLAB, '#121920'); rect(g, x, 0, 6, end + SLAB, '#4c5661'); rect(g, x + SHAFT - 6, 0, 6, end + SLAB, '#3c454f');
    for (let y = Math.max(8, Math.floor(T / 30) * 30); y < Math.min(end, B); y += 30) { rect(g, x + 6, y, SHAFT - 12, 2, '#222b34'); }
    for (const k of [18, SHAFT - 20]) rect(g, x + k, 0, 2, end, '#3d4954');
    for (let i = 1; i <= n; i++) { const y = floorY(i); if (y > B || y + RH < T) continue; rect(g, x, y + RH, SHAFT, 5, '#5a6570'); rr(g, x + SHAFT / 2 - 13, y + 9, 26, 15, 1, '#c39a2d'); g.font = `700 12px ${NUM}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#15191d'; g.fillText(`B${i}`, x + SHAFT / 2, y + 17); }
    const l = this.lift, run = s.speed > 0 && !s.settings.reduceMotion && s.supply.power > 0.3, goal = l.to === 0 ? 0 : floorY(l.to) + RH;
    if (run) { if (Math.abs(goal - l.y) < 1.5) { l.wait -= dt; if (l.wait < 0) { l.wait = 1.6; l.to = Math.floor(Math.random() * (n + 1)); l.look = Math.floor(Math.random() * 999); } } else l.y += Math.sign(goal - l.y) * Math.min(Math.abs(goal - l.y), dt * 95); }
    l.y = Math.min(l.y, end);
    const cy = l.y; line(g, [x + SHAFT / 2, 0, x + SHAFT / 2, cy - 62], '#7d8a95', 1.4);
    rect(g, x + 11, cy - 62, SHAFT - 22, 62, '#6d7b87'); rect(g, x + 15, cy - 56, SHAFT - 30, 51, '#d8c79c'); rect(g, x + 15, cy - 56, SHAFT - 30, 10, '#f3e6c0');
    person(g, x + SHAFT / 2 - 9, cy - 5, COAT[l.look % 7], l.look, 0, 1, 1.1); if (l.look % 2) person(g, x + SHAFT / 2 + 11, cy - 5, COAT[(l.look >> 3) % 7], l.look >> 2, 0, -1, 1.1);
    rect(g, x + 11, cy - 5, SHAFT - 22, 5, '#46525d'); rect(g, x + SHAFT / 2 - 1, cy - 56, 1.6, 51, 'rgba(60,60,50,.4)');
  }
  private next(s: GameState) {
    const n = s.floors.length + 1; if (n > MAX_FLOORS) return;
    const g = this.g, y = floorY(n) + 4, w = WORLD_W, z = this.cam.z, q = floorReq(n), dig = s.floorDig, hov = this.hover === 'next';
    if (dig) { const p = 1 - dig.hoursLeft / dig.hoursTotal; rect(g, 0, y, w * p, RH - 8, '#111820'); hazard(g, 0, y + RH - 20, w * p, 12); for (let i = 0; i < 4; i++) if (w * p > 60 + i * 40) person(g, w * p - 26 - i * 34, y + RH - 20, '#c9822e', i * 7, this.t * 8 + i, 1, 1.1); }
    g.setLineDash([14, 10]); g.strokeStyle = hov ? 'rgba(150,225,220,.8)' : 'rgba(190,210,220,.28)'; g.lineWidth = 1.6; g.strokeRect(0, y, w, RH - 8); g.setLineDash([]);
    const k = Math.max(1, 0.85 / z); g.save(); g.translate(Math.max(150 * k, Math.min(w - 150 * k, this.cam.x)), y + RH / 2 - 4); g.scale(k, k); g.textAlign = 'center'; g.textBaseline = 'middle';
    rr(g, -136, -25, 272, 50, 2, 'rgba(10,18,28,.8)'); g.fillStyle = '#e9f1f3'; g.font = `600 15px ${FONT}`; g.fillText(dig ? `지하 ${n}층 굴착 중` : `지하 ${n}층 열기`, 0, -8);
    g.fillStyle = '#a5b8c4'; g.font = `400 12.5px ${FONT}`; g.fillText(dig ? `남은 시간 ${Math.ceil(dig.hoursLeft)}시간` : `${won(q.money)}원, 인원 ${q.heads}명 이상`, 0, 12); g.restore();
  }
  private surface(s: GameState) {
    const g = this.g, cx = SHAFT_X + SHAFT / 2; if (this.cam.y - this.view.cy / this.cam.z > 30) return;
    for (let i = 0; i < 150; i++) { const x = -900 + i * 21 + ((i * 37) % 13); if (Math.abs(x - cx) > 170) line(g, [x, 1, x - 2 + (i % 5), -4 - (i % 4) * 2.4], i % 3 ? '#57583f' : '#6d6a48', 1.3); }
    // 출입동
    rect(g, cx - 150, -6, 300, 10, '#77828b'); rect(g, cx - 150, -6, 300, 2, '#a3adb4');
    rect(g, cx - 118, -62, 236, 56, '#59656f'); poly(g, [cx - 118, -62, cx + 118, -62, cx + 106, -74, cx - 106, -74], '#7f8b94'); rect(g, cx + 58, -62, 60, 56, 'rgba(0,0,0,.18)');
    hazard(g, cx - 46, -52, 92, 5); rect(g, cx - 42, -47, 84, 41, '#1b232b'); for (let i = 0; i < 6; i++) rect(g, cx - 42, -47 + i * 7, 84, 1.2, '#36424d');
    for (const k of [-96, -74, 62, 84]) rect(g, cx + k, -46, 14, 11, '#ffd992');
    g.font = `600 11px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#e8edef'; g.fillText(s.name, cx, -57, 200);
    // 권양탑
    line(g, [cx - 34, -74, cx - 9, -168], '#8794a0', 4); line(g, [cx + 34, -74, cx + 9, -168], '#6d7a86', 4);
    for (let i = 0; i < 4; i++) { const a = -74 - i * 23.5, b = a - 23.5, w0 = 34 - i * 6.2, w1 = w0 - 6.2; line(g, [cx - w0, a, cx + w1, b], '#73808b', 1.8); line(g, [cx + w0, a, cx - w1, b], '#73808b', 1.8); }
    g.strokeStyle = '#a7b3bc'; g.lineWidth = 3; g.beginPath(); g.arc(cx, -172, 13, 0, 7); g.stroke();
    for (let i = 0; i < 3; i++) { const a = this.lift.y * 0.05 + (i * Math.PI) / 3; line(g, [cx - Math.cos(a) * 13, -172 - Math.sin(a) * 13, cx + Math.cos(a) * 13, -172 + Math.sin(a) * 13], '#a7b3bc', 1.6); }
    // 통신탑과 경고등
    line(g, [cx + 206, 0, cx + 214, -150], '#6b7883', 2.4); line(g, [cx + 222, 0, cx + 214, -150], '#6b7883', 2.4); for (let i = 1; i < 7; i++) line(g, [cx + 206 + i * 1.1, -i * 21, cx + 222 - i * 1.1, -i * 21 - 9], '#6b7883', 1.3);
    disc(g, cx + 214, -153, 3.2, Math.sin(performance.now() / 420) > 0 ? '#ff5b48' : '#5c231d');
    // 트럭
    const tx = cx - 262; rect(g, tx, -30, 58, 22, '#5e6b4c'); rect(g, tx, -30, 58, 3, '#7d8b67'); rr(g, tx + 60, -25, 21, 17, 3, '#6c7a57'); rect(g, tx + 69, -22, 9, 7, '#a9c4cc'); for (const k of [11, 40, 70]) { disc(g, tx + k, -6, 6.4, '#16191c'); disc(g, tx + k, -6, 2.6, '#7c868d'); }
  }
}
