import { useLayoutEffect, useRef, useState } from 'react';
import { fmt } from './format';

/** 어두운 패널(#0e1826) 위에서 색각 이상 구분 검사를 통과한 순서 고정 팔레트 */
export const SERIES = ['#2aa79b', '#4a86d8', '#c98a2b'];
export interface Line { name: string; data: number[]; color?: string }

function useWidth() {
  const ref = useRef<HTMLDivElement>(null), [w, set] = useState(0);
  useLayoutEffect(() => { const ro = new ResizeObserver(([e]) => set(e.contentRect.width)); ro.observe(ref.current!); return () => ro.disconnect(); }, []);
  return [ref, w] as const;
}
function ticks(lo: number, hi: number) {
  const raw = (hi - lo || 1) / 3, p = 10 ** Math.floor(Math.log10(raw)), step = [1, 2, 2.5, 5, 10].map((m) => m * p).find((v) => v >= raw)!;
  const out: number[] = []; for (let v = Math.floor(lo / step) * step; v < hi + step * 0.999; v += step) out.push(v);
  return out;
}
const Legend = ({ lines }: { lines: { name: string; color: string }[] }) => (
  <div className="mb-1 flex flex-wrap gap-x-4 text-[12.5px] text-sub">{lines.map((l) => <span key={l.name} className="inline-flex items-center gap-1.5"><i className="h-[3px] w-3.5" style={{ background: l.color }} />{l.name}</span>)}</div>
);

export function LineChart({ lines, labels, height = 170, unit = '', zero = true }: { lines: Line[]; labels: string[]; height?: number; unit?: string; zero?: boolean }) {
  const [ref, w] = useWidth(), [at, setAt] = useState<number | null>(null);
  const n = labels.length, all = lines.flatMap((l) => l.data), colors = lines.map((l, i) => l.color ?? SERIES[i]);
  const tk = ticks(zero ? Math.min(0, ...all) : Math.min(...all), Math.max(...all, zero ? 1 : -Infinity)), lo = tk[0], hi = tk[tk.length - 1];
  const L = 46, R = 12, T = 8, B = 22, x = (i: number) => L + ((w - L - R) * i) / Math.max(1, n - 1), y = (v: number) => T + (height - T - B) * (1 - (v - lo) / (hi - lo || 1));
  if (n < 2) return <div ref={ref} className="grid place-items-center bg-well text-dim" style={{ height }}>몇 시간 더 운영하면 기록이 쌓입니다.</div>;
  const i = at ?? n - 1;
  return (
    <div ref={ref} className="relative">
      {lines.length > 1 && <Legend lines={lines.map((l, k) => ({ name: l.name, color: colors[k] }))} />}
      {w > 0 && <svg width={w} height={height} className="block touch-pan-y" role="img" aria-label={`${lines.map((l) => l.name).join(', ')} 추이`}
        onPointerMove={(e) => { const b = e.currentTarget.getBoundingClientRect(); setAt(Math.max(0, Math.min(n - 1, Math.round(((e.clientX - b.left - L) / (w - L - R)) * (n - 1))))); }} onPointerLeave={() => setAt(null)}>
        {tk.map((v) => <g key={v}><line x1={L} x2={w - R} y1={y(v)} y2={y(v)} stroke="#1f3247" /><text x={L - 7} y={y(v) + 4} textAnchor="end" fontSize="12" fill="#8fa4b3" className="num">{fmt(v)}</text></g>)}
        {[0, Math.floor((n - 1) / 2), n - 1].map((k, q) => <text key={q} x={x(k)} y={height - 5} fontSize="12" fill="#8fa4b3" textAnchor={['start', 'middle', 'end'][q] as 'start'}>{labels[k]}</text>)}
        {lines.map((l, k) => { const p = l.data.map((v, j) => `${j ? 'L' : 'M'}${x(j).toFixed(1)} ${y(v).toFixed(1)}`).join(''); return <g key={l.name}>{lines.length === 1 && <path d={`${p}L${x(n - 1)} ${y(Math.max(lo, 0))}L${x(0)} ${y(Math.max(lo, 0))}Z`} fill={colors[k]} opacity=".12" />}<path d={p} fill="none" stroke={colors[k]} strokeWidth="2" strokeLinejoin="round" /></g>; })}
        {at !== null && <line x1={x(i)} x2={x(i)} y1={T} y2={height - B} stroke="#6d8699" />}
        {lines.map((l, k) => <circle key={l.name} cx={x(i)} cy={y(l.data[i])} r="4" fill={colors[k]} stroke="#0e1826" strokeWidth="2" />)}
      </svg>}
      {at !== null && <div className="pointer-events-none absolute top-6 z-10 rounded-[3px] bg-[#25405a] px-2.5 py-1.5 text-[12.5px] shadow-lg" style={x(i) > w / 2 ? { right: w - x(i) + 10 } : { left: x(i) + 10 }}><div className="text-sub">{labels[i]}</div>{lines.map((l) => <div key={l.name} className="whitespace-nowrap">{l.name} <b className="num text-[14px]">{fmt(l.data[i])}{unit}</b></div>)}</div>}
    </div>
  );
}
/** 날짜별 수입·지출 막대 */
export function PairBars({ rows, height = 180 }: { rows: { label: string; a: number; b: number }[]; height?: number }) {
  const [ref, w] = useWidth(), [at, setAt] = useState<number | null>(null);
  const tk = ticks(0, Math.max(1, ...rows.flatMap((r) => [r.a, r.b]))), hi = tk[tk.length - 1], L = 46, B = 22, T = 8;
  const slot = (w - L - 8) / Math.max(1, rows.length), bw = Math.max(2, Math.min(14, slot * 0.36)), y = (v: number) => T + (height - T - B) * (1 - v / hi);
  const bar = (x: number, v: number, c: string) => { const h = height - B - y(v), r = Math.min(4, bw / 2, h); return <path d={`M${x} ${height - B}v${-(h - r)}q0 ${-r} ${r} ${-r}h${bw - 2 * r}q${r} 0 ${r} ${r}v${h - r}z`} fill={c} />; };
  return (
    <div ref={ref} className="relative">
      <Legend lines={[{ name: '수입', color: SERIES[0] }, { name: '지출', color: SERIES[2] }]} />
      {w > 0 && <svg width={w} height={height} className="block" role="img" aria-label="날짜별 수입과 지출" onPointerLeave={() => setAt(null)}>
        {tk.map((v) => <g key={v}><line x1={L} x2={w} y1={y(v)} y2={y(v)} stroke="#1f3247" /><text x={L - 7} y={y(v) + 4} textAnchor="end" fontSize="12" fill="#8fa4b3" className="num">{fmt(v)}</text></g>)}
        {rows.map((r, i) => { const cx = L + slot * (i + 0.5); return <g key={r.label} onPointerEnter={() => setAt(i)}><rect x={cx - slot / 2} y={0} width={slot} height={height} fill={at === i ? 'rgba(120,170,200,.1)' : 'transparent'} />{r.a > 0 && bar(cx - bw - 1, r.a, SERIES[0])}{r.b > 0 && bar(cx + 1, r.b, SERIES[2])}{(rows.length < 12 || i % Math.ceil(rows.length / 8) === 0) && <text x={cx} y={height - 5} fontSize="12" textAnchor="middle" fill="#8fa4b3">{r.label}</text>}</g>; })}
      </svg>}
      {at !== null && rows[at] && <div className="pointer-events-none absolute right-2 top-0 rounded-[3px] bg-[#25405a] px-2.5 py-1.5 text-[12.5px]">{rows[at].label} 수입 <b className="num text-[14px]">{fmt(rows[at].a)}</b> 지출 <b className="num text-[14px]">{fmt(rows[at].b)}</b></div>}
    </div>
  );
}
export function Spark({ data, color, w = 64, h = 16 }: { data: number[]; color: string; w?: number; h?: number }) {
  if (data.length < 2) return <svg width={w} height={h} aria-hidden />;
  const lo = Math.min(...data), hi = Math.max(...data), k = hi - lo || 1;
  return <svg width={w} height={h} aria-hidden><polyline points={data.map((v, i) => `${((i / (data.length - 1)) * w).toFixed(1)},${(h - 2 - ((v - lo) / k) * (h - 4)).toFixed(1)}`).join(' ')} fill="none" stroke={color} strokeWidth="1.5" opacity=".85" /></svg>;
}
