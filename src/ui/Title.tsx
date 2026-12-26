import { useEffect, useState } from 'react';
import { FACILITY_LIST } from '../game/data/facilities';
import { store } from '../game/store';
import { SLOT_NAME, listSaves, load, usePlayerCode } from '../save/saves';
import { parseCode, type SaveMeta } from '../save/cloud';
import { dateOf, fmt, played } from './format';
import { RoomArt } from './kit';

const WALL = [['command', 6], ['hydro', 8], ['generator', 4], ['dorm', 5], ['lab', 7], ['canteen', 4], ['server', 9], ['waterTank', 6], ['medbay', 7], ['recycler', 3], ['oxygen', 5], ['security', 6]] as const;

export function Title() {
  const [saves, setSaves] = useState<SaveMeta[] | null>(null), [name, setName] = useState('제7 벙커'), [mode, setMode] = useState<'main' | 'new' | 'code'>('main'), [code, setCode] = useState(''), [busy, setBusy] = useState(false);
  useEffect(() => { void listSaves().then(setSaves); }, []);
  const resume = async (m: SaveMeta) => {
    setBusy(true);
    try { const s = await load(m); if (s) return store.start(s); store.toast('저장 파일을 읽을 수 없습니다.', 'bad'); } catch { store.toast('클라우드에 연결하지 못했습니다.', 'bad'); }
    setBusy(false);
  };
  const link = async () => {
    const c = parseCode(code); if (!c) return store.toast('코드는 영문과 숫자 20자리입니다.', 'bad');
    setBusy(true);
    try { if (await usePlayerCode(c)) { setSaves(await listSaves()); setMode('main'); } else store.toast('이 코드로 저장된 벙커가 없습니다.', 'bad'); } catch { store.toast('클라우드에 연결하지 못했습니다.', 'bad'); }
    setBusy(false);
  };
  const last = saves?.[0];
  return (
    <div className="relative h-full overflow-y-auto bg-abyss">
      <div className="pointer-events-none absolute inset-0 grid grid-cols-2 content-center gap-x-2 gap-y-4 overflow-hidden md:grid-cols-4" aria-hidden>
        {WALL.map(([id, lv]) => <div key={id} className="border-b-[10px] border-[#525c66]"><RoomArt id={FACILITY_LIST.find((f) => f.id === id)!.id} level={lv} live className="w-full" /></div>)}
      </div>
      <div className="absolute inset-0 bg-[linear-gradient(90deg,#070d16_22%,rgb(7_13_22/.72)_46%,rgb(7_13_22/0)_72%)] max-md:bg-[#070d16]/80" />
      <div className="relative flex min-h-full max-w-[540px] flex-col justify-center gap-6 px-[max(6vw,20px)] py-10 md:max-w-[620px]">
        <div><h1 className="text-[clamp(40px,7vw,68px)] font-bold leading-[0.98]">PROJECT<br />UNDERGROUND</h1><p className="mt-4 max-w-md text-[16px] leading-relaxed text-sub">지상은 끝났고 땅속은 아직 비어 있다. 전기를 돌리고 물을 끌어올려 사람들을 살려라.</p></div>
        {mode === 'main' && (
          <div className="grid gap-2">
            {saves === null && <p className="text-sub">저장된 벙커를 찾는 중</p>}
            {last && <button disabled={busy} onClick={() => void resume(last)} className="btn btn-go !justify-between !px-5 !py-3 !text-[17px]"><span>이어하기</span><span className="truncate text-[13.5px] font-medium">{last.name}, {dateOf(last.time).day}일째</span></button>}
            <button disabled={busy} onClick={() => setMode('new')} className={`btn !justify-start !px-5 !py-3 !text-[17px] ${!last && saves ? 'btn-go' : ''}`}>새 벙커</button>
            <button disabled={busy} onClick={() => setMode('code')} className="btn !justify-start !px-5 !py-2.5">다른 기기에서 이어하기</button>
            {saves && saves.length > 0 && <div className="mt-3 bg-panel/90">{saves.map((m) => <button key={m.slot} disabled={busy} onClick={() => void resume(m)} className="row flex w-full items-center gap-4 px-4 py-2.5 text-left hover:bg-raised"><span className="w-[72px] shrink-0 text-[13px] text-sub">{SLOT_NAME[m.slot]}</span><span className="min-w-0 flex-1"><b className="block truncate">{m.name}</b><span className="text-[12.5px] text-sub">{dateOf(m.time).day}일째, 지하 {m.floors}층, {m.people}명, {fmt(m.money)}원</span></span><span className="text-right text-[12.5px] text-dim">{played(m.playSeconds)}<br />{new Date(m.savedAt).toLocaleDateString('ko-KR', { month: 'numeric', day: 'numeric' })}</span></button>)}</div>}
          </div>
        )}
        {mode === 'new' && (
          <form className="grid gap-3" onSubmit={(e) => { e.preventDefault(); store.create(name.trim() || '제7 벙커'); }}>
            <label className="grid gap-1.5 font-semibold" htmlFor="bname">벙커 이름<input id="bname" className="field !min-h-12 !text-[17px]" maxLength={14} value={name} onChange={(e) => setName(e.target.value)} autoFocus /></label>
            {saves?.some((m) => m.slot === 'auto') && <p className="text-[13.5px] text-amber">자동 저장된 벙커를 새 게임이 덮어씁니다. 남기려면 먼저 이어한 뒤 설정에서 저장 칸에 옮기세요.</p>}
            <div className="flex gap-2"><button className="btn btn-go !px-7 !py-2.5 !text-[16px]">운영 시작</button><button type="button" className="btn" onClick={() => setMode('main')}>뒤로</button></div>
          </form>
        )}
        {mode === 'code' && (
          <form className="grid gap-3" onSubmit={(e) => { e.preventDefault(); void link(); }}>
            <label className="grid gap-1.5 font-semibold" htmlFor="pcode">이어하기 코드<input id="pcode" className="field num !min-h-12 !text-[18px]" placeholder="ABCD-EFGH-JKLM-NPQR-STUV" value={code} onChange={(e) => setCode(e.target.value)} autoFocus /></label>
            <p className="text-[13.5px] text-sub">쓰던 기기의 설정 메뉴에 적힌 코드입니다. 연결하면 이 기기에 있던 저장 목록은 그 코드의 목록으로 바뀝니다.</p>
            <div className="flex gap-2"><button disabled={busy} className="btn btn-go">연결</button><button type="button" className="btn" onClick={() => setMode('main')}>뒤로</button></div>
          </form>
        )}
      </div>
    </div>
  );
}
