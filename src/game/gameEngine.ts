import { SoundEngine } from '../audio/soundEngine';
import { t } from '../i18n/strings';
import {
  ControlScheme,
  DEFAULT_SAVE_DATA,
  DifficultyLevel,
  MapSelection,
  PlayerSaveData,
  YTGameSDKManager,
} from '../sdk/sdkManager';
import { ChibiRenderer } from './chibiRenderer';
import {
  ActiveMapTheme,
  Actor,
  Bomb,
  BoostPad,
  CHIBI_SKINS,
  FlameCell,
  FloatingPopup,
  GamePhase,
  GRID_COLS,
  GRID_ROWS,
  HudState,
  LavaVent,
  Particle,
  PortalPad,
  PowerUpItem,
  PowerUpKind,
  TileType,
} from './types';

const RIVAL_PALETTES = [
  { helmet: '#dc2626', suit: '#ef4444', accent: '#fde047' },
  { helmet: '#7c3aed', suit: '#8b5cf6', accent: '#f9a8d4' },
  { helmet: '#0891b2', suit: '#06b6d4', accent: '#fef08a' },
  { helmet: '#ea580c', suit: '#f97316', accent: '#ffffff' },
  { helmet: '#be185d', suit: '#ec4899', accent: '#fde047' },
  { helmet: '#4f46e5', suit: '#6366f1', accent: '#bae6fd' },
  { helmet: '#65a30d', suit: '#84cc16', accent: '#fef9c3' },
  { helmet: '#475569', suit: '#64748b', accent: '#f87171' },
];

// 9 guaranteed-open spawn pockets (Player at index 0 + up to 8 AI Bots)
const SPAWN_SLOTS: Array<[number, number]> = [
  [1, 1],
  [GRID_COLS - 2, GRID_ROWS - 2],
  [GRID_COLS - 2, 1],
  [1, GRID_ROWS - 2],
  [6, 1],
  [6, GRID_ROWS - 2],
  [1, 5],
  [GRID_COLS - 2, 5],
  [6, 5],
];

const MAP_ROTATION: ActiveMapTheme[] = ['MEADOW', 'ICE', 'VOLCANO', 'CYBER'];

const DIFFICULTY_TUNING: Record<
  DifficultyLevel,
  {
    baseSpeed: number;
    reactionInterval: number;
    bombAggression: number;
    chaseChance: number;
    bonusBombs: number;
    bonusFlame: number;
    crateDensity: number;
    suddenDeathStepSec: number;
    iceGrip: number;
    lavaInterval: number;
    lavaVentCount: number;
  }
> = {
  EASY: {
    baseSpeed: 2.15,
    reactionInterval: 0.48,
    bombAggression: 0.28,
    chaseChance: 0.35,
    bonusBombs: 0,
    bonusFlame: 0,
    crateDensity: 0.44,
    suddenDeathStepSec: 1.75,
    iceGrip: 7.0,
    lavaInterval: 6.2,
    lavaVentCount: 2,
  },
  NORMAL: {
    baseSpeed: 2.65,
    reactionInterval: 0.3,
    bombAggression: 0.48,
    chaseChance: 0.65,
    bonusBombs: 0,
    bonusFlame: 0,
    crateDensity: 0.52,
    suddenDeathStepSec: 1.35,
    iceGrip: 5.0,
    lavaInterval: 4.5,
    lavaVentCount: 3,
  },
  HARD: {
    baseSpeed: 3.15,
    reactionInterval: 0.17,
    bombAggression: 0.72,
    chaseChance: 0.88,
    bonusBombs: 1,
    bonusFlame: 1,
    crateDensity: 0.62,
    suddenDeathStepSec: 0.95,
    iceGrip: 3.6,
    lavaInterval: 3.2,
    lavaVentCount: 4,
  },
};

export class BomberGameEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private sdk: YTGameSDKManager;
  private sound: SoundEngine;
  private renderer = new ChibiRenderer();
  private onHudChange: (hud: HudState) => void;

  private saveData: PlayerSaveData = { ...DEFAULT_SAVE_DATA };
  private phase: GamePhase = 'TITLE';
  private stage = 1;
  private score = 0;
  private stageCoinsEarned = 0;
  private doubleCoinsClaimed = false;
  private bonusSlotActive = false;
  private reviveUsed = false;

  private grid: TileType[][] = [];
  private actors: Actor[] = [];
  private bombs: Bomb[] = [];
  private flames: FlameCell[] = [];
  private powerUps: PowerUpItem[] = [];
  private particles: Particle[] = [];
  private popups: FloatingPopup[] = [];
  private lavaVents: LavaVent[] = [];
  private portals: PortalPad[] = [];
  private boostPads: BoostPad[] = [];
  private activeMap: ActiveMapTheme = 'MEADOW';

  private nextEntityId = 1;
  private time = 0;
  private timeRemaining = 120;
  private suddenDeath = false;
  private suddenDeathTimer = 0;
  private suddenDeathPath: Array<[number, number]> = [];
  private suddenDeathIdx = 0;

  private tutorialStep = 0; // 0 = move hint, 1 = bomb hint, 2 = done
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
    if (!context) {
      throw new Error('Could not acquire 2D rendering context');
    }
    this.ctx = context;
    this.sdk = sdk;
    this.sound = sound;
    this.onHudChange = onHudChange;
  }

  public async init(): Promise<void> {
    // 1. Build initial arena & render first frame immediately for YouTube Playables firstFrameReady()
    this.setupStage(1, false);
    this.resize();
    this.renderFrame();
    this.sdk.notifyFirstFrameReady();

    // 2. Register mandatory YouTube Playables system listeners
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

    // 3. Load cloud / local save data
    this.saveData = await this.sdk.loadData();
    this.setupStage(1, false);
    this.applySelectedSkinToPlayer();

    // 4. Start loop and notify gameReady()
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
    this.renderer.computeLayout(this.viewW, this.viewH, this.isPortrait);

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
      if (this.tutorialStep < 2) {
        this.tutorialStep = 2;
      }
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

  public startNewRun(): void {
    this.sound.playClick();
    this.score = 0;
    this.stage = 1;
    this.userPaused = false;
    this.sound.setPaused(this.systemPaused);
    this.tutorialStep = 0;
    this.playerMovedDist = 0;
    this.setupStage(1, true);
    this.phase = 'PLAYING';
    this.emitHud();
  }

  public restartCurrentStage(): void {
    this.sound.playClick();
    this.userPaused = false;
    this.sound.setPaused(this.systemPaused);
    this.setupStage(this.stage, true);
    this.phase = 'PLAYING';
    this.emitHud();
  }

  public async nextStage(): Promise<void> {
    if (this.adBusy) return;
    this.sound.playClick();
    this.adBusy = true;
    this.emitHud();
    await this.sdk.maybeShowInterstitialAd();
    this.adBusy = false;

    this.stage += 1;
    if (this.stage > this.saveData.bestStage) {
      this.saveData.bestStage = this.stage;
      void this.sdk.saveData(this.saveData);
    }
    this.setupStage(this.stage, true);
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

  public setDifficulty(level: DifficultyLevel): void {
    if (this.saveData.difficulty === level) return;
    this.saveData.difficulty = level;
    this.sound.playClick();
    void this.sdk.saveData(this.saveData);
    if (this.phase === 'TITLE') {
      this.setupStage(1, false);
    }
    this.emitHud();
  }

  public setBotCount(count: number): void {
    const clamped = Math.min(8, Math.max(4, Math.floor(count)));
    if (this.saveData.botCount === clamped) return;
    this.saveData.botCount = clamped;
    this.sound.playClick();
    void this.sdk.saveData(this.saveData);
    if (this.phase === 'TITLE') {
      this.setupStage(1, false);
    }
    this.emitHud();
  }

  public setControlScheme(scheme: ControlScheme): void {
    if (this.saveData.controlScheme === scheme) return;
    this.saveData.controlScheme = scheme;
    this.sound.playClick();
    void this.sdk.saveData(this.saveData);
    this.emitHud();
  }

  public setMapSelection(selection: MapSelection): void {
    if (this.saveData.mapSelection === selection) return;
    this.saveData.mapSelection = selection;
    this.sound.playClick();
    void this.sdk.saveData(this.saveData);
    if (this.phase === 'TITLE') {
      this.setupStage(1, false);
    }
    this.emitHud();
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
    const player = this.actors.find((a) => a.isPlayer);
    if (player) {
      player.helmetColor = skin.helmet;
      player.suitColor = skin.suit;
      player.accentColor = skin.accent;
    }
  }

  private isPaused(): boolean {
    return this.userPaused || this.systemPaused || this.adBusy;
  }

  private setupStage(stageNum: number, applyBonus: boolean): void {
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

    const tuning = DIFFICULTY_TUNING[this.saveData.difficulty] ?? DIFFICULTY_TUNING.NORMAL;
    this.activeMap =
      this.saveData.mapSelection === 'AUTO'
        ? MAP_ROTATION[(stageNum - 1) % MAP_ROTATION.length]
        : this.saveData.mapSelection;

    this.timeRemaining = Math.max(80, 125 - (stageNum - 1) * 5);
    this.suddenDeath = false;
    this.suddenDeathTimer = 0;
    this.suddenDeathPath = this.buildSpiralPath();
    this.suddenDeathIdx = 0;
    this.reviveUsed = false;
    this.doubleCoinsClaimed = false;
    this.stageCoinsEarned = 0;

    // 1. Build arena grid (HARD difficulty adds extra tactical choke pillars)
    for (let r = 0; r < GRID_ROWS; r++) {
      const row: TileType[] = [];
      for (let c = 0; c < GRID_COLS; c++) {
        const isBorder = r === 0 || r === GRID_ROWS - 1 || c === 0 || c === GRID_COLS - 1;
        const isPillar = r % 2 === 0 && c % 2 === 0;
        const isHardChoke =
          this.saveData.difficulty === 'HARD' &&
          ((c === 3 && r === 3) || (c === 9 && r === 3) || (c === 3 && r === 7) || (c === 9 && r === 7));
        if (isBorder || isPillar || isHardChoke) {
          row.push(TileType.SOLID);
        } else {
          row.push(TileType.EMPTY);
        }
      }
      this.grid.push(row);
    }

    // Reserve safe escape pockets around every active spawn slot (player + selected bots)
    const rivalCount = Math.min(8, Math.max(4, this.saveData.botCount));
    const activeSlots = SPAWN_SLOTS.slice(0, 1 + rivalCount);
    const safeKeys = new Set<string>();
    for (const [sc, sr] of activeSlots) {
      safeKeys.add(`${sc},${sr}`);
      for (const [dc, dr] of [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ]) {
        const nc = sc + dc;
        const nr = sr + dr;
        if (this.grid[nr]?.[nc] === TileType.EMPTY) {
          safeKeys.add(`${nc},${nr}`);
        }
      }
    }

    // Configure biome-specific hazards/gadgets & keep their tiles clear of crates
    if (this.activeMap === 'VOLCANO') {
      const ventCandidates: Array<[number, number]> = [
        [4, 3],
        [8, 7],
        [8, 3],
        [4, 7],
      ];
      for (let i = 0; i < Math.min(tuning.lavaVentCount, ventCandidates.length); i++) {
        const [vc, vr] = ventCandidates[i];
        safeKeys.add(`${vc},${vr}`);
        this.lavaVents.push({
          col: vc,
          row: vr,
          timer: 2.2 + i * 1.15,
          warnDuration: 1.5,
          eruptDuration: 0.65,
          erupting: false,
        });
      }
    } else if (this.activeMap === 'CYBER') {
      const pA: [number, number] = [3, 5];
      const pB: [number, number] = [9, 5];
      safeKeys.add(`${pA[0]},${pA[1]}`);
      safeKeys.add(`${pB[0]},${pB[1]}`);
      this.portals.push(
        { col: pA[0], row: pA[1], pairCol: pB[0], pairRow: pB[1], color: '#22d3ee' },
        { col: pB[0], row: pB[1], pairCol: pA[0], pairRow: pA[1], color: '#a855f7' }
      );

      const pads: BoostPad[] = [
        { col: 6, row: 3, dirX: 0, dirY: 1 },
        { col: 6, row: 7, dirX: 0, dirY: -1 },
      ];
      if (this.saveData.difficulty === 'HARD') {
        pads.push(
          { col: 4, row: 5, dirX: 1, dirY: 0 },
          { col: 8, row: 5, dirX: -1, dirY: 0 }
        );
      }
      for (const pad of pads) {
        safeKeys.add(`${pad.col},${pad.row}`);
        this.boostPads.push(pad);
      }
    }

    // Populate destructible crates scaled by difficulty + stage
    const crateDensity = Math.min(0.68, tuning.crateDensity + (stageNum - 1) * 0.02);
    for (let r = 1; r < GRID_ROWS - 1; r++) {
      for (let c = 1; c < GRID_COLS - 1; c++) {
        if (this.grid[r][c] === TileType.EMPTY && !safeKeys.has(`${c},${r}`)) {
          if (Math.random() < crateDensity) {
            this.grid[r][c] = TileType.CRATE;
          }
        }
      }
    }

    // 2. Spawn Player Chibi at top-left
    const skin = CHIBI_SKINS.find((s) => s.id === this.saveData.selectedColor) || CHIBI_SKINS[0];
    const extraBomb = applyBonus && this.bonusSlotActive ? 1 : 0;
    const extraFlame = applyBonus && this.bonusSlotActive ? 1 : 0;
    if (applyBonus && this.bonusSlotActive) {
      this.bonusSlotActive = false;
    }

    this.actors.push({
      id: this.nextEntityId++,
      isPlayer: true,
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
      speed: 3.75,
      maxBombs: 1 + extraBomb,
      activeBombs: 0,
      flameRange: 2 + extraFlame,
      hasShield: false,
      invulnTimer: 1.5,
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

    // 3. Spawn 4..8 Rival Chibi Bots tuned by selected Difficulty
    for (let i = 0; i < rivalCount; i++) {
      const [sc, sr] = SPAWN_SLOTS[i + 1];
      const pal = RIVAL_PALETTES[i % RIVAL_PALETTES.length];
      this.actors.push({
        id: this.nextEntityId++,
        isPlayer: false,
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
        speed: Math.min(3.9, tuning.baseSpeed + (stageNum - 1) * 0.14),
        maxBombs: Math.min(3, 1 + tuning.bonusBombs + (stageNum >= 3 ? 1 : 0)),
        activeBombs: 0,
        flameRange: Math.min(5, 2 + tuning.bonusFlame + Math.floor((stageNum - 1) / 2)),
        hasShield: false,
        invulnTimer: 0.8,
        walkPhase: Math.random() * 6,
        blinkTimer: 1 + Math.random() * 3,
        alive: true,
        helmetColor: pal.helmet,
        suitColor: pal.suit,
        accentColor: pal.accent,
        aiDecisionTimer: 0.15 + Math.random() * tuning.reactionInterval,
        aiTargetDirX: 0,
        aiTargetDirY: 0,
      });
    }
  }

  private buildSpiralPath(): Array<[number, number]> {
    const path: Array<[number, number]> = [];
    let top = 1;
    let bottom = GRID_ROWS - 2;
    let left = 1;
    let right = GRID_COLS - 2;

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
      if (a.blinkTimer <= -0.14) {
        a.blinkTimer = 2.0 + Math.random() * 2.8;
      }
      a.scarfPhase += dt * 4.5;
    }
    this.updateParticlesAndPopups(dt);
  }

  private updatePlaying(dt: number): void {
    const tuning = DIFFICULTY_TUNING[this.saveData.difficulty] ?? DIFFICULTY_TUNING.NORMAL;

    // Timer & Sudden Death (speed scales with difficulty)
    this.timeRemaining = Math.max(0, this.timeRemaining - dt);
    if (this.timeRemaining <= 25 && !this.suddenDeath) {
      this.suddenDeath = true;
      this.spawnPopup(GRID_COLS / 2, GRID_ROWS / 2, t('SUDDEN_DEATH'), '#f87171');
      this.emitHud();
    }
    if (this.suddenDeath) {
      this.suddenDeathTimer += dt;
      if (this.suddenDeathTimer >= tuning.suddenDeathStepSec) {
        this.suddenDeathTimer = 0;
        this.dropNextSuddenDeathBlock();
      }
    }

    // Update Volcano Lava Vents
    for (const vent of this.lavaVents) {
      vent.timer -= dt;
      if (!vent.erupting && vent.timer <= 0) {
        vent.erupting = true;
        vent.timer = vent.eruptDuration;
        this.addFlameCell(vent.col, vent.row, true);
        this.spawnBurst(vent.col + 0.5, vent.row + 0.5, '#fb923c', 10);
      } else if (vent.erupting) {
        this.addFlameCell(vent.col, vent.row, true);
        if (vent.timer <= 0) {
          vent.erupting = false;
          vent.timer = tuning.lavaInterval + Math.random() * 1.4;
        }
      }
    }

    // Screen shake decay
    if (this.shakeTimer > 0) {
      this.shakeTimer = Math.max(0, this.shakeTimer - dt);
    }

    // Danger map for AI
    const dangerSet = this.computeDangerTiles();

    // Update Actors
    for (const actor of this.actors) {
      if (!actor.alive) continue;

      if (actor.invulnTimer > 0) {
        actor.invulnTimer = Math.max(0, actor.invulnTimer - dt);
      }
      if (actor.portalCooldown > 0) {
        actor.portalCooldown = Math.max(0, actor.portalCooldown - dt);
      }
      actor.blinkTimer -= dt;
      if (actor.blinkTimer <= -0.14) {
        actor.blinkTimer = 2.0 + Math.random() * 2.8;
      }

      if (actor.isPlayer) {
        this.moveActor(actor, this.inputX, this.inputY, dt);
        const moved = Math.hypot(actor.vx, actor.vy) * dt;
        if (moved > 0.01 && this.tutorialStep === 0) {
          this.playerMovedDist += moved;
          if (this.playerMovedDist >= 1.1) {
            this.tutorialStep = 1;
          }
        }
      } else {
        this.updateRivalAI(actor, dangerSet, dt);
      }

      this.handleSpecialTileEffects(actor, dt);
      this.collectPowerUps(actor);
    }

    // Update Bombs
    for (const bomb of this.bombs) {
      bomb.fuse -= dt;
      if (bomb.passableByOwner) {
        const owner = this.actors.find((a) => a.id === bomb.ownerId);
        if (owner) {
          const dist = Math.hypot(owner.x - (bomb.col + 0.5), owner.y - (bomb.row + 0.5));
          if (dist > 0.78) {
            bomb.passableByOwner = false;
          }
        }
      }
    }

    // Detonate expired bombs (supports chain reactions)
    const toDetonate = this.bombs.filter((b) => b.fuse <= 0);
    for (const b of toDetonate) {
      this.detonateBomb(b);
    }

    // Update Flames & check actor hits
    for (let i = this.flames.length - 1; i >= 0; i--) {
      this.flames[i].timer -= dt;
      if (this.flames[i].timer <= 0) {
        this.flames.splice(i, 1);
      }
    }
    this.checkFlameHits();

    this.updateParticlesAndPopups(dt);

    // Check Win / Loss
    const player = this.actors.find((a) => a.isPlayer);
    const rivalsAlive = this.actors.filter((a) => !a.isPlayer && a.alive).length;

    if (!player || !player.alive) {
      this.handlePlayerKnockedOut();
      return;
    }

    if (rivalsAlive === 0) {
      this.handleStageClear();
      return;
    }

    // Periodic HUD refresh (timer & stats)
    this.hudEmitAccum += dt;
    if (this.hudEmitAccum >= 0.2) {
      this.hudEmitAccum = 0;
      this.emitHud();
    }
  }

  private moveActor(actor: Actor, dirX: number, dirY: number, dt: number): void {
    const tuning = DIFFICULTY_TUNING[this.saveData.difficulty] ?? DIFFICULTY_TUNING.NORMAL;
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

    // Smooth velocity easing (crisp on normal turf, silky glide on ICE biome)
    const targetVx = mx * actor.speed;
    const targetVy = my * actor.speed;
    const grip = this.activeMap === 'ICE' ? tuning.iceGrip : 18;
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

    // Move X with corner-assist nudge on Y
    if (Math.abs(stepX) > 0.0001) {
      const nextX = actor.x + stepX;
      if (!this.collidesAt(actor, nextX, actor.y)) {
        actor.x = nextX;
      } else {
        const targetY = Math.floor(actor.y) + 0.5;
        const diffY = targetY - actor.y;
        if (Math.abs(diffY) > 0.02 && Math.abs(diffY) < 0.46) {
          const slide = Math.sign(diffY) * Math.min(Math.abs(diffY), actor.speed * dt * 0.95);
          if (!this.collidesAt(actor, actor.x, actor.y + slide)) {
            actor.y += slide;
          }
        } else {
          actor.vx *= 0.25;
        }
      }
    }

    // Move Y with corner-assist nudge on X
    if (Math.abs(stepY) > 0.0001) {
      const nextY = actor.y + stepY;
      if (!this.collidesAt(actor, actor.x, nextY)) {
        actor.y = nextY;
      } else {
        const targetX = Math.floor(actor.x) + 0.5;
        const diffX = targetX - actor.x;
        if (Math.abs(diffX) > 0.02 && Math.abs(diffX) < 0.46) {
          const slide = Math.sign(diffX) * Math.min(Math.abs(diffX), actor.speed * dt * 0.95);
          if (!this.collidesAt(actor, actor.x + slide, actor.y)) {
            actor.x += slide;
          }
        } else {
          actor.vy *= 0.25;
        }
      }
    }

    // Smooth facing, springy squash/stretch recovery, scarf sway & footstep dust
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
          this.activeMap === 'ICE'
            ? 'rgba(224, 242, 254, 0.75)'
            : this.activeMap === 'CYBER'
              ? 'rgba(34, 211, 238, 0.55)'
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

    // Cyber Speed Boost Pads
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

    // Cyber Teleport Portals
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
            if (actor.isPlayer) {
              this.sound.playPowerUp();
            }
            break;
          }
        }
      }
    }
  }

  private collidesAt(actor: Actor, cx: number, cy: number): boolean {
    const r = 0.34;
    const minC = Math.floor(cx - r);
    const maxC = Math.floor(cx + r);
    const minR = Math.floor(cy - r);
    const maxR = Math.floor(cy + r);

    for (let row = minR; row <= maxR; row++) {
      for (let col = minC; col <= maxC; col++) {
        if (row < 0 || row >= GRID_ROWS || col < 0 || col >= GRID_COLS) return true;
        if (this.grid[row][col] !== TileType.EMPTY) return true;

        const bomb = this.bombs.find((b) => b.col === col && b.row === row);
        if (bomb && !(bomb.ownerId === actor.id && bomb.passableByOwner)) {
          return true;
        }
      }
    }
    return false;
  }

  private dropBomb(actor: Actor): boolean {
    if (actor.activeBombs >= actor.maxBombs) return false;
    const col = Math.floor(actor.x);
    const row = Math.floor(actor.y);
    if (this.grid[row]?.[col] !== TileType.EMPTY) return false;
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
      fuse: 2.25,
      maxFuse: 2.25,
      range: actor.flameRange,
      passableByOwner: true,
    });
    return true;
  }

  private detonateBomb(bomb: Bomb): void {
    const idx = this.bombs.findIndex((b) => b.id === bomb.id);
    if (idx === -1) return;
    this.bombs.splice(idx, 1);

    const owner = this.actors.find((a) => a.id === bomb.ownerId);
    if (owner) {
      owner.activeBombs = Math.max(0, owner.activeBombs - 1);
    }

    this.sound.playExplosion();
    this.shakeTimer = 0.18;
    this.shakeIntensity = 5;

    this.addFlameCell(bomb.col, bomb.row, true);
    this.spawnBurst(bomb.col + 0.5, bomb.row + 0.5, '#f97316', 10);

    const dirs: Array<[number, number]> = [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ];

    for (const [dc, dr] of dirs) {
      for (let step = 1; step <= bomb.range; step++) {
        const c = bomb.col + dc * step;
        const r = bomb.row + dr * step;
        if (r < 0 || r >= GRID_ROWS || c < 0 || c >= GRID_COLS) break;
        const tile = this.grid[r][c];
        if (tile === TileType.SOLID) break;

        this.addFlameCell(c, r, false);

        // Chain-detonate other bombs in blast path
        const chained = this.bombs.find((b) => b.col === c && b.row === r);
        if (chained) {
          chained.fuse = 0;
        }

        if (tile === TileType.CRATE) {
          this.grid[r][c] = TileType.EMPTY;
          this.spawnBurst(c + 0.5, r + 0.5, '#d97706', 8);
          if (owner?.isPlayer) {
            this.addScore(50);
          }
          this.maybeSpawnPowerUp(c, r);
          break;
        }
      }
    }
  }

  private addFlameCell(col: number, row: number, isCore: boolean): void {
    const existing = this.flames.find((f) => f.col === col && f.row === row);
    if (existing) {
      existing.timer = existing.maxTimer;
      existing.isCore = existing.isCore || isCore;
    } else {
      this.flames.push({ col, row, timer: 0.42, maxTimer: 0.42, isCore });
    }
  }

  private maybeSpawnPowerUp(col: number, row: number): void {
    if (Math.random() > 0.36) return;
    const roll = Math.random();
    let kind: PowerUpKind = 'BOMB';
    if (roll < 0.34) kind = 'BOMB';
    else if (roll < 0.68) kind = 'FLAME';
    else if (roll < 0.88) kind = 'SPEED';
    else kind = 'SHIELD';

    this.powerUps.push({
      id: this.nextEntityId++,
      col,
      row,
      kind,
      age: 0,
    });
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
          actor.maxBombs = Math.min(5, actor.maxBombs + 1);
          label = '+1 BOMB';
        } else if (pu.kind === 'FLAME') {
          actor.flameRange = Math.min(6, actor.flameRange + 1);
          label = '+1 FLAME';
        } else if (pu.kind === 'SPEED') {
          actor.speed = Math.min(5.2, actor.speed + 0.45);
          label = 'SPEED UP!';
        } else if (pu.kind === 'SHIELD') {
          actor.hasShield = true;
          label = 'SHIELD!';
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
      } else {
        actor.alive = false;
        this.spawnBurst(actor.x, actor.y, actor.helmetColor, 18);
        this.sound.playKnockout();
        if (!actor.isPlayer) {
          this.addScore(350);
          this.spawnPopup(actor.x, actor.y - 0.5, '+350', '#4ade80');
          this.emitHud();
        }
      }
    }
  }

  private computeDangerTiles(): Set<string> {
    const danger = new Set<string>();
    for (const f of this.flames) {
      danger.add(`${f.col},${f.row}`);
    }
    for (const vent of this.lavaVents) {
      if (vent.erupting || vent.timer <= vent.warnDuration) {
        danger.add(`${vent.col},${vent.row}`);
      }
    }
    const dirs: Array<[number, number]> = [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ];
    for (const b of this.bombs) {
      danger.add(`${b.col},${b.row}`);
      for (const [dc, dr] of dirs) {
        for (let step = 1; step <= b.range; step++) {
          const c = b.col + dc * step;
          const r = b.row + dr * step;
          if (r < 0 || r >= GRID_ROWS || c < 0 || c >= GRID_COLS) break;
          if (this.grid[r][c] === TileType.SOLID) break;
          danger.add(`${c},${r}`);
          if (this.grid[r][c] === TileType.CRATE) break;
        }
      }
    }
    return danger;
  }

  private updateRivalAI(bot: Actor, danger: Set<string>, dt: number): void {
    const tuning = DIFFICULTY_TUNING[this.saveData.difficulty] ?? DIFFICULTY_TUNING.NORMAL;
    bot.aiDecisionTimer -= dt;
    const col = Math.floor(bot.x);
    const row = Math.floor(bot.y);
    const inDanger = danger.has(`${col},${row}`);

    if (bot.aiDecisionTimer <= 0 || inDanger) {
      bot.aiDecisionTimer = inDanger ? 0.1 : tuning.reactionInterval + Math.random() * 0.18;

      const dirs: Array<[number, number]> = [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ];
      const passable = dirs.filter(([dc, dr]) => {
        const nc = col + dc;
        const nr = row + dr;
        if (nr < 1 || nr >= GRID_ROWS - 1 || nc < 1 || nc >= GRID_COLS - 1) return false;
        if (this.grid[nr][nc] !== TileType.EMPTY) return false;
        return !this.bombs.some((b) => b.col === nc && b.row === nr);
      });

      if (inDanger) {
        const safeMoves = passable.filter(([dc, dr]) => !danger.has(`${col + dc},${row + dr}`));
        if (safeMoves.length > 0) {
          const pick = safeMoves[Math.floor(Math.random() * safeMoves.length)];
          bot.aiTargetDirX = pick[0];
          bot.aiTargetDirY = pick[1];
        } else if (passable.length > 0) {
          const pick = passable[Math.floor(Math.random() * passable.length)];
          bot.aiTargetDirX = pick[0];
          bot.aiTargetDirY = pick[1];
        } else {
          bot.aiTargetDirX = 0;
          bot.aiTargetDirY = 0;
        }
      } else {
        // Check if adjacent to crate or within blast range of player / rival
        const player = this.actors.find((a) => a.isPlayer && a.alive);
        const nearCrate = dirs.some(([dc, dr]) => this.grid[row + dr]?.[col + dc] === TileType.CRATE);
        const nearPlayer =
          player && Math.hypot(player.x - bot.x, player.y - bot.y) <= Math.max(2.2, bot.flameRange);

        const safeMoves = passable.filter(([dc, dr]) => !danger.has(`${col + dc},${row + dr}`));

        if (
          (nearCrate || nearPlayer) &&
          bot.activeBombs < bot.maxBombs &&
          safeMoves.length >= 2 &&
          Math.random() < tuning.bombAggression
        ) {
          if (this.dropBomb(bot)) {
            const esc = safeMoves[Math.floor(Math.random() * safeMoves.length)];
            bot.aiTargetDirX = esc[0];
            bot.aiTargetDirY = esc[1];
          }
        } else if (safeMoves.length > 0) {
          let bestMove = safeMoves[Math.floor(Math.random() * safeMoves.length)];
          // Prefer nearest power-up first on NORMAL/HARD, otherwise hunt player
          const nearestPu = this.powerUps[0];
          const targetX = nearestPu && Math.random() < 0.55 ? nearestPu.col + 0.5 : player?.x;
          const targetY = nearestPu && Math.random() < 0.55 ? nearestPu.row + 0.5 : player?.y;

          if (targetX !== undefined && targetY !== undefined && Math.random() < tuning.chaseChance) {
            let bestDist = Infinity;
            for (const [dc, dr] of safeMoves) {
              const d = Math.hypot(col + dc + 0.5 - targetX, row + dr + 0.5 - targetY);
              if (d < bestDist) {
                bestDist = d;
                bestMove = [dc, dr];
              }
            }
          }
          bot.aiTargetDirX = bestMove[0];
          bot.aiTargetDirY = bestMove[1];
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

      // Remove any powerup or actor crushed on this tile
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
    for (let r = 1; r < GRID_ROWS - 1; r++) {
      for (let c = 1; c < GRID_COLS - 1; c++) {
        if (this.grid[r][c] === TileType.EMPTY && !danger.has(`${c},${r}`)) {
          return [c, r];
        }
      }
    }
    return [1, 1];
  }

  private addScore(points: number): void {
    this.score += points;
    if (this.score > this.saveData.highScore) {
      this.saveData.highScore = this.score;
    }
  }

  private recordRunAndSyncScore(): void {
    if (this.score > 0) {
      const nextRuns = [
        ...this.saveData.bestRuns,
        {
          score: this.score,
          stage: this.stage,
          difficulty: this.saveData.difficulty,
          map: this.activeMap,
        },
      ]
        .sort((a, b) => b.score - a.score)
        .slice(0, 5);
      this.saveData.bestRuns = nextRuns;
    }
    void this.sdk.saveData(this.saveData);
    // YouTube Playables spec: sendScore value must match the user's best high score
    void this.sdk.sendScore(this.saveData.highScore);
  }

  private handleStageClear(): void {
    this.phase = 'STAGE_CLEAR';
    const timeBonus = Math.floor(this.timeRemaining) * 5;
    this.addScore(500 + timeBonus);

    this.stageCoinsEarned = 25 + this.stage * 10;
    this.saveData.coins += this.stageCoinsEarned;
    if (this.stage > this.saveData.bestStage) {
      this.saveData.bestStage = this.stage;
    }

    this.sound.playStageClear();
    this.recordRunAndSyncScore();
    this.emitHud();
  }

  private handlePlayerKnockedOut(): void {
    this.phase = 'KNOCKED_OUT';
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
    this.popups.push({ x, y, text, color, age: 0, maxAge: 1.05 });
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
      grid: this.grid,
      actors: this.actors,
      bombs: this.bombs,
      flames: this.flames,
      powerUps: this.powerUps,
      particles: this.particles,
      popups: this.popups,
      lavaVents: this.lavaVents,
      portals: this.portals,
      boostPads: this.boostPads,
      activeMap: this.activeMap,
      time: this.time,
      tutorialStep: this.phase === 'PLAYING' ? this.tutorialStep : 2,
      shakeX,
      shakeY,
    });
  }

  private emitHud(): void {
    const player = this.actors.find((a) => a.isPlayer);
    const rivalsLeft = this.actors.filter((a) => !a.isPlayer && a.alive).length;
    this.onHudChange({
      phase: this.phase,
      stage: this.stage,
      score: this.score,
      highScore: this.saveData.highScore,
      coins: this.saveData.coins,
      stageCoinsEarned: this.stageCoinsEarned,
      doubleCoinsClaimed: this.doubleCoinsClaimed,
      bonusSlotActive: this.bonusSlotActive,
      reviveUsed: this.reviveUsed,
      rivalsLeft,
      timeRemaining: Math.ceil(this.timeRemaining),
      bombsCap: player?.maxBombs ?? 1,
      flameRange: player?.flameRange ?? 2,
      hasShield: player?.hasShield ?? false,
      paused: this.userPaused || this.systemPaused,
      adBusy: this.adBusy,
      suddenDeath: this.suddenDeath,
      difficulty: this.saveData.difficulty,
      botCount: this.saveData.botCount,
      controlScheme: this.saveData.controlScheme,
      mapSelection: this.saveData.mapSelection,
      activeMap: this.activeMap,
    });
  }
}
