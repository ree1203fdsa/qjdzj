import type { LedgerCat, ResId } from '../types';

export const RES_IDS: ResId[] = ['money', 'power', 'water', 'food', 'oxygen', 'iron', 'copper', 'parts', 'rp'];
export const RES_NAME: Record<ResId, string> = {
  money: '자금', power: '전력', water: '물', food: '식량', oxygen: '산소', iron: '철', copper: '구리', parts: '부품', rp: '연구 포인트',
};
export const RES_UNIT: Record<ResId, string> = {
  money: '원', power: 'kWh', water: 't', food: '인분', oxygen: 'm³', iron: 'kg', copper: 'kg', parts: '개', rp: 'RP',
};
export const TRADABLE: ResId[] = ['water', 'food', 'oxygen', 'iron', 'copper', 'parts'];
export const BASE_PRICE: Record<string, number> = { water: 9, food: 16, oxygen: 11, iron: 42, copper: 58, parts: 130 };
export const BASE_CAP: Partial<Record<ResId, number>> = { power: 300, water: 250, food: 250, oxygen: 250, iron: 300, copper: 300, parts: 200 };

export const LEDGER_NAME: Record<LedgerCat, string> = {
  rent: '거주비 수입', grant: '정부 지원금', service: '시설 영업 수익', sale: '자원 판매', reward: '목표 달성 보상', eventIn: '사건 관련 수입', loanIn: '대출 실행',
  salary: '직원 급여', upkeep: '시설 유지비', interest: '대출 이자', build: '굴착 및 건설', upgrade: '시설 업그레이드', repair: '수리비',
  research: '연구비', purchase: '자원 구매', hire: '채용과 교육', policy: '보안 운영비', eventOut: '사건 대응비', loanOut: '대출 상환',
};
export const INCOME_CATS: LedgerCat[] = ['rent', 'grant', 'service', 'sale', 'reward', 'eventIn'];
export const EXPENSE_CATS: LedgerCat[] = ['salary', 'upkeep', 'interest', 'build', 'upgrade', 'repair', 'research', 'purchase', 'hire', 'policy', 'eventOut'];
