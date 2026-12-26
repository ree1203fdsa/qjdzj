import { useState } from 'react';
import { FACILITIES } from '../../game/data/facilities';
import { JOBS, JOB_IDS } from '../../game/data/staff';
import { assign, autoAssign, fire, giveBonus, hire, hireCost, refreshCandidates, train, trainCost } from '../../game/engine/actions';
import { allRooms, roomById, running } from '../../game/engine/util';
import { store, useGame } from '../../game/store';
import type { JobId, Staff } from '../../game/types';
import { STATUS } from '../RoomPanel';
import { fmt } from '../format';
import { Bar, Confirm, Dock, Portrait, Tabs, levelTone } from '../kit';

const TONE = { work: 'text-[#8fe0d3]', idle: 'text-sub', rest: 'text-[#8fc0f5]', strike: 'text-red', hurt: 'text-red' };
export function StaffPanel() {
  const { s, d } = useGame(), [tab, setTab] = useState<'crew' | 'hire'>('crew'), [job, setJob] = useState<JobId | 'all'>('all'), [sort, setSort] = useState<'job' | 'skill' | 'morale' | 'salary'>('job');
  const list = (tab === 'crew' ? s.staff : s.candidates).filter((p) => job === 'all' || p.job === job).sort((a, b) => (sort === 'job' ? JOB_IDS.indexOf(a.job) - JOB_IDS.indexOf(b.job) : sort === 'morale' ? a.morale - b.morale : b[sort] - a[sort]));
  const empty = Object.values(d.rooms).reduce((a, r) => a + Math.max(0, r.slots - r.crew.length), 0);
  const Head = ({ p }: { p: Staff }) => <><Portrait job={p.job} look={p.look} /><div className="min-w-0"><b className="text-[15px]">{p.name}</b><span className="block text-[12.5px] text-sub">{JOBS[p.job].name}, 레벨 {p.level}</span></div></>;
  const Skill = ({ p }: { p: Staff }) => <div className="w-24"><div className="flex justify-between text-[12.5px] text-sub"><span>숙련도</span><span className="num text-[14px] text-ink">{p.skill}</span></div><Bar v={p.skill} tone="#4a86d8" h={4} /></div>;
  return (
    <Dock title="직원 관리" width={800} onClose={() => store.open(null)} aside={<span className="text-[13px] text-sub">급여 하루 {fmt(d.salary)}원</span>}>
      <Tabs value={tab} onChange={setTab} items={[['crew', `재직 ${s.staff.length}명`], ['hire', `지원자 ${s.candidates.length}명`]]} />
      <div className="flex flex-wrap items-center gap-2 px-4 py-3">
        <select aria-label="직업 필터" className="field" value={job} onChange={(e) => setJob(e.target.value as JobId)}><option value="all">모든 직업</option>{JOB_IDS.map((j) => <option key={j} value={j}>{JOBS[j].name}</option>)}</select>
        <select aria-label="정렬" className="field" value={sort} onChange={(e) => setSort(e.target.value as 'job')}><option value="job">직업순</option><option value="skill">숙련도 높은 순</option><option value="salary">급여 높은 순</option>{tab === 'crew' && <option value="morale">사기 낮은 순</option>}</select><span className="flex-1" />
        {tab === 'crew' ? <><Confirm label={`상여금 ${fmt(s.staff.reduce((a, p) => a + p.salary, 0))}원`} ask="지급합니다" className="btn" onYes={() => store.act(giveBonus, 'good')} /><button className="btn btn-go" onClick={() => { const n = autoAssign(s); store.toast(n ? `${n}명을 전공에 맞춰 배치했습니다.` : '보낼 직원이나 맞는 자리가 없습니다.', n ? 'good' : 'bad'); }}>자동 배치</button></> : <button className="btn" onClick={() => store.act(refreshCandidates)}>공고 다시 내기 400원</button>}
      </div>
      <p className="px-4 pb-2 text-[13px] text-sub">{tab === 'crew' ? `빈 근무 자리 ${empty}개. 배치하지 않은 정비사는 낡은 시설을 돌아다니며 고친다.` : `매일 자정에 명단이 바뀐다. 남은 침상 ${Math.max(0, Math.floor(d.stats.housing - d.heads))}개.`}</p>
      <ul>
        {list.map((p) => tab === 'crew' ? (
          <li key={p.id} className="row flex flex-wrap items-center gap-x-3.5 gap-y-2 px-4 py-2.5">
            <div className="flex w-[156px] items-center gap-3"><Head p={p} /></div><Skill p={p} />
            <div className="w-20"><div className="text-[12.5px] text-sub">체력, 사기</div><div className="mt-1.5 space-y-1"><Bar v={p.energy} tone={levelTone(p.energy)} h={3} /><Bar v={p.morale} tone={levelTone(p.morale)} h={3} /></div></div>
            <div className="w-16 text-[13px]"><span className={TONE[p.status]}>{STATUS[p.status]}</span><span className="num block text-[14px]">{fmt(p.salary)}원</span></div>
            <select aria-label={`${p.name} 근무지`} className="field min-w-32 flex-1" value={p.roomId ?? ''} onChange={(e) => { const v = e.target.value || null; store.act((st) => assign(st, p.id, v)); }}>
              <option value="">배치 안 함</option>{allRooms(s).filter((r) => running(r) && (r.id === p.roomId || d.rooms[r.id].crew.length < d.rooms[r.id].slots)).sort((a, b) => Number(FACILITIES[b.fac!].jobs.includes(p.job)) - Number(FACILITIES[a.fac!].jobs.includes(p.job))).map((r) => <option key={r.id} value={r.id}>B{r.floor} {FACILITIES[r.fac!].name}{FACILITIES[r.fac!].jobs.includes(p.job) ? '' : ' (전공 아님)'}</option>)}{p.roomId && !running(roomById(s, p.roomId)!) && <option value={p.roomId}>공사 중인 시설</option>}
            </select>
            <div className="flex gap-1.5"><button className="btn btn-sm" title="숙련도 +5, 체력 -12" disabled={p.skill >= 100} onClick={() => store.act((st) => train(st, p.id))}>교육 {fmt(trainCost(p))}</button><Confirm label="해고" ask={`퇴직금 ${fmt(p.salary * 2)}`} onYes={() => store.act((st) => fire(st, p.id))} /></div>
          </li>
        ) : (
          <li key={p.id} className="row flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-2.5"><div className="flex w-[156px] items-center gap-3"><Head p={p} /></div><Skill p={p} /><div className="min-w-28 flex-1 text-[13px] leading-snug text-sub">급여 하루 <b className="num text-[14.5px] text-ink">{fmt(p.salary)}원</b><br />{JOBS[p.job].desc}</div><button className="btn btn-go" onClick={() => store.act((st) => hire(st, p.id), 'good')}>채용 {fmt(hireCost(p))}원</button></li>
        ))}
        {!list.length && <li className="px-4 py-8 text-center text-sub">조건에 맞는 사람이 없습니다.{tab === 'crew' && <> <button className="underline underline-offset-4" onClick={() => setTab('hire')}>지원자 보기</button></>}</li>}
      </ul>
    </Dock>
  );
}
