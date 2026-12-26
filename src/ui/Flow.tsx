import { consMul, prodMul, statMul } from '../game/data/facilities';
import { RES_NAME } from '../game/data/resources';
import type { FacStats, FacilityDef, ResId } from '../game/types';
import { fmt } from './format';
import { ResIcon } from './icons';

const p = (v: number) => `${Math.round(v * 100)}%`;
export const STAT_TEXT: Record<keyof FacStats, (v: number) => string> = {
  housing: (v) => `침상 ${Math.floor(v)}`, meals: (v) => `급식 ${Math.round(v)}명`, hygiene: (v) => `위생 ${Math.round(v)}명`, medical: (v) => `진료 ${Math.round(v)}명`,
  security: (v) => `보안 +${Math.round(v)}`, stability: (v) => `안정도 +${Math.round(v)}`, trade: (v) => `거래 이익 +${p(v)}`, arrival: (v) => `입주 신청 +${p(v)}`,
  training: (v) => `경험치 +${p(v)}`, watch: (v) => `사고 확률 -${p(v)}`, repair: (v) => `자동 수리 하루 ${Math.round(v)}`, staffBoost: (v) => `전 직원 기여 +${p(v)}`,
  allBoost: (v) => `전체 효율 +${p(v)}`, farmBoost: (v) => `농장 수확 +${p(v)}`, lab: (v) => `연구 속도 ${v.toFixed(1)}`,
};
/** 하루 생산과 소비. eff를 주면 현재 효율을 반영한다. */
export function Flow({ def, level, eff = 1 }: { def: FacilityDef; level: number; eff?: number }) {
  const item = (r: ResId, v: number, out: boolean) => <span key={r + out} title={RES_NAME[r]} className={`num inline-flex items-center gap-1 text-[14.5px] ${out ? 'text-[#8fe0d3]' : 'text-[#e6b0a6]'}`}><ResIcon id={r} size={14} />{out ? '+' : '-'}{fmt(v)}</span>;
  return (
    <div className="flex flex-wrap gap-x-3 gap-y-0.5 text-[13px]">
      {(Object.entries(def.produce ?? {}) as [ResId, number][]).map(([r, v]) => item(r, v * prodMul(level) * eff, true))}
      {(Object.entries(def.consume ?? {}) as [ResId, number][]).map(([r, v]) => item(r, v * consMul(level), false))}
      {(Object.entries(def.stats ?? {}) as [keyof FacStats, number][]).map(([k, v]) => <span key={k} className="text-ink">{STAT_TEXT[k](v * statMul(level) * (k === 'housing' ? 1 : eff))}</span>)}
      {(Object.entries(def.cap ?? {}) as [ResId, number][]).map(([r, v]) => <span key={r} className="text-sub">{RES_NAME[r]} 저장 +{fmt(v * consMul(level))}</span>)}
    </div>
  );
}
