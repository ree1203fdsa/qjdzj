import type { MenuId } from '../game/store';
import type { ResId } from '../game/types';

/** 면으로 그린 전용 기호. d2는 밝은 하이라이트 면이다. */
type Glyph = [d: string, d2?: string];
const RES: Record<ResId, [string, ...Glyph]> = {
  money: ['#d9b45a', 'M3 7h18v11H3z', 'M3 5h18v2H3zM12 9.6a2.9 2.9 0 1 0 0 5.8 2.9 2.9 0 0 0 0-5.8z'],
  power: ['#e8c14c', 'M13.5 2 5 13.4h5.6L8.8 22 19 9.6h-6.4z', 'M13.5 2 9 13.4H5z'],
  water: ['#4aa3dc', 'M12 2.5c3.6 4.8 6.4 8 6.4 11.8a6.4 6.4 0 0 1-12.8 0C5.6 10.500 8.400 7.300 12 2.500z', 'M8.300 13.500a4 4 0 0 0 3.200 4.300v1.500a5.500 5.500 0 0 1-4.700-5.800z'],
  food: ['#7fae57', 'M6 8h12v13H6z', 'M7 4h10l1 3H6zM6 12h12v5H6z'],
  oxygen: ['#a9cfd9', 'M8 9a4 4 0 0 1 8 0v12H8z', 'M10.500 2h3v3h-3zM8 13h8v3H8z'],
  iron: ['#8d9ba8', 'M2 18 5.500 11h13L22 18z', 'M7 10l2-4.500h6L17 10z'],
  copper: ['#c9784a', 'M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16zm0 5a3 3 0 1 1 0 6 3 3 0 0 1 0-6z', 'M12 4a8 8 0 0 0-8 8h2.200A5.800 5.800 0 0 1 12 6.200z'],
  parts: ['#9fb0bd', 'M10 2h4l.6 3 2.500 1.400L20 5.500l2 3.500-2.400 2v2.600L22 15.500 20 19l-2.900-1-2.500 1.400L14 22h-4l-.6-2.600L6.900 18 4 19l-2-3.500 2.400-1.900V11L2 9l2-3.500 2.900.9L9.400 5zM12 8.600a3.400 3.400 0 1 0 0 6.800 3.400 3.400 0 0 0 0-6.800z'],
  rp: ['#7aa6e6', 'M9 3h6v6l5.500 10.200A1.900 1.900 0 0 1 18.900 22H5.100a1.900 1.900 0 0 1-1.600-2.800L9 9z', 'M8 2h8v2H8zM7.600 14h8.800l3 6H4.600z'],
};
export const RES_COLOR = Object.fromEntries(Object.entries(RES).map(([k, v]) => [k, v[0]])) as Record<ResId, string>;
export function ResIcon({ id, size = 18 }: { id: ResId; size?: number }) {
  const [c, d, d2] = RES[id];
  return <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden className="shrink-0"><path d={d} fill={c} fillRule="evenodd" />{d2 && <path d={d2} fill="#fff" opacity={0.42} />}</svg>;
}
const MENU: Record<MenuId, Glyph> = {
  bunker: ['M2 6h20v3H2zM4 11h7v4H4zM13 11h7v4h-7zM4 17h7v4H4zM13 17h7v4h-7z', 'M10 2h4v4h-4z'],
  build: ['M3 20h18v2H3zM5 4h3v16H5z', 'M5 4h16v3H5zM17 7h1.500v4H17zM14.500 11h6.500v5h-6.500z'],
  staff: ['M4 21c0-5 3-8 8-8s8 3 8 8z', 'M12 3a4.300 4.300 0 0 0-4.300 4.300h8.600A4.300 4.300 0 0 0 12 3zM6.500 7.300h11v1.500h-11zM8 9.500h8a4 4 0 0 1-8 0z'],
  research: ['M9 3h6v6l5.500 10.200A1.900 1.900 0 0 1 18.900 22H5.100a1.900 1.900 0 0 1-1.600-2.800L9 9z', 'M8 2h8v2H8zM7.600 14h8.800l2.800 5.500H4.800z'],
  resources: ['M2 13h9v8H2zM13 13h9v8h-9z', 'M7.500 3h9v8h-9z'],
  security: ['M12 2 21 5v7c0 5-4 8.500-9 10.500z', 'M12 2 3 5v7c0 5 4 8.500 9 10.500z'],
  events: ['M12 2.500 23 21H1z', 'M10.800 9h2.400l-.5 6h-1.400zM10.900 16.500h2.200v2.200h-2.200z'],
  stats: ['M3 13h4.500v8H3zM16.500 8H21v13h-4.500z', 'M9.700 3h4.500v18H9.700z'],
  settings: ['M3 5h18v2.500H3zM3 11h18v2.500H3zM3 17h18v2.500H3z', 'M6 3.500h3.500v5.500H6zM14 9.500h3.500V15H14zM8 15.500h3.500V21H8z'],
};
export const MenuIcon = ({ id, on }: { id: MenuId; on: boolean }) => (
  <svg width="26" height="26" viewBox="0 0 24 24" aria-hidden><path d={MENU[id][0]} fill={on ? '#2f9d90' : '#5b7488'} /><path d={MENU[id][1]} fill={on ? '#a9f0e6' : id === 'events' ? '#0e1826' : '#a7bccb'} /></svg>
);
