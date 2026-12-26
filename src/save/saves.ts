import Dexie, { type EntityTable } from 'dexie';
import { SAVE_VERSION } from '../game/engine/state';
import { heads } from '../game/engine/util';
import type { GameState } from '../game/types';
import { cloudDelete, cloudGet, cloudList, cloudPut, newCode, statusOf, type CloudStatus, type SaveMeta } from './cloud';

interface LocalSave extends SaveMeta { data: string }
const db = new Dexie('project-underground') as Dexie & { saves: EntityTable<LocalSave, 'slot'> };
db.version(1).stores({ saves: 'slot, savedAt' });

export const SLOTS = ['auto', 'slot1', 'slot2', 'slot3'] as const;
export const SLOT_NAME: Record<string, string> = { auto: '자동 저장', slot1: '저장 1', slot2: '저장 2', slot3: '저장 3' };
const CODE_KEY = 'pu-code', LAST_KEY = 'pu-last';

export let cloudStatus: CloudStatus = 'unknown';
export function playerCode() {
  let c = localStorage.getItem(CODE_KEY);
  if (!c) { c = newCode(); localStorage.setItem(CODE_KEY, c); }
  return c;
}
export async function usePlayerCode(code: string) {
  const metas = await cloudList(code);
  if (!metas.length) return false;
  localStorage.setItem(CODE_KEY, code);
  localStorage.removeItem(LAST_KEY);
  await db.saves.clear();
  return true;
}

const metaOf = (s: GameState, slot: string): SaveMeta => ({
  slot, name: s.name, time: Math.round(s.time), floors: s.floors.length, people: heads(s), money: Math.round(s.res.money),
  playSeconds: Math.round(s.playSeconds), savedAt: s.savedAt,
});
const round = (_: string, v: unknown) => (typeof v === 'number' && !Number.isInteger(v) ? Math.round(v * 1e4) / 1e4 : v);

/** 로컬에 먼저 쓰고 클라우드로 올린다. 네트워크가 끊겨도 로컬 저장은 성공한다. */
export async function save(s: GameState, slot: string): Promise<CloudStatus> {
  s.savedAt = Date.now();
  const data = JSON.stringify(s, round), meta = metaOf(s, slot);
  await db.saves.put({ ...meta, data });
  try { await cloudPut(playerCode(), meta, data); cloudStatus = 'ok'; } catch (e) { cloudStatus = statusOf(e); }
  return cloudStatus;
}
/** 탭이 닫히는 순간에는 비동기 저장을 기다릴 수 없어 localStorage에 즉시 남긴다. */
export function saveOnExit(s: GameState) {
  s.savedAt = Date.now();
  try { localStorage.setItem(LAST_KEY, JSON.stringify(s, round)); } catch { /* 용량 초과 시 직전 자동 저장을 쓴다 */ }
}
const exitSave = (): GameState | null => { try { return check(JSON.parse(localStorage.getItem(LAST_KEY) ?? 'null')); } catch { return null; } };
function check(v: unknown): GameState | null {
  const s = v as GameState | null;
  return s && s.version === SAVE_VERSION && Array.isArray(s.floors) && Array.isArray(s.staff) && s.res && Array.isArray(s.ledger) ? s : null;
}

/** 로컬과 클라우드 목록을 합쳐 슬롯마다 더 최근 것을 보여 준다. */
export async function listSaves(): Promise<SaveMeta[]> {
  const best = new Map<string, SaveMeta>();
  const add = (m: SaveMeta) => { const o = best.get(m.slot); if (!o || m.savedAt > o.savedAt) best.set(m.slot, m); };
  (await db.saves.toArray()).forEach(({ data: _, ...m }) => add(m));
  const last = exitSave();
  if (last) add(metaOf(last, 'auto'));
  try { (await cloudList(playerCode())).forEach(add); cloudStatus = 'ok'; } catch (e) { cloudStatus = statusOf(e); }
  return [...best.values()].sort((a, b) => b.savedAt - a.savedAt);
}
export async function load(meta: SaveMeta): Promise<GameState | null> {
  const last = exitSave();
  if (meta.slot === 'auto' && last && last.savedAt >= meta.savedAt) return last;
  const local = await db.saves.get(meta.slot);
  if (local && local.savedAt >= meta.savedAt) return check(JSON.parse(local.data));
  const data = await cloudGet(playerCode(), meta.slot);
  return data ? check(JSON.parse(data)) : local ? check(JSON.parse(local.data)) : null;
}
export async function remove(slot: string) {
  await db.saves.delete(slot);
  if (slot === 'auto') localStorage.removeItem(LAST_KEY);
  try { await cloudDelete(playerCode(), slot); } catch (e) { cloudStatus = statusOf(e); }
}
export const parseFile = (text: string) => { try { return check(JSON.parse(text)); } catch { return null; } };
