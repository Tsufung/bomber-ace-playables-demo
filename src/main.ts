import './styles.css';
import { SoundEngine } from './audio/soundEngine';
import { BomberGameEngine } from './game/gameEngine';
import { CHIBI_SKINS, HudState } from './game/types';
import { t } from './i18n/strings';
import { ControlScheme, DifficultyLevel, MapSelection, YTGameSDKManager } from './sdk/sdkManager';

function bootstrap(): void {
  const canvas = document.getElementById('game-canvas') as HTMLCanvasElement | null;
  const uiLayer = document.getElementById('ui-layer') as HTMLDivElement | null;
  if (!canvas || !uiLayer) {
    throw new Error('Missing #game-canvas or #ui-layer container');
  }

  // Build static UI shell once (zero external links, zero exit/quit/share buttons)
  uiLayer.innerHTML = `
    <div id="hud-bar" class="hud-bar">
      <div class="hud-group">
        <div id="hud-stage" class="hud-pill"></div>
        <div id="hud-bots" class="hud-pill"></div>
        <div id="hud-score" class="hud-pill"></div>
      </div>
      <div class="hud-group">
        <div id="hud-coins" class="hud-pill gold"></div>
        <div id="hud-timer" class="hud-pill"></div>
        <button id="btn-pause" class="hud-pause-btn" type="button" aria-label="Pause">❚❚</button>
      </div>
    </div>

    <div id="touch-controls" class="touch-controls hidden">
      <div id="joystick-zone" class="joystick-zone">
        <div id="joystick-knob" class="joystick-knob"></div>
      </div>
      <button id="btn-bomb" class="bomb-action-btn" type="button">
        <span class="bomb-emoji">💣</span>
        <span>${t('BOMB_BTN')}</span>
      </button>
    </div>

    <div id="overlay-title" class="overlay-backdrop">
      <div class="modal-card">
        <div class="game-title">${t('GAME_TITLE')}</div>
        <div class="game-subtitle">${t('GAME_SUBTITLE')}</div>
        <div id="title-stats" class="stats-row"></div>
        <div class="setting-row">
          <div class="skin-label">${t('MAP_LABEL')}</div>
          <div id="map-group" class="seg-group cols-5">
            <button type="button" class="seg-btn" data-map="AUTO">${t('MAP_AUTO')}</button>
            <button type="button" class="seg-btn" data-map="MEADOW">${t('MAP_MEADOW')}</button>
            <button type="button" class="seg-btn" data-map="ICE">${t('MAP_ICE')}</button>
            <button type="button" class="seg-btn" data-map="VOLCANO">${t('MAP_VOLCANO')}</button>
            <button type="button" class="seg-btn" data-map="CYBER">${t('MAP_CYBER')}</button>
          </div>
        </div>
        <div class="setting-row">
          <div class="skin-label">${t('DIFFICULTY_LABEL')}</div>
          <div id="diff-group" class="seg-group cols-3">
            <button type="button" class="seg-btn" data-diff="EASY">${t('DIFF_EASY')}</button>
            <button type="button" class="seg-btn" data-diff="NORMAL">${t('DIFF_NORMAL')}</button>
            <button type="button" class="seg-btn" data-diff="HARD">${t('DIFF_HARD')}</button>
          </div>
        </div>
        <div class="setting-row">
          <div class="skin-label">${t('BOTS_LABEL')}</div>
          <div id="bots-group" class="seg-group cols-5">
            <button type="button" class="seg-btn" data-bots="4">4</button>
            <button type="button" class="seg-btn" data-bots="5">5</button>
            <button type="button" class="seg-btn" data-bots="6">6</button>
            <button type="button" class="seg-btn" data-bots="7">7</button>
            <button type="button" class="seg-btn" data-bots="8">8</button>
          </div>
        </div>
        <div class="setting-row">
          <div class="skin-label">${t('CONTROLS_LABEL')}</div>
          <div id="ctrl-group" class="seg-group cols-3">
            <button type="button" class="seg-btn" data-ctrl="BOTH">${t('CTRL_BOTH')}</button>
            <button type="button" class="seg-btn" data-ctrl="WASD">${t('CTRL_WASD')}</button>
            <button type="button" class="seg-btn" data-ctrl="ARROWS">${t('CTRL_ARROWS')}</button>
          </div>
        </div>
        <div class="skin-picker">
          <div class="skin-label">${t('CHIBI_STYLE')}</div>
          <div id="skin-grid" class="skin-grid"></div>
        </div>
        <button id="btn-bonus-ad" class="btn btn-reward" type="button">${t('BONUS_SLOT_AD')}</button>
        <div class="btn-row">
          <button id="btn-rank-title" class="btn btn-secondary" type="button">${t('RANK_BTN')}</button>
          <button id="btn-play" class="btn btn-primary" type="button">${t('PLAY')}</button>
        </div>
      </div>
    </div>

    <div id="overlay-pause" class="overlay-backdrop hidden">
      <div class="modal-card">
        <div class="modal-heading">${t('PAUSE_TITLE')}</div>
        <div class="setting-row">
          <div class="skin-label">${t('CONTROLS_LABEL')}</div>
          <div id="pause-ctrl-group" class="seg-group cols-3">
            <button type="button" class="seg-btn" data-ctrl="BOTH">${t('CTRL_BOTH')}</button>
            <button type="button" class="seg-btn" data-ctrl="WASD">${t('CTRL_WASD')}</button>
            <button type="button" class="seg-btn" data-ctrl="ARROWS">${t('CTRL_ARROWS')}</button>
          </div>
        </div>
        <button id="btn-resume" class="btn btn-primary" type="button">${t('RESUME')}</button>
        <button id="btn-restart" class="btn btn-secondary" type="button">${t('RESTART')}</button>
      </div>
    </div>

    <div id="overlay-clear" class="overlay-backdrop hidden">
      <div class="modal-card">
        <div class="modal-heading">${t('STAGE_CLEAR')}</div>
        <div id="clear-sub" class="modal-sub"></div>
        <button id="btn-double-ad" class="btn btn-reward" type="button">${t('DOUBLE_COINS_AD')}</button>
        <button id="btn-next-stage" class="btn btn-primary" type="button">${t('NEXT_STAGE')}</button>
      </div>
    </div>

    <div id="overlay-gameover" class="overlay-backdrop hidden">
      <div class="modal-card">
        <div class="modal-heading">${t('KNOCKED_OUT')}</div>
        <div id="gameover-sub" class="modal-sub"></div>
        <button id="btn-revive-ad" class="btn btn-reward" type="button">${t('REVIVE_AD')}</button>
        <div class="btn-row">
          <button id="btn-rank-over" class="btn btn-secondary" type="button">${t('RANK_BTN')}</button>
          <button id="btn-play-again" class="btn btn-primary" type="button">${t('PLAY_AGAIN')}</button>
        </div>
      </div>
    </div>

    <div id="overlay-rank" class="overlay-backdrop hidden">
      <div class="modal-card">
        <div class="modal-heading">${t('RANK_TITLE')}</div>
        <div id="rank-tier-box" class="rank-tier-box"></div>
        <div id="rank-board" class="rank-list"></div>
        <div class="skin-label">${t('RANK_RECENT_BEST')}</div>
        <div id="rank-runs" class="rank-list"></div>
        <div class="rank-sync-note">${t('RANK_YT_SYNC')}</div>
        <button id="btn-rank-close" class="btn btn-primary" type="button">${t('CLOSE')}</button>
      </div>
    </div>

    <div id="overlay-ad" class="overlay-backdrop hidden">
      <div class="modal-card">
        <div class="ad-spinner"></div>
        <div class="modal-sub">${t('AD_LOADING')}</div>
      </div>
    </div>
  `;

  // DOM References
  const hudBar = document.getElementById('hud-bar') as HTMLDivElement;
  const hudStage = document.getElementById('hud-stage') as HTMLDivElement;
  const hudBots = document.getElementById('hud-bots') as HTMLDivElement;
  const hudScore = document.getElementById('hud-score') as HTMLDivElement;
  const hudCoins = document.getElementById('hud-coins') as HTMLDivElement;
  const hudTimer = document.getElementById('hud-timer') as HTMLDivElement;
  const btnPause = document.getElementById('btn-pause') as HTMLButtonElement;

  const mapGroup = document.getElementById('map-group') as HTMLDivElement;
  const diffGroup = document.getElementById('diff-group') as HTMLDivElement;
  const botsGroup = document.getElementById('bots-group') as HTMLDivElement;
  const ctrlGroup = document.getElementById('ctrl-group') as HTMLDivElement;
  const pauseCtrlGroup = document.getElementById('pause-ctrl-group') as HTMLDivElement;

  const touchControls = document.getElementById('touch-controls') as HTMLDivElement;
  const joystickZone = document.getElementById('joystick-zone') as HTMLDivElement;
  const joystickKnob = document.getElementById('joystick-knob') as HTMLDivElement;
  const btnBomb = document.getElementById('btn-bomb') as HTMLButtonElement;

  const overlayTitle = document.getElementById('overlay-title') as HTMLDivElement;
  const titleStats = document.getElementById('title-stats') as HTMLDivElement;
  const skinGrid = document.getElementById('skin-grid') as HTMLDivElement;
  const btnBonusAd = document.getElementById('btn-bonus-ad') as HTMLButtonElement;
  const btnRankTitle = document.getElementById('btn-rank-title') as HTMLButtonElement;
  const btnPlay = document.getElementById('btn-play') as HTMLButtonElement;

  const overlayPause = document.getElementById('overlay-pause') as HTMLDivElement;
  const btnResume = document.getElementById('btn-resume') as HTMLButtonElement;
  const btnRestart = document.getElementById('btn-restart') as HTMLButtonElement;

  const overlayClear = document.getElementById('overlay-clear') as HTMLDivElement;
  const clearSub = document.getElementById('clear-sub') as HTMLDivElement;
  const btnDoubleAd = document.getElementById('btn-double-ad') as HTMLButtonElement;
  const btnNextStage = document.getElementById('btn-next-stage') as HTMLButtonElement;

  const overlayGameOver = document.getElementById('overlay-gameover') as HTMLDivElement;
  const gameoverSub = document.getElementById('gameover-sub') as HTMLDivElement;
  const btnReviveAd = document.getElementById('btn-revive-ad') as HTMLButtonElement;
  const btnRankOver = document.getElementById('btn-rank-over') as HTMLButtonElement;
  const btnPlayAgain = document.getElementById('btn-play-again') as HTMLButtonElement;

  const overlayRank = document.getElementById('overlay-rank') as HTMLDivElement;
  const rankTierBox = document.getElementById('rank-tier-box') as HTMLDivElement;
  const rankBoard = document.getElementById('rank-board') as HTMLDivElement;
  const rankRuns = document.getElementById('rank-runs') as HTMLDivElement;
  const btnRankClose = document.getElementById('btn-rank-close') as HTMLButtonElement;

  const overlayAd = document.getElementById('overlay-ad') as HTMLDivElement;

  // Core instances
  const sdk = new YTGameSDKManager();
  const sound = new SoundEngine();

  let engine: BomberGameEngine;

  const renderSkinButtons = (): void => {
    const save = engine.getSaveData();
    skinGrid.innerHTML = '';
    for (const skin of CHIBI_SKINS) {
      const unlocked = save.unlockedColors.includes(skin.id);
      const selected = save.selectedColor === skin.id;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `skin-btn${selected ? ' selected' : ''}`;
      btn.innerHTML = `
        <span class="skin-swatch" style="background:${skin.helmet}"></span>
        <span>${unlocked ? skin.name : `🪙 ${skin.cost}`}</span>
      `;
      btn.addEventListener('click', () => {
        engine.selectOrBuySkin(skin.id);
        renderSkinButtons();
      });
      skinGrid.appendChild(btn);
    }
  };

  let activeControlScheme: ControlScheme = 'BOTH';

  const syncHud = (hud: HudState): void => {
    activeControlScheme = hud.controlScheme;
    hudBar.style.visibility = hud.phase === 'TITLE' ? 'hidden' : 'visible';
    hudStage.textContent = `${t('STAGE_LABEL', { n: hud.stage })} • ${t(`MAP_${hud.activeMap}`)}`;
    hudBots.textContent = `🤖 ${hud.rivalsLeft}`;
    hudScore.textContent = `${t('SCORE_LABEL')} ${hud.score}`;
    hudCoins.textContent = `🪙 ${hud.coins}`;

    const mins = Math.floor(hud.timeRemaining / 60);
    const secs = String(hud.timeRemaining % 60).padStart(2, '0');
    hudTimer.textContent = `⏱ ${mins}:${secs}`;
    hudTimer.classList.toggle('danger', hud.suddenDeath);

    touchControls.classList.toggle('hidden', hud.phase !== 'PLAYING' || hud.paused || hud.adBusy);

    overlayTitle.classList.toggle('hidden', hud.phase !== 'TITLE');
    overlayPause.classList.toggle('hidden', !(hud.phase === 'PLAYING' && hud.paused && !hud.adBusy));
    overlayClear.classList.toggle('hidden', hud.phase !== 'STAGE_CLEAR');
    overlayGameOver.classList.toggle('hidden', hud.phase !== 'KNOCKED_OUT');
    overlayAd.classList.toggle('hidden', !hud.adBusy);

    mapGroup.querySelectorAll<HTMLButtonElement>('button[data-map]').forEach((b) => {
      b.classList.toggle('active', b.dataset.map === hud.mapSelection);
    });
    diffGroup.querySelectorAll<HTMLButtonElement>('button[data-diff]').forEach((b) => {
      b.classList.toggle('active', b.dataset.diff === hud.difficulty);
    });
    botsGroup.querySelectorAll<HTMLButtonElement>('button[data-bots]').forEach((b) => {
      b.classList.toggle('active', Number(b.dataset.bots) === hud.botCount);
    });
    [ctrlGroup, pauseCtrlGroup].forEach((grp) => {
      grp.querySelectorAll<HTMLButtonElement>('button[data-ctrl]').forEach((b) => {
        b.classList.toggle('active', b.dataset.ctrl === hud.controlScheme);
      });
    });

    if (hud.phase === 'TITLE') {
      titleStats.textContent = `${t('BEST_LABEL')}: ${hud.highScore}  •  🪙 ${hud.coins}`;
      btnBonusAd.textContent = hud.bonusSlotActive ? t('BONUS_ACTIVE') : t('BONUS_SLOT_AD');
      btnBonusAd.disabled = hud.bonusSlotActive || hud.adBusy;
      renderSkinButtons();
    }

    if (hud.phase === 'STAGE_CLEAR') {
      clearSub.textContent = t('STAGE_CLEAR_SUB', { coins: hud.stageCoinsEarned });
      btnDoubleAd.textContent = hud.doubleCoinsClaimed ? t('DOUBLE_CLAIMED') : t('DOUBLE_COINS_AD');
      btnDoubleAd.disabled = hud.doubleCoinsClaimed || hud.adBusy;
      btnNextStage.disabled = hud.adBusy;
    }

    if (hud.phase === 'KNOCKED_OUT') {
      gameoverSub.textContent = t('GAME_OVER_SUB', { score: hud.score, best: hud.highScore });
      btnReviveAd.style.display = hud.reviveUsed ? 'none' : 'block';
      btnReviveAd.disabled = hud.reviveUsed || hud.adBusy;
      btnPlayAgain.disabled = hud.adBusy;
    }
  };

  engine = new BomberGameEngine(canvas, sdk, sound, syncHud);

  const RANK_TIERS = [
    { name: 'ROOKIE', min: 0 },
    { name: 'BRONZE', min: 1000 },
    { name: 'SILVER', min: 2500 },
    { name: 'GOLD', min: 5000 },
    { name: 'PLATINUM', min: 9000 },
    { name: 'BOMBER ACE', min: 15000 },
  ];

  const AI_CHAMPIONS = [
    { name: 'Sky Bot', score: 1200, color: '#06b6d4' },
    { name: 'Frost Bot', score: 2800, color: '#60a5fa' },
    { name: 'Blaze Bot', score: 4800, color: '#f97316' },
    { name: 'Cyber Bot', score: 7500, color: '#8b5cf6' },
    { name: 'Nova Ace', score: 11000, color: '#ec4899' },
    { name: 'Grand Ace', score: 16000, color: '#dc2626' },
  ];

  const openRankingsModal = (): void => {
    sound.playClick();
    const save = engine.getSaveData();
    const skin = CHIBI_SKINS.find((s) => s.id === save.selectedColor) || CHIBI_SKINS[0];

    let tierIdx = 0;
    for (let i = 0; i < RANK_TIERS.length; i++) {
      if (save.highScore >= RANK_TIERS[i].min) tierIdx = i;
    }
    const curTier = RANK_TIERS[tierIdx];
    const nextTier = RANK_TIERS[tierIdx + 1];
    const pct = nextTier
      ? Math.min(100, Math.round(((save.highScore - curTier.min) / (nextTier.min - curTier.min)) * 100))
      : 100;
    const hint = nextTier
      ? t('RANK_NEXT_HINT', { pts: Math.max(0, nextTier.min - save.highScore), next: nextTier.name })
      : t('RANK_MAX_HINT');

    rankTierBox.innerHTML = `
      <div class="rank-tier-title">${t('RANK_TIER_LABEL', { tier: curTier.name })}</div>
      <div class="rank-bar-bg"><div class="rank-bar-fill" style="width:${pct}%"></div></div>
      <div class="rank-sync-note">${hint}</div>
    `;

    const entries = [
      ...AI_CHAMPIONS.map((c) => ({ ...c, isYou: false })),
      { name: t('RANK_YOU'), score: save.highScore, color: skin.helmet, isYou: true },
    ].sort((a, b) => b.score - a.score);

    rankBoard.innerHTML = entries
      .map(
        (e, idx) => `
      <div class="rank-item${e.isYou ? ' is-you' : ''}">
        <span class="rank-left">
          <span>#${idx + 1}</span>
          <span class="rank-dot" style="background:${e.color}"></span>
          <span>${e.name}</span>
        </span>
        <span>${e.score.toLocaleString()}</span>
      </div>`
      )
      .join('');

    if (save.bestRuns.length === 0) {
      rankRuns.innerHTML = `<div class="rank-sync-note">${t('RANK_NO_RUNS')}</div>`;
    } else {
      rankRuns.innerHTML = save.bestRuns
        .map(
          (r, idx) => `
        <div class="rank-item">
          <span>#${idx + 1} • S${r.stage} ${r.map} (${r.difficulty})</span>
          <span>${r.score.toLocaleString()}</span>
        </div>`
        )
        .join('');
    }

    overlayRank.classList.remove('hidden');
  };

  // ==================== BUTTON EVENTS ====================
  btnPlay.addEventListener('click', () => engine.startNewRun());
  btnRankTitle.addEventListener('click', openRankingsModal);
  btnRankOver.addEventListener('click', openRankingsModal);
  btnRankClose.addEventListener('click', () => {
    sound.playClick();
    overlayRank.classList.add('hidden');
  });
  btnBonusAd.addEventListener('click', () => void engine.activateBonusSlotWithAd());
  btnPause.addEventListener('click', () => engine.togglePause());
  btnResume.addEventListener('click', () => engine.resumeGame());
  btnRestart.addEventListener('click', () => engine.restartCurrentStage());
  btnDoubleAd.addEventListener('click', () => void engine.claimDoubleCoinsWithAd());
  btnNextStage.addEventListener('click', () => void engine.nextStage());
  btnReviveAd.addEventListener('click', () => void engine.reviveWithAd());
  btnPlayAgain.addEventListener('click', () => engine.startNewRun());

  mapGroup.addEventListener('click', (e) => {
    const btn = (e.target as HTMLElement).closest<HTMLButtonElement>('button[data-map]');
    if (btn?.dataset.map) {
      engine.setMapSelection(btn.dataset.map as MapSelection);
    }
  });

  diffGroup.addEventListener('click', (e) => {
    const btn = (e.target as HTMLElement).closest<HTMLButtonElement>('button[data-diff]');
    if (btn?.dataset.diff) {
      engine.setDifficulty(btn.dataset.diff as DifficultyLevel);
    }
  });

  botsGroup.addEventListener('click', (e) => {
    const btn = (e.target as HTMLElement).closest<HTMLButtonElement>('button[data-bots]');
    if (btn?.dataset.bots) {
      engine.setBotCount(Number(btn.dataset.bots));
    }
  });

  [ctrlGroup, pauseCtrlGroup].forEach((grp) => {
    grp.addEventListener('click', (e) => {
      const btn = (e.target as HTMLElement).closest<HTMLButtonElement>('button[data-ctrl]');
      if (btn?.dataset.ctrl) {
        engine.setControlScheme(btn.dataset.ctrl as ControlScheme);
      }
    });
  });

  // ==================== KEYBOARD + MOUSE CONTROLS ====================
  const pressedKeys = new Set<string>();
  let joyX = 0;
  let joyY = 0;

  const recomputeMoveInput = (): void => {
    const allowArrows = activeControlScheme === 'BOTH' || activeControlScheme === 'ARROWS';
    const allowWasd = activeControlScheme === 'BOTH' || activeControlScheme === 'WASD';

    let kx = 0;
    let ky = 0;
    if ((allowArrows && pressedKeys.has('ArrowLeft')) || (allowWasd && pressedKeys.has('KeyA'))) kx -= 1;
    if ((allowArrows && pressedKeys.has('ArrowRight')) || (allowWasd && pressedKeys.has('KeyD'))) kx += 1;
    if ((allowArrows && pressedKeys.has('ArrowUp')) || (allowWasd && pressedKeys.has('KeyW'))) ky -= 1;
    if ((allowArrows && pressedKeys.has('ArrowDown')) || (allowWasd && pressedKeys.has('KeyS'))) ky += 1;

    if (kx !== 0 || ky !== 0) {
      engine.setMoveInput(kx, ky);
    } else {
      engine.setMoveInput(joyX, joyY);
    }
  };

  window.addEventListener('keydown', (e) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
      e.preventDefault();
    }
    if (e.code === 'Space' || e.code === 'Enter') {
      engine.triggerPlayerBomb();
      return;
    }
    if (e.code === 'KeyP' || e.code === 'Escape') {
      engine.togglePause();
      return;
    }
    pressedKeys.add(e.code);
    recomputeMoveInput();
  });

  window.addEventListener('keyup', (e) => {
    pressedKeys.delete(e.code);
    recomputeMoveInput();
  });

  window.addEventListener('blur', () => {
    pressedKeys.clear();
    joyX = 0;
    joyY = 0;
    joystickKnob.style.transform = 'translate(0px, 0px)';
    recomputeMoveInput();
  });

  // ==================== MULTI-TOUCH VIRTUAL JOYSTICK & BOMB ====================
  let joyPointerId: number | null = null;

  const updateJoystick = (clientX: number, clientY: number): void => {
    const rect = joystickZone.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const maxR = rect.width * 0.36;

    const dx = clientX - cx;
    const dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    const clamped = Math.min(dist, maxR);
    const ang = Math.atan2(dy, dx);

    const nx = dist > 2 ? Math.cos(ang) * clamped : 0;
    const ny = dist > 2 ? Math.sin(ang) * clamped : 0;

    joystickKnob.style.transform = `translate(${nx}px, ${ny}px)`;
    joyX = nx / maxR;
    joyY = ny / maxR;
    recomputeMoveInput();
  };

  joystickZone.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    joyPointerId = e.pointerId;
    joystickZone.setPointerCapture(e.pointerId);
    updateJoystick(e.clientX, e.clientY);
  });

  joystickZone.addEventListener('pointermove', (e) => {
    if (e.pointerId !== joyPointerId) return;
    e.preventDefault();
    updateJoystick(e.clientX, e.clientY);
  });

  const releaseJoystick = (e: PointerEvent): void => {
    if (e.pointerId !== joyPointerId) return;
    joyPointerId = null;
    joyX = 0;
    joyY = 0;
    joystickKnob.style.transform = 'translate(0px, 0px)';
    recomputeMoveInput();
  };

  joystickZone.addEventListener('pointerup', releaseJoystick);
  joystickZone.addEventListener('pointercancel', releaseJoystick);

  btnBomb.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    engine.triggerPlayerBomb();
  });

  // ==================== RESPONSIVE RESIZE & BOOT ====================
  window.addEventListener('resize', () => engine.resize());
  void engine.init();
}

bootstrap();
