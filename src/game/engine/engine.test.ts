import { describe, expect, it } from 'vitest';
import { FACILITIES, FACILITY_LIST } from '../data/facilities';
import { TECHS } from '../data/research';
import type { EventId, FacId, GameState } from '../types';
import * as A from './actions';
import { derive } from './derive';
import { EVENTS, resolveEvent, triggerEvent } from './events';
import { newGame } from './state';
import { advance } from './tick';
import { allRooms, heads, roomById, running } from './util';

const rich = () => {
  const s = newGame('시험');
  for (const k of Object.keys(s.res) as (keyof GameState['res'])[]) s.res[k] = 1e7;
  s.lastEventAt = 1e12;
  return s;
};
const day = (s: GameState, n: number) => { s.lastEventAt = 1e12; return advance(s, n * 1440); };

describe('건설', () => {
  it('비용을 내고 공사 시간이 지나야 가동한다', () => {
    const s = newGame('t'); const r = roomById(s, '1-3')!; const before = s.res.money;
    expect(A.build(s, 'purifier', r)).toBeNull();
    expect(before - s.res.money).toBeCloseTo(4300, -1);
    expect(r.state).toBe('building');
    advance(s, 60 * 7);
    expect(r.state).toBe('active');
    expect(derive(s).prod.water).toBeGreaterThan(30);
  });
  it('자금이 없거나 연구 전이면 거절한다', () => {
    const s = newGame('t'); const r = roomById(s, '1-3')!;
    expect(A.build(s, 'server', r)).toContain('연구');
    s.res.money = 10;
    expect(A.build(s, 'hydro', r)).toContain('자금이');
  });
  it('두 칸 시설은 이웃 칸까지 차지하고 철거하면 돌려준다', () => {
    const s = rich(); s.techs = TECHS.map((t) => t.id);
    expect(A.build(s, 'greenhouse', roomById(s, '1-3')!)).toBeNull();
    expect(roomById(s, '1-4')!.state).toBe('linked');
    day(s, 2);
    expect(A.demolish(s, roomById(s, '1-3')!)).toBeNull();
    expect(roomById(s, '1-4')!.state).toBe('empty');
  });
  it('레벨 10까지 올리면 생산량이 계속 늘고 연구가 상한을 정한다', () => {
    const s = rich(); const r = roomById(s, '1-1')!; let last = 0;
    s.res.money = 1e9;
    for (let lv = 1; lv < 10; lv++) {
      if (lv === 3) { expect(A.upgrade(s, r)).toContain('연구'); s.techs = TECHS.filter((t) => t.field === 'build').map((t) => t.id); }
      const p = derive(s).rooms['1-1'].produce.power!;
      expect(p).toBeGreaterThan(last); last = p;
      expect(A.upgrade(s, r)).toBeNull();
      r.hoursLeft = 0.01; advance(s, 1);
      for (const k of ['iron', 'copper', 'parts', 'water'] as const) s.res[k] = 1e7;
      s.staff.forEach((p2) => (p2.energy = 100));
    }
    expect(r.level).toBe(10);
  });
  it('층은 30층까지 열 수 있다', () => {
    const s = rich(); s.techs = TECHS.map((t) => t.id); s.residents = 500;
    for (let n = 2; n <= 30; n++) { s.res.money = 1e9; s.residents = 500; expect(A.openFloor(s)).toBeNull(); s.floorDig!.hoursLeft = 0; advance(s, 1); }
    expect(s.floors.length).toBe(30);
    expect(A.openFloor(s)).toContain('깊이');
  });
});

describe('운영', () => {
  it('자원이 끊기면 효율이 떨어진다', () => {
    const s = newGame('t'); const before = derive(s).rooms['1-0'].eff;
    s.res.power = 0; roomById(s, '1-1')!.enabled = false;
    day(s, 0.5);
    expect(derive(s).rooms['1-0'].eff).toBeLessThan(before * 0.6);
  });
  it('전공에 맞는 직원을 배치하면 효율이 오른다', () => {
    const s = newGame('t'); const p = s.staff.find((x) => x.job === 'engineer')!;
    const on = derive(s).rooms['1-1'].eff; A.assign(s, p.id, null);
    expect(on).toBeGreaterThan(derive(s).rooms['1-1'].eff * 1.4);
  });
  it('장부 합계와 실제 자금 변화가 일치한다', () => {
    const s = newGame('t'); const start = s.res.money;
    A.build(s, 'hydro', roomById(s, '1-3')!); A.sell(s, 'iron', 20); A.borrow(s, 5000); day(s, 3);
    const inn = ['rent', 'grant', 'service', 'sale', 'reward', 'eventIn', 'loanIn'];
    const sum = s.ledger.flatMap((l) => Object.entries(l.items)).reduce((a, [k, v]) => a + (inn.includes(k) ? v! : -v!), 0);
    expect(s.res.money - start).toBeCloseTo(sum, 3);
  });
  it('연구를 마치면 시설이 풀린다', () => {
    const s = rich(); expect(A.startResearch(s, 'auto1')).toContain('연구소');
    A.build(s, 'lab', roomById(s, '1-3')!); day(s, 1);
    expect(A.startResearch(s, 'auto2')).toContain('먼저');
    expect(A.startResearch(s, 'auto1')).toBeNull(); day(s, 3);
    expect(s.techs).toContain('auto1');
    expect(A.build(s, 'server', roomById(s, '1-4')!)).toBeNull();
  });
  it('저장용 JSON으로 바꿨다 되돌려도 같은 상태다', () => {
    const s = newGame('t'); day(s, 1);
    expect(JSON.parse(JSON.stringify(s))).toEqual(s);
  });
});

describe('사건', () => {
  for (const id of Object.keys(EVENTS) as EventId[]) it(`${EVENTS[id].name}: 모든 선택지와 방치 결과가 처리된다`, () => {
    const texts = new Set<string>();
    for (let k = 0; k < 60; k++) {
      const s = rich(); s.floors.push(...[2].map(() => ({ n: 2, rooms: s.floors[0].rooms.map((r) => ({ ...r, id: `2-${r.slot}`, floor: 2 })) })));
      Object.assign(roomById(s, '2-0')!, { fac: 'purifier' });
      expect(triggerEvent(s, derive(s), id)).toBe(true);
      advance(s, 61);
      const i = k % (EVENTS[id].choices.length + 1);
      if (i === EVENTS[id].choices.length) { advance(s, EVENTS[id].hours * 60 + 60); expect(s.events.some((e) => e.type === id && e.start === 0)).toBe(false); texts.add(s.eventLog[0].result); }
      else { const r = resolveEvent(s, derive(s), s.events.find((e) => e.type === id)!.uid, i); expect(typeof r).toBe('object'); if (typeof r === 'object') texts.add(r.text); }
      expect(s.res.food).not.toBeNaN(); expect(s.staff.some((p) => p.status === 'strike')).toBe(false);
      for (const t of texts) expect(t).not.toMatch(/undefined|NaN|\(가\)|\(는\)/);
    }
    expect(texts.size).toBeGreaterThanOrEqual(3);
  });
});

/** 상식적으로 운영하는 자동 플레이어. 균형이 무너지지 않는지 본다. */
export function bot(s: GameState) {
  const d = derive(s);
  const n = (id: FacId) => allRooms(s).filter((r) => r.fac === id).length;
  for (const e of [...s.events]) { const c = EVENTS[e.type].choices; for (let i = 0; i < c.length; i++) if (typeof resolveEvent(s, d, e.uid, i) === 'object') break; }
  A.autoAssign(s);
  const busy = (id: FacId) => allRooms(s).some((r) => r.fac === id && r.state === 'building');
  const want: FacId[] = [];
  const bad = (r: 'power' | 'water' | 'food' | 'oxygen', m = 1.12) => d.prod[r] < d.cons[r] * m;
  if (bad('power')) want.push('generator'); if (bad('water')) want.push('purifier'); if (bad('oxygen')) want.push('oxygen'); if (bad('food')) want.push('hydro');
  const lifeOk = !want.length;
  if (!n('lab')) want.push('lab');
  if (d.hygiene < 1) want.push('toilet'); if (d.meals < 1) want.push('canteen'); if (!n('recycler')) want.push('recycler');
  if (d.secIndex < 65) want.push('security'); if (d.medical < 0.8) want.push('medbay');
  if (s.techs.includes('auto1') && d.prod.power > d.cons.power * 1.4) want.push('server');
  if (lifeOk && d.stats.housing - d.heads < 4 && d.satTarget > 52) want.push('dorm');
  if (bad('power', 1.6)) want.push('generator'); if (!n('comms')) want.push('comms');
  for (const id of want) {
    if (busy(id)) continue;
    const old = allRooms(s).filter((r) => r.fac === id && r.state === 'active').sort((a, b) => a.level - b.level)[0];
    if (old && !A.upgradeCheck(s, old) && (A.upgradeCost(s, old).money ?? 0) < Math.max(FACILITIES[id].cost * 1.4, s.res.money * 0.5)) { A.upgrade(s, old); continue; }
    const room = allRooms(s).find((r) => r.state === 'empty');
    if (room && (id !== 'dorm' || n('dorm') < s.floors.length * 2)) A.build(s, id, room);
  }
  if (s.res.money > 6000 && !allRooms(s).some((r) => r.state === 'empty' || r.state === 'digging')) { const r = allRooms(s).find((o) => o.state === 'rock'); if (r) A.digRoom(s, r); else A.openFloor(s); }
  if (!s.research) { const t = TECHS.filter((x) => !A.researchCheck(s, x.id)).sort((a, b) => a.rp - b.rp || (a.field === 'auto' ? -1 : 1))[0]; if (t && s.res.money > t.money * 1.5) A.startResearch(s, t.id); }
  if (s.res.money > 3000 && d.heads < d.stats.housing - 1) {
    const need = allRooms(s).filter(running).find((r) => A.crewOf(s, r.id).length < d.rooms[r.id].slots);
    const c = need && s.candidates.find((p) => FACILITIES[need.fac!].jobs.includes(p.job));
    if (c) A.hire(s, c.id);
  }
  for (const r of allRooms(s)) if (r.fac && r.condition < 50) A.repair(s, r);
}
it('자동 플레이 60일: 벙커가 성장하고 무너지지 않는다', () => {
  let alive = 0;
  for (let g = 0; g < 6; g++) {
    const s = newGame('bot'); const line: string[] = [];
    for (let h = 0; h < 60 * 12 && !s.over; h++) {
      bot(s); advance(s, 120);
      if (h % 120 === 119) { const d = derive(s); line.push(`${(h + 1) / 12}일 돈${Math.round(s.res.money)} 순${Math.round(d.net)} 인${heads(s)} 층${s.floors.length} 술${s.techs.length} 안${Math.round(s.stability)} 만${Math.round(s.satisfaction)} 목${s.objective} 사${s.eventLog.length} 물${Math.round(s.res.water)} 식${Math.round(s.res.food)} 전${Math.round(s.res.power)}`); }
      for (const v of Object.values(s.res)) expect(Number.isFinite(v)).toBe(true);
    }
    if (g < 2) console.log(line.join('\n'));
    if (!s.over && heads(s) > 30) alive++;
  }
  expect(alive).toBeGreaterThanOrEqual(5);
}, 120000);
it('방치하면 오래 버티지 못한다', () => {
  const s = newGame('idle'); advance(s, 60 * 1440);
  expect(s.over || s.residents < 8).toBe(true);
});
it('시설마다 고유한 기능이 있다', () => { for (const f of FACILITY_LIST) expect(f.produce || f.stats || f.cap).toBeTruthy(); });
