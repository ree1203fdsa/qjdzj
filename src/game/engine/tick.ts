import { FACILITIES } from '../data/facilities';
import { OBJECTIVES } from '../data/objectives';
import { BASE_PRICE, RES_IDS, TRADABLE } from '../data/resources';
import { TECH_BY_ID } from '../data/research';
import type { GameState, LedgerCat, ResId } from '../types';
import { buy, sell } from './actions';
import { ACCESS, derive, type Derived } from './derive';
import { EVENTS, ctxOf, expireEvents, rollEvents } from './events';
import { makeCandidates, makeFloor, salaryFor } from './state';
import { DAY, allRooms, clamp, dayOf, grow, heads, josa, log, money } from './util';

const STEP = 10; // 한 번에 계산하는 최대 게임 분

/** 게임 시간을 dt분만큼 진행하고 마지막 계산 결과를 돌려준다. */
export function advance(s: GameState, dt: number): Derived {
  let left = dt;
  while (left > 0 && !s.over) {
    const n = Math.min(left, STEP);
    step(s, n);
    left -= n;
  }
  return derive(s);
}

function step(s: GameState, dt: number) {
  const d = derive(s), h = dt / 60, day = dt / DAY;
  const hourBefore = Math.floor(s.time / 60);
  s.time += dt;

  flowResources(s, d, day);
  flowMoney(s, d, day);
  work(s, d, h);
  people(s, d, day);
  staffLife(s, d, h);

  s.mods = s.mods.filter((m) => m.until > s.time);
  const hourNow = Math.floor(s.time / 60);
  if (hourNow > hourBefore) {
    for (const ev of [...s.events]) EVENTS[ev.type].hourly?.(ctxOf(s, d, ev));
    expireEvents(s, d);
    rollEvents(s, d, 1);
    autoTrade(s, d);
    if (hourNow % 2 === 0) sample(s, d);
    if (hourNow % 6 === 0) movePrices(s);
    if (dayOf(s.time) !== dayOf(s.time - dt)) newDay(s);
  }
  objectives(s, d);
}

function flowResources(s: GameState, d: Derived, day: number) {
  for (const r of RES_IDS) {
    if (r === 'money') continue;
    const inn = d.prod[r] * day, out = d.cons[r] * day, have = s.res[r] + inn;
    const ratio = out > 0 ? Math.min(1, have / out) : 1;
    // 급격한 출렁임을 막기 위해 공급률을 조금씩 옮긴다.
    s.supply[r] += (ratio - s.supply[r]) * Math.min(1, day * 40);
    if (s.supply[r] > 0.995 && ratio === 1) s.supply[r] = 1;
    const next = Math.max(0, have - out);
    s.res[r] = next > d.caps[r] ? Math.max(d.caps[r], Math.min(s.res[r], next)) : next;
  }
}

function flowMoney(s: GameState, d: Derived, day: number) {
  const f: [LedgerCat, number][] = [
    ['rent', d.rent], ['grant', d.grant], ['service', d.service],
    ['salary', -d.salary], ['upkeep', -d.upkeep], ['interest', -d.interest], ['policy', -ACCESS[s.access].cost],
  ];
  for (const [c, v] of f) money(s, v * day, c);
}

function work(s: GameState, d: Derived, h: number) {
  const speed = d.buildSpeed * h;
  for (const r of allRooms(s)) {
    if (r.state === 'digging' || r.state === 'building' || r.state === 'upgrading') {
      r.hoursLeft -= speed;
      if (r.hoursLeft > 0) continue;
      r.hoursLeft = 0;
      if (r.state === 'digging') {
        r.state = 'empty';
        const iron = 6 + r.floor * 2, copper = 4 + Math.round(r.floor * 1.5);
        s.res.iron += iron; s.res.copper += copper;
        log(s, `지하 ${r.floor}층 굴착 완료. 철 ${iron}, 구리 ${copper} 채취.`, 'good');
      } else {
        const name = FACILITIES[r.fac!].name;
        if (r.state === 'building') { s.counters.built++; log(s, `지하 ${r.floor}층 ${name} 완공.`, 'good'); }
        else {
          r.level++; r.condition = Math.min(100, r.condition + 25); s.counters.upgrades++;
          log(s, `지하 ${r.floor}층 ${name} 레벨 ${r.level} 달성.`, 'good');
          if (r.level === 5 || r.level === 10) grow(s, `${name} 레벨 ${r.level}`, `지하 ${r.floor}층 시설을 레벨 ${r.level}까지 올렸다.`);
        }
        r.state = 'active';
      }
    }
    if (r.fac && r.state === 'active' && r.enabled) r.condition = Math.max(5, r.condition - (d.decay * h) / 24);
  }
  // 대기 중인 정비사와 정비 로봇이 가장 낡은 시설부터 손본다.
  let fix = (s.staff.filter((p) => p.job === 'mechanic' && p.status === 'idle').reduce((a, p) => a + 8 + p.skill * 0.12, 0) + d.stats.repair) * (h / 24);
  if (fix > 0) for (const r of allRooms(s).filter((o) => o.state === 'active' && o.condition < 92).sort((a, b) => a.condition - b.condition)) {
    const v = Math.min(fix, 92 - r.condition);
    r.condition += v; fix -= v;
    if (fix <= 0) break;
  }
  if (s.floorDig) {
    s.floorDig.hoursLeft -= speed;
    if (s.floorDig.hoursLeft <= 0) {
      const n = s.floorDig.n;
      s.floors.push(makeFloor(n, [2, 3]));
      s.floorDig = null;
      grow(s, `지하 ${n}층 개방`, `거주민 ${s.residents}명, 직원 ${s.staff.length}명일 때 도달했다.`);
      log(s, `지하 ${n}층이 열렸다. 방 두 칸을 바로 쓸 수 있다.`, 'good');
    }
  }
  if (s.research && d.labSpeed > 0) {
    s.research.hoursLeft -= h * d.labSpeed ** 0.75;
    if (s.research.hoursLeft <= 0) {
      const t = TECH_BY_ID[s.research.id];
      s.research = null; s.techs.push(t.id); s.counters.techs++;
      grow(s, `${t.name} 완성`, t.desc);
      log(s, `${josa(t.name, '을/를')} 완성했다. ${t.desc}.`, 'good');
    }
  }
}

function people(s: GameState, d: Derived, day: number) {
  s.satisfaction += (d.satTarget - s.satisfaction) * Math.min(1, day * 1.8);
  s.stability += (d.stabTarget - s.stability) * Math.min(1, day * 2);
  const lack = (r: ResId) => 1 - s.supply[r];
  const healthTarget = clamp(82 + d.medical * 18 - (1 - d.hygiene) * 12 - lack('food') * 70 - lack('water') * 85 - lack('oxygen') * 120);
  s.health += (healthTarget - s.health) * Math.min(1, day * (healthTarget < s.health ? 1.6 : 0.7));

  s.arrivalAcc += d.arrivalRate * day;
  if (s.satisfaction < 34) s.arrivalAcc -= heads(s) * 0.05 * ((34 - s.satisfaction) / 8) * day;
  if (d.heads > d.stats.housing + 2) s.arrivalAcc -= (d.heads - d.stats.housing) * 0.3 * day;
  if (s.health < 30) s.arrivalAcc -= heads(s) * 0.12 * day;
  if (s.arrivalAcc >= 1) {
    const n = Math.min(Math.floor(s.arrivalAcc), Math.max(0, Math.floor(d.stats.housing - d.heads)));
    s.residents += n; s.arrivalAcc = 0;
    for (const m of [25, 50, 100, 200, 400, 800]) if (heads(s) >= m && !s.growth.some((g) => g.title === `인원 ${m}명 돌파`)) grow(s, `인원 ${m}명 돌파`, `지하 ${s.floors.length}층 규모에서 달성했다.`);
  } else if (s.arrivalAcc <= -1) {
    const n = Math.min(s.residents, Math.floor(-s.arrivalAcc));
    s.residents -= n; s.arrivalAcc = 0;
    if (n) log(s, s.health < 30 ? `건강 악화로 ${n}명이 숨졌다.` : `견디지 못한 ${n}명이 벙커를 떠났다.`, 'bad');
  }
  if (s.stability <= 2 || s.residents === 0) s.stabZeroHours += day * 24; else s.stabZeroHours = 0;
  if (s.stabZeroHours > 36) {
    s.over = true; s.speed = 0;
    log(s, '벙커가 통제 불능에 빠졌다. 운영권을 잃었다.', 'bad');
  }
}

function staffLife(s: GameState, d: Derived, h: number) {
  const striking = s.events.some((e) => e.type === 'strike');
  for (const p of s.staff) {
    if (p.status === 'hurt') {
      if (s.time >= p.hurtUntil - d.medical * 0.4 * 60 * 24) { p.status = p.roomId ? 'work' : 'idle'; log(s, `${p.name} 업무 복귀.`); }
      continue;
    }
    if (p.status === 'strike') { if (!striking) p.status = p.roomId ? 'work' : 'idle'; continue; }
    if (p.status === 'work') {
      p.energy -= 1.35 * h;
      p.xp += 0.9 * h * (1 + d.stats.training);
      if (p.energy <= 12) p.status = 'rest';
      if (p.level < 10 && p.xp >= p.level * 45) {
        p.xp = 0; p.level++; p.skill = Math.min(100, p.skill + 4); p.salary = Math.max(p.salary, salaryFor(p.job, p.skill, p.level));
        log(s, `${p.name} ${p.level}레벨 승급.`, 'good');
      }
    } else if (p.status === 'rest') {
      p.energy += 11 * h;
      if (p.energy >= 90) p.status = p.roomId ? 'work' : 'idle';
    } else p.energy = Math.min(100, p.energy + 3 * h);
    p.energy = clamp(p.energy);
    const want = clamp(38 + s.satisfaction * 0.45 + p.energy * 0.12 - (s.res.money < 0 ? 35 : 0) + (p.roomId ? 3 : 0));
    p.morale += (want - p.morale) * Math.min(1, h / 40);
  }
}

function autoTrade(s: GameState, d: Derived) {
  for (const r of TRADABLE) {
    const a = s.autoTrade[r];
    if (!a) continue;
    if (a.buyBelow !== null && s.res[r] < a.buyBelow) buy(s, r, Math.min(60 + d.cons[r] / 12, a.buyBelow - s.res[r] + 5));
    else if (a.sellAbove !== null && s.res[r] > a.sellAbove) sell(s, r, s.res[r] - a.sellAbove);
  }
}

function movePrices(s: GameState) {
  for (const [r, base] of Object.entries(BASE_PRICE)) {
    const p = s.prices[r] * (1 + (Math.random() - 0.5) * 0.1);
    s.prices[r] = clamp(p + (base - p) * 0.12, base * 0.55, base * 1.8);
    const h = s.priceHistory[r];
    h.push(Math.round(s.prices[r] * 100) / 100);
    if (h.length > 60) h.shift();
  }
}

function sample(s: GameState, d: Derived) {
  s.history.push({
    t: s.time, r: Object.fromEntries(RES_IDS.map((r) => [r, Math.round(s.res[r])])) as Record<ResId, number>,
    pop: s.residents, staff: s.staff.length, stab: Math.round(s.stability), satis: Math.round(s.satisfaction), net: Math.round(d.net),
  });
  if (s.history.length > 360) s.history.shift();
}

function newDay(s: GameState) {
  s.candidates = makeCandidates(Math.min(20, dayOf(s.time) * 0.4));
  s.candidatesAt = s.time;
}

function objectives(s: GameState, d: Derived) {
  const o = OBJECTIVES[s.objective];
  if (!o || o.now(s, d) < o.goal) return;
  s.objective++;
  for (const [r, v] of Object.entries(o.reward) as [ResId, number][]) { if (r === 'money') money(s, v, 'reward'); else s.res[r] += v; }
  log(s, `목표 달성: ${o.title}`, 'good');
}

