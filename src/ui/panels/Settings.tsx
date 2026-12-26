import { useEffect, useRef, useState } from 'react';
import { store, useGame } from '../../game/store';
import { SLOTS, SLOT_NAME, cloudStatus, listSaves, load, parseFile, playerCode, remove } from '../../save/saves';
import { formatCode, type SaveMeta } from '../../save/cloud';
import { dateOf, fmt, played } from '../format';
import { Confirm, Dock, Section } from '../kit';

const CLOUD = { unknown: '클라우드 확인 중', ok: '클라우드 연결됨', offline: '클라우드에 닿지 않음. 이 기기에는 저장된다', denied: '클라우드 쓰기 권한 없음. Firebase 규칙을 확인해야 한다' };
export function SettingsPanel() {
  const { s } = useGame(), [saves, setSaves] = useState<SaveMeta[]>([]), file = useRef<HTMLInputElement>(null), set = s.settings;
  const refresh = () => listSaves().then(setSaves); useEffect(() => { void refresh(); }, []);
  const Toggle = ({ k, label, note }: { k: 'pauseOnEvent' | 'sound' | 'reduceMotion'; label: string; note: string }) => <label className="row flex cursor-pointer items-center justify-between gap-4 py-2.5"><span><b>{label}</b><span className="block text-[12.5px] text-sub">{note}</span></span><input type="checkbox" role="switch" className="peer sr-only" checked={set[k]} onChange={(e) => { const v = e.target.checked; store.act((st) => { st.settings[k] = v; return null; }); }} /><span aria-hidden className={`relative h-7 w-13 shrink-0 rounded-[3px] peer-focus-visible:outline-2 peer-focus-visible:outline-[#8fd8ff] ${set[k] ? 'bg-[#1f7a70]' : 'bg-well shadow-[inset_0_0_0_1px_#2a4159]'}`}><i className={`absolute top-1 h-5 w-5 rounded-[2px] transition-[left] ${set[k] ? 'left-7 bg-white' : 'left-1 bg-dim'}`} /></span></label>;
  const download = () => { const a = document.createElement('a'), u = URL.createObjectURL(new Blob([JSON.stringify(s)], { type: 'application/json' })); a.href = u; a.download = `${s.name}-${dateOf(s.time).day}일째.json`; a.click(); setTimeout(() => URL.revokeObjectURL(u), 1000); };
  return (
    <Dock title="설정" width={560} onClose={() => store.open(null)}>
      <Section title="저장" aside={<span className={`text-[12.5px] ${cloudStatus === 'ok' ? 'text-[#8fe0d3]' : 'text-amber'}`}>{CLOUD[cloudStatus]}</span>}>
        {SLOTS.map((slot) => { const m = saves.find((x) => x.slot === slot); return (
          <div key={slot} className="row flex flex-wrap items-center gap-2 py-2.5"><div className="min-w-40 flex-1"><b>{SLOT_NAME[slot]}</b><span className="block text-[12.5px] text-sub">{m ? `${m.name}, ${dateOf(m.time).day}일째, 지하 ${m.floors}층, ${fmt(m.money)}원` : '비어 있음'}</span>{m && <span className="block text-[12.5px] text-dim">{new Date(m.savedAt).toLocaleString('ko-KR', { dateStyle: 'short', timeStyle: 'short' })}, 플레이 {played(m.playSeconds)}</span>}</div>
            {m && slot !== 'auto' ? <Confirm label="저장" ask="덮어씁니다" onYes={() => void store.save(slot).then(refresh)} /> : <button className="btn btn-sm" onClick={() => void store.save(slot).then(refresh)}>저장</button>}
            {m && <Confirm label="불러오기" ask="지금 진행을 버립니다" onYes={() => void load(m).then((v) => (v ? store.start(v) : store.toast('저장 파일을 읽을 수 없습니다.', 'bad'))).catch(() => store.toast('클라우드에 연결하지 못했습니다.', 'bad'))} />}
            {m && slot !== 'auto' && <Confirm label="삭제" ask="정말 지웁니다" onYes={() => void remove(slot).then(refresh)} />}</div>); })}
        <label className="mt-3 flex items-center justify-between gap-3">자동 저장 간격<select className="field" value={set.autosaveMin} onChange={(e) => { const v = +e.target.value; store.act((st) => { st.settings.autosaveMin = v; return null; }); }}>{[1, 3, 5, 10].map((v) => <option key={v} value={v}>{v}분</option>)}</select></label>
      </Section>
      <Section title="다른 기기에서 이어하기" aside={<button className="btn btn-sm" onClick={() => void navigator.clipboard.writeText(formatCode(playerCode())).then(() => store.toast('코드를 복사했습니다.'), () => store.toast('복사하지 못했습니다. 직접 적어 두세요.', 'bad'))}>복사</button>}><p className="num select-all bg-well px-3 py-2 text-[18px]">{formatCode(playerCode())}</p><p className="mt-1.5 text-[13px] text-sub">시작 화면에서 이 코드를 넣으면 저장 목록이 그대로 열린다. 코드를 아는 사람은 저장을 고칠 수 있으니 공개하지 않는다.</p></Section>
      <Section title="진행"><Toggle k="pauseOnEvent" label="사건이 터지면 멈추기" note="끄면 시간이 흐르는 동안 왼쪽 위 알림으로만 뜬다." /><Toggle k="sound" label="효과음" note="버튼, 공사, 경보 소리" /><Toggle k="reduceMotion" label="움직임 줄이기" note="사람과 기계의 움직임, 화면 전환을 멈춘다." /></Section>
      <Section title="저장 파일"><div className="flex flex-wrap gap-2"><button className="btn" onClick={download}>파일로 내보내기</button><button className="btn" onClick={() => file.current!.click()}>파일 불러오기</button><input ref={file} type="file" accept="application/json,.json" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) void f.text().then((t) => { const v = parseFile(t); if (v) store.start(v); else store.toast('이 게임의 저장 파일이 아닙니다.', 'bad'); }); }} /></div></Section>
      <Section title="조작법"><p className="text-[13.5px] leading-relaxed text-sub">끌어서 이동하고 휠이나 두 손가락으로 확대한다. 스페이스는 정지, 숫자 1부터 9는 메뉴, Esc는 닫기다.</p></Section>
      <Section title="게임 나가기" aside={<button className="btn" onClick={() => void store.save('auto').then(() => store.quit())}>저장하고 시작 화면으로</button>}><span /></Section>
    </Dock>
  );
}
