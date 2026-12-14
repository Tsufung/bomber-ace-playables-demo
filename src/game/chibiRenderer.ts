import { t } from '../i18n/strings';
import { BomberPixelFxOverlay } from './pixelFxOverlay';
import {
  ActiveMapTheme,
  Actor,
  BOMB_STYLES,
  BlackHoleExit,
  Bomb,
  BoostPad,
  DebrisShard,
  FlameCell,
  FloatingPopup,
  LaserTrap,
  LavaVent,
  MagnetPad,
  Particle,
  PortalPad,
  PowerUpItem,
  ShockwaveRing,
  TileType,
} from './types';

export interface RenderContextState {
  cols: number;
  rows: number;
  grid: TileType[][];
  fogGrid: number[][] | null;
  actors: Actor[];
  bombs: Bomb[];
  flames: FlameCell[];
  powerUps: PowerUpItem[];
  particles: Particle[];
  shockwaves: ShockwaveRing[];
  debris: DebrisShard[];
  popups: FloatingPopup[];
  lavaVents: LavaVent[];
  portals: PortalPad[];
  boostPads: BoostPad[];
  magnetPads: MagnetPad[];
  laserTraps: LaserTrap[];
  blackHole: BlackHoleExit | null;
  useCamera: boolean;
  cameraX: number;
  cameraY: number;
  activeMap: ActiveMapTheme;
  time: number;
  tutorialStep: number;
  shakeX: number;
  shakeY: number;
  pixelFx?: BomberPixelFxOverlay;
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
  fogTint: string;
}

const BIOME_PALETTES: Record<ActiveMapTheme, BiomePalette> = {
  MEADOW: {
    bgTop: '#14532d',
    bgBot: '#052e16',
    floorA: '#4ade80',
    floorB: '#22c55e',
    solidBase: '#334155',
    solidTop: '#64748b',
    solidHighlight: '#86efac',
    crateOuter: '#78350f',
    crateInner: '#d97706',
    crateTrim: '#92400e',
    fogTint: 'rgba(6, 28, 16, ',
  },
  DESERT: {
    bgTop: '#92400e',
    bgBot: '#451a03',
    floorA: '#fde68a',
    floorB: '#fcd34d',
    solidBase: '#9a3412',
    solidTop: '#d97706',
    solidHighlight: '#fef3c7',
    crateOuter: '#7c2d12',
    crateInner: '#b45309',
    crateTrim: '#fef08a',
    fogTint: 'rgba(42, 22, 6, ',
  },
  SNOW: {
    bgTop: '#0369a1',
    bgBot: '#0c4a6e',
    floorA: '#f0f9ff',
    floorB: '#bae6fd',
    solidBase: '#1d4ed8',
    solidTop: '#60a5fa',
    solidHighlight: '#ffffff',
    crateOuter: '#0369a1',
    crateInner: '#38bdf8',
    crateTrim: '#e0f2fe',
    fogTint: 'rgba(8, 24, 48, ',
  },
  WATER: {
    bgTop: '#0e7490',
    bgBot: '#083344',
    floorA: '#99f6e4',
    floorB: '#5eead4',
    solidBase: '#155e75',
    solidTop: '#0891b2',
    solidHighlight: '#ccfbf1',
    crateOuter: '#854d0e',
    crateInner: '#eab308',
    crateTrim: '#fef9c3',
    fogTint: 'rgba(4, 28, 38, ',
  },
  VOLCANO: {
    bgTop: '#450a0a',
    bgBot: '#1c1917',
    floorA: '#44403c',
    floorB: '#292524',
    solidBase: '#1c1917',
    solidTop: '#57534e',
    solidHighlight: '#f97316',
    crateOuter: '#7c2d12',
    crateInner: '#c2410c',
    crateTrim: '#fb923c',
    fogTint: 'rgba(24, 8, 6, ',
  },
  CYBER: {
    bgTop: '#0f172a',
    bgBot: '#020617',
    floorA: '#1e293b',
    floorB: '#0f172a',
    solidBase: '#020617',
    solidTop: '#334155',
    solidHighlight: '#00f5ff',
    crateOuter: '#4c1d95',
    crateInner: '#7c3aed',
    crateTrim: '#00f5ff',
    fogTint: 'rgba(4, 6, 22, ',
  },
};

export class ChibiRenderer {
  public tileSize = 40;
  public offsetX = 0;
  public offsetY = 0;
  public viewClipX = 0;
  public viewClipY = 0;
  public viewClipW = 400;
  public viewClipH = 400;

  public computeLayout(
    canvasW: number,
    canvasH: number,
    isPortrait: boolean,
    cols = 13,
    rows = 11,
    useCamera = false
  ): void {
    const padTop = isPortrait ? 64 : 62;
    const padBottom = isPortrait ? 204 : 26; // Extra ergonomic room for lifted mobile D-Pad!
    const padSide = isPortrait ? 8 : 118;

    const availW = Math.max(180, canvasW - padSide * 2);
    const availH = Math.max(160, canvasH - padTop - padBottom);

    this.viewClipX = padSide;
    this.viewClipY = padTop;
    this.viewClipW = availW;
    this.viewClipH = availH;

    const fitTile = Math.floor(Math.min(availW / cols, availH / rows));
    // In open Story Campaign mode, zoom comfortably so mobile players see every tile crisply!
    this.tileSize = useCamera ? Math.max(fitTile, isPortrait ? 40 : 48) : fitTile;

    const boardW = this.tileSize * cols;
    const boardH = this.tileSize * rows;

    this.offsetX = Math.floor((canvasW - boardW) / 2);
    this.offsetY = Math.floor(padTop + (availH - boardH) / 2);
  }

  public render(ctx: CanvasRenderingContext2D, w: number, h: number, state: RenderContextState): void {
    const pal = BIOME_PALETTES[state.activeMap] ?? BIOME_PALETTES.MEADOW;
    ctx.save();

    const bgGrad = ctx.createLinearGradient(0, 0, 0, h);
    bgGrad.addColorStop(0, pal.bgTop);
    bgGrad.addColorStop(1, pal.bgBot);
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, w, h);

    const ts = this.tileSize;
    const boardW = ts * state.cols;
    const boardH = ts * state.rows;

    let translateX = this.offsetX;
    let translateY = this.offsetY;

    if (state.useCamera) {
      // Clip cleanly to play viewport & follow player smoothly
      ctx.beginPath();
      this.roundRect(ctx, this.viewClipX, this.viewClipY, this.viewClipW, this.viewClipH, 12);
      ctx.clip();

      const camCenterX = this.viewClipX + this.viewClipW / 2;
      const camCenterY = this.viewClipY + this.viewClipH / 2;
      let tx = camCenterX - state.cameraX * ts;
      let ty = camCenterY - state.cameraY * ts;

      if (boardW <= this.viewClipW) {
        tx = this.viewClipX + (this.viewClipW - boardW) / 2;
      } else {
        tx = Math.min(this.viewClipX, Math.max(this.viewClipX + this.viewClipW - boardW, tx));
      }
      if (boardH <= this.viewClipH) {
        ty = this.viewClipY + (this.viewClipH - boardH) / 2;
      } else {
        ty = Math.min(this.viewClipY, Math.max(this.viewClipY + this.viewClipH - boardH, ty));
      }
      translateX = Math.floor(tx);
      translateY = Math.floor(ty);
    }

    ctx.translate(translateX + state.shakeX, translateY + state.shakeY);

    ctx.fillStyle = 'rgba(0, 0, 0, 0.42)';
    this.roundRect(ctx, -7, -3, boardW + 14, boardH + 14, 14);
    ctx.fill();

    // 1. Floor Tiles + 5 Natural Elements (Earth, Water, Stone, Wind, Fire) + Crates
    for (let r = 0; r < state.rows; r++) {
      for (let c = 0; c < state.cols; c++) {
        const px = c * ts;
        const py = r * ts;
        const tile = state.grid[r][c];

        ctx.fillStyle = (r + c) % 2 === 0 ? pal.floorA : pal.floorB;
        ctx.fillRect(px, py, ts, ts);

        if (tile === TileType.EMPTY) {
          this.drawFloorDetail(ctx, px, py, ts, c, r, state.activeMap, state.time);
        } else if (tile === TileType.WATER) {
          this.drawWaterTile(ctx, px, py, ts, c, r, state.time);
        } else if (tile === TileType.TALL_GRASS) {
          this.drawTallGrassTile(ctx, px, py, ts, c, r, state.time);
        } else if (tile === TileType.ICE_PATCH) {
          this.drawIcePatchTile(ctx, px, py, ts);
        } else if (tile === TileType.CRUMBLE) {
          this.drawCrumbleTile(ctx, px, py, ts);
        } else if (tile === TileType.SOLID) {
          this.drawSolidBlock(ctx, px, py, ts, pal, state.activeMap);
        } else if (tile === TileType.CRATE) {
          this.drawCrate(ctx, px, py, ts, pal, state.activeMap);
        } else if (tile === TileType.TNT) {
          this.drawTntBarrel(ctx, px, py, ts, state.time);
        }
      }
    }

    // 1b. Special Map Mechanics + Story Black Hole Portal
    for (const bp of state.boostPads) this.drawBoostPad(ctx, bp, ts, state.time);
    for (const mp of state.magnetPads) this.drawMagnetPad(ctx, mp, ts, state.time);
    for (const portal of state.portals) this.drawPortalPad(ctx, portal, ts, state.time);
    for (const vent of state.lavaVents) this.drawLavaVent(ctx, vent, ts, state.time);
    for (const laser of state.laserTraps) this.drawLaserTrap(ctx, laser, ts, state.time);
    if (state.blackHole) this.drawBlackHole(ctx, state.blackHole, ts, state.time);

    // 2. Power-Ups (hidden inside unexplored fog!)
    const fog = state.fogGrid;
    for (const pu of state.powerUps) {
      if (fog && (fog[pu.row]?.[pu.col] ?? 0) < 1) continue;
      this.drawPowerUp(ctx, pu, ts, state.time);
    }

    // 3. Bombs (visible only in active vision or explored tiles)
    for (const b of state.bombs) {
      if (fog && (fog[b.row]?.[b.col] ?? 0) < 2) continue;
      this.drawBomb(ctx, b, ts, state.time);
    }

    // 4. Elemental Explosions (Water streams, Fire tongues, Lightning bolts, Bubbles, Slime, Galaxy!)
    for (const fl of state.flames) {
      if (fog && (fog[fl.row]?.[fl.col] ?? 0) < 1) continue;
      this.drawFlame(ctx, fl, ts, state.time);
    }

    // 5. Chibi Actors sorted by Y (Bots hidden inside Fog of War until player approaches!)
    const sortedActors = [...state.actors].filter((a) => a.alive).sort((a, b) => a.y - b.y);
    for (const actor of sortedActors) {
      if (!actor.isPlayer && fog) {
        const ac = Math.floor(actor.x);
        const ar = Math.floor(actor.y);
        if ((fog[ar]?.[ac] ?? 0) < 2) continue;
      }
      this.drawChibiActor(ctx, actor, ts, state.time);
    }

    // 5c. Fog of War Mist Overlay (Story Campaign)
    if (fog) {
      this.drawFogOfWar(ctx, fog, state.cols, state.rows, ts, pal, state.time);
    }

    // 5b. Compass Arrow around Player guiding toward Unlocked Black Hole!
    if (state.blackHole && state.blackHole.unlocked) {
      const player = state.actors.find((a) => a.isPlayer && a.alive);
      if (player) {
        this.drawBlackHoleCompass(ctx, player, state.blackHole, ts, state.time);
      }
    }

    // 6. Shockwave Rings + Flying Debris Shards + Particles
    for (const sw of state.shockwaves) {
      const ratio = sw.age / sw.maxAge;
      const rad = (0.35 + ratio * sw.maxRadius) * ts;
      ctx.globalAlpha = Math.max(0, (1 - ratio) * 0.85);
      ctx.strokeStyle = sw.color;
      ctx.lineWidth = Math.max(1.5, (1 - ratio) * 6);
      ctx.beginPath();
      ctx.arc(sw.x * ts, sw.y * ts, rad, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;

    for (const d of state.debris) {
      const alpha = Math.max(0, 1 - d.age / d.maxAge);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(d.x * ts, d.y * ts);
      ctx.rotate(d.rot);
      ctx.fillStyle = d.color;
      const s = d.size * (ts / 40);
      ctx.fillRect(-s * 0.5, -s * 0.35, s, s * 0.7);
      ctx.restore();
    }

    for (const p of state.particles) {
      const alpha = Math.max(0, 1 - p.age / p.maxAge);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x * ts, p.y * ts, p.size * (ts / 40) * (0.4 + 0.6 * alpha), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // 6.5 Authentic PixelFX Software Pixel-Art VFX Layer
    state.pixelFx?.render(ctx, ts);

    // 7. Visual Tutorial
    if (state.tutorialStep < 2) {
      const player = state.actors.find((a) => a.isPlayer && a.alive);
      if (player) this.drawVisualTutorial(ctx, player, ts, state.time, state.tutorialStep);
    }

    // 8. Floating Popups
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
    const hash = (c * 17 + r * 31) % 12;
    if (map === 'MEADOW') {
      // Lush meadow blades & tiny daisies
      if (hash < 4) {
        ctx.fillStyle = 'rgba(21, 128, 61, 0.4)';
        ctx.fillRect(px + ts * 0.22, py + ts * 0.62, 2.5, 6);
        ctx.fillRect(px + ts * 0.34, py + ts * 0.56, 2.5, 8);
        ctx.fillRect(px + ts * 0.46, py + ts * 0.64, 2, 5);
      } else if (hash === 7) {
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(px + ts * 0.68, py + ts * 0.34, 3, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#facc15';
        ctx.beginPath();
        ctx.arc(px + ts * 0.68, py + ts * 0.34, 1.4, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (map === 'DESERT') {
      // Golden desert sand dune ripples & tiny pebbles
      ctx.strokeStyle = 'rgba(180, 83, 9, 0.25)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(px + ts * 0.12, py + ts * 0.45);
      ctx.quadraticCurveTo(px + ts * 0.5, py + ts * 0.32, px + ts * 0.88, py + ts * 0.45);
      ctx.stroke();
      if (hash === 3) {
        ctx.fillStyle = 'rgba(146, 64, 14, 0.35)';
        ctx.beginPath();
        ctx.arc(px + ts * 0.3, py + ts * 0.72, 2.4, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (map === 'SNOW') {
      // Crisp snow sparkles & frost glints
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.72)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(px + ts * 0.16, py + ts * 0.28);
      ctx.lineTo(px + ts * 0.42, py + ts * 0.14);
      ctx.stroke();
      if (hash < 3) {
        const tw = 0.45 + Math.sin(time * 4 + c + r) * 0.4;
        ctx.fillStyle = `rgba(255, 255, 255, ${tw})`;
        ctx.beginPath();
        ctx.arc(px + ts * 0.72, py + ts * 0.66, 2.2, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (map === 'WATER') {
      // Sunlit tropical coral lagoon shimmer
      const wave = Math.sin(time * 3.5 + c + r) * 2;
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.45)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(px + ts * 0.2 + wave, py + ts * 0.5);
      ctx.quadraticCurveTo(px + ts * 0.5 + wave, py + ts * 0.38, px + ts * 0.8 + wave, py + ts * 0.5);
      ctx.stroke();
    } else if (map === 'VOLCANO' && hash < 4) {
      const glow = 0.3 + Math.sin(time * 3.2 + c + r) * 0.18;
      ctx.strokeStyle = `rgba(249, 115, 22, ${glow})`;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(px + ts * 0.18, py + ts * 0.72);
      ctx.lineTo(px + ts * 0.52, py + ts * 0.46);
      ctx.lineTo(px + ts * 0.82, py + ts * 0.6);
      ctx.stroke();
    } else if (map === 'CYBER') {
      ctx.strokeStyle = 'rgba(0, 245, 255, 0.16)';
      ctx.lineWidth = 1;
      ctx.strokeRect(px + 1, py + 1, ts - 2, ts - 2);
      if (hash === 2) {
        ctx.fillStyle = 'rgba(255, 42, 133, 0.26)';
        ctx.fillRect(px + ts * 0.42, py + ts * 0.42, ts * 0.16, ts * 0.16);
      }
    }
  }

  private drawFogOfWar(
    ctx: CanvasRenderingContext2D,
    fog: number[][],
    cols: number,
    rows: number,
    ts: number,
    pal: BiomePalette,
    time: number
  ): void {
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const level = fog[r]?.[c] ?? 0;
        if (level === 2) continue;
        const px = c * ts;
        const py = r * ts;
        if (level === 0) {
          // Dense mysterious unexplored mist
          ctx.fillStyle = `${pal.fogTint}0.93)`;
          ctx.fillRect(px, py, ts + 0.5, ts + 0.5);
          // Soft drifting cloud wisps
          const drift = Math.sin(time * 1.4 + c * 0.9 + r * 0.7) * (ts * 0.08);
          ctx.fillStyle = 'rgba(255, 255, 255, 0.055)';
          ctx.beginPath();
          ctx.arc(px + ts * 0.5 + drift, py + ts * 0.5, ts * 0.42, 0, Math.PI * 2);
          ctx.fill();
        } else if (level === 1) {
          // Explored twilight veil (layout remembered, enemies hidden)
          ctx.fillStyle = `${pal.fogTint}0.52)`;
          ctx.fillRect(px, py, ts + 0.5, ts + 0.5);
        }
      }
    }
  }

  private drawWaterTile(
    ctx: CanvasRenderingContext2D,
    px: number,
    py: number,
    ts: number,
    c: number,
    r: number,
    time: number
  ): void {
    // Natural Water stream (slows actors walking through!)
    ctx.fillStyle = '#0284c7';
    ctx.fillRect(px, py, ts, ts);
    ctx.fillStyle = 'rgba(56, 189, 248, 0.55)';
    ctx.fillRect(px + 2, py + 2, ts - 4, ts - 4);

    // Shimmering animated water waves
    const waveOff = Math.sin(time * 4 + c * 1.1 + r * 0.8) * (ts * 0.08);
    ctx.strokeStyle = 'rgba(224, 242, 254, 0.82)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(px + ts * 0.18 + waveOff, py + ts * 0.35);
    ctx.quadraticCurveTo(px + ts * 0.5 + waveOff, py + ts * 0.22, px + ts * 0.82 + waveOff, py + ts * 0.35);
    ctx.moveTo(px + ts * 0.22 - waveOff, py + ts * 0.7);
    ctx.quadraticCurveTo(px + ts * 0.5 - waveOff, py + ts * 0.58, px + ts * 0.78 - waveOff, py + ts * 0.7);
    ctx.stroke();
  }

  private drawTallGrassTile(
    ctx: CanvasRenderingContext2D,
    px: number,
    py: number,
    ts: number,
    c: number,
    r: number,
    time: number
  ): void {
    // Natural Earth foliage patches
    const sway = Math.sin(time * 3.2 + c + r) * 2.5;
    ctx.fillStyle = '#15803d';
    for (const ox of [0.22, 0.5, 0.76]) {
      ctx.beginPath();
      ctx.moveTo(px + ts * ox - 4, py + ts * 0.82);
      ctx.lineTo(px + ts * ox + sway, py + ts * 0.26);
      ctx.lineTo(px + ts * ox + 4, py + ts * 0.82);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillStyle = '#fef08a';
    ctx.beginPath();
    ctx.arc(px + ts * 0.5 + sway * 0.6, py + ts * 0.42, 2.2, 0, Math.PI * 2);
    ctx.fill();
  }

  private drawIcePatchTile(ctx: CanvasRenderingContext2D, px: number, py: number, ts: number): void {
    ctx.fillStyle = '#bae6fd';
    ctx.fillRect(px + 1, py + 1, ts - 2, ts - 2);
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(px + ts * 0.16, py + ts * 0.32);
    ctx.lineTo(px + ts * 0.46, py + ts * 0.14);
    ctx.moveTo(px + ts * 0.54, py + ts * 0.82);
    ctx.lineTo(px + ts * 0.84, py + ts * 0.58);
    ctx.stroke();
  }

  private drawCrumbleTile(ctx: CanvasRenderingContext2D, px: number, py: number, ts: number): void {
    ctx.fillStyle = 'rgba(255, 42, 133, 0.2)';
    ctx.fillRect(px + 2, py + 2, ts - 4, ts - 4);
    ctx.strokeStyle = '#ff7eb3';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(px + ts * 0.2, py + ts * 0.2);
    ctx.lineTo(px + ts * 0.5, py + ts * 0.48);
    ctx.lineTo(px + ts * 0.8, py + ts * 0.25);
    ctx.moveTo(px + ts * 0.5, py + ts * 0.48);
    ctx.lineTo(px + ts * 0.32, py + ts * 0.82);
    ctx.stroke();
  }

  private drawTntBarrel(ctx: CanvasRenderingContext2D, x: number, y: number, ts: number, time: number): void {
    const pad = 2;
    ctx.fillStyle = '#7f1d1d';
    this.roundRect(ctx, x + pad, y + pad, ts - pad * 2, ts - pad * 2, 6);
    ctx.fill();

    ctx.fillStyle = Math.floor(time * 4) % 2 === 0 ? '#dc2626' : '#ef4444';
    this.roundRect(ctx, x + pad + 2, y + pad + 2, ts - pad * 2 - 4, ts - pad * 2 - 6, 4);
    ctx.fill();

    ctx.fillStyle = '#fef08a';
    ctx.fillRect(x + 4, y + ts * 0.32, ts - 8, ts * 0.34);

    ctx.fillStyle = '#7f1d1d';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `900 ${Math.max(9, Math.floor(ts * 0.27))}px system-ui, sans-serif`;
    ctx.fillText('TNT', x + ts * 0.5, y + ts * 0.5);
  }

  private drawMagnetPad(ctx: CanvasRenderingContext2D, mp: MagnetPad, ts: number, time: number): void {
    const cx = (mp.col + 0.5) * ts;
    const cy = (mp.row + 0.5) * ts;
    const pulse = 0.28 + Math.sin(time * 6) * 0.1;
    ctx.strokeStyle = `rgba(255, 42, 133, ${pulse + 0.4})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(cx, cy, ts * (0.34 + pulse * 0.2), 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = '#ff2a85';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `900 ${Math.floor(ts * 0.38)}px system-ui, sans-serif`;
    ctx.fillText('🧲', cx, cy + 1);
  }

  private drawLaserTrap(ctx: CanvasRenderingContext2D, laser: LaserTrap, ts: number, time: number): void {
    const cx = (laser.col + 0.5) * ts;
    const cy = (laser.row + 0.5) * ts;

    ctx.fillStyle = '#1e1b4b';
    ctx.beginPath();
    ctx.arc(cx, cy, ts * 0.26, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#ff2a85';
    ctx.lineWidth = 2;
    ctx.stroke();

    if (laser.firing) {
      ctx.strokeStyle = '#ff2a85';
      ctx.lineWidth = ts * 0.32;
      ctx.beginPath();
      if (laser.horizontal) {
        ctx.moveTo(cx - ts * 2.4, cy);
        ctx.lineTo(cx + ts * 2.4, cy);
      } else {
        ctx.moveTo(cx, cy - ts * 2.4);
        ctx.lineTo(cx, cy + ts * 2.4);
      }
      ctx.stroke();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = ts * 0.11;
      ctx.stroke();
    } else if (laser.timer <= laser.warnDuration) {
      ctx.strokeStyle = `rgba(255, 42, 133, ${0.4 + Math.sin(time * 24) * 0.35})`;
      ctx.setLineDash([5, 5]);
      ctx.lineWidth = 2;
      ctx.beginPath();
      if (laser.horizontal) {
        ctx.moveTo(cx - ts * 2.4, cy);
        ctx.lineTo(cx + ts * 2.4, cy);
      } else {
        ctx.moveTo(cx, cy - ts * 2.4);
        ctx.lineTo(cx, cy + ts * 2.4);
      }
      ctx.stroke();
      ctx.setLineDash([]);
    }
  }

  private drawBlackHole(ctx: CanvasRenderingContext2D, bh: BlackHoleExit, ts: number, time: number): void {
    const cx = (bh.col + 0.5) * ts;
    const cy = (bh.row + 0.5) * ts;
    const r = ts * (bh.unlocked ? 0.46 : 0.38);

    ctx.save();
    ctx.translate(cx, cy);

    // Outer cosmic event horizon glow
    const glow = ctx.createRadialGradient(0, 0, r * 0.2, 0, 0, r * 1.45);
    glow.addColorStop(0, '#020617');
    glow.addColorStop(0.55, bh.unlocked ? 'rgba(168, 85, 247, 0.85)' : 'rgba(100, 116, 139, 0.55)');
    glow.addColorStop(1, 'rgba(15, 23, 42, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(0, 0, r * 1.45, 0, Math.PI * 2);
    ctx.fill();

    // Swirling accretion spiral rings
    ctx.rotate(time * (bh.unlocked ? 4.5 : 1.2));
    ctx.strokeStyle = bh.unlocked ? '#facc15' : '#94a3b8';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.92, 0, Math.PI * 1.3);
    ctx.stroke();

    ctx.strokeStyle = bh.unlocked ? '#e879f9' : '#64748b';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.66, Math.PI * 0.4, Math.PI * 1.85);
    ctx.stroke();

    // Pitch-black singularity core
    ctx.fillStyle = '#020617';
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.48, 0, Math.PI * 2);
    ctx.fill();

    if (!bh.unlocked) {
      ctx.rotate(-time * 1.2);
      ctx.fillStyle = '#fef08a';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = `900 ${Math.floor(ts * 0.34)}px system-ui, sans-serif`;
      ctx.fillText('🔒', 0, 1);
    }
    ctx.restore();
  }

  private drawBlackHoleCompass(
    ctx: CanvasRenderingContext2D,
    player: Actor,
    bh: BlackHoleExit,
    ts: number,
    time: number
  ): void {
    const dx = bh.col + 0.5 - player.x;
    const dy = bh.row + 0.5 - player.y;
    if (Math.hypot(dx, dy) < 1.3) return;
    const ang = Math.atan2(dy, dx);
    const orbitR = ts * (0.78 + Math.sin(time * 8) * 0.08);
    const ax = player.x * ts + Math.cos(ang) * orbitR;
    const ay = player.y * ts + Math.sin(ang) * orbitR;

    ctx.save();
    ctx.translate(ax, ay);
    ctx.rotate(ang);
    ctx.fillStyle = '#facc15';
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(9, 0);
    ctx.lineTo(-5, -6);
    ctx.lineTo(-2, 0);
    ctx.lineTo(-5, 6);
    ctx.closePath();
    ctx.stroke();
    ctx.fill();
    ctx.restore();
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
    ctx.fillStyle = 'rgba(0, 0, 0, 0.25)';
    this.roundRect(ctx, x + pad + 2, y + pad + 4, ts - pad * 2, ts - pad * 2, 5);
    ctx.fill();

    ctx.fillStyle = pal.solidBase;
    this.roundRect(ctx, x + pad, y + pad, ts - pad * 2, ts - pad * 2, 5);
    ctx.fill();

    ctx.fillStyle = pal.solidTop;
    this.roundRect(ctx, x + pad + 2, y + pad + 2, ts - pad * 2 - 4, ts * 0.72, 4);
    ctx.fill();

    ctx.fillStyle = pal.solidHighlight;
    if (map === 'CYBER') {
      ctx.strokeStyle = pal.solidHighlight;
      ctx.lineWidth = 1.5;
      ctx.strokeRect(x + 5, y + 5, ts - 10, ts * 0.56);
    } else if (map === 'SNOW') {
      // Fluffy snow cap on top of glacial pillar
      this.roundRect(ctx, x + 3, y + 2, ts - 6, ts * 0.28, 4);
      ctx.fill();
    } else if (map === 'MEADOW') {
      // Mossy vine cap on stone block
      ctx.fillStyle = '#4ade80';
      this.roundRect(ctx, x + 4, y + 3, ts - 8, ts * 0.2, 3);
      ctx.fill();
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
    ctx.fillStyle = 'rgba(0, 0, 0, 0.24)';
    this.roundRect(ctx, x + pad + 1, y + pad + 3, ts - pad * 2, ts - pad * 2, 6);
    ctx.fill();

    ctx.fillStyle = pal.crateOuter;
    this.roundRect(ctx, x + pad, y + pad, ts - pad * 2, ts - pad * 2, 6);
    ctx.fill();

    ctx.fillStyle = pal.crateInner;
    this.roundRect(ctx, x + pad + 3, y + pad + 3, ts - pad * 2 - 6, ts - pad * 2 - 8, 4);
    ctx.fill();

    ctx.strokeStyle = pal.crateTrim;
    ctx.lineWidth = Math.max(2, ts * 0.065);
    ctx.beginPath();
    if (map === 'CYBER' || map === 'WATER') {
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
    const r = ts * 0.37;

    const bgMap: Record<PowerUpItem['kind'], string> = {
      BOMB: '#2563eb',
      FLAME: '#ea580c',
      SPEED: '#eab308',
      SHIELD: '#06b6d4',
      GOLD: '#f59e0b',
      MAX_FIRE: '#dc2626',
      PIERCE: '#9333ea',
      KICK: '#16a34a',
      PHANTOM: '#6366f1',
      FREEZE_NOVA: '#0284c7',
      MAGNET: '#db2777',
      HEART: '#e11d48',
      CHEST: '#d97706',
    };

    const halo = 1.16 + Math.sin(time * 7 + pu.id) * 0.1;
    ctx.fillStyle = 'rgba(255,255,255,0.28)';
    ctx.beginPath();
    ctx.arc(cx, cy, r * halo, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = bgMap[pu.kind];
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.lineWidth = 2.2;
    ctx.strokeStyle = '#ffffff';
    ctx.stroke();

    if (pu.kind === 'FLAME') {
      // Crisp 4-way outward arrows icon (4 mũi tên ngược nhau = +1 ô nổ!)
      ctx.save();
      ctx.translate(cx, cy);
      ctx.strokeStyle = '#ffffff';
      ctx.fillStyle = '#fef08a';
      ctx.lineWidth = Math.max(2, ts * 0.06);
      const arm = r * 0.64;
      const head = r * 0.28;

      // Cross shafts
      ctx.beginPath();
      ctx.moveTo(-arm, 0);
      ctx.lineTo(arm, 0);
      ctx.moveTo(0, -arm);
      ctx.lineTo(0, arm);
      ctx.stroke();

      // 4 outward arrowheads (Up, Down, Left, Right)
      const tips: Array<[number, number, number]> = [
        [0, -arm - 1, -Math.PI / 2],
        [0, arm + 1, Math.PI / 2],
        [-arm - 1, 0, Math.PI],
        [arm + 1, 0, 0],
      ];
      for (const [tx, ty, ang] of tips) {
        ctx.save();
        ctx.translate(tx, ty);
        ctx.rotate(ang);
        ctx.beginPath();
        ctx.moveTo(2, 0);
        ctx.lineTo(-head, -head * 0.72);
        ctx.lineTo(-head, head * 0.72);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
      ctx.restore();
      return;
    }

    if (pu.kind === 'BOMB') {
      // Mini bomb silhouette + bold "+1" badge (+1 trái bom liên tiếp, tối đa 5!)
      ctx.save();
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.arc(cx - r * 0.14, cy + r * 0.14, r * 0.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fef08a';
      ctx.beginPath();
      ctx.arc(cx + r * 0.08, cy - r * 0.32, r * 0.13, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#ffffff';
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 2.5;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = `900 ${Math.floor(ts * 0.34)}px system-ui, sans-serif`;
      ctx.strokeText('+1', cx + r * 0.22, cy + r * 0.04);
      ctx.fillText('+1', cx + r * 0.22, cy + r * 0.04);
      ctx.restore();
      return;
    }

    const icons: Record<Exclude<PowerUpItem['kind'], 'BOMB' | 'FLAME'>, string> = {
      SPEED: '⚡',
      SHIELD: '🛡',
      GOLD: '🪙',
      MAX_FIRE: '☢️',
      PIERCE: '💥',
      KICK: '🥾',
      PHANTOM: '👻',
      FREEZE_NOVA: '❄️',
      MAGNET: '🧲',
      HEART: '❤️',
      CHEST: '👑',
    };
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `900 ${Math.floor(ts * 0.36)}px system-ui, sans-serif`;
    ctx.fillText(icons[pu.kind], cx, cy + 1);
  }

  private drawBomb(ctx: CanvasRenderingContext2D, b: Bomb, ts: number, time: number): void {
    const spec = BOMB_STYLES.find((s) => s.kind === b.style) || BOMB_STYLES[0];
    const cx = b.x * ts;
    const cy = (b.y + 0.02) * ts;
    const urgency = b.isRemote ? 0.25 : 1 - b.fuse / b.maxFuse;
    const pulse = 1 + Math.sin(time * (10 + urgency * 20)) * (0.07 + urgency * 0.1);
    const r = ts * 0.35 * pulse;

    // Gear Remote Mine blinking indicator ring
    if (b.isRemote) {
      ctx.strokeStyle = Math.floor(time * 8) % 2 === 0 ? '#fcee0a' : '#00f5ff';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(cx, cy, r * 1.24, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Ground shadow
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.beginPath();
    ctx.ellipse(cx, cy + r * 0.72, r * 0.9, r * 0.38, 0, 0, Math.PI * 2);
    ctx.fill();

    const flashUrgent = urgency > 0.72 && Math.floor(time * 18) % 2 === 0;

    if (b.style === 'BUBBLE') {
      // Translucent iridescent soap bubble with cute wobble!
      const wobbleX = 1 + Math.sin(time * 11 + b.id) * 0.08;
      const wobbleY = 1 - Math.sin(time * 11 + b.id) * 0.08;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.scale(wobbleX, wobbleY);
      const grad = ctx.createRadialGradient(-r * 0.35, -r * 0.35, r * 0.08, 0, 0, r);
      grad.addColorStop(0, 'rgba(255,255,255,0.92)');
      grad.addColorStop(0.45, flashUrgent ? 'rgba(254,202,202,0.72)' : 'rgba(244,114,182,0.42)');
      grad.addColorStop(0.82, 'rgba(56,189,248,0.58)');
      grad.addColorStop(1, 'rgba(192,132,252,0.88)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.lineWidth = 2.2;
      ctx.strokeStyle = '#ffffff';
      ctx.stroke();

      // Double glossy bubble highlight
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      ctx.beginPath();
      ctx.ellipse(-r * 0.35, -r * 0.34, r * 0.24, r * 0.13, -0.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(r * 0.32, r * 0.28, r * 0.1, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      return;
    }

    // 3D Glossy Elemental Orb (Water / Fire / Lightning / Slime / Galaxy)
    const grad = ctx.createRadialGradient(cx - r * 0.32, cy - r * 0.32, r * 0.1, cx, cy, r);
    grad.addColorStop(0, flashUrgent ? '#ffffff' : spec.coreColor);
    grad.addColorStop(0.55, flashUrgent ? '#fef08a' : spec.midColor);
    grad.addColorStop(1, spec.outerColor);
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = b.style === 'WATER' ? '#0c4a6e' : '#0f172a';
    ctx.stroke();

    // Specular shine
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.beginPath();
    ctx.ellipse(cx - r * 0.32, cy - r * 0.32, r * 0.25, r * 0.13, -0.5, 0, Math.PI * 2);
    ctx.fill();

    // Style-specific animated flair
    if (b.style === 'WATER') {
      // Water balloon tie-knot + rippling blue wave highlight
      ctx.fillStyle = '#0284c7';
      ctx.beginPath();
      ctx.moveTo(cx - r * 0.2, cy - r * 0.92);
      ctx.lineTo(cx, cy - r * 1.18);
      ctx.lineTo(cx + r * 0.2, cy - r * 0.92);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'rgba(224,242,254,0.8)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(cx, cy, r * (1.14 + Math.sin(time * 9) * 0.08), 0, Math.PI * 2);
      ctx.stroke();
    } else if (b.style === 'LIGHTNING') {
      // Orbiting electric bolt arcs
      ctx.strokeStyle = '#fef08a';
      ctx.lineWidth = 2;
      const a0 = time * 12;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a0) * r * 0.9, cy + Math.sin(a0) * r * 0.9);
      ctx.lineTo(cx + Math.cos(a0 + 0.7) * r * 1.28, cy + Math.sin(a0 + 0.7) * r * 1.28);
      ctx.lineTo(cx + Math.cos(a0 + 1.4) * r * 0.95, cy + Math.sin(a0 + 1.4) * r * 0.95);
      ctx.stroke();
    } else if (b.style === 'SLIME') {
      // Bubbling toxic goo drops
      const bY = cy - r * 0.65 - ((time * 18 + b.id * 7) % (ts * 0.35));
      ctx.fillStyle = '#bef264';
      ctx.beginPath();
      ctx.arc(cx + r * 0.35, bY, ts * 0.08, 0, Math.PI * 2);
      ctx.fill();
    } else if (b.style === 'GALAXY') {
      // Tilted cosmic Saturn ring + star
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(cx, cy, r * 1.28, r * 0.36, -0.35, 0, Math.PI * 2);
      ctx.stroke();
    } else {
      // Classic Fire Bomb fuse & sparkling flame wick
      ctx.fillStyle = '#94a3b8';
      ctx.fillRect(cx - r * 0.22, cy - r * 1.04, r * 0.44, r * 0.24);
      ctx.strokeStyle = '#fde68a';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(cx + r * 0.12, cy - r * 0.92);
      ctx.quadraticCurveTo(cx + r * 0.65, cy - r * 1.32, cx + r * 0.92, cy - r * 0.98);
      ctx.stroke();
      ctx.fillStyle = Math.floor(time * 26) % 2 === 0 ? '#fef08a' : '#f97316';
      ctx.beginPath();
      ctx.arc(cx + r * 0.92, cy - r * 0.98, ts * (0.11 + urgency * 0.04), 0, Math.PI * 2);
      ctx.fill();
    }
  }

  /**
   * Elemental Directional Explosion VFX:
   * - WATER: Flowing cyan water jet stream + white foam ripples + splash crown
   * - FIRE: Flickering multi-layered blazing fire tongues
   * - LIGHTNING: Crackling jagged zig-zag electric thunderbolts
   * - BUBBLE: Expanding overlapping pastel rainbow soap bubbles
   * - SLIME: Oozing neon-lime acid splash blobs
   * - GALAXY: Cosmic purple-gold laser beam with twinkling stars
   */
  private drawFlame(ctx: CanvasRenderingContext2D, fl: FlameCell, ts: number, time: number): void {
    const px = fl.col * ts;
    const py = fl.row * ts;
    const cx = px + ts * 0.5;
    const cy = py + ts * 0.5;
    const ratio = fl.timer / fl.maxTimer;
    const alpha = Math.min(1, ratio * 1.55);
    const thick = ts * (0.48 + Math.sin(ratio * Math.PI * 0.8) * 0.36);

    ctx.save();
    ctx.globalAlpha = alpha;

    if (fl.style === 'WATER') {
      // Pressurized flowing blue water stream + wavy white foam!
      ctx.fillStyle = '#0ea5e9';
      if (fl.dir === 'CORE') {
        ctx.beginPath();
        ctx.arc(cx, cy, thick * 0.65, 0, Math.PI * 2);
        ctx.fill();
      } else if (fl.dir === 'H') {
        this.roundRect(ctx, px, cy - thick * 0.44, ts, thick * 0.88, fl.isEnd ? thick * 0.44 : 2);
        ctx.fill();
      } else {
        this.roundRect(ctx, cx - thick * 0.44, py, thick * 0.88, ts, fl.isEnd ? thick * 0.44 : 2);
        ctx.fill();
      }
      // Bright aqua inner stream + animated foam waves
      ctx.fillStyle = '#7dd3fc';
      if (fl.dir === 'H') {
        ctx.fillRect(px + 2, cy - thick * 0.22, ts - 4, thick * 0.44);
      } else if (fl.dir === 'V') {
        ctx.fillRect(cx - thick * 0.22, py + 2, thick * 0.44, ts - 4);
      } else {
        ctx.beginPath();
        ctx.arc(cx, cy, thick * 0.38, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      const wOff = Math.sin(time * 22 + fl.col + fl.row) * 3;
      ctx.beginPath();
      if (fl.dir === 'V') {
        ctx.moveTo(cx + wOff, py + 4);
        ctx.quadraticCurveTo(cx - wOff, cy, cx + wOff, py + ts - 4);
      } else {
        ctx.moveTo(px + 4, cy + wOff);
        ctx.quadraticCurveTo(cx, cy - wOff, px + ts - 4, cy + wOff);
      }
      ctx.stroke();
      ctx.restore();
      return;
    }

    if (fl.style === 'LIGHTNING') {
      // Electric glow bed + jagged crackling zig-zag thunderbolt!
      ctx.fillStyle = 'rgba(250, 204, 21, 0.34)';
      this.roundRect(ctx, px + 3, py + 3, ts - 6, ts - 6, 8);
      ctx.fill();

      const jitter = (seed: number) => Math.sin(time * 60 + seed * 13 + fl.col * 7 + fl.row * 11) * (ts * 0.22);
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 4.5;
      ctx.beginPath();
      if (fl.dir === 'V') {
        ctx.moveTo(cx, py);
        ctx.lineTo(cx + jitter(1), py + ts * 0.33);
        ctx.lineTo(cx - jitter(2), py + ts * 0.66);
        ctx.lineTo(cx, py + ts);
      } else {
        ctx.moveTo(px, cy);
        ctx.lineTo(px + ts * 0.33, cy + jitter(1));
        ctx.lineTo(px + ts * 0.66, cy - jitter(2));
        ctx.lineTo(px + ts, cy);
      }
      ctx.stroke();

      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.stroke();

      if (fl.dir === 'CORE') {
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(cx, cy, thick * 0.36, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
      return;
    }

    if (fl.style === 'BUBBLE') {
      // Cluster of popping iridescent pastel soap bubbles!
      const offsets: Array<[number, number, number]> = [
        [0, 0, 0.36],
        [-0.24, -0.18, 0.22],
        [0.24, 0.16, 0.24],
        [0.2, -0.22, 0.18],
        [-0.2, 0.22, 0.19],
      ];
      for (let i = 0; i < offsets.length; i++) {
        const [ox, oy, rad] = offsets[i];
        const bx = cx + ox * ts;
        const by = cy + oy * ts;
        const br = rad * ts * (0.7 + (1 - ratio) * 0.55);
        ctx.fillStyle = i % 2 === 0 ? 'rgba(244, 114, 182, 0.42)' : 'rgba(56, 189, 248, 0.45)';
        ctx.beginPath();
        ctx.arc(bx, by, br, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.8;
        ctx.stroke();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(bx - br * 0.3, by - br * 0.3, br * 0.22, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
      return;
    }

    if (fl.style === 'SLIME') {
      // Bubbling neon-lime acid splash wave
      ctx.fillStyle = '#65a30d';
      ctx.beginPath();
      ctx.arc(cx, cy, thick * 0.58, 0, Math.PI * 2);
      ctx.fill();
      if (fl.dir === 'H') {
        this.roundRect(ctx, px, cy - thick * 0.36, ts, thick * 0.72, 10);
        ctx.fill();
      } else if (fl.dir === 'V') {
        this.roundRect(ctx, cx - thick * 0.36, py, thick * 0.72, ts, 10);
        ctx.fill();
      }
      ctx.fillStyle = '#bef264';
      ctx.beginPath();
      ctx.arc(cx - ts * 0.14, cy - ts * 0.1, ts * 0.14, 0, Math.PI * 2);
      ctx.arc(cx + ts * 0.16, cy + ts * 0.12, ts * 0.11, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      return;
    }

    if (fl.style === 'GALAXY') {
      // Cosmic purple-magenta beam + golden stars!
      ctx.fillStyle = '#9333ea';
      if (fl.dir === 'H') {
        this.roundRect(ctx, px, cy - thick * 0.42, ts, thick * 0.84, 8);
        ctx.fill();
      } else if (fl.dir === 'V') {
        this.roundRect(ctx, cx - thick * 0.42, py, thick * 0.84, ts, 8);
        ctx.fill();
      } else {
        ctx.beginPath();
        ctx.arc(cx, cy, thick * 0.62, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = '#f5d0fe';
      ctx.beginPath();
      ctx.arc(cx, cy, thick * 0.28, 0, Math.PI * 2);
      ctx.fill();
      // 4-point twinkling golden star
      ctx.fillStyle = '#facc15';
      const sr = ts * (0.2 + Math.sin(time * 24 + fl.col) * 0.06);
      ctx.beginPath();
      ctx.moveTo(cx, cy - sr);
      ctx.lineTo(cx + sr * 0.32, cy - sr * 0.32);
      ctx.lineTo(cx + sr, cy);
      ctx.lineTo(cx + sr * 0.32, cy + sr * 0.32);
      ctx.lineTo(cx, cy + sr);
      ctx.lineTo(cx - sr * 0.32, cy + sr * 0.32);
      ctx.lineTo(cx - sr, cy);
      ctx.lineTo(cx - sr * 0.32, cy - sr * 0.32);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
      return;
    }

    // Default FIRE: Blazing multi-layered licking flame tongues!
    const flicker = Math.sin(time * 32 + fl.col * 5 + fl.row * 3) * (ts * 0.06);
    ctx.fillStyle = '#dc2626';
    if (fl.dir === 'H') {
      this.roundRect(ctx, px, cy - thick * 0.48 + flicker, ts, thick * 0.96, 10);
      ctx.fill();
    } else if (fl.dir === 'V') {
      this.roundRect(ctx, cx - thick * 0.48 + flicker, py, thick * 0.96, ts, 10);
      ctx.fill();
    } else {
      ctx.beginPath();
      ctx.arc(cx, cy, thick * 0.64, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#f97316';
    this.roundRect(ctx, px + ts * 0.14, py + ts * 0.14, ts * 0.72, ts * 0.72, 10);
    ctx.fill();
    ctx.fillStyle = '#fef08a';
    ctx.beginPath();
    ctx.arc(cx, cy, thick * 0.32, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  /**
   * Draws all 7 custom Chibi Skins (Trooper, Samurai, Robot, Witch, Mage, Ghost, Jet Ace)
   * AND Giant World Bosses with crowns & overhead HP bars.
   */
  private drawChibiActor(ctx: CanvasRenderingContext2D, a: Actor, ts: number, time: number): void {
    const cx = a.x * ts;
    const cy = a.y * ts;
    const bossScale = a.isBoss ? 1.36 : 1;
    const speedMag = Math.hypot(a.vx, a.vy);
    const moveBlend = Math.min(1, speedMag / Math.max(0.5, a.speed * 0.6));

    const walkSin = Math.sin(a.walkPhase);
    const ghostHover = a.skinStyle === 'GHOST' ? Math.sin(time * 5 + a.id) * (ts * 0.09) + ts * 0.08 : 0;
    const bounce =
      moveBlend * Math.abs(walkSin) * (ts * 0.13) +
      (1 - moveBlend) * Math.sin(time * 3.8 + a.id) * (ts * 0.035) +
      a.hopZ * ts +
      ghostHover;
    const footSwing = moveBlend * walkSin * (ts * 0.13);
    const armSwing = -footSwing * 0.9;
    const tilt = moveBlend * Math.sin(a.walkPhase) * 0.065;

    ctx.save();
    if (a.invulnTimer > 0 && Math.floor(time * 16) % 2 === 0) {
      ctx.globalAlpha = 0.5;
    }

    // Contact shadow
    const shadowScale = Math.max(0.6, 1 - bounce / (ts * 0.95)) * bossScale;
    ctx.fillStyle = 'rgba(0,0,0,0.32)';
    ctx.beginPath();
    ctx.ellipse(cx, cy + ts * 0.35, ts * 0.36 * shadowScale, ts * 0.14 * shadowScale, 0, 0, Math.PI * 2);
    ctx.fill();

    // Player golden ground ring or Boss fiery aura
    if (a.isPlayer) {
      ctx.strokeStyle = '#fef08a';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.ellipse(cx, cy + ts * 0.34, ts * 0.44, ts * 0.19, 0, 0, Math.PI * 2);
      ctx.stroke();
    } else if (a.isBoss) {
      ctx.strokeStyle = '#ef4444';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(cx, cy + ts * 0.34, ts * 0.58, ts * 0.24, 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.translate(cx, cy + ts * 0.32);
    ctx.rotate(tilt);
    ctx.scale(a.squashX * bossScale, a.squashY * bossScale);
    ctx.translate(0, -ts * 0.32 - bounce);

    // Special Back Accessories: Jet Wings!
    if (a.skinStyle === 'JET') {
      ctx.fillStyle = '#e0f2fe';
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(-ts * 0.12, ts * 0.02);
      ctx.lineTo(-ts * 0.52, -ts * 0.08);
      ctx.lineTo(-ts * 0.44, ts * 0.18);
      ctx.lineTo(-ts * 0.12, ts * 0.14);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(ts * 0.12, ts * 0.02);
      ctx.lineTo(ts * 0.52, -ts * 0.08);
      ctx.lineTo(ts * 0.44, ts * 0.18);
      ctx.lineTo(ts * 0.12, ts * 0.14);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }

    // Swaying Scarf / Cape Tail (skip for Ghost)
    if (a.skinStyle !== 'GHOST') {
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
    }

    // Ghost Skin has a unique adorable floating sheet body!
    if (a.skinStyle === 'GHOST') {
      ctx.fillStyle = 'rgba(248, 250, 252, 0.92)';
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, -ts * 0.16, ts * 0.35, Math.PI, 0);
      ctx.lineTo(ts * 0.35, ts * 0.24);
      for (let i = 2; i >= -2; i--) {
        const wx = i * (ts * 0.14);
        const wy = ts * 0.22 + (i % 2 === 0 ? ts * 0.08 : -ts * 0.03) + Math.sin(time * 8 + i) * 2;
        ctx.lineTo(wx, wy);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else {
      // Bouncy Boots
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

      // Swinging Arms
      ctx.fillStyle = a.suitColor;
      ctx.beginPath();
      ctx.arc(-ts * 0.27, ts * 0.08 + armSwing, ts * 0.085, 0, Math.PI * 2);
      ctx.arc(ts * 0.27, ts * 0.08 - armSwing, ts * 0.085, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Torso + Belt
      const bodyY = ts * 0.07;
      ctx.fillStyle = a.suitColor;
      ctx.beginPath();
      ctx.ellipse(0, bodyY, ts * 0.24, ts * 0.21, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = '#0f172a';
      ctx.stroke();

      ctx.fillStyle = '#1e293b';
      ctx.fillRect(-ts * 0.21, bodyY + ts * 0.05, ts * 0.42, ts * 0.07);
      ctx.fillStyle = a.accentColor;
      ctx.fillRect(-ts * 0.08, bodyY + ts * 0.04, ts * 0.16, ts * 0.09);
    }

    // Head & Face
    const headY = -ts * 0.23;
    const headR = ts * 0.345;
    const fx = a.renderFacingX * ts * 0.075;
    const fy = a.renderFacingY * ts * 0.035;

    if (a.skinStyle !== 'GHOST') {
      // Ear-Pods
      ctx.fillStyle = a.accentColor;
      ctx.beginPath();
      ctx.arc(-headR * 0.98, headY + ts * 0.03, ts * 0.085, 0, Math.PI * 2);
      ctx.arc(headR * 0.98, headY + ts * 0.03, ts * 0.085, 0, Math.PI * 2);
      ctx.fill();
      ctx.lineWidth = 1.7;
      ctx.strokeStyle = '#0f172a';
      ctx.stroke();

      // Glossy Radial-Gradient Helmet Dome (Robot uses rounded metallic square)
      const hGrad = ctx.createRadialGradient(-headR * 0.32, headY - headR * 0.38, headR * 0.1, 0, headY, headR);
      hGrad.addColorStop(0, '#ffffff');
      hGrad.addColorStop(0.24, a.suitColor);
      hGrad.addColorStop(0.75, a.helmetColor);
      hGrad.addColorStop(1, '#0f172a');
      ctx.fillStyle = hGrad;
      if (a.skinStyle === 'ROBOT') {
        this.roundRect(ctx, -headR, headY - headR * 0.92, headR * 2, headR * 1.85, 9);
      } else {
        ctx.beginPath();
        ctx.arc(0, headY, headR, 0, Math.PI * 2);
      }
      ctx.fill();
      ctx.lineWidth = 2.2;
      ctx.strokeStyle = '#0f172a';
      ctx.stroke();

      // Specular Highlight
      ctx.fillStyle = 'rgba(255,255,255,0.42)';
      ctx.beginPath();
      ctx.ellipse(-headR * 0.34, headY - headR * 0.46, headR * 0.25, headR * 0.11, -0.45, 0, Math.PI * 2);
      ctx.fill();
    }

    // Face / Robot Visor
    if (a.skinStyle === 'ROBOT') {
      ctx.fillStyle = '#0f172a';
      this.roundRect(ctx, -headR * 0.72 + fx * 0.5, headY - ts * 0.07, headR * 1.44, ts * 0.24, 6);
      ctx.fill();
      // Glowing cyan LED robot eyes
      ctx.fillStyle = '#22d3ee';
      ctx.fillRect(-ts * 0.17 + fx, headY - ts * 0.01, ts * 0.11, ts * 0.11);
      ctx.fillRect(ts * 0.06 + fx, headY - ts * 0.01, ts * 0.11, ts * 0.11);
    } else {
      if (a.skinStyle !== 'GHOST') {
        ctx.fillStyle = '#ffe5cc';
        ctx.beginPath();
        ctx.ellipse(fx, headY + ts * 0.07 + fy * 0.5, headR * 0.74, headR * 0.55, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 1.4;
        ctx.stroke();
      }

      // Rosy Cheeks
      ctx.fillStyle = 'rgba(244, 63, 94, 0.45)';
      ctx.beginPath();
      ctx.arc(-headR * 0.42 + fx, headY + ts * 0.13 + fy * 0.5, ts * 0.06, 0, Math.PI * 2);
      ctx.arc(headR * 0.42 + fx, headY + ts * 0.13 + fy * 0.5, ts * 0.06, 0, Math.PI * 2);
      ctx.fill();

      // Blinking Anime Eyes
      const eyeScaleY = a.blinkTimer <= 0 ? 0.16 : 1;
      const eyeColor = a.skinStyle === 'GHOST' ? '#0284c7' : '#0f172a';
      for (const sx of [-0.125, 0.125]) {
        const ex = sx * ts + fx * 1.1;
        const ey = headY + ts * 0.045 + fy * 0.7;
        ctx.fillStyle = eyeColor;
        ctx.beginPath();
        ctx.ellipse(ex, ey, ts * 0.056, ts * 0.082 * eyeScaleY, 0, 0, Math.PI * 2);
        ctx.fill();
        if (eyeScaleY > 0.5) {
          ctx.fillStyle = '#ffffff';
          ctx.beginPath();
          ctx.arc(ex - ts * 0.018, ey - ts * 0.024, ts * 0.024, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Smile
      ctx.strokeStyle = '#7c2d12';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      if (a.isPlayer) {
        ctx.arc(fx, headY + ts * 0.135 + fy * 0.7, ts * 0.052, 0.15, Math.PI - 0.15);
      } else {
        ctx.moveTo(fx - ts * 0.045, headY + ts * 0.155 + fy * 0.7);
        ctx.lineTo(fx + ts * 0.045, headY + ts * 0.145 + fy * 0.7);
      }
      ctx.stroke();
    }

    // Custom Skin Headgear!
    if (a.skinStyle === 'SAMURAI') {
      // Golden Samurai Kabuto Crescent Horns
      ctx.fillStyle = '#facc15';
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(0, headY - headR * 0.72);
      ctx.lineTo(-ts * 0.34, headY - headR * 1.35);
      ctx.lineTo(-ts * 0.12, headY - headR * 0.92);
      ctx.lineTo(0, headY - headR * 1.05);
      ctx.lineTo(ts * 0.12, headY - headR * 0.92);
      ctx.lineTo(ts * 0.34, headY - headR * 1.35);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else if (a.skinStyle === 'WITCH' || a.skinStyle === 'MAGE') {
      // Pointed Witch / Mage Wizard Hat
      ctx.fillStyle = a.helmetColor;
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 1.8;
      // Brim
      ctx.beginPath();
      ctx.ellipse(0, headY - headR * 0.68, headR * 1.35, ts * 0.11, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Cone
      ctx.beginPath();
      ctx.moveTo(-headR * 0.85, headY - headR * 0.7);
      ctx.lineTo(ts * 0.12, headY - headR * 1.75);
      ctx.lineTo(headR * 0.85, headY - headR * 0.7);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Accent band & star/buckle
      ctx.fillStyle = a.accentColor;
      ctx.fillRect(-ts * 0.12, headY - headR * 0.92, ts * 0.24, ts * 0.12);
    } else if (a.skinStyle === 'JET') {
      // Aviator Goggles on forehead
      ctx.fillStyle = '#fde047';
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(-ts * 0.13, headY - ts * 0.15, ts * 0.1, 0, Math.PI * 2);
      ctx.arc(ts * 0.13, headY - ts * 0.15, ts * 0.1, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else if (a.skinStyle === 'ROBOT') {
      // Robot Antenna
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, headY - headR * 0.9);
      ctx.lineTo(0, headY - headR * 1.35);
      ctx.stroke();
      ctx.fillStyle = '#22d3ee';
      ctx.beginPath();
      ctx.arc(0, headY - headR * 1.4, ts * 0.08, 0, Math.PI * 2);
      ctx.fill();
    } else if (a.skinStyle === 'TROOPER') {
      // Pom-Pom Crest
      const pomSway = -a.vx * (ts * 0.016) + Math.sin(a.scarfPhase) * (ts * 0.025);
      ctx.fillStyle = a.accentColor;
      ctx.beginPath();
      ctx.arc(pomSway, headY - headR * 0.96, ts * 0.115, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 1.7;
      ctx.stroke();
    }

    // World Boss Golden Crown + Overhead Mini HP Bar
    if (a.isBoss) {
      ctx.fillStyle = '#facc15';
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(-ts * 0.22, headY - headR * 1.0);
      ctx.lineTo(-ts * 0.26, headY - headR * 1.45);
      ctx.lineTo(-ts * 0.08, headY - headR * 1.2);
      ctx.lineTo(0, headY - headR * 1.55);
      ctx.lineTo(ts * 0.08, headY - headR * 1.2);
      ctx.lineTo(ts * 0.26, headY - headR * 1.45);
      ctx.lineTo(ts * 0.22, headY - headR * 1.0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Overhead Boss HP Bar
      const bw = ts * 0.9;
      const bh = 5;
      const by = headY - headR * 1.8;
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(-bw / 2, by, bw, bh);
      ctx.fillStyle = '#ef4444';
      ctx.fillRect(-bw / 2 + 1, by + 1, Math.max(0, (bw - 2) * (a.hp / Math.max(1, a.maxHp))), bh - 2);
    }

    // Frost Freeze Overlay (when chilled by Frost hero!)
    if (a.freezeTimer > 0) {
      ctx.fillStyle = 'rgba(56, 189, 248, 0.36)';
      ctx.strokeStyle = '#e0f2fe';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, -ts * 0.04, ts * 0.48, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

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
