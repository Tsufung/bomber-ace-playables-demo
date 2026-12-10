import { t } from '../i18n/strings';
import {
  Actor,
  Bomb,
  FlameCell,
  FloatingPopup,
  GRID_COLS,
  GRID_ROWS,
  Particle,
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
  time: number;
  tutorialStep: number; // 0 = show move hint, 1 = show bomb hint, 2 = done
  shakeX: number;
  shakeY: number;
}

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
    ctx.save();

    // Rich vibrant sky/meadow backdrop
    const bgGrad = ctx.createLinearGradient(0, 0, 0, h);
    bgGrad.addColorStop(0, '#1e3a5f');
    bgGrad.addColorStop(1, '#0f172a');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, w, h);

    ctx.translate(this.offsetX + state.shakeX, this.offsetY + state.shakeY);
    const ts = this.tileSize;
    const boardW = ts * GRID_COLS;
    const boardH = ts * GRID_ROWS;

    // Board outer frame shadow
    ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
    this.roundRect(ctx, -6, -2, boardW + 12, boardH + 12, 12);
    ctx.fill();

    // 1. Floor Tiles + Walls + Crates
    for (let r = 0; r < GRID_ROWS; r++) {
      for (let c = 0; c < GRID_COLS; c++) {
        const px = c * ts;
        const py = r * ts;
        const tile = state.grid[r][c];

        // Checkerboard lush grass turf
        ctx.fillStyle = (r + c) % 2 === 0 ? '#4ade80' : '#38c76c';
        ctx.fillRect(px, py, ts, ts);

        if (tile === TileType.SOLID) {
          this.drawSolidBlock(ctx, px, py, ts);
        } else if (tile === TileType.CRATE) {
          this.drawCrate(ctx, px, py, ts);
        }
      }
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

    // 5. Chibi Actors sorted by Y for crisp overlap
    const sortedActors = [...state.actors].filter((a) => a.alive).sort((a, b) => a.y - b.y);
    for (const actor of sortedActors) {
      this.drawChibiActor(ctx, actor, ts, state.time);
    }

    // 6. Particles
    for (const p of state.particles) {
      const alpha = Math.max(0, 1 - p.age / p.maxAge);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x * ts, p.y * ts, p.size * (ts / 40), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // 7. Visual 10-Second Onboarding Tutorial (no long text!)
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
      const sy = (pop.y - pop.age * 0.9) * ts;
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 3;
      ctx.strokeText(pop.text, sx, sy);
      ctx.fillStyle = pop.color;
      ctx.fillText(pop.text, sx, sy);
    }
    ctx.globalAlpha = 1;

    ctx.restore();
  }

  private drawSolidBlock(ctx: CanvasRenderingContext2D, x: number, y: number, ts: number): void {
    const pad = 1;
    ctx.fillStyle = '#334155';
    this.roundRect(ctx, x + pad, y + pad, ts - pad * 2, ts - pad * 2, 5);
    ctx.fill();

    // Beveled stone top
    ctx.fillStyle = '#64748b';
    this.roundRect(ctx, x + pad + 2, y + pad + 2, ts - pad * 2 - 4, ts * 0.72, 4);
    ctx.fill();

    // Top glossy highlight
    ctx.fillStyle = '#94a3b8';
    ctx.fillRect(x + 5, y + 4, ts - 10, 3);
  }

  private drawCrate(ctx: CanvasRenderingContext2D, x: number, y: number, ts: number): void {
    const pad = 2;
    ctx.fillStyle = '#92400e';
    this.roundRect(ctx, x + pad, y + pad, ts - pad * 2, ts - pad * 2, 6);
    ctx.fill();

    ctx.fillStyle = '#d97706';
    this.roundRect(ctx, x + pad + 3, y + pad + 3, ts - pad * 2 - 6, ts - pad * 2 - 8, 4);
    ctx.fill();

    // Cross wooden slats
    ctx.strokeStyle = '#78350f';
    ctx.lineWidth = Math.max(2, ts * 0.07);
    ctx.beginPath();
    ctx.moveTo(x + 6, y + 6);
    ctx.lineTo(x + ts - 6, y + ts - 8);
    ctx.moveTo(x + ts - 6, y + 6);
    ctx.lineTo(x + 6, y + ts - 8);
    ctx.stroke();
  }

  private drawPowerUp(ctx: CanvasRenderingContext2D, pu: PowerUpItem, ts: number, time: number): void {
    const cx = (pu.col + 0.5) * ts;
    const bob = Math.sin(time * 5 + pu.id) * (ts * 0.08);
    const cy = (pu.row + 0.5) * ts + bob;
    const r = ts * 0.36;

    // Glowing aura
    const colors: Record<PowerUpItem['kind'], { bg: string; icon: string }> = {
      BOMB: { bg: '#2563eb', icon: '+B' },
      FLAME: { bg: '#ea580c', icon: '+F' },
      SPEED: { bg: '#eab308', icon: '⚡' },
      SHIELD: { bg: '#06b6d4', icon: '🛡' },
    };
    const spec = colors[pu.kind];

    ctx.fillStyle = 'rgba(255,255,255,0.28)';
    ctx.beginPath();
    ctx.arc(cx, cy, r * 1.18, 0, Math.PI * 2);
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
    const pulse = 1 + Math.sin(time * (10 + urgency * 18)) * (0.08 + urgency * 0.08);
    const r = ts * 0.34 * pulse;

    // Shadow
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.beginPath();
    ctx.ellipse(cx, cy + r * 0.72, r * 0.9, r * 0.4, 0, 0, Math.PI * 2);
    ctx.fill();

    // Bomb sphere
    ctx.fillStyle = urgency > 0.7 && Math.floor(time * 16) % 2 === 0 ? '#ef4444' : '#1e293b';
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#0f172a';
    ctx.stroke();

    // Glossy highlight
    ctx.fillStyle = 'rgba(255,255,255,0.45)';
    ctx.beginPath();
    ctx.arc(cx - r * 0.3, cy - r * 0.3, r * 0.24, 0, Math.PI * 2);
    ctx.fill();

    // Fuse & sparkling tip
    ctx.strokeStyle = '#fde68a';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(cx + r * 0.2, cy - r * 0.8);
    ctx.quadraticCurveTo(cx + r * 0.65, cy - r * 1.25, cx + r * 0.9, cy - r * 0.95);
    ctx.stroke();

    ctx.fillStyle = Math.floor(time * 24) % 2 === 0 ? '#fef08a' : '#f97316';
    ctx.beginPath();
    ctx.arc(cx + r * 0.9, cy - r * 0.95, ts * 0.11, 0, Math.PI * 2);
    ctx.fill();
  }

  private drawFlame(ctx: CanvasRenderingContext2D, fl: FlameCell, ts: number): void {
    const px = fl.col * ts;
    const py = fl.row * ts;
    const ratio = fl.timer / fl.maxTimer;
    const scale = 0.6 + ratio * 0.42;
    const pad = ((1 - scale) * ts) / 2;

    ctx.fillStyle = `rgba(249, 115, 22, ${Math.min(1, ratio * 1.4)})`;
    this.roundRect(ctx, px + pad, py + pad, ts - pad * 2, ts - pad * 2, 8);
    ctx.fill();

    const innerPad = pad + ts * 0.16;
    ctx.fillStyle = `rgba(254, 240, 138, ${Math.min(1, ratio * 1.6)})`;
    this.roundRect(ctx, px + innerPad, py + innerPad, ts - innerPad * 2, ts - innerPad * 2, 6);
    ctx.fill();
  }

  /**
   * Draws adorable animated Chibi Bomber character (oversized helmet, rosy cheeks,
   * blinking eyes, bouncy walk cycle, and shield bubble).
   */
  private drawChibiActor(ctx: CanvasRenderingContext2D, a: Actor, ts: number, time: number): void {
    const cx = a.x * ts;
    const cy = a.y * ts;
    const moving = Math.hypot(a.vx, a.vy) > 0.2;
    const bounce = moving ? Math.abs(Math.sin(a.walkPhase)) * (ts * 0.12) : Math.sin(time * 3.5 + a.id) * (ts * 0.03);
    const footSwing = moving ? Math.sin(a.walkPhase) * (ts * 0.12) : 0;

    // Blinking invulnerability flash
    if (a.invulnTimer > 0 && Math.floor(time * 16) % 2 === 0) {
      ctx.globalAlpha = 0.55;
    }

    // Contact shadow
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.beginPath();
    ctx.ellipse(cx, cy + ts * 0.34, ts * 0.34, ts * 0.14, 0, 0, Math.PI * 2);
    ctx.fill();

    // Player ring indicator
    if (a.isPlayer) {
      ctx.strokeStyle = '#fef08a';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.ellipse(cx, cy + ts * 0.33, ts * 0.42, ts * 0.19, 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Cute Chibi Boots
    ctx.fillStyle = '#1e293b';
    ctx.beginPath();
    ctx.ellipse(cx - ts * 0.14, cy + ts * 0.28 - Math.max(0, footSwing), ts * 0.12, ts * 0.09, 0, 0, Math.PI * 2);
    ctx.ellipse(cx + ts * 0.14, cy + ts * 0.28 - Math.max(0, -footSwing), ts * 0.12, ts * 0.09, 0, 0, Math.PI * 2);
    ctx.fill();

    // Compact Chibi Torso
    const bodyY = cy + ts * 0.06 - bounce;
    ctx.fillStyle = a.suitColor;
    ctx.beginPath();
    ctx.ellipse(cx, bodyY, ts * 0.25, ts * 0.22, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#0f172a';
    ctx.stroke();

    // Belt buckle
    ctx.fillStyle = a.accentColor;
    ctx.fillRect(cx - ts * 0.09, bodyY + ts * 0.04, ts * 0.18, ts * 0.08);

    // Oversized Chibi Head & Helmet
    const headY = cy - ts * 0.24 - bounce;
    const headR = ts * 0.33;

    // Helmet dome
    ctx.fillStyle = a.helmetColor;
    ctx.beginPath();
    ctx.arc(cx, headY, headR, 0, Math.PI * 2);
    ctx.fill();
    ctx.lineWidth = 2.2;
    ctx.strokeStyle = '#0f172a';
    ctx.stroke();

    // Cute Face opening
    ctx.fillStyle = '#ffe4c4';
    ctx.beginPath();
    ctx.ellipse(cx + a.facingX * ts * 0.06, headY + ts * 0.06, headR * 0.74, headR * 0.56, 0, 0, Math.PI * 2);
    ctx.fill();

    // Rosy cheeks
    ctx.fillStyle = 'rgba(244, 63, 94, 0.45)';
    ctx.beginPath();
    ctx.arc(cx - headR * 0.42 + a.facingX * ts * 0.06, headY + ts * 0.12, ts * 0.06, 0, Math.PI * 2);
    ctx.arc(cx + headR * 0.42 + a.facingX * ts * 0.06, headY + ts * 0.12, ts * 0.06, 0, Math.PI * 2);
    ctx.fill();

    // Blinking Anime Eyes
    const eyeScaleY = a.blinkTimer <= 0 ? 0.18 : 1;
    const eyeOffsetX = a.facingX * ts * 0.08;
    const eyeOffsetY = a.facingY * ts * 0.03;
    ctx.fillStyle = '#0f172a';
    for (const sx of [-0.12, 0.12]) {
      ctx.beginPath();
      ctx.ellipse(
        cx + sx * ts + eyeOffsetX,
        headY + ts * 0.04 + eyeOffsetY,
        ts * 0.052,
        ts * 0.075 * eyeScaleY,
        0,
        0,
        Math.PI * 2
      );
      ctx.fill();
      if (eyeScaleY > 0.5) {
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(cx + sx * ts + eyeOffsetX - 1, headY + ts * 0.02 + eyeOffsetY, ts * 0.02, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#0f172a';
      }
    }

    // Helmet Top Crest / Pom-Pom Antenna
    ctx.fillStyle = a.accentColor;
    ctx.beginPath();
    ctx.arc(cx, headY - headR * 0.95, ts * 0.11, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 1.6;
    ctx.stroke();

    // Shield Bubble Aura
    if (a.hasShield || a.invulnTimer > 0) {
      ctx.strokeStyle = a.hasShield ? '#38bdf8' : '#facc15';
      ctx.fillStyle = a.hasShield ? 'rgba(56, 189, 248, 0.18)' : 'rgba(250, 204, 21, 0.16)';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(cx, cy - ts * 0.06, ts * 0.52, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    ctx.globalAlpha = 1;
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
      // Visual directional arrow pointing right/down to invite immediate movement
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

      ctx.strokeText(t('TUTORIAL_MOVE'), cx, cy - ts * 0.85);
      ctx.fillText(t('TUTORIAL_MOVE'), cx, cy - ts * 0.85);
    } else if (step === 1) {
      // Bouncing bomb icon above player inviting first bomb drop!
      const by = cy - ts * 0.95 + pulse * 0.7;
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
