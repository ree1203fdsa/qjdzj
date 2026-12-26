import { useEffect, useRef } from 'react';
import { EVENTS, chanceOf, ctxOf } from '../game/engine/events';
import { canAfford } from '../game/engine/util';
import { store, useGame } from '../game/store';
import { played, dateOf } from './format';
import { Cost, RoomArt, Bar } from './kit';

export function EventDialog() {
  const { g, s, d } = useGame(), ref = useRef<HTMLDivElement>(null);
  useEffect(() => { ref.current?.focus(); }, [g.eventOpen, g.outcome]);
  const ev = s.events.find((e) => e.uid === g.eventOpen);
  if (g.outcome) return (
    <Shell refEl={ref} label={g.outcome.title}>
      <div className={`px-6 pb-5 pt-6 ${g.outcome.good ? 'bg-[#174843]' : 'bg-[#4d2320]'}`}><p className="text-[13.5px] text-white/75">{g.outcome.title}</p><p className="mt-1 text-[19px] font-bold leading-snug">{g.outcome.text}</p></div>
      <div className="flex justify-end p-4"><button className="btn btn-go" onClick={() => store.closeEvent()}>계속 운영</button></div>
    </Shell>
  );
  if (!ev) return null;
  const def = EVENTS[ev.type], c = ctxOf(s, d, ev), left = (ev.deadline - s.time) / 60;
  return (
    <Shell refEl={ref} label={def.name}>
      {c.room?.fac && <div className="relative h-32 overflow-hidden max-md:h-24"><RoomArt id={c.room.fac} level={c.room.level} className="absolute inset-0 size-full" /><div className="absolute inset-0 bg-[#7a1f12]/45" /></div>}
      <div className="px-6 pb-2 pt-5 max-md:px-4">
        <div className="flex items-baseline justify-between gap-3"><h2 className="text-[24px] font-bold leading-tight">{def.name}</h2><span className="num shrink-0 text-[15px] text-[#ff9c8d]">{Math.max(1, Math.ceil(left))}시간 안에 결정</span></div>
        <div className="my-2.5"><Bar v={left} max={def.hours} tone="#e8705f" h={4} /></div>
        <p className="text-[15px] leading-relaxed text-[#d3dee4]">{def.brief(c).replace(/이\(가\)/g, '이')}</p>
      </div>
      <div className="grid gap-2 p-6 pt-3 max-md:p-4">
        {def.choices.map((ch, i) => {
          const cost = ch.cost?.(c) ?? {}, ok = canAfford(s, cost), p = chanceOf(c, ch);
          return (
            <button key={ch.label} disabled={!ok} onClick={() => store.resolve(ev.uid, i, `${def.name}: ${ch.label}`)} className="grid grid-cols-[1fr_auto] items-center gap-x-4 rounded-[3px] bg-raised px-4 py-3 text-left shadow-[inset_0_1px_0_#2f4862,0_2px_0_#0a121c] hover:bg-[#1f3650] disabled:opacity-55">
              <span><b className="text-[15px]">{ch.label}</b><span className="mt-0.5 block text-[13px] leading-snug text-sub">{ch.detail}</span><span className="mt-1 block"><Cost cost={cost} /></span></span>
              <span className="text-right"><b className={`num block text-[24px] leading-6 ${p < 0.4 ? 'text-red' : p < 0.75 ? 'text-amber' : 'text-[#7fe0d2]'}`}>{Math.round(p * 100)}%</b><span className="text-[12px] text-dim">{ok ? '성공 확률' : '자원 부족'}</span></span>
            </button>
          );
        })}
        <button className="mt-1 justify-self-start text-[13px] text-sub underline underline-offset-4 hover:text-ink" onClick={() => store.closeEventLater()}>나중에 결정하고 벙커로 돌아가기</button>
      </div>
    </Shell>
  );
}
function Shell({ children, label, refEl }: { children: React.ReactNode; label: string; refEl: React.Ref<HTMLDivElement> }) {
  return <div className="fixed inset-0 z-40 grid place-items-center overflow-y-auto bg-[#04080e]/70 p-3"><div ref={refEl} tabIndex={-1} role="dialog" aria-modal aria-label={label} className="dock rise w-full max-w-[560px] overflow-hidden rounded-[4px] outline-none">{children}</div></div>;
}
export function GameOver() {
  const { s } = useGame();
  return (
    <Shell refEl={null} label="운영 종료">
      <div className="p-6"><h2 className="text-[26px] font-bold">벙커 운영권을 잃었습니다</h2>
        <p className="mt-2 text-[15px] leading-relaxed text-sub">{s.name}은 {dateOf(s.time).day}일을 버텼습니다. 지하 {s.floors.length}층까지 내려갔고 사건 {s.counters.resolved}건을 해결했습니다. 플레이 시간은 {played(s.playSeconds)}입니다.</p>
        <div className="mt-5 flex flex-wrap gap-2"><button className="btn btn-go" onClick={() => store.create(s.name)}>처음부터 다시</button><button className="btn" onClick={() => store.quit()}>저장 목록으로</button></div></div>
    </Shell>
  );
}
