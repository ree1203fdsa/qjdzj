import { useState } from 'react';
import { FACILITIES } from '../../game/data/facilities';
import { FIELDS, TECHS, TECH_BY_ID } from '../../game/data/research';
import { cancelResearch, researchCheck, startResearch } from '../../game/engine/actions';
import { store, useGame } from '../../game/store';
import { fmt, hours } from '../format';
import { Bar, Confirm, Cost, Dock, RoomArt } from '../kit';

export function ResearchPanel() {
  const { s, d } = useGame(), [pick, setPick] = useState(s.research?.id ?? TECHS.find((t) => !s.techs.includes(t.id))?.id ?? 'energy1');
  const t = TECH_BY_ID[pick], err = researchCheck(s, pick), done = s.techs.includes(pick), now = s.research?.id === pick, speed = d.labSpeed ** 0.75;
  return (
    <Dock title="연구 개발" width={820} onClose={() => store.open(null)} aside={<span className="text-[13px] text-sub">연구 속도 {d.labSpeed > 0 ? speed.toFixed(2) : '0'}, 하루 {fmt(d.prod.rp)}RP</span>}>
      {d.labSpeed <= 0 && <div className="flex flex-wrap items-center justify-between gap-2 bg-[#33291a] px-4 py-3 text-[13.5px]"><span>가동 중인 연구소가 없어 연구를 시작할 수 없다.</span><button className="btn btn-sm" onClick={() => store.place('lab')}>연구소 자리 고르기</button></div>}
      <div className="grid gap-x-4 bg-raised px-4 py-4 sm:grid-cols-[1fr_auto]">
        <div><h3 className="text-[19px] font-bold">{t.name}</h3><p className="mt-0.5 text-[14.5px] text-[#cfdbe2]">{t.desc}</p>
          <div className="mt-3 min-h-10">{done ? <p className="text-[#8fe0d3]">완성한 기술이다.</p> : now ? <><Bar v={s.research!.hoursTotal - s.research!.hoursLeft} max={s.research!.hoursTotal} h={10} /><p className="mt-1 text-sub">{speed > 0 ? `${hours(s.research!.hoursLeft / speed)} 남음` : '연구소가 멈춰 진행되지 않는다.'}</p></> : <><Cost cost={{ rp: t.rp, money: t.money }} /><p className="mt-1 text-[12.5px] text-dim">{hours((t.days * 24) / Math.max(speed, 0.5))} 예상</p></>}</div>
          {!done && (now ? <Confirm label="연구 중단" ask="포인트 절반만 돌려받습니다" onYes={() => store.act(cancelResearch)} /> : <button className="btn btn-go" onClick={() => store.act((st) => startResearch(st, pick), 'good')}>연구 시작</button>)}{err && !done && !now && <span className="ml-3 text-[12.5px] text-amber">{err}</span>}</div>
        {t.unlocks?.map((f) => <figure key={f} className="max-sm:mt-3"><RoomArt id={f} level={1} className="h-[96px] max-w-full" /><figcaption className="mt-1 text-[12.5px] text-sub">{FACILITIES[f].name}</figcaption></figure>)}
      </div>
      <div className="overflow-x-auto p-4"><div className="min-w-[640px] space-y-2.5">
        {FIELDS.map((f) => { const n = TECHS.filter((x) => x.field === f.id && s.techs.includes(x.id)).length; return (
          <div key={f.id} className="grid grid-cols-[92px_repeat(5,1fr)] items-stretch">
            <div className="flex flex-col justify-center"><b className="text-[13.5px]">{f.name}</b><span className="num text-[13px] text-dim">{n}/5</span></div>
            {TECHS.filter((x) => x.field === f.id).map((x) => { const ok = s.techs.includes(x.id), run = s.research?.id === x.id, ready = x.tier === n + 1; return (
              <div key={x.id} className="flex items-center"><span className={`h-[3px] w-2.5 shrink-0 ${ok ? 'bg-teal' : 'bg-line'}`} />
                <button aria-pressed={pick === x.id} onClick={() => setPick(x.id)} className={`relative h-full min-h-[58px] min-w-0 flex-1 overflow-hidden rounded-[3px] px-2 py-1.5 text-left leading-tight ${ok ? 'bg-[#1d5a57]' : run ? 'bg-[#1f4168]' : ready ? 'bg-[#22394f]' : 'bg-well text-dim'} ${pick === x.id ? 'outline-2 outline-[#e8eff2]' : ''}`}>
                  <span className="block text-[13px] font-semibold">{x.name}</span><span className={`num text-[13px] ${ok ? 'text-[#b9ebe3]' : 'text-sub'}`}>{ok ? '완성' : run ? `${Math.round((1 - s.research!.hoursLeft / s.research!.hoursTotal) * 100)}%` : `${fmt(x.rp)}RP`}</span>
                  {run && <i className="absolute inset-x-0 bottom-0 h-1 bg-blue" style={{ width: `${(1 - s.research!.hoursLeft / s.research!.hoursTotal) * 100}%` }} />}</button></div>); })}
          </div>); })}
      </div></div>
    </Dock>
  );
}
