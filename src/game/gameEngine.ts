import { SoundEngine } from '../audio/soundEngine';
import { t } from '../i18n/strings';
import { ControlScheme, DEFAULT_SAVE_DATA, GameMode, PlayerSaveData, YTGameSDKManager } from '../sdk/sdkManager';
import { ChibiRenderer } from './chibiRenderer';
import {
  ActiveMapTheme,
  Actor,
  BOMB_STYLES,
  BlackHoleExit,
  Bomb,
  BombStyleKind,
  BoostPad,
  CHIBI_SKINS,
  ChibiSkinStyle,
  FlameCell,
  FlameDir,
  FloatingPopup,
  GamePhase,
  HudState,
  LavaVent,
  MAX_FLAME_RANGE,
  MAX_LIVES,
  Particle,
  PortalPad,
  PowerUpItem,
  PowerUpKind,
  TileType,
  WORLD_THEMES,
} from './types';

const LIFE_REGEN_MS = 180_000; // Passive +1 life every 3 minutes

const RIVAL_PALETTES: Array<{
  helmet: string;
  suit: string;
  accent: string;
  style: ChibiSkinStyle;
  bomb: BombStyleKind;
}> = [
  { helmet: '#dc2626', suit: '#ef4444', accent: '#fde047', style: 'TROOPER', bomb: 'FIRE' },
  { helmet: '#7c3aed', suit: '#8b5cf6', accent: '#f9a8d4', style: 'WITCH', bomb: 'GALAXY' },
  { helmet: '#0891b2', suit: '#06b6d4', accent: '#fef08a', style: 'ROBOT', bomb: 'LIGHTNING' },
  { helmet: '#ea580c', suit: '#f97316', accent: '#ffffff', style: 'SAMURAI', bomb: 'FIRE' },
  { helmet: '#be185d', suit: '#ec4899', accent: '#fde047', style: 'MAGE', bomb: 'BUBBLE' },
  { helmet: '#4f46e5', suit: '#6366f1', accent: '#bae6fd', style: 'JET', bomb: 'WATER' },
  { helmet: '#65a30d', suit: '#84cc16', accent: '#fef9c3', style: 'TROOPER', bomb: 'SLIME' },
  { helmet: '#e2e8f0', suit: '#f8fafc', accent: '#38bdf8', style: 'GHOST', bomb: 'BUBBLE' },
  { helmet: '#b45309', suit: '#f59e0b', accent: '#fef08a', style: 'SAMURAI', bomb: 'LIGHTNING' },
  { helmet: '#475569', suit: '#64748b', accent: '#f87171', style: 'ROBOT', bomb: 'SLIME' },
];

export class BomberGameEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private sdk: YTGameSDKManager;
  private sound: SoundEngine;
  private renderer = new ChibiRenderer();
  private onHudChange: (hud: HudState) => void;

  private saveData: PlayerSaveData = { ...DEFAULT_SAVE_DATA };
  private phase: GamePhase = 'TITLE';
  private gameMode: GameMode = 'RANKED';
  private world = 1;
  private stage = 1;
  private campaignChapter = 1;
  private score = 0;
  private stageCoinsEarned = 0;
  private doubleCoinsClaimed = false;
  private bonusSlotActive = false;
  private reviveUsed = false;
  private worldJustUnlocked: number | null = null;

  private cols = 9;
  private rows = 7;
  private grid: TileType[][] = [];
  private fogGrid: number[][] | null = null; // Story Campaign Fog of War
  private actors: Actor[] = [];
  private bombs: Bomb[] = [];
  private flames: FlameCell[] = [];
  private powerUps: PowerUpItem[] = [];
  private particles: Particle[] = [];
  private popups: FloatingPopup[] = [];
  private lavaVents: LavaVent[] = [];
  private portals: PortalPad[] = [];
  private boostPads: BoostPad[] = [];
  private blackHole: BlackHoleExit | null = null;
  private cameraX = 1.5;
  private cameraY = 1.5;
  private storyBannerTimer = 0;
  private storyBannerText = '';
  private activeMap: ActiveMapTheme = 'MEADOW';

  private nextEntityId = 1;
  private time = 0;
  private timeRemaining = 120;
  private suddenDeath = false;
  private suddenDeathTimer = 0;
  private suddenDeathPath: Array<[number, number]> = [];
  private suddenDeathIdx = 0;

  private comboCount = 0;
  private comboTimer = 0;

  private tutorialStep = 0;
  private playerMovedDist = 0;

  private shakeTimer = 0;
  private shakeIntensity = 0;

  private inputX = 0;
  private inputY = 0;

  private userPaused = false;
  private systemPaused = false;
  private adBusy = false;

  private rafId = 0;
  private lastFrameMs = 0;
  private hudEmitAccum = 0;
  private viewW = 800;
  private viewH = 600;
  private isPortrait = false;

  constructor(
    canvas: HTMLCanvasElement,
    sdk: YTGameSDKManager,
    sound: SoundEngine,
    onHudChange: (hud: HudState) => void
  ) {
    this.canvas = canvas;
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Could not acquire 2D rendering context');
    this.ctx = context;
    this.sdk = sdk;
    this.sound = sound;
    this.onHudChange = onHudChange;
  }

  public async init(): Promise<void> {
    this.setupStage(1, 1, false);
    this.resize();
    this.renderFrame();
    this.sdk.notifyFirstFrameReady();

    this.sdk.onAudioEnabledChange((enabled) => {
      this.sound.setSystemAudioEnabled(enabled);
    });
    this.sdk.onPause(() => {
      this.systemPaused = true;
      this.sound.setPaused(true);
      this.emitHud();
    });
    this.sdk.onResume(() => {
      this.systemPaused = false;
      this.sound.setPaused(this.userPaused);
      this.lastFrameMs = performance.now();
      this.emitHud();
    });

    this.saveData = await this.sdk.loadData();
    this.regenPassiveLives();
    this.gameMode = this.saveData.gameMode;
    this.world = this.saveData.currentWorld;
    this.stage = this.saveData.currentStage;
    this.campaignChapter = this.saveData.campaignChapter;
    this.setupActiveLevel(false);
    this.applySelectedSkinToPlayer();
    this.resize();

    this.lastFrameMs = performance.now();
    this.rafId = requestAnimationFrame(this.loop);
    this.emitHud();
    this.sdk.notifyGameReady();
  }

  public destroy(): void {
    cancelAnimationFrame(this.rafId);
  }

  public getSaveData(): PlayerSaveData {
    return this.saveData;
  }

  private regenPassiveLives(): void {
    if (this.saveData.lives >= MAX_LIVES) {
      this.saveData.lastLifeTs = Date.now();
      return;
    }
    const now = Date.now();
    if (this.saveData.lastLifeTs <= 0) {
      this.saveData.lastLifeTs = now;
      return;
    }
    const gained = Math.floor((now - this.saveData.lastLifeTs) / LIFE_REGEN_MS);
    if (gained > 0) {
      this.saveData.lives = Math.min(MAX_LIVES, this.saveData.lives + gained);
      this.saveData.lastLifeTs = now;
      void this.sdk.saveData(this.saveData);
    }
  }

  public resize(): void {
    const parent = this.canvas.parentElement;
    const w = parent ? parent.clientWidth : window.innerWidth;
    const h = parent ? parent.clientHeight : window.innerHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    this.viewW = Math.max(240, w);
    this.viewH = Math.max(240, h);
    this.isPortrait = this.viewH > this.viewW * 1.05;

    this.canvas.width = Math.floor(this.viewW * dpr);
    this.canvas.height = Math.floor(this.viewH * dpr);
    this.canvas.style.width = `${this.viewW}px`;
    this.canvas.style.height = `${this.viewH}px`;

    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const useCam = this.gameMode === 'CAMPAIGN';
    this.renderer.computeLayout(this.viewW, this.viewH, this.isPortrait, this.cols, this.rows, useCam);

    document.body.classList.toggle('layout-portrait', this.isPortrait);
    document.body.classList.toggle('layout-landscape', !this.isPortrait);
  }

  public setMoveInput(dx: number, dy: number): void {
    const mag = Math.hypot(dx, dy);
    if (mag > 1) {
      this.inputX = dx / mag;
      this.inputY = dy / mag;
    } else {
      this.inputX = dx;
      this.inputY = dy;
    }
  }

  public triggerPlayerBomb(): void {
    if (this.phase !== 'PLAYING' || this.isPaused()) return;
    const player = this.actors.find((a) => a.isPlayer && a.alive);
    if (!player) return;
    if (this.dropBomb(player)) {
      this.sound.playBombPlace();
      if (this.tutorialStep < 2) this.tutorialStep = 2;
    }
  }

  public togglePause(): void {
    if (this.phase !== 'PLAYING' || this.adBusy) return;
    this.userPaused = !this.userPaused;
    this.sound.setPaused(this.userPaused || this.systemPaused);
    this.sound.playClick();
    this.emitHud();
  }

  public resumeGame(): void {
    if (!this.userPaused) return;
    this.userPaused = false;
    this.sound.setPaused(this.systemPaused);
    this.sound.playClick();
    this.lastFrameMs = performance.now();
    this.emitHud();
  }

  public returnToTitle(): void {
    this.sound.playClick();
    this.userPaused = false;
    this.sound.setPaused(this.systemPaused);
    this.phase = 'TITLE';
    this.regenPassiveLives();
    this.setupActiveLevel(false);
    this.resize();
    this.emitHud();
  }

  public setGameMode(mode: GameMode): void {
    if (this.gameMode === mode) return;
    this.gameMode = mode;
    this.saveData.gameMode = mode;
    this.sound.playClick();
    void this.sdk.saveData(this.saveData);
    if (this.phase === 'TITLE') {
      this.setupActiveLevel(false);
      this.resize();
    }
    this.emitHud();
  }

  public selectChapter(chapterNum: number): void {
    if (chapterNum < 1 || chapterNum > this.saveData.unlockedChapters) return;
    this.campaignChapter = chapterNum;
    this.saveData.campaignChapter = chapterNum;
    this.sound.playClick();
    void this.sdk.saveData(this.saveData);
    if (this.phase === 'TITLE') {
      this.setupActiveLevel(false);
      this.resize();
    }
    this.emitHud();
  }

  public selectWorld(worldNum: number): void {
    if (worldNum < 1 || worldNum > this.saveData.unlockedWorlds) return;
    this.world = worldNum;
    this.stage = worldNum === this.saveData.currentWorld ? this.saveData.currentStage : 1;
    this.saveData.currentWorld = this.world;
    this.saveData.currentStage = this.stage;
    this.sound.playClick();
    void this.sdk.saveData(this.saveData);
    if (this.phase === 'TITLE') {
      this.setupActiveLevel(false);
      this.resize();
    }
    this.emitHud();
  }

  private setupActiveLevel(applyBonus: boolean): void {
    if (this.gameMode === 'CAMPAIGN') {
      this.setupStoryChapter(this.campaignChapter, applyBonus);
    } else {
      this.setupStage(this.world, this.stage, applyBonus);
    }
  }

  public startCampaignStage(): boolean {
    this.regenPassiveLives();
    if (this.saveData.lives <= 0) {
      this.emitHud();
      return false;
    }
    this.sound.playClick();
    this.userPaused = false;
    this.sound.setPaused(this.systemPaused);
    if (this.gameMode === 'RANKED' && this.stage === 1 && this.world === 1) {
      this.tutorialStep = 0;
      this.playerMovedDist = 0;
    } else {
      this.tutorialStep = 2;
    }
    this.setupActiveLevel(true);
    this.resize();
    this.phase = 'PLAYING';
    this.lastFrameMs = performance.now();
    this.emitHud();
    return true;
  }

  public retryCurrentStage(): boolean {
    this.regenPassiveLives();
    if (this.saveData.lives <= 0) {
      this.emitHud();
      return false;
    }
    this.sound.playClick();
    this.userPaused = false;
    this.sound.setPaused(this.systemPaused);
    this.setupActiveLevel(true);
    this.resize();
    this.phase = 'PLAYING';
    this.lastFrameMs = performance.now();
    this.emitHud();
    return true;
  }

  public async nextStage(): Promise<void> {
    if (this.adBusy) return;
    this.sound.playClick();
    this.adBusy = true;
    this.emitHud();
    await this.sdk.maybeShowInterstitialAd();
    this.adBusy = false;

    if (this.gameMode === 'CAMPAIGN') {
      this.campaignChapter = this.campaignChapter < 6 ? this.campaignChapter + 1 : 1;
      this.saveData.campaignChapter = this.campaignChapter;
    } else {
      if (this.stage < 10) {
        this.stage += 1;
      } else {
        this.world = Math.min(WORLD_THEMES.length, this.world + 1);
        this.stage = 1;
      }
      this.saveData.currentWorld = this.world;
      this.saveData.currentStage = this.stage;
      if (
        this.world > this.saveData.bestWorld ||
        (this.world === this.saveData.bestWorld && this.stage > this.saveData.bestStage)
      ) {
        this.saveData.bestWorld = this.world;
        this.saveData.bestStage = this.stage;
      }
    }
    void this.sdk.saveData(this.saveData);

    this.setupActiveLevel(true);
    this.resize();
    this.phase = 'PLAYING';
    this.lastFrameMs = performance.now();
    this.emitHud();
  }

  public async activateBonusSlotWithAd(): Promise<void> {
    if (this.adBusy || this.bonusSlotActive) return;
    this.sound.playClick();
    this.adBusy = true;
    this.emitHud();
    const granted = await this.sdk.showRewardedAd('bonus_slot');
    this.adBusy = false;
    if (granted) {
      this.bonusSlotActive = true;
      this.sound.playPowerUp();
    }
    this.emitHud();
  }

  public async refillLivesWithAd(amount = 3): Promise<boolean> {
    if (this.adBusy || this.saveData.lives >= MAX_LIVES) return false;
    this.sound.playClick();
    this.adBusy = true;
    this.emitHud();
    const granted = await this.sdk.showRewardedAd('extra_lives');
    this.adBusy = false;
    if (granted) {
      this.saveData.lives = Math.min(MAX_LIVES, this.saveData.lives + amount);
      this.saveData.lastLifeTs = Date.now();
      this.sound.playPowerUp();
      void this.sdk.saveData(this.saveData);
    }
    this.emitHud();
    return granted;
  }

  public async unlockSkinWithAd(skinId: number): Promise<boolean> {
    const skin = CHIBI_SKINS.find((s) => s.id === skinId);
    if (!skin || this.adBusy || this.saveData.unlockedColors.includes(skinId)) return false;
    this.sound.playClick();
    this.adBusy = true;
    this.emitHud();
    const granted = await this.sdk.showRewardedAd('unlock_skin');
    this.adBusy = false;
    if (granted) {
      this.saveData.unlockedColors.push(skinId);
      this.saveData.selectedColor = skinId;
      this.applySelectedSkinToPlayer();
      this.sound.playPowerUp();
      void this.sdk.saveData(this.saveData);
    }
    this.emitHud();
    return granted;
  }

  public async claimDoubleCoinsWithAd(): Promise<void> {
    if (this.adBusy || this.doubleCoinsClaimed || this.phase !== 'STAGE_CLEAR') return;
    this.sound.playClick();
    this.adBusy = true;
    this.emitHud();
    const granted = await this.sdk.showRewardedAd('double_coins');
    this.adBusy = false;
    if (granted) {
      this.doubleCoinsClaimed = true;
      this.saveData.coins += this.stageCoinsEarned;
      this.stageCoinsEarned *= 2;
      this.sound.playPowerUp();
      void this.sdk.saveData(this.saveData);
    }
    this.emitHud();
  }

  public async reviveWithAd(): Promise<void> {
    if (this.adBusy || this.reviveUsed || this.phase !== 'KNOCKED_OUT') return;
    this.sound.playClick();
    this.adBusy = true;
    this.emitHud();
    const granted = await this.sdk.showRewardedAd('revive');
    this.adBusy = false;
    if (granted) {
      this.reviveUsed = true;
      // Refund the life lost on knockout
      this.saveData.lives = Math.min(MAX_LIVES, this.saveData.lives + 1);
      void this.sdk.saveData(this.saveData);
      const player = this.actors.find((a) => a.isPlayer);
      if (player) {
        const safeTile = this.findSafeReviveTile();
        player.x = safeTile[0] + 0.5;
        player.y = safeTile[1] + 0.5;
        player.alive = true;
        player.hasShield = true;
        player.invulnTimer = 3.0;
        this.spawnPopup(player.x, player.y - 0.5, 'REVIVED!', '#38bdf8');
      }
      this.phase = 'PLAYING';
      this.sound.playPowerUp();
      this.lastFrameMs = performance.now();
    }
    this.emitHud();
  }

  /**
   * Automatic progressive difficulty starting at a smart, lively Medium level (W1-1)
   * and escalating smoothly across every Stage & World.
   */
  private getAutoTuning(): {
    botSpeed: number;
    reactionInterval: number;
    bombAggression: number;
    crateDensity: number;
    suddenDeathStepSec: number;
    iceGrip: number;
    lavaInterval: number;
  } {
    const levelIdx = (this.world - 1) * 10 + (this.stage - 1); // 0 .. 59
    const p = Math.min(1, levelIdx / 35); // smooth ramp from smart Medium -> Grandmaster
    return {
      botSpeed: 2.85 + p * 0.95, // starts lively at 2.85, scales to 3.80
      reactionInterval: 0.22 - p * 0.1, // sharp 0.22s -> 0.12s
      bombAggression: 0.58 + p * 0.28, // active tactical bombing from Stage 1
      crateDensity: 0.5 + p * 0.12,
      suddenDeathStepSec: 1.35 - p * 0.42,
      iceGrip: 5.2 - p * 1.4,
      lavaInterval: 4.4 - p * 1.3,
    };
  }

  public setControlScheme(scheme: ControlScheme): void {
    if (this.saveData.controlScheme === scheme) return;
    this.saveData.controlScheme = scheme;
    this.sound.playClick();
    void this.sdk.saveData(this.saveData);
    this.emitHud();
  }

  public selectOrBuyBombStyle(styleId: number): boolean {
    const spec = BOMB_STYLES.find((b) => b.id === styleId);
    if (!spec) return false;

    if (this.saveData.unlockedBombStyles.includes(styleId)) {
      this.saveData.selectedBombStyle = styleId;
      this.applySelectedSkinToPlayer();
      this.sound.playClick();
      void this.sdk.saveData(this.saveData);
      this.emitHud();
      return true;
    }

    if (this.saveData.coins >= spec.cost) {
      this.saveData.coins -= spec.cost;
      this.saveData.unlockedBombStyles.push(styleId);
      this.saveData.selectedBombStyle = styleId;
      this.applySelectedSkinToPlayer();
      this.sound.playPowerUp();
      void this.sdk.saveData(this.saveData);
      this.emitHud();
      return true;
    }
    return false;
  }

  public async unlockBombStyleWithAd(styleId: number): Promise<boolean> {
    const spec = BOMB_STYLES.find((b) => b.id === styleId);
    if (!spec || this.adBusy || this.saveData.unlockedBombStyles.includes(styleId)) return false;
    this.sound.playClick();
    this.adBusy = true;
    this.emitHud();
    const granted = await this.sdk.showRewardedAd('unlock_bomb');
    this.adBusy = false;
    if (granted) {
      this.saveData.unlockedBombStyles.push(styleId);
      this.saveData.selectedBombStyle = styleId;
      this.applySelectedSkinToPlayer();
      this.sound.playPowerUp();
      void this.sdk.saveData(this.saveData);
    }
    this.emitHud();
    return granted;
  }

  public selectOrBuySkin(skinId: number): boolean {
    const skin = CHIBI_SKINS.find((s) => s.id === skinId);
    if (!skin) return false;

    if (this.saveData.unlockedColors.includes(skinId)) {
      this.saveData.selectedColor = skinId;
      this.applySelectedSkinToPlayer();
      this.sound.playClick();
      void this.sdk.saveData(this.saveData);
      this.emitHud();
      return true;
    }

    if (this.saveData.coins >= skin.cost) {
      this.saveData.coins -= skin.cost;
      this.saveData.unlockedColors.push(skinId);
      this.saveData.selectedColor = skinId;
      this.applySelectedSkinToPlayer();
      this.sound.playPowerUp();
      void this.sdk.saveData(this.saveData);
      this.emitHud();
      return true;
    }
    return false;
  }

  private applySelectedSkinToPlayer(): void {
    const skin = CHIBI_SKINS.find((s) => s.id === this.saveData.selectedColor) || CHIBI_SKINS[0];
    const bombSpec = BOMB_STYLES.find((b) => b.id === this.saveData.selectedBombStyle) || BOMB_STYLES[0];
    const player = this.actors.find((a) => a.isPlayer);
    if (player) {
      player.skinStyle = skin.style;
      player.bombStyle = bombSpec.kind;
      player.helmetColor = skin.helmet;
      player.suitColor = skin.suit;
      player.accentColor = skin.accent;
    }
  }

  private isPaused(): boolean {
    return this.userPaused || this.systemPaused || this.adBusy;
  }

  private computeGridSize(stageNum: number): [number, number] {
    if (stageNum <= 2) return [9, 7];
    if (stageNum <= 4) return [11, 9];
    if (stageNum <= 6 || stageNum === 9) return [13, 11];
    return [15, 11]; // Stages 7, 8, 10 (up to 10 bots!)
  }

  private generateSpawnSlots(cols: number, rows: number, count: number): Array<[number, number]> {
    const candidates: Array<[number, number]> = [
      [cols - 2, rows - 2],
      [cols - 2, 1],
      [1, rows - 2],
      [Math.floor(cols / 2) | 1, rows - 2],
      [Math.floor(cols / 2) | 1, 1],
      [cols - 2, Math.floor(rows / 2) | 1],
      [1, Math.floor(rows / 2) | 1],
      [Math.floor(cols / 2) | 1, Math.floor(rows / 2) | 1],
      [3, rows - 2],
      [cols - 4, 1],
      [3, Math.floor(rows / 2) | 1],
      [cols - 4, Math.floor(rows / 2) | 1],
    ];

    const used = new Set<string>(['1,1']);
    const result: Array<[number, number]> = [];

    for (const [c, r] of candidates) {
      if (result.length >= count) break;
      const clampedC = Math.max(1, Math.min(cols - 2, c));
      const clampedR = Math.max(1, Math.min(rows - 2, r));
      if (clampedC % 2 === 0 && clampedR % 2 === 0) continue;
      if (clampedC + clampedR <= 3) continue; // Keep safe distance from player (1,1)
      const key = `${clampedC},${clampedR}`;
      if (!used.has(key)) {
        used.add(key);
        result.push([clampedC, clampedR]);
      }
    }
    return result;
  }

  private isWalkableTile(tile: TileType | undefined): boolean {
    return tile === TileType.EMPTY || tile === TileType.WATER || tile === TileType.TALL_GRASS;
  }

  private updateFogOfWar(px: number, py: number): void {
    if (!this.fogGrid) return;
    const visionR = 4.35;
    for (let r = 0; r < this.rows; r++) {
      for (let c = 0; c < this.cols; c++) {
        if (this.fogGrid[r][c] === 2) {
          this.fogGrid[r][c] = 1;
        }
        const dist = Math.hypot(c + 0.5 - px, r + 0.5 - py);
        if (dist <= visionR) {
          this.fogGrid[r][c] = 2;
        }
      }
    }
  }

  /**
   * Bottom-to-Top Story Expedition (13x21) with True Fog of War!
   * Player starts at the bottom, pushes north clearing fog & hunting hidden bots,
   * and unseals the Black Hole Portal at the top summit!
   */
  private setupStoryChapter(chapterNum: number, applyBonus: boolean): void {
    const cols = 13;
    const rows = 21;
    this.cols = cols;
    this.rows = rows;
    this.activeMap = WORLD_THEMES[(chapterNum - 1) % WORLD_THEMES.length];

    this.grid = [];
    this.fogGrid = Array.from({ length: rows }, () => Array<number>(cols).fill(0));
    this.actors = [];
    this.bombs = [];
    this.flames = [];
    this.powerUps = [];
    this.particles = [];
    this.popups = [];
    this.lavaVents = [];
    this.portals = [];
    this.boostPads = [];

    const startCol = Math.floor(cols / 2); // col 6
    const startRow = rows - 2; // row 19 (bottom!)
    this.blackHole = { col: startCol, row: 1, unlocked: false }; // top summit!
    this.cameraX = startCol + 0.5;
    this.cameraY = startRow + 0.5;
    this.storyBannerText = `${t(`STORY_TITLE_${chapterNum}`)}: ${t(`STORY_DESC_${chapterNum}`)}`;
    this.storyBannerTimer = 6.5;

    const tuning = this.getAutoTuning();
    this.timeRemaining = 200;
    this.suddenDeath = false;
    this.suddenDeathTimer = 0;
    this.suddenDeathPath = this.buildSpiralPath();
    this.suddenDeathIdx = 0;
    this.reviveUsed = false;
    this.doubleCoinsClaimed = false;
    this.stageCoinsEarned = 0;
    this.worldJustUnlocked = null;
    this.comboCount = 0;
    this.comboTimer = 0;

    // 1. Build tall bottom-to-top exploration maze
    for (let r = 0; r < rows; r++) {
      const row: TileType[] = [];
      for (let c = 0; c < cols; c++) {
        const isBorder = r === 0 || r === rows - 1 || c === 0 || c === cols - 1;
        const isPillar = r % 2 === 0 && c % 2 === 0;
        if (isBorder || isPillar) row.push(TileType.SOLID);
        else row.push(TileType.EMPTY);
      }
      this.grid.push(row);
    }

    // Natural biome terrain overlays
    if (this.activeMap === 'WATER' || this.activeMap === 'MEADOW') {
      // Shimmering cross river bands
      for (const wr of [7, 13]) {
        for (let c = 2; c < cols - 2; c++) {
          if (this.grid[wr][c] === TileType.EMPTY && c !== startCol) {
            this.grid[wr][c] = TileType.WATER;
          }
        }
      }
    }
    if (this.activeMap === 'MEADOW' || this.activeMap === 'DESERT') {
      for (let r = 2; r < rows - 3; r++) {
        for (let c = 1; c < cols - 1; c++) {
          if (this.grid[r][c] === TileType.EMPTY && (c * 7 + r * 5) % 9 === 0) {
            this.grid[r][c] = TileType.TALL_GRASS;
          }
        }
      }
    }

    // Spawn hidden guardians in upper & middle fogged zones (rows 2..14)
    const guardCandidates: Array<[number, number]> = [
      [startCol, 3],
      [3, 5],
      [9, 5],
      [3, 9],
      [9, 9],
      [startCol, 11],
      [3, 13],
      [9, 13],
    ];
    const guardCount = chapterNum === 6 ? 6 : Math.min(8, 3 + chapterNum);
    const guardSpawns = guardCandidates.slice(0, guardCount);

    const safeKeys = new Set<string>([
      `${startCol},${startRow}`,
      `${startCol - 1},${startRow}`,
      `${startCol + 1},${startRow}`,
      `${startCol},${startRow - 1}`,
      `${startCol},1`,
      `${startCol - 1},1`,
      `${startCol + 1},1`,
      `${startCol},2`,
    ]);
    for (const [sc, sr] of guardSpawns) {
      safeKeys.add(`${sc},${sr}`);
      for (const [dc, dr] of [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ]) {
        const nc = sc + dc;
        const nr = sr + dr;
        if (this.isWalkableTile(this.grid[nr]?.[nc])) safeKeys.add(`${nc},${nr}`);
      }
    }

    // Biome Hazards: Volcano Lava Vents & Cyber Portals/Boosts
    if (this.activeMap === 'VOLCANO' || chapterNum === 6) {
      for (const [vc, vr] of [
        [3, 7],
        [9, 7],
        [3, 15],
        [9, 15],
      ]) {
        if (this.isWalkableTile(this.grid[vr]?.[vc])) {
          this.grid[vr][vc] = TileType.EMPTY;
          safeKeys.add(`${vc},${vr}`);
          this.lavaVents.push({
            col: vc,
            row: vr,
            timer: 2.4 + Math.random() * 2,
            warnDuration: 1.5,
            eruptDuration: 0.65,
            erupting: false,
          });
        }
      }
    }
    if (this.activeMap === 'CYBER' || this.activeMap === 'SNOW') {
      const pads: BoostPad[] = [
        { col: startCol, row: 15, dirX: 0, dirY: -1 },
        { col: startCol, row: 7, dirX: 0, dirY: -1 },
      ];
      for (const pad of pads) {
        this.grid[pad.row][pad.col] = TileType.EMPTY;
        safeKeys.add(`${pad.col},${pad.row}`);
        this.boostPads.push(pad);
      }
    }
    if (this.activeMap === 'CYBER') {
      this.grid[15][1] = TileType.EMPTY;
      this.grid[5][11] = TileType.EMPTY;
      safeKeys.add('1,15');
      safeKeys.add('11,5');
      this.portals.push(
        { col: 1, row: 15, pairCol: 11, pairRow: 5, color: '#00f5ff' },
        { col: 11, row: 5, pairCol: 1, pairRow: 15, color: '#ff2a85' }
      );
    }

    // Crates scattered throughout the misty dungeon
    for (let r = 1; r < rows - 1; r++) {
      for (let c = 1; c < cols - 1; c++) {
        if (this.grid[r][c] === TileType.EMPTY && !safeKeys.has(`${c},${r}`)) {
          if (Math.random() < 0.44) this.grid[r][c] = TileType.CRATE;
        }
      }
    }

    // Spawn Player at bottom center!
    const skin = CHIBI_SKINS.find((s) => s.id === this.saveData.selectedColor) || CHIBI_SKINS[0];
    const bombSpec = BOMB_STYLES.find((b) => b.id === this.saveData.selectedBombStyle) || BOMB_STYLES[0];
    const extraBomb = applyBonus && this.bonusSlotActive ? 1 : 0;
    const extraFlame = applyBonus && this.bonusSlotActive ? 1 : 0;
    if (applyBonus && this.bonusSlotActive) this.bonusSlotActive = false;

    this.actors.push({
      id: this.nextEntityId++,
      isPlayer: true,
      isBoss: false,
      hp: 1,
      maxHp: 1,
      skinStyle: skin.style,
      bombStyle: bombSpec.kind,
      x: startCol + 0.5,
      y: startRow + 0.5,
      vx: 0,
      vy: 0,
      facingX: 0,
      facingY: -1,
      renderFacingX: 0,
      renderFacingY: -1,
      squashX: 1,
      squashY: 1,
      hopZ: 0,
      scarfPhase: 0,
      dustTimer: 0,
      portalCooldown: 0,
      speed: 3.9,
      maxBombs: 1 + extraBomb,
      activeBombs: 0,
      flameRange: Math.min(MAX_FLAME_RANGE, 2 + extraFlame),
      hasShield: false,
      invulnTimer: 1.6,
      walkPhase: 0,
      blinkTimer: 2.2,
      alive: true,
      helmetColor: skin.helmet,
      suitColor: skin.suit,
      accentColor: skin.accent,
      aiDecisionTimer: 0,
      aiTargetDirX: 0,
      aiTargetDirY: 0,
    });

    // Spawn Hidden Guardians (Boss at the summit in Ch. 3 & Ch. 6!)
    for (let i = 0; i < guardSpawns.length; i++) {
      const [sc, sr] = guardSpawns[i];
      const isBoss = (chapterNum === 6 || chapterNum === 3) && i === 0;
      const pal = RIVAL_PALETTES[(i + chapterNum - 1) % RIVAL_PALETTES.length];
      const bossHp = chapterNum === 6 ? 8 : 5;
      this.actors.push({
        id: this.nextEntityId++,
        isPlayer: false,
        isBoss,
        hp: isBoss ? bossHp : 1,
        maxHp: isBoss ? bossHp : 1,
        skinStyle: isBoss ? 'SAMURAI' : pal.style,
        bombStyle: isBoss ? 'GALAXY' : pal.bomb,
        x: sc + 0.5,
        y: sr + 0.5,
        vx: 0,
        vy: 0,
        facingX: 0,
        facingY: 1,
        renderFacingX: 0,
        renderFacingY: 1,
        squashX: 1,
        squashY: 1,
        hopZ: 0,
        scarfPhase: Math.random() * 6,
        dustTimer: 0,
        portalCooldown: 0,
        speed: Math.min(3.75, (2.75 + chapterNum * 0.14) * (isBoss ? 1.06 : 1)),
        maxBombs: isBoss ? 3 : 2,
        activeBombs: 0,
        flameRange: Math.min(MAX_FLAME_RANGE, isBoss ? 3 : 2),
        hasShield: false,
        invulnTimer: 0.9,
        walkPhase: Math.random() * 6,
        blinkTimer: 1 + Math.random() * 3,
        alive: true,
        helmetColor: isBoss ? '#581c87' : pal.helmet,
        suitColor: isBoss ? '#7e22ce' : pal.suit,
        accentColor: isBoss ? '#facc15' : pal.accent,
        aiDecisionTimer: 0.1 + Math.random() * tuning.reactionInterval,
        aiTargetDirX: 0,
        aiTargetDirY: 0,
      });
    }

    // Reveal initial lantern radius around player at bottom!
    this.updateFogOfWar(startCol + 0.5, startRow + 0.5);
  }

  private setupStage(worldNum: number, stageNum: number, applyBonus: boolean): void {
    this.blackHole = null;
    this.fogGrid = null;
    this.storyBannerText = '';
    this.storyBannerTimer = 0;
    const [cols, rows] = this.computeGridSize(stageNum);
    this.cols = cols;
    this.rows = rows;
    this.activeMap = WORLD_THEMES[(worldNum - 1) % WORLD_THEMES.length];

    this.grid = [];
    this.actors = [];
    this.bombs = [];
    this.flames = [];
    this.powerUps = [];
    this.particles = [];
    this.popups = [];
    this.lavaVents = [];
    this.portals = [];
    this.boostPads = [];

    const tuning = this.getAutoTuning();
    this.timeRemaining = stageNum === 9 ? 135 : Math.max(85, 115 + Math.floor(cols / 2) * 3);
    this.suddenDeath = false;
    this.suddenDeathTimer = 0;
    this.suddenDeathPath = this.buildSpiralPath();
    this.suddenDeathIdx = 0;
    this.reviveUsed = false;
    this.doubleCoinsClaimed = false;
    this.stageCoinsEarned = 0;
    this.worldJustUnlocked = null;
    this.comboCount = 0;
    this.comboTimer = 0;

    // 1. Build arena grid
    for (let r = 0; r < rows; r++) {
      const row: TileType[] = [];
      for (let c = 0; c < cols; c++) {
        const isBorder = r === 0 || r === rows - 1 || c === 0 || c === cols - 1;
        const isPillar = r % 2 === 0 && c % 2 === 0;
        if (isBorder || isPillar) row.push(TileType.SOLID);
        else row.push(TileType.EMPTY);
      }
      this.grid.push(row);
    }

    const isBossStage = stageNum === 9;
    const rivalCount = isBossStage ? 4 : Math.min(10, stageNum); // +1 bot per stage, max 10!
    const rivalSpawns = this.generateSpawnSlots(cols, rows, rivalCount);

    // Reserve safe escape pockets for player + all bots
    const safeKeys = new Set<string>();
    for (const [sc, sr] of [[1, 1] as [number, number], ...rivalSpawns]) {
      safeKeys.add(`${sc},${sr}`);
      for (const [dc, dr] of [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ]) {
        const nc = sc + dc;
        const nr = sr + dr;
        if (this.grid[nr]?.[nc] === TileType.EMPTY) safeKeys.add(`${nc},${nr}`);
      }
    }

    // Natural Biome features in RANKED mode too!
    const midC = Math.floor(cols / 2);
    const midR = Math.floor(rows / 2);
    if (this.activeMap === 'MEADOW') {
      for (let r = 1; r < rows - 1; r++) {
        for (let c = 1; c < cols - 1; c++) {
          if (this.grid[r][c] === TileType.EMPTY && !safeKeys.has(`${c},${r}`) && (c * 5 + r * 3) % 11 === 0) {
            this.grid[r][c] = TileType.TALL_GRASS;
          }
        }
      }
    } else if (this.activeMap === 'WATER') {
      // Shimmering lagoon water patches in the center
      for (let r = 2; r < rows - 2; r++) {
        if (this.grid[r][midC] === TileType.EMPTY && !safeKeys.has(`${midC},${r}`)) {
          this.grid[r][midC] = TileType.WATER;
        }
      }
    } else if (this.activeMap === 'VOLCANO') {
      const vents: Array<[number, number]> = [
        [3, 3],
        [cols - 4, rows - 4],
      ];
      if (cols >= 13) vents.push([cols - 4, 3], [3, rows - 4]);
      for (let i = 0; i < vents.length; i++) {
        const [vc, vr] = vents[i];
        if (this.grid[vr]?.[vc] === TileType.EMPTY) {
          safeKeys.add(`${vc},${vr}`);
          this.lavaVents.push({
            col: vc,
            row: vr,
            timer: 2.4 + i * 1.1,
            warnDuration: 1.5,
            eruptDuration: 0.65,
            erupting: false,
          });
        }
      }
    } else if (this.activeMap === 'CYBER') {
      const pA: [number, number] = [3, midR | 1];
      const pB: [number, number] = [cols - 4, midR | 1];
      if (this.grid[pA[1]]?.[pA[0]] === TileType.EMPTY && this.grid[pB[1]]?.[pB[0]] === TileType.EMPTY) {
        safeKeys.add(`${pA[0]},${pA[1]}`);
        safeKeys.add(`${pB[0]},${pB[1]}`);
        this.portals.push(
          { col: pA[0], row: pA[1], pairCol: pB[0], pairRow: pB[1], color: '#00f5ff' },
          { col: pB[0], row: pB[1], pairCol: pA[0], pairRow: pA[1], color: '#ff2a85' }
        );
      }
      const bA: BoostPad = { col: midC | 1, row: 1, dirX: 0, dirY: 1 };
      const bB: BoostPad = { col: midC | 1, row: rows - 2, dirX: 0, dirY: -1 };
      for (const pad of [bA, bB]) {
        if (this.grid[pad.row]?.[pad.col] === TileType.EMPTY) {
          safeKeys.add(`${pad.col},${pad.row}`);
          this.boostPads.push(pad);
        }
      }
    }

    // Populate destructible crates
    const crateDensity = Math.min(0.64, tuning.crateDensity + (worldNum - 1) * 0.02);
    for (let r = 1; r < rows - 1; r++) {
      for (let c = 1; c < cols - 1; c++) {
        if (this.grid[r][c] === TileType.EMPTY && !safeKeys.has(`${c},${r}`)) {
          if (Math.random() < crateDensity) this.grid[r][c] = TileType.CRATE;
        }
      }
    }

    // 2. Spawn Player Chibi
    const skin = CHIBI_SKINS.find((s) => s.id === this.saveData.selectedColor) || CHIBI_SKINS[0];
    const bombSpec = BOMB_STYLES.find((b) => b.id === this.saveData.selectedBombStyle) || BOMB_STYLES[0];
    const extraBomb = applyBonus && this.bonusSlotActive ? 1 : 0;
    const extraFlame = applyBonus && this.bonusSlotActive ? 1 : 0;
    if (applyBonus && this.bonusSlotActive) this.bonusSlotActive = false;

    this.actors.push({
      id: this.nextEntityId++,
      isPlayer: true,
      isBoss: false,
      hp: 1,
      maxHp: 1,
      skinStyle: skin.style,
      bombStyle: bombSpec.kind,
      x: 1.5,
      y: 1.5,
      vx: 0,
      vy: 0,
      facingX: 0,
      facingY: 1,
      renderFacingX: 0,
      renderFacingY: 1,
      squashX: 1,
      squashY: 1,
      hopZ: 0,
      scarfPhase: 0,
      dustTimer: 0,
      portalCooldown: 0,
      speed: 3.85,
      maxBombs: 1 + extraBomb,
      activeBombs: 0,
      flameRange: Math.min(MAX_FLAME_RANGE, 1 + extraFlame),
      hasShield: false,
      invulnTimer: 1.6,
      walkPhase: 0,
      blinkTimer: 2.2,
      alive: true,
      helmetColor: skin.helmet,
      suitColor: skin.suit,
      accentColor: skin.accent,
      aiDecisionTimer: 0,
      aiTargetDirX: 0,
      aiTargetDirY: 0,
    });

    // 3. Spawn Smart AI Bots (starts at smart Medium on W1-1 and scales progressively!)
    for (let i = 0; i < rivalSpawns.length; i++) {
      const [sc, sr] = rivalSpawns[i];
      const isBoss = isBossStage && i === 0;
      const pal = RIVAL_PALETTES[(i + worldNum - 1) % RIVAL_PALETTES.length];
      const bossHp = 4 + worldNum;

      this.actors.push({
        id: this.nextEntityId++,
        isPlayer: false,
        isBoss,
        hp: isBoss ? bossHp : 1,
        maxHp: isBoss ? bossHp : 1,
        skinStyle: isBoss ? 'SAMURAI' : pal.style,
        bombStyle: isBoss ? 'FIRE' : pal.bomb,
        x: sc + 0.5,
        y: sr + 0.5,
        vx: 0,
        vy: 0,
        facingX: 0,
        facingY: 1,
        renderFacingX: 0,
        renderFacingY: 1,
        squashX: 1,
        squashY: 1,
        hopZ: 0,
        scarfPhase: Math.random() * 6,
        dustTimer: 0,
        portalCooldown: 0,
        speed: Math.min(3.85, tuning.botSpeed * (isBoss ? 1.07 : 1)),
        maxBombs: isBoss ? 3 : Math.min(3, 1 + (stageNum >= 4 || worldNum >= 2 ? 1 : 0)),
        activeBombs: 0,
        flameRange: Math.min(MAX_FLAME_RANGE, isBoss ? 3 : 2 + (stageNum >= 7 || worldNum >= 3 ? 1 : 0)),
        hasShield: false,
        invulnTimer: 0.9,
        walkPhase: Math.random() * 6,
        blinkTimer: 1 + Math.random() * 3,
        alive: true,
        helmetColor: isBoss ? '#991b1b' : pal.helmet,
        suitColor: isBoss ? '#dc2626' : pal.suit,
        accentColor: isBoss ? '#facc15' : pal.accent,
        aiDecisionTimer: 0.1 + Math.random() * tuning.reactionInterval,
        aiTargetDirX: 0,
        aiTargetDirY: 0,
      });
    }
  }

  private buildSpiralPath(): Array<[number, number]> {
    const path: Array<[number, number]> = [];
    let top = 1;
    let bottom = this.rows - 2;
    let left = 1;
    let right = this.cols - 2;
    while (top <= bottom && left <= right) {
      for (let c = left; c <= right; c++) path.push([c, top]);
      top++;
      for (let r = top; r <= bottom; r++) path.push([right, r]);
      right--;
      if (top <= bottom) {
        for (let c = right; c >= left; c--) path.push([c, bottom]);
        bottom--;
      }
      if (left <= right) {
        for (let r = bottom; r >= top; r--) path.push([left, r]);
        left++;
      }
    }
    return path;
  }

  private loop = (nowMs: number): void => {
    const rawDt = (nowMs - this.lastFrameMs) / 1000;
    this.lastFrameMs = nowMs;
    const dt = Math.min(0.05, Math.max(0, rawDt));

    if (!this.isPaused()) {
      this.time += dt;
      if (this.phase === 'PLAYING') {
        this.updatePlaying(dt);
      } else {
        this.updateIdleAnimations(dt);
      }
    }

    this.renderFrame();
    this.rafId = requestAnimationFrame(this.loop);
  };

  private updateIdleAnimations(dt: number): void {
    for (const a of this.actors) {
      a.blinkTimer -= dt;
      if (a.blinkTimer <= -0.14) a.blinkTimer = 2.0 + Math.random() * 2.8;
      a.scarfPhase += dt * 4.5;
    }
    this.updateParticlesAndPopups(dt);
  }

  private updatePlaying(dt: number): void {
    const tuning = this.getAutoTuning();

    // Combo decay timer
    if (this.comboTimer > 0) {
      this.comboTimer -= dt;
      if (this.comboTimer <= 0) this.comboCount = 0;
    }

    // Timer & Sudden Death
    this.timeRemaining = Math.max(0, this.timeRemaining - dt);
    if (this.timeRemaining <= 25 && !this.suddenDeath) {
      this.suddenDeath = true;
      this.spawnPopup(this.cols / 2, this.rows / 2, t('SUDDEN_DEATH'), '#f87171');
      this.emitHud();
    }
    if (this.suddenDeath) {
      this.suddenDeathTimer += dt;
      if (this.suddenDeathTimer >= tuning.suddenDeathStepSec) {
        this.suddenDeathTimer = 0;
        this.dropNextSuddenDeathBlock();
      }
    }

    // Lava Vents
    for (const vent of this.lavaVents) {
      vent.timer -= dt;
      if (!vent.erupting && vent.timer <= 0) {
        vent.erupting = true;
        vent.timer = vent.eruptDuration;
        this.addFlameCell(vent.col, vent.row, true, 'FIRE', 'CORE', true);
        this.spawnBurst(vent.col + 0.5, vent.row + 0.5, '#fb923c', 10);
      } else if (vent.erupting) {
        this.addFlameCell(vent.col, vent.row, true, 'FIRE', 'CORE', true);
        if (vent.timer <= 0) {
          vent.erupting = false;
          vent.timer = tuning.lavaInterval + Math.random() * 1.4;
        }
      }
    }

    if (this.shakeTimer > 0) this.shakeTimer = Math.max(0, this.shakeTimer - dt);

    const dangerSet = this.computeDangerTiles();

    for (const actor of this.actors) {
      if (!actor.alive) continue;
      if (actor.invulnTimer > 0) actor.invulnTimer = Math.max(0, actor.invulnTimer - dt);
      if (actor.portalCooldown > 0) actor.portalCooldown = Math.max(0, actor.portalCooldown - dt);
      actor.blinkTimer -= dt;
      if (actor.blinkTimer <= -0.14) actor.blinkTimer = 2.0 + Math.random() * 2.8;

      if (actor.isPlayer) {
        this.moveActor(actor, this.inputX, this.inputY, dt);
        const moved = Math.hypot(actor.vx, actor.vy) * dt;
        if (moved > 0.01 && this.tutorialStep === 0) {
          this.playerMovedDist += moved;
          if (this.playerMovedDist >= 1.1) this.tutorialStep = 1;
        }
      } else {
        this.updateRivalAI(actor, dangerSet, dt);
      }

      this.handleSpecialTileEffects(actor, dt);
      this.collectPowerUps(actor);
    }

    for (const bomb of this.bombs) {
      bomb.fuse -= dt;
      if (bomb.passableByOwner) {
        const owner = this.actors.find((a) => a.id === bomb.ownerId);
        if (owner) {
          const dist = Math.hypot(owner.x - (bomb.col + 0.5), owner.y - (bomb.row + 0.5));
          if (dist > 0.78) bomb.passableByOwner = false;
        }
      }
    }

    const toDetonate = this.bombs.filter((b) => b.fuse <= 0);
    for (const b of toDetonate) this.detonateBomb(b);

    for (let i = this.flames.length - 1; i >= 0; i--) {
      this.flames[i].timer -= dt;
      if (this.flames[i].timer <= 0) this.flames.splice(i, 1);
    }
    this.checkFlameHits();
    this.updateParticlesAndPopups(dt);

    // Story Banner fade timer
    if (this.storyBannerTimer > 0) {
      this.storyBannerTimer = Math.max(0, this.storyBannerTimer - dt);
      if (this.storyBannerTimer === 0) {
        this.storyBannerText = '';
        this.emitHud();
      }
    }

    // Smooth camera follow + live Fog of War reveal around player!
    const activePlayer = this.actors.find((a) => a.isPlayer && a.alive);
    if (activePlayer) {
      const camBlend = 1 - Math.exp(-8 * dt);
      this.cameraX += (activePlayer.x - this.cameraX) * camBlend;
      this.cameraY += (activePlayer.y - this.cameraY) * camBlend;
      if (this.fogGrid) {
        this.updateFogOfWar(activePlayer.x, activePlayer.y);
      }
    }

    const player = this.actors.find((a) => a.isPlayer);
    const rivalsAlive = this.actors.filter((a) => !a.isPlayer && a.alive).length;

    if (!player || !player.alive) {
      this.handlePlayerKnockedOut();
      return;
    }

    if (this.gameMode === 'CAMPAIGN' && this.blackHole) {
      // Unseal Black Hole as soon as all guardians are defeated!
      if (rivalsAlive === 0 && !this.blackHole.unlocked) {
        this.blackHole.unlocked = true;
        this.sound.playStageClear();
        this.spawnBurst(this.blackHole.col + 0.5, this.blackHole.row + 0.5, '#facc15', 22);
        this.spawnPopup(player.x, player.y - 0.7, t('BLACK_HOLE_OPEN'), '#fde047');
        this.emitHud();
      }
      // Step into unlocked Black Hole to warp to the next Elemental Realm!
      if (this.blackHole.unlocked) {
        const bhDist = Math.hypot(player.x - (this.blackHole.col + 0.5), player.y - (this.blackHole.row + 0.5));
        if (bhDist < 0.55) {
          this.handleStageClear();
          return;
        }
      }
    } else if (rivalsAlive === 0) {
      this.handleStageClear();
      return;
    }

    this.hudEmitAccum += dt;
    if (this.hudEmitAccum >= 0.2) {
      this.hudEmitAccum = 0;
      this.emitHud();
    }
  }

  private moveActor(actor: Actor, dirX: number, dirY: number, dt: number): void {
    const tuning = this.getAutoTuning();
    const deadzone = 0.12;
    let mx = Math.abs(dirX) > deadzone ? dirX : 0;
    let my = Math.abs(dirY) > deadzone ? dirY : 0;

    if (mx !== 0 || my !== 0) {
      const len = Math.hypot(mx, my);
      if (len > 1) {
        mx /= len;
        my /= len;
      }
      actor.facingX = mx;
      actor.facingY = my;
    }

    // Natural WATER tile slows walking speed smoothly!
    const curTile = this.grid[Math.floor(actor.y)]?.[Math.floor(actor.x)];
    const waterMul = curTile === TileType.WATER ? 0.62 : 1;
    const effSpeed = actor.speed * waterMul;

    const targetVx = mx * effSpeed;
    const targetVy = my * effSpeed;
    const grip = this.activeMap === 'SNOW' ? tuning.iceGrip : 22;
    const blend = 1 - Math.exp(-grip * dt);
    actor.vx += (targetVx - actor.vx) * blend;
    actor.vy += (targetVy - actor.vy) * blend;

    if (Math.hypot(actor.vx, actor.vy) < 0.04 && mx === 0 && my === 0) {
      actor.vx = 0;
      actor.vy = 0;
    }

    const stepX = actor.vx * dt;
    const stepY = actor.vy * dt;
    const prevX = actor.x;
    const prevY = actor.y;

    if (Math.abs(stepX) > 0.0001) {
      const nextX = actor.x + stepX;
      if (!this.collidesAt(actor, nextX, actor.y)) {
        actor.x = nextX;
      } else {
        // Generous arcade corner auto-glide so turning into alleys feels effortless!
        const targetY = Math.floor(actor.y) + 0.5;
        const diffY = targetY - actor.y;
        if (Math.abs(diffY) > 0.015 && Math.abs(diffY) < 0.49) {
          const slide = Math.sign(diffY) * Math.min(Math.abs(diffY), effSpeed * dt * 1.25);
          if (!this.collidesAt(actor, actor.x, actor.y + slide)) actor.y += slide;
        } else {
          actor.vx *= 0.2;
        }
      }
    }

    if (Math.abs(stepY) > 0.0001) {
      const nextY = actor.y + stepY;
      if (!this.collidesAt(actor, actor.x, nextY)) {
        actor.y = nextY;
      } else {
        const targetX = Math.floor(actor.x) + 0.5;
        const diffX = targetX - actor.x;
        if (Math.abs(diffX) > 0.015 && Math.abs(diffX) < 0.49) {
          const slide = Math.sign(diffX) * Math.min(Math.abs(diffX), effSpeed * dt * 1.25);
          if (!this.collidesAt(actor, actor.x + slide, actor.y)) actor.x += slide;
        } else {
          actor.vy *= 0.2;
        }
      }
    }

    const faceBlend = 1 - Math.exp(-14 * dt);
    actor.renderFacingX += (actor.facingX - actor.renderFacingX) * faceBlend;
    actor.renderFacingY += (actor.facingY - actor.renderFacingY) * faceBlend;

    const spring = 1 - Math.exp(-12 * dt);
    actor.squashX += (1 - actor.squashX) * spring;
    actor.squashY += (1 - actor.squashY) * spring;
    actor.hopZ = Math.max(0, actor.hopZ - dt * 1.45);

    const actualSpeed = Math.hypot(actor.x - prevX, actor.y - prevY) / Math.max(dt, 0.001);
    actor.scarfPhase += dt * (4.5 + actualSpeed * 2.4);

    if (actualSpeed > 0.35) {
      actor.walkPhase += dt * (9.5 + actualSpeed * 1.4);
      actor.dustTimer -= dt;
      if (actor.dustTimer <= 0) {
        actor.dustTimer = 0.16;
        const dustColor =
          this.activeMap === 'SNOW'
            ? 'rgba(224, 242, 254, 0.8)'
            : this.activeMap === 'DESERT'
              ? 'rgba(253, 230, 138, 0.72)'
              : this.activeMap === 'CYBER'
                ? 'rgba(0, 245, 255, 0.6)'
                : 'rgba(241, 245, 249, 0.65)';
        this.particles.push({
          x: actor.x - actor.renderFacingX * 0.18 + (Math.random() - 0.5) * 0.14,
          y: actor.y + 0.28,
          vx: -actor.vx * 0.18 + (Math.random() - 0.5) * 0.4,
          vy: -0.25 - Math.random() * 0.35,
          size: 2.8 + Math.random() * 1.8,
          color: dustColor,
          age: 0,
          maxAge: 0.28,
        });
      }
    }
  }

  private handleSpecialTileEffects(actor: Actor, dt: number): void {
    const col = Math.floor(actor.x);
    const row = Math.floor(actor.y);

    for (const pad of this.boostPads) {
      if (pad.col === col && pad.row === row) {
        const pushX = pad.dirX * 3.2 * dt;
        const pushY = pad.dirY * 3.2 * dt;
        if (!this.collidesAt(actor, actor.x + pushX, actor.y + pushY)) {
          actor.x += pushX;
          actor.y += pushY;
        }
      }
    }

    if (actor.portalCooldown <= 0) {
      for (const portal of this.portals) {
        if (portal.col === col && portal.row === row) {
          const dist = Math.hypot(actor.x - (portal.col + 0.5), actor.y - (portal.row + 0.5));
          if (dist < 0.34) {
            this.spawnBurst(actor.x, actor.y, portal.color, 10);
            actor.x = portal.pairCol + 0.5;
            actor.y = portal.pairRow + 0.5;
            actor.portalCooldown = 2.2;
            actor.squashX = 0.76;
            actor.squashY = 1.28;
            actor.hopZ = 0.2;
            this.spawnBurst(actor.x, actor.y, '#ffffff', 10);
            if (actor.isPlayer) this.sound.playPowerUp();
            break;
          }
        }
      }
    }
  }

  private collidesAt(actor: Actor, cx: number, cy: number): boolean {
    const r = 0.29; // Slim arcade hitbox for silky corridor turning!
    const minC = Math.floor(cx - r);
    const maxC = Math.floor(cx + r);
    const minR = Math.floor(cy - r);
    const maxR = Math.floor(cy + r);

    for (let row = minR; row <= maxR; row++) {
      for (let col = minC; col <= maxC; col++) {
        if (row < 0 || row >= this.rows || col < 0 || col >= this.cols) return true;
        if (!this.isWalkableTile(this.grid[row][col])) return true;

        const bomb = this.bombs.find((b) => b.col === col && b.row === row);
        if (bomb && !(bomb.ownerId === actor.id && bomb.passableByOwner)) return true;
      }
    }
    return false;
  }

  private dropBomb(actor: Actor): boolean {
    if (actor.activeBombs >= actor.maxBombs) return false;
    const col = Math.floor(actor.x);
    const row = Math.floor(actor.y);
    if (!this.isWalkableTile(this.grid[row]?.[col])) return false;
    if (this.bombs.some((b) => b.col === col && b.row === row)) return false;

    actor.activeBombs += 1;
    actor.squashX = 1.24;
    actor.squashY = 0.78;
    actor.hopZ = 0.14;
    this.bombs.push({
      id: this.nextEntityId++,
      ownerId: actor.id,
      col,
      row,
      fuse: 2.2,
      maxFuse: 2.2,
      range: Math.min(MAX_FLAME_RANGE, actor.flameRange), // Strict max 3-tile cap!
      style: actor.bombStyle,
      passableByOwner: true,
    });
    return true;
  }

  private detonateBomb(bomb: Bomb): void {
    const idx = this.bombs.findIndex((b) => b.id === bomb.id);
    if (idx === -1) return;
    this.bombs.splice(idx, 1);

    const owner = this.actors.find((a) => a.id === bomb.ownerId);
    if (owner) owner.activeBombs = Math.max(0, owner.activeBombs - 1);

    const spec = BOMB_STYLES.find((s) => s.kind === bomb.style) || BOMB_STYLES[0];
    this.sound.playExplosion();
    this.shakeTimer = 0.18;
    this.shakeIntensity = 5;

    this.addFlameCell(bomb.col, bomb.row, true, bomb.style, 'CORE', false);
    this.spawnBurst(bomb.col + 0.5, bomb.row + 0.5, spec.particleColor, 14);

    const dirs: Array<[number, number]> = [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ];
    const clampedRange = Math.min(MAX_FLAME_RANGE, bomb.range);

    for (const [dc, dr] of dirs) {
      const dirAxis: FlameDir = dc !== 0 ? 'H' : 'V';
      for (let step = 1; step <= clampedRange; step++) {
        const c = bomb.col + dc * step;
        const r = bomb.row + dr * step;
        if (r < 0 || r >= this.rows || c < 0 || c >= this.cols) break;
        const tile = this.grid[r][c];
        if (tile === TileType.SOLID) break;

        const isEnd = step === clampedRange || tile === TileType.CRATE;
        this.addFlameCell(c, r, false, bomb.style, dirAxis, isEnd);

        const chained = this.bombs.find((b) => b.col === c && b.row === r);
        if (chained) chained.fuse = 0;

        if (tile === TileType.CRATE) {
          this.grid[r][c] = TileType.EMPTY;
          this.spawnBurst(c + 0.5, r + 0.5, spec.particleColor, 9);
          if (owner?.isPlayer) this.addScore(50);
          this.maybeSpawnPowerUp(c, r);
          break;
        }
      }
    }
  }

  private addFlameCell(
    col: number,
    row: number,
    isCore: boolean,
    style: BombStyleKind,
    dir: FlameDir,
    isEnd: boolean
  ): void {
    const existing = this.flames.find((f) => f.col === col && f.row === row);
    if (existing) {
      existing.timer = existing.maxTimer;
      existing.isCore = existing.isCore || isCore;
      existing.dir = existing.isCore ? 'CORE' : dir;
      existing.style = style;
      existing.isEnd = existing.isEnd && isEnd;
    } else {
      this.flames.push({ col, row, timer: 0.45, maxTimer: 0.45, style, dir, isCore, isEnd });
    }
  }

  private maybeSpawnPowerUp(col: number, row: number): void {
    if (Math.random() > 0.5) return;
    const roll = Math.random();
    let kind: PowerUpKind = 'BOMB';
    if (roll < 0.34) kind = 'BOMB';
    else if (roll < 0.64) kind = 'FLAME';
    else if (roll < 0.8) kind = 'SPEED';
    else if (roll < 0.91) kind = 'SHIELD';
    else kind = 'GOLD';

    this.powerUps.push({ id: this.nextEntityId++, col, row, kind, age: 0 });
  }

  private collectPowerUps(actor: Actor): void {
    const col = Math.floor(actor.x);
    const row = Math.floor(actor.y);
    for (let i = this.powerUps.length - 1; i >= 0; i--) {
      const pu = this.powerUps[i];
      if (pu.col === col && pu.row === row) {
        this.powerUps.splice(i, 1);
        let label = '+1 BOMB';
        if (pu.kind === 'BOMB') {
          if (actor.maxBombs < 5) {
            actor.maxBombs += 1;
            label = `+1 BOMB (${actor.maxBombs}/5)!`;
          } else {
            label = 'MAX 5 BOMBS!';
          }
        } else if (pu.kind === 'FLAME') {
          if (actor.flameRange < MAX_FLAME_RANGE) {
            actor.flameRange += 1;
            label = `+1 RANGE (${actor.flameRange}/3)!`;
          } else {
            label = 'MAX RANGE (3)!';
          }
        } else if (pu.kind === 'SPEED') {
          actor.speed = Math.min(5.3, actor.speed + 0.45);
          label = 'SPEED UP!';
        } else if (pu.kind === 'SHIELD') {
          actor.hasShield = true;
          label = 'SHIELD!';
        } else if (pu.kind === 'GOLD') {
          if (actor.isPlayer) {
            this.saveData.coins += 2;
            this.stageCoinsEarned += 2;
            label = '+2 🪙';
          }
        }

        if (actor.isPlayer) {
          actor.squashX = 0.82;
          actor.squashY = 1.24;
          actor.hopZ = 0.18;
          this.sound.playPowerUp();
          this.addScore(100);
          this.spawnPopup(actor.x, actor.y - 0.5, label, '#fef08a');
          this.emitHud();
        }
      }
    }
  }

  private checkFlameHits(): void {
    for (const actor of this.actors) {
      if (!actor.alive || actor.invulnTimer > 0) continue;
      const col = Math.floor(actor.x);
      const row = Math.floor(actor.y);
      const hit = this.flames.some((f) => f.col === col && f.row === row);
      if (!hit) continue;

      if (actor.hasShield) {
        actor.hasShield = false;
        actor.invulnTimer = 1.6;
        this.spawnBurst(actor.x, actor.y, '#38bdf8', 12);
        if (actor.isPlayer) {
          this.spawnPopup(actor.x, actor.y - 0.5, 'SHIELD SAVED!', '#38bdf8');
          this.emitHud();
        }
        continue;
      }

      if (actor.isBoss && actor.hp > 1) {
        actor.hp -= 1;
        actor.invulnTimer = 1.35;
        actor.squashX = 1.3;
        actor.squashY = 0.72;
        this.shakeTimer = 0.22;
        this.shakeIntensity = 7;
        this.spawnBurst(actor.x, actor.y, '#facc15', 16);
        this.sound.playKnockout();
        this.addScore(200);
        this.spawnPopup(actor.x, actor.y - 0.7, `BOSS -1 HP!`, '#f87171');
        this.emitHud();
        continue;
      }

      actor.alive = false;
      this.spawnBurst(actor.x, actor.y, actor.helmetColor, actor.isBoss ? 32 : 18);
      this.sound.playKnockout();

      if (!actor.isPlayer) {
        // Kill Combo Fever Streak!
        this.comboCount += 1;
        this.comboTimer = 4.5;
        const mult = Math.min(4, this.comboCount);
        const pts = (actor.isBoss ? 1200 : 300) * mult;
        const goldGain = actor.isBoss ? 10 : 1; // +1 Gold per kill, +10 Gold for Boss!

        this.addScore(pts);
        this.saveData.coins += goldGain;
        this.stageCoinsEarned += goldGain;

        const comboTag =
          actor.isBoss
            ? `BOSS KO! +${goldGain} 🪙`
            : this.comboCount >= 4
              ? `UNSTOPPABLE x4! +1 🪙`
              : this.comboCount === 3
                ? `TRIPLE KILL x3! +1 🪙`
                : this.comboCount === 2
                  ? `DOUBLE KILL x2! +1 🪙`
                  : `+${pts}  +1 🪙`;

        this.spawnPopup(actor.x, actor.y - 0.5, comboTag, this.comboCount >= 2 ? '#fde047' : '#4ade80');
        if (this.comboCount >= 2 || actor.isBoss) {
          this.spawnBurst(actor.x, actor.y, '#fde047', 16);
        }
        this.emitHud();
      }
    }
  }

  private computeDangerTiles(): Set<string> {
    const danger = new Set<string>();
    for (const f of this.flames) danger.add(`${f.col},${f.row}`);
    for (const vent of this.lavaVents) {
      if (vent.erupting || vent.timer <= vent.warnDuration) danger.add(`${vent.col},${vent.row}`);
    }
    const dirs: Array<[number, number]> = [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ];
    for (const b of this.bombs) {
      danger.add(`${b.col},${b.row}`);
      const rMax = Math.min(MAX_FLAME_RANGE, b.range);
      for (const [dc, dr] of dirs) {
        for (let step = 1; step <= rMax; step++) {
          const c = b.col + dc * step;
          const r = b.row + dr * step;
          if (r < 0 || r >= this.rows || c < 0 || c >= this.cols) break;
          if (this.grid[r][c] === TileType.SOLID) break;
          danger.add(`${c},${r}`);
          if (this.grid[r][c] === TileType.CRATE) break;
        }
      }
    }
    return danger;
  }

  private isTileWalkableForBot(c: number, r: number): boolean {
    if (r < 1 || r >= this.rows - 1 || c < 1 || c >= this.cols - 1) return false;
    if (!this.isWalkableTile(this.grid[r][c])) return false;
    return !this.bombs.some((b) => b.col === c && b.row === r);
  }

  /**
   * BFS pathfinder returning the first [dx, dy] step toward the nearest tile matching `isGoal`.
   */
  private findFirstStepBFS(
    startC: number,
    startR: number,
    maxDepth: number,
    avoidDanger: Set<string> | null,
    isGoal: (c: number, r: number) => boolean
  ): [number, number] | null {
    const dirs: Array<[number, number]> = [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ];
    const visited = new Set<string>([`${startC},${startR}`]);
    const queue: Array<{ c: number; r: number; firstDx: number; firstDy: number; depth: number }> = [];

    for (const [dc, dr] of dirs) {
      const nc = startC + dc;
      const nr = startR + dr;
      if (!this.isTileWalkableForBot(nc, nr)) continue;
      if (avoidDanger && avoidDanger.has(`${nc},${nr}`)) continue;
      const key = `${nc},${nr}`;
      visited.add(key);
      if (isGoal(nc, nr)) return [dc, dr];
      queue.push({ c: nc, r: nr, firstDx: dc, firstDy: dr, depth: 1 });
    }

    let head = 0;
    while (head < queue.length) {
      const cur = queue[head++];
      if (cur.depth >= maxDepth) continue;
      for (const [dc, dr] of dirs) {
        const nc = cur.c + dc;
        const nr = cur.r + dr;
        const key = `${nc},${nr}`;
        if (visited.has(key)) continue;
        if (!this.isTileWalkableForBot(nc, nr)) continue;
        if (avoidDanger && avoidDanger.has(key)) continue;
        visited.add(key);
        if (isGoal(nc, nr)) return [cur.firstDx, cur.firstDy];
        queue.push({ c: nc, r: nr, firstDx: cur.firstDx, firstDy: cur.firstDy, depth: cur.depth + 1 });
      }
    }
    return null;
  }

  /**
   * Simulates placing a bomb at (col, row) and verifies via BFS that the bot has
   * a guaranteed safe escape tile within 5 steps (prevents bot suicide!).
   */
  private findEscapeAfterSimulatedBomb(
    col: number,
    row: number,
    range: number,
    baseDanger: Set<string>
  ): [number, number] | null {
    const simDanger = new Set<string>(baseDanger);
    simDanger.add(`${col},${row}`);
    const dirs: Array<[number, number]> = [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ];
    const rMax = Math.min(MAX_FLAME_RANGE, range);
    for (const [dc, dr] of dirs) {
      for (let step = 1; step <= rMax; step++) {
        const c = col + dc * step;
        const r = row + dr * step;
        if (r < 0 || r >= this.rows || c < 0 || c >= this.cols) break;
        if (this.grid[r][c] === TileType.SOLID) break;
        simDanger.add(`${c},${r}`);
        if (this.grid[r][c] === TileType.CRATE) break;
      }
    }
    return this.findFirstStepBFS(col, row, 5, null, (c, r) => !simDanger.has(`${c},${r}`));
  }

  /**
   * Smart Tactical Bot AI:
   * 1. BFS multi-tile evasion from bomb blast rays, flames & lava vents.
   * 2. Never commits suicide (simulates bomb cross + BFS escape check before dropping).
   * 3. Actively hunts Power-Ups, intercepts & traps the Player, and clears crates strategically.
   */
  private updateRivalAI(bot: Actor, danger: Set<string>, dt: number): void {
    const tuning = this.getAutoTuning();
    bot.aiDecisionTimer -= dt;
    const col = Math.floor(bot.x);
    const row = Math.floor(bot.y);
    const inDanger = danger.has(`${col},${row}`);

    if (bot.aiDecisionTimer <= 0 || inDanger) {
      bot.aiDecisionTimer = inDanger ? 0.08 : tuning.reactionInterval + Math.random() * 0.1;

      // Priority 1: Standing in danger -> BFS shortest path to nearest safe tile!
      if (inDanger) {
        const escapeStep = this.findFirstStepBFS(col, row, 6, null, (c, r) => !danger.has(`${c},${r}`));
        if (escapeStep) {
          bot.aiTargetDirX = escapeStep[0];
          bot.aiTargetDirY = escapeStep[1];
        } else {
          // Emergency fallback: move to any passable tile away from bomb center
          const anyStep = this.findFirstStepBFS(col, row, 2, null, () => true);
          bot.aiTargetDirX = anyStep ? anyStep[0] : 0;
          bot.aiTargetDirY = anyStep ? anyStep[1] : 0;
        }
        this.moveActor(bot, bot.aiTargetDirX, bot.aiTargetDirY, dt);
        return;
      }

      // Priority 2: Tactical Bomb Placement (only when guaranteed BFS escape exists!)
      const player = this.actors.find((a) => a.isPlayer && a.alive);
      const dirs: Array<[number, number]> = [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ];
      const nearCrate = dirs.some(([dc, dr]) => this.grid[row + dr]?.[col + dc] === TileType.CRATE);

      // Check if player is aligned in blast cross or very close
      let playerInBlastThreat = false;
      if (player) {
        const pCol = Math.floor(player.x);
        const pRow = Math.floor(player.y);
        const aligned =
          (pCol === col && Math.abs(pRow - row) <= bot.flameRange) ||
          (pRow === row && Math.abs(pCol - col) <= bot.flameRange);
        const closeDist = Math.hypot(player.x - bot.x, player.y - bot.y) <= 2.3;
        playerInBlastThreat = aligned || closeDist;
      }

      if ((playerInBlastThreat || nearCrate) && bot.activeBombs < bot.maxBombs) {
        const triggerChance = playerInBlastThreat
          ? Math.min(0.95, tuning.bombAggression + 0.25)
          : tuning.bombAggression;
        if (Math.random() < triggerChance) {
          const escapeStep = this.findEscapeAfterSimulatedBomb(col, row, bot.flameRange, danger);
          if (escapeStep && this.dropBomb(bot)) {
            bot.aiTargetDirX = escapeStep[0];
            bot.aiTargetDirY = escapeStep[1];
            this.moveActor(bot, bot.aiTargetDirX, bot.aiTargetDirY, dt);
            return;
          }
        }
      }

      // Priority 3: Grab nearby Power-Up safely via BFS
      const puStep = this.findFirstStepBFS(col, row, 5, danger, (c, r) =>
        this.powerUps.some((p) => p.col === c && p.row === r)
      );
      if (puStep) {
        bot.aiTargetDirX = puStep[0];
        bot.aiTargetDirY = puStep[1];
        this.moveActor(bot, bot.aiTargetDirX, bot.aiTargetDirY, dt);
        return;
      }

      // Priority 4: Hunt / intercept Player via safe BFS!
      if (player) {
        const pCol = Math.floor(player.x);
        const pRow = Math.floor(player.y);
        const huntStep = this.findFirstStepBFS(
          col,
          row,
          10,
          danger,
          (c, r) => Math.abs(c - pCol) + Math.abs(r - pRow) <= 1
        );
        if (huntStep) {
          bot.aiTargetDirX = huntStep[0];
          bot.aiTargetDirY = huntStep[1];
          this.moveActor(bot, bot.aiTargetDirX, bot.aiTargetDirY, dt);
          return;
        }
      }

      // Priority 5: Move toward nearest destructible crate to open routes
      const crateStep = this.findFirstStepBFS(col, row, 7, danger, (c, r) =>
        dirs.some(([dc, dr]) => this.grid[r + dr]?.[c + dc] === TileType.CRATE)
      );
      if (crateStep) {
        bot.aiTargetDirX = crateStep[0];
        bot.aiTargetDirY = crateStep[1];
      } else {
        // Patrol safely without stepping into danger
        const safeNeighbor = dirs.filter(
          ([dc, dr]) => this.isTileWalkableForBot(col + dc, row + dr) && !danger.has(`${col + dc},${row + dr}`)
        );
        if (safeNeighbor.length > 0) {
          const pick = safeNeighbor[Math.floor(Math.random() * safeNeighbor.length)];
          bot.aiTargetDirX = pick[0];
          bot.aiTargetDirY = pick[1];
        } else {
          bot.aiTargetDirX = 0;
          bot.aiTargetDirY = 0;
        }
      }
    }

    this.moveActor(bot, bot.aiTargetDirX, bot.aiTargetDirY, dt);
  }

  private dropNextSuddenDeathBlock(): void {
    while (this.suddenDeathIdx < this.suddenDeathPath.length) {
      const [c, r] = this.suddenDeathPath[this.suddenDeathIdx++];
      if (this.grid[r][c] === TileType.SOLID) continue;

      this.grid[r][c] = TileType.SOLID;
      this.shakeTimer = 0.12;
      this.shakeIntensity = 4;
      this.spawnBurst(c + 0.5, r + 0.5, '#94a3b8', 8);

      this.powerUps = this.powerUps.filter((p) => !(p.col === c && p.row === r));
      for (const a of this.actors) {
        if (a.alive && Math.floor(a.x) === c && Math.floor(a.y) === r) {
          a.alive = false;
          this.sound.playKnockout();
        }
      }
      break;
    }
  }

  private findSafeReviveTile(): [number, number] {
    const danger = this.computeDangerTiles();
    for (let r = 1; r < this.rows - 1; r++) {
      for (let c = 1; c < this.cols - 1; c++) {
        if (this.grid[r][c] === TileType.EMPTY && !danger.has(`${c},${r}`)) return [c, r];
      }
    }
    return [1, 1];
  }

  private addScore(points: number): void {
    this.score += points;
    if (this.score > this.saveData.highScore) this.saveData.highScore = this.score;
  }

  private recordRunAndSyncScore(): void {
    if (this.score > 0) {
      this.saveData.bestRuns = [
        ...this.saveData.bestRuns,
        { score: this.score, world: this.world, stage: this.stage },
      ]
        .sort((a, b) => b.score - a.score)
        .slice(0, 5);
    }
    void this.sdk.saveData(this.saveData);
    void this.sdk.sendScore(this.saveData.highScore);
  }

  private handleStageClear(): void {
    this.phase = 'STAGE_CLEAR';
    const timeBonus = Math.floor(this.timeRemaining) * 5;
    this.addScore(400 + timeBonus);

    if (this.gameMode === 'CAMPAIGN') {
      if (this.campaignChapter < 6 && this.saveData.unlockedChapters <= this.campaignChapter) {
        this.saveData.unlockedChapters = this.campaignChapter + 1;
        this.worldJustUnlocked = this.campaignChapter + 1;
      }
    } else if (this.stage === 9 && this.world < WORLD_THEMES.length && this.saveData.unlockedWorlds <= this.world) {
      this.saveData.unlockedWorlds = this.world + 1;
      this.worldJustUnlocked = this.world + 1;
    }

    this.sound.playStageClear();
    this.recordRunAndSyncScore();
    this.emitHud();
  }

  private handlePlayerKnockedOut(): void {
    this.phase = 'KNOCKED_OUT';
    if (this.saveData.lives > 0) {
      this.saveData.lives -= 1;
      this.saveData.lastLifeTs = Date.now();
    }
    this.recordRunAndSyncScore();
    this.emitHud();
  }

  private spawnBurst(x: number, y: number, color: string, count: number): void {
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 1.2 + Math.random() * 3.4;
      this.particles.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        size: 3 + Math.random() * 4,
        color,
        age: 0,
        maxAge: 0.35 + Math.random() * 0.25,
      });
    }
  }

  private spawnPopup(x: number, y: number, text: string, color: string): void {
    this.popups.push({ x, y, text, color, age: 0, maxAge: 1.15 });
  }

  private updateParticlesAndPopups(dt: number): void {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.age += dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.age >= p.maxAge) this.particles.splice(i, 1);
    }
    for (let i = this.popups.length - 1; i >= 0; i--) {
      this.popups[i].age += dt;
      if (this.popups[i].age >= this.popups[i].maxAge) this.popups.splice(i, 1);
    }
  }

  private renderFrame(): void {
    const shakeX = this.shakeTimer > 0 ? (Math.random() - 0.5) * 2 * this.shakeIntensity : 0;
    const shakeY = this.shakeTimer > 0 ? (Math.random() - 0.5) * 2 * this.shakeIntensity : 0;

    this.renderer.render(this.ctx, this.viewW, this.viewH, {
      cols: this.cols,
      rows: this.rows,
      grid: this.grid,
      fogGrid: this.fogGrid,
      actors: this.actors,
      bombs: this.bombs,
      flames: this.flames,
      powerUps: this.powerUps,
      particles: this.particles,
      popups: this.popups,
      lavaVents: this.lavaVents,
      portals: this.portals,
      boostPads: this.boostPads,
      blackHole: this.blackHole,
      useCamera: this.gameMode === 'CAMPAIGN',
      cameraX: this.cameraX,
      cameraY: this.cameraY,
      activeMap: this.activeMap,
      time: this.time,
      tutorialStep: this.phase === 'PLAYING' ? this.tutorialStep : 2,
      shakeX,
      shakeY,
    });
  }

  private emitHud(): void {
    const player = this.actors.find((a) => a.isPlayer);
    const boss = this.actors.find((a) => a.isBoss && a.alive);
    const rivalsLeft = this.actors.filter((a) => !a.isPlayer && a.alive).length;
    this.onHudChange({
      phase: this.phase,
      gameMode: this.gameMode,
      world: this.world,
      stage: this.stage,
      unlockedWorlds: this.saveData.unlockedWorlds,
      campaignChapter: this.campaignChapter,
      unlockedChapters: this.saveData.unlockedChapters,
      blackHoleUnlocked: this.blackHole?.unlocked ?? false,
      storyBannerText: this.storyBannerText,
      score: this.score,
      highScore: this.saveData.highScore,
      coins: this.saveData.coins,
      lives: this.saveData.lives,
      stageCoinsEarned: this.stageCoinsEarned,
      doubleCoinsClaimed: this.doubleCoinsClaimed,
      bonusSlotActive: this.bonusSlotActive,
      reviveUsed: this.reviveUsed,
      worldJustUnlocked: this.worldJustUnlocked,
      rivalsLeft,
      bossHp: boss?.hp ?? 0,
      bossMaxHp: boss?.maxHp ?? 0,
      comboCount: this.comboCount,
      timeRemaining: Math.ceil(this.timeRemaining),
      bombsCap: player?.maxBombs ?? 1,
      flameRange: player?.flameRange ?? 1,
      hasShield: player?.hasShield ?? false,
      paused: this.userPaused || this.systemPaused,
      adBusy: this.adBusy,
      suddenDeath: this.suddenDeath,
      controlScheme: this.saveData.controlScheme,
      activeMap: this.activeMap,
    });
  }
}
