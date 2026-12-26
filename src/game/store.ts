import { useSyncExternalStore } from 'react';
import { save, saveOnExit } from '../save/saves';
import type { CloudStatus } from '../save/cloud';
import { derive, type Derived } from './engine/derive';
import { resolveEvent } from './engine/events';
import type { Result } from './engine/actions';
import { newGame } from './engine/state';
import { advance } from './engine/tick';
import { play } from './sound';
import type { GameState, ResId } from './types';

/** 1배속에서 현실 1초 = 게임 12분. 하루가 2분이다. */
const MIN_PER_SEC = 12;
export type MenuId = 'bunker' | 'build' | 'staff' | 'research' | 'resources' | 'security' | 'events' | 'stats' | 'settings';
export interface Toast { id: number; text: string; tone: 'bad' | 'good' }

class GameStore {
  state: GameState | null = null;
  d!: Derived;
  menu: MenuId | null = null;
  selected: string | null = null;
  /** 시설 목록에서 고른 뒤 지을 방을 찍는 상태 */
  placing: string | null = null;
  resource: ResId = 'water';
  eventOpen: string | null = null;
  outcome: { title: string; text: string; good: boolean } | null = null;
  toasts: Toast[] = [];
  /** 시점을 옮길 층. 0이면 벙커 전체가 보이는 처음 시점으로 돌아간다. */
  focusFloor: number | null = null;
  cloud: CloudStatus = 'unknown';
  saving = false;

  private version = 0;
  private listeners = new Set<() => void>();
  private last = 0;
  private uiAt = 0;
  private saveAt = 0;
  private resume = 1;
  private toastId = 0;

  constructor() {
    setInterval(() => this.frame(), 100);
    window.addEventListener('pagehide', () => this.exitSave());
    document.addEventListener('visibilitychange', () => { if (document.hidden) this.exitSave(); });
  }
  subscribe = (f: () => void) => { this.listeners.add(f); return () => this.listeners.delete(f); };
  snapshot = () => this.version;
  bump() { this.version++; this.uiAt = performance.now(); this.listeners.forEach((f) => f()); }
  private exitSave() { if (this.state && !this.state.over) saveOnExit(this.state); }

  start(s: GameState) {
    this.state = s; this.d = derive(s);
    Object.assign(this, { menu: null, selected: null, placing: null, eventOpen: null, outcome: null, last: 0, focusFloor: 0, saveAt: performance.now() });
    this.resume = 1;
    this.bump();
  }
  create(name: string) { this.start(newGame(name)); void this.save('auto'); }
  quit() { this.exitSave(); this.state = null; this.bump(); }

  private frame() {
    const now = performance.now(), s = this.state;
    const sec = Math.min(1, (now - (this.last || now)) / 1000);
    this.last = now;
    if (!s || s.over) return;
    s.playSeconds += sec;
    if (s.speed > 0) {
      const known = new Set(s.events.map((e) => e.uid)), goal = s.objective;
      this.d = advance(s, sec * MIN_PER_SEC * s.speed);
      const fresh = s.events.find((e) => !known.has(e.uid));
      if (fresh) {
        this.sound('alarm');
        if (s.settings.pauseOnEvent) { this.resume = s.speed || 1; s.speed = 0; this.eventOpen = fresh.uid; this.outcome = null; }
        this.bump();
      }
      if (s.objective > goal) this.sound('good');
      if (this.eventOpen && !s.events.some((e) => e.uid === this.eventOpen)) this.eventOpen = null;
    }
    if (now - this.uiAt > 250) this.bump();
    if (now - this.saveAt > s.settings.autosaveMin * 60000) void this.save('auto');
  }

  async save(slot: string) {
    const s = this.state;
    if (!s) return;
    this.saveAt = performance.now();
    this.saving = true; this.bump();
    try { this.cloud = await save(s, slot); } catch { this.toast('이 기기에 저장하지 못했습니다. 저장 공간을 확인하세요.', 'bad'); }
    this.saving = false; this.bump();
  }

  /** 플레이어 행동을 실행한다. 거절되면 이유를 알리고 false를 돌려준다. */
  act(fn: (s: GameState) => Result, sound: 'tap' | 'build' | 'good' = 'tap'): boolean {
    if (!this.state) return false;
    const err = fn(this.state);
    this.d = derive(this.state);
    if (err) { this.sound('deny'); this.toast(err, 'bad'); } else this.sound(sound);
    this.bump();
    return !err;
  }
  sound(c: Parameters<typeof play>[0]) { if (this.state?.settings.sound) play(c); }
  toast(text: string, tone: Toast['tone'] = 'good') {
    const id = ++this.toastId;
    this.toasts = [...this.toasts.filter((t) => t.text !== text), { id, text, tone }].slice(-3);
    this.bump();
    setTimeout(() => { this.toasts = this.toasts.filter((t) => t.id !== id); this.bump(); }, 3200);
  }
  setSpeed(v: number) { if (this.state) { this.state.speed = v; if (v) this.resume = v; this.sound('tap'); this.bump(); } }
  togglePause() { if (this.state) this.setSpeed(this.state.speed ? 0 : this.resume); }
  open(menu: MenuId | null) { this.menu = this.menu === menu ? null : menu; this.selected = null; this.placing = null; this.sound('tap'); this.bump(); }
  select(id: string | null) { this.selected = id; if (id) { this.menu = null; this.placing = null; } this.bump(); }
  place(fac: string | null) { this.placing = fac; this.selected = null; if (fac) this.menu = null; this.bump(); }
  goFloor(n: number) { this.focusFloor = n; this.bump(); }
  openEvent(uid: string | null) {
    this.eventOpen = uid; this.outcome = null;
    const s = this.state;
    if (s && uid && s.settings.pauseOnEvent && s.speed) { this.resume = s.speed; s.speed = 0; }
    this.bump();
  }
  resolve(uid: string, idx: number, title: string) {
    if (!this.state) return;
    const r = resolveEvent(this.state, this.d, uid, idx);
    this.d = derive(this.state);
    if (typeof r === 'string') return this.toast(r, 'bad');
    this.outcome = { title, ...r };
    this.sound(r.good ? 'good' : 'deny');
    this.bump();
  }
  /** 사건을 미해결로 두고 시간을 다시 흘린다. 제한 시간은 계속 줄어든다. */
  closeEventLater() {
    this.eventOpen = null;
    if (this.state && this.state.speed === 0) this.state.speed = this.resume;
    this.bump();
  }
  closeEvent() {
    const s = this.state;
    this.outcome = null;
    this.eventOpen = s?.settings.pauseOnEvent ? s.events[0]?.uid ?? null : null;
    if (s && !this.eventOpen && s.speed === 0) s.speed = this.resume;
    this.bump();
  }
}
export const store = new GameStore();
if (import.meta.env.DEV) Object.assign(window, { store });

/** 게임 상태는 엔진이 직접 고치는 객체다. 화면은 버전 번호가 바뀔 때(최대 초당 4회) 다시 그린다. */
export function useStore() {
  useSyncExternalStore(store.subscribe, store.snapshot);
  return store;
}
export function useGame() {
  const g = useStore();
  return { g, s: g.state!, d: g.d };
}
