// Pure Integer-Grid Pixel-Art Rasterizer Primitives for Super-Move Cutscenes
// ZERO smooth anti-aliased strokes or AI static images — 100% genuine crisp pixel art.

export const BAYER4 = [
  [0, 8, 2, 10],
  [12, 4, 14, 6],
  [3, 11, 1, 9],
  [15, 7, 13, 5],
];

let _pxBufCanvas: HTMLCanvasElement | null = null;
let _pxBufCtx: CanvasRenderingContext2D | null = null;

export function acquirePixelBuffer(bw: number, bh: number): { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D } | null {
  if (typeof document === 'undefined') return null;
  if (!_pxBufCanvas) {
    _pxBufCanvas = document.createElement('canvas');
    _pxBufCtx = _pxBufCanvas.getContext('2d', { alpha: true });
  }
  if (!_pxBufCtx) return null;
  if (_pxBufCanvas.width !== bw || _pxBufCanvas.height !== bh) {
    _pxBufCanvas.width = bw;
    _pxBufCanvas.height = bh;
  }
  _pxBufCtx.setTransform(1, 0, 0, 1, 0, 0);
  _pxBufCtx.clearRect(0, 0, bw, bh);
  _pxBufCtx.imageSmoothingEnabled = false;
  return { canvas: _pxBufCanvas, ctx: _pxBufCtx };
}

export function pxRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, col: string) {
  ctx.fillStyle = col;
  ctx.fillRect(Math.round(x), Math.round(y), Math.max(1, Math.round(w)), Math.max(1, Math.round(h)));
}

/** Bresenham integer stepped pixel line (optional 1px dark outline pass first) */
export function pxLine(
  ctx: CanvasRenderingContext2D,
  x0In: number,
  y0In: number,
  x1In: number,
  y1In: number,
  col: string,
  thickness = 1,
  outlineCol?: string
) {
  const x0 = Math.round(x0In);
  const y0 = Math.round(y0In);
  const x1 = Math.round(x1In);
  const y1 = Math.round(y1In);
  const half = Math.floor(thickness / 2);

  const stamp = (stroke: string, pad: number) => {
    ctx.fillStyle = stroke;
    let cx = x0;
    let cy = y0;
    const dx = Math.abs(x1 - x0);
    const dy = Math.abs(y1 - y0);
    const sx = x0 < x1 ? 1 : -1;
    const sy = y0 < y1 ? 1 : -1;
    let err = dx - dy;
    const sz = Math.max(1, thickness + pad * 2);
    const off = half + pad;
    let guard = 0;
    while (guard++ < 1200) {
      ctx.fillRect(cx - off, cy - off, sz, sz);
      if (cx === x1 && cy === y1) break;
      const e2 = 2 * err;
      if (e2 > -dy) {
        err -= dy;
        cx += sx;
      }
      if (e2 < dx) {
        err += dx;
        cy += sy;
      }
    }
  };

  if (outlineCol) stamp(outlineCol, 1);
  stamp(col, 0);
}

/** Integer stepped pixel ellipse/circle disk with optional crisp 1px dark outline */
export function pxDisk(
  ctx: CanvasRenderingContext2D,
  cxIn: number,
  cyIn: number,
  rxIn: number,
  ryIn: number,
  col: string,
  outlineCol?: string
) {
  const cx = Math.round(cxIn);
  const cy = Math.round(cyIn);
  const rx = Math.max(1, Math.round(rxIn));
  const ry = Math.max(1, Math.round(ryIn));
  if (outlineCol) {
    ctx.fillStyle = outlineCol;
    const orx = rx + 1;
    const ory = ry + 1;
    for (let dy = -ory; dy <= ory; dy++) {
      const span = Math.floor(orx * Math.sqrt(Math.max(0, 1 - (dy * dy) / (ory * ory + 0.001))));
      if (span >= 0) ctx.fillRect(cx - span, cy + dy, span * 2 + 1, 1);
    }
  }
  ctx.fillStyle = col;
  for (let dy = -ry; dy <= ry; dy++) {
    const span = Math.floor(rx * Math.sqrt(Math.max(0, 1 - (dy * dy) / (ry * ry + 0.001))));
    if (span >= 0) ctx.fillRect(cx - span, cy + dy, span * 2 + 1, 1);
  }
}

/** Stepped integer pixel ellipse ring (dashed or solid) */
export function pxRing(
  ctx: CanvasRenderingContext2D,
  cxIn: number,
  cyIn: number,
  rxIn: number,
  ryIn: number,
  col: string,
  thickness = 1,
  aStart = 0,
  aEnd = Math.PI * 2,
  rot = 0
) {
  const cx = Math.round(cxIn);
  const cy = Math.round(cyIn);
  const rx = Math.max(2, Math.round(rxIn));
  const ry = Math.max(2, Math.round(ryIn));
  const steps = Math.max(24, Math.min(180, Math.round(Math.max(rx, ry) * 3.6)));
  const sz = Math.max(1, Math.round(thickness));
  const off = Math.floor(sz / 2);
  const cosR = Math.cos(rot);
  const sinR = Math.sin(rot);
  ctx.fillStyle = col;
  let lastX = 99999;
  let lastY = 99999;
  for (let i = 0; i <= steps; i++) {
    const a = aStart + ((aEnd - aStart) * i) / steps;
    const lx = Math.cos(a) * rx;
    const ly = Math.sin(a) * ry;
    const px = Math.round(cx + lx * cosR - ly * sinR);
    const py = Math.round(cy + lx * sinR + ly * cosR);
    if (px !== lastX || py !== lastY) {
      ctx.fillRect(px - off, py - off, sz, sz);
      lastX = px;
      lastY = py;
    }
  }
}

/** Bayer 4x4 Ordered-Dithered Dark Border Vignette (keeps center combat zone crystal clear!) */
export function pxDitherVignette(
  ctx: CanvasRenderingContext2D,
  bw: number,
  bh: number,
  focusX: number,
  focusY: number,
  clearR: number,
  col: string,
  strength: number
) {
  if (strength <= 0.02) return;
  ctx.fillStyle = col;
  const maxD = Math.max(bw, bh) * 0.72;
  const span = Math.max(16, maxD - clearR);
  // Step by 2x2 micro-blocks when mobile or 1x1 cleanly — 1x1 is tiny at ~384x216 (<0.1ms using scan chunks or 2x2 step)
  const step = bw > 340 ? 2 : 1;
  for (let y = 0; y < bh; y += step) {
    const dy = y - focusY;
    for (let x = 0; x < bw; x += step) {
      const dx = x - focusX;
      const distSq = dx * dx + dy * dy * 1.25;
      if (distSq < clearR * clearR) continue;
      const d = Math.sqrt(distSq);
      const t = Math.min(1, (d - clearR) / span) * strength;
      const bVal = BAYER4[(y >> (step > 1 ? 1 : 0)) & 3][(x >> (step > 1 ? 1 : 0)) & 3] / 16;
      if (t > bVal) {
        ctx.fillRect(x, y, step, step);
      }
    }
  }
}

/** Bayer 4x4 Dithered Gradient Aura Orb / Explosion Puff */
export function pxDitherBlob(
  ctx: CanvasRenderingContext2D,
  cxIn: number,
  cyIn: number,
  rxIn: number,
  ryIn: number,
  col: string,
  intensity = 0.85
) {
  const cx = Math.round(cxIn);
  const cy = Math.round(cyIn);
  const rx = Math.max(2, Math.round(rxIn));
  const ry = Math.max(2, Math.round(ryIn));
  ctx.fillStyle = col;
  for (let dy = -ry; dy <= ry; dy++) {
    const ny = dy / ry;
    for (let dx = -rx; dx <= rx; dx++) {
      const nx = dx / rx;
      const r2 = nx * nx + ny * ny;
      if (r2 >= 1) continue;
      const dens = (1 - r2) * intensity;
      const x = cx + dx;
      const y = cy + dy;
      if (dens > BAYER4[y & 3][x & 3] / 16) {
        ctx.fillRect(x, y, 1, 1);
      }
    }
  }
}

/** Jagged Pixel Lightning Bolt with dark ink outline + bright inner core */
export function pxBolt(
  ctx: CanvasRenderingContext2D,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  frameSeed: number,
  outerCol: string,
  coreCol: string,
  jitter = 7
) {
  const segs = 6;
  const dx = x1 - x0;
  const dy = y1 - y0;
  const len = Math.max(1, Math.hypot(dx, dy));
  const px = -dy / len;
  const py = dx / len;
  const pts: [number, number][] = [[Math.round(x0), Math.round(y0)]];
  for (let i = 1; i < segs; i++) {
    const t = i / segs;
    const hash = Math.sin(i * 19.3 + frameSeed * 7.7);
    const off = hash * jitter;
    pts.push([Math.round(x0 + dx * t + px * off), Math.round(y0 + dy * t + py * off)]);
  }
  pts.push([Math.round(x1), Math.round(y1)]);
  for (let i = 0; i < pts.length - 1; i++) {
    pxLine(ctx, pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1], outerCol, 2, '#07020c');
  }
  for (let i = 0; i < pts.length - 1; i++) {
    pxLine(ctx, pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1], coreCol, 1);
  }
}

/** Crisp Pixel Sparkle Star (+ cross + center core) */
export function pxStar(ctx: CanvasRenderingContext2D, cxIn: number, cyIn: number, rIn: number, col: string, coreCol = '#ffffff') {
  const cx = Math.round(cxIn);
  const cy = Math.round(cyIn);
  const r = Math.max(2, Math.round(rIn));
  ctx.fillStyle = col;
  ctx.fillRect(cx - r, cy, r * 2 + 1, 1);
  ctx.fillRect(cx, cy - r, 1, r * 2 + 1);
  if (r >= 4) {
    ctx.fillRect(cx - 2, cy - 2, 5, 5);
  }
  ctx.fillStyle = coreCol;
  ctx.fillRect(cx - 1, cy - 1, 3, 3);
}

/** Crisp 5-Pixel / Pixel-Cluster Sakura Blossom */
export function pxSakura(ctx: CanvasRenderingContext2D, xIn: number, yIn: number, rIn: number, framePhase: number, petalCol: string, coreCol: string) {
  const x = Math.round(xIn);
  const y = Math.round(yIn);
  const r = Math.max(2, Math.round(rIn));
  for (let p = 0; p < 5; p++) {
    const a = (p * Math.PI * 2) / 5 + framePhase * 0.45;
    const px = Math.round(x + Math.cos(a) * r);
    const py = Math.round(y + Math.sin(a) * r);
    pxDisk(ctx, px, py, Math.max(1, Math.floor(r * 0.52)), Math.max(1, Math.floor(r * 0.52)), petalCol, '#240414');
  }
  ctx.fillStyle = coreCol;
  ctx.fillRect(x, y, 2, 2);
}

/** Pixel Spirit Sword Sprite angled along `angle` */
export function pxSwordSprite(
  ctx: CanvasRenderingContext2D,
  tipX: number,
  tipY: number,
  angle: number,
  len: number,
  bladeCol: string,
  hiltCol: string,
  trailLen = 0,
  trailCol = '#ffffff'
) {
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  const px = -s;
  const py = c;
  if (trailLen > 2) {
    pxLine(ctx, tipX - c * (len + trailLen), tipY - s * (len + trailLen), tipX - c * len, tipY - s * len, trailCol, 1);
  }
  const guardDist = Math.round(len * 0.72);
  const gx = tipX - c * guardDist;
  const gy = tipY - s * guardDist;
  const hx = tipX - c * len;
  const hy = tipY - s * len;
  // Dark outlined pixel blade
  pxLine(ctx, tipX, tipY, gx, gy, bladeCol, 2, '#060312');
  pxLine(ctx, tipX, tipY, gx - c * 2, gy - s * 2, '#ffffff', 1);
  // Crossguard
  pxLine(ctx, gx - px * 4, gy - py * 4, gx + px * 4, gy + py * 4, hiltCol, 2, '#060312');
  // Handle + pommel
  pxLine(ctx, gx, gy, hx, hy, hiltCol, 1, '#060312');
  pxRect(ctx, hx - 1, hy - 1, 2, 2, '#ffffff');
}

/** Multi-segment Pixel Art Dragon with Dorsal Fins & Animated Jaw */
export function pxDragon(
  ctx: CanvasRenderingContext2D,
  sx: number,
  sy: number,
  angle: number,
  headDist: number,
  stepEl: number,
  segs: number,
  waveAmp: number,
  bodyCol: string,
  bellyCol: string,
  hornCol: string,
  maxRadius = 6
) {
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  const px = -s;
  const py = c;
  const pts: { x: number; y: number; r: number }[] = [];
  for (let i = segs - 1; i >= 0; i--) {
    const d = headDist - i * 5;
    const wave = Math.sin(d * 0.08 - stepEl * 0.018) * (waveAmp + i * 0.25);
    const x = Math.round(sx + c * d + px * wave);
    const y = Math.round(sy + s * d + py * wave);
    const r = Math.max(1, Math.round((1 - i / segs) * maxRadius + 1));
    pts.push({ x, y, r });
  }
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i];
    pxDisk(ctx, p.x, p.y, p.r, p.r, i % 2 === 0 ? bodyCol : bellyCol, '#0a0106');
    if (i > 1 && i % 2 === 0) {
      ctx.fillStyle = hornCol;
      ctx.fillRect(Math.round(p.x + px * (p.r + 1)), Math.round(p.y + py * (p.r + 1)), 2, 2);
    }
  }
  const head = pts[pts.length - 1];
  const neck = pts[pts.length - 2] || head;
  const ha = Math.atan2(head.y - neck.y, head.x - neck.x);
  const hc = Math.cos(ha);
  const hs = Math.sin(ha);
  const hpx = -hs;
  const hpy = hc;
  // Horns
  pxLine(ctx, head.x - hc * 2, head.y - hs * 2, head.x - hc * 10 - hpx * 8, head.y - hs * 10 - hpy * 8, hornCol, 2, '#0a0106');
  pxLine(ctx, head.x - hc * 2, head.y - hs * 2, head.x - hc * 10 + hpx * 8, head.y - hs * 10 + hpy * 8, hornCol, 2, '#0a0106');
  // Upper snout
  pxLine(ctx, head.x, head.y - 1, head.x + hc * 10, head.y + hs * 10 - 1, bodyCol, 3, '#0a0106');
  // Snapping lower jaw
  const jawDrop = (Math.floor(stepEl / 132) % 2 === 0) ? 3 : 1;
  pxLine(ctx, head.x, head.y + jawDrop, head.x + hc * 8, head.y + hs * 8 + jawDrop, bellyCol, 2, '#0a0106');
  // Glowing eye pixel
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(Math.round(head.x + hc * 3 - hpx * 2), Math.round(head.y + hs * 3 - hpy * 2), 2, 2);
}
