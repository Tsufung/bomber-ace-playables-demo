import type { ControlScheme, GameMode, HeroId, RankedModifier } from '../sdk/sdkManager';

export type ActiveMapTheme = 'MEADOW' | 'DESERT' | 'SNOW' | 'WATER' | 'VOLCANO' | 'CYBER';

export type ChibiSkinStyle = 'TROOPER' | 'SAMURAI' | 'ROBOT' | 'WITCH' | 'MAGE' | 'GHOST' | 'JET';

export type BossArchetype = 'NONE' | 'IRON_GOLEM' | 'CYBER_MECH' | 'LAVA_DRAGON' | 'VOID_EMPEROR';

export interface HeroSpec {
  id: HeroId;
  name: string;
  icon: string;
  skillShort: string;
  helmet: string;
  suit: string;
  accent: string;
  skinStyle: ChibiSkinStyle;
  cost: number;
}

export const HERO_SPECS: HeroSpec[] = [
  {
    id: 'PYRO',
    name: 'Pyro',
    icon: '🔥',
    skillShort: '+1 Range & Fast Fuse',
    helmet: '#dc2626',
    suit: '#ef4444',
    accent: '#facc15',
    skinStyle: 'JET',
    cost: 0,
  },
  {
    id: 'VOLT',
    name: 'Volt',
    icon: '⚡',
    skillShort: 'Fastest + Kick Bomb',
    helmet: '#0891b2',
    suit: '#06b6d4',
    accent: '#00f5ff',
    skinStyle: 'ROBOT',
    cost: 20,
  },
  {
    id: 'GEAR',
    name: 'Gear',
    icon: '⚙',
    skillShort: 'Remote Detonate (E)',
    helmet: '#ca8a04',
    suit: '#eab308',
    accent: '#fef08a',
    skinStyle: 'TROOPER',
    cost: 35,
  },
  {
    id: 'FROST',
    name: 'Frost',
    icon: '❄',
    skillShort: 'Frost Freeze Slow',
    helmet: '#1d4ed8',
    suit: '#38bdf8',
    accent: '#e0f2fe',
    skinStyle: 'MAGE',
    cost: 50,
  },
];

export type BombStyleKind = 'WATER' | 'FIRE' | 'BUBBLE' | 'LIGHTNING' | 'SLIME' | 'GALAXY';

export type FlameDir = 'CORE' | 'H' | 'V';

export interface BombStyleSpec {
  id: number;
  name: string;
  icon: string;
  kind: BombStyleKind;
  coreColor: string;
  midColor: string;
  outerColor: string;
  flameOuter: string;
  flameInner: string;
  particleColor: string;
  cost: number;
}

export const BOMB_STYLES: BombStyleSpec[] = [
  {
    id: 0,
    name: 'Water',
    icon: '💧',
    kind: 'WATER',
    coreColor: '#e0f2fe',
    midColor: '#0ea5e9',
    outerColor: '#0369a1',
    flameOuter: 'rgba(14, 165, 233, ',
    flameInner: 'rgba(186, 230, 253, ',
    particleColor: '#38bdf8',
    cost: 0,
  },
  {
    id: 1,
    name: 'Fire',
    icon: '🔥',
    kind: 'FIRE',
    coreColor: '#fef08a',
    midColor: '#ef4444',
    outerColor: '#991b1b',
    flameOuter: 'rgba(234, 88, 12, ',
    flameInner: 'rgba(254, 240, 138, ',
    particleColor: '#fb923c',
    cost: 0,
  },
  {
    id: 2,
    name: 'Bubble',
    icon: '🫧',
    kind: 'BUBBLE',
    coreColor: '#ffffff',
    midColor: '#f472b6',
    outerColor: '#38bdf8',
    flameOuter: 'rgba(244, 114, 182, ',
    flameInner: 'rgba(224, 242, 254, ',
    particleColor: '#f9a8d4',
    cost: 12,
  },
  {
    id: 3,
    name: 'Volt',
    icon: '⚡',
    kind: 'LIGHTNING',
    coreColor: '#ffffff',
    midColor: '#facc15',
    outerColor: '#ca8a04',
    flameOuter: 'rgba(250, 204, 21, ',
    flameInner: 'rgba(254, 252, 232, ',
    particleColor: '#fde047',
    cost: 20,
  },
  {
    id: 4,
    name: 'Slime',
    icon: '🧪',
    kind: 'SLIME',
    coreColor: '#ecfccb',
    midColor: '#84cc16',
    outerColor: '#3f6212',
    flameOuter: 'rgba(132, 204, 22, ',
    flameInner: 'rgba(217, 249, 157, ',
    particleColor: '#a3e635',
    cost: 30,
  },
  {
    id: 5,
    name: 'Galaxy',
    icon: '🌌',
    kind: 'GALAXY',
    coreColor: '#f5d0fe',
    midColor: '#9333ea',
    outerColor: '#3b0764',
    flameOuter: 'rgba(147, 51, 234, ',
    flameInner: 'rgba(250, 204, 21, ',
    particleColor: '#c084fc',
    cost: 45,
  },
];

export const WORLD_THEMES: ActiveMapTheme[] = ['MEADOW', 'DESERT', 'SNOW', 'WATER', 'VOLCANO', 'CYBER'];

export const MAX_FLAME_RANGE = 3; // Max 3-tile blast radius per bomb
export const MAX_LIVES = 5;

export const enum TileType {
  EMPTY = 0,
  SOLID = 1,
  CRATE = 2,
  WATER = 3,
  TALL_GRASS = 4,
  TNT = 5, // Steampunk Explosive TNT Barrel (3x3 chain blast!)
  CRUMBLE = 6, // Neon Sky crumbling tile (collapses to SOLID pit after stepped on!)
  ICE_PATCH = 7, // Slippery ice patch in Lava Fortress
}

export type PowerUpKind =
  | 'BOMB'
  | 'FLAME'
  | 'SPEED'
  | 'SHIELD'
  | 'GOLD'
  | 'MAX_FIRE'
  | 'PIERCE'
  | 'KICK'
  | 'PHANTOM'
  | 'FREEZE_NOVA'
  | 'MAGNET'
  | 'HEART'
  | 'CHEST';

export type GamePhase = 'TITLE' | 'PLAYING' | 'STAGE_CLEAR' | 'KNOCKED_OUT';

export interface ChibiSkinPalette {
  id: number;
  name: string;
  style: ChibiSkinStyle;
  helmet: string;
  suit: string;
  accent: string;
  cost: number;
}

export const CHIBI_SKINS: ChibiSkinPalette[] = [
  { id: 0, name: 'Ace', style: 'TROOPER', helmet: '#2563eb', suit: '#3b82f6', accent: '#fef08a', cost: 0 },
  { id: 1, name: 'Samurai', style: 'SAMURAI', helmet: '#b91c1c', suit: '#dc2626', accent: '#facc15', cost: 15 },
  { id: 2, name: 'Robot', style: 'ROBOT', helmet: '#475569', suit: '#64748b', accent: '#22d3ee', cost: 25 },
  { id: 3, name: 'Witch', style: 'WITCH', helmet: '#6b21a8', suit: '#7e22ce', accent: '#fb923c', cost: 35 },
  { id: 4, name: 'Mage', style: 'MAGE', helmet: '#1d4ed8', suit: '#4338ca', accent: '#fde047', cost: 45 },
  { id: 5, name: 'Ghost', style: 'GHOST', helmet: '#e2e8f0', suit: '#f8fafc', accent: '#38bdf8', cost: 60 },
  { id: 6, name: 'Jet Ace', style: 'JET', helmet: '#0284c7', suit: '#0ea5e9', accent: '#f97316', cost: 80 },
];

export interface Actor {
  id: number;
  isPlayer: boolean;
  isBoss: boolean;
  bossType: BossArchetype;
  bossSkillTimer: number;
  heroId: HeroId;
  freezeTimer: number;
  hp: number;
  maxHp: number;
  skinStyle: ChibiSkinStyle;
  bombStyle: BombStyleKind;
  x: number;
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
  isStepping?: boolean;
  stepTargetCol?: number;
  stepTargetRow?: number;
  canKick?: boolean;
  maxFireTimer?: number;
  pierceTimer?: number;
  phantomTimer?: number;
  magnetTimer?: number;
  aiTargetDirX: number;
  aiTargetDirY: number;
}

export interface Bomb {
  id: number;
  ownerId: number;
  col: number;
  row: number;
  x: number;
  y: number;
  slideVx: number;
  slideVy: number;
  fuse: number;
  maxFuse: number;
  range: number;
  style: BombStyleKind;
  isRemote: boolean;
  isFrost: boolean;
  isPiercing?: boolean;
  passableByOwner: boolean;
}

export interface FlameCell {
  col: number;
  row: number;
  timer: number;
  maxTimer: number;
  style: BombStyleKind;
  dir: FlameDir;
  isCore: boolean;
  isEnd: boolean;
  isFrost: boolean;
}

export interface ShockwaveRing {
  x: number;
  y: number;
  color: string;
  age: number;
  maxAge: number;
  maxRadius: number;
}

export interface DebrisShard {
  x: number;
  y: number;
  vx: number;
  vy: number;
  rot: number;
  vrot: number;
  size: number;
  color: string;
  age: number;
  maxAge: number;
}

export interface MagnetPad {
  col: number;
  row: number;
}

export interface LaserTrap {
  col: number;
  row: number;
  horizontal: boolean;
  timer: number;
  warnDuration: number;
  fireDuration: number;
  firing: boolean;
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

export interface BlackHoleExit {
  col: number;
  row: number;
  unlocked: boolean;
}

export interface HudState {
  phase: GamePhase;
  gameMode: GameMode;
  world: number;
  stage: number;
  unlockedWorlds: number;
  campaignChapter: number;
  unlockedChapters: number;
  blackHoleUnlocked: boolean;
  storyBannerText: string;
  selectedHero: HeroId;
  rankedModifier: RankedModifier;
  canRemoteDetonate: boolean;
  rankUpTier: string | null;
  bossName: string;
  score: number;
  highScore: number;
  coins: number;
  lives: number;
  stageCoinsEarned: number;
  doubleCoinsClaimed: boolean;
  bonusSlotActive: boolean;
  reviveUsed: boolean;
  worldJustUnlocked: number | null;
  rivalsLeft: number;
  bossHp: number;
  bossMaxHp: number;
  comboCount: number;
  timeRemaining: number;
  bombsCap: number;
  flameRange: number;
  hasShield: boolean;
  paused: boolean;
  adBusy: boolean;
  suddenDeath: boolean;
  controlScheme: ControlScheme;
  activeMap: ActiveMapTheme;
}
