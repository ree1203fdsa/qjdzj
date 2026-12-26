import { RES_NAME } from '../game/data/resources';
import { START_DATE } from '../game/engine/state';
import { dayOf } from '../game/engine/util';
import type { ResId, ResMap } from '../game/types';

export function fmt(v: number): string {
  const a = Math.abs(v), s = v < 0 ? '-' : '';
  if (a >= 1e8) return `${s}${(a / 1e8).toFixed(a >= 1e10 ? 0 : 1)}억`;
  if (a >= 1e5) return `${s}${(a / 1e4).toFixed(a >= 1e6 ? 0 : 1)}만`;
  return `${s}${Math.round(a).toLocaleString()}`;
}
export const signed = (v: number) => (Math.round(v) > 0 ? `+${fmt(v)}` : fmt(Math.round(v) === 0 ? 0 : v));
export const pct = (v: number) => `${Math.round(v * 100)}%`;
const D = ['일', '월', '화', '수', '목', '금', '토'];
export function dateOf(t: number) {
  const d = new Date(START_DATE + t * 60000), p = (n: number) => String(n).padStart(2, '0');
  return { day: dayOf(t), date: `${d.getUTCFullYear()}년 ${d.getUTCMonth() + 1}월 ${d.getUTCDate()}일 ${D[d.getUTCDay()]}`, short: `${d.getUTCMonth() + 1}/${d.getUTCDate()}`, clock: `${p(d.getUTCHours())}:${p(d.getUTCMinutes())}` };
}
export const hours = (h: number) => (h >= 24 ? `${Math.floor(h / 24)}일 ${Math.round(h % 24)}시간` : `${Math.max(1, Math.ceil(h))}시간`);
export const played = (sec: number) => { const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60); return h ? `${h}시간 ${m}분` : `${m}분`; };
export const resText = (m: ResMap) => (Object.entries(m) as [ResId, number][]).map(([r, v]) => (r === 'money' ? `${fmt(v)}원` : `${RES_NAME[r]} ${fmt(v)}`)).join(', ');
