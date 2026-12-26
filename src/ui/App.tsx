import { useEffect } from 'react';
import { store, useStore, type MenuId } from '../game/store';
import { BunkerView } from './BunkerView';
import { EventDialog, GameOver } from './EventDialog';
import { HudLog, Rail, StatusBar, TopBar } from './Hud';
import { RoomPanel } from './RoomPanel';
import { Title } from './Title';
import { BuildPanel } from './panels/Build';
import { EventsPanel } from './panels/Events';
import { OverviewPanel } from './panels/Overview';
import { ResearchPanel } from './panels/Research';
import { ResourcesPanel } from './panels/Resources';
import { SecurityPanel } from './panels/Security';
import { SettingsPanel } from './panels/Settings';
import { StaffPanel } from './panels/Staff';
import { StatsPanel } from './panels/Stats';

const PANELS: Record<MenuId, () => React.JSX.Element> = {
  bunker: OverviewPanel, build: BuildPanel, staff: StaffPanel, research: ResearchPanel, resources: ResourcesPanel,
  security: SecurityPanel, events: EventsPanel, stats: StatsPanel, settings: SettingsPanel,
};
export const MENU_ORDER = Object.keys(PANELS) as MenuId[];

export function App() {
  const g = useStore();
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (!store.state || (e.target as HTMLElement).closest('input,select,textarea') || e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key === 'Escape') { if (store.placing) store.place(null); else if (store.selected) store.select(null); else if (store.menu) store.open(null); }
      else if (e.key === ' ' && !(e.target as HTMLElement).closest('button')) { e.preventDefault(); if (!store.eventOpen) store.togglePause(); }
      else if (/^[1-9]$/.test(e.key)) store.open(MENU_ORDER[+e.key - 1]);
    };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, []);
  if (!g.state) return <><Title /><Toasts /></>;
  const Panel = g.menu && PANELS[g.menu];
  return (
    <div className={`flex h-full flex-col overflow-hidden ${g.state.settings.reduceMotion ? 'calm' : ''}`}>
      <TopBar />
      <div className="flex min-h-0 flex-1 max-md:flex-col-reverse">
        <Rail />
        <main className="relative min-h-0 min-w-0 flex-1">
          <BunkerView />
          <HudLog />
          {Panel && <Panel key={g.menu} />}
          {g.selected && <RoomPanel key={g.selected} id={g.selected} />}
          <Toasts />
        </main>
      </div>
      <StatusBar />
      {(g.eventOpen || g.outcome) && <EventDialog />}
      {g.state.over && <GameOver />}
    </div>
  );
}
function Toasts() {
  const g = useStore();
  return (
    <div aria-live="polite" className="pointer-events-none absolute inset-x-0 top-3 z-50 flex flex-col items-center gap-1.5 px-3">
      {g.toasts.map((t) => <div key={t.id} className={`rise rounded-[3px] px-4 py-2 text-[14px] font-semibold shadow-xl ${t.tone === 'bad' ? 'bg-[#6b2f2a] text-[#ffe9e5]' : 'bg-[#1d5a57] text-[#e2fbf7]'}`}>{t.text}</div>)}
    </div>
  );
}
