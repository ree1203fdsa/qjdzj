/** Firebase Realtime Database REST 연결. 주소는 .env의 VITE_FIREBASE_DB로 바꿀 수 있다. */
const BASE = ((import.meta.env.VITE_FIREBASE_DB as string | undefined) ?? 'https://ticun-29cd5-default-rtdb.asia-southeast1.firebasedatabase.app').replace(/\/$/, '');
const ROOT = `${BASE}/underground`;

export type CloudStatus = 'unknown' | 'ok' | 'offline' | 'denied';
export interface SaveMeta { slot: string; name: string; time: number; floors: number; people: number; money: number; playSeconds: number; savedAt: number }

async function call(path: string, init?: RequestInit) {
  const res = await fetch(`${ROOT}/${path}.json`, { ...init, signal: AbortSignal.timeout(12000) });
  if (res.status === 401 || res.status === 403) throw new Error('denied');
  if (!res.ok) throw new Error(`http ${res.status}`);
  return res.json();
}
export const statusOf = (e: unknown): CloudStatus => (e instanceof Error && e.message === 'denied' ? 'denied' : 'offline');

/** 목록은 가볍게 읽도록 요약(meta)과 본문(data)을 나눠 저장한다. 본문은 문자열이라 빈 배열이 사라지지 않는다. */
export const cloudPut = (code: string, meta: SaveMeta, data: string) =>
  call(code, { method: 'PATCH', body: JSON.stringify({ [`meta/${meta.slot}`]: meta, [`data/${meta.slot}`]: data }) });
export const cloudList = async (code: string): Promise<SaveMeta[]> => Object.values((await call(`${code}/meta`)) ?? {});
export const cloudGet = (code: string, slot: string): Promise<string | null> => call(`${code}/data/${slot}`);
export const cloudDelete = (code: string, slot: string) =>
  call(code, { method: 'PATCH', body: JSON.stringify({ [`meta/${slot}`]: null, [`data/${slot}`]: null }) });

const ABC = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
export const newCode = () => Array.from(crypto.getRandomValues(new Uint8Array(20)), (b) => ABC[b % 32]).join('');
export const formatCode = (c: string) => c.match(/.{1,4}/g)?.join('-') ?? c;
export const parseCode = (t: string) => {
  const c = t.toUpperCase().replace(/[^0-9A-Z]/g, '');
  return c.length === 20 && [...c].every((x) => ABC.includes(x)) ? c : null;
};
