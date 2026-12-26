import { heads } from '../engine/util';
import type { Derived } from '../engine/derive';
import type { FacId, GameState, ResMap } from '../types';

export interface Objective { title: string; hint: string; reward: ResMap; now: (s: GameState, d: Derived) => number; goal: number }
const count = (s: GameState, id: FacId) => s.floors.flatMap((f) => f.rooms).filter((r) => r.fac === id && (r.state === 'active' || r.state === 'upgrading')).length;
const maxLv = (s: GameState) => Math.max(0, ...s.floors.flatMap((f) => f.rooms).map((r) => r.level));

export const OBJECTIVES: Objective[] = [
  { title: '정수 시설 짓기', hint: '빈 방을 누르고 생산 탭에서 고른다.', reward: { money: 2500 }, goal: 1, now: (s) => count(s, 'purifier') },
  { title: '수경재배 농장 짓기', hint: '비축 식량은 열흘이면 바닥난다.', reward: { money: 2500 }, goal: 1, now: (s) => count(s, 'hydro') },
  { title: '직원 4명을 시설에 배치', hint: '직원 관리에서 자동 배치를 눌러도 된다.', reward: { money: 1500 }, goal: 4, now: (s) => s.staff.filter((p) => p.roomId).length },
  { title: '산소 생산실 짓기', hint: '1층의 남은 암반을 굴착하면 방이 생긴다.', reward: { money: 3000 }, goal: 1, now: (s) => count(s, 'oxygen') },
  { title: '지하 2층 개방', hint: '시설 건설 메뉴에서 다음 층을 연다.', reward: { money: 5000, iron: 40 }, goal: 2, now: (s) => s.floors.length },
  { title: '화장실과 식당 갖추기', hint: '만족도가 오르면 입주 신청이 늘어난다.', reward: { money: 3500 }, goal: 2, now: (s) => Math.min(1, count(s, 'toilet')) + Math.min(1, count(s, 'canteen')) },
  { title: '거주 인원 25명', hint: '침실을 늘리거나 업그레이드한다.', reward: { money: 5000 }, goal: 25, now: (s) => heads(s) },
  { title: '연구소 짓기', hint: '과학자를 배치해야 제 속도가 난다.', reward: { rp: 25, copper: 30 }, goal: 1, now: (s) => count(s, 'lab') },
  { title: '첫 기술 완성', hint: '연구 개발에서 분야를 고른다.', reward: { money: 5000, rp: 20 }, goal: 1, now: (s) => s.techs.length },
  { title: '시설 하나를 레벨 3으로', hint: '방을 누르고 업그레이드한다.', reward: { money: 6000, parts: 15 }, goal: 3, now: (s) => maxLv(s) },
  { title: '하루 순이익 8,000원', hint: '서버실은 전기를 먹는 만큼 돈을 번다.', reward: { money: 8000 }, goal: 8000, now: (_, d) => Math.max(0, Math.round(d.net)) },
  { title: '보안 지수 80', hint: '보안실에 경비원을 배치한다.', reward: { money: 8000 }, goal: 80, now: (_, d) => Math.round(d.secIndex) },
  { title: '지하 5층 개방', hint: '더 깊이 가려면 암반 보강 연구가 필요하다.', reward: { money: 15000, parts: 40 }, goal: 5, now: (s) => s.floors.length },
  { title: '거주 인원 100명', hint: '산소와 물 수지를 먼저 확인한다.', reward: { money: 30000 }, goal: 100, now: (s) => heads(s) },
  { title: '고급 시설 하나 완공', hint: '3칸 중 이웃한 두 칸이 비어 있어야 한다.', reward: { money: 40000, rp: 200 }, goal: 1, now: (s) => count(s, 'bigPlant') + count(s, 'medCenter') + count(s, 'robots') + count(s, 'greenhouse') },
  { title: '지하 10층 개방', hint: '', reward: { money: 80000 }, goal: 10, now: (s) => s.floors.length },
  { title: '중앙 통제 센터 완공', hint: '보안 기술 4단계가 필요하다.', reward: { money: 200000, rp: 500 }, goal: 1, now: (s) => count(s, 'nexus') },
  { title: '레벨 10 시설 보유', hint: '초심도 공학 연구가 필요하다.', reward: { money: 400000 }, goal: 10, now: (s) => maxLv(s) },
  { title: '지하 30층 도달', hint: '', reward: { money: 5000000 }, goal: 30, now: (s) => s.floors.length },
];
