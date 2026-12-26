import { EVENTS, ctxOf } from '../../game/engine/events';
import { store, useGame } from '../../game/store';
import { dateOf, hours } from '../format';
import { Bar, Dock, Section } from '../kit';

const MOD: Record<string, string> = { power: '발전량', water: '물 생산', food: '식량 생산', oxygen: '산소 생산', service: '영업 수익', all: '전체 효율', satis: '만족도', arrival: '입주 신청', staff: '직원 기여', security: '보안', price: '시세', incident: '사고 확률' };
export function EventsPanel() {
  const { s, d } = useGame(), good = s.eventLog.filter((e) => e.good).length;
  return (
    <Dock title="사건 및 재난" width={560} onClose={() => store.open(null)} aside={s.eventLog.length > 0 && <span className="text-[13px] text-sub">{s.eventLog.length}건 중 {good}건 수습</span>}>
      <Section title={s.events.length ? '지금 벌어진 일' : '지금은 조용하다'}>
        {s.events.map((e) => { const f = EVENTS[e.type], left = (e.deadline - s.time) / 60; return <div key={e.uid} className="mb-2 bg-[#4d2320] p-3.5"><div className="flex items-center justify-between gap-3"><b className="text-[16px]">{f.name}</b><button className="btn btn-go" onClick={() => store.openEvent(e.uid)}>대응하기</button></div><p className="my-2 text-[13.5px] text-[#f0d3cd]">{f.brief(ctxOf(s, d, e))}</p><Bar v={left} max={f.hours} tone="#ff8d7a" /><span className="text-[12.5px] text-[#f0c4bc]">{hours(left)} 남음</span></div>; })}
        {!s.events.length && <p className="text-sub">시설 상태와 보안을 챙기면 이 시간이 길어진다.</p>}
      </Section>
      {s.mods.length > 0 && <Section title="남아 있는 영향">{s.mods.map((m, i) => <div key={i} className="row flex justify-between py-1.5"><span>{m.label}</span><span className="text-sub">{MOD[m.kind]} <b className={`num text-[15px] ${m.value < 0 ? 'text-red' : 'text-[#8fe0d3]'}`}>{m.value > 0 ? '+' : ''}{m.kind === 'satis' ? m.value : `${Math.round(m.value * 100)}%`}</b>, {hours((m.until - s.time) / 60)} 남음</span></div>)}</Section>}
      <Section title="지난 기록">{s.eventLog.map((e, i) => <article key={i} className="row py-2.5"><div className="flex justify-between gap-3"><b>{EVENTS[e.type].name}</b><span className="shrink-0 text-[12.5px] text-dim">{dateOf(e.time).day}일째 {dateOf(e.time).clock}</span></div><p className="text-[13px] text-sub">{e.choice}</p><p className={`text-[13.5px] ${e.good ? '' : 'text-[#ffab9e]'}`}>{e.result}</p></article>)}{!s.eventLog.length && <p className="text-sub">아직 겪은 사건이 없다.</p>}</Section>
    </Dock>
  );
}
