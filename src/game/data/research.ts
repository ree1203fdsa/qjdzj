import type { FieldId, TechDef } from '../types';

export const FIELDS: { id: FieldId; name: string }[] = [
  { id: 'energy', name: '에너지 기술' }, { id: 'agri', name: '농업 기술' }, { id: 'medical', name: '의료 기술' },
  { id: 'auto', name: '자동화 기술' }, { id: 'security', name: '보안 기술' }, { id: 'build', name: '건설 기술' },
];

const RP = [25, 90, 260, 700, 1800];
const MONEY = [2000, 7000, 22000, 70000, 220000];
const DAYS = [0.6, 1.2, 2.2, 3.5, 5];
type Raw = Pick<TechDef, 'name' | 'desc' | 'fx' | 'unlocks'>;

const tree: Record<FieldId, Raw[]> = {
  energy: [
    { name: '터빈 정비 규격', desc: '발전량 +15%', fx: { powerProd: 0.15 } },
    { name: '소형 원자로', desc: '대형 발전소 건설 가능', fx: {}, unlocks: ['bigPlant'] },
    { name: '저전력 배선', desc: '전체 전력 소비 -12%', fx: { powerUse: -0.12 } },
    { name: '폐열 회수', desc: '발전량 +25%', fx: { powerProd: 0.25 } },
    { name: '초전도 축전', desc: '발전량 +35%, 전력 소비 -10%', fx: { powerProd: 0.35, powerUse: -0.1 } },
  ],
  agri: [
    { name: '양액 배합', desc: '식량 생산 +10%, 식품 가공실 건설 가능', fx: { foodProd: 0.1 }, unlocks: ['foodProc'] },
    { name: '물 순환 재배', desc: '전체 물 소비 -15%', fx: { waterUse: -0.15 } },
    { name: '인공 태양', desc: '지하 온실 건설 가능', fx: {}, unlocks: ['greenhouse'] },
    { name: '내한성 품종', desc: '식량 생산 +25%', fx: { foodProd: 0.25 } },
    { name: '세포 배양식', desc: '식량 생산 +40%', fx: { foodProd: 0.4 } },
  ],
  medical: [
    { name: '방역 수칙', desc: '전염병 발생 -35%', fx: { disease: -0.35 } },
    { name: '원격 진단', desc: '의료 수용력 +30%', fx: { medical: 0.3 } },
    { name: '무균 수술실', desc: '첨단 의료센터 건설 가능', fx: {}, unlocks: ['medCenter'] },
    { name: '심리 상담 제도', desc: '만족도 +6', fx: { satis: 6 } },
    { name: '맞춤 백신', desc: '전염병 발생 -40%, 만족도 +4', fx: { disease: -0.4, satis: 4 } },
  ],
  auto: [
    { name: '구조화 배선', desc: '서버실 건설 가능', fx: {}, unlocks: ['server'] },
    { name: '예방 정비', desc: '시설 노후 속도 -25%', fx: { decay: -0.25 } },
    { name: '정비 로봇', desc: '로봇 관리실 건설 가능, 자원 회수 +20%', fx: { recycle: 0.2 }, unlocks: ['robots'] },
    { name: '공정 자동화', desc: '직원 기여도 +15%', fx: { staffEff: 0.15 } },
    { name: '자율 운영', desc: '직원 기여도 +20%, 영업 수익 +20%', fx: { staffEff: 0.2, service: 0.2 } },
  ],
  security: [
    { name: '통합 감시망', desc: '관제실 건설 가능', fx: {}, unlocks: ['control'] },
    { name: '격벽 표준화', desc: '보안 점수 +20%, 사고 피해 -20%', fx: { security: 0.2, damage: -0.2 } },
    { name: '위험 예측', desc: '사건 발생 -20%', fx: { incident: -0.2 } },
    { name: '중앙 지휘 체계', desc: '중앙 통제 센터 건설 가능', fx: {}, unlocks: ['nexus'] },
    { name: '무중단 방호', desc: '사건 발생 -20%, 사고 피해 -30%', fx: { incident: -0.2, damage: -0.3 } },
  ],
  build: [
    { name: '암반 보강', desc: '시설 레벨 5, 지하 10층까지 허용', fx: { maxLevel: 2, maxFloor: 5 } },
    { name: '조립식 공법', desc: '레벨 6, 지하 15층까지 허용, 공사 속도 +25%', fx: { maxLevel: 1, maxFloor: 5, buildSpeed: 0.25 } },
    { name: '고압 굴착', desc: '레벨 8, 지하 20층까지 허용', fx: { maxLevel: 2, maxFloor: 5 } },
    { name: '심층 구조 해석', desc: '레벨 9, 지하 25층까지 허용, 건설비 -12%', fx: { maxLevel: 1, maxFloor: 5, buildCost: -0.12 } },
    { name: '초심도 공학', desc: '레벨 10, 지하 30층까지 허용, 공사 속도 +50%', fx: { maxLevel: 1, maxFloor: 5, buildSpeed: 0.5 } },
  ],
};

export const TECHS: TechDef[] = FIELDS.flatMap(({ id }) =>
  tree[id].map((t, i) => ({ ...t, id: `${id}${i + 1}`, field: id, tier: i + 1, rp: RP[i], money: MONEY[i], days: DAYS[i] })),
);
export const TECH_BY_ID = Object.fromEntries(TECHS.map((t) => [t.id, t])) as Record<string, TechDef>;
/** 연구로 열리는 시설 → 필요한 기술 */
export const UNLOCK_TECH = Object.fromEntries(TECHS.flatMap((t) => (t.unlocks ?? []).map((f) => [f, t]))) as Record<string, TechDef | undefined>;
