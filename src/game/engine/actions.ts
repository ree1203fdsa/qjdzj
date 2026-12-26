import { FACILITIES, MAX_FLOORS, staffSlots } from '../data/facilities';
import { RES_NAME, TRADABLE } from '../data/resources';
import { TECH_BY_ID, UNLOCK_TECH } from '../data/research';
import { JOBS } from '../data/staff';
import type { Access, FacId, GameState, Ration, ResId, ResMap, Room, Staff } from '../types';
import { derive, staffPower } from './derive';
import { makeCandidates, salaryFor } from './state';
import { allRooms, dayOf, heads, josa, log, money, pay, roomById, running } from './util';

/** 실패하면 사용자에게 보여 줄 이유를, 성공하면 null을 돌려준다. */
export type Result = string | null;

const lacking = (s: GameState, cost: ResMap): Result => {
  const k = (Object.keys(cost) as ResId[]).find((r) => s.res[r] < (cost[r] ?? 0));
  return k ? `${josa(RES_NAME[k], '이/가')} ${Math.ceil(cost[k]! - s.res[k]).toLocaleString()} 모자랍니다.` : null;
};
const scale = (m: ResMap, k: number): ResMap =>
  Object.fromEntries(Object.entries(m).map(([r, v]) => [r, r === 'money' ? Math.round((v * k) / 10) * 10 : Math.ceil(v * k)]));

/* ---------- 층과 굴착 ---------- */
export const floorReq = (n: number) => ({ money: Math.round((6000 * 1.27 ** (n - 2)) / 100) * 100, heads: 10 + (n - 2) * 6, hours: 6 + n });
export function openFloorCheck(s: GameState): Result {
  const n = s.floors.length + 1, q = floorReq(n);
  if (n > MAX_FLOORS) return '더 내려갈 수 없는 깊이입니다.';
  if (s.floorDig) return `지하 ${s.floorDig.n}층 굴착이 진행 중입니다.`;
  if (n > derive(s).maxFloor) return `지하 ${n}층부터는 건설 기술 연구가 더 필요합니다.`;
  if (heads(s) < q.heads) return `벙커 인원이 ${q.heads}명은 되어야 합니다.`;
  return lacking(s, { money: q.money });
}
export function openFloor(s: GameState): Result {
  const err = openFloorCheck(s);
  if (err) return err;
  const n = s.floors.length + 1, q = floorReq(n);
  money(s, -q.money, 'build');
  s.floorDig = { n, hoursLeft: q.hours, hoursTotal: q.hours };
  log(s, `지하 ${n}층 굴착을 시작했다.`);
  return null;
}
export const digCost = (floor: number) => Math.round((900 * 1.16 ** (floor - 1)) / 10) * 10;
export function digRoom(s: GameState, r: Room): Result {
  if (r.state !== 'rock') return '굴착할 수 없는 자리입니다.';
  const cost = { money: digCost(r.floor) }, err = lacking(s, cost);
  if (err) return err;
  pay(s, cost, 'build');
  Object.assign(r, { state: 'digging', hoursLeft: 2 + r.floor * 0.15, hoursTotal: 2 + r.floor * 0.15 });
  return null;
}

/* ---------- 건설 ---------- */
export const buildCost = (s: GameState, id: FacId, floor: number): ResMap => {
  const f = FACILITIES[id];
  return scale({ money: f.cost * (1 + 0.02 * (floor - 1)), ...f.mats }, derive(s).buildCost);
};
export function buildCheck(s: GameState, id: FacId, r: Room): Result {
  const f = FACILITIES[id], tech = UNLOCK_TECH[id];
  if (tech && !s.techs.includes(tech.id)) return `'${tech.name}' 연구가 필요합니다.`;
  if (f.unique && allRooms(s).some((o) => o.fac === id)) return '벙커에 하나만 지을 수 있습니다.';
  if (r.state !== 'empty') return '빈 방이 아닙니다.';
  if (f.size === 2) {
    const n = s.floors[r.floor - 1].rooms[r.slot + 1];
    if (r.slot % 3 === 2 || !n || n.state !== 'empty') return '오른쪽 칸까지 두 칸이 비어 있어야 합니다.';
  }
  return lacking(s, buildCost(s, id, r.floor));
}
export function build(s: GameState, id: FacId, r: Room): Result {
  const err = buildCheck(s, id, r);
  if (err) return err;
  const f = FACILITIES[id], cost = buildCost(s, id, r.floor);
  pay(s, cost, 'build');
  Object.assign(r, { state: 'building', fac: id, size: f.size, level: 1, condition: 100, enabled: true, hoursLeft: f.hours, hoursTotal: f.hours, spent: cost.money });
  if (f.size === 2) s.floors[r.floor - 1].rooms[r.slot + 1].state = 'linked';
  log(s, `지하 ${r.floor}층에 ${f.name} 공사를 시작했다.`);
  return null;
}
export const upgradeCost = (s: GameState, r: Room): ResMap => {
  const f = FACILITIES[r.fac!], m = f.mats ?? {};
  const k = 0.6 * 1.32 ** (r.level - 1);
  return scale({
    money: f.cost * 0.7 * 1.6 ** (r.level - 1),
    iron: ((m.iron ?? 0) + 12) * k, copper: ((m.copper ?? 0) + 5) * k, parts: ((m.parts ?? 0) + 3) * k,
  }, derive(s).buildCost);
};
export const upgradeHours = (r: Room) => FACILITIES[r.fac!].hours * (0.6 + r.level * 0.25);
export function upgradeCheck(s: GameState, r: Room): Result {
  const max = derive(s).maxLevel;
  if (r.state === 'upgrading') return '업그레이드가 진행 중입니다.';
  if (r.state !== 'active') return '가동 중인 시설만 업그레이드할 수 있습니다.';
  if (r.level >= 10) return '최고 레벨입니다.';
  if (r.level >= max) return `레벨 ${max + 1}부터는 건설 기술 연구가 필요합니다.`;
  return lacking(s, upgradeCost(s, r));
}
export function upgrade(s: GameState, r: Room): Result {
  const err = upgradeCheck(s, r);
  if (err) return err;
  const cost = upgradeCost(s, r), h = upgradeHours(r);
  pay(s, cost, 'upgrade');
  r.spent += cost.money ?? 0;
  Object.assign(r, { state: 'upgrading', hoursLeft: h, hoursTotal: h });
  return null;
}
export const demolishRefund = (r: Room) => Math.round(r.spent * 0.35);
export function demolish(s: GameState, r: Room): Result {
  if (!r.fac) return '철거할 시설이 없습니다.';
  if (r.fac === 'command') return '지휘실은 철거할 수 없습니다.';
  if (s.events.some((e) => e.roomId === r.id)) return '사건을 먼저 해결해야 합니다.';
  const name = FACILITIES[r.fac].name;
  money(s, demolishRefund(r), 'sale');
  for (const p of s.staff) if (p.roomId === r.id) { p.roomId = null; if (p.status === 'work') p.status = 'idle'; }
  if (r.size === 2) s.floors[r.floor - 1].rooms[r.slot + 1].state = 'empty';
  Object.assign(r, { state: 'empty', fac: undefined, size: 1, level: 0, condition: 100, spent: 0, enabled: true });
  log(s, `지하 ${r.floor}층 ${josa(name, '을/를')} 철거했다.`);
  return null;
}
export const repairCost = (r: Room): ResMap => {
  const lost = (100 - r.condition) / 100, f = FACILITIES[r.fac!];
  return { money: Math.ceil(f.cost * 0.22 * lost * 1.25 ** (r.level - 1)), parts: Math.ceil(lost * 6 * r.size) };
};
export function repair(s: GameState, r: Room): Result {
  if (!r.fac || r.condition > 98) return '수리할 곳이 없습니다.';
  const cost = repairCost(r), err = lacking(s, cost);
  if (err) return err;
  pay(s, cost, 'repair');
  r.condition = 100;
  return null;
}
export function toggleRoom(_s: GameState, r: Room): Result {
  if (r.fac === 'command') return '지휘실은 멈출 수 없습니다.';
  r.enabled = !r.enabled;
  return null;
}

/* ---------- 직원 ---------- */
export const hireCost = (p: Staff) => p.salary * 4;
export const staffLimit = (s: GameState) => derive(s).stats.housing;
export function hire(s: GameState, id: string): Result {
  const p = s.candidates.find((c) => c.id === id);
  if (!p) return '이미 떠난 지원자입니다.';
  if (heads(s) >= staffLimit(s)) return '잠잘 자리가 없습니다. 침실이 더 필요합니다.';
  const err = lacking(s, { money: hireCost(p) });
  if (err) return err;
  money(s, -hireCost(p), 'hire');
  s.candidates = s.candidates.filter((c) => c.id !== id);
  s.staff.push({ ...p, status: 'idle' });
  s.counters.hired++;
  log(s, `${JOBS[p.job].name} ${p.name} 채용.`, 'good');
  return null;
}
export function fire(s: GameState, id: string): Result {
  const p = s.staff.find((c) => c.id === id);
  if (!p) return '없는 직원입니다.';
  if (s.staff.length <= 1) return '마지막 직원은 내보낼 수 없습니다.';
  money(s, -p.salary * 2, 'hire');
  s.staff = s.staff.filter((c) => c.id !== id);
  for (const o of s.staff) o.morale = Math.max(0, o.morale - 3);
  log(s, `${p.name}에게 퇴직금을 주고 내보냈다.`);
  return null;
}
export function refreshCandidates(s: GameState): Result {
  const cost = 400, err = lacking(s, { money: cost });
  if (err) return err;
  money(s, -cost, 'hire');
  s.candidates = makeCandidates(Math.min(20, dayOf(s.time) * 0.4));
  s.candidatesAt = s.time;
  return null;
}
export const crewOf = (s: GameState, roomId: string) => s.staff.filter((p) => p.roomId === roomId);
export function assign(s: GameState, id: string, roomId: string | null): Result {
  const p = s.staff.find((c) => c.id === id);
  if (!p) return '없는 직원입니다.';
  if (roomId) {
    const r = roomById(s, roomId);
    if (!r || !running(r)) return '가동 중인 시설에만 배치할 수 있습니다.';
    if (p.roomId !== roomId && crewOf(s, roomId).length >= staffSlots(r.size, r.level)) return '정원이 찼습니다.';
  }
  p.roomId = roomId;
  if (p.status === 'work' || p.status === 'idle') p.status = roomId ? 'work' : 'idle';
  return null;
}
/** 대기 중인 직원을 전공에 맞는 빈자리로 보낸다. 정비사 한 명은 순회 정비용으로 남긴다. */
export function autoAssign(s: GameState): number {
  let n = 0;
  const free = () => s.staff.filter((p) => !p.roomId && p.status !== 'strike').sort((a, b) => staffPower(b, true) - staffPower(a, true));
  const spots = allRooms(s).filter(running);
  for (const p of free()) {
    const fit = spots
      .filter((r) => FACILITIES[r.fac!].jobs.includes(p.job) && crewOf(s, r.id).length < staffSlots(r.size, r.level))
      .sort((a, b) => FACILITIES[a.fac!].jobs.indexOf(p.job) - FACILITIES[b.fac!].jobs.indexOf(p.job) || crewOf(s, a.id).length - crewOf(s, b.id).length)[0];
    if (fit && !assign(s, p.id, fit.id)) n++;
  }
  return n;
}
export const trainCost = (p: Staff) => Math.round(300 + p.skill * 12 + p.level * 150);
export function train(s: GameState, id: string): Result {
  const p = s.staff.find((c) => c.id === id);
  if (!p) return '없는 직원입니다.';
  if (p.skill >= 100) return '숙련도가 이미 최고입니다.';
  const err = lacking(s, { money: trainCost(p) });
  if (err) return err;
  money(s, -trainCost(p), 'hire');
  p.skill = Math.min(100, p.skill + 5);
  p.energy = Math.max(5, p.energy - 12);
  p.salary = salaryFor(p.job, p.skill, p.level);
  return null;
}
export function giveBonus(s: GameState): Result {
  const cost = Math.round(s.staff.reduce((a, p) => a + p.salary, 0)), err = lacking(s, { money: cost });
  if (err) return err;
  money(s, -cost, 'salary');
  for (const p of s.staff) p.morale = Math.min(100, p.morale + 18);
  log(s, '전 직원에게 하루치 급여를 상여금으로 지급했다.', 'good');
  return null;
}

/* ---------- 연구 ---------- */
export function researchCheck(s: GameState, id: string): Result {
  const t = TECH_BY_ID[id];
  if (s.techs.includes(id)) return '이미 완성한 기술입니다.';
  if (s.research) return `'${TECH_BY_ID[s.research.id].name}' 연구가 진행 중입니다.`;
  if (t.tier > 1 && !s.techs.includes(`${t.field}${t.tier - 1}`)) return `'${TECH_BY_ID[`${t.field}${t.tier - 1}`].name}' 연구가 먼저입니다.`;
  if (derive(s).labSpeed <= 0) return '가동 중인 연구소가 없습니다.';
  return lacking(s, { rp: t.rp, money: t.money });
}
export function startResearch(s: GameState, id: string): Result {
  const err = researchCheck(s, id);
  if (err) return err;
  const t = TECH_BY_ID[id];
  pay(s, { rp: t.rp, money: t.money }, 'research');
  s.research = { id, hoursLeft: t.days * 24, hoursTotal: t.days * 24 };
  log(s, `'${t.name}' 연구에 들어갔다.`);
  return null;
}
export function cancelResearch(s: GameState): Result {
  if (!s.research) return '진행 중인 연구가 없습니다.';
  const t = TECH_BY_ID[s.research.id];
  s.res.rp += Math.round(t.rp * 0.5);
  s.research = null;
  log(s, `'${t.name}' 연구를 중단하고 포인트 절반을 돌려받았다.`);
  return null;
}

/* ---------- 거래와 재정 ---------- */
export const buyPrice = (s: GameState, r: ResId) => s.prices[r] * 1.12;
export const sellPrice = (s: GameState, r: ResId, trade = derive(s).stats.trade) => s.prices[r] * (0.72 + trade);
export function buy(s: GameState, r: ResId, qty: number, trade?: number): Result {
  if (!TRADABLE.includes(r)) return '거래할 수 없는 자원입니다.';
  const room = derive(s).caps[r] - s.res[r], n = Math.min(qty, Math.floor(room));
  if (n <= 0) return '보관할 공간이 없습니다.';
  const cost = n * buyPrice(s, r) * (1 - (trade ?? derive(s).stats.trade) * 0.4);
  const err = lacking(s, { money: cost });
  if (err) return err;
  money(s, -cost, 'purchase');
  s.res[r] += n;
  s.prices[r] *= 1 + Math.min(0.06, n / 6000);
  s.counters.traded += n;
  return null;
}
export function sell(s: GameState, r: ResId, qty: number): Result {
  const n = Math.min(qty, Math.floor(s.res[r]));
  if (n <= 0) return '팔 물량이 없습니다.';
  money(s, n * sellPrice(s, r), 'sale');
  s.res[r] -= n;
  s.prices[r] *= 1 - Math.min(0.06, n / 6000);
  s.counters.traded += n;
  return null;
}
export const loanLimit = (s: GameState) => 20000 + heads(s) * 1200;
export function borrow(s: GameState, amt: number): Result {
  if (s.loan + amt > loanLimit(s)) return '대출 한도를 넘습니다.';
  s.loan += amt;
  money(s, amt, 'loanIn');
  return null;
}
export function repay(s: GameState, amt: number): Result {
  const v = Math.min(amt, s.loan);
  if (v <= 0) return '갚을 대출이 없습니다.';
  const err = lacking(s, { money: v });
  if (err) return err;
  s.loan -= v;
  money(s, -v, 'loanOut');
  return null;
}

/* ---------- 정책 ---------- */
export const setRation = (s: GameState, v: Ration): Result => { s.ration = v; return null; };
export const setAccess = (s: GameState, v: Access): Result => { s.access = v; return null; };
export const drillCost = (s: GameState) => 600 + heads(s) * 25;
export function drill(s: GameState): Result {
  if (s.time < s.drillReadyAt) return '훈련을 한 지 얼마 되지 않았습니다.';
  const err = lacking(s, { money: drillCost(s) });
  if (err) return err;
  money(s, -drillCost(s), 'policy');
  s.drillUntil = s.time + 2 * 1440;
  s.drillReadyAt = s.time + 4 * 1440;
  for (const p of s.staff) p.energy = Math.max(5, p.energy - 10);
  log(s, '전 층 비상 대피 훈련을 마쳤다.', 'good');
  return null;
}
