import { FACILITIES, consMul, prodMul, staffSlots, statMul } from '../data/facilities';
import { BASE_CAP, RES_IDS } from '../data/resources';
import { TECH_BY_ID } from '../data/research';
import type { Access, FacStats, FxKey, GameState, ResId, ResMap, Room, Staff } from '../types';
import { clamp, heads, modSum, running } from './util';

export interface RoomInfo {
  eff: number; staffF: number; supplyF: number; condF: number; adjF: number; otherF: number;
  produce: ResMap; consume: ResMap; upkeep: number; slots: number; crew: Staff[]; short: ResId | null; faulted: boolean;
}
export interface Derived {
  rooms: Record<string, RoomInfo>;
  /** 하루 기준 생산·소비 합계 */
  prod: Record<ResId, number>; cons: Record<ResId, number>; caps: Record<ResId, number>;
  stats: Required<FacStats>;
  heads: number; meals: number; hygiene: number; medical: number;
  secScore: number; secNeed: number; secIndex: number;
  satTarget: number; satParts: [string, number][]; stabTarget: number; stabParts: [string, number][];
  rent: number; grant: number; service: number; salary: number; upkeep: number; interest: number; net: number;
  buildSpeed: number; buildCost: number; maxLevel: number; maxFloor: number; labSpeed: number;
  avgCond: number; decay: number; arrivalRate: number; incident: number; damage: number;
}

export const techSum = (s: GameState, k: FxKey) => s.techs.reduce((a, id) => a + (TECH_BY_ID[id]?.fx[k] ?? 0), 0);

export const RATION = {
  low: { name: '절약', food: 0.7, satis: -12, note: '식량 소비 -30%, 만족도 -12' },
  normal: { name: '표준', food: 1, satis: 0, note: '1인당 하루 1인분' },
  high: { name: '풍족', food: 1.35, satis: 7, note: '식량 소비 +35%, 만족도 +7' },
};
export const ACCESS: Record<Access, { name: string; arrival: number; satis: number; sec: number; cost: number; note: string }> = {
  open: { name: '개방', arrival: 1.5, satis: 3, sec: -8, cost: 0, note: '입주 신청 +50%, 보안 점수 -8' },
  normal: { name: '표준', arrival: 1, satis: 0, sec: 0, cost: 40, note: '신분 확인 후 입장' },
  strict: { name: '통제', arrival: 0.5, satis: -5, sec: 12, cost: 160, note: '입주 신청 -50%, 만족도 -5, 보안 점수 +12' },
  lockdown: { name: '봉쇄', arrival: 0, satis: -14, sec: 28, cost: 320, note: '입주 중단, 만족도 -14, 보안 점수 +28' },
};

export const staffPower = (p: Staff, match: boolean) => (match ? 0.7 + (p.skill / 100) * 0.5 + p.level * 0.03 : 0.3);
const FAULTS = ['fire', 'genFault', 'equipFault', 'collapse'];
const zero = () => Object.fromEntries(RES_IDS.map((r) => [r, 0])) as Record<ResId, number>;

export function derive(s: GameState): Derived {
  const rooms: Record<string, RoomInfo> = {};
  const prod = zero(), cons = zero();
  const caps = Object.fromEntries(RES_IDS.map((r) => [r, BASE_CAP[r] ?? Infinity])) as Record<ResId, number>;
  for (const r of ['iron', 'copper', 'parts'] as const) caps[r] += 150 * (s.floors.length - 1);
  const stats: Required<FacStats> = {
    housing: 0, meals: 0, hygiene: 0, medical: 0, security: 0, stability: 0, trade: 0, arrival: 0, training: 0,
    watch: 0, repair: 0, staffBoost: 0, allBoost: 0, farmBoost: 0, lab: 0,
  };
  const crewOf: Record<string, Staff[]> = {};
  for (const p of s.staff) if (p.roomId) (crewOf[p.roomId] ??= []).push(p);
  const active: Room[] = [];
  for (const f of s.floors) for (const r of f.rooms) if (running(r)) active.push(r);

  const staffEff = 1 + techSum(s, 'staffEff') + modSum(s, 'staff');
  // 전 직원 보정은 로봇 관리실·중앙 통제 센터의 자체 효율을 먼저 구한 뒤 적용한다.
  const base = (r: Room, boost: number, all: number): RoomInfo => {
    const def = FACILITIES[r.fac!];
    const crew = crewOf[r.id] ?? [];
    const slots = staffSlots(def.size, r.level);
    const contrib = crew.reduce((a, p) => a + (p.status === 'work' ? staffPower(p, def.jobs.includes(p.job)) : 0), 0) / Math.sqrt(slots); // 정원이 늘어도 기존 인원의 몫이 급감하지 않게 한다
    const staffF = 0.5 + 0.5 * contrib * (staffEff + boost);
    const floor = def.produce?.power ? 0.4 : 0.2;
    let supplyF = 1, short: ResId | null = null;
    for (const k of Object.keys(def.consume ?? {}) as ResId[]) {
      const v = floor + (1 - floor) * s.supply[k];
      if (v < supplyF - 0.02) { supplyF = v; short = k; }
    }
    const condF = r.condition >= 60 ? 1 : 0.4 + r.condition / 100;
    const row = s.floors[r.floor - 1].rooms;
    const near = (slot: number) => {
      if (slot < 0 || slot > 5 || Math.floor(slot / 3) !== Math.floor(r.slot / 3)) return 0;
      const o = row[slot].state === 'linked' ? row[slot - 1] : row[slot];
      return o.fac === r.fac && running(o) ? 1 : 0;
    };
    const adjF = 1 + 0.08 * (near(r.slot - 1) + near(r.slot + r.size));
    const faulted = s.events.some((e) => e.roomId === r.id && FAULTS.includes(e.type));
    const otherF = (1 + all + modSum(s, 'all')) * (s.stability < 40 ? 0.7 + s.stability * 0.0075 : 1) * (r.state === 'upgrading' ? 0.5 : 1);
    const on = r.enabled && !faulted ? 1 : 0;
    return { eff: Math.max(0, on * staffF * supplyF * condF * adjF * otherF), staffF, supplyF, condF, adjF, otherF, produce: {}, consume: {}, upkeep: 0, slots, crew, short, faulted };
  };
  let boost = 0, all = 0;
  for (const r of active) {
    const st = FACILITIES[r.fac!].stats;
    if (st?.staffBoost) boost += st.staffBoost * statMul(r.level) * base(r, 0, 0).eff;
    if (st?.allBoost) all += st.allBoost * statMul(r.level) * base(r, 0, 0).eff;
  }
  boost = Math.min(boost, 0.6);
  let condSum = 0, upkeep = 0;
  for (const r of active) {
    const def = FACILITIES[r.fac!];
    const info = (rooms[r.id] = base(r, boost, def.id === 'nexus' ? 0 : all));
    for (const [k, v] of Object.entries(def.stats ?? {}) as [keyof FacStats, number][])
      stats[k] += v * statMul(r.level) * (k === 'housing' ? (r.enabled ? 1 : 0) : info.eff);
    for (const [k, v] of Object.entries(def.cap ?? {}) as [ResId, number][]) caps[k] += v * consMul(r.level);
    info.upkeep = def.upkeep * 1.22 ** (r.level - 1) * (r.enabled ? 1 : 0.4);
    upkeep += info.upkeep;
    condSum += r.condition;
  }
  stats.trade = Math.min(stats.trade, 0.25);
  stats.watch = Math.min(stats.watch, 0.6);
  stats.farmBoost = Math.min(stats.farmBoost, 1);

  const mul: Partial<Record<ResId, number>> = {
    power: (1 + techSum(s, 'powerProd')) * (1 + modSum(s, 'power')),
    food: (1 + techSum(s, 'foodProd') + stats.farmBoost) * (1 + modSum(s, 'food')),
    water: 1 + modSum(s, 'water'), oxygen: 1 + modSum(s, 'oxygen'),
    iron: 1 + techSum(s, 'recycle'), copper: 1 + techSum(s, 'recycle'), parts: 1 + techSum(s, 'recycle'),
  };
  const serviceMul = (1 + techSum(s, 'service')) * (1 + modSum(s, 'service'));
  const use: Partial<Record<ResId, number>> = { power: 1 + techSum(s, 'powerUse'), water: 1 + techSum(s, 'waterUse') };
  let grant = 0, service = 0;
  for (const r of active) {
    const def = FACILITIES[r.fac!], info = rooms[r.id];
    for (const [k, v] of Object.entries(def.produce ?? {}) as [ResId, number][]) {
      const out = v * prodMul(r.level) * info.eff * Math.max(0, k === 'money' ? (def.id === 'command' ? 1 : serviceMul) : mul[k] ?? 1);
      info.produce[k] = out;
      if (k === 'money') { if (def.id === 'command') grant += out; else service += out; } else prod[k] += out;
    }
    if (!r.enabled || info.faulted) continue;
    for (const [k, v] of Object.entries(def.consume ?? {}) as [ResId, number][]) {
      const need = v * consMul(r.level) * (use[k] ?? 1);
      info.consume[k] = need;
      cons[k] += need;
    }
  }
  const h = heads(s);
  const cover = (v: number) => (h === 0 ? 1 : Math.min(1, v / h));
  const meals = cover(stats.meals), hygiene = cover(stats.hygiene), medical = cover(stats.medical * (1 + techSum(s, 'medical')));
  cons.food += h * RATION[s.ration].food * (1 - 0.12 * meals);
  cons.water += h * 1.1 * (use.water ?? 1);
  cons.oxygen += h;

  const access = ACCESS[s.access];
  const secScore = Math.max(0, (12 + stats.security * (1 + techSum(s, 'security')) + access.sec + (s.drillUntil > s.time ? 20 : 0)) * (1 + modSum(s, 'security')));
  const secNeed = 16 + h * 0.55;
  const secIndex = clamp((secScore / secNeed) * 100);

  const lack = (r: ResId, w: number) => -w * (1 - s.supply[r]);
  const satParts: [string, number][] = [
    ['기본', 40], ['식당', 15 * meals], ['위생', 13 * hygiene], ['의료', 10 * medical],
    ['배급 정책', RATION[s.ration].satis], ['출입 정책', access.satis], ['연구', techSum(s, 'satis')],
    ['자원 부족', lack('food', 30) + lack('water', 30) + lack('oxygen', 40) + lack('power', 14)],
    ['과밀', h > stats.housing ? -Math.min(25, (h - stats.housing) * 2) : 0], ['최근 사건', modSum(s, 'satis')],
  ];
  const satTarget = clamp(satParts.reduce((a, [, v]) => a + v, 0));
  const avgCond = active.length ? condSum / active.length : 100;
  const stabParts: [string, number][] = [
    ['거주민 만족도', s.satisfaction * 0.38], ['보안', secIndex * 0.2], ['시설 상태', avgCond * 0.17], ['건강', s.health * 0.12],
    ['지휘 체계', Math.min(24, stats.stability)], ['미해결 사건', -8 * s.events.length],
    ['자원 부족', lack('food', 10) + lack('water', 10) + lack('oxygen', 15) + lack('power', 10)], ['적자', s.res.money < 0 ? -12 : 0],
  ];
  const stabTarget = clamp(stabParts.reduce((a, [, v]) => a + v, 0));

  const rent = s.residents * 175 * (0.6 + s.satisfaction / 125);
  const salary = s.staff.reduce((a, p) => a + (p.status === 'strike' ? 0 : p.salary), 0);
  const interest = s.loan * 0.015;
  const free = stats.housing - h;
  const arrivalRate = free <= 0 || s.satisfaction < 38 ? 0
    : Math.max(3, h * 0.16) * ((s.satisfaction - 30) / 30) * (1 + stats.arrival) * access.arrival * Math.max(0, 1 + modSum(s, 'arrival'));
  return {
    rooms, prod, cons, caps, stats, heads: h, meals, hygiene, medical, secScore, secNeed, secIndex,
    satTarget, satParts, stabTarget, stabParts, rent, grant, service, salary, upkeep, interest,
    net: rent + grant + service - salary - upkeep - interest - access.cost,
    buildSpeed: 1 + techSum(s, 'buildSpeed'), buildCost: 1 + techSum(s, 'buildCost'),
    maxLevel: 3 + techSum(s, 'maxLevel'), maxFloor: 5 + techSum(s, 'maxFloor'), labSpeed: stats.lab,
    avgCond, decay: 3.2 * (1 + techSum(s, 'decay')) * (1 - stats.watch * 0.5), arrivalRate,
    incident: Math.max(0.15, (1 + techSum(s, 'incident')) * (1 - stats.watch) * (s.drillUntil > s.time ? 0.7 : 1) * (1 + modSum(s, 'incident'))),
    damage: Math.max(0.2, 1 + techSum(s, 'damage')),
  };
}
