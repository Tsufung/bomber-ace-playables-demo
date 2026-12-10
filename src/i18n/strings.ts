export type LocaleCode = 'en';

export const STRINGS: Record<LocaleCode, Record<string, string>> = {
  en: {
    GAME_TITLE: 'BOMBER ACE',
    GAME_SUBTITLE: 'CHIBI BLAST ARENA',
    PLAY: 'PLAY',
    STAGE_LABEL: 'STAGE {n}',
    SCORE_LABEL: 'SCORE',
    BEST_LABEL: 'BEST',
    COINS_LABEL: 'COINS',
    BOMB_BTN: 'BOMB',
    PAUSE_TITLE: 'PAUSED',
    RESUME: 'RESUME',
    RESTART: 'RESTART',
    BONUS_SLOT_AD: '+1 BOMB & FLAME (AD)',
    BONUS_ACTIVE: 'BONUS ACTIVE!',
    STAGE_CLEAR: 'STAGE CLEAR!',
    STAGE_CLEAR_SUB: 'All rivals blasted! +{coins} Coins',
    DOUBLE_COINS_AD: '2X COINS (AD)',
    DOUBLE_CLAIMED: '2X CLAIMED!',
    NEXT_STAGE: 'NEXT STAGE',
    KNOCKED_OUT: 'KNOCKED OUT!',
    GAME_OVER_SUB: 'Final Score: {score} • Best: {best}',
    REVIVE_AD: 'REVIVE + SHIELD (AD)',
    PLAY_AGAIN: 'PLAY AGAIN',
    AD_LOADING: 'WATCHING AD...',
    CHIBI_STYLE: 'CHIBI HELMET',
    DIFFICULTY_LABEL: 'DIFFICULTY',
    DIFF_EASY: 'EASY',
    DIFF_NORMAL: 'NORMAL',
    DIFF_HARD: 'HARD',
    BOTS_LABEL: 'AI BOTS (4–8)',
    CONTROLS_LABEL: 'MOVE KEYS',
    CTRL_BOTH: 'BOTH',
    CTRL_WASD: 'WASD',
    CTRL_ARROWS: 'ARROWS',
    MAP_LABEL: 'ARENA MAP',
    MAP_AUTO: 'AUTO',
    MAP_MEADOW: 'MEADOW',
    MAP_ICE: 'ICE',
    MAP_VOLCANO: 'VOLCANO',
    MAP_CYBER: 'CYBER',
    RANK_BTN: '🏆 RANKINGS',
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
