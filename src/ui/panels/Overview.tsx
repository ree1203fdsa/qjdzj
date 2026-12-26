import { FACILITIES } from '../../game/data/facilities';
import { store, useGame } from '../../game/store';
import type { Room } from '../../game/types';
import { signed } from '../format';
import { Bar, Dock, Parts, Section, levelTone } from '../kit';

export function OverviewPanel() {
  const { s, d } = useGame();
  const Gauge = ({ label, v, to }: { label: string; v: number; to?: number }) => <div><div className="flex items-baseline justify-between"><span className="text-sub">{label}</span><span className="num text-[24px] leading-7">{Math.round(v)}{to !== undefined && Math.abs(to - v) > 1 && <small className={`ml-1 text-[14px] ${to < v ? 'text-red' : 'text-[#8fe0d3]'}`}>→ {Math.round(to)}</small>}</span></div><Bar v={v} tone={levelTone(v)} /></div>;
  const cell = (r: Room) => {
    if (r.state === 'linked') return null;
    const f = r.fac && FACILITIES[r.fac], i = d.rooms[r.id], ev = s.events.some((e) => e.roomId === r.id);
    const sub = r.state === 'rock' ? '암반' : r.state === 'digging' ? '굴착 중' : r.state === 'empty' ? '빈 방' : r.state === 'building' ? '공사 중' : !r.enabled ? '정지' : `${Math.round((i?.eff ?? 0) * 100)}%`;
    return <button key={r.id} style={{ gridColumn: `span ${r.size}` }} onClick={() => { store.goFloor(r.floor); store.select(r.id); }} className={`min-w-0 rounded-[2px] px-2 py-1.5 text-left hover:bg-[#28425d] ${ev ? 'bg-[#5b2824]' : f ? 'bg-raised' : r.state === 'empty' ? 'bg-well shadow-[inset_0_0_0_1px_#2a4159]' : 'bg-well text-dim'}`}><span className="block truncate text-[12.5px] font-semibold">{f ? f.name : sub}</span><span className="num block text-[12.5px] text-sub">{f ? `Lv ${r.level}, ${sub}` : ' '}</span></button>;
  };
  return (
    <Dock title={s.name} width={600} onClose={() => store.open(null)} aside={<span className="text-[13px] text-sub">지하 {s.floors.length}층, {d.heads}명</span>}>
      <Section title="현재 상태"><div className="grid gap-x-6 gap-y-3 sm:grid-cols-3"><Gauge label="안정도" v={s.stability} to={d.stabTarget} /><Gauge label="만족도" v={s.satisfaction} to={d.satTarget} /><Gauge label="건강" v={s.health} /></div>
        <p className="mt-3 text-[13px] text-sub">하루 예상 입주 {d.arrivalRate.toFixed(1)}명, 침상 여유 {Math.max(0, Math.floor(d.stats.housing - d.heads))}개, 하루 순이익 {signed(d.net)}원, 평균 시설 상태 {Math.round(d.avgCond)}%</p></Section>
      <Section title="생활 여건"><div className="grid gap-x-6 gap-y-2 sm:grid-cols-3">{([['급식', d.meals], ['위생', d.hygiene], ['의료', d.medical]] as const).map(([k, v]) => <div key={k}><div className="flex justify-between text-sub"><span>{k} 충족률</span><span className="num text-[15px] text-ink">{Math.round(v * 100)}%</span></div><Bar v={v * 100} tone={levelTone(v * 100)} h={4} /></div>)}</div></Section>
      <Section title="층별 시설"><div className="space-y-1.5">{s.floors.map((f) => <div key={f.n} className="flex gap-2"><button className="num w-9 shrink-0 text-left text-[17px] text-sub hover:text-ink" aria-label={`지하 ${f.n}층으로 이동`} onClick={() => { store.goFloor(f.n); store.open(null); }}>B{f.n}</button><div className="grid min-w-0 flex-1 grid-cols-6 gap-1 max-sm:grid-cols-3">{f.rooms.map(cell)}</div></div>)}</div></Section>
      <Section title="안정도를 움직이는 것"><Parts items={d.stabParts} /></Section>
      <Section title="만족도를 움직이는 것"><Parts items={d.satParts} /></Section>
    </Dock>
  );
}
