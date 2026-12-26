import type { EventId, GameState, LedgerCat, LedgerDay, LogEntry, ModKind, ResId, ResMap, Room } from '../types';

export const clamp = (v: number, lo = 0, hi = 100) => Math.max(lo, Math.min(hi, v));
export const DAY = 1440;
/** 게임은 오전 6시에 시작하므로 자정 기준 날짜로 맞춘다. */
export const dayOf = (t: number) => Math.floor((t + 360) / DAY) + 1;
export const uid = () => Math.random().toString(36).slice(2, 10);
export const pick = <T,>(a: readonly T[]): T => a[Math.floor(Math.random() * a.length)];
export const rand = (a: number, b: number) => a + Math.random() * (b - a);

export const allRooms = (s: GameState): Room[] => s.floors.flatMap((f) => f.rooms);
export const roomById = (s: GameState, id: string | null): Room | undefined => {
  if (!id) return undefined;
  const [f, slot] = id.split('-').map(Number);
  return s.floors[f - 1]?.rooms[slot];
};
export const running = (r: Room) => (r.state === 'active' || r.state === 'upgrading') && !!r.fac;
export const heads = (s: GameState) => s.residents + s.staff.length;

export function today(s: GameState): LedgerDay {
  const day = dayOf(s.time);
  let cur = s.ledger[s.ledger.length - 1];
  if (!cur || cur.day !== day) {
    cur = { day, items: {}, close: s.res.money };
    s.ledger.push(cur);
    if (s.ledger.length > 60) s.ledger.shift();
  }
  return cur;
}
/** 돈이 오가는 모든 경로는 여기를 지나 회계 장부에 남는다. */
export function money(s: GameState, amount: number, cat: LedgerCat) {
  if (!amount) return;
  const d = today(s);
  s.res.money += amount;
  d.items[cat] = (d.items[cat] ?? 0) + Math.abs(amount);
  d.close = s.res.money;
}
export function log(s: GameState, text: string, tone: LogEntry['tone'] = 'info') {
  s.log.push({ t: s.time, text, tone });
  if (s.log.length > 120) s.log.shift();
}
export function grow(s: GameState, title: string, detail: string) {
  s.growth.push({ t: s.time, title, detail });
}
export function addMod(s: GameState, kind: ModKind, value: number, hours: number, label: string) {
  s.mods.push({ kind, value, until: s.time + hours * 60, label });
}
export const modSum = (s: GameState, kind: ModKind) => s.mods.reduce((a, m) => a + (m.kind === kind ? m.value : 0), 0);
export const hasEvent = (s: GameState, type: EventId, roomId?: string) =>
  s.events.some((e) => e.type === type && (roomId === undefined || e.roomId === roomId));

export const canAfford = (s: GameState, cost: ResMap) =>
  (Object.entries(cost) as [ResId, number][]).every(([r, v]) => s.res[r] >= v);
export function pay(s: GameState, cost: ResMap, cat: LedgerCat) {
  for (const [r, v] of Object.entries(cost) as [ResId, number][]) {
    if (r === 'money') money(s, -v, cat);
    else s.res[r] -= v;
  }
}

/** 받침에 맞는 조사를 붙인다. josa('철', '이/가') → '철이' */
export function josa(word: string, pair: '이/가' | '을/를' | '은/는' | '와/과') {
  const c = word.charCodeAt(word.length - 1) - 0xac00;
  const has = c >= 0 && c < 11172 && c % 28 !== 0;
  const [a, b] = pair === '와/과' ? ['과', '와'] : pair.split('/');
  return word + (has ? a : b);
}
