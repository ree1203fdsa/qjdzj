import type { FacCat, FacId, FacilityDef } from '../types';

export const CAT_NAME: Record<FacCat, string> = { basic: '기본', production: '생산', special: '전문', advanced: '고급' };

/** 생산·소비·유지비는 모두 레벨 1, 효율 100% 기준 하루치 값이다. */
const list: FacilityDef[] = [
  { id: 'command', name: '지휘실', cat: 'basic', desc: '정부 지원금을 받고 벙커 질서를 잡는다. 비상 급기구와 관정이 딸려 있어 물과 산소도 조금 나온다.',
    cost: 9000, hours: 10, size: 1, upkeep: 80, produce: { money: 1800, water: 10, oxygen: 10, rp: 2 }, consume: { power: 10 }, stats: { stability: 8 }, jobs: ['manager'], unique: true },
  { id: 'generator', name: '발전실', cat: 'basic', desc: '벙커 전체에 전기를 보낸다. 냉각수가 끊기면 출력이 떨어진다.',
    cost: 4200, mats: { iron: 10 }, hours: 6, size: 1, upkeep: 90, produce: { power: 130 }, consume: { water: 5 }, cap: { power: 150 }, jobs: ['engineer', 'mechanic'] },
  { id: 'foodStore', name: '식량 창고', cat: 'basic', desc: '식량을 더 많이 보관한다. 창고가 가득 차면 남는 수확물은 버려진다.',
    cost: 2400, hours: 4, size: 1, upkeep: 25, consume: { power: 5 }, cap: { food: 350 }, jobs: ['cook', 'manager'] },
  { id: 'waterTank', name: '물 저장소', cat: 'basic', desc: '정수한 물을 모아 두는 저수조. 단수에 버틸 시간을 벌어 준다.',
    cost: 2400, hours: 4, size: 1, upkeep: 25, consume: { power: 3 }, cap: { water: 350 }, jobs: ['mechanic'] },
  { id: 'dorm', name: '침실', cat: 'basic', desc: '거주민과 직원이 잠을 자는 곳. 자리가 있어야 새 입주자가 들어온다.',
    cost: 3200, hours: 5, size: 1, upkeep: 40, consume: { power: 8 }, stats: { housing: 16 }, jobs: ['manager'] },
  { id: 'canteen', name: '식당', cat: 'basic', desc: '따뜻한 끼니를 제공해 만족도를 올리고 식량 낭비를 줄인다.',
    cost: 3600, hours: 5, size: 1, upkeep: 55, consume: { power: 10, water: 4 }, stats: { meals: 30 }, jobs: ['cook'] },
  { id: 'toilet', name: '화장실', cat: 'basic', desc: '위생을 책임진다. 부족하면 불만이 쌓이고 전염병이 돌기 쉽다.',
    cost: 2000, hours: 3, size: 1, upkeep: 25, consume: { power: 3, water: 6 }, stats: { hygiene: 28 }, jobs: ['mechanic'] },
  { id: 'medbay', name: '의료실', cat: 'basic', desc: '다친 직원의 회복을 앞당기고 전염병 확산을 막는다.',
    cost: 5200, hours: 7, size: 1, upkeep: 90, consume: { power: 14, water: 3 }, stats: { medical: 26 }, jobs: ['doctor'] },

  { id: 'hydro', name: '수경재배 농장', cat: 'production', desc: '양액 선반에서 채소와 감자를 기른다. 산소도 조금 나온다.',
    cost: 4600, hours: 6, size: 1, upkeep: 55, produce: { food: 34, oxygen: 6 }, consume: { power: 20, water: 12 }, jobs: ['farmer'] },
  { id: 'foodProc', name: '식품 가공실', cat: 'production', desc: '수확물을 보존식으로 만들어 판다. 모든 농장의 수확량도 함께 늘어난다.',
    cost: 8200, mats: { iron: 20, copper: 10 }, hours: 8, size: 1, upkeep: 110, produce: { money: 1050 }, consume: { power: 22, water: 6, food: 14 }, cap: { food: 80 }, stats: { farmBoost: 0.15 }, jobs: ['cook', 'farmer'] },
  { id: 'purifier', name: '정수 시설', cat: 'production', desc: '지하수를 끌어올려 걸러 낸다. 농장과 발전실이 모두 이 물을 쓴다.',
    cost: 4300, mats: { iron: 10 }, hours: 6, size: 1, upkeep: 60, produce: { water: 85 }, consume: { power: 18 }, cap: { water: 60 }, jobs: ['engineer', 'mechanic'] },
  { id: 'oxygen', name: '산소 생산실', cat: 'production', desc: '물을 전기분해해 산소를 만든다. 사람이 늘면 가장 먼저 모자란다.',
    cost: 4300, mats: { copper: 8 }, hours: 6, size: 1, upkeep: 60, produce: { oxygen: 60 }, consume: { power: 20, water: 6 }, cap: { oxygen: 140 }, jobs: ['engineer', 'scientist'] },
  { id: 'recycler', name: '자원 재활용실', cat: 'production', desc: '폐기물에서 철과 구리를 뽑고 쓸 만한 부품을 골라낸다.',
    cost: 6000, hours: 8, size: 1, upkeep: 80, produce: { iron: 16, copper: 11, parts: 4 }, consume: { power: 24 }, cap: { iron: 150, copper: 150, parts: 100 }, jobs: ['mechanic', 'engineer'] },

  { id: 'lab', name: '연구소', cat: 'special', desc: '연구 포인트를 쌓고 기술을 개발한다. 연구소가 많고 효율이 높을수록 빨리 끝난다.',
    cost: 8000, mats: { copper: 20 }, hours: 10, size: 1, upkeep: 140, produce: { rp: 24 }, consume: { power: 28 }, stats: { lab: 1 }, jobs: ['scientist'] },
  { id: 'server', name: '서버실', cat: 'special', desc: '외부 기업의 자료를 보관해 주고 돈을 받는다. 전기와 냉각수를 많이 먹는다.',
    cost: 15000, mats: { copper: 60, parts: 20 }, hours: 12, size: 1, upkeep: 200, produce: { money: 2900 }, consume: { power: 58, water: 10 }, jobs: ['engineer', 'scientist'] },
  { id: 'comms', name: '통신실', cat: 'special', desc: '바깥과 연락해 입주 희망자를 모으고 더 좋은 값에 자원을 거래한다.',
    cost: 9500, mats: { copper: 40, parts: 10 }, hours: 9, size: 1, upkeep: 120, consume: { power: 22 }, stats: { trade: 0.08, arrival: 0.35 }, jobs: ['manager', 'engineer'] },
  { id: 'training', name: '훈련실', cat: 'special', desc: '근무하는 직원들이 경험을 더 빨리 쌓는다.',
    cost: 7200, mats: { iron: 30 }, hours: 8, size: 1, upkeep: 90, consume: { power: 12 }, stats: { training: 0.6, security: 5 }, jobs: ['guard', 'manager'] },
  { id: 'security', name: '보안실', cat: 'special', desc: '침입과 소란을 막는다. 경비원이 있어야 제 몫을 한다.',
    cost: 7000, mats: { iron: 30, parts: 5 }, hours: 8, size: 1, upkeep: 110, consume: { power: 16 }, stats: { security: 24, stability: 2 }, jobs: ['guard'] },
  { id: 'control', name: '관제실', cat: 'special', desc: '설비를 원격으로 감시해 사고를 미리 막고 시설이 낡는 속도를 늦춘다.',
    cost: 14000, mats: { copper: 60, parts: 25 }, hours: 12, size: 1, upkeep: 180, consume: { power: 30 }, stats: { watch: 0.16, security: 6 }, jobs: ['engineer', 'manager'] },

  { id: 'bigPlant', name: '대형 발전소', cat: 'advanced', desc: '두 칸을 차지하는 원자로. 발전실 여섯 개 몫을 해낸다.',
    cost: 42000, mats: { iron: 200, copper: 120, parts: 50 }, hours: 24, size: 2, upkeep: 620, produce: { power: 820 }, consume: { water: 36 }, cap: { power: 900 }, jobs: ['engineer', 'mechanic'] },
  { id: 'medCenter', name: '첨단 의료센터', cat: 'advanced', desc: '수술실과 격리 병동을 갖춘 병원. 외부 환자를 받아 수익도 낸다.',
    cost: 38000, mats: { iron: 100, copper: 120, parts: 60 }, hours: 22, size: 2, upkeep: 560, produce: { money: 3600 }, consume: { power: 75, water: 18 }, stats: { medical: 150 }, jobs: ['doctor', 'scientist'] },
  { id: 'robots', name: '로봇 관리실', cat: 'advanced', desc: '정비 로봇이 낡은 시설을 스스로 고치고 전 직원의 일손을 덜어 준다.',
    cost: 34000, mats: { iron: 120, copper: 100, parts: 90 }, hours: 20, size: 1, upkeep: 380, consume: { power: 80, parts: 2 }, stats: { repair: 40, staffBoost: 0.06 }, jobs: ['mechanic', 'engineer'] },
  { id: 'greenhouse', name: '지하 온실', cat: 'advanced', desc: '인공 태양 아래 과수와 곡물을 기른다. 산소까지 넉넉히 나온다.',
    cost: 36000, mats: { iron: 140, copper: 60, parts: 30 }, hours: 22, size: 2, upkeep: 420, produce: { food: 220, oxygen: 90 }, consume: { power: 95, water: 58 }, jobs: ['farmer', 'scientist'] },
  { id: 'nexus', name: '중앙 통제 센터', cat: 'advanced', desc: '모든 층을 한곳에서 지휘한다. 전체 시설의 효율이 올라간다.',
    cost: 120000, mats: { iron: 300, copper: 300, parts: 200 }, hours: 36, size: 2, upkeep: 1400, consume: { power: 180 }, stats: { allBoost: 0.1, stability: 12, security: 20 }, jobs: ['manager', 'scientist'], unique: true },
];

export const FACILITIES = Object.fromEntries(list.map((f) => [f.id, f])) as Record<FacId, FacilityDef>;
export const FACILITY_LIST = list;

export const MAX_FLOORS = 30;
export const SLOTS = 6;
export const MAX_LEVEL = 10;

export const prodMul = (lv: number) => 1.28 ** (lv - 1);
export const consMul = (lv: number) => 1.2 ** (lv - 1);
export const statMul = (lv: number) => 1 + 0.42 * (lv - 1);
export const staffSlots = (size: number, lv: number) => size + Math.floor((lv - 1) / 3);
export const ROOM_LOOK = ['노출 콘크리트', '보강 패널', '정밀 설비', '최신 설비'];
export const lookTier = (lv: number) => (lv >= 10 ? 3 : lv >= 7 ? 2 : lv >= 4 ? 1 : 0);
