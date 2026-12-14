import { clearFrame, composite, createFrame, createFx } from './core/index.js';
import * as bigExplosion from './fx/explosions/big-explosion.js';
import * as smallExplosion from './fx/explosions/small-explosion.js';
import * as plasmaExplosion from './fx/explosions/plasma-explosion.js';
import * as critHit from './fx/impacts/crit-hit.js';
import * as shieldBlock from './fx/impacts/shield-block.js';
import * as waterSplash from './fx/water/splash.js';
import * as waterBubbles from './fx/water/bubbles.js';
import * as zapHit from './fx/lightning/zap-hit.js';
import * as acidSplash from './fx/nature/acid-splash.js';
import * as darkExplosion from './fx/shadow/dark-explosion.js';
import * as shatterDeath from './fx/spawn/shatter-death.js';

export { clearFrame, composite, createFrame, createFx };

export const BOMBER_FX = {
  fire: bigExplosion,
  tnt: smallExplosion,
  galaxy: plasmaExplosion,
  water: waterSplash,
  bubble: waterBubbles,
  volt: zapHit,
  slime: acidSplash,
  crit: critHit,
  shield: shieldBlock,
  bossKo: darkExplosion,
  death: shatterDeath,
};
