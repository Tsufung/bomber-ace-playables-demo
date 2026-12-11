import './styles.css';
import { SoundEngine } from './audio/soundEngine';
import { BomberGameEngine, OFFICIAL_TIERS } from './game/gameEngine';
import { BOMB_STYLES, CHIBI_SKINS, HERO_SPECS, HudState, MAX_LIVES, WORLD_THEMES } from './game/types';
import { t } from './i18n/strings';
import { ControlScheme, GameMode, RankedModifier, YTGameSDKManager } from './sdk/sdkManager';

function bootstrap(): void {
  const canvas = document.getElementById('game-canvas') as HTMLCanvasElement | null;
  const uiLayer = document.getElementById('ui-layer') as HTMLDivElement | null;
  if (!canvas || !uiLayer) throw new Error('Missing #game-canvas or #ui-layer container');

  uiLayer.innerHTML = `
    <div id="hud-bar" class="hud-bar">
      <div class="hud-group">
        <div id="hud-stage" class="hud-pill"></div>
        <div id="hud-bots" class="hud-pill"></div>
        <div id="hud-score" class="hud-pill"></div>
      </div>
      <div class="hud-group">
        <div id="hud-lives" class="hud-pill lives-pill"></div>
        <div id="hud-coins" class="hud-pill gold"></div>
        <div id="hud-timer" class="hud-pill"></div>
        <button id="btn-pause" class="hud-pause-btn" type="button" aria-label="Pause">❚❚</button>
      </div>
    </div>

    <div id="boss-bar-wrap" class="boss-bar-wrap hidden">
      <span id="boss-bar-label" class="boss-bar-label">👑 ${t('BOSS_BAR_LABEL')}</span>
      <div class="boss-bar-track"><div id="boss-bar-fill" class="boss-bar-fill"></div></div>
    </div>

    <div id="story-toast" class="story-toast hidden"></div>

    <div id="touch-controls" class="touch-controls hidden">
      <div id="dpad-zone" class="dpad-zone">
        <div></div>
        <div id="dpad-up" class="dpad-btn">▲</div>
        <div></div>
        <div id="dpad-left" class="dpad-btn">◀</div>
        <div class="dpad-center"></div>
        <div id="dpad-right" class="dpad-btn">▶</div>
        <div></div>
        <div id="dpad-down" class="dpad-btn">▼</div>
        <div></div>
      </div>
      <button id="btn-detonate" class="detonate-action-btn hidden" type="button">
        <span style="font-size:20px;line-height:1">💥</span>
        <span>${t('DETONATE_BTN')}</span>
      </button>
      <button id="btn-bomb" class="bomb-action-btn" type="button">
        <span class="bomb-emoji">💣</span>
        <span id="bomb-btn-label">${t('BOMB_BTN')}</span>
        <span id="bomb-btn-stats" style="font-size:10px;opacity:0.92">x1/5 • ✥1/3</span>
      </button>
    </div>

    <div id="overlay-title" class="overlay-backdrop">
      <div class="modal-card">
        <div class="game-title">${t('GAME_TITLE')}</div>
        <div class="game-subtitle">${t('GAME_SUBTITLE')}</div>
        <div id="title-stats" class="stats-row"></div>

        <div id="cyber-tabs" class="cyber-tabs">
          <button type="button" class="cyber-tab active" data-tab="play">⚡ PLAY</button>
          <button type="button" class="cyber-tab" data-tab="loadout">🎨 LOADOUT</button>
          <button type="button" class="cyber-tab" data-tab="setup">⚙ SETUP</button>
        </div>

        <div class="modal-scroll">
          <div id="pane-play" class="tab-pane">
            <div class="setting-row">
              <div class="skin-label">${t('MODE_LABEL')}</div>
              <div id="mode-group" class="btn-row">
                <button type="button" class="seg-btn" data-mode="RANKED">${t('MODE_RANKED')}</button>
                <button type="button" class="seg-btn" data-mode="CAMPAIGN">${t('MODE_CAMPAIGN')}</button>
              </div>
            </div>

            <div class="setting-row">
              <div id="map-section-label" class="skin-label">${t('WORLD_LABEL')}</div>
              <div id="world-grid" class="world-grid"></div>
              <div id="stage-dots" class="stage-dots"></div>
              <div id="story-preview" class="story-preview-box hidden"></div>
            </div>

            <div id="modifier-section" class="setting-row">
              <div class="skin-label">${t('MODIFIER_LABEL')}</div>
              <div id="mod-group" class="mod-strip">
                <button type="button" class="mod-btn" data-mod="STANDARD">${t('MOD_STANDARD')}</button>
                <button type="button" class="mod-btn" data-mod="SUDDEN_DEATH">${t('MOD_SUDDEN_DEATH')}</button>
                <button type="button" class="mod-btn" data-mod="BOMB_RAIN">${t('MOD_BOMB_RAIN')}</button>
                <button type="button" class="mod-btn" data-mod="FOG_OF_WAR">${t('MOD_FOG_OF_WAR')}</button>
                <button type="button" class="mod-btn" data-mod="SPEED_BLITZ">${t('MOD_SPEED_BLITZ')}</button>
              </div>
            </div>
          </div>

          <div id="pane-loadout" class="tab-pane hidden">
            <div class="setting-row">
              <div class="skin-label">${t('HERO_LABEL')}</div>
              <div id="hero-grid" class="hero-grid"></div>
            </div>

            <div class="setting-row">
              <div class="skin-label">${t('BOMB_STYLE_LABEL')}</div>
              <div id="bomb-grid" class="bomb-strip"></div>
            </div>

            <div class="skin-picker">
              <div class="skin-label">${t('CHIBI_STYLE')}</div>
              <div id="skin-grid" class="skin-strip"></div>
            </div>
          </div>

          <div id="pane-setup" class="tab-pane hidden">
            <div class="setting-row">
              <div class="skin-label">${t('CONTROLS_LABEL')}</div>
              <div id="ctrl-group" class="seg-group cols-3">
                <button type="button" class="seg-btn" data-ctrl="BOTH">${t('CTRL_BOTH')}</button>
                <button type="button" class="seg-btn" data-ctrl="WASD">${t('CTRL_WASD')}</button>
                <button type="button" class="seg-btn" data-ctrl="ARROWS">${t('CTRL_ARROWS')}</button>
              </div>
            </div>
            <div class="setting-row">
              <div class="skin-label">BOOSTERS & LIVES</div>
              <div class="btn-row">
                <button id="btn-bonus-ad" class="btn btn-reward" type="button">${t('BONUS_SLOT_AD')}</button>
                <button id="btn-life-ad" class="btn btn-reward" type="button">${t('ADD_LIFE_AD')}</button>
              </div>
            </div>
          </div>
        </div>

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
        <button id="btn-emergency-ad" class="btn btn-reward" type="button">${t('EMERGENCY_BOOST_AD')}</button>
        <button id="btn-resume" class="btn btn-primary" type="button">${t('RESUME')}</button>
        <div class="btn-row">
          <button id="btn-restart" class="btn btn-secondary" type="button">${t('RESTART')}</button>
          <button id="btn-back-title" class="btn btn-secondary" type="button">${t('BACK_TITLE')}</button>
        </div>
      </div>
    </div>

    <div id="overlay-clear" class="overlay-backdrop hidden">
      <div class="modal-card">
        <div id="clear-heading" class="modal-heading">${t('STAGE_CLEAR')}</div>
        <div id="unlock-banner" class="unlock-banner hidden"></div>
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
        <button id="btn-skip-stage-ad" class="btn btn-reward" type="button">${t('SKIP_STAGE_AD')}</button>
        <div class="btn-row">
          <button id="btn-rank-over" class="btn btn-secondary" type="button">${t('RANK_BTN')}</button>
          <button id="btn-play-again" class="btn btn-primary" type="button">${t('PLAY_AGAIN')}</button>
        </div>
      </div>
    </div>

    <div id="overlay-nolives" class="overlay-backdrop hidden">
      <div class="modal-card">
        <div class="modal-heading">💔 ${t('OUT_OF_LIVES')}</div>
        <div class="modal-sub">${t('OUT_OF_LIVES_SUB')}</div>
        <button id="btn-refill-lives-ad" class="btn btn-reward" type="button">${t('REFILL_LIVES_AD')}</button>
        <button id="btn-nolives-close" class="btn btn-secondary" type="button">${t('CLOSE')}</button>
      </div>
    </div>

    <div id="overlay-rank" class="overlay-backdrop hidden">
      <div class="modal-card">
        <div class="modal-heading">${t('RANK_TITLE')}</div>
        <div id="rank-tier-box" class="rank-tier-box"></div>
        <div id="rank-podium" class="podium-row"></div>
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
  const hudLives = document.getElementById('hud-lives') as HTMLDivElement;
  const hudCoins = document.getElementById('hud-coins') as HTMLDivElement;
  const hudTimer = document.getElementById('hud-timer') as HTMLDivElement;
  const btnPause = document.getElementById('btn-pause') as HTMLButtonElement;

  const bossBarWrap = document.getElementById('boss-bar-wrap') as HTMLDivElement;
  const bossBarLabel = document.getElementById('boss-bar-label') as HTMLSpanElement;
  const bossBarFill = document.getElementById('boss-bar-fill') as HTMLDivElement;
  const storyToast = document.getElementById('story-toast') as HTMLDivElement;

  const cyberTabs = document.getElementById('cyber-tabs') as HTMLDivElement;
  const panePlay = document.getElementById('pane-play') as HTMLDivElement;
  const paneLoadout = document.getElementById('pane-loadout') as HTMLDivElement;
  const paneSetup = document.getElementById('pane-setup') as HTMLDivElement;

  const modeGroup = document.getElementById('mode-group') as HTMLDivElement;
  const mapSectionLabel = document.getElementById('map-section-label') as HTMLDivElement;
  const worldGrid = document.getElementById('world-grid') as HTMLDivElement;
  const stageDots = document.getElementById('stage-dots') as HTMLDivElement;
  const storyPreview = document.getElementById('story-preview') as HTMLDivElement;
  const modifierSection = document.getElementById('modifier-section') as HTMLDivElement;
  const modGroup = document.getElementById('mod-group') as HTMLDivElement;
  const heroGrid = document.getElementById('hero-grid') as HTMLDivElement;
  const bombGrid = document.getElementById('bomb-grid') as HTMLDivElement;
  const ctrlGroup = document.getElementById('ctrl-group') as HTMLDivElement;
  const pauseCtrlGroup = document.getElementById('pause-ctrl-group') as HTMLDivElement;

  const touchControls = document.getElementById('touch-controls') as HTMLDivElement;
  const dpadZone = document.getElementById('dpad-zone') as HTMLDivElement;
  const dpadUp = document.getElementById('dpad-up') as HTMLDivElement;
  const dpadDown = document.getElementById('dpad-down') as HTMLDivElement;
  const dpadLeft = document.getElementById('dpad-left') as HTMLDivElement;
  const dpadRight = document.getElementById('dpad-right') as HTMLDivElement;
  const btnDetonate = document.getElementById('btn-detonate') as HTMLButtonElement;
  const btnBomb = document.getElementById('btn-bomb') as HTMLButtonElement;
  const bombBtnStats = document.getElementById('bomb-btn-stats') as HTMLSpanElement;

  const overlayTitle = document.getElementById('overlay-title') as HTMLDivElement;
  const titleStats = document.getElementById('title-stats') as HTMLDivElement;
  const skinGrid = document.getElementById('skin-grid') as HTMLDivElement;
  const btnBonusAd = document.getElementById('btn-bonus-ad') as HTMLButtonElement;
  const btnLifeAd = document.getElementById('btn-life-ad') as HTMLButtonElement;
  const btnRankTitle = document.getElementById('btn-rank-title') as HTMLButtonElement;
  const btnPlay = document.getElementById('btn-play') as HTMLButtonElement;

  const overlayPause = document.getElementById('overlay-pause') as HTMLDivElement;
  const btnResume = document.getElementById('btn-resume') as HTMLButtonElement;
  const btnEmergencyAd = document.getElementById('btn-emergency-ad') as HTMLButtonElement;
  const btnRestart = document.getElementById('btn-restart') as HTMLButtonElement;
  const btnBackTitle = document.getElementById('btn-back-title') as HTMLButtonElement;

  const overlayClear = document.getElementById('overlay-clear') as HTMLDivElement;
  const clearHeading = document.getElementById('clear-heading') as HTMLDivElement;
  const unlockBanner = document.getElementById('unlock-banner') as HTMLDivElement;
  const clearSub = document.getElementById('clear-sub') as HTMLDivElement;
  const btnDoubleAd = document.getElementById('btn-double-ad') as HTMLButtonElement;
  const btnNextStage = document.getElementById('btn-next-stage') as HTMLButtonElement;

  const overlayGameOver = document.getElementById('overlay-gameover') as HTMLDivElement;
  const gameoverSub = document.getElementById('gameover-sub') as HTMLDivElement;
  const btnReviveAd = document.getElementById('btn-revive-ad') as HTMLButtonElement;
  const btnSkipStageAd = document.getElementById('btn-skip-stage-ad') as HTMLButtonElement;
  const btnRankOver = document.getElementById('btn-rank-over') as HTMLButtonElement;
  const btnPlayAgain = document.getElementById('btn-play-again') as HTMLButtonElement;

  const overlayNoLives = document.getElementById('overlay-nolives') as HTMLDivElement;
  const btnRefillLivesAd = document.getElementById('btn-refill-lives-ad') as HTMLButtonElement;
  const btnNoLivesClose = document.getElementById('btn-nolives-close') as HTMLButtonElement;

  const overlayRank = document.getElementById('overlay-rank') as HTMLDivElement;
  const rankTierBox = document.getElementById('rank-tier-box') as HTMLDivElement;
  const rankPodium = document.getElementById('rank-podium') as HTMLDivElement;
  const rankBoard = document.getElementById('rank-board') as HTMLDivElement;
  const rankRuns = document.getElementById('rank-runs') as HTMLDivElement;
  const btnRankClose = document.getElementById('btn-rank-close') as HTMLButtonElement;

  const overlayAd = document.getElementById('overlay-ad') as HTMLDivElement;

  const sdk = new YTGameSDKManager();
  const sound = new SoundEngine();
  let engine: BomberGameEngine;

  const renderWorldMap = (hud: HudState): void => {
    worldGrid.innerHTML = '';
    if (hud.gameMode === 'CAMPAIGN') {
      mapSectionLabel.textContent = '4 STORY CHAPTERS (4 UNIQUE BOSSES + 🌀 BLACK HOLE)';
      stageDots.style.display = 'none';
      modifierSection.classList.add('hidden');
      storyPreview.classList.remove('hidden');
      storyPreview.textContent = `${t(`STORY_TITLE_${hud.campaignChapter}`)} — ${t(`STORY_DESC_${hud.campaignChapter}`)}`;
      worldGrid.style.gridTemplateColumns = 'repeat(4, 1fr)';

      for (let ch = 1; ch <= 4; ch++) {
        const unlocked = ch <= hud.unlockedChapters;
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = `world-btn${ch === hud.campaignChapter ? ' active' : ''}${unlocked ? '' : ' locked'}`;
        btn.disabled = !unlocked;
        btn.textContent = unlocked ? `CH.${ch}` : `🔒CH.${ch}`;
        btn.addEventListener('click', () => engine.selectChapter(ch));
        worldGrid.appendChild(btn);
      }
      return;
    }

    mapSectionLabel.textContent = t('WORLD_LABEL');
    stageDots.style.display = 'flex';
    modifierSection.classList.remove('hidden');
    storyPreview.classList.add('hidden');
    worldGrid.style.gridTemplateColumns = 'repeat(6, 1fr)';

    for (let w = 1; w <= WORLD_THEMES.length; w++) {
      const unlocked = w <= hud.unlockedWorlds;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `world-btn${w === hud.world ? ' active' : ''}${unlocked ? '' : ' locked'}`;
      btn.disabled = !unlocked;
      btn.textContent = unlocked ? `W${w} ${t(`WORLD_${w}`).slice(0, 4)}` : `🔒W${w}`;
      btn.addEventListener('click', () => engine.selectWorld(w));
      worldGrid.appendChild(btn);
    }

    stageDots.innerHTML = '';
    for (let s = 1; s <= 10; s++) {
      const dot = document.createElement('div');
      const isCleared = s < hud.stage;
      const isCurrent = s === hud.stage;
      dot.className = `stage-dot${isCleared ? ' cleared' : ''}${isCurrent ? ' current' : ''}${s === 9 ? ' boss' : ''}`;
      dot.textContent = s === 9 ? '👑' : String(s);
      stageDots.appendChild(dot);
    }
  };

  const renderHeroButtons = (): void => {
    const save = engine.getSaveData();
    heroGrid.innerHTML = '';
    for (const h of HERO_SPECS) {
      const unlocked = save.unlockedHeroes.includes(h.id);
      const selected = save.selectedHero === h.id;
      const canBuy = save.coins >= h.cost;

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `hero-card${selected ? ' selected' : ''}`;
      btn.innerHTML = `
        <div class="hero-head">
          <span>${h.icon} ${h.name}</span>
          ${
            unlocked
              ? `<span style="font-size:9px;color:#4ade80">${selected ? 'ACTIVE' : 'READY'}</span>`
              : canBuy
                ? `<span style="font-size:10px;color:#fcee0a">🪙 ${h.cost}</span>`
                : `<span class="skin-ad-tag">▶ AD</span>`
          }
        </div>
        <div class="hero-skill">${h.skillShort}</div>
      `;
      btn.addEventListener('click', () => {
        if (unlocked || canBuy) {
          engine.selectOrBuyHero(h.id);
        } else {
          void engine.unlockHeroWithAd(h.id);
        }
      });
      heroGrid.appendChild(btn);
    }
  };

  const renderBombButtons = (): void => {
    const save = engine.getSaveData();
    bombGrid.innerHTML = '';
    for (const b of BOMB_STYLES) {
      const unlocked = save.unlockedBombStyles.includes(b.id);
      const selected = save.selectedBombStyle === b.id;
      const canBuy = save.coins >= b.cost;

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `bomb-style-btn${selected ? ' selected' : ''}`;
      btn.innerHTML = `
        <span class="bomb-style-icon">${b.icon}</span>
        <span>${b.name}</span>
        ${
          unlocked
            ? `<span style="font-size:8px;color:#4ade80">${selected ? 'ON' : 'OK'}</span>`
            : canBuy
              ? `<span style="font-size:9px;color:#fde047">🪙${b.cost}</span>`
              : `<span class="skin-ad-tag">▶AD</span>`
        }
      `;
      btn.addEventListener('click', () => {
        if (unlocked || canBuy) {
          engine.selectOrBuyBombStyle(b.id);
        } else {
          void engine.unlockBombStyleWithAd(b.id);
        }
      });
      bombGrid.appendChild(btn);
    }
  };

  const renderSkinButtons = (): void => {
    const save = engine.getSaveData();
    skinGrid.innerHTML = '';
    for (const skin of CHIBI_SKINS) {
      const unlocked = save.unlockedColors.includes(skin.id);
      const selected = save.selectedColor === skin.id;
      const canBuy = save.coins >= skin.cost;

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `skin-btn${selected ? ' selected' : ''}`;
      btn.innerHTML = `
        <span class="skin-swatch" style="background:${skin.helmet}"></span>
        <span>${skin.name}</span>
        ${
          unlocked
            ? `<span style="font-size:9px;color:#4ade80">${selected ? 'ON' : 'OWNED'}</span>`
            : canBuy
              ? `<span style="font-size:10px;color:#fde047">🪙 ${skin.cost}</span>`
              : `<span class="skin-ad-tag">▶ ${t('UNLOCK_SKIN_AD')}</span>`
        }
      `;
      btn.addEventListener('click', () => {
        if (unlocked || canBuy) {
          engine.selectOrBuySkin(skin.id);
        } else {
          void engine.unlockSkinWithAd(skin.id);
        }
      });
      skinGrid.appendChild(btn);
    }
  };

  let activeControlScheme: ControlScheme = 'BOTH';

  const syncHud = (hud: HudState): void => {
    activeControlScheme = hud.controlScheme;
    hudBar.style.visibility = hud.phase === 'TITLE' ? 'hidden' : 'visible';
    hudStage.textContent =
      hud.gameMode === 'CAMPAIGN'
        ? `${t('CHAPTER_LABEL', { n: hud.campaignChapter })} ${t(`WORLD_${hud.campaignChapter}`)}`
        : `${t('WORLD_STAGE', { w: hud.world, s: hud.stage })} ${t(`WORLD_${hud.world}`)}`;
    hudBots.textContent =
      hud.gameMode === 'CAMPAIGN' && hud.blackHoleUnlocked
        ? '🌀 ENTER'
        : hud.stage === 9 && hud.gameMode === 'RANKED'
          ? `👑 ${hud.rivalsLeft}`
          : `🤖 ${hud.rivalsLeft}`;
    hudScore.textContent = `${t('SCORE_LABEL')} ${hud.score}`;
    hudLives.textContent = `❤️ ${hud.lives}/${MAX_LIVES}`;
    hudCoins.textContent = `🪙 ${hud.coins}`;
    bombBtnStats.textContent = `x${hud.bombsCap}/5 • ✥${hud.flameRange}/3`;

    const mins = Math.floor(hud.timeRemaining / 60);
    const secs = String(hud.timeRemaining % 60).padStart(2, '0');
    hudTimer.textContent = `⏱ ${mins}:${secs}`;
    hudTimer.classList.toggle('danger', hud.suddenDeath);

    const showBossBar = hud.phase === 'PLAYING' && hud.bossMaxHp > 0 && hud.bossHp > 0;
    bossBarWrap.classList.toggle('hidden', !showBossBar);
    if (showBossBar) {
      bossBarLabel.textContent = `👑 ${hud.bossName || t('BOSS_BAR_LABEL')}`;
      bossBarFill.style.width = `${Math.max(0, (hud.bossHp / hud.bossMaxHp) * 100)}%`;
    }

    btnDetonate.classList.toggle('hidden', !hud.canRemoteDetonate);

    const showStory = hud.phase === 'PLAYING' && !showBossBar && hud.storyBannerText.length > 0;
    storyToast.classList.toggle('hidden', !showStory);
    if (showStory) storyToast.textContent = hud.storyBannerText;

    touchControls.classList.toggle('hidden', hud.phase !== 'PLAYING' || hud.paused || hud.adBusy);

    overlayTitle.classList.toggle('hidden', hud.phase !== 'TITLE');
    overlayPause.classList.toggle('hidden', !(hud.phase === 'PLAYING' && hud.paused && !hud.adBusy));
    overlayClear.classList.toggle('hidden', hud.phase !== 'STAGE_CLEAR');
    overlayGameOver.classList.toggle('hidden', hud.phase !== 'KNOCKED_OUT');
    overlayAd.classList.toggle('hidden', !hud.adBusy);

    modeGroup.querySelectorAll<HTMLButtonElement>('button[data-mode]').forEach((b) => {
      b.classList.toggle('active', b.dataset.mode === hud.gameMode);
    });
    modGroup.querySelectorAll<HTMLButtonElement>('button[data-mod]').forEach((b) => {
      b.classList.toggle('active', b.dataset.mod === hud.rankedModifier);
    });
    [ctrlGroup, pauseCtrlGroup].forEach((grp) => {
      grp.querySelectorAll<HTMLButtonElement>('button[data-ctrl]').forEach((b) => {
        b.classList.toggle('active', b.dataset.ctrl === hud.controlScheme);
      });
    });

    if (hud.phase === 'TITLE') {
      titleStats.textContent = `❤️ ${hud.lives}/${MAX_LIVES}  •  🪙 ${hud.coins}  •  ${t('BEST_LABEL')}: ${hud.highScore}`;
      btnPlay.textContent =
        hud.gameMode === 'CAMPAIGN'
          ? `${t('PLAY')} ${t('CHAPTER_LABEL', { n: hud.campaignChapter })}`
          : `${t('PLAY')} ${t('WORLD_STAGE', { w: hud.world, s: hud.stage })}`;
      btnBonusAd.textContent = hud.bonusSlotActive ? t('BONUS_ACTIVE') : t('BONUS_SLOT_AD');
      btnBonusAd.disabled = hud.bonusSlotActive || hud.adBusy;
      btnLifeAd.disabled = hud.lives >= MAX_LIVES || hud.adBusy;
      renderWorldMap(hud);
      renderHeroButtons();
      renderBombButtons();
      renderSkinButtons();
    }

    if (hud.phase === 'STAGE_CLEAR') {
      clearHeading.textContent =
        hud.gameMode === 'CAMPAIGN'
          ? `🌀 ${t('CHAPTER_CLEAR')}`
          : hud.stage === 9
            ? `👑 ${t('BOSS_DEFEATED')}`
            : t('STAGE_CLEAR');
      btnNextStage.textContent = hud.gameMode === 'CAMPAIGN' ? t('NEXT_CHAPTER') : t('NEXT_STAGE');
      if (hud.rankUpTier) {
        unlockBanner.textContent = t('RANK_UP_BANNER', { tier: hud.rankUpTier });
        unlockBanner.classList.remove('hidden');
      } else if (hud.worldJustUnlocked) {
        const unlockName =
          hud.gameMode === 'CAMPAIGN' ? `CH.${hud.worldJustUnlocked}` : t(`WORLD_${hud.worldJustUnlocked}`);
        unlockBanner.textContent = `🎉 ${t('WORLD_UNLOCKED', { name: unlockName })}`;
        unlockBanner.classList.remove('hidden');
      } else {
        unlockBanner.classList.add('hidden');
      }
      clearSub.textContent = t('STAGE_CLEAR_SUB', { coins: hud.stageCoinsEarned });
      btnDoubleAd.textContent = hud.doubleCoinsClaimed ? t('DOUBLE_CLAIMED') : t('DOUBLE_COINS_AD');
      btnDoubleAd.disabled = hud.doubleCoinsClaimed || hud.adBusy;
      btnNextStage.disabled = hud.adBusy;
    }

    if (hud.phase === 'KNOCKED_OUT') {
      gameoverSub.textContent = `${t('GAME_OVER_SUB', { score: hud.score, best: hud.highScore })} • ❤️ ${hud.lives}/${MAX_LIVES}`;
      btnReviveAd.style.display = hud.reviveUsed ? 'none' : 'block';
      btnReviveAd.disabled = hud.reviveUsed || hud.adBusy;
      btnPlayAgain.disabled = hud.adBusy;
    }
  };

  engine = new BomberGameEngine(canvas, sdk, sound, syncHud);

  const AI_CHAMPIONS = [
    { name: 'Iron Golem', score: 1500, color: '#94a3b8' },
    { name: 'Volt Ace', score: 3200, color: '#00f5ff' },
    { name: 'Cyber-Mech', score: 5600, color: '#8b5cf6' },
    { name: 'Lava Dragon', score: 9200, color: '#f97316' },
    { name: 'Void Emperor', score: 15000, color: '#ff2a85' },
  ];

  const openRankingsModal = (): void => {
    sound.playClick();
    const save = engine.getSaveData();
    const skin = CHIBI_SKINS.find((s) => s.id === save.selectedColor) || CHIBI_SKINS[0];

    let tierIdx = 0;
    for (let i = 0; i < OFFICIAL_TIERS.length; i++) {
      if (save.highScore >= OFFICIAL_TIERS[i].min) tierIdx = i;
    }
    const curTier = OFFICIAL_TIERS[tierIdx];
    const nextTier = OFFICIAL_TIERS[tierIdx + 1];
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

    // Top-3 Ranking Podium (#2 left, #1 center tallest, #3 right!)
    const top3 = [entries[1], entries[0], entries[2]];
    const medals = ['🥈 #2', '🥇 #1', '🥉 #3'];
    rankPodium.innerHTML = top3
      .map(
        (e, i) => `
      <div class="podium-col${i === 1 ? ' first' : ''}">
        <span>${medals[i]}</span>
        <span class="rank-dot" style="background:${e.color}"></span>
        <span style="color:${e.isYou ? '#fcee0a' : '#e2e8f0'}">${e.name}</span>
        <span style="color:#00f5ff">${e.score.toLocaleString()}</span>
      </div>`
      )
      .join('');

    rankBoard.innerHTML = entries
      .slice(3)
      .map(
        (e, idx) => `
      <div class="rank-item${e.isYou ? ' is-you' : ''}">
        <span class="rank-left">
          <span>#${idx + 4}</span>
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
          <span>#${idx + 1} • W${r.world}-${r.stage}</span>
          <span>${r.score.toLocaleString()}</span>
        </div>`
        )
        .join('');
    }

    overlayRank.classList.remove('hidden');
  };

  // ==================== BUTTON EVENTS ====================
  btnPlay.addEventListener('click', () => {
    if (!engine.startCampaignStage()) overlayNoLives.classList.remove('hidden');
  });
  btnRankTitle.addEventListener('click', openRankingsModal);
  btnRankOver.addEventListener('click', openRankingsModal);
  btnRankClose.addEventListener('click', () => {
    sound.playClick();
    overlayRank.classList.add('hidden');
  });
  btnBonusAd.addEventListener('click', () => void engine.activateBonusSlotWithAd());
  btnLifeAd.addEventListener('click', () => void engine.refillLivesWithAd(2));
  btnRefillLivesAd.addEventListener('click', () => {
    void engine.refillLivesWithAd(3).then((ok) => {
      if (ok) overlayNoLives.classList.add('hidden');
    });
  });
  btnNoLivesClose.addEventListener('click', () => {
    sound.playClick();
    overlayNoLives.classList.add('hidden');
  });

  btnPause.addEventListener('click', () => engine.togglePause());
  btnEmergencyAd.addEventListener('click', () => void engine.activateEmergencyBoostWithAd());
  btnResume.addEventListener('click', () => engine.resumeGame());
  btnRestart.addEventListener('click', () => {
    if (!engine.retryCurrentStage()) overlayNoLives.classList.remove('hidden');
  });
  btnBackTitle.addEventListener('click', () => engine.returnToTitle());
  btnDoubleAd.addEventListener('click', () => void engine.claimDoubleCoinsWithAd());
  btnNextStage.addEventListener('click', () => void engine.nextStage());
  btnReviveAd.addEventListener('click', () => void engine.reviveWithAd());
  btnSkipStageAd.addEventListener('click', () => void engine.skipStageWithAd());
  btnPlayAgain.addEventListener('click', () => {
    if (!engine.retryCurrentStage()) overlayNoLives.classList.remove('hidden');
  });

  cyberTabs.addEventListener('click', (e) => {
    const btn = (e.target as HTMLElement).closest<HTMLButtonElement>('button[data-tab]');
    const tab = btn?.dataset.tab;
    if (!tab) return;
    sound.playClick();
    cyberTabs.querySelectorAll<HTMLButtonElement>('button[data-tab]').forEach((b) => {
      b.classList.toggle('active', b.dataset.tab === tab);
    });
    panePlay.classList.toggle('hidden', tab !== 'play');
    paneLoadout.classList.toggle('hidden', tab !== 'loadout');
    paneSetup.classList.toggle('hidden', tab !== 'setup');
  });

  modeGroup.addEventListener('click', (e) => {
    const btn = (e.target as HTMLElement).closest<HTMLButtonElement>('button[data-mode]');
    if (btn?.dataset.mode) engine.setGameMode(btn.dataset.mode as GameMode);
  });

  modGroup.addEventListener('click', (e) => {
    const btn = (e.target as HTMLElement).closest<HTMLButtonElement>('button[data-mod]');
    if (btn?.dataset.mod) engine.setRankedModifier(btn.dataset.mod as RankedModifier);
  });

  btnDetonate.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    engine.triggerRemoteDetonate();
  });

  [ctrlGroup, pauseCtrlGroup].forEach((grp) => {
    grp.addEventListener('click', (e) => {
      const btn = (e.target as HTMLElement).closest<HTMLButtonElement>('button[data-ctrl]');
      if (btn?.dataset.ctrl) engine.setControlScheme(btn.dataset.ctrl as ControlScheme);
    });
  });

  // ==================== CRISP 4-WAY KEYBOARD (LIFO STACK) + D-PAD ====================
  type DirKey = 'UP' | 'DOWN' | 'LEFT' | 'RIGHT';
  const dirStack: DirKey[] = [];
  let dpadDir: DirKey | null = null;

  const dirToVec = (d: DirKey | null): [number, number] => {
    if (d === 'LEFT') return [-1, 0];
    if (d === 'RIGHT') return [1, 0];
    if (d === 'UP') return [0, -1];
    if (d === 'DOWN') return [0, 1];
    return [0, 0];
  };

  const recomputeMoveInput = (): void => {
    // Most recently pressed direction key wins (smooth Bomberman-style corner rolling!)
    const activeDir = dirStack.length > 0 ? dirStack[dirStack.length - 1] : dpadDir;
    const [vx, vy] = dirToVec(activeDir);
    engine.setMoveInput(vx, vy);
  };

  const resolveKeyDir = (e: KeyboardEvent): DirKey | null => {
    const allowArrows = activeControlScheme === 'BOTH' || activeControlScheme === 'ARROWS';
    const allowWasd = activeControlScheme === 'BOTH' || activeControlScheme === 'WASD';
    const k = e.key.toLowerCase();

    if (allowArrows) {
      if (e.code === 'ArrowUp') return 'UP';
      if (e.code === 'ArrowDown') return 'DOWN';
      if (e.code === 'ArrowLeft') return 'LEFT';
      if (e.code === 'ArrowRight') return 'RIGHT';
    }
    if (allowWasd) {
      if (e.code === 'KeyW' || k === 'w') return 'UP';
      if (e.code === 'KeyS' || k === 's') return 'DOWN';
      if (e.code === 'KeyA' || k === 'a') return 'LEFT';
      if (e.code === 'KeyD' || k === 'd') return 'RIGHT';
    }
    return null;
  };

  window.addEventListener('keydown', (e) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
    if (e.code === 'Space' || e.code === 'Enter') {
      if (!e.repeat) engine.triggerPlayerBomb();
      return;
    }
    if (e.code === 'KeyE' || e.code === 'ShiftLeft' || e.code === 'ShiftRight') {
      if (!e.repeat) engine.triggerRemoteDetonate();
      return;
    }
    if (e.code === 'KeyP' || e.code === 'Escape') {
      if (!e.repeat) engine.togglePause();
      return;
    }
    const d = resolveKeyDir(e);
    if (d) {
      e.preventDefault();
      if (!dirStack.includes(d)) {
        dirStack.push(d);
        recomputeMoveInput();
      }
    }
  });

  window.addEventListener('keyup', (e) => {
    const d = resolveKeyDir(e);
    if (d) {
      const idx = dirStack.indexOf(d);
      if (idx !== -1) {
        dirStack.splice(idx, 1);
        recomputeMoveInput();
      }
    }
  });

  const setDpadVisual = (d: DirKey | null): void => {
    dpadUp.classList.toggle('active', d === 'UP');
    dpadDown.classList.toggle('active', d === 'DOWN');
    dpadLeft.classList.toggle('active', d === 'LEFT');
    dpadRight.classList.toggle('active', d === 'RIGHT');
  };

  window.addEventListener('blur', () => {
    dirStack.length = 0;
    dpadDir = null;
    setDpadVisual(null);
    recomputeMoveInput();
  });

  // Floating-anchor Tactile 4-Way Arcade D-Pad (ultra-low deadzone + instant thumb-slide response!)
  let dpadPointerId: number | null = null;
  let dpadAnchor: { x: number; y: number } | null = null;
  const updateDpadFromPoint = (clientX: number, clientY: number, isInitialTap = false): void => {
    const rect = dpadZone.getBoundingClientRect();
    const center = { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
    const origin = isInitialTap ? center : dpadAnchor || center;
    const dx = clientX - origin.x;
    const dy = clientY - origin.y;

    let next: DirKey | null = null;
    if (Math.hypot(dx, dy) > 7) {
      if (Math.abs(dx) > Math.abs(dy)) {
        next = dx < 0 ? 'LEFT' : 'RIGHT';
      } else {
        next = dy < 0 ? 'UP' : 'DOWN';
      }
      // Re-center anchor gently when thumb drags far so reversing direction is instant!
      const dist = Math.hypot(dx, dy);
      if (dist > 34 && dpadAnchor) {
        dpadAnchor.x += (dx / dist) * (dist - 34);
        dpadAnchor.y += (dy / dist) * (dist - 34);
      }
    }
    if (next !== dpadDir) {
      dpadDir = next;
      setDpadVisual(dpadDir);
      recomputeMoveInput();
    }
  };

  dpadZone.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    dpadPointerId = e.pointerId;
    dpadZone.setPointerCapture(e.pointerId);
    const rect = dpadZone.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    // If tapping directly on an arrow arm, move immediately; then track relative to finger!
    if (Math.hypot(e.clientX - cx, e.clientY - cy) > 10) {
      dpadAnchor = { x: cx, y: cy };
      updateDpadFromPoint(e.clientX, e.clientY, true);
    } else {
      dpadAnchor = { x: e.clientX, y: e.clientY };
    }
  });

  dpadZone.addEventListener('pointermove', (e) => {
    if (e.pointerId !== dpadPointerId) return;
    e.preventDefault();
    updateDpadFromPoint(e.clientX, e.clientY, false);
  });

  const releaseDpad = (e: PointerEvent): void => {
    if (e.pointerId !== dpadPointerId) return;
    dpadPointerId = null;
    dpadAnchor = null;
    dpadDir = null;
    setDpadVisual(null);
    recomputeMoveInput();
  };

  dpadZone.addEventListener('pointerup', releaseDpad);
  dpadZone.addEventListener('pointercancel', releaseDpad);

  btnBomb.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    engine.triggerPlayerBomb();
  });

  window.addEventListener('resize', () => engine.resize());
  void engine.init();
}

bootstrap();
