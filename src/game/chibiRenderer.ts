import { t } from '../i18n/strings';
import {
  ActiveMapTheme,
  Actor,
  Bomb,
  BoostPad,
  FlameCell,
  FloatingPopup,
  GRID_COLS,
  GRID_ROWS,
  LavaVent,
  Particle,
  PortalPad,
  PowerUpItem,
  TileType,
} from './types';

export interface RenderContextState {
  grid: TileType[][];
  actors: Actor[];
  bombs: Bomb[];
  flames: FlameCell[];
  powerUps: PowerUpItem[];
  particles: Particle[];
  popups: FloatingPopup[];
  lavaVents: LavaVent[];
  portals: PortalPad[];
  boostPads: BoostPad[];
  activeMap: ActiveMapTheme;
  time: number;
  tutorialStep: number; // 0 = show move hint, 1 = show bomb hint, 2 = done
  shakeX: number;
  shakeY: number;
}

interface BiomePalette {
  bgTop: string;
  bgBot: string;
  floorA: string;
  floorB: string;
  solidBase: string;
  solidTop: string;
  solidHighlight: string;
  crateOuter: string;
  crateInner: string;
  crateTrim: string;
}

const BIOME_PALETTES: Record<ActiveMapTheme, BiomePalette> = {
  MEADOW: {
    bgTop: '#1e3a5f',
    bgBot: '#0f172a',
    floorA: '#4ade80',
    floorB: '#38c76c',
    solidBase: '#334155',
    solidTop: '#64748b',
    solidHighlight: '#cbd5e1',
    crateOuter: '#92400e',
    crateInner: '#d97706',
    crateTrim: '#78350f',
  },
  ICE: {
    bgTop: '#0c4a6e',
    bgBot: '#0f172a',
    floorA: '#bae6fd',
    floorB: '#93c5fd',
    solidBase: '#1d4ed8',
    solidTop: '#60a5fa',
    solidHighlight: '#e0f2fe',
    crateOuter: '#0369a1',
    crateInner: '#38bdf8',
    crateTrim: '#0c4a6e',
  },
  VOLCANO: {
    bgTop: '#450a0a',
    bgBot: '#1c1917',
    floorA: '#44403c',
    floorB: '#36322f',
    solidBase: '#1c1917',
    solidTop: '#57534e',
    solidHighlight: '#f97316',
    crateOuter: '#7c2d12',
    crateInner: '#c2410c',
    crateTrim: '#431407',
  },
  CYBER: {
    bgTop: '#0f172a',
    bgBot: '#020617',
    floorA: '#1e293b',
    floorB: '#162033',
    solidBase: '#0f172a',
    solidTop: '#334155',
    solidHighlight: '#22d3ee',
    crateOuter: '#4c1d95',
    crateInner: '#7c3aed',
    crateTrim: '#22d3ee',
  },
};

export class ChibiRenderer {
  public tileSize = 40;
  public offsetX = 0;
  public offsetY = 0;

  public computeLayout(canvasW: number, canvasH: number, isPortrait: boolean): void {
    const padTop = isPortrait ? 68 : 62;
    const padBottom = isPortrait ? 158 : 26;
    const padSide = isPortrait ? 12 : 120;

    const availW = Math.max(180, canvasW - padSide * 2);
    const availH = Math.max(160, canvasH - padTop - padBottom);

    this.tileSize = Math.floor(Math.min(availW / GRID_COLS, availH / GRID_ROWS));
    const boardW = this.tileSize * GRID_COLS;
    const boardH = this.tileSize * GRID_ROWS;

    this.offsetX = Math.floor((canvasW - boardW) / 2);
    this.offsetY = Math.floor(padTop + (availH - boardH) / 2);
  }

  public render(ctx: CanvasRenderingContext2D, w: number, h: number, state: RenderContextState): void {
    const pal = BIOME_PALETTES[state.activeMap] ?? BIOME_PALETTES.MEADOW;
    ctx.save();

    // Theme-matched backdrop gradient
    const bgGrad = ctx.createLinearGradient(0, 0, 0, h);
    bgGrad.addColorStop(0, pal.bgTop);
    bgGrad.addColorStop(1, pal.bgBot);
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, w, h);

    ctx.translate(this.offsetX + state.shakeX, this.offsetY + state.shakeY);
    const ts = this.tileSize;
    const boardW = ts * GRID_COLS;
    const boardH = ts * GRID_ROWS;

    // Board outer frame shadow + rim
    ctx.fillStyle = 'rgba(0, 0, 0, 0.42)';
    this.roundRect(ctx, -7, -3, boardW + 14, boardH + 14, 14);
    ctx.fill();

    // 1. Floor Tiles + Biome Details + Walls + Crates
    for (let r = 0; r < GRID_ROWS; r++) {
      for (let c = 0; c < GRID_COLS; c++) {
        const px = c * ts;
        const py = r * ts;
        const tile = state.grid[r][c];

        // Checkerboard biome turf
        ctx.fillStyle = (r + c) % 2 === 0 ? pal.floorA : pal.floorB;
        ctx.fillRect(px, py, ts, ts);

        // Subtle biome micro-texture on empty tiles
        if (tile === TileType.EMPTY) {
          this.drawFloorDetail(ctx, px, py, ts, c, r, state.activeMap, state.time);
        } else if (tile === TileType.SOLID) {
          this.drawSolidBlock(ctx, px, py, ts, pal, state.activeMap);
        } else if (tile === TileType.CRATE) {
          this.drawCrate(ctx, px, py, ts, pal, state.activeMap);
        }
      }
    }

    // 1b. Special Map Mechanics (Boost Pads, Portals, Lava Vents)
    for (const bp of state.boostPads) {
      this.drawBoostPad(ctx, bp, ts, state.time);
    }
    for (const portal of state.portals) {
      this.drawPortalPad(ctx, portal, ts, state.time);
    }
    for (const vent of state.lavaVents) {
      this.drawLavaVent(ctx, vent, ts, state.time);
    }

    // 2. Power-Ups
    for (const pu of state.powerUps) {
      this.drawPowerUp(ctx, pu, ts, state.time);
    }

    // 3. Bombs
    for (const b of state.bombs) {
      this.drawBomb(ctx, b, ts, state.time);
    }

    // 4. Explosions (Cross Flames)
    for (const fl of state.flames) {
      this.drawFlame(ctx, fl, ts);
    }

    // 5. Chibi Actors sorted by Y for crisp 2.5D overlap
    const sortedActors = [...state.actors].filter((a) => a.alive).sort((a, b) => a.y - b.y);
    for (const actor of sortedActors) {
      this.drawChibiActor(ctx, actor, ts, state.time);
    }

    // 6. Particles (dust, sparks, confetti, lava embers)
    for (const p of state.particles) {
      const alpha = Math.max(0, 1 - p.age / p.maxAge);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x * ts, p.y * ts, p.size * (ts / 40) * (0.4 + 0.6 * alpha), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // 7. Visual 10-Second Onboarding Tutorial
    if (state.tutorialStep < 2) {
      const player = state.actors.find((a) => a.isPlayer && a.alive);
      if (player) {
        this.drawVisualTutorial(ctx, player, ts, state.time, state.tutorialStep);
      }
    }

    // 8. Floating Score Popups
    ctx.textAlign = 'center';
    ctx.font = `900 ${Math.max(12, Math.floor(ts * 0.36))}px system-ui, sans-serif`;
    for (const pop of state.popups) {
      const alpha = Math.max(0, 1 - pop.age / pop.maxAge);
      ctx.globalAlpha = alpha;
      const sx = pop.x * ts;
      const sy = (pop.y - pop.age * 0.95) * ts;
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 3;
      ctx.strokeText(pop.text, sx, sy);
      ctx.fillStyle = pop.color;
      ctx.fillText(pop.text, sx, sy);
    }
    ctx.globalAlpha = 1;

    ctx.restore();
  }

  private drawFloorDetail(
    ctx: CanvasRenderingContext2D,
    px: number,
    py: number,
    ts: number,
    c: number,
    r: number,
    map: ActiveMapTheme,
    time: number
  ): void {
    if (map === 'MEADOW' && (c * 7 + r * 13) % 5 === 0) {
      ctx.fillStyle = 'rgba(22, 101, 52, 0.25)';
      ctx.fillRect(px + ts * 0.25, py + ts * 0.65, 2, 5);
      ctx.fillRect(px + ts * 0.34, py + ts * 0.6, 2, 6);
    } else if (map === 'ICE') {
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(px + ts * 0.18, py + ts * 0.28);
      ctx.lineTo(px + ts * 0.42, py + ts * 0.14);
      ctx.stroke();
    } else if (map === 'VOLCANO' && (c * 3 + r * 5) % 4 === 0) {
      const glow = 0.28 + Math.sin(time * 3 + c + r) * 0.15;
      ctx.strokeStyle = `rgba(249, 115, 22, ${glow})`;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(px + ts * 0.2, py + ts * 0.7);
      ctx.lineTo(px + ts * 0.52, py + ts * 0.48);
      ctx.lineTo(px + ts * 0.78, py + ts * 0.62);
      ctx.stroke();
    } else if (map === 'CYBER') {
      ctx.strokeStyle = 'rgba(34, 211, 238, 0.14)';
      ctx.lineWidth = 1;
      ctx.strokeRect(px + 1, py + 1, ts - 2, ts - 2);
    }
  }

  private drawSolidBlock(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    ts: number,
    pal: BiomePalette,
    map: ActiveMapTheme
  ): void {
    const pad = 1;
    // Soft ground drop shadow
    ctx.fillStyle = 'rgba(0, 0, 0, 0.25)';
    this.roundRect(ctx, x + pad + 2, y + pad + 4, ts - pad * 2, ts - pad * 2, 5);
    ctx.fill();

    ctx.fillStyle = pal.solidBase;
    this.roundRect(ctx, x + pad, y + pad, ts - pad * 2, ts - pad * 2, 5);
    ctx.fill();

    // Beveled top cap
    ctx.fillStyle = pal.solidTop;
    this.roundRect(ctx, x + pad + 2, y + pad + 2, ts - pad * 2 - 4, ts * 0.72, 4);
    ctx.fill();

    // Top highlight accent
    ctx.fillStyle = pal.solidHighlight;
    if (map === 'CYBER') {
      ctx.strokeStyle = pal.solidHighlight;
      ctx.lineWidth = 1.5;
      ctx.strokeRect(x + 5, y + 5, ts - 10, ts * 0.56);
    } else {
      ctx.fillRect(x + 5, y + 4, ts - 10, 3);
    }
  }

  private drawCrate(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    ts: number,
    pal: BiomePalette,
    map: ActiveMapTheme
  ): void {
    const pad = 2;
    ctx.fillStyle = 'rgba(0, 0, 0, 0.22)';
    this.roundRect(ctx, x + pad + 1, y + pad + 3, ts - pad * 2, ts - pad * 2, 6);
    ctx.fill();

    ctx.fillStyle = pal.crateOuter;
    this.roundRect(ctx, x + pad, y + pad, ts - pad * 2, ts - pad * 2, 6);
    ctx.fill();

    ctx.fillStyle = pal.crateInner;
    this.roundRect(ctx, x + pad + 3, y + pad + 3, ts - pad * 2 - 6, ts - pad * 2 - 8, 4);
    ctx.fill();

    // Cross slats / neon frame
    ctx.strokeStyle = pal.crateTrim;
    ctx.lineWidth = Math.max(2, ts * 0.065);
    ctx.beginPath();
    if (map === 'CYBER') {
      ctx.strokeRect(x + 7, y + 7, ts - 14, ts - 16);
    } else {
      ctx.moveTo(x + 6, y + 6);
      ctx.lineTo(x + ts - 6, y + ts - 8);
      ctx.moveTo(x + ts - 6, y + 6);
      ctx.lineTo(x + 6, y + ts - 8);
      ctx.stroke();
    }
  }

  private drawBoostPad(ctx: CanvasRenderingContext2D, bp: BoostPad, ts: number, time: number): void {
    const cx = (bp.col + 0.5) * ts;
    const cy = (bp.row + 0.5) * ts;
    const ang = Math.atan2(bp.dirY, bp.dirX);
    const pulse = (time * 3) % 1;

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(ang);
    ctx.fillStyle = 'rgba(6, 182, 212, 0.26)';
    this.roundRect(ctx, -ts * 0.4, -ts * 0.4, ts * 0.8, ts * 0.8, 6);
    ctx.fill();

    ctx.strokeStyle = '#22d3ee';
    ctx.lineWidth = 2.5;
    for (let i = -1; i <= 1; i++) {
      const ox = (i * 0.22 + (pulse - 0.5) * 0.2) * ts;
      ctx.beginPath();
      ctx.moveTo(ox - ts * 0.1, -ts * 0.18);
      ctx.lineTo(ox + ts * 0.08, 0);
      ctx.lineTo(ox - ts * 0.1, ts * 0.18);
      ctx.stroke();
    }
    ctx.restore();
  }

  private drawPortalPad(ctx: CanvasRenderingContext2D, portal: PortalPad, ts: number, time: number): void {
    const cx = (portal.col + 0.5) * ts;
    const cy = (portal.row + 0.5) * ts;
    const r = ts * 0.36;

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(time * 3.2);
    ctx.strokeStyle = portal.color;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 1.5);
    ctx.stroke();

    ctx.fillStyle = 'rgba(56, 189, 248, 0.28)';
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.72, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(0, 0, r * (0.24 + Math.sin(time * 8) * 0.07), 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  private drawLavaVent(ctx: CanvasRenderingContext2D, vent: LavaVent, ts: number, time: number): void {
    const cx = (vent.col + 0.5) * ts;
    const cy = (vent.row + 0.5) * ts;
    const r = ts * 0.36;

    // Scorched dark crater
    ctx.fillStyle = '#1c1917';
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();

    if (vent.erupting) {
      ctx.fillStyle = '#fb923c';
      ctx.beginPath();
      ctx.arc(cx, cy, r * (0.95 + Math.sin(time * 24) * 0.12), 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fef08a';
      ctx.beginPath();
      ctx.arc(cx, cy, r * 0.55, 0, Math.PI * 2);
      ctx.fill();
    } else if (vent.timer <= vent.warnDuration) {
      // Bright telegraph warning ring before eruption
      const warnRatio = 1 - vent.timer / vent.warnDuration;
      ctx.strokeStyle = `rgba(251, 146, 60, ${0.45 + warnRatio * 0.55})`;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(cx, cy, r * (0.45 + warnRatio * 0.65), 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = `rgba(239, 68, 68, ${0.35 + warnRatio * 0.45})`;
      ctx.beginPath();
      ctx.arc(cx, cy, r * 0.42, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = 'rgba(234, 88, 12, 0.35)';
      ctx.beginPath();
      ctx.arc(cx, cy, r * 0.45, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  private drawPowerUp(ctx: CanvasRenderingContext2D, pu: PowerUpItem, ts: number, time: number): void {
    const cx = (pu.col + 0.5) * ts;
    const bob = Math.sin(time * 5.2 + pu.id) * (ts * 0.09);
    const cy = (pu.row + 0.5) * ts + bob;
    const r = ts * 0.35;

    const colors: Record<PowerUpItem['kind'], { bg: string; icon: string }> = {
      BOMB: { bg: '#2563eb', icon: '+B' },
      FLAME: { bg: '#ea580c', icon: '+F' },
      SPEED: { bg: '#eab308', icon: '⚡' },
      SHIELD: { bg: '#06b6d4', icon: '🛡' },
    };
    const spec = colors[pu.kind];

    // Pulsing halo
    const halo = 1.15 + Math.sin(time * 7 + pu.id) * 0.1;
    ctx.fillStyle = 'rgba(255,255,255,0.26)';
    ctx.beginPath();
    ctx.arc(cx, cy, r * halo, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = spec.bg;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#ffffff';
    ctx.stroke();

    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `900 ${Math.floor(ts * 0.34)}px system-ui, sans-serif`;
    ctx.fillText(spec.icon, cx, cy + 1);
  }

  private drawBomb(ctx: CanvasRenderingContext2D, b: Bomb, ts: number, time: number): void {
    const cx = (b.col + 0.5) * ts;
    const cy = (b.row + 0.52) * ts;
    const urgency = 1 - b.fuse / b.maxFuse;
    const pulse = 1 + Math.sin(time * (10 + urgency * 20)) * (0.07 + urgency * 0.09);
    const r = ts * 0.34 * pulse;

    // Shadow
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath();
    ctx.ellipse(cx, cy + r * 0.72, r * 0.92, r * 0.4, 0, 0, Math.PI * 2);
    ctx.fill();

    // 3D Shaded Bomb sphere
    const flashRed = urgency > 0.68 && Math.floor(time * 18) % 2 === 0;
    const grad = ctx.createRadialGradient(cx - r * 0.32, cy - r * 0.32, r * 0.12, cx, cy, r);
    grad.addColorStop(0, flashRed ? '#fca5a5' : '#475569');
    grad.addColorStop(0.55, flashRed ? '#ef4444' : '#1e293b');
    grad.addColorStop(1, flashRed ? '#991b1b' : '#020617');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#0f172a';
    ctx.stroke();

    // Fuse cap + sparkling curved wick
    ctx.fillStyle = '#94a3b8';
    ctx.fillRect(cx - r * 0.22, cy - r * 1.05, r * 0.44, r * 0.24);

    ctx.strokeStyle = '#fde68a';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(cx + r * 0.12, cy - r * 0.92);
    ctx.quadraticCurveTo(cx + r * 0.65, cy - r * 1.32, cx + r * 0.92, cy - r * 0.98);
    ctx.stroke();

    ctx.fillStyle = Math.floor(time * 26) % 2 === 0 ? '#fef08a' : '#f97316';
    ctx.beginPath();
    ctx.arc(cx + r * 0.92, cy - r * 0.98, ts * (0.1 + urgency * 0.04), 0, Math.PI * 2);
    ctx.fill();
  }

  private drawFlame(ctx: CanvasRenderingContext2D, fl: FlameCell, ts: number): void {
    const px = fl.col * ts;
    const py = fl.row * ts;
    const ratio = fl.timer / fl.maxTimer;
    const scale = 0.58 + Math.sin(ratio * Math.PI * 0.75) * 0.45;
    const pad = ((1 - scale) * ts) / 2;

    ctx.fillStyle = `rgba(234, 88, 12, ${Math.min(1, ratio * 1.5)})`;
    this.roundRect(ctx, px + pad, py + pad, ts - pad * 2, ts - pad * 2, 9);
    ctx.fill();

    const innerPad = pad + ts * 0.16;
    ctx.fillStyle = `rgba(254, 240, 138, ${Math.min(1, ratio * 1.7)})`;
    this.roundRect(ctx, px + innerPad, py + innerPad, ts - innerPad * 2, ts - innerPad * 2, 6);
    ctx.fill();
  }

  /**
   * Upgraded Chibi Character Renderer:
   * - Squash & stretch + hopZ spring motion
   * - Smoothly interpolated head/eye facing + swaying scarf tail
   * - Swinging Chibi arms, bouncy boots, glossy radial-gradient helmet, visor band,
   *   ear-pods, dual-catchlight anime eyes, rosy cheeks, and expressive smile.
   */
  private drawChibiActor(ctx: CanvasRenderingContext2D, a: Actor, ts: number, time: number): void {
    const cx = a.x * ts;
    const cy = a.y * ts;
    const speedMag = Math.hypot(a.vx, a.vy);
    const moveBlend = Math.min(1, speedMag / Math.max(0.5, a.speed * 0.6));

    const walkSin = Math.sin(a.walkPhase);
    const bounce =
      moveBlend * Math.abs(walkSin) * (ts * 0.13) +
      (1 - moveBlend) * Math.sin(time * 3.8 + a.id) * (ts * 0.035) +
      a.hopZ * ts;
    const footSwing = moveBlend * walkSin * (ts * 0.13);
    const armSwing = -footSwing * 0.9;
    const tilt = moveBlend * Math.sin(a.walkPhase) * 0.065;

    ctx.save();
    if (a.invulnTimer > 0 && Math.floor(time * 16) % 2 === 0) {
      ctx.globalAlpha = 0.52;
    }

    // Contact shadow shrinks slightly during jump/bounce
    const shadowScale = Math.max(0.65, 1 - bounce / (ts * 0.9));
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath();
    ctx.ellipse(cx, cy + ts * 0.35, ts * 0.36 * shadowScale, ts * 0.14 * shadowScale, 0, 0, Math.PI * 2);
    ctx.fill();

    // Player golden ground ring
    if (a.isPlayer) {
      ctx.strokeStyle = '#fef08a';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.ellipse(cx, cy + ts * 0.34, ts * 0.44, ts * 0.19, 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Apply squash/stretch + subtle running tilt anchored at feet
    ctx.translate(cx, cy + ts * 0.32);
    ctx.rotate(tilt);
    ctx.scale(a.squashX, a.squashY);
    ctx.translate(0, -ts * 0.32 - bounce);

    // 1. Swaying Scarf / Cape Tail behind body
    const scarfWag = Math.sin(a.scarfPhase) * (ts * 0.09);
    const scarfDirX = -a.renderFacingX * (ts * 0.26);
    ctx.fillStyle = a.accentColor;
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(0, ts * 0.02);
    ctx.quadraticCurveTo(
      scarfDirX * 0.7,
      ts * 0.14 + scarfWag,
      scarfDirX - a.renderFacingX * ts * 0.12,
      ts * 0.24 + scarfWag * 1.3
    );
    ctx.lineTo(scarfDirX * 0.3, ts * 0.22);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // 2. Bouncy Chibi Boots
    ctx.fillStyle = '#1e293b';
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.ellipse(-ts * 0.14, ts * 0.27 - Math.max(0, footSwing), ts * 0.125, ts * 0.092, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(ts * 0.14, ts * 0.27 - Math.max(0, -footSwing), ts * 0.125, ts * 0.092, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // 3. Swinging Chibi Arms (mittens)
    ctx.fillStyle = a.suitColor;
    ctx.beginPath();
    ctx.arc(-ts * 0.27, ts * 0.08 + armSwing, ts * 0.085, 0, Math.PI * 2);
    ctx.arc(ts * 0.27, ts * 0.08 - armSwing, ts * 0.085, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // 4. Compact Chibi Torso + Scarf Collar
    const bodyY = ts * 0.07;
    ctx.fillStyle = a.suitColor;
    ctx.beginPath();
    ctx.ellipse(0, bodyY, ts * 0.24, ts * 0.21, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#0f172a';
    ctx.stroke();

    // Belt + Golden Buckle
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(-ts * 0.21, bodyY + ts * 0.05, ts * 0.42, ts * 0.07);
    ctx.fillStyle = a.accentColor;
    ctx.fillRect(-ts * 0.08, bodyY + ts * 0.04, ts * 0.16, ts * 0.09);

    // 5. Oversized Chibi Head & Glossy Helmet
    const headY = -ts * 0.23;
    const headR = ts * 0.345;

    // Helmet Ear-Pods
    ctx.fillStyle = a.accentColor;
    ctx.beginPath();
    ctx.arc(-headR * 0.98, headY + ts * 0.03, ts * 0.09, 0, Math.PI * 2);
    ctx.arc(headR * 0.98, headY + ts * 0.03, ts * 0.09, 0, Math.PI * 2);
    ctx.fill();
    ctx.lineWidth = 1.8;
    ctx.strokeStyle = '#0f172a';
    ctx.stroke();

    // Glossy Radial-Gradient Helmet Dome
    const hGrad = ctx.createRadialGradient(-headR * 0.32, headY - headR * 0.38, headR * 0.1, 0, headY, headR);
    hGrad.addColorStop(0, '#ffffff');
    hGrad.addColorStop(0.24, a.suitColor);
    hGrad.addColorStop(0.75, a.helmetColor);
    hGrad.addColorStop(1, '#0f172a');
    ctx.fillStyle = hGrad;
    ctx.beginPath();
    ctx.arc(0, headY, headR, 0, Math.PI * 2);
    ctx.fill();
    ctx.lineWidth = 2.2;
    ctx.strokeStyle = '#0f172a';
    ctx.stroke();

    // Cute Curved Specular Highlight on Helmet
    ctx.fillStyle = 'rgba(255,255,255,0.45)';
    ctx.beginPath();
    ctx.ellipse(-headR * 0.36, headY - headR * 0.48, headR * 0.26, headR * 0.12, -0.45, 0, Math.PI * 2);
    ctx.fill();

    // Face Opening (tracks smooth renderFacing)
    const fx = a.renderFacingX * ts * 0.075;
    const fy = a.renderFacingY * ts * 0.035;
    ctx.fillStyle = '#ffe5cc';
    ctx.beginPath();
    ctx.ellipse(fx, headY + ts * 0.07 + fy * 0.5, headR * 0.75, headR * 0.56, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 1.4;
    ctx.stroke();

    // Rosy Cheeks
    ctx.fillStyle = 'rgba(244, 63, 94, 0.46)';
    ctx.beginPath();
    ctx.arc(-headR * 0.42 + fx, headY + ts * 0.13 + fy * 0.5, ts * 0.062, 0, Math.PI * 2);
    ctx.arc(headR * 0.42 + fx, headY + ts * 0.13 + fy * 0.5, ts * 0.062, 0, Math.PI * 2);
    ctx.fill();

    // Expressive Blinking Anime Eyes with Dual Catchlights
    const eyeScaleY = a.blinkTimer <= 0 ? 0.16 : 1;
    const eyeXOff = fx * 1.15;
    const eyeYOff = fy * 0.7;
    for (const sx of [-0.125, 0.125]) {
      const ex = sx * ts + eyeXOff;
      const ey = headY + ts * 0.045 + eyeYOff;
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.ellipse(ex, ey, ts * 0.056, ts * 0.082 * eyeScaleY, 0, 0, Math.PI * 2);
      ctx.fill();
      if (eyeScaleY > 0.5) {
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(ex - ts * 0.018, ey - ts * 0.024, ts * 0.024, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.arc(ex + ts * 0.018, ey + ts * 0.025, ts * 0.012, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Cute Expressive Smile (or determined grin for rivals)
    ctx.strokeStyle = '#7c2d12';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    if (a.isPlayer) {
      ctx.arc(fx, headY + ts * 0.135 + eyeYOff, ts * 0.055, 0.15, Math.PI - 0.15);
    } else {
      ctx.moveTo(fx - ts * 0.045, headY + ts * 0.155 + eyeYOff);
      ctx.lineTo(fx + ts * 0.045, headY + ts * 0.145 + eyeYOff);
    }
    ctx.stroke();

    // Springy Helmet Top Pom-Pom Crest
    const pomSway = -a.vx * (ts * 0.016) + Math.sin(a.scarfPhase) * (ts * 0.025);
    ctx.fillStyle = a.accentColor;
    ctx.beginPath();
    ctx.arc(pomSway, headY - headR * 0.96, ts * 0.115, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 1.7;
    ctx.stroke();

    // Shield Bubble Aura
    if (a.hasShield || a.invulnTimer > 0) {
      ctx.strokeStyle = a.hasShield ? '#38bdf8' : '#facc15';
      ctx.fillStyle = a.hasShield ? 'rgba(56, 189, 248, 0.18)' : 'rgba(250, 204, 21, 0.14)';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(0, -ts * 0.06, ts * 0.54, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    ctx.restore();
  }

  private drawVisualTutorial(
    ctx: CanvasRenderingContext2D,
    player: Actor,
    ts: number,
    time: number,
    step: number
  ): void {
    const cx = player.x * ts;
    const cy = player.y * ts;
    const pulse = Math.sin(time * 7) * 5;

    ctx.save();
    ctx.textAlign = 'center';
    ctx.font = `900 ${Math.max(11, Math.floor(ts * 0.3))}px system-ui, sans-serif`;

    if (step === 0) {
      ctx.fillStyle = '#fef08a';
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 3;
      const ax = cx + ts * 1.15 + pulse;
      ctx.beginPath();
      ctx.moveTo(ax + 12, cy);
      ctx.lineTo(ax - 4, cy - 10);
      ctx.lineTo(ax - 4, cy + 10);
      ctx.closePath();
      ctx.stroke();
      ctx.fill();

      ctx.strokeText(t('TUTORIAL_MOVE'), cx, cy - ts * 0.92);
      ctx.fillText(t('TUTORIAL_MOVE'), cx, cy - ts * 0.92);
    } else if (step === 1) {
      const by = cy - ts * 0.98 + pulse * 0.7;
      ctx.fillStyle = '#fb923c';
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 3;
      ctx.strokeText(`💣 ${t('TUTORIAL_BOMB')}`, cx, by);
      ctx.fillText(`💣 ${t('TUTORIAL_BOMB')}`, cx, by);
    }
    ctx.restore();
  }

  private roundRect(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    w: number,
    h: number,
    r: number
  ): void {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
  }
}
