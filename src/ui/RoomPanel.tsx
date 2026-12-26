import { FACILITIES, ROOM_LOOK, lookTier } from '../game/data/facilities';
import { RES_NAME } from '../game/data/resources';
import { JOBS } from '../game/data/staff';
import { assign, demolish, demolishRefund, digCost, digRoom, repair, repairCost, toggleRoom, upgrade, upgradeCheck, upgradeCost, upgradeHours } from '../game/engine/actions';
import { roomById } from '../game/engine/util';
import { store, useGame } from '../game/store';
import type { Room } from '../game/types';
import { BuildList } from './BuildList';
import { Flow } from './Flow';
import { fmt, hours, pct } from './format';
import { Bar, Confirm, Cost, Dock, Portrait, RoomArt, Section, levelTone } from './kit';

export const STATUS = { work: '근무 중', idle: '대기', rest: '휴식', strike: '파업', hurt: '부상' };

export function RoomPanel({ id }: { id: string }) {
  const { s } = useGame(), r = roomById(s, id);
  if (!r) return null;
  const close = () => store.select(null), at = `지하 ${r.floor}층 ${r.slot + 1}호`;
  if (r.state === 'rock' || r.state === 'digging') return (
    <Dock side="right" width={384} title={at} onClose={close}>
      <Section title={r.state === 'rock' ? '아직 파지 않은 암반' : '굴착 중'}>
        {r.state === 'rock' ? <>
          <p className="mb-3 text-sub">굴착하면 방 하나가 생긴다. 철 {6 + r.floor * 2}, 구리 {4 + Math.round(r.floor * 1.5)}도 함께 나온다. 깊은 층일수록 비싸고 많이 나온다.</p>
          <div className="flex items-center justify-between"><Cost cost={{ money: digCost(r.floor) }} /><button className="btn btn-go" onClick={() => store.act((st) => digRoom(st, r), 'build')}>굴착 시작</button></div>
        </> : <Progress r={r} />}
      </Section>
    </Dock>
  );
  if (r.state === 'empty') return <Dock side="right" width={420} title={`${at}, 빈 방`} onClose={close}><BuildList room={r} /></Dock>;
  return <Facility r={r} at={at} close={close} />;
}
const Progress = ({ r }: { r: Room }) => <div><Bar v={r.hoursTotal - r.hoursLeft} max={r.hoursTotal} h={10} /><p className="mt-1.5 text-sub">{hours(r.hoursLeft)} 남음</p></div>;

function Facility({ r, at, close }: { r: Room; at: string; close: () => void }) {
  const { s, d } = useGame(), f = FACILITIES[r.fac!], i = d.rooms[r.id];
  const ev = s.events.find((e) => e.roomId === r.id);
  const err = upgradeCheck(s, r), nextLook = r.level < 10 && lookTier(r.level + 1) > lookTier(r.level);
  const open = s.staff.filter((p) => p.roomId !== r.id && p.status !== 'hurt').sort((a, b) => Number(f.jobs.includes(b.job)) - Number(f.jobs.includes(a.job)) || Number(!!a.roomId) - Number(!!b.roomId) || b.skill - a.skill);
  return (
    <Dock side="right" width={400} title={f.name} onClose={close} aside={<span className="text-[13px] text-sub">{at}</span>}>
      <div className="relative"><RoomArt id={r.fac!} level={r.level} live className="h-[176px] w-full max-md:h-[120px]" />
        <div className="absolute bottom-2 left-3 flex items-end gap-2 bg-[#0a121d]/85 px-2.5 py-1"><b className="num text-[22px] leading-6">레벨 {r.level}</b><span className="text-[12.5px] text-sub">{ROOM_LOOK[lookTier(r.level)]}</span></div></div>
      {ev && <button className="btn btn-warn m-3 w-[calc(100%-24px)]" onClick={() => store.openEvent(ev.uid)}>사건 발생. 대응 방법 고르기</button>}
      {r.state === 'building' && <Section title="공사 중"><Progress r={r} /></Section>}
      {i && <>
        <Section title={r.enabled ? `운영 효율 ${pct(i.eff)}` : '가동 정지'} aside={r.fac !== 'command' && <button className="btn btn-sm" onClick={() => store.act((st) => toggleRoom(st, r))}>{r.enabled ? '가동 멈추기' : '다시 가동'}</button>}>
          <Bar v={i.eff} max={1.5} tone={levelTone(i.eff * 100)} h={8} />
          <p className="mb-2 mt-2 text-[12.5px] leading-relaxed text-sub">직원 {pct(i.staffF)} × 자원 {pct(i.supplyF)} × 시설 상태 {pct(i.condF)}{i.adjF > 1 && ` × 이웃 연동 ${pct(i.adjF)}`}{Math.abs(i.otherF - 1) > 0.005 && ` × 벙커 전체 ${pct(i.otherF)}`}{i.faulted && <span className="text-red"> 사건이 해결될 때까지 멈춘다.</span>}{i.short && !i.faulted && <span className="text-amber"> {RES_NAME[i.short]} 부족으로 느려졌다.</span>}</p>
          <Flow def={f} level={r.level} eff={i.eff} /><p className="mt-1.5 text-[12.5px] text-dim">하루 기준. 연구와 사건 보정은 자원 관리에 반영된다. 유지비 {fmt(i.upkeep)}원</p>
        </Section>
        <Section title={`근무자 ${i.crew.length}/${i.slots}`} aside={<span className="text-[12.5px] text-dim">{f.jobs.map((j) => JOBS[j].name).join(', ')}</span>}>
          {i.crew.map((p) => <div key={p.id} className="row flex items-center gap-3 py-2"><Portrait job={p.job} look={p.look} /><div className="min-w-0 flex-1"><b>{p.name}</b><span className="block text-[12.5px] text-sub">{JOBS[p.job].name}, 숙련도 {p.skill}, {STATUS[p.status]}</span></div>{!f.jobs.includes(p.job) && <span className="text-[12.5px] text-amber">전공 아님</span>}<button className="btn btn-sm" onClick={() => store.act((st) => assign(st, p.id, null))}>빼기</button></div>)}
          {i.crew.length < i.slots && (open.length ? <select aria-label="직원 배치" className="field mt-2 w-full" value="" onChange={(e) => { const v = e.target.value; store.act((st) => assign(st, v, r.id)); }}><option value="">직원을 골라 배치</option>{open.map((p) => <option key={p.id} value={p.id}>{p.name} ({JOBS[p.job].name}, 숙련도 {p.skill}){f.jobs.includes(p.job) ? '' : ' 전공 아님'}{p.roomId ? ` / ${FACILITIES[roomById(s, p.roomId)!.fac!].name}에서 옮김` : ''}</option>)}</select> : <button className="btn mt-2" onClick={() => store.open('staff')}>직원 채용하러 가기</button>)}
        </Section>
        <Section title={`시설 상태 ${Math.round(r.condition)}%`} aside={<button className="btn btn-sm" disabled={r.condition > 98} onClick={() => store.act((st) => repair(st, r), 'build')}>수리</button>}><Bar v={r.condition} tone={levelTone(r.condition)} />{r.condition <= 98 && <div className="mt-2"><Cost cost={repairCost(r)} /></div>}{r.condition < 60 && <p className="mt-1.5 text-[12.5px] text-amber">60% 아래로 떨어지면 효율이 줄고 사고가 잦아진다.</p>}</Section>
        {r.state === 'upgrading' ? <Section title={`레벨 ${r.level + 1} 공사 중`}><Progress r={r} /><p className="mt-1 text-[12.5px] text-dim">끝날 때까지 절반만 가동한다.</p></Section> : r.level < 10 && (
          <Section title={`레벨 ${r.level + 1}로 업그레이드`} aside={<span className="text-[12.5px] text-dim">{hours(upgradeHours(r) / d.buildSpeed)}</span>}>
            <Flow def={f} level={r.level + 1} eff={i.eff} />{nextLook && <p className="mt-1 text-[12.5px] text-[#8fc0f5]">내부가 {ROOM_LOOK[lookTier(r.level + 1)]}로 바뀐다.</p>}{Math.floor(r.level / 3) > Math.floor((r.level - 1) / 3) && <p className="mt-1 text-[12.5px] text-[#8fc0f5]">근무 정원이 한 명 늘어난다.</p>}
            <div className="mt-2.5 flex items-center justify-between gap-3"><Cost cost={upgradeCost(s, r)} /><button className="btn btn-go" disabled={!!err && err.includes('연구')} onClick={() => store.act((st) => upgrade(st, r), 'build')}>업그레이드</button></div>{err && <p className="mt-1.5 text-[12.5px] text-amber">{err}</p>}
          </Section>)}
      </>}
      {r.fac !== 'command' && <Section title="철거" aside={<Confirm label="철거하기" ask="정말 철거합니다" onYes={() => { if (store.act((st) => demolish(st, r), 'build')) store.select(null); }} />}><p className="text-[13px] text-sub">들인 돈의 35%인 {fmt(demolishRefund(r))}원을 돌려받는다.</p></Section>}
    </Dock>
  );
}
