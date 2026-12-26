import { FACILITIES } from '../data/facilities';
import { josa } from './util';
import { techSum, type Derived } from './derive';
import type { ActiveEvent, EventId, GameState, JobId, ResMap, Room } from '../types';
import { DAY, addMod, allRooms, canAfford, clamp, hasEvent, heads, log, money, pay, pick, roomById, running, uid } from './util';

export interface EvCtx { s: GameState; d: Derived; ev: ActiveEvent; room?: Room; place: string }
export interface Choice {
  label: string; detail: string;
  cost?: (c: EvCtx) => ResMap;
  chance: (c: EvCtx) => number;
  ok: (c: EvCtx) => string;
  fail?: (c: EvCtx) => string;
}
export interface EventDef {
  id: EventId; name: string; severity: 1 | 2 | 3; hours: number;
  /** 하루 발생 확률의 기본값. 0이면 지금은 일어나지 않는다. */
  risk: (s: GameState, d: Derived) => number;
  target?: (s: GameState) => Room | undefined;
  brief: (c: EvCtx) => string;
  /** 해결 전까지 매시간 일어나는 일 */
  hourly?: (c: EvCtx) => void;
  start?: (c: EvCtx) => void;
  choices: Choice[];
  expire: (c: EvCtx) => string;
}

const of = (s: GameState, ids?: string[]) => allRooms(s).filter((r) => running(r) && r.enabled && (!ids || ids.includes(r.fac!)));
const crew = (s: GameState, job: JobId) => s.staff.filter((p) => p.job === job && p.status !== 'hurt' && p.status !== 'strike');
/** 해당 직군의 인원과 숙련도로 정해지는 성공률 보정(0~0.35) */
const help = (s: GameState, job: JobId) => Math.min(0.35, crew(s, job).reduce((a, p) => a + 0.06 + p.skill / 700, 0));
const hit = (c: EvCtx, v: number) => { if (c.room) c.room.condition = clamp(c.room.condition - v * c.d.damage, 5, 100); };
const sat = (c: EvCtx, v: number, label: string, hours = 36) => addMod(c.s, 'satis', v, hours, label);
const moneyOf = (c: EvCtx, base: number) => Math.round((base * (1 + heads(c.s) / 40) * (1 + (c.room?.level ?? 1) * 0.15)) / 10) * 10;
const hurt = (c: EvCtx, n: number, hours: number) => {
  const pool = c.s.staff.filter((p) => p.status !== 'hurt').sort(() => Math.random() - 0.5).slice(0, n);
  for (const p of pool) { p.status = 'hurt'; p.hurtUntil = c.s.time + hours * 60; }
  return pool.map((p) => p.name).join(', ');
};
const lose = (c: EvCtx, n: number) => { const v = Math.min(c.s.residents, Math.ceil(n)); c.s.residents -= v; return v; };

export const EVENTS: Record<EventId, EventDef> = {
  blackout: {
    id: 'blackout', name: '정전', severity: 2, hours: 14,
    risk: (s, d) => (d.cons.power > d.prod.power * 0.92 ? 0.22 : 0.05) + (s.res.power < 40 ? 0.15 : 0),
    start: (c) => addMod(c.s, 'power', -0.6, 14, '정전'),
    brief: () => '주 배전반 차단기가 내려갔다. 비상등만 켜진 채 발전량의 절반 이상이 새어 나가고 있다.',
    choices: [
      { label: '기술자를 배전반으로 보낸다', detail: '성공하면 바로 복구된다. 실패하면 감전 사고가 난다.', chance: ({ s }) => 0.5 + help(s, 'engineer'),
        ok: (c) => { clear(c, '정전'); return '차단기를 갈아 끼우자 전 층에 불이 돌아왔다.'; },
        fail: (c) => `${hurt(c, 1, 30) || '담당 직원'} 감전. 복구는 실패했고 정전이 이어진다.` },
      { label: '예비 차단기로 교체한다', detail: '부품을 쓰는 대신 확실하다.', cost: () => ({ parts: 12, copper: 15 }), chance: () => 1,
        ok: (c) => { clear(c, '정전'); return '예비 차단기로 갈아 전력을 되찾았다.'; } },
      { label: '비필수 구역 전기를 끊는다', detail: '돈은 안 들지만 이틀간 불만이 쌓인다.', chance: () => 1,
        ok: (c) => { clear(c, '정전'); addMod(c.s, 'power', -0.15, 30, '제한 송전'); sat(c, -9, '제한 송전', 48); return '생활 구역을 어둡게 하고 생산 시설부터 살렸다.'; } },
    ],
    expire: (c) => { sat(c, -10, '방치된 정전'); return '정전을 방치한 끝에 과열된 배전반이 저절로 식었다. 거주민의 불신이 커졌다.'; },
  },
  pipe: {
    id: 'pipe', name: '수도관 고장', severity: 2, hours: 16,
    risk: (s, d) => 0.05 + Math.max(0, 80 - d.avgCond) * 0.003 + (of(s, ['purifier']).length ? 0.02 : 0),
    target: (s) => pick(of(s, ['purifier', 'waterTank', 'toilet', 'canteen', 'hydro', 'dorm'])),
    brief: (c) => `${c.place} 배관이 터졌다. 시간마다 물이 쏟아져 나간다.`,
    hourly: ({ s }) => { s.res.water = Math.max(0, s.res.water - Math.max(4, s.res.water * 0.05)); },
    choices: [
      { label: '정비사가 잠수해 용접한다', detail: '성공하면 비용 없이 끝난다.', chance: ({ s }) => 0.45 + help(s, 'mechanic'),
        ok: () => '새던 이음매를 막았다. 배수 펌프가 바닥을 말리는 중이다.',
        fail: (c) => { hit(c, 25); return `용접이 터지면서 ${c.place} 설비까지 물에 잠겼다.`; } },
      { label: '구간을 통째로 교체한다', detail: '철과 돈이 들지만 새 배관이라 상태도 좋아진다.', cost: (c) => ({ money: moneyOf(c, 1200), iron: 25 }), chance: () => 1,
        ok: (c) => { if (c.room) c.room.condition = 100; return '낡은 구간을 전부 걷어 내고 새 관을 물렸다.'; } },
      { label: '밸브를 잠그고 하루 단수한다', detail: '하루 동안 물 생산이 40% 줄고 불만이 생긴다.', chance: () => 1,
        ok: (c) => { addMod(c.s, 'water', -0.4, 24, '단수'); sat(c, -6, '단수', 24); return '본관을 잠갔다. 하루는 받아 둔 물로 버텨야 한다.'; } },
    ],
    expire: (c) => { hit(c, 35); return `${c.place}이(가) 침수된 뒤에야 물이 멎었다.`; },
  },
  famine: {
    id: 'famine', name: '식량 부족', severity: 2, hours: 20,
    risk: (s, d) => { const days = s.res.food / Math.max(1, d.cons.food); return d.prod.food >= d.cons.food || days > 3 ? 0 : days < 1 ? 1.5 : 0.7; },
    brief: ({ s, d }) => `창고에 ${Math.floor(s.res.food)}인분 남았다. 지금 속도라면 ${Math.max(0, s.res.food / Math.max(1, d.cons.food)).toFixed(1)}일 치다. 배식 줄에서 고성이 오간다.`,
    choices: [
      { label: '긴급 구호 식량을 사들인다', detail: '시세의 두 배지만 즉시 들어온다.', cost: ({ s }) => ({ money: heads(s) * 95 }), chance: () => 1,
        ok: ({ s }) => { s.res.food += heads(s) * 3; return '화물 승강기로 사흘 치 식량이 내려왔다.'; } },
      { label: '배급량을 줄인다', detail: '사흘간 만족도가 크게 떨어진다. 배급 정책이 절약으로 바뀐다.', chance: () => 1,
        ok: (c) => { c.s.ration = 'low'; sat(c, -8, '배급 축소', 60); return '하루 두 끼로 줄였다. 불평은 나오지만 버틸 시간은 벌었다.'; } },
      { label: '지상에 수색대를 보낸다', detail: '성공하면 식량을 공짜로 얻는다. 실패하면 부상자가 나온다.', chance: ({ s }) => 0.4 + help(s, 'guard'),
        ok: ({ s }) => { const v = 40 + heads(s) * 2; s.res.food += v; return `무너진 마트 지하에서 통조림 ${v}인분을 찾아왔다.`; },
        fail: (c) => `수색대가 빈손으로 돌아왔다. ${hurt(c, 2, 48) || '대원'} 부상.` },
    ],
    expire: (c) => { sat(c, -14, '굶주림', 48); const n = lose(c, c.s.residents * 0.08); return `대책이 없다고 본 ${n}명이 벙커를 떠났다.`; },
  },
  genFault: {
    id: 'genFault', name: '발전기 고장', severity: 3, hours: 18,
    risk: (s) => (of(s, ['generator', 'bigPlant']).length ? 0.05 + of(s, ['generator', 'bigPlant']).filter((r) => r.condition < 60).length * 0.08 : 0),
    target: (s) => of(s, ['generator', 'bigPlant']).sort((a, b) => a.condition - b.condition)[0],
    brief: (c) => `${c.place} 회전축이 멎었다. 수리하기 전까지 이 발전기는 전기를 만들지 못한다.`,
    choices: [
      { label: '예비 부품으로 정식 수리한다', detail: '확실하게 고치고 상태를 되돌린다.', cost: (c) => ({ money: moneyOf(c, 900), parts: 10 + (c.room?.level ?? 1) * 2 }), chance: () => 1,
        ok: (c) => { if (c.room) c.room.condition = 95; return '베어링을 통째로 갈았다. 전보다 조용하게 돈다.'; } },
      { label: '기술자가 임시로 돌린다', detail: '비용은 없지만 실패하면 설비가 크게 상한다.', chance: ({ s }) => 0.4 + help(s, 'engineer'),
        ok: (c) => { hit(c, 10); return '축을 깎아 맞춰 억지로 돌렸다. 조만간 제대로 손봐야 한다.'; },
        fail: (c) => { hit(c, 40); return `무리하게 돌리다 축이 부러졌다. ${hurt(c, 1, 36) || '담당 직원'} 부상.`; } },
      { label: '외부 업체를 부른다', detail: '비싸지만 부품이 필요 없다.', cost: (c) => ({ money: moneyOf(c, 3200) }), chance: () => 1,
        ok: (c) => { if (c.room) c.room.condition = 100; return '출장 기사가 두 시간 만에 고치고 올라갔다.'; } },
    ],
    expire: (c) => { hit(c, 45); return '발전기가 과열로 심하게 망가진 채 안전장치가 풀렸다.'; },
  },
  fire: {
    id: 'fire', name: '시설 화재', severity: 3, hours: 8,
    risk: (s, d) => 0.035 + of(s).filter((r) => r.condition < 50).length * 0.03 + (d.stats.watch ? -0.01 : 0),
    target: (s) => pick(of(s).filter((r) => r.fac !== 'command')),
    brief: (c) => `${c.place}에서 불길이 올랐다. 연기가 환기구를 타고 번지는 중이다. 시간이 지날수록 시설이 망가진다.`,
    hourly: (c) => { hit(c, 7); c.s.res.oxygen = Math.max(0, c.s.res.oxygen - 5); },
    choices: [
      { label: '격벽을 닫고 산소를 뺀다', detail: '불은 확실히 꺼지지만 산소를 많이 잃고 시설이 상한다.', cost: () => ({ oxygen: 35 }), chance: () => 1,
        ok: (c) => { hit(c, 22); return '격벽 안의 공기를 빼내자 불이 스러졌다. 내부는 그을음투성이다.'; } },
      { label: '진압조를 들여보낸다', detail: '성공하면 피해가 거의 없다. 실패하면 여럿 다친다.', chance: ({ s }) => 0.45 + help(s, 'guard') + (s.drillUntil > s.time ? 0.15 : 0),
        ok: (c) => { hit(c, 5); return '진압조가 10분 만에 불을 잡았다.'; },
        fail: (c) => { hit(c, 40); return `불길에 밀려 물러났다. ${hurt(c, 2, 60) || '대원'} 화상.`; } },
      { label: '물을 퍼붓는다', detail: '물을 많이 쓴다. 전기 설비라면 추가 손상이 난다.', cost: () => ({ water: 60 }), chance: () => 0.85,
        ok: (c) => { hit(c, 14); return '소방 호스 네 줄로 불을 껐다. 바닥에 물이 흥건하다.'; },
        fail: (c) => { hit(c, 34); return '물이 닿은 배선에서 합선이 나 피해가 더 커졌다.'; } },
    ],
    expire: (c) => { hit(c, 60); return `${c.place}은(는) 뼈대만 남고 다 탔다.`; },
  },
  epidemic: {
    id: 'epidemic', name: '전염병', severity: 3, hours: 24,
    risk: (s, d) => Math.max(0, (0.025 + (1 - d.hygiene) * 0.12 + (1 - d.medical) * 0.04 + (heads(s) > 60 ? 0.02 : 0)) * (1 + techSum(s, 'disease'))),
    brief: ({ s }) => `기침과 고열 환자가 하룻밤 새 ${Math.max(2, Math.round(heads(s) * 0.12))}명으로 늘었다. 같은 환기구를 쓰는 구역이다.`,
    hourly: ({ s }) => { s.health = Math.max(10, s.health - 1.1); },
    choices: [
      { label: '환자를 격리하고 치료한다', detail: '의사와 의료 시설이 많을수록 잘 듣는다.', cost: ({ s }) => ({ money: heads(s) * 30 }), chance: ({ s, d }) => 0.35 + help(s, 'doctor') + d.medical * 0.3,
        ok: ({ s }) => { s.health = Math.min(100, s.health + 12); return '격리 병상이 차례로 비었다. 새 환자도 나오지 않는다.'; },
        fail: (c) => { const n = lose(c, c.s.residents * 0.05); c.s.health = Math.max(10, c.s.health - 15); return `격리가 늦었다. ${n}명이 숨지고 증상이 번졌다.`; } },
      { label: '외부에서 백신을 들여온다', detail: '가장 비싸지만 확실하다.', cost: ({ s }) => ({ money: 2000 + heads(s) * 110 }), chance: () => 1,
        ok: ({ s }) => { s.health = Math.min(100, s.health + 20); return '냉장 상자로 내려온 백신을 전원에게 놓았다.'; } },
      { label: '전 구역 이동을 금지한다', detail: '이틀간 모든 시설 효율이 25% 떨어진다.', chance: () => 1,
        ok: (c) => { addMod(c.s, 'all', -0.25, 48, '이동 금지'); sat(c, -5, '이동 금지', 48); return '복도를 비웠다. 답답하지만 확산은 멈췄다.'; } },
    ],
    expire: (c) => { const n = lose(c, c.s.residents * 0.1); c.s.health = Math.max(10, c.s.health - 25); return `손쓰지 못한 사이 ${n}명이 목숨을 잃었다.`; },
  },
  strike: {
    id: 'strike', name: '직원 파업', severity: 2, hours: 24,
    risk: (s) => { if (s.staff.length < 4) return 0; const m = s.staff.reduce((a, p) => a + p.morale, 0) / s.staff.length; return m < 55 ? (55 - m) * 0.02 + (s.res.money < 0 ? 0.2 : 0) : 0; },
    start: ({ s }) => { for (const p of s.staff) if (p.job !== 'manager' && p.status !== 'hurt') p.status = 'strike'; },
    brief: ({ s }) => `관리자를 뺀 ${s.staff.filter((p) => p.status === 'strike').length}명이 식당에 모여 작업복을 벗어 던졌다. 급여와 휴식을 두고 협상하자고 한다.`,
    choices: [
      { label: '급여를 10% 올린다', detail: '급여는 계속 오른 채로 간다. 사기가 크게 회복된다.', chance: () => 1,
        ok: (c) => { back(c); for (const p of c.s.staff) { p.salary = Math.round(p.salary * 1.1); p.morale = clamp(p.morale + 28); } return '새 급여표에 서명하고 전원이 자리로 돌아갔다.'; } },
      { label: '상여금으로 달랜다', detail: '이틀 치 급여를 한 번에 준다.', cost: ({ s }) => ({ money: s.staff.reduce((a, p) => a + p.salary * 2, 0) }), chance: () => 0.9,
        ok: (c) => { back(c); for (const p of c.s.staff) p.morale = clamp(p.morale + 18); return '봉투를 받아 든 직원들이 하나둘 작업복을 챙겼다.'; },
        fail: (c) => { back(c); for (const p of c.s.staff) p.morale = clamp(p.morale + 4); return '돈은 받았지만 표정은 풀리지 않았다. 마지못해 복귀했다.'; } },
      { label: '관리자가 설득한다', detail: '비용이 없다. 실패하면 일부가 떠난다.', chance: ({ s }) => 0.3 + help(s, 'manager') + s.satisfaction / 400,
        ok: (c) => { back(c); for (const p of c.s.staff) p.morale = clamp(p.morale + 12); return '새벽까지 이어진 대화 끝에 합의했다.'; },
        fail: (c) => { back(c); return quit(c); } },
    ],
    expire: (c) => { back(c); return quit(c); },
  },
  equipFault: {
    id: 'equipFault', name: '장비 고장', severity: 1, hours: 20,
    risk: (s, d) => 0.07 + Math.max(0, 85 - d.avgCond) * 0.004 + of(s).length * 0.002,
    target: (s) => of(s).filter((r) => !['command', 'generator', 'bigPlant'].includes(r.fac!)).sort((a, b) => a.condition - b.condition + (Math.random() - 0.5) * 50)[0],
    brief: (c) => `${c.place} 주 장비가 멈췄다. 고칠 때까지 이 시설은 돌아가지 않는다.`,
    choices: [
      { label: '부품을 갈아 끼운다', detail: '확실하다.', cost: () => ({ parts: 6 }), chance: () => 1,
        ok: (c) => { if (c.room) c.room.condition = clamp(c.room.condition + 20); return '새 부품이 들어가자 바로 돌아간다.'; } },
      { label: '다른 기계에서 떼어 온다', detail: '부품이 안 들지만 이 시설 상태가 나빠진다.', chance: ({ s }) => 0.55 + help(s, 'mechanic'),
        ok: (c) => { hit(c, 8); return '창고의 고물에서 맞는 기판을 찾아 살려 냈다.'; },
        fail: (c) => { hit(c, 28); return '규격이 맞지 않아 기판까지 태워 먹었다.'; } },
      { label: '원인을 분석한다', detail: '성공하면 고장을 고치고 연구 포인트를 얻는다.', cost: (c) => ({ money: moneyOf(c, 350) }), chance: ({ s }) => 0.45 + help(s, 'scientist'),
        ok: ({ s }) => { s.res.rp += 15; return '설계 결함을 찾아 보고서로 남겼다. 연구 포인트 15를 얻었다.'; },
        fail: (c) => { hit(c, 15); return '원인은 못 찾고 시간만 썼다. 결국 두드려서 켰다.'; } },
    ],
    expire: (c) => { hit(c, 30); return `${c.place} 직원들이 손으로 어찌어찌 다시 켰다. 상태는 엉망이다.`; },
  },
  intruder: {
    id: 'intruder', name: '외부인 침입', severity: 2, hours: 10,
    risk: (s, d) => (s.time < 4 * 1440 ? 0 : 0.14 * (1 - d.secIndex / 110)),
    brief: () => '환기구 덮개가 뜯긴 채 발견됐다. 창고 쪽에서 낯선 발소리가 난다.',
    hourly: ({ s }) => { s.res.food = Math.max(0, s.res.food - 4); s.res.parts = Math.max(0, s.res.parts - 1); },
    choices: [
      { label: '경비원이 제압한다', detail: '보안 지수와 경비원 실력에 달렸다.', chance: ({ s, d }) => 0.25 + help(s, 'guard') + d.secIndex / 300,
        ok: ({ s }) => { s.res.parts += 8; return '셋을 붙잡아 지상으로 돌려보냈다. 가방에서 부품 8개가 나왔다.'; },
        fail: (c) => { const v = Math.min(c.s.res.money * 0.08, 20000); if (v > 0) money(c.s, -v, 'eventOut'); return `놓쳤다. 금고에서 ${Math.round(v).toLocaleString()}원이 사라졌고 ${hurt(c, 1, 40) || '경비 담당'} 부상.`; } },
      { label: '협상해서 내보낸다', detail: '식량을 쥐여 주고 돌려보낸다.', cost: () => ({ food: 45 }), chance: () => 1,
        ok: () => '식량 자루를 받아 든 침입자들이 조용히 물러갔다.' },
      { label: '거주민으로 받아들인다', detail: '침실 자리가 있어야 한다. 기존 거주민은 불안해한다.', chance: ({ d }) => (d.stats.housing - d.heads >= 3 ? 0.75 : 0),
        ok: (c) => { c.s.residents += 3; sat(c, -4, '낯선 이웃', 48); return '갈 곳 없던 세 사람이 벙커 식구가 됐다.'; },
        fail: (c) => { sat(c, -8, '도난 소동', 36); c.s.res.food = Math.max(0, c.s.res.food - 40); return '밤사이 식량을 챙겨 달아났다.'; } },
    ],
    expire: ({ s }) => { s.res.food *= 0.8; s.res.parts *= 0.7; return '침입자들이 창고를 털고 유유히 빠져나갔다.'; },
  },
  refugees: {
    id: 'refugees', name: '이주민 행렬', severity: 1, hours: 12,
    risk: (s, d) => (s.time < 3 * 1440 || s.access === 'lockdown' ? 0 : 0.07 + d.stats.arrival * 0.05),
    brief: ({ s }) => `입구 카메라에 ${4 + Math.floor(heads(s) / 12)}명이 잡혔다. 아이도 둘 섞여 있다. 들여보내 달라고 한다.`,
    choices: [
      { label: '모두 받아들인다', detail: '침실 자리가 넉넉해야 한다.', chance: ({ s, d }) => (d.stats.housing - d.heads >= 4 + Math.floor(heads(s) / 12) ? 1 : 0),
        ok: (c) => { const n = 4 + Math.floor(heads(c.s) / 12); c.s.residents += n; sat(c, 4, '이웃을 구한 일', 36); return `${n}명이 새로 입주했다.`; },
        fail: (c) => { sat(c, -4, '돌려보낸 이주민', 24); return '잠잘 자리가 없어 결국 돌려보내야 했다.'; } },
      { label: '기술이 있는 사람만 뽑는다', detail: '숙련 지원자 셋이 채용 명단에 오른다.', chance: () => 1,
        ok: (c) => { c.s.candidates.slice(0, 3).forEach((p) => { p.skill = Math.min(95, p.skill + 25); }); sat(c, -3, '이주민 선별', 24); return '명단에 실력자 셋이 올랐다. 직원 관리에서 채용할 수 있다.'; } },
      { label: '물자만 나눠 주고 보낸다', detail: '평판이 올라 이틀간 입주 신청이 늘어난다.', cost: () => ({ food: 25, water: 25 }), chance: () => 1,
        ok: (c) => { addMod(c.s, 'arrival', 0.5, 48, '좋은 소문'); return '고맙다는 말과 함께 떠났다. 소문이 퍼지는 중이다.'; } },
    ],
    expire: (c) => { sat(c, -3, '외면한 이주민', 24); return '기다리다 지친 행렬이 다른 곳으로 떠났다.'; },
  },
  trader: {
    id: 'trader', name: '떠돌이 상단', severity: 1, hours: 12,
    risk: (s) => (s.time < 2 * 1440 ? 0 : 0.09),
    brief: () => '장갑 트럭 두 대가 입구에 섰다. 상단 주인이 오늘 하루만 특별한 값에 거래하자고 한다.',
    choices: [
      { label: '자재 꾸러미를 산다', detail: '철 80, 구리 60, 부품 25. 시세의 절반 값이다.', cost: () => ({ money: 5000 }), chance: () => 1,
        ok: ({ s }) => { s.res.iron += 80; s.res.copper += 60; s.res.parts += 25; return '자재 상자가 화물 승강기를 가득 채웠다.'; } },
      { label: '남는 식량을 판다', detail: '식량 60인분을 시세보다 훨씬 비싸게 판다.', cost: () => ({ food: 60 }), chance: () => 1,
        ok: ({ s }) => { money(s, 2000, 'eventIn'); return '신선한 채소를 본 상인이 2,000원을 선뜻 내놓았다.'; } },
      { label: '설계도 한 장을 건다', detail: '반반 확률의 도박. 성공하면 연구 포인트 60을 얻는다.', cost: () => ({ money: 2500 }), chance: () => 0.5,
        ok: ({ s }) => { s.res.rp += 60; return '진품이다. 연구 포인트 60을 얻었다.'; },
        fail: () => '펼쳐 보니 세탁기 설명서였다.' },
    ],
    expire: () => '상단은 해가 지기 전에 떠났다.',
  },
  collapse: {
    id: 'collapse', name: '암반 균열', severity: 3, hours: 14,
    risk: (s) => (s.floors.length < 3 ? 0 : 0.015 + s.floors.length * 0.003),
    target: (s) => pick(of(s).filter((r) => r.floor >= 2 && r.fac !== 'command')),
    brief: (c) => `${c.place} 천장에 금이 갔다. 돌가루가 떨어지고 지지대가 휘어 있다.`,
    hourly: (c) => hit(c, 3),
    choices: [
      { label: '철골로 받친다', detail: '확실하다.', cost: (c) => ({ iron: 40 + (c.room?.floor ?? 1) * 4 }), chance: () => 1,
        ok: () => '철골이 자리를 잡자 삐걱대던 소리가 멎었다.' },
      { label: '충전재를 주입한다', detail: '돈이 들지만 상태까지 좋아진다.', cost: (c) => ({ money: moneyOf(c, 2400) }), chance: () => 0.9,
        ok: (c) => { if (c.room) c.room.condition = clamp(c.room.condition + 25); return '틈이 메워지고 벽이 단단해졌다.'; },
        fail: (c) => { hit(c, 25); return '충전재가 굳기 전에 일부가 무너졌다.'; } },
      { label: '대피시키고 지켜본다', detail: '운에 맡긴다. 무너지면 피해가 크다.', chance: () => 0.4,
        ok: () => '다행히 균열이 거기서 멈췄다.',
        fail: (c) => { hit(c, 55); return `${c.place} 천장 일부가 내려앉았다. 사람은 없었다.`; } },
    ],
    expire: (c) => { hit(c, 60); return `${c.place}이(가) 반쯤 매몰됐다. ${hurt(c, 1, 60) || '직원'} 부상.`; },
  },
};

function clear(c: EvCtx, label: string) { c.s.mods = c.s.mods.filter((m) => m.label !== label); }
function back(c: EvCtx) { for (const p of c.s.staff) if (p.status === 'strike') p.status = p.roomId ? 'work' : 'idle'; }
function quit(c: EvCtx) {
  const gone = c.s.staff.filter((p) => p.job !== 'manager').sort((a, b) => a.morale - b.morale).slice(0, Math.max(1, Math.floor(c.s.staff.length * 0.15)));
  c.s.staff = c.s.staff.filter((p) => !gone.includes(p));
  for (const p of c.s.staff) p.morale = clamp(p.morale + 10);
  return `합의하지 못했다. ${gone.map((p) => p.name).join(', ')} 퇴사.`;
}

export function ctxOf(s: GameState, d: Derived, ev: ActiveEvent): EvCtx {
  const room = roomById(s, ev.roomId);
  return { s, d, ev, room, place: room?.fac ? `지하 ${room.floor}층 ${FACILITIES[room.fac].name}` : '벙커' };
}
export function triggerEvent(s: GameState, d: Derived, type: EventId): boolean {
  const def = EVENTS[type];
  if (hasEvent(s, type)) return false;
  const room = def.target?.(s);
  if (def.target && (!room || s.events.some((e) => e.roomId === room.id))) return false;
  const ev: ActiveEvent = { uid: uid(), type, roomId: room?.id ?? null, start: s.time, deadline: s.time + def.hours * 60 };
  s.events.push(ev);
  s.lastEventAt = s.time;
  const c = ctxOf(s, d, ev);
  def.start?.(c);
  log(s, `${def.name}${room ? `. ${c.place}` : ''}`, def.severity > 1 ? 'bad' : 'warn');
  return true;
}
/** 종류별 하루 발생 확률. 보안 화면의 위험 분석도 이 값을 그대로 쓴다. */
export const riskPerDay = (s: GameState, d: Derived, id: EventId) => {
  const v = Math.max(0, EVENTS[id].risk(s, d));
  return Math.min(0.95, ['trader', 'refugees', 'famine', 'strike'].includes(id) ? v : v * d.incident);
};
export function rollEvents(s: GameState, d: Derived, hours: number) {
  if (s.time < 1.5 * 1440 || s.events.length >= 2 || s.time - s.lastEventAt < DAY) return;
  for (const id of (Object.keys(EVENTS) as EventId[]).sort(() => Math.random() - 0.5)) {
    if (Math.random() < 1 - (1 - riskPerDay(s, d, id)) ** (hours / 24) && triggerEvent(s, d, id)) return;
  }
}
export const chanceOf = (c: EvCtx, ch: Choice) => clamp(ch.chance(c), 0, 1);
export function resolveEvent(s: GameState, d: Derived, evUid: string, idx: number): { good: boolean; text: string } | string {
  const ev = s.events.find((e) => e.uid === evUid);
  if (!ev) return '이미 끝난 사건입니다.';
  const def = EVENTS[ev.type], ch = def.choices[idx], c = ctxOf(s, d, ev);
  const cost = ch.cost?.(c) ?? {};
  if (!canAfford(s, cost)) return '자원이 모자랍니다.';
  const good = Math.random() < chanceOf(c, ch);
  pay(s, cost, 'eventOut');
  s.events = s.events.filter((e) => e !== ev);
  const text = fixJosa((good ? ch.ok : ch.fail ?? ch.ok)(c));
  s.eventLog.unshift({ type: ev.type, time: s.time, choice: ch.label, result: text, good });
  s.eventLog.length = Math.min(s.eventLog.length, 80);
  s.counters.resolved++;
  s.stability = clamp(s.stability + (good ? 2 : -5));
  log(s, text, good ? 'good' : 'bad');
  return { good, text };
}
export function expireEvents(s: GameState, d: Derived) {
  for (const ev of s.events.filter((e) => e.deadline <= s.time)) {
    s.events = s.events.filter((e) => e !== ev);
    const text = fixJosa(EVENTS[ev.type].expire(ctxOf(s, d, ev)));
    s.eventLog.unshift({ type: ev.type, time: s.time, choice: '대응하지 않음', result: text, good: false });
    s.stability = clamp(s.stability - 8);
    log(s, text, 'bad');
  }
}
/** '의료실이(가)'처럼 남은 병기 조사를 받침에 맞게 정리한다. */
function fixJosa(t: string) {
  return t.replace(/(\S)이\(가\)/g, (_, w) => josa(w, '이/가')).replace(/(\S)은\(는\)/g, (_, w) => josa(w, '은/는'));
}
