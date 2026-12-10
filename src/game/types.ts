import type { ControlScheme, DifficultyLevel, MapSelection } from '../sdk/sdkManager';

export type ActiveMapTheme = 'MEADOW' | 'ICE' | 'VOLCANO' | 'CYBER';

export const GRID_COLS = 13;
export const GRID_ROWS = 11;

export const enum TileType {
  EMPTY = 0,
  SOLID = 1,
  CRATE = 2,
}

export type PowerUpKind = 'BOMB' | 'FLAME' | 'SPEED' | 'SHIELD';

export type GamePhase = 'TITLE' | 'PLAYING' | 'STAGE_CLEAR' | 'KNOCKED_OUT';

export interface ChibiSkinPalette {
  id: number;
  name: string;
  helmet: string;
  suit: string;
  accent: string;
  cost: number;
}

export const CHIBI_SKINS: ChibiSkinPalette[] = [
  { id: 0, name: 'Sky Ace', helmet: '#2563eb', suit: '#3b82f6', accent: '#fef08a', cost: 0 },
  { id: 1, name: 'Sun Gold', helmet: '#d97706', suit: '#f59e0b', accent: '#ffffff', cost: 80 },
  { id: 2, name: 'Sakura', helmet: '#db2777', suit: '#f472b6', accent: '#fef08a', cost: 140 },
  { id: 3, name: 'Mint Bot', helmet: '#059669', suit: '#10b981', accent: '#bae6fd', cost: 200 },
];

export interface Actor {
  id: number;
  isPlayer: boolean;
  x: number; // in grid tile units (e.g. 1.5 = center of col 1)
  y: number;
  vx: number;
  vy: number;
  facingX: number;
  facingY: number;
  renderFacingX: number;
  renderFacingY: number;
  squashX: number;
  squashY: number;
  hopZ: number;
  scarfPhase: number;
  dustTimer: number;
  portalCooldown: number;
  speed: number;
  maxBombs: number;
  activeBombs: number;
  flameRange: number;
  hasShield: boolean;
  invulnTimer: number;
  walkPhase: number;
  blinkTimer: number;
  alive: boolean;
  helmetColor: string;
  suitColor: string;
  accentColor: string;
  aiDecisionTimer: number;
  aiTargetDirX: number;
  aiTargetDirY: number;
}

export interface Bomb {
  id: number;
  ownerId: number;
  col: number;
  row: number;
  fuse: number;
  maxFuse: number;
  range: number;
  passableByOwner: boolean;
}

export interface FlameCell {
  col: number;
  row: number;
  timer: number;
  maxTimer: number;
  isCore: boolean;
}

export interface PowerUpItem {
  id: number;
  col: number;
  row: number;
  kind: PowerUpKind;
  age: number;
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  age: number;
  maxAge: number;
}

export interface FloatingPopup {
  x: number;
  y: number;
  text: string;
  color: string;
  age: number;
  maxAge: number;
}

export interface LavaVent {
  col: number;
  row: number;
  timer: number;
  warnDuration: number;
  eruptDuration: number;
  erupting: boolean;
}

export interface PortalPad {
  col: number;
  row: number;
  pairCol: number;
  pairRow: number;
  color: string;
}

export interface BoostPad {
  col: number;
  row: number;
  dirX: number;
  dirY: number;
}

export interface HudState {
  phase: GamePhase;
  stage: number;
  score: number;
  highScore: number;
  coins: number;
  stageCoinsEarned: number;
  doubleCoinsClaimed: boolean;
  bonusSlotActive: boolean;
  reviveUsed: boolean;
  rivalsLeft: number;
  timeRemaining: number;
  bombsCap: number;
  flameRange: number;
  hasShield: boolean;
  paused: boolean;
  adBusy: boolean;
  suddenDeath: boolean;
  difficulty: DifficultyLevel;
  botCount: number;
  controlScheme: ControlScheme;
  mapSelection: MapSelection;
  activeMap: ActiveMapTheme;
}
