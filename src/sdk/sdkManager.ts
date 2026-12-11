/**
 * YouTube Playables SDK (`ytgame`) Wrapper with automatic Local Mock Mode.
 * - Complies with YouTube Playables lifecycle, audio, pause/resume, cloud save,
 *   and ad pacing rules (120s initial grace period + 75s interstitial cooldown).
 */

export type RewardPlacement =
  | 'revive'
  | 'double_coins'
  | 'bonus_slot'
  | 'extra_lives'
  | 'unlock_skin'
  | 'unlock_bomb'
  | 'unlock_hero'
  | 'emergency_shield'
  | 'skip_stage';
export type ControlScheme = 'BOTH' | 'WASD' | 'ARROWS';
export type GameMode = 'RANKED' | 'CAMPAIGN';
export type HeroId = 'PYRO' | 'VOLT' | 'GEAR' | 'FROST';
export type RankedModifier = 'STANDARD' | 'SUDDEN_DEATH' | 'BOMB_RAIN' | 'FOG_OF_WAR' | 'SPEED_BLITZ';

export interface RunRecord {
  score: number;
  world: number;
  stage: number;
}

export interface PlayerSaveData {
  highScore: number;
  bestWorld: number;
  bestStage: number;
  currentWorld: number;
  currentStage: number;
  unlockedWorlds: number; // 1..6
  campaignChapter: number; // 1..4
  unlockedChapters: number; // 1..4
  gameMode: GameMode;
  selectedHero: HeroId;
  unlockedHeroes: HeroId[];
  rankedModifier: RankedModifier;
  coins: number;
  lives: number; // 0..5
  lastLifeTs: number;
  selectedColor: number;
  unlockedColors: number[];
  selectedBombStyle: number;
  unlockedBombStyles: number[];
  controlScheme: ControlScheme;
  bestRuns: RunRecord[];
}

export const DEFAULT_SAVE_DATA: PlayerSaveData = {
  highScore: 0,
  bestWorld: 1,
  bestStage: 1,
  currentWorld: 1,
  currentStage: 1,
  unlockedWorlds: 1,
  campaignChapter: 1,
  unlockedChapters: 1,
  gameMode: 'RANKED',
  selectedHero: 'PYRO',
  unlockedHeroes: ['PYRO'],
  rankedModifier: 'STANDARD',
  coins: 0,
  lives: 5,
  lastLifeTs: 0,
  selectedColor: 0,
  unlockedColors: [0],
  selectedBombStyle: 0,
  unlockedBombStyles: [0, 1],
  controlScheme: 'BOTH',
  bestRuns: [],
};

interface YTGameGlobal {
  IN_PLAYABLES_ENV?: boolean;
  SDK_VERSION?: string;
  game?: {
    firstFrameReady: () => void;
    gameReady: () => void;
    saveData: (data: string) => Promise<void>;
    loadData: () => Promise<string>;
  };
  engagement?: {
    sendScore: (score: { value: number }) => Promise<void>;
  };
  system?: {
    isAudioEnabled: () => boolean;
    onAudioEnabledChange: (cb: (isAudioEnabled: boolean) => void) => () => void;
    onPause: (cb: () => void) => () => void;
    onResume: (cb: () => void) => () => void;
  };
  ads?: {
    requestInterstitialAd?: () => Promise<boolean | void>;
    requestRewardedAd?: (placementId?: string) => Promise<boolean | void>;
  };
}

declare global {
  interface Window {
    ytgame?: YTGameGlobal;
    __ytpMock?: {
      triggerPause: () => void;
      triggerResume: () => void;
      triggerAudioEnabled: (enabled: boolean) => void;
      getState: () => {
        isMock: boolean;
        firstFrameSent: boolean;
        gameReadySent: boolean;
        audioEnabled: boolean;
      };
    };
  }
}

const LOCAL_SAVE_KEY = 'bomber_ace_ytp_save_v1';
const INTERSTITIAL_GRACE_MS = 120_000; // 120s no-interstitial grace period
const INTERSTITIAL_COOLDOWN_MS = 75_000; // 75s minimum gap between interstitials

export class YTGameSDKManager {
  public readonly isMock: boolean;
  private firstFrameSent = false;
  private gameReadySent = false;
  private sessionStartMs = Date.now();
  private lastInterstitialMs = 0;

  private audioListeners: Array<(enabled: boolean) => void> = [];
  private pauseListeners: Array<() => void> = [];
  private resumeListeners: Array<() => void> = [];
  private currentAudioEnabled = true;

  constructor() {
    const yt = window.ytgame;
    this.isMock = !(yt && yt.IN_PLAYABLES_ENV);

    if (!this.isMock && yt?.system) {
      this.currentAudioEnabled = yt.system.isAudioEnabled();
      yt.system.onAudioEnabledChange((enabled) => {
        this.currentAudioEnabled = enabled;
        this.audioListeners.forEach((cb) => cb(enabled));
      });
      yt.system.onPause(() => {
        this.pauseListeners.forEach((cb) => cb());
      });
      yt.system.onResume(() => {
        this.resumeListeners.forEach((cb) => cb());
      });
    } else {
      console.info('[YTGameSDK] Running in Local Mock Mode (window.ytgame not in Playables env).');
      document.addEventListener('visibilitychange', () => {
        if (document.hidden) {
          this.pauseListeners.forEach((cb) => cb());
        } else {
          this.resumeListeners.forEach((cb) => cb());
        }
      });
      window.__ytpMock = {
        triggerPause: () => {
          this.pauseListeners.forEach((cb) => cb());
        },
        triggerResume: () => {
          this.resumeListeners.forEach((cb) => cb());
        },
        triggerAudioEnabled: (enabled: boolean) => {
          this.currentAudioEnabled = enabled;
          this.audioListeners.forEach((cb) => cb(enabled));
        },
        getState: () => ({
          isMock: this.isMock,
          firstFrameSent: this.firstFrameSent,
          gameReadySent: this.gameReadySent,
          audioEnabled: this.currentAudioEnabled,
        }),
      };
    }
  }

  public isAudioEnabled(): boolean {
    return this.currentAudioEnabled;
  }

  public onAudioEnabledChange(cb: (enabled: boolean) => void): void {
    this.audioListeners.push(cb);
    cb(this.currentAudioEnabled);
  }

  public onPause(cb: () => void): void {
    this.pauseListeners.push(cb);
  }

  public onResume(cb: () => void): void {
    this.resumeListeners.push(cb);
  }

  public notifyFirstFrameReady(): void {
    if (this.firstFrameSent) return;
    this.firstFrameSent = true;
    if (!this.isMock && window.ytgame?.game?.firstFrameReady) {
      window.ytgame.game.firstFrameReady();
    } else {
      console.info('[YTGameSDK Mock] ytgame.game.firstFrameReady()');
    }
  }

  public notifyGameReady(): void {
    if (this.gameReadySent) return;
    this.gameReadySent = true;
    if (!this.isMock && window.ytgame?.game?.gameReady) {
      window.ytgame.game.gameReady();
    } else {
      console.info('[YTGameSDK Mock] ytgame.game.gameReady()');
    }
  }

  public async loadData(): Promise<PlayerSaveData> {
    try {
      let raw = '';
      if (!this.isMock && window.ytgame?.game?.loadData) {
        raw = await window.ytgame.game.loadData();
      } else {
        raw = localStorage.getItem(LOCAL_SAVE_KEY) || '';
      }
      if (raw && raw.trim().length > 0) {
        const parsed = JSON.parse(raw) as Partial<PlayerSaveData>;
        const controlScheme: ControlScheme =
          parsed.controlScheme === 'BOTH' || parsed.controlScheme === 'WASD' || parsed.controlScheme === 'ARROWS'
            ? parsed.controlScheme
            : DEFAULT_SAVE_DATA.controlScheme;
        const unlockedWorlds =
          typeof parsed.unlockedWorlds === 'number'
            ? Math.min(6, Math.max(1, Math.floor(parsed.unlockedWorlds)))
            : 1;
        const currentWorld =
          typeof parsed.currentWorld === 'number'
            ? Math.min(unlockedWorlds, Math.max(1, Math.floor(parsed.currentWorld)))
            : 1;
        const currentStage =
          typeof parsed.currentStage === 'number'
            ? Math.min(10, Math.max(1, Math.floor(parsed.currentStage)))
            : 1;
        const lives =
          typeof parsed.lives === 'number'
            ? Math.min(5, Math.max(0, Math.floor(parsed.lives)))
            : 5;
        const unlockedBombStyles = Array.isArray(parsed.unlockedBombStyles)
          ? Array.from(new Set([0, 1, ...parsed.unlockedBombStyles]))
          : [0, 1];
        const selectedBombStyle =
          typeof parsed.selectedBombStyle === 'number' && unlockedBombStyles.includes(parsed.selectedBombStyle)
            ? parsed.selectedBombStyle
            : 0;
        const unlockedChapters =
          typeof parsed.unlockedChapters === 'number'
            ? Math.min(4, Math.max(1, Math.floor(parsed.unlockedChapters)))
            : 1;
        const campaignChapter =
          typeof parsed.campaignChapter === 'number'
            ? Math.min(unlockedChapters, Math.max(1, Math.floor(parsed.campaignChapter)))
            : 1;
        const gameMode: GameMode = parsed.gameMode === 'CAMPAIGN' ? 'CAMPAIGN' : 'RANKED';
        const validHeroes: HeroId[] = ['PYRO', 'VOLT', 'GEAR', 'FROST'];
        const unlockedHeroes: HeroId[] = Array.isArray(parsed.unlockedHeroes)
          ? (Array.from(
              new Set(['PYRO', ...parsed.unlockedHeroes.filter((h): h is HeroId => validHeroes.includes(h))])
            ) as HeroId[])
          : ['PYRO'];
        const selectedHero: HeroId =
          parsed.selectedHero && unlockedHeroes.includes(parsed.selectedHero) ? parsed.selectedHero : 'PYRO';
        const validMods: RankedModifier[] = ['STANDARD', 'SUDDEN_DEATH', 'BOMB_RAIN', 'FOG_OF_WAR', 'SPEED_BLITZ'];
        const rankedModifier: RankedModifier =
          parsed.rankedModifier && validMods.includes(parsed.rankedModifier) ? parsed.rankedModifier : 'STANDARD';
        return {
          ...DEFAULT_SAVE_DATA,
          ...parsed,
          controlScheme,
          unlockedWorlds,
          currentWorld,
          currentStage,
          unlockedChapters,
          campaignChapter,
          gameMode,
          selectedHero,
          unlockedHeroes,
          rankedModifier,
          lives,
          selectedBombStyle,
          unlockedBombStyles,
          bestRuns: Array.isArray(parsed.bestRuns) ? parsed.bestRuns.slice(0, 5) : [],
          unlockedColors: Array.isArray(parsed.unlockedColors) ? parsed.unlockedColors : [0],
        };
      }
    } catch (err) {
      console.warn('[YTGameSDK] Failed to load save data:', err);
    }
    return { ...DEFAULT_SAVE_DATA };
  }

  public async saveData(data: PlayerSaveData): Promise<void> {
    const serialized = JSON.stringify(data);
    try {
      if (!this.isMock && window.ytgame?.game?.saveData) {
        await window.ytgame.game.saveData(serialized);
      } else {
        localStorage.setItem(LOCAL_SAVE_KEY, serialized);
      }
    } catch (err) {
      console.warn('[YTGameSDK] Failed to save data:', err);
    }
  }

  public async sendScore(score: number): Promise<void> {
    const value = Math.max(0, Math.floor(score));
    try {
      if (!this.isMock && window.ytgame?.engagement?.sendScore) {
        await window.ytgame.engagement.sendScore({ value });
      } else {
        console.info(`[YTGameSDK Mock] ytgame.engagement.sendScore({ value: ${value} })`);
      }
    } catch (err) {
      console.warn('[YTGameSDK] sendScore failed:', err);
    }
  }

  /**
   * Voluntary Rewarded Ad (Revive, 2x Coins, Bonus Power Slot).
   * Pauses gameplay/audio while ad plays, grants reward only on completion.
   */
  public async showRewardedAd(placement: RewardPlacement): Promise<boolean> {
    this.pauseListeners.forEach((cb) => cb());
    try {
      if (!this.isMock && window.ytgame?.ads?.requestRewardedAd) {
        const res = await window.ytgame.ads.requestRewardedAd(placement);
        return res !== false;
      }
      // Local mock simulation (brief 650ms simulated reward confirmation)
      console.info(`[YTGameSDK Mock] Rewarded Ad shown for placement="${placement}" -> GRANTED`);
      await new Promise((r) => setTimeout(r, 650));
      return true;
    } catch (err) {
      console.warn('[YTGameSDK] Rewarded Ad unavailable or skipped:', err);
      return false;
    } finally {
      this.resumeListeners.forEach((cb) => cb());
    }
  }

  /**
   * Interstitial Ad at stage transitions.
   * Enforces:
   *  - 120s initial grace period from session start
   *  - 75s minimum cooldown between interstitials
   */
  public async maybeShowInterstitialAd(): Promise<boolean> {
    const now = Date.now();
    const sessionElapsed = now - this.sessionStartMs;
    if (sessionElapsed < INTERSTITIAL_GRACE_MS) {
      return false;
    }
    if (this.lastInterstitialMs > 0 && now - this.lastInterstitialMs < INTERSTITIAL_COOLDOWN_MS) {
      return false;
    }

    this.lastInterstitialMs = now;
    this.pauseListeners.forEach((cb) => cb());
    try {
      if (!this.isMock && window.ytgame?.ads?.requestInterstitialAd) {
        await window.ytgame.ads.requestInterstitialAd();
        return true;
      }
      console.info('[YTGameSDK Mock] Interstitial Ad shown (cooldown respected)');
      await new Promise((r) => setTimeout(r, 450));
      return true;
    } catch (err) {
      console.warn('[YTGameSDK] Interstitial Ad failed:', err);
      return false;
    } finally {
      this.resumeListeners.forEach((cb) => cb());
    }
  }
}
