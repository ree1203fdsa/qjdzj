import { MAX_FLOORS } from '../../game/data/facilities';
import { floorReq, openFloor, openFloorCheck } from '../../game/engine/actions';
import { heads } from '../../game/engine/util';
import { store, useGame } from '../../game/store';
import { BuildList } from '../BuildList';
import { hours } from '../format';
import { Bar, Cost, Dock, Section } from '../kit';

export function BuildPanel() {
  const { s, d } = useGame(), n = s.floors.length + 1, q = floorReq(n), err = openFloorCheck(s), empty = s.floors.flatMap((f) => f.rooms).filter((r) => r.state === 'empty').length;
  return (
    <Dock title="시설 건설" width={480} onClose={() => store.open(null)} aside={<span className="text-[13px] text-sub">빈 방 {empty}칸</span>}>
      {n <= MAX_FLOORS && <Section title={s.floorDig ? `지하 ${s.floorDig.n}층 굴착 중` : `지하 ${n}층 열기`} aside={!s.floorDig && <button className="btn btn-go" onClick={() => store.act(openFloor, 'build')}>굴착 시작</button>}>
        {s.floorDig ? <><Bar v={s.floorDig.hoursTotal - s.floorDig.hoursLeft} max={s.floorDig.hoursTotal} h={10} /><p className="mt-1.5 text-sub">{hours(s.floorDig.hoursLeft / d.buildSpeed)} 남음</p></> : <>
          <div className="flex flex-wrap items-center gap-x-4"><Cost cost={{ money: q.money }} /><span className={heads(s) < q.heads ? 'text-red' : 'text-sub'}>인원 {heads(s)}/{q.heads}명</span><span className="text-dim">{hours(q.hours / d.buildSpeed)}</span></div>{err && <p className="mt-1 text-[12.5px] text-amber">{err}</p>}</>}
      </Section>}
      <BuildList />
    </Dock>
  );
}
