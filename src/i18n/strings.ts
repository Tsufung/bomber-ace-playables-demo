export type LocaleCode = 'en';

export const STRINGS: Record<LocaleCode, Record<string, string>> = {
  en: {
    GAME_TITLE: 'BOMBER ACE',
    GAME_SUBTITLE: 'CHIBI BLAST CAMPAIGN',
    PLAY: 'PLAY',
    WORLD_STAGE: 'W{w}-{s}',
    STAGE_LABEL: 'STAGE {n}/10',
    BOSS_STAGE_TAG: 'BOSS STAGE!',
    SCORE_LABEL: 'SCORE',
    BEST_LABEL: 'BEST',
    COINS_LABEL: 'GOLD',
    LIVES_LABEL: 'LIVES',
    OUT_OF_LIVES: 'OUT OF LIVES!',
    OUT_OF_LIVES_SUB: 'Watch a short ad to refill +3 Lives and keep blasting!',
    REFILL_LIVES_AD: '+3 LIVES (AD)',
    ADD_LIFE_AD: '+2 LIVES (AD)',
    BOMB_BTN: 'BOMB',
    PAUSE_TITLE: 'PAUSED',
    RESUME: 'RESUME',
    RESTART: 'RETRY STAGE',
    BACK_TITLE: 'WORLD MAP',
    BONUS_SLOT_AD: '+1 BOMB & FLAME (AD)',
    BONUS_ACTIVE: 'BONUS ACTIVE!',
    STAGE_CLEAR: 'STAGE CLEAR!',
    BOSS_DEFEATED: 'WORLD BOSS DEFEATED!',
    WORLD_UNLOCKED: 'NEW WORLD UNLOCKED: {name}!',
    STAGE_CLEAR_SUB: 'Earned +{coins} Gold • Streak Bonus Ready!',
    DOUBLE_COINS_AD: '2X GOLD (AD)',
    DOUBLE_CLAIMED: '2X CLAIMED!',
    NEXT_STAGE: 'NEXT STAGE',
    KNOCKED_OUT: 'KNOCKED OUT!',
    GAME_OVER_SUB: 'Score: {score} • Best: {best}',
    REVIVE_AD: 'REVIVE + SHIELD (AD)',
    PLAY_AGAIN: 'RETRY (-1 ❤️)',
    AD_LOADING: 'WATCHING AD...',
    CHIBI_STYLE: 'CHIBI SKINS (GOLD OR AD)',
    UNLOCK_SKIN_AD: 'AD FREE',
    DIFFICULTY_LABEL: 'DIFFICULTY',
    DIFF_EASY: 'EASY',
    DIFF_NORMAL: 'NORMAL',
    DIFF_HARD: 'HARD',
    CONTROLS_LABEL: 'MOVE KEYS',
    CTRL_BOTH: 'BOTH',
    CTRL_WASD: 'WASD',
    CTRL_ARROWS: 'ARROWS',
    WORLD_LABEL: 'WORLD CAMPAIGN (STAGE 9 = BOSS)',
    WORLD_1: 'MEADOW',
    WORLD_2: 'FROST',
    WORLD_3: 'VOLCANO',
    WORLD_4: 'CYBER',
    WORLD_5: 'CRYPT',
    WORLD_6: 'SKY',
    RANK_BTN: '🏆 RANK',
    RANK_TITLE: 'ARENA RANKINGS',
    RANK_YOU: 'YOU',
    RANK_TIER_LABEL: 'TIER: {tier}',
    RANK_NEXT_HINT: '{pts} pts to {next}',
    RANK_MAX_HINT: 'MAX RANK REACHED!',
    RANK_YT_SYNC: 'High score syncs automatically with YouTube Playables.',
    RANK_RECENT_BEST: 'YOUR TOP RUNS',
    RANK_NO_RUNS: 'Play a match to record your first rank!',
    CLOSE: 'CLOSE',
    TUTORIAL_MOVE: 'MOVE',
    TUTORIAL_BOMB: 'DROP BOMB',
    SUDDEN_DEATH: 'SUDDEN DEATH!',
    BOSS_BAR_LABEL: 'WORLD BOSS',
  },
};

let activeLocale: LocaleCode = 'en';

export function t(key: string, params?: Record<string, string | number>): string {
  let str = STRINGS[activeLocale]?.[key] ?? key;
  if (params) {
    for (const [k, v] of Object.entries(params)) {
      str = str.replace(`{${k}}`, String(v));
    }
  }
  return str;
}
