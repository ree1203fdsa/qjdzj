import { FACILITIES } from '../../game/data/facilities';
import { drill, drillCost, setAccess } from '../../game/engine/actions';
import { ACCESS } from '../../game/engine/derive';
import { EVENTS, riskPerDay } from '../../game/engine/events';
import { allRooms } from '../../game/engine/util';
import { store, useGame } from '../../game/store';
import type { Access, EventId } from '../../game/types';
import { fmt, hours } from '../format';
import { Bar, Choice, Dock, Section, levelTone } from '../kit';

const WHY: Partial<Record<EventId, string>> = {
  blackout: '전력 여유가 적을수록 커진다', pipe: '시설이 낡을수록 커진다', genFault: '발전 설비 상태가 60% 아래면 커진다', fire: '상태 50% 아래 시설마다 커진다',
  epidemic: '위생과 의료가 모자라면 커진다', equipFault: '시설 상태와 개수에 따라 커진다', intruder: '보안 지수가 낮을수록 커진다', collapse: '3층부터 생기고 깊을수록 커진다', strike: '평균 사기가 55 아래면 생긴다', famine: '식량이 사흘 치 아래면 생긴다',
};
export function SecurityPanel() {
  const { s, d } = useGame(), risks = (Object.keys(WHY) as EventId[]).map((id) => ({ id, p: riskPerDay(s, d, id) })).sort((a, b) => b.p - a.p), guards = s.staff.filter((p) => p.job === 'guard'), posts = allRooms(s).filter((r) => r.fac && FACILITIES[r.fac].stats?.security && d.rooms[r.id]), wait = (s.drillReadyAt - s.time) / 60;
  return (
    <Dock title="보안 관리" width={600} onClose={() => store.open(null)}>
      <Section title="보안 지수" aside={<span className="num text-[30px] leading-8">{Math.round(d.secIndex)}</span>}><Bar v={d.secIndex} tone={levelTone(d.secIndex)} h={10} /><p className="mt-2 text-sub">보안 점수 {Math.round(d.secScore)}점, 지금 인원에 필요한 점수는 {Math.round(d.secNeed)}점이다. 경비원 {guards.length}명 중 {guards.filter((p) => p.status === 'work').length}명이 근무 중이다.</p></Section>
      <Section title="출입 통제"><Choice value={s.access} items={(Object.keys(ACCESS) as Access[]).map((k) => [k, ACCESS[k].name, `${ACCESS[k].note}${ACCESS[k].cost ? `, 하루 ${ACCESS[k].cost}원` : ''}`])} onChange={(v) => store.act((st) => setAccess(st, v))} /></Section>
      <Section title="비상 대피 훈련" aside={<button className="btn btn-go" disabled={wait > 0} onClick={() => store.act(drill, 'good')}>{wait > 0 ? `${hours(wait)} 뒤 가능` : `훈련 실시 ${fmt(drillCost(s))}원`}</button>}><p className="text-sub">{s.drillUntil > s.time ? `훈련 효과가 ${hours((s.drillUntil - s.time) / 60)} 남았다.` : '이틀 동안 보안 점수 +20, 사고 확률 -30%. 화재 진압 성공률도 오른다.'}</p></Section>
      <Section title="하루 안에 사고가 날 확률"><ul>{risks.map(({ id, p }) => <li key={id} className="row grid grid-cols-[88px_1fr_48px] items-center gap-x-3 py-1.5"><b className="text-[13.5px]">{EVENTS[id].name}</b><div><Bar v={p} max={0.4} tone={p > 0.15 ? '#e8705f' : p > 0.07 ? '#dba645' : '#4a86d8'} /><span className="text-[12.5px] text-dim">{WHY[id]}</span></div><span className="num text-right text-[16px]">{p === 0 ? '없음' : `${(p * 100).toFixed(p < 0.1 ? 1 : 0)}%`}</span></li>)}</ul></Section>
      <Section title="보안을 맡은 시설" aside={<button className="btn btn-sm" onClick={() => store.place('security')}>보안실 짓기</button>}>{posts.length ? posts.map((r) => <button key={r.id} onClick={() => { store.goFloor(r.floor); store.select(r.id); }} className="row flex w-full justify-between py-2 text-left hover:text-white"><span>지하 {r.floor}층 {FACILITIES[r.fac!].name} 레벨 {r.level}</span><span className="text-sub">효율 {Math.round(d.rooms[r.id].eff * 100)}%, 근무 {d.rooms[r.id].crew.length}/{d.rooms[r.id].slots}</span></button>) : <p className="text-sub">아직 없다. 인원이 늘면 침입과 소란이 잦아진다.</p>}</Section>
    </Dock>
  );
}
