import { useEffect, useRef } from 'react';
import { FACILITIES } from '../game/data/facilities';
import type { FacId } from '../game/types';
import { build, openFloor } from '../game/engine/actions';
import { roomById } from '../game/engine/util';
import { store, useStore, type MenuId } from '../game/store';
import { Scene } from '../render/scene';

const DOCK_W: Record<MenuId, number> = { bunker: 600, build: 480, staff: 800, research: 820, resources: 720, security: 600, events: 560, stats: 720, settings: 560 };

export function BunkerView() {
  const g = useStore();
  const ref = useRef<HTMLCanvasElement>(null), scene = useRef<Scene>(null);
  const selected = g.selected, docked = !!g.menu;

  useEffect(() => {
    const c = ref.current!, sc = (scene.current = new Scene(c)), box = c.parentElement!;
    const size = () => sc.resize(box.clientWidth, box.clientHeight, sc.insets);
    const ro = new ResizeObserver(size); ro.observe(box); size();
    const pts = new Map<number, { x: number; y: number }>();
    let moved = 0, gap = 0;
    const at = (e: PointerEvent | WheelEvent) => { const b = c.getBoundingClientRect(); return { x: e.clientX - b.left, y: e.clientY - b.top }; };
    const down = (e: PointerEvent) => { c.setPointerCapture(e.pointerId); pts.set(e.pointerId, at(e)); if (pts.size === 1) moved = 0; gap = 0; };
    const move = (e: PointerEvent) => {
      const p = at(e), o = pts.get(e.pointerId);
      if (!o) { sc.hover = sc.pick(p.x, p.y); c.style.cursor = sc.hover ? 'pointer' : 'grab'; return; }
      if (pts.size === 1) { moved += Math.abs(p.x - o.x) + Math.abs(p.y - o.y); if (moved > 6) { sc.pan(p.x - o.x, p.y - o.y); c.style.cursor = 'grabbing'; } }
      pts.set(e.pointerId, p);
      if (pts.size === 2) {
        const [a, b] = [...pts.values()], d = Math.hypot(a.x - b.x, a.y - b.y);
        if (gap) sc.zoomAt(d / gap, (a.x + b.x) / 2, (a.y + b.y) / 2);
        gap = d; moved = 99;
      }
    };
    const up = (e: PointerEvent) => {
      const p = at(e), tap = pts.size === 1 && moved <= 6; pts.delete(e.pointerId); gap = 0;
      if (e.pointerType !== 'mouse') sc.hover = null;
      if (!tap || e.type === 'pointercancel' || !store.state) return;
      const id = sc.pick(p.x, p.y);
      if (id === 'next') { if (!store.state.floorDig) store.open('build'); return; }
      const r = roomById(store.state, id);
      if (store.placing) {
        if (!r) return;
        const f = store.placing as FacId;
        if (store.act((s) => build(s, f, r), 'build')) { store.toast(`${FACILITIES[f].name} 공사 시작`); store.place(null); store.select(r.id); }
        return;
      }
      if (id) store.sound('tap');
      store.select(id === store.selected ? null : id);
    };
    const wheel = (e: WheelEvent) => { e.preventDefault(); const p = at(e); if (e.shiftKey) sc.pan(-e.deltaY, 0); else sc.zoomAt(Math.exp(-e.deltaY * 0.0013), p.x, p.y); };
    const leave = () => { sc.hover = null; };
    c.addEventListener('pointerdown', down); c.addEventListener('pointermove', move); c.addEventListener('pointerup', up); c.addEventListener('pointercancel', up); c.addEventListener('pointerleave', leave);
    c.addEventListener('wheel', wheel, { passive: false });
    return () => { ro.disconnect(); sc.destroy(); };
  }, []);

  // 패널이 열리면 남은 영역의 중앙으로 시점을 옮긴다.
  useEffect(() => {
    const sc = scene.current!, box = ref.current!.parentElement!, w = box.clientWidth, h = box.clientHeight, phone = w < 768 - 0;
    sc.resize(w, h, phone ? { left: 0, right: 0, top: 0, bottom: selected || docked ? h * 0.66 : 0 } : { left: docked && w - DOCK_W[store.menu!] > 420 ? DOCK_W[store.menu!] + 12 : 0, right: selected ? Math.min(420, w * 0.45) : 0, top: 0, bottom: 0 });
    if (selected) sc.reveal(selected);
  }, [selected, docked, g.menu]);

  const s = g.state!;
  return (
    <>
      <canvas ref={ref} className="absolute inset-0 size-full touch-none" aria-label="벙커 단면도. 방을 누르면 상세 정보가 열린다. 같은 정보는 벙커 관리 메뉴의 층별 목록에서도 볼 수 있다." role="application" tabIndex={0}
        onKeyDown={(e) => { const m: Record<string, [number, number]> = { ArrowUp: [0, 70], ArrowDown: [0, -70], ArrowLeft: [70, 0], ArrowRight: [-70, 0] }; if (m[e.key]) { e.preventDefault(); scene.current!.pan(...m[e.key]); } }} />
      {!selected && !docked && (
        <div className="absolute bottom-3 right-3 z-10 flex gap-1.5">
          <button className="btn w-10 text-lg" aria-label="확대" onClick={() => { const b = ref.current!; scene.current!.zoomAt(1.25, b.clientWidth / 2, b.clientHeight / 2); }}>+</button>
          <button className="btn w-10 text-lg" aria-label="축소" onClick={() => { const b = ref.current!; scene.current!.zoomAt(0.8, b.clientWidth / 2, b.clientHeight / 2); }}>−</button>
          <button className="btn" onClick={() => scene.current!.fit()}>지상으로</button>
        </div>
      )}
      {g.placing && (
        <div className="dock rise absolute inset-x-3 bottom-16 z-20 mx-auto flex max-w-lg flex-wrap items-center gap-3 rounded-[4px] px-4 py-3 md:bottom-5">
          <p className="min-w-40 flex-1"><b>{FACILITIES[g.placing as FacId].name}</b>을 지을 빈 방을 누르세요.{FACILITIES[g.placing as FacId].size === 2 && ' 나란히 빈 두 칸이 필요합니다.'}</p>
          {!s.floors.some((f) => f.rooms.some((r) => scene.current?.fits(s, r))) && <button className="btn btn-go" onClick={() => store.act(openFloor, 'build')}>다음 층 굴착</button>}
          <button className="btn" onClick={() => store.place(null)}>취소</button>
        </div>
      )}
    </>
  );
}
