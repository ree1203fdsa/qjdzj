export type ResId = 'money' | 'power' | 'water' | 'food' | 'oxygen' | 'iron' | 'copper' | 'parts' | 'rp';
export type ResMap = Partial<Record<ResId, number>>;

export type FacId =
  | 'command' | 'generator' | 'foodStore' | 'waterTank' | 'dorm' | 'canteen' | 'toilet' | 'medbay'
  | 'hydro' | 'foodProc' | 'purifier' | 'oxygen' | 'recycler'
  | 'lab' | 'server' | 'comms' | 'training' | 'security' | 'control'
  | 'bigPlant' | 'medCenter' | 'robots' | 'greenhouse' | 'nexus';
export type FacCat = 'basic' | 'production' | 'special' | 'advanced';

export type JobId = 'manager' | 'engineer' | 'doctor' | 'scientist' | 'cook' | 'guard' | 'farmer' | 'mechanic';
export type StaffStatus = 'work' | 'idle' | 'rest' | 'strike' | 'hurt';

/** 시설이 주는 비(非)자원 효과. 레벨에 따라 커진다. */
export interface FacStats {
  housing?: number; meals?: number; hygiene?: number; medical?: number; security?: number;
  stability?: number; trade?: number; arrival?: number; training?: number; watch?: number;
  repair?: number; staffBoost?: number; allBoost?: number; farmBoost?: number; lab?: number;
}

export interface FacilityDef {
  id: FacId; name: string; cat: FacCat; desc: string;
  cost: number; mats?: ResMap; hours: number; size: 1 | 2; upkeep: number;
  produce?: ResMap; consume?: ResMap; cap?: ResMap; stats?: FacStats;
  jobs: JobId[]; unique?: boolean;
}

export type RoomState = 'rock' | 'digging' | 'empty' | 'building' | 'active' | 'upgrading' | 'linked';
export interface Room {
  id: string; floor: number; slot: number; state: RoomState;
  size: 1 | 2; fac?: FacId; level: number; condition: number;
  hoursLeft: number; hoursTotal: number; enabled: boolean;
  /** 이 방에 투자한 총액. 철거 환급 계산에 쓴다. */
  spent: number;
}
export interface Floor { n: number; rooms: Room[] }

export interface Staff {
  id: string; name: string; job: JobId; level: number; xp: number; skill: number; salary: number;
  energy: number; morale: number; status: StaffStatus; roomId: string | null; hurtUntil: number; look: number;
}

export type FieldId = 'energy' | 'agri' | 'medical' | 'auto' | 'security' | 'build';
export type FxKey =
  | 'powerProd' | 'powerUse' | 'foodProd' | 'waterUse' | 'medical' | 'disease' | 'satis' | 'decay' | 'staffEff'
  | 'security' | 'incident' | 'damage' | 'buildCost' | 'buildSpeed' | 'maxLevel' | 'maxFloor' | 'recycle' | 'service';
export interface TechDef {
  id: string; field: FieldId; tier: number; name: string; desc: string;
  rp: number; money: number; days: number; fx: Partial<Record<FxKey, number>>; unlocks?: FacId[];
}

export type ModKind =
  | 'power' | 'water' | 'food' | 'oxygen' | 'service' | 'all' | 'satis' | 'arrival' | 'staff' | 'security' | 'price' | 'incident';
export interface Modifier { kind: ModKind; value: number; until: number; label: string }

export type EventId =
  | 'blackout' | 'pipe' | 'famine' | 'genFault' | 'fire' | 'epidemic' | 'strike' | 'equipFault'
  | 'intruder' | 'refugees' | 'trader' | 'collapse';
export interface ActiveEvent { uid: string; type: EventId; roomId: string | null; start: number; deadline: number }
export interface EventRecord { type: EventId; time: number; choice: string; result: string; good: boolean }

export type LedgerCat =
  | 'rent' | 'grant' | 'service' | 'sale' | 'reward' | 'eventIn' | 'loanIn'
  | 'salary' | 'upkeep' | 'interest' | 'build' | 'upgrade' | 'repair' | 'research' | 'purchase' | 'hire' | 'policy' | 'eventOut' | 'loanOut';
export interface LedgerDay { day: number; items: Partial<Record<LedgerCat, number>>; close: number }

export interface HistoryPoint { t: number; r: Record<ResId, number>; pop: number; staff: number; stab: number; satis: number; net: number }
export interface LogEntry { t: number; text: string; tone: 'info' | 'good' | 'warn' | 'bad' }
export interface GrowthRecord { t: number; title: string; detail: string }

export interface AutoTrade { buyBelow: number | null; sellAbove: number | null }
export type Ration = 'low' | 'normal' | 'high';
export type Access = 'open' | 'normal' | 'strict' | 'lockdown';

export interface GameState {
  version: number; id: string; name: string;
  time: number; speed: number; playSeconds: number; savedAt: number;
  res: Record<ResId, number>; supply: Record<ResId, number>;
  floors: Floor[]; floorDig: { n: number; hoursLeft: number; hoursTotal: number } | null;
  staff: Staff[]; candidates: Staff[]; candidatesAt: number;
  residents: number; arrivalAcc: number; health: number; satisfaction: number; stability: number; stabZeroHours: number;
  techs: string[]; research: { id: string; hoursLeft: number; hoursTotal: number } | null;
  events: ActiveEvent[]; eventLog: EventRecord[]; lastEventAt: number; mods: Modifier[];
  prices: Record<string, number>; priceHistory: Record<string, number[]>; autoTrade: Record<string, AutoTrade>;
  ration: Ration; access: Access; drillUntil: number; drillReadyAt: number;
  loan: number; ledger: LedgerDay[]; history: HistoryPoint[]; log: LogEntry[]; growth: GrowthRecord[];
  objective: number; counters: { built: number; upgrades: number; resolved: number; hired: number; traded: number; techs: number };
  over: boolean;
  settings: { pauseOnEvent: boolean; autosaveMin: number; sound: boolean; reduceMotion: boolean };
}
