// Pure Integer-Grid Pixel-Art Rasterizer Primitives & Procedural Sprite Shaders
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
    while (guard++ < 1400) {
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

/** Stepped integer pixel ellipse ring (optional dark outline) */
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
  rot = 0,
  outlineCol?: string
) {
  const cx = Math.round(cxIn);
  const cy = Math.round(cyIn);
  const rx = Math.max(2, Math.round(rxIn));
  const ry = Math.max(2, Math.round(ryIn));
  const steps = Math.max(24, Math.min(200, Math.round(Math.max(rx, ry) * 3.8)));
  const sz = Math.max(1, Math.round(thickness));
  const cosR = Math.cos(rot);
  const sinR = Math.sin(rot);

  const drawPass = (stroke: string, pad: number) => {
    const ps = sz + pad * 2;
    const off = Math.floor(ps / 2);
    ctx.fillStyle = stroke;
    let lastX = 99999;
    let lastY = 99999;
    for (let i = 0; i <= steps; i++) {
      const a = aStart + ((aEnd - aStart) * i) / steps;
      const lx = Math.cos(a) * rx;
      const ly = Math.sin(a) * ry;
      const px = Math.round(cx + lx * cosR - ly * sinR);
      const py = Math.round(cy + lx * sinR + ly * cosR);
      if (px !== lastX || py !== lastY) {
        ctx.fillRect(px - off, py - off, ps, ps);
        lastX = px;
        lastY = py;
      }
    }
  };
  if (outlineCol) drawPass(outlineCol, 1);
  drawPass(col, 0);
}

/** Tapered Crescent Sabre Slash Blade (thick bright center, razor 1px tips, dark ink outline) */
export function pxCrescentSlash(
  ctx: CanvasRenderingContext2D,
  cxIn: number,
  cyIn: number,
  rIn: number,
  maxThick: number,
  rot: number,
  colOuter: string,
  colCore: string,
  outlineCol = '#0b0108'
) {
  const cx = Math.round(cxIn);
  const cy = Math.round(cyIn);
  const r = Math.max(6, Math.round(rIn));
  const steps = Math.max(26, Math.round(r * 2.2));
  const span = 1.35;

  const pass = (color: string, scale: number, extra: number) => {
    ctx.fillStyle = color;
    for (let i = 0; i <= steps; i++) {
      const u = i / steps;
      const a = rot - span + u * span * 2;
      const taper = Math.sin(u * Math.PI); // 0 at tips, 1 in middle
      const sz = Math.max(1, Math.round(taper * maxThick * scale) + extra);
      const off = Math.floor(sz / 2);
      const px = Math.round(cx + Math.cos(a) * r);
      const py = Math.round(cy + Math.sin(a) * r);
      ctx.fillRect(px - off, py - off, sz, sz);
    }
  };

  pass(outlineCol, 1, 2);
  pass(colOuter, 1, 0);
  pass(colCore, 0.45, 0);
}

/** Dual-Tone Bayer 4x4 Ordered-Dithered Atmospheric Border Vignette (center combat zone stays 100% open!) */
export function pxDitherVignette(
  ctx: CanvasRenderingContext2D,
  bw: number,
  bh: number,
  focusX: number,
  focusY: number,
  clearR: number,
  darkCol: string,
  rimCol: string,
  strength: number
) {
  if (strength <= 0.02) return;
  const maxD = Math.max(bw, bh) * 0.72;
  const span = Math.max(16, maxD - clearR);
  const step = bw > 340 ? 2 : 1;
  for (let y = 0; y < bh; y += step) {
    const dy = y - focusY;
    for (let x = 0; x < bw; x += step) {
      const dx = x - focusX;
      const distSq = dx * dx + dy * dy * 1.25;
      if (distSq < clearR * clearR) continue;
      const d = Math.sqrt(distSq);
      const norm = Math.min(1, (d - clearR) / span);
      const t = norm * strength;
      const bVal = BAYER4[(y >> (step > 1 ? 1 : 0)) & 3][(x >> (step > 1 ? 1 : 0)) & 3] / 16;
      if (t > bVal) {
        ctx.fillStyle = norm < 0.36 ? rimCol : darkCol;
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

/** Flickering Multi-Tone Pixel Flame Pillar + Floating Ember Pixels */
export function pxFlamePillar(
  ctx: CanvasRenderingContext2D,
  cxIn: number,
  baseYIn: number,
  widthIn: number,
  heightIn: number,
  frameIdx: number,
  colOuter: string,
  colMid: string,
  colCore: string
) {
  const cx = Math.round(cxIn);
  const by = Math.round(baseYIn);
  const w = Math.max(6, Math.round(widthIn));
  const h = Math.max(10, Math.round(heightIn));
  for (let row = 0; row < h; row += 2) {
    const u = row / h; // 0 bottom, 1 top
    const wave = Math.round(Math.sin(u * 5 - frameIdx * 0.85 + cx * 0.3) * (1 + u * 3));
    const span = Math.max(1, Math.round((w * 0.5) * (1 - u * 0.82) * (0.85 + 0.2 * Math.sin(u * 8 + frameIdx))));
    const y = by - row;
    // Dark outline edge
    ctx.fillStyle = '#0c0207';
    ctx.fillRect(cx + wave - span - 1, y, span * 2 + 2, 2);
    // Outer flame
    ctx.fillStyle = colOuter;
    ctx.fillRect(cx + wave - span, y, span * 2, 2);
    // Mid flame
    if (span >= 3 && u < 0.82) {
      const mSpan = Math.max(1, Math.round(span * 0.65));
      ctx.fillStyle = colMid;
      ctx.fillRect(cx + wave - mSpan, y, mSpan * 2, 2);
    }
    // White-hot core
    if (span >= 4 && u < 0.55) {
      const cSpan = Math.max(1, Math.round(span * 0.32));
      ctx.fillStyle = colCore;
      ctx.fillRect(cx + wave - cSpan, y, cSpan * 2, 2);
    }
  }
  // Rising spark embers above pillar
  for (let e = 0; e < 5; e++) {
    const ep = ((frameIdx * 0.14 + e * 0.2) % 1);
    const ex = cx + Math.round(Math.sin(e * 4.2 + frameIdx * 0.5) * (w * 0.55));
    const ey = by - h - Math.round(ep * 18);
    ctx.fillStyle = e % 2 === 0 ? colCore : colMid;
    ctx.fillRect(ex, ey, 2, 2);
  }
}

/** Multi-Ring Pixel Runic Magic Circle with Inner Star & Perimeter Runes */
export function pxRunicCircle(
  ctx: CanvasRenderingContext2D,
  cxIn: number,
  cyIn: number,
  rxIn: number,
  ryIn: number,
  rot: number,
  col1: string,
  col2: string,
  polySides = 6
) {
  const cx = Math.round(cxIn);
  const cy = Math.round(cyIn);
  const rx = Math.max(8, Math.round(rxIn));
  const ry = Math.max(4, Math.round(ryIn));
  pxRing(ctx, cx, cy, rx, ry, col1, 2, 0, Math.PI * 2, 0, '#07020c');
  pxRing(ctx, cx, cy, Math.round(rx * 0.78), Math.round(ry * 0.78), col2, 1);
  pxRing(ctx, cx, cy, Math.round(rx * 0.36), Math.round(ry * 0.36), col1, 1);
  // Inscribed polygon
  for (let k = 0; k < polySides; k++) {
    const a1 = rot + (k * Math.PI * 2) / polySides;
    const a2 = rot + ((k + 2) * Math.PI * 2) / polySides;
    pxLine(
      ctx,
      cx + Math.cos(a1) * rx * 0.76,
      cy + Math.sin(a1) * ry * 0.76,
      cx + Math.cos(a2) * rx * 0.76,
      cy + Math.sin(a2) * ry * 0.76,
      col2,
      1
    );
  }
  // 12 Perimeter rune blocks
  for (let g = 0; g < 12; g++) {
    const ga = rot + (g * Math.PI * 2) / 12;
    const gx = Math.round(cx + Math.cos(ga) * rx * 0.89);
    const gy = Math.round(cy + Math.sin(ga) * ry * 0.89);
    ctx.fillStyle = g % 2 === 0 ? col1 : col2;
    ctx.fillRect(gx - 1, gy - 1, 2, 2);
  }
}

/** Pixel Ground Impact Fissures + Flying Shatter Debris */
export function pxCrater(
  ctx: CanvasRenderingContext2D,
  txIn: number,
  tyIn: number,
  rIn: number,
  colRim: string,
  colGlow: string,
  progress: number
) {
  const tx = Math.round(txIn);
  const ty = Math.round(tyIn);
  const r = Math.max(8, Math.round(rIn * Math.min(1, progress * 1.4)));
  const fade = progress > 0.7 ? Math.max(0, 1 - (progress - 0.7) / 0.3) : 1;
  if (fade <= 0.05) return;
  for (let f = 0; f < 8; f++) {
    const fa = (f * Math.PI) / 4 + 0.25;
    const len = r * (f % 2 === 0 ? 1 : 0.72);
    const midX = tx + Math.cos(fa + 0.14) * len * 0.55;
    const midY = ty + Math.sin(fa + 0.14) * len * 0.32;
    const endX = tx + Math.cos(fa) * len;
    const endY = ty + Math.sin(fa) * len * 0.56;
    pxLine(ctx, tx, ty, midX, midY, colGlow, 2, '#09020a');
    pxLine(ctx, midX, midY, endX, endY, colRim, 1);
  }
  // Ejecting rock & spark blocks
  for (let d = 0; d < 10; d++) {
    const da = (d / 10) * Math.PI * 2 + 0.4;
    const dist = progress * r * 1.15;
    const arcY = -Math.sin(Math.min(1, progress * 1.2) * Math.PI) * (14 + (d % 3) * 6);
    const dx = Math.round(tx + Math.cos(da) * dist);
    const dy = Math.round(ty + Math.sin(da) * dist * 0.52 + arcY);
    pxRect(ctx, dx - 1, dy - 1, 3, 3, '#0a0208');
    pxRect(ctx, dx, dy, 2, 2, d % 2 === 0 ? colGlow : colRim);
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
  const segs = 7;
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

/** Crisp 5-Pixel Sakura Blossom */
export function pxSakura(ctx: CanvasRenderingContext2D, xIn: number, yIn: number, rIn: number, framePhase: number, petalCol: string, coreCol: string) {
  const x = Math.round(xIn);
  const y = Math.round(yIn);
  const r = Math.max(2, Math.round(rIn));
  for (let p = 0; p < 5; p++) {
    const a = (p * Math.PI * 2) / 5 + framePhase * 0.42;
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
  pxLine(ctx, tipX, tipY, gx, gy, bladeCol, 2, '#060312');
  pxLine(ctx, tipX, tipY, gx - c * 2, gy - s * 2, '#ffffff', 1);
  pxLine(ctx, gx - px * 4, gy - py * 4, gx + px * 4, gy + py * 4, hiltCol, 2, '#060312');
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
  pxLine(ctx, head.x - hc * 2, head.y - hs * 2, head.x - hc * 11 - hpx * 9, head.y - hs * 11 - hpy * 9, hornCol, 2, '#0a0106');
  pxLine(ctx, head.x - hc * 2, head.y - hs * 2, head.x - hc * 11 + hpx * 9, head.y - hs * 11 + hpy * 9, hornCol, 2, '#0a0106');
  pxLine(ctx, head.x, head.y - 1, head.x + hc * 11, head.y + hs * 11 - 1, bodyCol, 3, '#0a0106');
  const jawDrop = (Math.floor(stepEl / 110) % 2 === 0) ? 3 : 1;
  pxLine(ctx, head.x, head.y + jawDrop, head.x + hc * 9, head.y + hs * 9 + jawDrop, bellyCol, 2, '#0a0106');
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(Math.round(head.x + hc * 3 - hpx * 2), Math.round(head.y + hs * 3 - hpy * 2), 2, 2);
}

/** Draw Corner Pixel Silhouette Horizon (Mountains / Ruins / Pillars framing outer edges without blocking center) */
export function pxCornerHorizon(
  ctx: CanvasRenderingContext2D,
  bw: number,
  bh: number,
  barH: number,
  colFill: string,
  colRim: string,
  kind: 'peaks' | 'pillars' | 'city' | 'clouds'
) {
  const botY = bh - barH;
  if (kind === 'peaks') {
    for (const [cx, h, w] of [[24, 34, 48], [bw - 26, 38, 52], [68, 22, 34], [bw - 72, 24, 36]] as [number, number, number][]) {
      for (let row = 0; row < h; row += 2) {
        const hw = Math.max(2, Math.round((row / h) * (w * 0.5)));
        pxRect(ctx, cx - hw, botY - h + row, hw * 2, 2, colFill);
      }
      pxLine(ctx, cx - w * 0.5, botY, cx, botY - h, colRim, 1);
      pxLine(ctx, cx, botY - h, cx + w * 0.5, botY, colRim, 1);
    }
  } else if (kind === 'pillars') {
    for (const [px, pw, ph] of [[10, 12, 46], [28, 8, 30], [bw - 22, 12, 48], [bw - 38, 8, 32]] as [number, number, number][]) {
      pxRect(ctx, px, botY - ph, pw, ph, colFill);
      pxRect(ctx, px - 1, botY - ph, pw + 2, 2, colRim);
      pxRect(ctx, px + 2, botY - ph + 6, Math.max(2, pw - 4), 2, colRim);
    }
  } else if (kind === 'city') {
    for (const [px, pw, ph] of [[6, 14, 42], [22, 10, 28], [bw - 20, 14, 44], [bw - 34, 11, 30]] as [number, number, number][]) {
      pxRect(ctx, px, botY - ph, pw, ph, colFill);
      pxRect(ctx, px, botY - ph, pw, 1, colRim);
      for (let wy = 4; wy < ph - 4; wy += 5) {
        pxRect(ctx, px + 3, botY - ph + wy, 2, 2, colRim);
        if (pw >= 12) pxRect(ctx, px + pw - 5, botY - ph + wy, 2, 2, colRim);
      }
    }
  } else {
    for (const [cx, rx, ry] of [[24, 24, 10], [bw - 28, 26, 11], [58, 16, 7], [bw - 62, 18, 8]] as [number, number, number][]) {
      pxDisk(ctx, cx, botY - 4, rx, ry, colFill, colRim);
    }
  }
}
