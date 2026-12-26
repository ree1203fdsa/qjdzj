import { useState } from 'react';
import { OBJECTIVES } from '../game/data/objectives';
import { RES_IDS, RES_NAME, RES_UNIT } from '../game/data/resources';
import { EVENTS, ctxOf } from '../game/engine/events';
import { store, useGame, type MenuId } from '../game/store';
import type { ResId } from '../game/types';
import { MENU_ORDER } from './App';
import { Spark } from './chart';
import { dateOf, fmt, resText, signed } from './format';
import { MenuIcon, RES_COLOR, ResIcon } from './icons';
import { Bar, levelTone } from './kit';

export const MENU_NAME: Record<MenuId, string> = {
  bunker: '벙커 관리', build: '시설 건설', staff: '직원 관리', research: '연구 개발', resources: '자원 관리', security: '보안 관리', events: '사건 및 재난', stats: '통계', settings: '설정',
};
export function TopBar() {
  const { s, d } = useGame();
  const net = (r: ResId) => (r === 'money' ? d.net : d.prod[r] - d.cons[r]);
  return (
    <header className="bare relative z-30 flex shrink-0 overflow-x-auto bg-panel shadow-[inset_0_1px_0_#2b435d,0_2px_0_#050a11]" aria-label="보유 자원">
      {RES_IDS.map((r) => {
        const v = net(r), cap = d.caps[r], low = r !== 'money' && r !== 'rp' && s.supply[r] < 0.98, soon = v < 0 && s.res[r] / -v < 1.5 && r !== 'money';
        const hist = s.history.slice(-24).map((h) => h.r[r]).concat(Math.round(s.res[r]));
        return (
          <button key={r} title={`${RES_NAME[r]} (${RES_UNIT[r]}). 누르면 상세 수지를 연다.`}
            onClick={() => { if (r === 'money') store.open('stats'); else { if (r !== 'rp') store.resource = r; if (store.menu !== (r === 'rp' ? 'research' : 'resources')) store.open(r === 'rp' ? 'research' : 'resources'); else store.bump(); } }}
            className={`relative ${r === 'money' ? 'min-w-[134px]' : 'min-w-[108px]'} flex-1 px-3 pb-2 pt-1.5 text-left shadow-[inset_-1px_0_0_#0a121d] hover:bg-raised ${low || (r === 'money' && s.res.money < 0) ? 'bg-[#3c1e20]' : soon ? 'bg-[#33291a]' : ''}`}>
            <span className="flex items-center gap-1.5 text-[12.5px] text-sub"><ResIcon id={r} size={16} />{r === 'rp' ? '연구' : RES_NAME[r]}</span>
            <span className="flex items-baseline justify-between gap-1.5">
              <b className="num text-[21px] leading-6">{fmt(s.res[r])}</b>
              <span className={`num text-[13.5px] ${v < -0.5 ? 'text-red' : 'text-sub'}`}>{signed(v)}</span>
            </span>
            {Number.isFinite(cap) ? <div className="mt-1"><Bar v={s.res[r]} max={cap} tone={low ? '#e8705f' : RES_COLOR[r]} h={4} /></div> : <div className="-mb-1.5 mt-0.5 h-[11px]"><Spark data={hist} color={RES_COLOR[r]} w={80} h={11} /></div>}
          </button>
        );
      })}
    </header>
  );
}
export function Rail() {
  const { g, s } = useGame();
  return (
    <nav aria-label="메뉴" className="bare z-30 flex shrink-0 bg-panel shadow-[1px_0_0_#050a11] max-md:overflow-x-auto max-md:shadow-[0_-1px_0_#050a11,inset_0_1px_0_#2b435d] md:w-[92px] md:flex-col md:overflow-y-auto">
      {MENU_ORDER.map((id) => {
        const on = g.menu === id, n = id === 'events' ? s.events.length : 0;
        return (
          <button key={id} aria-pressed={on} onClick={() => store.open(id)}
            className={`relative flex min-h-[58px] shrink-0 flex-col items-center justify-center gap-0.5 px-1 max-md:w-[69px] md:min-h-0 md:flex-1 md:max-h-[84px] ${on ? 'bg-[#1a3f49] shadow-[inset_0_-3px_0_#3fc1b0] md:shadow-[inset_3px_0_0_#3fc1b0]' : 'hover:bg-raised'}`}>
            <MenuIcon id={id} on={on} /><span className={`text-[12px] font-medium ${on ? 'text-white' : 'text-sub'}`}>{MENU_NAME[id]}</span>
            {n > 0 && <b className="num absolute right-2.5 top-1.5 grid size-5 place-items-center rounded-[3px] bg-[#d2493a] text-[13px] text-white">{n}</b>}
          </button>
        );
      })}
    </nav>
  );
}
const SPEEDS: [number, string][] = [[0, '정지'], [1, '1×'], [2, '2×'], [4, '4×'], [8, '8×']];
export function StatusBar() {
  const { g, s, d } = useGame(), t = dateOf(s.time);
  const Stat = ({ label, v, sub, tone }: { label: string; v: string; sub?: string; tone?: number }) => (
    <button onClick={() => { if (store.menu !== 'bunker') store.open('bunker'); }} className="flex shrink-0 flex-col justify-center px-3.5 text-left max-md:h-[50px] max-md:flex-1 max-md:px-2 hover:bg-raised">
      <span className="text-[12px] leading-4 text-sub">{label}</span><span className="num text-[19px] leading-5">{v}{sub && <small className="text-[13px] font-medium text-dim max-md:hidden">{sub}</small>}</span>{tone !== undefined && <span className="mt-1 w-16 max-md:w-full"><Bar v={tone} tone={levelTone(tone)} h={3} /></span>}
    </button>
  );
  return (
    <footer className="bare z-30 flex h-[60px] shrink-0 items-stretch overflow-x-auto bg-panel shadow-[inset_0_1px_0_#2b435d,0_-2px_0_#050a11] max-md:order-first max-md:h-auto max-md:flex-wrap">
      <div className="flex shrink-0 flex-col justify-center bg-well px-4 max-md:h-[52px] max-md:flex-1 max-md:px-3">
        <span className="num text-[21px] leading-6 text-ink">{t.clock}<small className="ml-2 font-sans text-[12.5px] font-medium text-sub">{t.day}일째</small></span><span className="whitespace-nowrap text-[12px] leading-4 text-dim">{t.date}</span>
      </div>
      <div className="flex shrink-0 items-center gap-1 px-3 max-md:gap-0.5 max-md:bg-well max-md:pl-0 max-md:pr-2" role="group" aria-label="진행 속도">
        {SPEEDS.map(([v, l]) => <button key={v} aria-pressed={s.speed === v} onClick={() => store.setSpeed(v)} className={`btn btn-sm num !text-[14px] ${s.speed === v ? (v ? 'btn-go' : 'btn-warn') : ''}`}>{l}</button>)}
      </div>
      <i className="h-0 basis-full md:hidden" aria-hidden />
      <Stat label="거주민" v={fmt(s.residents)} sub={` 총 ${d.heads}/${Math.floor(d.stats.housing)}`} />
      <Stat label="직원" v={`${s.staff.length}`} sub={` 근무 ${s.staff.filter((p) => p.status === 'work').length}`} />
      <Stat label="안정도" v={`${Math.round(s.stability)}`} tone={s.stability} />
      <Stat label="만족도" v={`${Math.round(s.satisfaction)}`} tone={s.satisfaction} />
      <Stat label="건강" v={`${Math.round(s.health)}`} tone={s.health} />
      <div className="ml-auto flex shrink-0 items-center gap-3 px-4 max-md:hidden"><span className="text-[12.5px] text-dim max-lg:hidden">{g.saving ? '저장하는 중' : s.savedAt ? `${new Date(s.savedAt).toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit' })} 저장됨` : ''}</span><button className="btn" onClick={() => void store.save('auto').then(() => store.toast('저장했습니다.'))}>저장</button></div>
    </footer>
  );
}
const TONE = { info: 'text-sub', good: 'text-[#8fe0d3]', warn: 'text-amber', bad: 'text-[#ff9c8d]' };
/** 단면도 위에 떠 있는 현재 목표와 근무 일지 */
export function HudLog() {
  const { g, s, d } = useGame(), [min, setMin] = useState(false), o = OBJECTIVES[s.objective];
  if (g.menu || g.placing) return null;
  return (
    <div className={`${g.selected ? 'max-md:hidden' : ''} pointer-events-none absolute left-3 top-3 z-10 flex max-h-[calc(100%-80px)] w-[min(300px,calc(100%-24px))] flex-col gap-2`}>
      {s.events.map((e) => <button key={e.uid} onClick={() => store.openEvent(e.uid)} className="btn btn-warn pointer-events-auto justify-between !py-2 text-left"><EventLabel uid={e.uid} /><span className="num text-[14px]">{Math.max(1, Math.ceil((e.deadline - s.time) / 60))}시간 남음</span></button>)}
      {o && (
        <div className="pointer-events-auto rounded-[4px] bg-[#0e1826]/95 px-3.5 py-2.5">
          <button className="flex w-full items-center justify-between gap-2 text-left" aria-expanded={!min} onClick={() => setMin(!min)}><b className="text-[14px]">{o.title}</b><span className="num text-[14px] text-sub">{fmt(Math.min(o.goal, o.now(s, d)))}/{fmt(o.goal)}</span></button>
          <div className="mt-1.5"><Bar v={o.now(s, d)} max={o.goal} h={4} /></div>
          {!min && <p className="mt-1.5 text-[12.5px] leading-snug text-sub">{o.hint} <span className="text-dim">보상 {resText(o.reward)}</span></p>}
        </div>
      )}
      <ul className="space-y-0.5 max-md:hidden" aria-label="근무 일지">
        {s.log.slice(-5).reverse().map((l, i) => <li key={`${l.t}${l.text}${i}`} className="w-fit rounded-[2px] bg-[#0a121d]/90 px-2 py-0.5 text-[12.5px] leading-snug" style={{ opacity: 1 - i * 0.11 }}><span className="num mr-1.5 text-[12.5px] text-dim">{dateOf(l.t).clock}</span><span className={TONE[l.tone]}>{l.text}</span></li>)}
      </ul>
    </div>
  );
}
function EventLabel({ uid }: { uid: string }) {
  const { s, d } = useGame(), e = s.events.find((x) => x.uid === uid)!, c = ctxOf(s, d, e);
  return <span className="min-w-0"><span className="block">{EVENTS[e.type].name}</span>{c.room && <span className="block truncate text-[12px] font-normal text-[#f0c4bc]">{c.place}</span>}</span>;
}
