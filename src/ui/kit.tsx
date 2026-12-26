import { useEffect, useRef, useState, type ReactNode } from 'react';
import { RES_NAME } from '../game/data/resources';
import type { FacId, JobId, ResId, ResMap } from '../game/types';
import { JOBS } from '../game/data/staff';
import { FACILITIES } from '../game/data/facilities';
import { store } from '../game/store';
import { person, rect } from '../render/prims';
import { RH, drawRoom, roomW } from '../render/rooms';
import { fmt } from './format';
import { ResIcon } from './icons';

export function Dock({ title, aside, side = 'left', width, onClose, children }: { title: ReactNode; aside?: ReactNode; side?: 'left' | 'right'; width: number; onClose: () => void; children: ReactNode }) {
  return (
    <section style={{ ['--w' as string]: `${width}px` }}
      className={`dock pointer-events-auto absolute z-20 flex flex-col inset-x-0 bottom-0 max-md:h-[68%] md:bottom-3 md:top-3 md:rounded-[4px] md:w-[min(var(--w),calc(100%-24px))] ${side === 'left' ? 'md:left-3 md:right-auto slide-l' : 'md:right-3 md:left-auto slide-r'}`}>
      <header className="flex min-h-12 shrink-0 items-center gap-3 bg-raised px-4 md:rounded-t-[4px]">
        <h2 className="flex-1 truncate text-[17px] font-bold">{title}</h2>{aside}
        <button className="btn btn-sm" onClick={onClose} aria-label="닫기">닫기</button>
      </header>
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">{children}</div>
    </section>
  );
}
export function Tabs<T extends string>({ value, items, onChange }: { value: T; items: [T, string][]; onChange: (v: T) => void }) {
  return (
    <div role="tablist" className="flex shrink-0 gap-px overflow-x-auto bg-well px-3 pt-2">
      {items.map(([id, label]) => (
        <button key={id} role="tab" aria-selected={value === id} onClick={() => { store.sound('tap'); onChange(id); }}
          className={`min-h-10 shrink-0 rounded-t-[3px] px-4 text-[13.5px] font-semibold ${value === id ? 'bg-panel text-ink shadow-[inset_0_2px_0_#3fc1b0]' : 'bg-[#101c2b] text-dim hover:text-ink'}`}>{label}</button>
      ))}
    </div>
  );
}
export const Section = ({ title, aside, children }: { title: string; aside?: ReactNode; children: ReactNode }) => (
  <div className="px-4 py-4 [&+&]:border-t [&+&]:border-[#070d16] [&+&]:shadow-[inset_0_1px_0_#22364c]">
    <div className="mb-2 flex flex-wrap items-center justify-between gap-2"><h3 className="text-[14.5px] font-bold">{title}</h3>{aside}</div>{children}
  </div>
);
export function Bar({ v, max = 100, tone, h = 6 }: { v: number; max?: number; tone?: string; h?: number }) {
  const k = max > 0 ? Math.max(0, Math.min(1, v / max)) : 0;
  return <div className="w-full overflow-hidden bg-[#070d16]" style={{ height: h }}><div className="h-full transition-[width] duration-300" style={{ width: `${k * 100}%`, background: tone ?? '#3fc1b0' }} /></div>;
}
export const levelTone = (v: number) => (v < 35 ? '#e8705f' : v < 60 ? '#dba645' : '#3fc1b0');
export function Cost({ cost }: { cost: ResMap }) {
  const s = store.state!;
  return (
    <span className="flex flex-wrap gap-x-3 gap-y-0.5">
      {(Object.entries(cost) as [ResId, number][]).map(([r, v]) => (
        <span key={r} title={RES_NAME[r]} className={`num inline-flex items-center gap-1 text-[15px] ${s.res[r] < v ? 'text-red' : 'text-ink'}`}><ResIcon id={r} size={15} />{fmt(v)}<span className="sr-only">{RES_NAME[r]}</span></span>
      ))}
    </span>
  );
}
/** 시설 그림. 게임 화면과 같은 그리기 코드를 쓰므로 레벨에 따라 모습이 달라진다. */
export function RoomArt({ id, level = 1, className = '', live }: { id: FacId; level?: number; className?: string; live?: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null), size = FACILITIES[id].size;
  useEffect(() => {
    const c = ref.current!, g = c.getContext('2d')!, w = roomW(size), k = 2;
    c.width = w * k; c.height = RH * k;
    let raf = 0;
    const draw = (t: number) => { g.setTransform(k, 0, 0, k, 0, 0); g.clearRect(0, 0, w, RH); drawRoom(g, 0, 0, id, size, level, 0.15, 0, t, 1, 0); };
    if (live && !store.state?.settings.reduceMotion) { const loop = (n: number) => { draw(n / 1000); raf = requestAnimationFrame(loop); }; raf = requestAnimationFrame(loop); } else draw(1.3);
    return () => cancelAnimationFrame(raf);
  }, [id, level, size, live]);
  return <canvas ref={ref} role="img" aria-label={FACILITIES[id].name} className={`block object-cover ${className}`} style={{ aspectRatio: `${roomW(size)}/${RH}` }} />;
}
export function Portrait({ job, look }: { job: JobId; look: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const g = ref.current!.getContext('2d')!; g.setTransform(1, 0, 0, 1, 0, 0); rect(g, 0, 0, 80, 80, '#22394f'); rect(g, 0, 52, 80, 28, '#1a2c3f'); person(g, 40, 150, JOBS[job].color, look, 0, 1, 4.2);
  }, [job, look]);
  return <canvas ref={ref} width={80} height={80} className="size-10 shrink-0 rounded-[3px]" aria-hidden />;
}
/** 되돌릴 수 없는 버튼은 한 번 더 눌러야 실행된다. */
export function Confirm({ label, ask, onYes, disabled, className = 'btn btn-sm' }: { label: string; ask: string; onYes: () => void; disabled?: boolean; className?: string }) {
  const [on, set] = useState(false);
  useEffect(() => { if (!on) return; const t = setTimeout(() => set(false), 3500); return () => clearTimeout(t); }, [on]);
  return <button disabled={disabled} className={on ? className.replace('btn-go', '') + ' btn-warn' : className} onClick={() => { if (on) { set(false); onYes(); } else set(true); }}>{on ? ask : label}</button>;
}
export function Choice<T extends string>({ value, items, onChange }: { value: T; items: [T, string, string][]; onChange: (v: T) => void }) {
  return (
    <div role="radiogroup" className="grid gap-1.5" style={{ gridTemplateColumns: `repeat(auto-fit,minmax(118px,1fr))` }}>
      {items.map(([id, name, note]) => (
        <button key={id} role="radio" aria-checked={value === id} onClick={() => onChange(id)} className={`rounded-[3px] px-3 py-2 text-left ${value === id ? 'bg-[#1d5a57] shadow-[inset_0_0_0_1px_#3fc1b0]' : 'bg-raised hover:bg-[#1d3049]'}`}>
          <b className="block text-[13.5px]">{name}</b><span className={`block text-[12px] leading-snug ${value === id ? 'text-[#c4ece6]' : 'text-sub'}`}>{note}</span>
        </button>
      ))}
    </div>
  );
}
/** 이름과 증감이 나란히 놓이는 내역 줄 */
export function Parts({ items, unit = '' }: { items: [string, number][]; unit?: string }) {
  return <dl className="grid gap-x-5 sm:grid-cols-2">{items.filter(([, v]) => Math.abs(v) >= 0.5).map(([k, v]) => <div key={k} className="row flex justify-between py-1"><dt className="text-sub">{k}</dt><dd className={`num text-[15px] ${v < 0 ? 'text-red' : ''}`}>{v > 0 ? '+' : ''}{Math.round(v)}{unit}</dd></div>)}</dl>;
}
