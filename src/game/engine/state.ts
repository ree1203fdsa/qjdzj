import { FACILITIES, SLOTS } from '../data/facilities';
import { BASE_PRICE, RES_IDS } from '../data/resources';
import { JOBS, JOB_IDS, randomName } from '../data/staff';
import type { FacId, Floor, GameState, JobId, ResId, Room, Staff } from '../types';
import { log, pick, rand, uid } from './util';

export const SAVE_VERSION = 1;
export const START_DATE = Date.UTC(2087, 2, 2, 6, 0);

export const makeRoom = (floor: number, slot: number, dug = false): Room => ({
  id: `${floor}-${slot}`, floor, slot, state: dug ? 'empty' : 'rock', size: 1, level: 0, condition: 100,
  hoursLeft: 0, hoursTotal: 0, enabled: true, spent: 0,
});
export const makeFloor = (n: number, dug: number[]): Floor => ({
  n, rooms: Array.from({ length: SLOTS }, (_, i) => makeRoom(n, i, dug.includes(i))),
});
export const salaryFor = (job: JobId, skill: number, level: number) => Math.round(JOBS[job].base * (0.7 + (skill / 100) * 0.8 + level * 0.1));
export function makeStaff(job: JobId = pick(JOB_IDS), quality = 0): Staff {
  const level = Math.random() < 0.25 ? 2 : 1;
  const skill = Math.round(rand(22, 58) + quality);
  return {
    id: uid(), name: randomName(), job, level, xp: 0, skill, salary: salaryFor(job, skill, level),
    energy: Math.round(rand(70, 100)), morale: 70, status: 'idle', roomId: null, hurtUntil: 0, look: Math.floor(Math.random() * 1000),
  };
}
export const makeCandidates = (quality = 0) => {
  const jobs = [...JOB_IDS].sort(() => Math.random() - 0.5);
  return Array.from({ length: 8 }, (_, i) => makeStaff(jobs[i % jobs.length], quality));
};

export function newGame(name: string): GameState {
  const f1 = makeFloor(1, [3, 4]);
  const put = (slot: number, fac: FacId) =>
    Object.assign(f1.rooms[slot], { state: 'active', fac, level: 1, condition: 96, spent: FACILITIES[fac].cost });
  put(0, 'command'); put(1, 'generator'); put(2, 'dorm');
  const crew = (['manager', 'engineer', 'mechanic', 'farmer'] as JobId[]).map((j) => makeStaff(j, 4));
  crew[0].roomId = '1-0'; crew[1].roomId = '1-1';
  crew[0].status = crew[1].status = 'work';
  const fill = (v: number) => Object.fromEntries(RES_IDS.map((r) => [r, v])) as Record<ResId, number>;
  const s: GameState = {
    version: SAVE_VERSION, id: uid(), name, time: 0, speed: 1, playSeconds: 0, savedAt: 0,
    res: { ...fill(0), money: 24000, power: 200, water: 170, food: 160, oxygen: 170, iron: 80, copper: 60, parts: 25, rp: 0 },
    supply: fill(1), floors: [f1], floorDig: null, staff: crew, candidates: makeCandidates(), candidatesAt: 0,
    residents: 8, arrivalAcc: 0, health: 95, satisfaction: 55, stability: 65, stabZeroHours: 0,
    techs: [], research: null, events: [], eventLog: [], lastEventAt: 0, mods: [],
    prices: { ...BASE_PRICE }, priceHistory: Object.fromEntries(Object.entries(BASE_PRICE).map(([k, v]) => [k, [v]])),
    autoTrade: {}, ration: 'normal', access: 'normal', drillUntil: 0, drillReadyAt: 0, loan: 0,
    ledger: [], history: [], log: [], growth: [{ t: 0, title: '벙커 가동', detail: `${name} 지하 1층에 첫 거주민 8명이 들어왔다.` }],
    objective: 0, counters: { built: 0, upgrades: 0, resolved: 0, hired: 0, traded: 0, techs: 0 }, over: false,
    settings: { pauseOnEvent: true, autosaveMin: 1, sound: true, reduceMotion: false },
  };
  log(s, '지휘실 가동. 비축분은 열흘 치다. 정수 시설부터 지어야 한다.');
  return s;
}
