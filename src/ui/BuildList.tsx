import { useState } from 'react';
import { CAT_NAME, FACILITY_LIST } from '../game/data/facilities';
import { UNLOCK_TECH } from '../game/data/research';
import { JOBS } from '../game/data/staff';
import { build, buildCheck, buildCost } from '../game/engine/actions';
import { allRooms } from '../game/engine/util';
import { store, useGame } from '../game/store';
import type { FacCat, FacilityDef, Room } from '../game/types';
import { hours } from './format';
import { Cost, RoomArt, Tabs } from './kit';
import { Flow } from './Flow';

/** 방을 먼저 골랐으면 바로 짓고, 아니면 지을 방을 찍는 상태로 들어간다. */
export function BuildList({ room }: { room?: Room }) {
  const [cat, setCat] = useState<FacCat>('production'), { s } = useGame();
  const go = (f: FacilityDef) => {
    if (!room) return store.place(f.id);
    if (store.act((st) => build(st, f.id, room), 'build')) store.toast(`${f.name} 공사 시작`);
  };
  return (
    <>
      <Tabs value={cat} onChange={setCat} items={(Object.keys(CAT_NAME) as FacCat[]).map((c) => [c, CAT_NAME[c]])} />
      <ul>
        {FACILITY_LIST.filter((f) => f.cat === cat).map((f) => {
          const tech = UNLOCK_TECH[f.id], locked = tech && !s.techs.includes(tech.id), have = allRooms(s).filter((r) => r.fac === f.id).length;
          const err = room ? buildCheck(s, f.id, room) : f.unique && have ? '벙커에 하나만 지을 수 있습니다.' : null;
          return (
            <li key={f.id} className="row grid grid-cols-[132px_1fr] gap-x-3.5 gap-y-2 px-4 py-3.5 max-sm:grid-cols-[96px_1fr]">
              <div className="relative self-start"><RoomArt id={f.id} level={1} className={`h-[82px] w-full max-sm:h-[62px] ${locked ? 'brightness-[.35] saturate-0' : ''}`} />{have > 0 && <span className="absolute bottom-1 left-1 bg-[#0a121d]/85 px-1.5 text-[12px]">{have}곳</span>}</div>
              <div className="min-w-0">
                <div className="flex items-baseline justify-between gap-2"><b className="text-[15.5px]">{f.name}</b><span className="shrink-0 text-[12.5px] text-dim">{f.size === 2 ? '두 칸, ' : ''}{hours(f.hours)}</span></div>
                <p className="mt-0.5 text-[13px] leading-snug text-sub">{f.desc}</p>
                <div className="mt-1.5"><Flow def={f} level={1} /></div>
              </div>
              <div className="col-span-2 flex flex-wrap items-center justify-between gap-2">
                <div><Cost cost={buildCost(s, f.id, room?.floor ?? 1)} /><span className="text-[12.5px] text-dim">맞는 직군: {f.jobs.map((j) => JOBS[j].name).join(', ')}</span></div>
                {locked ? <button className="btn btn-sm" onClick={() => store.open('research')}>{tech.name} 연구 필요</button> : <button className="btn btn-go" disabled={!!err && !err.includes('모자')} title={err ?? undefined} onClick={() => go(f)}>{room ? '여기에 짓기' : '자리 고르기'}</button>}
              </div>
              {err && !locked && <p className="col-span-2 text-[12.5px] text-amber">{err}</p>}
            </li>
          );
        })}
      </ul>
    </>
  );
}
