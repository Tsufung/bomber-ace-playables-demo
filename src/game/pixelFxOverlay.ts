/**
 * PixelFX Canvas2D Overlay Bridge for Bomber Ace: Chibi Blast
 * Powered by patch-gg/pixelfx (MIT License, Copyright (c) 2026 Patch).
 */
import {
  BOMBER_FX,
  clearFrame,
  composite,
  createFrame,
  createFx,
  type BomberPixelFxKind,
  type PixelFxFrame,
  type PixelFxInstance,
} from '../pixelfx/catalog';
import type { BombStyleKind } from './types';

export type { BomberPixelFxKind };

interface ActiveTileFx {
  fx: PixelFxInstance;
  frame: PixelFxFrame;
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  imgData: ImageData;
  w: number;
  h: number;
  ox: number;
  oy: number;
  tx: number;
  ty: number;
  tileScale: number;
  renderAccum: number;
  renderStep: number;
  dirty: boolean;
}

const MAX_ACTIVE_FX = 10;

export function bombStyleToPixelFx(style: BombStyleKind): BomberPixelFxKind {
  switch (style) {
    case 'WATER':
      return 'water';
    case 'FIRE':
      return 'fire';
    case 'BUBBLE':
      return 'bubble';
    case 'LIGHTNING':
      return 'volt';
    case 'SLIME':
      return 'slime';
    case 'GALAXY':
      return 'galaxy';
    default:
      return 'fire';
  }
}

export class BomberPixelFxOverlay {
  private active: ActiveTileFx[] = [];
  private seedCounter = 1;

  public clear(): void {
    this.active.length = 0;
  }

  public spawn(
    kind: BomberPixelFxKind,
    tx: number,
    ty: number,
    tileScale = 1.0,
    extraOptions: Record<string, unknown> = {},
  ): void {
    const mod = BOMBER_FX[kind];
    if (!mod) return;

    if (this.active.length >= MAX_ACTIVE_FX) {
      this.active.shift();
    }

    const meta = mod.meta ?? {};
    const [w, h] = meta.size ?? [128, 128];
    const [ox, oy] = meta.origin ?? [Math.floor(w / 2), Math.floor(h / 2)];

    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const frame = createFrame(w, h, 0, 0);
    const imgData = ctx.createImageData(w, h);
    const fx = createFx(mod, {
      x: ox,
      y: oy,
      seed: this.seedCounter++,
      light: 1.1,
      ...extraOptions,
    });

    const fps = Math.min(28, meta.fps ?? 24);
    const item: ActiveTileFx = {
      fx,
      frame,
      canvas,
      ctx,
      imgData,
      w,
      h,
      ox,
      oy,
      tx,
      ty,
      tileScale,
      renderAccum: 0,
      renderStep: 1 / fps,
      dirty: true,
    };

    this.rasterize(item);
    this.active.push(item);
  }

  public update(dt: number): void {
    if (this.active.length === 0) return;
    const stepDt = Math.min(dt, 0.05);
    let writeIdx = 0;

    for (let i = 0; i < this.active.length; i++) {
      const item = this.active[i];
      item.fx.update(stepDt);
      if (item.fx.done()) continue;

      item.renderAccum += stepDt;
      if (item.renderAccum >= item.renderStep) {
        item.renderAccum %= item.renderStep;
        item.dirty = true;
      }

      this.active[writeIdx++] = item;
    }
    this.active.length = writeIdx;
  }

  public render(ctx: CanvasRenderingContext2D, tileSize: number): void {
    if (this.active.length === 0) return;
    ctx.save();
    ctx.imageSmoothingEnabled = false;

    const basePxScale = tileSize / 48;
    for (let i = 0; i < this.active.length; i++) {
      const item = this.active[i];
      if (item.dirty) {
        this.rasterize(item);
      }
      const s = basePxScale * item.tileScale;
      const cx = item.tx * tileSize;
      const cy = item.ty * tileSize;
      ctx.drawImage(
        item.canvas,
        cx - item.ox * s,
        cy - item.oy * s,
        item.w * s,
        item.h * s,
      );
    }

    ctx.restore();
  }

  private rasterize(item: ActiveTileFx): void {
    clearFrame(item.frame);
    item.fx.draw(item.frame);
    composite(item.frame, item.imgData.data, null, 1.1);
    item.ctx.putImageData(item.imgData, 0, 0);
    item.dirty = false;
  }
}
