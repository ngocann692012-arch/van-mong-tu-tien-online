import type { VfxEvent } from '../../../shared/protocol';

export interface ActiveVfx extends VfxEvent {
  startedAt: number;
}

export interface BurstParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  life: number;
  maxLife: number;
  gravity: number;
}

export interface ShockRing {
  x: number;
  y: number;
  maxRadius: number;
  color: string;
  life: number;
  maxLife: number;
}

export function getVfxDuration(v: ActiveVfx): number {
  if (v.kind === 'boss_telegraph') return (v.durationMs || 1350) / 1000;
  if (v.kind === 'thien_kiep') return 1.45;
  if (v.kind === 'dotpha') return 1.05;
  const sid = v.skillId || '';
  const isUltimate =
    v.kind === 'vankiem' ||
    v.kind === 'dao_whirl' ||
    v.kind === 'thuong_barrage' ||
    v.kind === 'phap_meteor' ||
    v.kind === 'cung_rain' ||
    v.kind === 'quat_tornado' ||
    v.kind === 'guitar_encore' ||
    v.kind === 'ngoclong_ulti' ||
    v.kind === 'ultraman_beam' ||
    v.kind === 'mio_amp_drop' ||
    v.kind === 'than_long' ||
    v.kind === 'vl_huyet_long' ||
    sid === 'fuwa_fuwa_encore' ||
    sid === 'cuu_thien_thanh_long' ||
    sid === 'spacium_beam' ||
    sid === 'mio_bass_solo' ||
    sid === 'than_long_huyet_anh' ||
    sid === 'vl_phong_rong_mau' ||
    sid === 'giang_son_nhu_hoa';
  if (
    sid === 'basic_guitar_chord3' ||
    sid === 'basic_spacium_beam' ||
    sid === 'basic_bass_amp3' ||
    sid === 'basic_huyet_combo3' ||
    sid === 'basic_vl_combo3'
  )
    return 0.78;
  if (
    v.casterSkinId === 'admin_yui' ||
    v.casterSkinId === 'special_thanhhuyen' ||
    v.casterSkinId === 'special_ultraman' ||
    v.casterSkinId === 'special_mio' ||
    v.casterSkinId === 'special_huyetnhan' ||
    v.casterSkinId === 'special_vuonglam' ||
    sid.startsWith('vl_') ||
    sid.includes('guitar') ||
    sid.includes('ngoclong') ||
    sid.includes('spacium') ||
    sid.includes('ultra_') ||
    sid.includes('mio_') ||
    sid.includes('bass') ||
    sid.includes('huyet_') ||
    sid === 'bai_huyet_vuc' ||
    sid === 'than_long_huyet_anh' ||
    sid === 'color_timer_surge' ||
    sid === 'nhip_dieu_khien' ||
    sid === 'khuong_nhac_phao' ||
    sid === 'tra_chieu_anh_dao' ||
    sid === 'fuwa_fuwa_encore' ||
    sid === 'thien_hoan_bich_ngoc' ||
    sid === 'thanh_long_xuat_uyen' ||
    sid === 'ngoc_lo_lien_hoa' ||
    sid === 'cuu_thien_thanh_long'
  ) {
    if (isUltimate && !sid.startsWith('basic_')) return 1.45;
    if (sid && !sid.startsWith('basic_')) return 0.98;
    return 0.58;
  }
  if (
    isUltimate ||
    sid === 'cuu_tieu_thien_loi' ||
    sid === 'liet_dia_tram' ||
    sid === 'than_long_xuat_thuy'
  ) {
    return 0.88;
  }
  if (sid && !sid.startsWith('basic_')) {
    return 0.65;
  }
  return 0.42;
}

function clamp01(n: number) {
  return Math.max(0, Math.min(1, n));
}

function drawFourPointSparkle(ctx: CanvasRenderingContext2D, x: number, y: number, size: number, color: string) {
  const s = Math.max(2, Math.round(size));
  const ix = Math.round(x);
  const iy = Math.round(y);
  ctx.fillStyle = color;
  ctx.fillRect(ix - 1, iy - s, 2, s * 2 + 1);
  ctx.fillRect(ix - s, iy - 1, s * 2 + 1, 2);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(ix - 1, iy - 1, 2, 2);
}

function drawPixelNote(ctx: CanvasRenderingContext2D, x: number, y: number, scale: number, color: string, beam = false) {
  ctx.save();
  ctx.translate(Math.round(x), Math.round(y));
  const s = Math.max(1.5, scale);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(-Math.round(3 * s), 0, Math.round(4 * s), Math.round(3 * s));
  ctx.fillRect(0, -Math.round(8 * s), Math.round(2 * s), Math.round(9 * s));
  ctx.fillStyle = color;
  ctx.fillRect(-Math.round(4 * s), Math.round(s * 0.4), Math.round(4 * s), Math.round(3 * s));
  if (beam) {
    ctx.fillRect(0, -Math.round(8 * s), Math.round(7 * s), Math.round(2 * s));
    ctx.fillRect(Math.round(6 * s), -Math.round(8 * s), Math.round(2 * s), Math.round(8 * s));
    ctx.fillRect(Math.round(3 * s), -Math.round(1 * s), Math.round(4 * s), Math.round(3 * s));
  } else {
    ctx.fillRect(Math.round(1.5 * s), -Math.round(8 * s), Math.round(3 * s), Math.round(2 * s));
    ctx.fillRect(Math.round(3 * s), -Math.round(6 * s), Math.round(2 * s), Math.round(2 * s));
  }
  ctx.restore();
}

function drawPixelSakuraPetal(ctx: CanvasRenderingContext2D, x: number, y: number, rot: number, size: number, color: string) {
  ctx.save();
  ctx.translate(Math.round(x), Math.round(y));
  ctx.rotate(rot);
  const s = Math.max(2, Math.round(size));
  ctx.fillStyle = color;
  ctx.fillRect(-s, -Math.round(s * 0.6), s * 2, s);
  ctx.fillStyle = '#fff0f7';
  ctx.fillRect(-Math.round(s * 0.4), -Math.round(s * 0.3), Math.max(2, Math.round(s * 0.8)), Math.max(2, Math.round(s * 0.6)));
  ctx.restore();
}

function drawPixelStar(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number, color: string, rot: number) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(rot);
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = (i * Math.PI) / 5 - Math.PI / 2;
    const rad = i % 2 === 0 ? r : r * 0.42;
    const px = Math.cos(a) * rad;
    const py = Math.sin(a) * rad;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.strokeStyle = color;
  ctx.lineWidth = Math.max(4, r * 0.14);
  ctx.stroke();
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = Math.max(2, r * 0.06);
  ctx.stroke();
  ctx.restore();
}

function drawDomainBackdrop(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  tintRgba: string,
  alpha = 1
) {
  ctx.save();
  ctx.translate(x, y + 6);
  ctx.scale(1, 0.5);
  ctx.globalAlpha *= alpha;
  const g = ctx.createRadialGradient(0, 0, radius * 0.1, 0, 0, radius);
  g.addColorStop(0, tintRgba);
  g.addColorStop(0.65, tintRgba.replace(/[\d.]+\)\s*$/, '0.22)'));
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(0, 0, radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawGroundRuneArray(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  rot: number,
  color: string,
  nodeCount = 8,
  alpha = 0.85
) {
  ctx.save();
  ctx.translate(x, y + 4);
  ctx.scale(1, 0.46);
  ctx.globalAlpha *= alpha * 0.92;

  // Outer dashed arcane ring with dark contrast backing so vivid runes never wash out on bright stone
  ctx.save();
  ctx.rotate(rot);
  ctx.setLineDash([16, 10]);
  ctx.strokeStyle = 'rgba(14, 8, 22, 0.5)';
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.arc(0, 0, radius, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = color;
  ctx.lineWidth = 4;
  ctx.stroke();
  ctx.restore();

  // Inner counter-rotating polygon + core circle (rich color, no white blowout)
  ctx.save();
  ctx.rotate(-rot * 1.4);
  ctx.strokeStyle = 'rgba(14, 8, 22, 0.42)';
  ctx.lineWidth = 4.5;
  ctx.beginPath();
  ctx.arc(0, 0, radius * 0.66, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = color;
  ctx.lineWidth = 2.5;
  ctx.stroke();
  ctx.beginPath();
  for (let i = 0; i <= nodeCount; i++) {
    const a = (i * Math.PI * 2) / nodeCount;
    const px = Math.cos(a) * radius * 0.88;
    const py = Math.sin(a) * radius * 0.88;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.strokeStyle = 'rgba(14, 8, 22, 0.45)';
  ctx.lineWidth = 5.5;
  ctx.stroke();
  ctx.strokeStyle = color;
  ctx.lineWidth = 3;
  ctx.stroke();
  for (let i = 0; i < nodeCount; i++) {
    const a = (i * Math.PI * 2) / nodeCount;
    drawFourPointSparkle(ctx, Math.cos(a) * radius * 0.88, Math.sin(a) * radius * 0.88, 5, color);
  }
  ctx.restore();
  ctx.restore();
}


function drawSkyBeam(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  outerColor: string,
  prog: number
) {
  const pulse = Math.sin(clamp01(prog) * Math.PI);
  const wOuter = width * (0.62 + 0.48 * pulse);
  const wCore = wOuter * 0.24;
  ctx.save();
  // Soft dark aura edge for contrast over bright maps
  const shadowGrad = ctx.createLinearGradient(x - wOuter * 0.68, 0, x + wOuter * 0.68, 0);
  shadowGrad.addColorStop(0, 'rgba(0,0,0,0)');
  shadowGrad.addColorStop(0.5, 'rgba(14, 6, 20, 0.36)');
  shadowGrad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = shadowGrad;
  ctx.fillRect(Math.round(x - wOuter * 0.68), Math.round(y - height), Math.round(wOuter * 1.36), Math.round(height));

  const grad = ctx.createLinearGradient(x - wOuter / 2, 0, x + wOuter / 2, 0);
  grad.addColorStop(0, 'rgba(0,0,0,0)');
  grad.addColorStop(0.28, outerColor);
  grad.addColorStop(0.5, outerColor);
  grad.addColorStop(0.72, outerColor);
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.globalAlpha *= 0.82;
  ctx.fillStyle = grad;
  ctx.fillRect(Math.round(x - wOuter / 2), Math.round(y - height), Math.round(wOuter), Math.round(height));
  // Thin semi-transparent gleam center instead of opaque white block
  ctx.fillStyle = 'rgba(255, 255, 255, 0.38)';
  ctx.fillRect(Math.round(x - wCore / 2), Math.round(y - height), Math.max(3, Math.round(wCore)), Math.round(height));
  ctx.restore();
}

function drawJaggedLightning(
  ctx: CanvasRenderingContext2D,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  color: string,
  seed: number,
  segments = 9,
  width = 6
) {
  ctx.save();
  const pts: [number, number][] = [[x0, y0]];
  for (let s = 1; s < segments; s++) {
    const t = s / segments;
    const jitter = Math.sin(t * 19 + seed * 7.3) * 20;
    const jx = x0 + (x1 - x0) * t + jitter;
    const jy = y0 + (y1 - y0) * t;
    pts.push([Math.round(jx / 3) * 3, Math.round(jy / 3) * 3]);
  }
  pts.push([x1, y1]);

  ctx.strokeStyle = 'rgba(14, 8, 24, 0.55)';
  ctx.lineWidth = width + 3;
  ctx.beginPath();
  pts.forEach(([px, py], i) => (i === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py)));
  ctx.stroke();

  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.stroke();

  ctx.strokeStyle = 'rgba(255, 255, 255, 0.58)';
  ctx.lineWidth = Math.max(1.5, width * 0.3);
  ctx.stroke();
  ctx.restore();
}

export interface SpecialVfxSheets {
  yui?: HTMLImageElement;
  thanhHuyen?: HTMLImageElement;
  ultraman?: HTMLImageElement;
  mio?: HTMLImageElement;
  huyetNhan?: HTMLImageElement;
  vuongLam?: HTMLImageElement;
  ultHuyetNhan?: HTMLImageElement;
  ultThanhHuyen?: HTMLImageElement;
  ultUltraman?: HTMLImageElement;
  ultYui?: HTMLImageElement;
  ultMio?: HTMLImageElement;
}

/** Silky high-FPS sub-frame interpolated sprite grid renderer for 12-frame Nano Banana & SSR VFX sheets */
function drawGridInterpFrame(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement | undefined,
  cols: number,
  cw: number,
  ch: number,
  floatFrame: number,
  maxFrame: number,
  cx: number,
  cy: number,
  dw: number,
  dh: number,
  rot = 0,
  flipX = false,
  alpha = 1,
  additive = false,
  gridY = 0
) {
  if (!img || !img.complete || img.naturalWidth === 0) return false;
  const clamped = Math.max(0, Math.min(maxFrame, floatFrame));
  const f0 = Math.floor(clamped);
  const f1 = Math.min(maxFrame, f0 + 1);
  const frac = clamped - f0;

  ctx.save();
  ctx.translate(Math.round(cx), Math.round(cy));
  if (rot) ctx.rotate(rot);
  if (flipX) ctx.scale(-1, 1);
  if (additive) ctx.globalCompositeOperation = 'lighter';
  ctx.imageSmoothingEnabled = true;

  const drawOne = (fi: number, a: number) => {
    if (a <= 0.02) return;
    const col = fi % cols;
    const row = Math.floor(fi / cols);
    ctx.globalAlpha = a * alpha;
    ctx.drawImage(img, col * cw, gridY + row * ch, cw, ch, -dw / 2, -dh / 2, dw, dh);
  };
  const a0 = additive ? 1 - frac : f1 !== f0 ? Math.min(1, (1 - frac) * 1.75) : 1;
  const a1 = additive ? frac : Math.min(1, frac * 1.75);
  drawOne(f0, a0);
  if (f1 !== f0) drawOne(f1, a1);
  ctx.restore();
  return true;
}

const ANIM_FRAMES = 8;

function animFrame(prog: number, loops = 1, offset = 0, clampEnd = false): number {
  const p = clamp01(prog);
  if (clampEnd) {
    return Math.min(ANIM_FRAMES - 1, Math.floor(p * ANIM_FRAMES));
  }
  return (Math.floor(p * ANIM_FRAMES * loops) + offset) % ANIM_FRAMES;
}

function drawAnimSheetFrame(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement | undefined,
  cellSize: number,
  row: number,
  frameIdx: number,
  x: number,
  y: number,
  size: number,
  rot = 0,
  additive = false,
  flipX = false,
  scaleY = 1,
  alphaMul = 1
) {
  if (!img || !img.complete || img.naturalWidth === 0 || alphaMul <= 0.01) return false;
  const col = ((frameIdx % ANIM_FRAMES) + ANIM_FRAMES) % ANIM_FRAMES;
  ctx.save();
  ctx.globalAlpha *= alphaMul;
  if (additive) ctx.globalCompositeOperation = 'lighter';
  ctx.imageSmoothingEnabled = false;
  ctx.translate(Math.round(x), Math.round(y));
  if (rot !== 0) ctx.rotate(rot);
  if (flipX || scaleY !== 1) ctx.scale(flipX ? -1 : 1, scaleY);
  ctx.drawImage(
    img,
    col * cellSize,
    row * cellSize,
    cellSize,
    cellSize,
    Math.round(-size / 2),
    Math.round(-size / 2),
    Math.round(size),
    Math.round(size)
  );
  ctx.restore();
  return true;
}

function drawYuiAnim(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement | undefined,
  row: number,
  frameIdx: number,
  x: number,
  y: number,
  size: number,
  rot = 0,
  additive = false,
  flipX = false,
  scaleY = 1,
  alphaMul = 1
) {
  return drawAnimSheetFrame(ctx, img, 80, row, frameIdx, x, y, size, rot, additive, flipX, scaleY, alphaMul);
}

function drawThAnim(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement | undefined,
  row: number,
  frameIdx: number,
  x: number,
  y: number,
  size: number,
  rot = 0,
  additive = false,
  flipX = false,
  scaleY = 1,
  alphaMul = 1
) {
  return drawAnimSheetFrame(ctx, img, 96, row, frameIdx, x, y, size, rot, additive, flipX, scaleY, alphaMul);
}

// Bát Hoang Lục Stage 1 Telegraph: locking ground warning circle + converging ring + cardinal ticks
function drawTelegraphRing(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  color: string,
  subProg: number
) {
  const p = clamp01(subProg);
  const fade = p < 0.8 ? 1 : (1 - p) / 0.2;
  ctx.save();
  ctx.translate(x, y + 4);
  ctx.scale(1, 0.46);
  ctx.globalAlpha *= 0.88 * fade;

  // Outer perimeter lock ring
  ctx.strokeStyle = 'rgba(14, 8, 22, 0.48)';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.arc(0, 0, radius, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = color;
  ctx.lineWidth = 3.5;
  ctx.stroke();

  // Converging inner energy ring
  const innerR = Math.max(8, radius * (1.25 - p * 0.95));
  ctx.strokeStyle = color;
  ctx.lineWidth = 2.5;
  ctx.setLineDash([12, 8]);
  ctx.beginPath();
  ctx.arc(0, 0, innerR, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);

  // 4 cardinal lock ticks
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2 + p * 0.9;
    ctx.strokeStyle = 'rgba(14, 8, 22, 0.5)';
    ctx.lineWidth = 4.5;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * (radius - 12), Math.sin(a) * (radius - 12));
    ctx.lineTo(Math.cos(a) * (radius + 8), Math.sin(a) * (radius + 8));
    ctx.stroke();
    ctx.strokeStyle = color;
    ctx.lineWidth = 2.5;
    ctx.stroke();
  }
  ctx.restore();
}

// Bát Hoang Lục Cửu Trùng Thiên Khuynh: stacked counter-rotating elliptical halos along a vertical pillar
function drawCounterRotatingHalos(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  baseR: number,
  height: number,
  count: number,
  primaryColor: string,
  accentColor: string,
  prog: number
) {
  const pulse = Math.sin(clamp01(prog) * Math.PI);
  for (let i = 0; i < count; i++) {
    const frac = (i + 0.55) / count;
    const hy = y - height * frac * 0.78 - 18;
    const hr = baseR * (1.05 - frac * 0.26) * (0.85 + 0.28 * pulse);
    const dir = i % 2 === 0 ? 1 : -1;
    const rot = dir * prog * Math.PI * (2.6 + i * 0.7);
    const col = i % 2 === 0 ? primaryColor : accentColor;

    ctx.save();
    ctx.translate(x, hy);
    ctx.scale(1, 0.34);
    ctx.globalAlpha *= 0.85 * Math.max(0.18, pulse);

    ctx.save();
    ctx.rotate(rot);
    ctx.setLineDash([22, 12]);
    ctx.strokeStyle = 'rgba(12, 6, 18, 0.45)';
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.arc(0, 0, hr, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = col;
    ctx.lineWidth = 5;
    ctx.stroke();
    ctx.restore();

    ctx.save();
    ctx.rotate(-rot * 1.25);
    ctx.strokeStyle = col;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(0, 0, hr * 0.82, 0, Math.PI * 2);
    ctx.stroke();
    for (let k = 0; k < 4; k++) {
      const a = (k * Math.PI) / 2;
      drawFourPointSparkle(ctx, Math.cos(a) * hr, Math.sin(a) * hr, 5, col);
    }
    ctx.restore();
    ctx.restore();
  }
}

// Crisp short-window radial impact burst ("Điểm Nhãn" / Star Ignition) — saturated core, no white blowout
function drawImpactFlashBurst(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  color: string,
  subProg: number
) {
  const p = clamp01(subProg);
  const env = Math.sin(p * Math.PI);
  if (env <= 0.02) return;
  ctx.save();
  ctx.globalAlpha *= env * 0.78;
  const r = radius * (0.4 + 0.65 * p);
  const grad = ctx.createRadialGradient(x, y, 2, x, y, r);
  grad.addColorStop(0, 'rgba(255, 255, 255, 0.45)');
  grad.addColorStop(0.28, color);
  grad.addColorStop(0.7, color);
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();

  // 8 razor-sharp colored rays with subtle glint
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4 + p * 0.35;
    const rayLen = r * (i % 2 === 0 ? 1.2 : 0.78);
    ctx.strokeStyle = 'rgba(14, 6, 18, 0.42)';
    ctx.lineWidth = i % 2 === 0 ? 5 : 3.5;
    ctx.beginPath();
    ctx.moveTo(x + Math.cos(a) * 6, y + Math.sin(a) * 6);
    ctx.lineTo(x + Math.cos(a) * rayLen, y + Math.sin(a) * rayLen);
    ctx.stroke();
    ctx.strokeStyle = color;
    ctx.lineWidth = i % 2 === 0 ? 3.2 : 2;
    ctx.stroke();
  }
  ctx.restore();
}

function drawLingeringEmbers(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  count: number,
  colors: string[],
  prog: number,
  seed: number
) {
  ctx.save();
  for (let i = 0; i < count; i++) {
    const a = (i * Math.PI * 2) / count + seed + prog * 1.4;
    const dist = radius * (0.25 + ((i * 37) % 100) / 135) * (0.7 + prog * 0.45);
    const ex = x + Math.cos(a) * dist;
    const ey = y - 10 + Math.sin(a) * dist * 0.42 - prog * (46 + (i % 4) * 18);
    const sz = 3 + ((i + Math.floor(prog * 10)) % 4);
    drawFourPointSparkle(ctx, ex, ey, sz, colors[i % colors.length]);
  }
  ctx.restore();
}

function renderThanhHuyenVfx(ctx: CanvasRenderingContext2D, v: ActiveVfx, prog: number, thImg?: HTMLImageElement, ultThImg?: HTMLImageElement) {
  const sid = v.skillId || '';
  const alpha = prog < 0.78 ? 1 : Math.max(0.06, (1 - prog) / 0.22);
  const JADE_DEEP = '#1d767a';
  const JADE_HOT = '#3c9e9f';
  const JADE_BRIGHT = '#72d8c5';
  const SILVER = '#b8a8dc';

  ctx.save();
  ctx.globalAlpha = alpha;

  // 1) Basic Attack: Ngọc Ảnh Trảm (8-frame jade_slash row 6 + undulating jade_ribbon row 2 + impact burst)
  if (sid.startsWith('basic_')) {
    const ang = v.angle ?? (v.tx !== undefined && v.ty !== undefined ? Math.atan2(v.ty - v.y, v.tx - v.x) : 0);
    const tx = v.tx ?? v.x + Math.cos(ang) * 185;
    const ty = v.ty ?? v.y + Math.sin(ang) * 185;
    const fly = clamp01(prog * 1.42);
    const cx = v.x + (tx - v.x) * fly;
    const cy = v.y - 26 + (ty - v.y) * fly;
    const slashF = animFrame(prog, 1, 0, true);
    const ribF = animFrame(prog, 1.5, 0);

    // Trailing jade ribbon wake
    drawThAnim(ctx, thImg, 2, ribF, cx - Math.cos(ang) * 32, cy - Math.sin(ang) * 32, 96, ang, false, false, 1, 0.92);
    // Crisp saturated pixel crescent (source-over)
    drawThAnim(ctx, thImg, 6, slashF, cx, cy, 114 + prog * 28, ang, false, false, 1, 0.98);

    if (prog > 0.45 && prog < 0.85) {
      drawImpactFlashBurst(ctx, tx, ty - 24, 38, JADE_HOT, (prog - 0.45) / 0.4);
    }
    drawLingeringEmbers(ctx, cx, cy + 12, 38, 5, [JADE_HOT, SILVER, JADE_BRIGHT], prog, 1.2);
    ctx.restore();
    return;
  }

  // 2) s1 Shield / Dash: Thiên Hoàn Bích Ngọc (jade_ribbon warp + blooming jade_lotus_ring row 0 + sacred halo_seal row 4)
  if (
    sid === 'kiem_dot' ||
    sid === 'thiet_bo_sam' ||
    sid === 'long_thuong_bich' ||
    sid === 'thuan_di_phap_tran' ||
    sid === 'mac_thuan_gioi' ||
    sid === 'dap_phong_bo' ||
    sid === 'phong_quyen_van' ||
    sid === 'thien_hoan_bich_ngoc'
  ) {
    if (v.tx !== undefined && v.ty !== undefined && Math.hypot(v.x - v.tx, v.y - v.ty) > 25) {
      const dashAng = Math.atan2(v.y - v.ty, v.x - v.tx);
      for (let i = 0; i < 3; i++) {
        const f = (i + 1) / 4;
        const rx = v.tx + (v.x - v.tx) * f;
        const ry = v.ty + (v.y - v.ty) * f - 24;
        drawThAnim(ctx, thImg, 2, animFrame(prog, 2, i * 2), rx, ry, 118, dashAng, false, false, 1, (1 - prog * 0.45) * 0.92);
      }
    }
    drawGroundRuneArray(ctx, v.x, v.y, 96, prog * Math.PI * 2.2, JADE_DEEP, 8, alpha * 0.92);
    const lotusF = animFrame(prog, 1.5, 0);
    const haloF = animFrame(prog, 2, 0);
    drawThAnim(ctx, thImg, 0, lotusF, v.x, v.y - 4, 152 + prog * 18, 0, false, false, 1, 0.96);
    drawThAnim(ctx, thImg, 4, haloF, v.x, v.y - 46, 126 + Math.sin(prog * Math.PI) * 24, prog * 0.7, false, false, 1, 0.96);
    for (let p = 0; p < 2; p++) {
      const a = prog * Math.PI * 3.2 + p * Math.PI;
      drawThAnim(ctx, thImg, 5, animFrame(prog, 2, p * 4), v.x + Math.cos(a) * 58, v.y - 26 + Math.sin(a) * 24, 72, a * 0.5, false);
    }
    drawLingeringEmbers(ctx, v.x, v.y, 72, 6, [JADE_HOT, SILVER], prog, 2.1);
    ctx.restore();
    return;
  }

  // 3) s3 Heal: Ngọc Lộ Liên Hoa (3-stage telegraph -> jade_pillars row 1 + blooming jade_lotus_ring row 0 + lotus_petals row 5)
  if (
    sid === 'thanh_tam_kiem' ||
    sid === 'huyet_chien' ||
    sid === 'chien_hon' ||
    sid === 'tu_nguyen_hoan' ||
    sid === 'tay_mac_hoi_xuan' ||
    sid === 'cam_lo_tien' ||
    sid === 'xuan_phong_hoa_vu' ||
    sid === 'ngoc_lo_lien_hoa'
  ) {
    if (prog < 0.22) {
      drawTelegraphRing(ctx, v.x, v.y, 108, JADE_HOT, prog / 0.22);
    }
    drawGroundRuneArray(ctx, v.x, v.y, 106, prog * 2.6, JADE_DEEP, 8, alpha * 0.92);
    if (prog > 0.14) {
      const stage2 = clamp01((prog - 0.14) / 0.86);
      drawSkyBeam(ctx, v.x, v.y, 46, 220, JADE_HOT, stage2);
      drawCounterRotatingHalos(ctx, v.x, v.y, 58, 175, 2, JADE_HOT, SILVER, stage2);
      drawThAnim(ctx, thImg, 1, animFrame(stage2, 2, 0), v.x, v.y - 46, 158, 0, false);
      drawThAnim(ctx, thImg, 0, animFrame(stage2, 1.5, 0), v.x, v.y - 2, 142, 0, false);
      drawThAnim(ctx, thImg, 5, animFrame(stage2, 2, 2), v.x - 18, v.y - 42 - stage2 * 44, 114, stage2 * 0.6, false);
      drawThAnim(ctx, thImg, 5, animFrame(stage2, 2, 5), v.x + 24, v.y - 28 - stage2 * 52, 98, -stage2 * 0.5, false);
    }
    drawLingeringEmbers(ctx, v.x, v.y, 88, 8, [JADE_HOT, JADE_BRIGHT, SILVER], prog, 3.4);
    ctx.restore();
    return;
  }

  // 4) s2 Burst / Pierce: Thanh Long Xuất Uyên (Stage 1 telegraph -> Stage 2 Animated Thanh Long + Điểm Nhãn flash -> Sky Pillar!)
  if (
    sid === 'thien_loi_kiem' ||
    sid === 'liet_dia_tram' ||
    sid === 'pha_quan_dot_kich' ||
    sid === 'cuu_tieu_thien_loi' ||
    sid === 'than_long_xuat_thuy' ||
    sid === 'tam_lien_tien' ||
    sid === 'long_quyen_phong' ||
    sid === 'thanh_long_xuat_uyen'
  ) {
    const sx = v.tx ?? v.x - 150;
    const sy = v.ty ?? v.y;
    const ex = v.x;
    const ey = v.y;
    const rad = Math.min(148, v.radius || 124);
    const facingRight = ex >= sx;

    // Stage 1: Target warning seal & dragon coil buildup
    if (prog < 0.24) {
      drawTelegraphRing(ctx, ex, ey, rad, JADE_HOT, prog / 0.24);
      drawThAnim(ctx, thImg, 4, animFrame(prog, 2), sx, sy - 32, 98 * (0.6 + prog * 1.6), prog * 2, false);
    }

    drawDomainBackdrop(ctx, ex, ey, rad * 1.1, 'rgba(8, 28, 34, 0.34)', Math.sin(prog * Math.PI));
    drawGroundRuneArray(ctx, ex, ey, rad, prog * 4.5, JADE_DEEP, 8, alpha);

    // Stage 2: Undulating Thanh Long surges from caster -> target!
    const fly = clamp01((prog - 0.1) / 0.44);
    const dx = sx + (ex - sx) * fly;
    const dy = sy - 30 + (ey - sy) * fly - Math.sin(fly * Math.PI) * 44;
    const dragF = animFrame(prog, 2.5, 0);

    // Ribbon spirit trail behind dragon
    drawThAnim(ctx, thImg, 2, animFrame(prog, 2, 1), (sx + dx) / 2, (sy + dy) / 2 - 14, 146, Math.atan2(ey - sy, ex - sx), false);
    // Animated Thanh Long (crisp source-over pigment)
    drawThAnim(ctx, thImg, 3, dragF, dx, dy, 182 + prog * 26, 0, false, facingRight, 1, 0.98);

    // "Điểm Nhãn" brief glint right as the dragon reaches peak arc
    if (prog > 0.28 && prog < 0.46) {
      drawImpactFlashBurst(ctx, dx + (facingRight ? 26 : -26), dy - 10, 52, JADE_HOT, (prog - 0.28) / 0.18);
    }

    // Impact eruption at target!
    if (prog > 0.36) {
      const imp = clamp01((prog - 0.36) / 0.64);
      if (imp < 0.24) {
        drawImpactFlashBurst(ctx, ex, ey - 18, 76, JADE_HOT, imp / 0.24);
      }
      drawSkyBeam(ctx, ex, ey, 54, 275, JADE_HOT, imp);
      drawCounterRotatingHalos(ctx, ex, ey, 72, 220, 3, JADE_HOT, SILVER, imp);
      drawThAnim(ctx, thImg, 1, animFrame(imp, 2, 0), ex, ey - 48, 152, 0, false);
      drawThAnim(ctx, thImg, 0, animFrame(imp, 1.5, 0), ex, ey - 6, 150, 0, false);
      drawThAnim(ctx, thImg, 5, animFrame(imp, 2, 3), ex, ey - 32 - imp * 40, 118, imp * 1.4, false);
    }
    drawLingeringEmbers(ctx, ex, ey, rad * 0.85, 10, [JADE_HOT, SILVER, JADE_BRIGHT], prog, 4.7);
    ctx.restore();
    return;
  }

  // 5) Ultimate s4: Thanh Long Ngọc Ảnh · Cửu Thiên (Full 3-Stage Bát Hoang Lục Spectacle!)
  const rad = Math.min(360, v.radius || 305);
  drawDomainBackdrop(ctx, v.x, v.y, rad * 1.05, 'rgba(6, 22, 30, 0.42)', Math.sin(clamp01(prog) * Math.PI));

  // Stage 1 (0..0.22): Arena lock telegraph + Sacred Halo ignition above Thanh Huyền
  if (prog < 0.26) {
    drawTelegraphRing(ctx, v.x, v.y, rad * 0.82, JADE_HOT, prog / 0.26);
  }
  drawGroundRuneArray(ctx, v.x, v.y, rad * 0.8, prog * Math.PI * 2.4, JADE_DEEP, 10, alpha);
  drawGroundRuneArray(ctx, v.x, v.y, rad * 0.5, -prog * Math.PI * 3.4, SILVER, 8, alpha);

  // Giant Sacred Halo Seal (row 4) manifests & pulses overhead throughout all 3 stages
  const haloSize = 164 + Math.sin(prog * Math.PI) * 52;
  drawThAnim(ctx, thImg, 4, animFrame(prog, 2.5), v.x, v.y - 84, haloSize, prog * 1.15, false);

  // Stage 2 & 3 (0.18..1.0): Cửu Trùng Sky Pillar + 4 Staggered Jade Pillars + Dual Orbiting Dragons + Lotus Storm!
  if (prog > 0.16) {
    const s2 = clamp01((prog - 0.16) / 0.84);
    if (s2 < 0.18) {
      drawImpactFlashBurst(ctx, v.x, v.y - 30, 118, JADE_HOT, s2 / 0.18);
    }
    // Colossal Sky Beam + 3 Counter-Rotating Halos
    drawSkyBeam(ctx, v.x, v.y, 76, 355, JADE_HOT, s2);
    drawCounterRotatingHalos(ctx, v.x, v.y, 112, 290, 3, JADE_HOT, SILVER, s2);

    // 4 Cardinal Surging Jade Pillars (staggered animation frames!)
    const pillarOffsets: [number, number, number][] = [
      [-104, -36, 0],
      [104, -36, 2],
      [-56, -68, 4],
      [56, -68, 6],
    ];
    for (const [ox, oy, fOff] of pillarOffsets) {
      drawThAnim(ctx, thImg, 1, animFrame(s2, 2.5, fOff), v.x + ox, v.y + oy, 150, 0, false, false, 1, 0.94);
    }

    // Center Blooming Jade Lotus Ring
    drawThAnim(ctx, thImg, 0, animFrame(s2, 2, 0), v.x, v.y + 4, 212, 0, false, false, 1, 0.96);

    // Dual Colossal Undulating Thanh Long Dragons spiraling across the AoE!
    for (let d = 0; d < 2; d++) {
      const a = s2 * Math.PI * 3.4 + d * Math.PI;
      const orbitR = rad * (0.28 + 0.42 * Math.sin(s2 * Math.PI * 0.85));
      const lx = v.x + Math.cos(a) * orbitR;
      const ly = v.y - 46 + Math.sin(a) * orbitR * 0.42 - s2 * 32;
      const tailA = a - 0.55;
      const tx = v.x + Math.cos(tailA) * orbitR;
      const ty = v.y - 42 + Math.sin(tailA) * orbitR * 0.42 - s2 * 26;
      const faceR = Math.sin(a) < 0;
      drawThAnim(ctx, thImg, 2, animFrame(s2, 3, d * 4), tx, ty, 140, Math.atan2(ly - ty, lx - tx), false, false, 1, 0.9);
      drawThAnim(ctx, thImg, 3, animFrame(s2, 3, d * 4), lx, ly, 194, 0, false, faceR, 1, 0.98);
    }

    // 6 Swirling Animated Lotus Petals around the arena
    for (let p = 0; p < 6; p++) {
      const a = s2 * 4.2 + (p * Math.PI) / 3;
      const px = v.x + Math.cos(a) * rad * (0.45 + 0.3 * s2);
      const py = v.y - 28 + Math.sin(a) * rad * 0.28 - s2 * 24;
      drawThAnim(ctx, thImg, 5, animFrame(s2, 2.5, p), px, py, 102, a * 0.7, false);
    }
    // Nano Banana 12-Frame SS Azure Jade Dragon Summon rising gracefully out of the Jade Lotus!
    if (ultThImg && ultThImg.complete && ultThImg.naturalWidth > 0) {
      const liftY = -58 - Math.sin(s2 * Math.PI) * 44;
      const sc = 0.88 + Math.sin(s2 * Math.PI) * 0.26;
      drawGridInterpFrame(ctx, ultThImg, 4, 288, 240, s2 * 11, 11, v.x, v.y + liftY, 490 * sc, 410 * sc, 0, false, 0.98, false);
    }
  }
  drawLingeringEmbers(ctx, v.x, v.y, rad * 0.78, 14, [JADE_HOT, JADE_BRIGHT, SILVER], prog, 6.3);
  ctx.restore();
}

function drawConcertStageFloor(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  prog: number,
  tint: string,
  accent: string
) {
  ctx.save();
  const tileCount = 6;
  const beat = 0.65 + 0.35 * Math.sin(prog * Math.PI * 10);
  for (let gx = -tileCount; gx <= tileCount; gx++) {
    for (let gy = -2; gy <= 2; gy++) {
      if ((Math.abs(gx) + Math.abs(gy)) % 2 !== 0) continue;
      const rx = gx * (radius * 0.14);
      const ry = gy * (radius * 0.085);
      if (Math.hypot(rx, ry * 2.2) > radius * 0.85) continue;
      ctx.fillStyle = (gx + gy) % 4 === 0 ? tint : accent;
      ctx.globalAlpha = 0.26 * beat * (1 - prog * 0.4);
      ctx.fillRect(x + rx - 10, y + ry - 5, 20, 10);
    }
  }
  // Concentric soundwave beat rings with rich saturated strokes
  for (let r = 0; r < 2; r++) {
    const waveP = (prog * 1.8 + r * 0.5) % 1;
    ctx.globalAlpha = (1 - waveP) * 0.82;
    ctx.strokeStyle = 'rgba(18, 6, 20, 0.42)';
    ctx.lineWidth = 4.5 - waveP * 1.5;
    ctx.beginPath();
    ctx.ellipse(x, y + 4, radius * (0.28 + waveP * 0.72), radius * (0.11 + waveP * 0.28), 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = r === 0 ? tint : accent;
    ctx.lineWidth = 3 - waveP * 1.5;
    ctx.stroke();
  }
  ctx.restore();
}

function drawConcertLaserSweeps(ctx: CanvasRenderingContext2D, x: number, y: number, span: number, height: number, prog: number) {
  ctx.save();
  const beamColors = ['#e0288c', '#e6a800', '#18b896'];
  for (let i = 0; i < 4; i++) {
    const side = i < 2 ? -1 : 1;
    const baseX = x + side * (span * (0.35 + (i % 2) * 0.3));
    const sway = Math.sin(prog * Math.PI * 3.5 + i * 1.4) * 55;
    const topX = x + sway + (i % 2 === 0 ? -38 : 38);
    ctx.globalAlpha = 0.26 * Math.sin(prog * Math.PI);
    ctx.fillStyle = beamColors[i % beamColors.length];
    ctx.beginPath();
    ctx.moveTo(baseX - 18, y + 8);
    ctx.lineTo(baseX + 18, y + 8);
    ctx.lineTo(topX + 46, y - height);
    ctx.lineTo(topX - 46, y - height);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

function renderYuiConcertVfx(ctx: CanvasRenderingContext2D, v: ActiveVfx, prog: number, yuiVfxImg?: HTMLImageElement, ultYuiImg?: HTMLImageElement) {
  const sid = v.skillId || '';
  const alpha = prog < 0.78 ? 1 : Math.max(0.06, (1 - prog) / 0.22);
  const PINK_HOT = '#e6288e';
  const PINK_SOFT = '#f482c4';
  const GOLD = '#ebb424';
  const MINT = '#22c4a0';

  ctx.save();
  ctx.globalAlpha = alpha;

  // 1) Basic Guitar Strum: 3-Fan Sonic Chord Waves + Phách 3 Power Chord Starburst!
  if (sid.startsWith('basic_')) {
    const isBeat3 = sid === 'basic_guitar_chord3' || v.kind === 'guitar_encore';
    const ang = v.angle ?? (v.tx !== undefined && v.ty !== undefined ? Math.atan2(v.ty - v.y, v.tx - v.x) : 0);
    const fly = clamp01(prog * 1.35);

    // 3 Diverging Fan Soundwave Chords flying out from Giita!
    for (const off of [-0.19, 0, 0.19]) {
      const a = ang + off;
      const dist = (isBeat3 ? 255 : 230) * fly;
      const wx = v.x + Math.cos(a) * dist;
      const wy = v.y - 24 + Math.sin(a) * dist;
      ctx.save();
      ctx.translate(wx, wy);
      ctx.rotate(a);
      ctx.strokeStyle = 'rgba(20, 8, 22, 0.45)';
      ctx.lineWidth = (off === 0 ? 7.5 : 5) * (1 - prog * 0.45);
      ctx.beginPath();
      ctx.arc(-10, 0, isBeat3 ? 24 : 18, -0.95, 0.95);
      ctx.stroke();
      ctx.strokeStyle = off === 0 ? (isBeat3 ? GOLD : PINK_HOT) : PINK_SOFT;
      ctx.lineWidth = (off === 0 ? 5 : 3.2) * (1 - prog * 0.45);
      ctx.stroke();
      ctx.restore();
      drawPixelNote(ctx, wx + 4, wy - Math.sin(prog * 9 + off * 10) * 10, off === 0 ? 1.8 : 1.3, off === 0 ? GOLD : PINK_SOFT, true);
    }

    const tx = v.tx ?? v.x + Math.cos(ang) * 195;
    const ty = v.ty ?? v.y + Math.sin(ang) * 195;
    const cx = v.x + (tx - v.x) * fly;
    const cy = v.y - 26 + (ty - v.y) * fly;
    drawYuiAnim(ctx, yuiVfxImg, 6, animFrame(prog, 1.3, 0, true), cx, cy, isBeat3 ? 114 : 92, ang, false, false, 1, 0.95);

    if (isBeat3 && prog > 0.28) {
      const imp = clamp01((prog - 0.28) / 0.72);
      drawYuiAnim(ctx, yuiVfxImg, 4, animFrame(imp, 1.6, 0), tx, ty - 34, 118 + imp * 34, imp * 1.8, false);
      drawConcertStageFloor(ctx, tx, ty, v.radius || 135, imp, PINK_HOT, GOLD);
    }
    for (let i = 0; i < 4; i++) {
      const pa = ang + (i - 1.5) * 0.48;
      drawPixelSakuraPetal(ctx, cx + Math.cos(pa) * (20 + prog * 24), cy + Math.sin(pa) * 20, prog * 7 + i, 3.6, i % 2 === 0 ? PINK_SOFT : MINT);
    }
    ctx.restore();
    return;
  }

  // 2) Skill s1: Rhythm Dash + Live Beat Equalizer Cage & Spotlights!
  if (
    sid === 'kiem_dot' ||
    sid === 'thiet_bo_sam' ||
    sid === 'long_thuong_bich' ||
    sid === 'thuan_di_phap_tran' ||
    sid === 'mac_thuan_gioi' ||
    sid === 'dap_phong_bo' ||
    sid === 'phong_quyen_van' ||
    sid === 'nhip_dieu_khien'
  ) {
    if (v.tx !== undefined && v.ty !== undefined && Math.hypot(v.x - v.tx, v.y - v.ty) > 25) {
      for (let i = 0; i < 7; i++) {
        const f = i / 6;
        const px = v.tx + (v.x - v.tx) * f;
        const py = v.ty + (v.y - v.ty) * f;
        drawPixelNote(ctx, px, py - 24 + Math.sin(i * 2 + prog * 8) * 14, 1.6, i % 2 === 0 ? PINK_HOT : GOLD, true);
      }
    }
    drawConcertStageFloor(ctx, v.x, v.y, 110, prog, PINK_HOT, GOLD);
    drawConcertLaserSweeps(ctx, v.x, v.y, 120, 210, prog);
    drawYuiAnim(ctx, yuiVfxImg, 0, animFrame(prog, 2.2, 0), v.x, v.y - 8, 138 + prog * 18, 0, false);
    drawYuiAnim(ctx, yuiVfxImg, 1, animFrame(prog, 3.5, 0), v.x - 58, v.y - 34, 96, 0, false, false, 1, 0.94);
    drawYuiAnim(ctx, yuiVfxImg, 1, animFrame(prog, 3.5, 3), v.x, v.y - 48 - Math.sin(prog * Math.PI) * 14, 120, 0, false);
    drawYuiAnim(ctx, yuiVfxImg, 1, animFrame(prog, 3.5, 5), v.x + 58, v.y - 34, 96, 0, false, false, 1, 0.94);
    drawLingeringEmbers(ctx, v.x, v.y, 76, 6, [PINK_HOT, GOLD, MINT], prog, 1.7);
    ctx.restore();
    return;
  }

  // 3) Skill s3: Ho-kago Sakura Tea Time (Canopy of Sakura Branches + Warm Teacup Glow & Soothing Notes!)
  if (
    sid === 'thanh_tam_kiem' ||
    sid === 'huyet_chien' ||
    sid === 'chien_hon' ||
    sid === 'tu_nguyen_hoan' ||
    sid === 'tay_mac_hoi_xuan' ||
    sid === 'cam_lo_tien' ||
    sid === 'xuan_phong_hoa_vu' ||
    sid === 'tra_chieu_anh_dao'
  ) {
    drawConcertStageFloor(ctx, v.x, v.y, 115, prog, PINK_SOFT, GOLD);
    const s2 = clamp01(prog);
    drawYuiAnim(ctx, yuiVfxImg, 5, animFrame(s2, 2, 0), v.x + 34, v.y - 40, 140, -0.1 + s2 * 0.14, false);
    drawYuiAnim(ctx, yuiVfxImg, 5, animFrame(s2, 2, 4), v.x - 36, v.y - 30, 122, 0.1 - s2 * 0.12, false, true);
    drawYuiAnim(ctx, yuiVfxImg, 2, animFrame(s2, 2.5, 1), v.x - 26, v.y - 40 - s2 * 48, 86, 0, false);
    drawYuiAnim(ctx, yuiVfxImg, 2, animFrame(s2, 2.5, 5), v.x + 28, v.y - 28 - s2 * 56, 78, 0.16, false);
    for (let k = 0; k < 10; k++) {
      const fallY = v.y - 95 + s2 * 105 + Math.sin(k * 2.1) * 18;
      const swayX = v.x + Math.sin(s2 * 5 + k * 1.3) * 58;
      drawPixelSakuraPetal(ctx, swayX, fallY, k + s2 * 4, 4.2, k % 2 === 0 ? PINK_SOFT : PINK_HOT);
    }
    drawLingeringEmbers(ctx, v.x, v.y, 82, 8, [PINK_SOFT, GOLD, PINK_HOT], prog, 2.9);
    ctx.restore();
    return;
  }

  // 4) Skill s2: Chord Cannon (Undulating Musical Staff Highway -> Stage Strobe Lasers & Pop-Star Pop!)
  if (
    sid === 'thien_loi_kiem' ||
    sid === 'liet_dia_tram' ||
    sid === 'pha_quan_dot_kich' ||
    sid === 'cuu_tieu_thien_loi' ||
    sid === 'than_long_xuat_thuy' ||
    sid === 'tam_lien_tien' ||
    sid === 'long_quyen_phong' ||
    sid === 'khuong_nhac_phao'
  ) {
    const sx = v.tx ?? v.x - 140;
    const sy = v.ty ?? v.y;
    const ex = v.x;
    const ey = v.y;
    const rad = Math.min(145, v.radius || 120);
    const ang = Math.atan2(ey - sy, ex - sx);

    drawConcertStageFloor(ctx, ex, ey, rad, prog, PINK_HOT, GOLD);

    const fly = clamp01((prog - 0.05) / 0.44);
    const mx = sx + (ex - sx) * fly;
    const my = sy - 26 + (ey - sy) * fly;
    const staffRot = Math.max(-0.55, Math.min(0.55, ang * 0.4));
    drawYuiAnim(ctx, yuiVfxImg, 3, animFrame(prog, 2.5, 0), mx, my, 158, staffRot, false);
    drawYuiAnim(ctx, yuiVfxImg, 2, animFrame(prog, 2.5, 2), (sx + mx) / 2, (sy + my) / 2 - 22, 86, 0, false);

    if (prog > 0.32) {
      const imp = clamp01((prog - 0.32) / 0.68);
      if (imp < 0.22) {
        drawImpactFlashBurst(ctx, ex, ey - 22, 74, GOLD, imp / 0.22);
      }
      drawConcertLaserSweeps(ctx, ex, ey, rad * 0.9, 250, imp);
      drawYuiAnim(ctx, yuiVfxImg, 4, animFrame(imp, 1.8, 0), ex, ey - 42, 134 + imp * 42, imp * 1.9, false);
      drawYuiAnim(ctx, yuiVfxImg, 1, animFrame(imp, 3.5, 2), ex - 44, ey - 18, 108, 0, false, false, 1, 0.94);
      drawYuiAnim(ctx, yuiVfxImg, 1, animFrame(imp, 3.5, 5), ex + 44, ey - 18, 108, 0, false, false, 1, 0.94);
    }
    drawLingeringEmbers(ctx, ex, ey, rad * 0.85, 10, [PINK_HOT, PINK_SOFT, GOLD, MINT], prog, 5.1);
    ctx.restore();
    return;
  }

  // 5) Ultimate s4: Fuwa Fuwa Encore! (Budokan Concert Stage Spectacle — NO Daoist Pillar!)
  const rad = Math.min(350, v.radius || 295);
  drawDomainBackdrop(ctx, v.x, v.y, rad * 1.05, 'rgba(28, 8, 28, 0.4)', Math.sin(clamp01(prog) * Math.PI));
  drawConcertStageFloor(ctx, v.x, v.y, rad * 0.86, prog, PINK_HOT, GOLD);
  drawYuiAnim(ctx, yuiVfxImg, 0, animFrame(prog, 3.2, 0), v.x, v.y + 4, 198, 0, false, false, 1, 0.95);

  if (prog > 0.14) {
    const s2 = clamp01((prog - 0.14) / 0.86);
    if (s2 < 0.16) {
      drawImpactFlashBurst(ctx, v.x, v.y - 44, 112, GOLD, s2 / 0.16);
    }

    // Sweeping Criss-Cross Concert Spotlights instead of single sky beam
    drawConcertLaserSweeps(ctx, v.x, v.y, rad * 0.85, 340, s2);

    // Nano Banana 12-Frame S Fuwa Fuwa Encore Concert Stage Centerpiece!
    if (ultYuiImg && ultYuiImg.complete && ultYuiImg.naturalWidth > 0) {
      const beatScale = 0.9 + Math.sin(s2 * Math.PI * 5) * 0.08 + Math.sin(s2 * Math.PI) * 0.16;
      drawGridInterpFrame(ctx, ultYuiImg, 4, 256, 256, s2 * 11, 11, v.x, v.y - 54, 430 * beatScale, 430 * beatScale, 0, false, 0.98, false);
    }

    // 8 Staggered Live-Beating Spectrum Equalizer Columns forming a Stage Arch!
    for (let e = 0; e < 8; e++) {
      const ea = Math.PI + ((e + 0.5) / 8) * Math.PI;
      const ex = v.x + Math.cos(ea) * 140;
      const ey = v.y - 26 + Math.sin(ea) * 48;
      drawYuiAnim(ctx, yuiVfxImg, 1, animFrame(s2, 3.8, e * 2), ex, ey, 114, 0, false, false, 1, 0.95);
    }

    // Rotating Pop-Star Emblem + Twin Smaller Orbiting Stars
    drawYuiAnim(ctx, yuiVfxImg, 4, animFrame(s2, 2.2, 0), v.x, v.y - 84, 174 + Math.sin(s2 * Math.PI) * 52, s2 * Math.PI * 1.4, false);

    // Twin Expanding Undulating Musical Staff Highways
    drawYuiAnim(ctx, yuiVfxImg, 3, animFrame(s2, 3.2, 0), v.x - 56 - 72 * s2, v.y - 54, 152, -0.28, false);
    drawYuiAnim(ctx, yuiVfxImg, 3, animFrame(s2, 3.2, 4), v.x + 56 + 72 * s2, v.y - 54, 152, 0.28, false, true);

    // Framing Blooming Sakura Branches
    drawYuiAnim(ctx, yuiVfxImg, 5, animFrame(s2, 2.2, 0), v.x + 82, v.y + 8, 144, -0.06, false);
    drawYuiAnim(ctx, yuiVfxImg, 5, animFrame(s2, 2.2, 4), v.x - 82, v.y + 8, 144, 0.06, false, true);

    for (let n = 0; n < 5; n++) {
      const na = s2 * Math.PI * 3.6 + (n * Math.PI * 2) / 5;
      const nx = v.x + Math.cos(na) * rad * 0.56;
      const ny = v.y - 36 + Math.sin(na) * rad * 0.24 - s2 * 28;
      drawYuiAnim(ctx, yuiVfxImg, 2, animFrame(s2, 3.2, n * 2), nx, ny, 86, 0, false);
    }

    for (let i = 0; i < 14; i++) {
      const a = (i * Math.PI * 2) / 14 + s2 * 4.8;
      const ox = v.x + Math.cos(a) * rad * (0.3 + 0.5 * s2);
      const oy = v.y - 24 + Math.sin(a) * rad * 0.28 - s2 * 38;
      if (i % 2 === 0) {
        drawPixelNote(ctx, ox, oy, 2.4, i % 4 === 0 ? GOLD : MINT, true);
      } else {
        drawPixelSakuraPetal(ctx, ox, oy, a * 2.2, 4.6, i % 3 === 0 ? PINK_HOT : PINK_SOFT);
      }
    }
  }
  drawLingeringEmbers(ctx, v.x, v.y, rad * 0.78, 14, [PINK_HOT, GOLD, MINT], prog, 7.2);
  ctx.restore();
}

function drawSingleRowVfxSprite(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement | undefined,
  col: number,
  x: number,
  y: number,
  size: number,
  rot = 0,
  additive = false,
  scaleX = 1,
  scaleY = 1
) {
  if (!img || !img.complete || img.naturalWidth === 0) return;
  ctx.save();
  ctx.translate(x, y);
  if (rot) ctx.rotate(rot);
  if (scaleX !== 1 || scaleY !== 1) ctx.scale(scaleX, scaleY);
  if (additive) ctx.globalCompositeOperation = 'lighter';
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(img, col * 64, 0, 64, 64, -size / 2, -size / 2, size, size);
  ctx.restore();
}

function renderUltramanVfx(ctx: CanvasRenderingContext2D, v: ActiveVfx, prog: number, ultraImg?: HTMLImageElement, ultUltraImg?: HTMLImageElement) {
  const sid = v.skillId || '';
  const alpha = prog < 0.78 ? 1 : Math.max(0.06, (1 - prog) / 0.22);
  const BLUE = '#226ce6';
  const CYAN = '#36c2f0';
  const ang = v.angle ?? (v.tx !== undefined && v.ty !== undefined ? Math.atan2(v.ty - v.y, v.tx - v.x) : 0);

  ctx.save();
  ctx.globalAlpha = alpha;

  // 1) Spacium Beam (Ultimate or 3rd-Hit Pulse Beam!)
  if (v.kind === 'ultraman_beam' || sid === 'spacium_beam' || sid === 'basic_spacium_beam') {
    const isUlt = sid === 'spacium_beam';
    const len = isUlt ? 600 : 500;
    const tx = v.tx ?? v.x + Math.cos(ang) * len;
    const ty = v.ty ?? v.y + Math.sin(ang) * len;
    const charge = clamp01(prog / 0.2);
    const fire = clamp01((prog - 0.14) / 0.18);

    if (isUlt) {
      drawDomainBackdrop(ctx, v.x + Math.cos(ang) * 180, v.y + Math.sin(ang) * 180, 320, 'rgba(6, 18, 42, 0.36)', Math.sin(prog * Math.PI));
    }

    // Charging cross-arm starburst at caster
    drawSingleRowVfxSprite(ctx, ultraImg, 5, v.x + Math.cos(ang) * 26, v.y - 24 + Math.sin(ang) * 26, (isUlt ? 118 : 76) * (0.6 + 0.5 * Math.sin(prog * Math.PI)), prog * 4.5, false);
    // Nano Banana 12-Frame SS Tia Spacium M78 Directional Laser Beam!
    if (isUlt && ultUltraImg && ultUltraImg.complete && ultUltraImg.naturalWidth > 0) {
      const midX = v.x + Math.cos(ang) * (len * 0.44);
      const midY = v.y - 24 + Math.sin(ang) * (len * 0.44);
      drawGridInterpFrame(ctx, ultUltraImg, 4, 360, 180, prog * 11, 11, midX, midY, len * 0.96, 250, ang, false, 0.98, false);
    }

    if (fire > 0) {
      const curX = v.x + (tx - v.x) * fire;
      const curY = v.y - 24 + (ty - v.y) * fire;
      const pulse = 1 + 0.16 * Math.sin(prog * 38);
      const beamW = (isUlt ? 42 : 24) * pulse * (1 - Math.max(0, prog - 0.75) * 2.4);

      ctx.save();
      ctx.lineCap = 'round';
      // Dark blue backing edge so cyan laser pops cleanly on pale floor
      ctx.strokeStyle = 'rgba(10, 28, 72, 0.42)';
      ctx.lineWidth = beamW * 1.9;
      ctx.beginPath();
      ctx.moveTo(v.x, v.y - 24);
      ctx.lineTo(curX, curY);
      ctx.stroke();
      // Deep cobalt glow
      ctx.strokeStyle = BLUE;
      ctx.lineWidth = beamW * 1.35;
      ctx.stroke();
      // Electric cyan mid layer
      ctx.strokeStyle = CYAN;
      ctx.lineWidth = beamW * 0.78;
      ctx.stroke();
      // Thin translucent white plasma filament
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.65)';
      ctx.lineWidth = Math.max(3, beamW * 0.24);
      ctx.stroke();
      ctx.restore();

      // Traced pixel beam segments & starburst impact
      const segs = isUlt ? 5 : 3;
      for (let i = 1; i <= segs; i++) {
        const tSeg = (i / segs) * fire;
        const sx = v.x + (tx - v.x) * tSeg;
        const sy = v.y - 24 + (ty - v.y) * tSeg;
        drawSingleRowVfxSprite(ctx, ultraImg, 4, sx, sy, isUlt ? 128 : 88, ang, false, 1.35, 1);
      }
      drawSingleRowVfxSprite(ctx, ultraImg, 5, curX, curY, (isUlt ? 175 : 112) * pulse, -prog * 5, false);
      drawSingleRowVfxSprite(ctx, ultraImg, 0, curX, curY + 12, isUlt ? 145 : 95, 0, false);
    } else {
      // Converging charge ring
      ctx.save();
      ctx.strokeStyle = CYAN;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(v.x, v.y - 24, 65 * (1 - charge * 0.72), 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
    ctx.restore();
    return;
  }

  // 2) M78 Light Pillar (Skill 2: ultra_pillar)
  if (v.kind === 'ultraman_pillar' || sid === 'ultra_pillar' || v.kind === 'loiphap') {
    const px = v.tx ?? v.x;
    const py = v.ty ?? v.y;
    const r = v.radius || 175;
    const slam = clamp01(prog * 2.4);
    ctx.save();
    const colW = (58 + Math.sin(prog * Math.PI) * 38) * (1 - prog * 0.35);
    const grad = ctx.createLinearGradient(px - colW, py, px + colW, py);
    grad.addColorStop(0, 'rgba(34,108,230,0)');
    grad.addColorStop(0.28, 'rgba(34,108,230,0.82)');
    grad.addColorStop(0.5, 'rgba(130,224,255,0.92)');
    grad.addColorStop(0.72, 'rgba(34,108,230,0.82)');
    grad.addColorStop(1, 'rgba(34,108,230,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(px - colW, py - 420 * slam, colW * 2, 420 * slam);
    ctx.restore();

    drawSingleRowVfxSprite(ctx, ultraImg, 2, px, py - 65, 195 * (0.7 + 0.4 * slam), 0, false, 1.1, 1.4);
    drawSingleRowVfxSprite(ctx, ultraImg, 1, px, py + 8, r * (0.85 + 0.55 * prog), 0, false, 1.35, 0.7);
    drawSingleRowVfxSprite(ctx, ultraImg, 0, px, py - 8, 165 * slam, 0, false);
    drawSingleRowVfxSprite(ctx, ultraImg, 5, px, py - 52, 130 * Math.sin(prog * Math.PI), prog * 4, false);
    ctx.restore();
    return;
  }

  // 3) Ultra Barrier / Color Timer Heal (Skills 1 & 3)
  if (v.kind === 'hothe' || v.kind === 'danhoi' || sid === 'ultra_barrier' || sid === 'color_timer_surge') {
    const isHeal = v.kind === 'danhoi' || sid === 'color_timer_surge';
    drawSingleRowVfxSprite(ctx, ultraImg, 1, v.x, v.y + 4, 155 * (0.75 + 0.4 * prog), 0, false, 1.3, 0.72);
    drawSingleRowVfxSprite(ctx, ultraImg, isHeal ? 5 : 0, v.x, v.y - 34 - prog * 22, 130 * (0.65 + 0.5 * Math.sin(prog * Math.PI)), prog * 3, false);
    ctx.save();
    ctx.strokeStyle = isHeal ? '#e6ad1e' : CYAN;
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.arc(v.x, v.y - 26, 36 + prog * 48, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
    ctx.restore();
    return;
  }

  // 4) Basic Attack: Glowing Cyan Crescent Slash!
  const fly = clamp01(prog * 1.4);
  const tx = v.tx ?? v.x + Math.cos(ang) * 260;
  const ty = v.ty ?? v.y + Math.sin(ang) * 260;
  const cx = v.x + (tx - v.x) * fly;
  const cy = v.y - 18 + (ty - v.y) * fly;
  drawSingleRowVfxSprite(ctx, ultraImg, 3, cx, cy, 102 + prog * 36, ang, false, 1.15, 1.15);
  drawSingleRowVfxSprite(ctx, ultraImg, 5, cx, cy, 72 * (1 - prog * 0.4), prog * 6, false);
  ctx.save();
  ctx.strokeStyle = BLUE;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(v.x, v.y - 18);
  ctx.lineTo(cx, cy);
  ctx.stroke();
  ctx.restore();
  ctx.restore();
}


function renderMioVfx(ctx: CanvasRenderingContext2D, v: ActiveVfx, prog: number, mioImg?: HTMLImageElement, ultMioImg?: HTMLImageElement) {
  const sid = v.skillId || '';
  const alpha = prog < 0.78 ? 1 : Math.max(0.06, (1 - prog) / 0.22);
  const VIOLET = '#6f42e8';
  const LAVENDER = '#b399ff';
  const ang = v.angle ?? (v.tx !== undefined && v.ty !== undefined ? Math.atan2(v.ty - v.y, v.tx - v.x) : 0);

  ctx.save();
  ctx.globalAlpha = alpha;

  // 1) Mio Bass Solo Ultimate & Amp Shockwave (Skill 2, Skill 4, 3rd-Beat Amp Drop)
  if (v.kind === 'mio_amp_drop' || sid === 'mio_bass_solo' || sid === 'mio_amp_shock' || sid === 'basic_bass_amp3') {
    const isUlt = sid === 'mio_bass_solo';
    const cx = isUlt ? v.x : v.tx ?? v.x;
    const cy = isUlt ? v.y : v.ty ?? v.y;
    const r = v.radius || (isUlt ? 420 : 165);
    const dropBounce = Math.abs(Math.sin(Math.min(1, prog * 2.2) * Math.PI)) * -28 * (1 - prog);

    if (isUlt) {
      drawDomainBackdrop(ctx, cx, cy, r * 0.9, 'rgba(18, 12, 42, 0.4)', Math.sin(prog * Math.PI));
    }

    // Nano Banana 12-Frame S Mio Giant Bass Amp Sky-Drop Overdrive!
    if (isUlt && ultMioImg && ultMioImg.complete && ultMioImg.naturalWidth > 0) {
      const skyDropY = prog < 0.22 ? -140 * (1 - prog / 0.22) : dropBounce;
      drawGridInterpFrame(ctx, ultMioImg, 4, 256, 256, prog * 11, 11, cx, cy - 48 + skyDropY, 430, 430, 0, false, 0.98, false);
    }

    // Expanding seismic bass shockwave rings
    ctx.save();
    for (let k = 0; k < (isUlt ? 3 : 2); k++) {
      const rp = clamp01(prog * 1.4 - k * 0.16);
      if (rp <= 0) continue;
      ctx.save();
      ctx.translate(cx, cy + 6);
      ctx.scale(1, 0.48);
      ctx.strokeStyle = 'rgba(16, 10, 36, 0.45)';
      ctx.lineWidth = (isUlt ? 8 : 6) * (1 - rp * 0.6);
      ctx.beginPath();
      ctx.arc(0, 0, 26 + rp * r * (isUlt ? 0.78 : 0.95), 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = k === 0 ? LAVENDER : VIOLET;
      ctx.lineWidth = (isUlt ? 5.5 : 3.5) * (1 - rp * 0.6);
      ctx.stroke();
      ctx.restore();
    }
    ctx.restore();

    // Ground ring + Equalizer + Pixel Bass Amp(s)!
    drawSingleRowVfxSprite(ctx, mioImg, 1, cx, cy + 8, (isUlt ? 240 : 155) * (0.8 + 0.4 * prog), 0, false, 1.35, 0.72);
    drawSingleRowVfxSprite(ctx, mioImg, 2, cx, cy - 36, (isUlt ? 185 : 120) * (0.85 + 0.25 * Math.sin(prog * 22)), 0, false);
    if (isUlt) {
      drawSingleRowVfxSprite(ctx, mioImg, 4, cx - 108, cy - 16 + dropBounce, 112, -0.06, false);
      drawSingleRowVfxSprite(ctx, mioImg, 4, cx + 108, cy - 16 + dropBounce, 112, 0.06, false);
      for (let i = 0; i < 4; i++) {
        const sa = prog * 3.8 + (i * Math.PI) / 2;
        const dist = 85 + prog * 150;
        drawSingleRowVfxSprite(ctx, mioImg, i % 2 === 0 ? 3 : 5, cx + Math.cos(sa) * dist, cy - 24 + Math.sin(sa) * dist * 0.55, 110, sa * 0.25, false);
      }
    } else {
      drawSingleRowVfxSprite(ctx, mioImg, 4, cx, cy - 14 + dropBounce, 96, 0, false);
      drawSingleRowVfxSprite(ctx, mioImg, 5, cx, cy - 34, 120 * Math.sin(prog * Math.PI), prog * 3, false);
    }
    ctx.restore();
    return;
  }

  // 2) Groove Shield & Lullaby Heal (Skills 1 & 3)
  if (v.kind === 'hothe' || v.kind === 'danhoi' || sid === 'mio_groove_shield' || sid === 'mio_lullaby') {
    drawSingleRowVfxSprite(ctx, mioImg, 1, v.x, v.y + 6, 155 * (0.8 + 0.35 * prog), 0, false, 1.3, 0.7);
    drawSingleRowVfxSprite(ctx, mioImg, 0, v.x, v.y - 34 - prog * 28, 128, Math.sin(prog * 6) * 0.14, false);
    drawSingleRowVfxSprite(ctx, mioImg, 2, v.x, v.y - 18, 110 * Math.sin(prog * Math.PI), 0, false);
    ctx.restore();
    return;
  }

  // 3) Basic Attack: Deep Indigo Bass Wave + Flying Musical Staff!
  const fly = clamp01(prog * 1.38);
  const tx = v.tx ?? v.x + Math.cos(ang) * 240;
  const ty = v.ty ?? v.y + Math.sin(ang) * 240;
  const cx = v.x + (tx - v.x) * fly;
  const cy = v.y - 16 + (ty - v.y) * fly;
  drawSingleRowVfxSprite(ctx, mioImg, 3, cx, cy, 112 + prog * 28, ang, false, 1.25, 1);
  drawSingleRowVfxSprite(ctx, mioImg, 0, cx, cy - 14, 78, Math.sin(prog * 10) * 0.2, false);
  ctx.save();
  ctx.strokeStyle = VIOLET;
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.arc(cx, cy, 24 + prog * 54, ang - 0.85, ang + 0.85);
  ctx.stroke();
  ctx.restore();
  ctx.restore();
}

function drawHuyetNhanInterpFrame(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement | undefined,
  row: number,
  frameFloat: number,
  x: number,
  y: number,
  size: number,
  rot = 0,
  additive = false,
  scaleX = 1,
  scaleY = 1,
  alphaMul = 1
) {
  if (!img || !img.complete || img.naturalWidth === 0 || alphaMul <= 0.01) return;
  const f0 = ((Math.floor(frameFloat) % 8) + 8) % 8;
  const f1 = (f0 + 1) % 8;
  const frac = frameFloat - Math.floor(frameFloat);
  const drawOne = (col: number, a: number) => {
    if (a <= 0.02) return;
    ctx.save();
    ctx.globalAlpha *= a * alphaMul;
    if (additive) ctx.globalCompositeOperation = 'lighter';
    ctx.imageSmoothingEnabled = false;
    ctx.translate(Math.round(x), Math.round(y));
    if (rot !== 0) ctx.rotate(rot);
    if (scaleX !== 1 || scaleY !== 1) ctx.scale(scaleX, scaleY);
    ctx.drawImage(img, col * 128, row * 128, 128, 128, Math.round(-size / 2), Math.round(-size / 2), Math.round(size), Math.round(size));
    ctx.restore();
  };
  const a0 = additive ? 1 - frac : Math.min(1, (1 - frac) * 1.75);
  const a1 = additive ? frac : Math.min(1, frac * 1.75);
  drawOne(f0, a0);
  if (frac > 0.04) drawOne(f1, a1);
}

function drawThanLongInterpFrame(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement | undefined,
  frameFloat: number,
  x: number,
  y: number,
  drawW: number,
  drawH: number,
  flipX = false,
  alphaMul = 1
) {
  if (!img || !img.complete || img.naturalWidth === 0 || alphaMul <= 0.01) return;
  const clamped = Math.max(0, Math.min(7, frameFloat));
  const f0 = Math.floor(clamped);
  const f1 = Math.min(7, f0 + 1);
  const frac = clamped - f0;
  const drawOne = (idx: number, a: number) => {
    if (a <= 0.02) return;
    const col = idx % 4;
    const row = Math.floor(idx / 4);
    const sx = col * 256;
    const sy = 512 + row * 160;
    ctx.save();
    ctx.globalAlpha *= a * alphaMul;
    ctx.imageSmoothingEnabled = false;
    ctx.translate(Math.round(x), Math.round(y));
    if (flipX) ctx.scale(-1, 1);
    ctx.drawImage(img, sx, sy, 256, 160, Math.round(-drawW / 2), Math.round(-drawH / 2), Math.round(drawW), Math.round(drawH));
    ctx.restore();
  };
  drawOne(f0, f1 !== f0 ? Math.min(1, (1 - frac) * 1.75) : 1);
  if (frac > 0.04 && f1 !== f0) drawOne(f1, Math.min(1, frac * 1.75));
}

function drawMahjongTileToken(ctx: CanvasRenderingContext2D, x: number, y: number, rot: number, glyph: string, scale = 1) {
  ctx.save();
  ctx.translate(Math.round(x), Math.round(y));
  ctx.rotate(rot);
  const w = Math.round(16 * scale);
  const h = Math.round(22 * scale);
  ctx.fillStyle = '#3a0a18';
  ctx.fillRect(-w / 2 - 2, -h / 2 - 2, w + 4, h + 4);
  ctx.fillStyle = '#fff0ea';
  ctx.fillRect(-w / 2, -h / 2, w, h);
  ctx.fillStyle = '#d91642';
  ctx.fillRect(-w / 2, h / 2 - 3, w, 3);
  ctx.font = `bold ${Math.round(12 * scale)}px monospace`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#c81038';
  ctx.fillText(glyph, 0, -1);
  ctx.restore();
}

function renderHuyetNhanVfx(ctx: CanvasRenderingContext2D, v: ActiveVfx, prog: number, hnImg?: HTMLImageElement, ultHnImg?: HTMLImageElement) {
  const sid = v.skillId || '';
  const alpha = prog < 0.8 ? 1 : Math.max(0.05, (1 - prog) / 0.2);
  const CRIMSON = '#d40a37';
  const SCARLET = '#f02950';
  const GOLD = '#eab338';
  const ang = v.angle ?? (v.tx !== undefined && v.ty !== undefined ? Math.atan2(v.ty - v.y, v.tx - v.x) : 0);

  ctx.save();
  ctx.globalAlpha = alpha;

  // 1) ULTIMATE: Thần Long · Huyết Ảnh (Row 4-5 Wide 256×160 Smooth Interpolated Blood Dragon + Blood Eye + Mahjong Storm!)
  if (v.kind === 'than_long' || sid === 'than_long_huyet_anh' || v.kind === 'vankiem') {
    const rad = Math.min(460, v.radius || 440);
    drawDomainBackdrop(ctx, v.x, v.y, rad * 1.02, 'rgba(32, 4, 14, 0.44)', Math.sin(clamp01(prog) * Math.PI));
    if (prog < 0.2) {
      drawTelegraphRing(ctx, v.x, v.y, rad * 0.85, CRIMSON, prog / 0.2);
    }
    drawGroundRuneArray(ctx, v.x, v.y, rad * 0.86, prog * Math.PI * 3.0, CRIMSON, 10, alpha);
    drawGroundRuneArray(ctx, v.x, v.y, rad * 0.54, -prog * Math.PI * 4.2, GOLD, 8, alpha * 0.9);

    // Smoothly interpolated swirling Blood Vortex at base (source-over)
    drawHuyetNhanInterpFrame(ctx, hnImg, 3, prog * 14, v.x, v.y + 8, rad * 0.95, prog * 2.4, false, 1.25, 0.56, 0.94);
    // Ascending Blood Eye above caster (source-over)
    drawHuyetNhanInterpFrame(ctx, hnImg, 2, prog * 10, v.x, v.y - 108, 175 + Math.sin(prog * Math.PI) * 36, 0, false, 1, 1, 0.98);

    if (prog > 0.1) {
      const s2 = clamp01((prog - 0.1) / 0.9);
      if (s2 < 0.18) {
        drawImpactFlashBurst(ctx, v.x, v.y - 36, 128, SCARLET, s2 / 0.18);
      }
      drawSkyBeam(ctx, v.x, v.y, 72, 370, CRIMSON, s2);
      drawCounterRotatingHalos(ctx, v.x, v.y, 128, 300, 3, CRIMSON, GOLD, s2);

      // Colossal 12-frame Nano Banana SSS Thần Long · Huyết Ảnh Summon soaring & lunging across the battlefield!
      const surgeScale = 0.86 + Math.sin(s2 * Math.PI) * 0.28;
      const lungeDist = s2 > 0.42 ? Math.sin(clamp01((s2 - 0.42) / 0.42) * Math.PI) * 145 : 0;
      const dxL = Math.cos(ang) * lungeDist;
      const dyL = Math.sin(ang) * lungeDist * 0.55;
      const flipLeft = Math.cos(ang) < -0.25;
      if (ultHnImg && ultHnImg.complete && ultHnImg.naturalWidth > 0) {
        drawGridInterpFrame(
          ctx,
          ultHnImg,
          4,
          320,
          240,
          s2 * 11,
          11,
          v.x + dxL,
          v.y - 84 + dyL,
          580 * surgeScale,
          435 * surgeScale,
          0,
          flipLeft,
          1.0,
          false
        );
      } else {
        const dragFrame = s2 * 7.0;
        drawThanLongInterpFrame(ctx, hnImg, dragFrame, v.x + 18 + dxL, v.y - 98 + dyL, 500 * surgeScale, 315 * surgeScale, flipLeft, 0.98);
      }

      // 4 Erupting Blood Spike Pillars (Huyết Liên) around the perimeter
      for (let i = 0; i < 4; i++) {
        const a = (i * Math.PI) / 2 + s2 * 1.4;
        const px = v.x + Math.cos(a) * rad * 0.44;
        const py = v.y + Math.sin(a) * rad * 0.24 - 24;
        drawHuyetNhanInterpFrame(ctx, hnImg, 1, s2 * 10 + i * 2, px, py, 165, 0, false, 1, 1, 0.94);
      }

      // 8 Orbiting Crimson Mahjong Tiles ("南", "中", "發", "白")
      const glyphs = ['南', '中', '發', '東', '西', '北', '萬', '中'];
      for (let m = 0; m < 8; m++) {
        const ma = s2 * Math.PI * 3.8 + (m * Math.PI) / 4;
        const mr = rad * (0.28 + 0.36 * Math.sin(s2 * Math.PI));
        const mx = v.x + Math.cos(ma) * mr;
        const my = v.y - 54 + Math.sin(ma) * mr * 0.42 - s2 * 24;
        drawMahjongTileToken(ctx, mx, my, ma + prog * 4, glyphs[m], 1.15);
      }
    }
    drawLingeringEmbers(ctx, v.x, v.y, rad * 0.82, 16, [SCARLET, CRIMSON, GOLD], prog, 7.1);
    ctx.restore();
    return;
  }

  // 2) SKILL 2: Huyết Ấn · Nhãn Giới (Row 2 — Blooming Giant Blood Eye + Crimson Vein Lightning + 6 Mahjong Seal Tiles)
  if (v.kind === 'huyet_an' || sid === 'huyet_an_nhan_gioi' || v.kind === 'loiphap') {
    const cx = v.x;
    const cy = v.y;
    const rad = Math.min(240, v.radius || 205);
    drawDomainBackdrop(ctx, cx, cy, rad * 1.15, 'rgba(30, 4, 14, 0.38)', Math.sin(prog * Math.PI));
    if (prog < 0.2) {
      drawTelegraphRing(ctx, cx, cy, rad, CRIMSON, prog / 0.2);
    }
    drawGroundRuneArray(ctx, cx, cy, rad * 0.9, prog * Math.PI * 3.2, CRIMSON, 8, alpha);
    drawSkyBeam(ctx, cx, cy, 52, 300, CRIMSON, prog);
    drawCounterRotatingHalos(ctx, cx, cy, rad * 0.56, 220, 2, CRIMSON, GOLD, prog);

    // Smooth 8-frame Blood Eye Domain centerpiece (source-over)
    const eyeSize = rad * (0.9 + Math.sin(prog * Math.PI) * 0.42);
    drawHuyetNhanInterpFrame(ctx, hnImg, 2, prog * 10, cx, cy - 58, eyeSize, 0, false, 1, 1, 0.98);
    // Secondary ground blood spike erupting beneath eye
    drawHuyetNhanInterpFrame(ctx, hnImg, 1, prog * 9, cx, cy - 16, rad * 1.05, 0, false, 1.1, 0.9, 0.9);

    // Crimson lightning veins radiating from the eye
    for (let b = 0; b < 4; b++) {
      const ba = (b * Math.PI) / 2 + prog * 2.2;
      drawJaggedLightning(ctx, cx, cy - 58, cx + Math.cos(ba) * rad * 0.82, cy - 12 + Math.sin(ba) * rad * 0.35, CRIMSON, prog * 14 + b, 6, 4);
    }
    const glyphs = ['南', '中', '發', '萬', '中', '南'];
    for (let m = 0; m < 6; m++) {
      const ma = prog * Math.PI * 4.2 + (m * Math.PI) / 3;
      drawMahjongTileToken(ctx, cx + Math.cos(ma) * rad * 0.62, cy - 42 + Math.sin(ma) * rad * 0.26, ma, glyphs[m], 1.0);
    }
    if (prog > 0.24 && prog < 0.48) {
      drawImpactFlashBurst(ctx, cx, cy - 56, 82, SCARLET, (prog - 0.24) / 0.24);
    }
    drawLingeringEmbers(ctx, cx, cy, rad * 0.85, 10, [SCARLET, CRIMSON, GOLD], prog, 2.8);
    ctx.restore();
    return;
  }

  // 3) SKILL 1: Huyết Xé · Huyết Liên (Row 1 — Crimson Dash Trail + Cross Slash + Rising Blood Spikes & Shield)
  if (v.kind === 'huyet_lien' || sid === 'huyet_xe_lien' || v.kind === 'hothe') {
    if (v.tx !== undefined && v.ty !== undefined && Math.hypot(v.x - v.tx, v.y - v.ty) > 20) {
      const dashAng = Math.atan2(v.y - v.ty, v.x - v.tx);
      ctx.save();
      ctx.strokeStyle = 'rgba(24, 4, 12, 0.45)';
      ctx.lineWidth = 17 * (1 - prog * 0.6);
      ctx.beginPath();
      ctx.moveTo(v.tx, v.ty - 24);
      ctx.lineTo(v.x, v.y - 24);
      ctx.stroke();
      ctx.strokeStyle = CRIMSON;
      ctx.lineWidth = 13 * (1 - prog * 0.6);
      ctx.stroke();
      ctx.strokeStyle = GOLD;
      ctx.lineWidth = 3 * (1 - prog * 0.6);
      ctx.stroke();
      ctx.restore();
      drawHuyetNhanInterpFrame(ctx, hnImg, 0, prog * 11, (v.x + v.tx) / 2, (v.y + v.ty) / 2 - 22, 138, dashAng, false, 1.25, 0.9, 0.94);
    }
    drawGroundRuneArray(ctx, v.x, v.y, 128, prog * Math.PI * 3, CRIMSON, 8, alpha);
    drawHuyetNhanInterpFrame(ctx, hnImg, 1, prog * 11, v.x, v.y - 32, 196 + prog * 28, 0, false, 1.1, 1.05, 0.98);

    // Razor "Thập Tự Huyết" Crimson Cross Slash flash
    ctx.save();
    const crossLen = 96 * Math.sin(clamp01(prog * 1.4) * Math.PI);
    ctx.strokeStyle = 'rgba(24, 4, 12, 0.48)';
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.moveTo(v.x - crossLen, v.y - 34);
    ctx.lineTo(v.x + crossLen, v.y - 34);
    ctx.moveTo(v.x, v.y - 34 - crossLen * 0.9);
    ctx.lineTo(v.x, v.y - 34 + crossLen * 0.9);
    ctx.stroke();
    ctx.strokeStyle = SCARLET;
    ctx.lineWidth = 6.5;
    ctx.stroke();
    ctx.strokeStyle = GOLD;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();

    drawLingeringEmbers(ctx, v.x, v.y, 92, 8, [SCARLET, CRIMSON, GOLD], prog, 5.1);
    ctx.restore();
    return;
  }

  // 4) SKILL 3 & 3rd-Hit Combo: Bài Huyết · Vực Huyết / Dòng Huyết (Row 3 — Swirling Blood Vortex + Orbiting Mahjong Circle)
  if (v.kind === 'vuc_huyet' || sid === 'bai_huyet_vuc' || sid === 'basic_huyet_combo3' || v.kind === 'danhoi') {
    const isCombo3 = sid === 'basic_huyet_combo3';
    const cx = isCombo3 ? v.tx ?? v.x : v.x;
    const cy = isCombo3 ? v.ty ?? v.y : v.y;
    const rad = isCombo3 ? v.radius || 165 : 148;
    drawGroundRuneArray(ctx, cx, cy, rad * 0.85, prog * Math.PI * 4.5, isCombo3 ? CRIMSON : GOLD, 8, alpha);
    drawHuyetNhanInterpFrame(ctx, hnImg, 3, prog * 15, cx, cy - 8, rad * 1.55, prog * 3.8, false, 1.15, 0.72, 0.96);
    if (!isCombo3) {
      drawSkyBeam(ctx, cx, cy, 44, 210, GOLD, prog);
      drawHuyetNhanInterpFrame(ctx, hnImg, 2, prog * 8, cx, cy - 56, 120, 0, false, 1, 1, 0.92);
    } else {
      drawHuyetNhanInterpFrame(ctx, hnImg, 0, prog * 12, cx, cy - 22, 165, ang, false, 1.15, 1.15, 0.96);
    }
    const glyphs = ['南', '中', '發', '東', '西', '北'];
    for (let m = 0; m < 6; m++) {
      const ma = -prog * Math.PI * 4.5 + (m * Math.PI) / 3;
      const rr = rad * (0.45 + 0.28 * Math.sin(prog * Math.PI));
      drawMahjongTileToken(ctx, cx + Math.cos(ma) * rr, cy - 28 + Math.sin(ma) * rr * 0.42, ma, glyphs[m], 0.95);
    }
    drawLingeringEmbers(ctx, cx, cy, rad * 0.75, 9, [SCARLET, CRIMSON, GOLD], prog, 3.9);
    ctx.restore();
    return;
  }

  // 5) BASIC ATTACK: Huyết Trảo (Row 0 — Smooth 8-frame Interpolated Crimson Crescent Claw + Flying Mahjong Seal)
  const fly = clamp01(prog * 1.48);
  const tx = v.tx ?? v.x + Math.cos(ang) * 245;
  const ty = v.ty ?? v.y + Math.sin(ang) * 245;
  const cx = v.x + (tx - v.x) * fly;
  const cy = v.y - 22 + (ty - v.y) * fly;

  drawHuyetNhanInterpFrame(ctx, hnImg, 0, prog * 10.5, cx, cy, 128 + prog * 36, ang, false, 1.18, 1.12, 0.98);
  // Crisp crimson motion ribbon behind claw
  ctx.save();
  ctx.strokeStyle = 'rgba(24, 4, 12, 0.45)';
  ctx.lineWidth = 9 * (1 - prog * 0.55);
  ctx.beginPath();
  ctx.moveTo(v.x, v.y - 22);
  ctx.lineTo(cx, cy);
  ctx.stroke();
  ctx.strokeStyle = CRIMSON;
  ctx.lineWidth = 6 * (1 - prog * 0.55);
  ctx.stroke();
  ctx.restore();

  drawMahjongTileToken(ctx, cx - Math.cos(ang) * 28, cy - Math.sin(ang) * 28, prog * 10, '南', 0.85);
  if (prog > 0.42 && prog < 0.82) {
    drawImpactFlashBurst(ctx, tx, ty - 22, 42, SCARLET, (prog - 0.42) / 0.4);
  }
  drawLingeringEmbers(ctx, cx, cy + 8, 42, 5, [SCARLET, CRIMSON, GOLD], prog, 1.6);
  ctx.restore();
}

/** SSR Exclusive VFX: Vương Lâm · Cổ Thần [SSR] — Pure Blood Red (Đỏ Máu) Trảm Nguyệt, Ma Trận, Huyết Ấn, Vực Thẳm & Rồng Máu */
function renderVuongLamVfx(ctx: CanvasRenderingContext2D, v: ActiveVfx, prog: number, vlImg?: HTMLImageElement) {
  const sid = v.skillId || '';
  const alpha = prog < 0.8 ? 1 : Math.max(0.05, (1 - prog) / 0.2);
  const DARK_BLOOD = '#7a0009';
  const BLOOD = '#b80012';
  const SCARLET = '#ec0814';
  const HOT_BLOOD = '#ff2a2a';
  const ang = v.angle ?? (v.tx !== undefined && v.ty !== undefined ? Math.atan2(v.ty - v.y, v.tx - v.x) : 0);

  ctx.save();
  ctx.globalAlpha = alpha;

  // 1) ULTIMATE SSR: Phóng Rồng Máu · Cổ Thần (Surging Blood-Red Ancient Dragon tearing 460px across battlefield!)
  if (v.kind === 'vl_huyet_long' || sid === 'vl_phong_rong_mau' || v.kind === 'vankiem') {
    const rad = Math.min(480, v.radius || 460);
    drawDomainBackdrop(ctx, v.x, v.y, rad * 1.04, 'rgba(30, 0, 4, 0.46)', Math.sin(clamp01(prog) * Math.PI));
    if (prog < 0.16) drawTelegraphRing(ctx, v.x, v.y, rad * 0.75, BLOOD, prog / 0.16);
    drawGroundRuneArray(ctx, v.x, v.y, rad * 0.78, prog * Math.PI * 3.4, BLOOD, 10, alpha);
    drawGroundRuneArray(ctx, v.x, v.y, rad * 0.48, -prog * Math.PI * 4.5, SCARLET, 6, alpha * 0.92);
    // Ancient God Deep Blood-Red Halos behind caster
    drawCounterRotatingHalos(ctx, v.x, v.y - 26, 118, 220, 3, BLOOD, DARK_BLOOD, prog);
    // Blood Formation eruption under caster (source-over -> rich blood red!)
    drawGridInterpFrame(ctx, vlImg, 8, 128, 128, prog * 7, 7, v.x, v.y - 12, 265, 265, 0, false, 0.98, false, 128);

    // Colossal Surging Blood Dragon racing forward along cast angle!
    const travel = Math.min(1, prog * 1.18);
    const surgeDist = 70 + travel * 290;
    const dx = v.x + Math.cos(ang) * surgeDist;
    const dy = v.y - 42 + Math.sin(ang) * surgeDist * 0.65;
    const flipX = Math.cos(ang) < 0;
    const drawRot = flipX ? ang - Math.PI : ang;
    const scale = 0.88 + Math.sin(travel * Math.PI) * 0.34;
    // Secondary dark-blood shadow dragon echo behind main dragon
    if (prog > 0.12) {
      const dx2 = v.x + Math.cos(ang) * (surgeDist - 90);
      const dy2 = v.y - 34 + Math.sin(ang) * (surgeDist - 90) * 0.65;
      drawGridInterpFrame(ctx, vlImg, 4, 256, 160, Math.max(0, prog * 7 - 1.2), 7, dx2, dy2, 410 * scale, 240 * scale, drawRot * 0.65, flipX, 0.72, false, 512);
    }
    drawGridInterpFrame(ctx, vlImg, 4, 256, 160, prog * 7, 7, dx, dy, 540 * scale, 320 * scale, drawRot * 0.65, flipX, 1.0, false, 512);
    // Visceral blood-red shockwave detonation near end of dragon lunge
    if (prog > 0.52) {
      const ep = clamp01((prog - 0.52) / 0.48);
      drawImpactFlashBurst(ctx, dx + Math.cos(ang) * 70, dy + Math.sin(ang) * 40, 145, SCARLET, ep);
      drawGridInterpFrame(ctx, vlImg, 8, 128, 128, 4 + ep * 3, 7, dx + Math.cos(ang) * 70, dy + Math.sin(ang) * 40, 325, 325, 0, false, 0.98, false, 256);
    }
    drawLingeringEmbers(ctx, dx, dy, 225, 20, [DARK_BLOOD, BLOOD, SCARLET, HOT_BLOOD], prog, 8.2);
    ctx.restore();
    return;
  }

  // 2) SKILL 2: Huyết Ấn (Triple Blood Seals & Crimson Ancient Sword Pillars)
  if (v.kind === 'vl_huyet_an' || sid === 'vl_huyet_an_kiem' || v.kind === 'loiphap') {
    const cx = v.tx ?? v.x;
    const cy = v.ty ?? v.y;
    const rad = Math.min(230, v.radius || 210);
    drawDomainBackdrop(ctx, cx, cy, rad * 1.1, 'rgba(30, 0, 4, 0.36)', Math.sin(prog * Math.PI));
    if (prog < 0.18) drawTelegraphRing(ctx, cx, cy, rad, BLOOD, prog / 0.18);
    drawGroundRuneArray(ctx, cx, cy, rad * 0.88, prog * Math.PI * 3.0, BLOOD, 8, alpha);
    drawSkyBeam(ctx, cx, cy, 56, 320, BLOOD, prog);
    drawGridInterpFrame(ctx, vlImg, 8, 128, 128, prog * 7, 7, cx, cy - 38, rad * 1.48, rad * 1.48, 0, false, 1.0, false, 256);
    drawLingeringEmbers(ctx, cx, cy, rad * 0.78, 14, [DARK_BLOOD, BLOOD, SCARLET, HOT_BLOOD], prog, 5.4);
    ctx.restore();
    return;
  }

  // 3) SKILL 1: Triệu Hồi Ma Trận (Dash + Blood Formation Pillar Eruption)
  if (v.kind === 'vl_ma_tran' || sid === 'vl_trieu_hoi_ma_tran' || v.kind === 'hothe') {
    const rad = Math.min(195, v.radius || 175);
    drawGroundRuneArray(ctx, v.x, v.y, rad * 0.86, prog * Math.PI * 3.2, BLOOD, 8, alpha);
    drawCounterRotatingHalos(ctx, v.x, v.y - 18, 72, 145, 2, SCARLET, DARK_BLOOD, prog);
    drawGridInterpFrame(ctx, vlImg, 8, 128, 128, prog * 7, 7, v.x, v.y - 22, rad * 1.52, rad * 1.52, 0, false, 0.98, false, 128);
    drawLingeringEmbers(ctx, v.x, v.y, rad * 0.72, 12, [DARK_BLOOD, SCARLET, HOT_BLOOD], prog, 4.1);
    ctx.restore();
    return;
  }

  // 4) SKILL 3: Vực Thẳm Huyết (Blood Abyss Vortex Heal)
  if (v.kind === 'vl_vuc_tham' || sid === 'vl_vuc_tham_huyet' || v.kind === 'danhoi') {
    drawGroundRuneArray(ctx, v.x, v.y, 132, -prog * Math.PI * 3.8, BLOOD, 6, alpha);
    drawSkyBeam(ctx, v.x, v.y, 46, 200, BLOOD, prog);
    drawGridInterpFrame(ctx, vlImg, 8, 128, 128, prog * 7, 7, v.x, v.y + 4, 295, 180, 0, false, 0.98, false, 384);
    drawLingeringEmbers(ctx, v.x, v.y - 18, 108, 14, [DARK_BLOOD, BLOOD, SCARLET, HOT_BLOOD], prog, 3.3);
    ctx.restore();
    return;
  }

  // 5) BASIC ATTACK: Trảm Nguyệt (Blood-Red Crescent Wave traveling to target + visceral blood slash flash)
  const dist = v.tx !== undefined && v.ty !== undefined ? Math.hypot(v.tx - v.x, v.ty - v.y) : 230;
  const tx = v.tx ?? v.x + Math.cos(ang) * dist;
  const ty = v.ty ?? v.y + Math.sin(ang) * dist;
  const travel = Math.min(1, prog * 1.45);
  const cx = v.x + (tx - v.x) * travel;
  const cy = v.y - 22 + (ty - v.y) * travel;
  const flipX = Math.cos(ang) < 0;
  const drawRot = flipX ? ang - Math.PI : ang;
  drawGridInterpFrame(ctx, vlImg, 8, 128, 128, prog * 7, 7, cx, cy, 160, 160, drawRot, flipX, 0.98, false, 0);
  if (sid === 'basic_vl_combo3' || prog > 0.5) {
    drawImpactFlashBurst(ctx, tx, ty - 18, sid === 'basic_vl_combo3' ? 78 : 44, SCARLET, clamp01((prog - 0.4) / 0.6));
  }
  drawLingeringEmbers(ctx, cx, cy + 8, 48, 7, [DARK_BLOOD, BLOOD, SCARLET], prog, 2.2);
  ctx.restore();
}

export function renderUniqueSkillVfx(
  ctx: CanvasRenderingContext2D,
  v: ActiveVfx,
  elapsedSec: number,
  sheets?: SpecialVfxSheets
) {
  const dur = getVfxDuration(v);
  if (elapsedSec >= dur) return false;
  const prog = clamp01(elapsedSec / dur);

  if (v.kind === 'boss_telegraph') {
    const rad = v.radius || 115;
    const ry = rad * 0.54;
    const fillR = rad * prog;
    const fillRy = ry * prog;
    const urgent = prog > 0.72;
    const pulse = 0.7 + 0.3 * Math.sin(prog * Math.PI * (urgent ? 18 : 8));
    ctx.save();
    // Base translucent red danger fill
    ctx.fillStyle = urgent ? 'rgba(255, 36, 72, 0.24)' : 'rgba(255, 56, 86, 0.14)';
    ctx.beginPath();
    ctx.ellipse(v.x, v.y, rad, ry, 0, 0, Math.PI * 2);
    ctx.fill();
    // Growing countdown inner circle
    ctx.fillStyle = urgent ? 'rgba(255, 72, 92, 0.44)' : 'rgba(255, 92, 72, 0.28)';
    ctx.beginPath();
    ctx.ellipse(v.x, v.y, Math.max(4, fillR), Math.max(2, fillRy), 0, 0, Math.PI * 2);
    ctx.fill();
    // Crisp outer warning rim
    ctx.strokeStyle = urgent ? `rgba(255, 230, 120, ${pulse})` : `rgba(255, 68, 96, ${pulse})`;
    ctx.lineWidth = urgent ? 4 : 3;
    ctx.setLineDash([10, 6]);
    ctx.beginPath();
    ctx.ellipse(v.x, v.y, rad, ry, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    // Inner crisp edge of countdown fill
    ctx.strokeStyle = 'rgba(255, 190, 110, 0.85)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(v.x, v.y, Math.max(4, fillR), Math.max(2, fillRy), 0, 0, Math.PI * 2);
    ctx.stroke();
    // Center warning icon
    ctx.font = '16px "DeterminationMono", "Chakra Petch", monospace';
    ctx.textAlign = 'center';
    ctx.fillStyle = urgent ? '#ffe875' : '#ff6884';
    ctx.strokeStyle = '#090c14';
    ctx.lineWidth = 3;
    const warnTxt = urgent ? '[!] NÉ NGAY!' : '[!] CẢNH BÁO';
    ctx.strokeText(warnTxt, Math.round(v.x), Math.round(v.y + 4));
    ctx.fillText(warnTxt, Math.round(v.x), Math.round(v.y + 4));
    ctx.restore();
    return true;
  }

  // Special Skins & Signature Weapons exclusive animations across every skill & basic attack!
  const sidCheck = v.skillId || '';
  if (
    v.kind !== 'thien_kiep' &&
    v.kind !== 'dotpha' &&
    (v.casterSkinId === 'special_vuonglam' ||
      v.kind === 'vl_tram_nguyet' ||
      v.kind === 'vl_ma_tran' ||
      v.kind === 'vl_huyet_an' ||
      v.kind === 'vl_vuc_tham' ||
      v.kind === 'vl_huyet_long' ||
      sidCheck.startsWith('vl_'))
  ) {
    renderVuongLamVfx(ctx, v, prog, sheets?.vuongLam);
    return true;
  }
  if (
    v.kind !== 'thien_kiep' &&
    v.kind !== 'dotpha' &&
    (v.casterSkinId === 'special_huyetnhan' ||
      v.kind === 'huyet_trao' ||
      v.kind === 'huyet_lien' ||
      v.kind === 'huyet_an' ||
      v.kind === 'vuc_huyet' ||
      v.kind === 'than_long' ||
      sidCheck.includes('huyet_') ||
      sidCheck === 'bai_huyet_vuc' ||
      sidCheck === 'than_long_huyet_anh')
  ) {
    renderHuyetNhanVfx(ctx, v, prog, sheets?.huyetNhan, sheets?.ultHuyetNhan);
    return true;
  }
  if (
    v.kind !== 'thien_kiep' &&
    v.kind !== 'dotpha' &&
    (v.casterSkinId === 'special_ultraman' ||
      v.kind === 'ultraman_slash' ||
      v.kind === 'ultraman_beam' ||
      v.kind === 'ultraman_pillar' ||
      sidCheck.includes('spacium') ||
      sidCheck.startsWith('ultra_') ||
      sidCheck === 'color_timer_surge')
  ) {
    renderUltramanVfx(ctx, v, prog, sheets?.ultraman, sheets?.ultUltraman);
    return true;
  }
  if (
    v.kind !== 'thien_kiep' &&
    v.kind !== 'dotpha' &&
    (v.casterSkinId === 'special_mio' ||
      v.kind === 'mio_bass_wave' ||
      v.kind === 'mio_amp_drop' ||
      sidCheck.includes('bass') ||
      sidCheck.startsWith('mio_'))
  ) {
    renderMioVfx(ctx, v, prog, sheets?.mio, sheets?.ultMio);
    return true;
  }
  if (
    v.kind !== 'thien_kiep' &&
    v.kind !== 'dotpha' &&
    (v.casterSkinId === 'admin_yui' ||
      v.kind === 'guitar_strum' ||
      v.kind === 'guitar_encore' ||
      sidCheck === 'basic_guitar' ||
      sidCheck === 'basic_guitar_chord3' ||
      sidCheck === 'nhip_dieu_khien' ||
      sidCheck === 'khuong_nhac_phao' ||
      sidCheck === 'tra_chieu_anh_dao' ||
      sidCheck === 'fuwa_fuwa_encore')
  ) {
    renderYuiConcertVfx(ctx, v, prog, sheets?.yui, sheets?.ultYui);
    return true;
  }
  if (
    v.kind !== 'thien_kiep' &&
    v.kind !== 'dotpha' &&
    (v.casterSkinId === 'special_thanhhuyen' ||
      v.kind === 'ngoclong_slash' ||
      v.kind === 'ngoclong_ulti' ||
      sidCheck === 'basic_ngoclong' ||
      sidCheck === 'thien_hoan_bich_ngoc' ||
      sidCheck === 'thanh_long_xuat_uyen' ||
      sidCheck === 'ngoc_lo_lien_hoa' ||
      sidCheck === 'cuu_thien_thanh_long')
  ) {
    renderThanhHuyenVfx(ctx, v, prog, sheets?.thanhHuyen, sheets?.ultThanhHuyen);
    return true;
  }

  const alpha = prog < 0.72 ? 1 : Math.max(0.08, (1 - prog) / 0.28);
  const sid = v.skillId || v.kind;
  ctx.save();
  ctx.globalAlpha = alpha;

  // Saturated Impact Pulse & Energy Halo for standard weapons (no additive white blowout!)
  if (v.kind !== 'thien_kiep' && v.kind !== 'dotpha' && prog < 0.45) {
    const fx = v.tx ?? v.x;
    const fy = v.ty ?? v.y;
    const fp = clamp01(prog / 0.45);
    ctx.save();
    ctx.globalAlpha = alpha * (1 - fp) * 0.78;
    ctx.strokeStyle = 'rgba(14, 8, 22, 0.45)';
    ctx.lineWidth = 6 * (1 - fp * 0.5);
    ctx.beginPath();
    ctx.arc(fx, fy - 12, 16 + fp * ((v.radius || 88) * 0.85), 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = v.color || '#3ec79a';
    ctx.lineWidth = 3.5 * (1 - fp * 0.5);
    ctx.stroke();
    ctx.restore();
  }

  // ================= THIEN KIEP & DOT PHA =================
  if (v.kind === 'thien_kiep') {
    const isMajor = (v.radius || 180) >= 240;
    const mainColor = v.color || (isMajor ? '#b876ff' : '#ffd56b');
    const rBase = isMajor ? 165 : 115;

    // Red/gold warning ring telegraph during first 25% of strike!
    if (prog < 0.28) {
      ctx.save();
      ctx.translate(v.x, v.y + 4);
      ctx.scale(1, 0.45);
      ctx.strokeStyle = '#ff3b5c';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(0, 0, rBase * (0.4 + prog * 2.1), 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Dark storm clouds overhead
    ctx.fillStyle = `rgba(18, 12, 34, ${0.78 * (1 - prog * 0.55)})`;
    ctx.fillRect(Math.round(v.x - rBase * 0.9), Math.round(v.y - 320), Math.round(rBase * 1.8), 48);
    ctx.fillStyle = mainColor;
    ctx.globalAlpha = Math.max(0.15, (1 - prog) * 0.6);
    ctx.fillRect(Math.round(v.x - rBase * 0.65), Math.round(v.y - 302), Math.round(rBase * 1.3), 12);
    ctx.globalAlpha = alpha;

    drawGroundRuneArray(ctx, v.x, v.y, rBase * (0.7 + prog * 0.3), prog * Math.PI * 2.4, mainColor, 8, alpha);
    const bolts = isMajor ? 5 : 3;
    for (let b = 0; b < bolts; b++) {
      const bxTop = v.x + (b - (bolts - 1) / 2) * 48 + Math.sin(prog * 18 + b * 5) * 14;
      const bxBot = v.x + (b - (bolts - 1) / 2) * 20;
      drawJaggedLightning(ctx, bxTop, v.y - 295, bxBot, v.y - 2, mainColor, prog * 8 + b, 9, b === Math.floor(bolts / 2) ? 9 : 6);
    }
    if (isMajor && prog > 0.2 && prog < 0.7) {
      drawSkyBeam(ctx, v.x, v.y, 44, 310, mainColor, (prog - 0.2) / 0.5);
    }
    ctx.restore();
    return true;
  }

  if (v.kind === 'dotpha') {
    const r = 155;
    drawGroundRuneArray(ctx, v.x, v.y, r * (0.6 + 0.4 * prog), prog * Math.PI * 3, '#ffe26b', 10, alpha);
    drawSkyBeam(ctx, v.x, v.y, 76, 360, '#f5c451', prog);
    // Ascending golden lotus petals around cultivator
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI * 2) / 8 + prog * 3;
      const px = v.x + Math.cos(a) * (48 + prog * 70);
      const py = v.y - 10 - prog * 110 + Math.sin(a) * 24;
      drawFourPointSparkle(ctx, px, py, 6, i % 2 === 0 ? '#ffe875' : '#72ffe0');
    }
    ctx.restore();
    return true;
  }

  // ================= 1. KIEM =================
  if (sid === 'basic_kiem' || v.kind === 'kiemkhi') {
    const tx = v.tx ?? v.x + 160;
    const ty = v.ty ?? v.y;
    const ang = Math.atan2(ty - v.y, tx - v.x);
    const fly = clamp01(prog * 1.45);
    const cx = v.x + (tx - v.x) * fly;
    const cy = v.y - 24 + (ty - v.y) * fly;
    const col = v.color || '#3ec79a';
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(ang);
    ctx.strokeStyle = 'rgba(12, 22, 32, 0.5)';
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.arc(-8, 0, 28, -1.1, 1.1);
    ctx.stroke();
    ctx.strokeStyle = col;
    ctx.lineWidth = 7.5;
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.65)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(-5, 0, 26, -0.85, 0.85);
    ctx.stroke();
    ctx.restore();
    if (fly > 0.75) {
      drawFourPointSparkle(ctx, tx, ty - 22, 10 * (1 - prog * 0.5), col);
    }
    ctx.restore();
    return true;
  }

  if (sid === 'kiem_dot') {
    // Ghost dash afterimages + orbiting spinning sword shield
    if (v.tx !== undefined && v.ty !== undefined) {
      for (let i = 0; i < 4; i++) {
        const f = i / 3;
        const ax = v.tx + (v.x - v.tx) * f;
        const ay = v.ty + (v.y - v.ty) * f;
        ctx.fillStyle = `rgba(62, 199, 154, ${(1 - prog) * (0.28 + f * 0.25)})`;
        ctx.fillRect(Math.round(ax - 10), Math.round(ay - 44), 20, 42);
      }
    }
    drawGroundRuneArray(ctx, v.x, v.y, 72, prog * Math.PI * 3, '#2da880', 6, alpha);
    ctx.save();
    for (let s = 0; s < 4; s++) {
      const a = prog * Math.PI * 5 + (s * Math.PI) / 2;
      const sx = v.x + Math.cos(a) * 44;
      const sy = v.y - 26 + Math.sin(a) * 20;
      ctx.save();
      ctx.translate(sx, sy);
      ctx.rotate(a + Math.PI / 2);
      ctx.fillStyle = '#1d7a5e';
      ctx.fillRect(-3, -15, 6, 26);
      ctx.fillStyle = '#48deb0';
      ctx.fillRect(-2, -14, 4, 24);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.7)';
      ctx.fillRect(-1, -12, 2, 18);
      ctx.restore();
    }
    ctx.restore();
    ctx.restore();
    return true;
  }

  if (sid === 'thien_loi_kiem') {
    const col = v.color || '#8c52ff';
    drawGroundRuneArray(ctx, v.x, v.y, 112, prog * 4, col, 8, alpha);
    drawJaggedLightning(ctx, v.x - 18, v.y - 280, v.x, v.y - 12, col, prog * 12, 8, 8);
    drawJaggedLightning(ctx, v.x + 22, v.y - 270, v.x + 8, v.y - 8, '#3ec79a', prog * 15 + 3, 7, 5);
    // Giant spirit thunder-sword plunging down!
    const swordY = v.y - 240 + Math.min(1, prog * 2.1) * 232;
    ctx.save();
    ctx.fillStyle = 'rgba(18, 10, 36, 0.55)';
    ctx.fillRect(Math.round(v.x - 11), Math.round(swordY - 84), 22, 86);
    ctx.fillStyle = col;
    ctx.fillRect(Math.round(v.x - 9), Math.round(swordY - 82), 18, 82);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.65)';
    ctx.fillRect(Math.round(v.x - 3), Math.round(swordY - 78), 6, 76);
    ctx.fillStyle = '#e6b822';
    ctx.fillRect(Math.round(v.x - 20), Math.round(swordY - 82), 40, 8);
    ctx.restore();
    ctx.restore();
    return true;
  }

  if (sid === 'thanh_tam_kiem' || sid === 'huyet_chien' || sid === 'chien_hon' || sid === 'tu_nguyen_hoan' || sid === 'tay_mac_hoi_xuan' || sid === 'cam_lo_tien' || sid === 'xuan_phong_hoa_vu') {
    // Distinct per-sect s3 healing/recovery animations!
    const r = sid === 'xuan_phong_hoa_vu' ? (v.radius || 220) * (0.3 + 0.7 * prog) : 84;
    const mainC = v.color || '#3ec79a';
    drawGroundRuneArray(ctx, v.x, v.y, r, prog * 2.5, mainC, 8, alpha);
    if (sid === 'huyet_chien') {
      // Swirling crimson blood-flame spirals inward into caster
      ctx.save();
      for (let i = 0; i < 6; i++) {
        const a = prog * 7 + (i * Math.PI) / 3;
        const dist = (1 - prog) * 85;
        ctx.fillStyle = i % 2 === 0 ? '#e01f4a' : '#ebb424';
        ctx.fillRect(Math.round(v.x + Math.cos(a) * dist) - 4, Math.round(v.y - 26 + Math.sin(a) * dist * 0.6) - 4, 8, 8);
      }
      ctx.restore();
    } else if (sid === 'chien_hon') {
      // Glowing War Banner staff materializing behind caster
      ctx.save();
      ctx.fillStyle = '#ebb424';
      ctx.fillRect(Math.round(v.x + 28), Math.round(v.y - 115), 4, 115);
      ctx.fillStyle = '#df3124';
      ctx.fillRect(Math.round(v.x + 32), Math.round(v.y - 110), 28, 36);
      ctx.fillStyle = '#fff0b8';
      ctx.fillRect(Math.round(v.x + 38), Math.round(v.y - 102), 16, 4);
      ctx.restore();
    } else if (sid === 'tu_nguyen_hoan') {
      // Starlight constellation above pouring azure droplets down
      ctx.save();
      for (let s = 0; s < 5; s++) {
        const sx = v.x - 42 + s * 21;
        const sy = v.y - 125 + (s % 2) * 14;
        drawFourPointSparkle(ctx, sx, sy, 6, '#369be6');
        const dropY = sy + ((prog * 110 + s * 18) % 105);
        ctx.fillStyle = '#369be6';
        ctx.fillRect(Math.round(sx - 2), Math.round(dropY), 4, 12);
      }
      ctx.restore();
    } else if (sid === 'tay_mac_hoi_xuan') {
      // Blooming 8-petal Ink-Pink Lotus beneath caster
      ctx.save();
      ctx.translate(v.x, v.y + 2);
      ctx.scale(1, 0.5);
      for (let p = 0; p < 8; p++) {
        ctx.save();
        ctx.rotate((p * Math.PI) / 4 + prog * 0.8);
        ctx.fillStyle = p % 2 === 0 ? '#e65b9c' : '#26ba98';
        ctx.fillRect(-10, Math.round(14 + prog * 26), 20, 26);
        ctx.restore();
      }
      ctx.restore();
    } else if (sid === 'cam_lo_tien') {
      // Emerald Spirit Cloud + healing mist rain drops
      ctx.fillStyle = 'rgba(44, 196, 86, 0.65)';
      ctx.fillRect(Math.round(v.x - 48), Math.round(v.y - 115), 96, 18);
      for (let d = 0; d < 8; d++) {
        const dx = v.x - 36 + d * 10;
        const dy = v.y - 95 + ((prog * 100 + d * 14) % 90);
        ctx.fillStyle = d % 2 === 0 ? '#c2f7cc' : '#2ec45a';
        ctx.fillRect(Math.round(dx), Math.round(dy), 3, 10);
      }
    } else {
      // Ascending jade light pillar & orbiting healing sparkles
      drawSkyBeam(ctx, v.x, v.y, 44, 175, mainC, prog);
      for (let k = 0; k < 6; k++) {
        const a = prog * 6 + k * 1.05;
        drawFourPointSparkle(ctx, v.x + Math.cos(a) * 52, v.y - 20 - prog * 65 + Math.sin(a) * 18, 5, mainC);
      }
    }
    ctx.restore();
    return true;
  }

  if (sid === 'van_kiem_quy_tong' || v.kind === 'vankiem') {
    const rad = Math.min(340, v.radius || 320);
    drawDomainBackdrop(ctx, v.x, v.y, rad * 1.05, 'rgba(8, 18, 38, 0.42)', Math.sin(clamp01(prog) * Math.PI));
    drawGroundRuneArray(ctx, v.x, v.y, rad * 0.72, prog * Math.PI * 2.5, '#2b9be6', 10, alpha);
    drawGroundRuneArray(ctx, v.x, v.y, rad * 0.42, -prog * Math.PI * 3, '#e6b822', 6, alpha);
    drawSkyBeam(ctx, v.x, v.y, 62, 270, '#2b9be6', prog);
    // 14 spectral swords raining down & fanning across AoE
    ctx.save();
    for (let i = 0; i < 14; i++) {
      const a = (i * Math.PI * 2) / 14;
      const d = rad * (0.2 + 0.65 * Math.min(1, prog * 1.3));
      const tx = v.x + Math.cos(a) * d;
      const ty = v.y + Math.sin(a) * d * 0.52;
      const fall = (1 - clamp01(prog * 1.6 - (i % 4) * 0.12)) * 220;
      ctx.fillStyle = 'rgba(12, 22, 38, 0.5)';
      ctx.fillRect(Math.round(tx - 4), Math.round(ty - fall - 45), 8, 46);
      ctx.fillStyle = i % 3 === 0 ? '#e6b822' : '#2b9be6';
      ctx.fillRect(Math.round(tx - 3), Math.round(ty - fall - 44), 6, 44);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.7)';
      ctx.fillRect(Math.round(tx - 1), Math.round(ty - fall - 42), 2, 40);
      ctx.fillRect(Math.round(tx - 8), Math.round(ty - fall - 44), 16, 4);
    }
    ctx.restore();
    ctx.restore();
    return true;
  }

  // ================= 2. DAO =================
  if (sid === 'basic_dao' || v.kind === 'dao_cleave') {
    const ang = v.angle ?? 0;
    const r = (v.radius || 210) * (0.45 + 0.55 * prog);
    ctx.save();
    ctx.translate(v.x, v.y - 20);
    ctx.strokeStyle = 'rgba(24, 8, 8, 0.48)';
    ctx.lineWidth = 22 * (1 - prog * 0.55);
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.72, ang - 1.3, ang + 1.3);
    ctx.stroke();
    ctx.strokeStyle = '#df3124';
    ctx.lineWidth = 18 * (1 - prog * 0.55);
    ctx.stroke();
    ctx.strokeStyle = '#ebb424';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.76, ang - 1.15, ang + 1.15);
    ctx.stroke();
    ctx.restore();
    ctx.restore();
    return true;
  }

  if (sid === 'thiet_bo_sam') {
    drawGroundRuneArray(ctx, v.x, v.y, 78, prog * 2, '#e6941a', 6, alpha);
    ctx.save();
    ctx.strokeStyle = 'rgba(24, 14, 6, 0.45)';
    ctx.lineWidth = 6;
    ctx.beginPath();
    for (let i = 0; i <= 6; i++) {
      const a = (i * Math.PI) / 3 + prog * 1.2;
      const hx = v.x + Math.cos(a) * 44;
      const hy = v.y - 28 + Math.sin(a) * 44;
      if (i === 0) ctx.moveTo(hx, hy);
      else ctx.lineTo(hx, hy);
    }
    ctx.stroke();
    ctx.strokeStyle = '#e6941a';
    ctx.lineWidth = 4;
    ctx.stroke();
    ctx.restore();
    ctx.restore();
    return true;
  }

  if (sid === 'liet_dia_tram') {
    // Erupting magma cracks + 5 fiery Bat-Hoang-Luc columns in forward cone!
    const ang = v.angle ?? 0;
    const rad = v.radius || 260;
    ctx.save();
    for (let i = -2; i <= 2; i++) {
      const a = ang + i * 0.36;
      const dist = rad * (0.35 + (Math.abs(i) === 0 ? 0.52 : 0.4));
      const px = v.x + Math.cos(a) * dist;
      const py = v.y + Math.sin(a) * dist * 0.65;
      // Glowing fissure crack line
      ctx.strokeStyle = '#991b14';
      ctx.lineWidth = 9;
      ctx.beginPath();
      ctx.moveTo(v.x, v.y - 10);
      ctx.lineTo(px, py);
      ctx.stroke();
      ctx.strokeStyle = '#e63a28';
      ctx.lineWidth = 5;
      ctx.stroke();
      // Erupting fiery column!
      const pillarH = (75 + Math.sin(prog * Math.PI) * 95) * (1 - Math.abs(i) * 0.12);
      ctx.fillStyle = '#c42416';
      ctx.fillRect(Math.round(px - 15), Math.round(py - pillarH), 30, Math.round(pillarH));
      ctx.fillStyle = '#eb4c2a';
      ctx.fillRect(Math.round(px - 11), Math.round(py - pillarH * 0.94), 22, Math.round(pillarH * 0.94));
      ctx.fillStyle = '#ebb424';
      ctx.fillRect(Math.round(px - 5), Math.round(py - pillarH * 0.8), 10, Math.round(pillarH * 0.8));
    }
    ctx.restore();
    ctx.restore();
    return true;
  }

  if (sid === 'ma_dao_loan_vu' || v.kind === 'dao_whirl') {
    const r = (v.radius || 300) * (0.45 + 0.55 * prog);
    drawDomainBackdrop(ctx, v.x, v.y, r * 1.05, 'rgba(34, 6, 6, 0.4)', Math.sin(clamp01(prog) * Math.PI));
    drawGroundRuneArray(ctx, v.x, v.y, r * 0.85, prog * Math.PI * 3, '#d92626', 8, alpha);
    ctx.save();
    ctx.translate(v.x, v.y - 20);
    ctx.rotate(prog * Math.PI * 6);
    for (let k = 0; k < 4; k++) {
      ctx.rotate(Math.PI / 2);
      ctx.strokeStyle = 'rgba(24, 6, 6, 0.45)';
      ctx.lineWidth = 17;
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.62, -0.6, 0.9);
      ctx.stroke();
      ctx.strokeStyle = k % 2 === 0 ? '#df3124' : '#eb9c38';
      ctx.lineWidth = 13;
      ctx.stroke();
      ctx.strokeStyle = 'rgba(255, 238, 200, 0.65)';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.65, -0.45, 0.75);
      ctx.stroke();
    }
    ctx.restore();
    ctx.restore();
    return true;
  }

  // ================= 3. THUONG =================
  if (sid === 'basic_thuong' || sid === 'pha_quan_dot_kich' || v.kind === 'thuong_thrust') {
    const ang = v.angle ?? 0;
    const isSkill = sid === 'pha_quan_dot_kich';
    const sx = v.x;
    const sy = v.y - 20;
    const tx = v.tx ?? v.x + Math.cos(ang) * 280;
    const ty = (v.ty ?? v.y + Math.sin(ang) * 280) - 20;
    const ex = sx + (tx - sx) * Math.min(1, prog * 1.65);
    const ey = sy + (ty - sy) * Math.min(1, prog * 1.65);
    ctx.save();
    ctx.strokeStyle = 'rgba(24, 12, 4, 0.48)';
    ctx.lineWidth = isSkill ? 19 : 12;
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(ex, ey);
    ctx.stroke();
    ctx.strokeStyle = '#e8761c';
    ctx.lineWidth = isSkill ? 14 : 9;
    ctx.stroke();
    ctx.strokeStyle = '#f5cb42';
    ctx.lineWidth = isSkill ? 5 : 3;
    ctx.stroke();
    if (isSkill) {
      // Mach shock-rings along pierce corridor
      for (let m = 1; m <= 3; m++) {
        const mf = Math.min(1, prog * 1.65) * (m / 3);
        const mx = sx + (tx - sx) * mf;
        const my = sy + (ty - sy) * mf;
        ctx.save();
        ctx.translate(mx, my);
        ctx.rotate(ang);
        ctx.strokeStyle = '#ebb424';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.ellipse(0, 0, 10, 26 + m * 6, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
    }
    ctx.restore();
    ctx.restore();
    return true;
  }

  if (sid === 'long_thuong_bich') {
    drawGroundRuneArray(ctx, v.x, v.y, 92, prog * Math.PI * 4, '#ebb424', 6, alpha);
    ctx.save();
    ctx.translate(v.x, v.y - 24);
    ctx.rotate(prog * Math.PI * 8);
    ctx.fillStyle = '#5c3c08';
    ctx.fillRect(-53, -4, 106, 8);
    ctx.fillStyle = '#ebb424';
    ctx.fillRect(-52, -3, 104, 6);
    ctx.fillStyle = '#fff0a8';
    ctx.fillRect(-42, -1, 84, 2);
    ctx.restore();
    ctx.restore();
    return true;
  }

  if (sid === 'bach_dieu_trieu_phuong' || v.kind === 'thuong_barrage') {
    const ang = v.angle ?? 0;
    const rad = v.radius || 360;
    drawDomainBackdrop(ctx, v.x, v.y, rad * 0.85, 'rgba(32, 16, 4, 0.38)', Math.sin(clamp01(prog) * Math.PI));
    drawGroundRuneArray(ctx, v.x, v.y, 120, prog * 3, '#ebb424', 8, alpha);
    ctx.save();
    // Phoenix wing arcs flanking caster
    for (const sign of [-1, 1]) {
      ctx.strokeStyle = 'rgba(24, 12, 4, 0.45)';
      ctx.lineWidth = 10;
      ctx.beginPath();
      ctx.arc(v.x, v.y - 30, 62 + prog * 45, ang + sign * 0.7, ang + sign * 2.1, sign < 0);
      ctx.stroke();
      ctx.strokeStyle = '#e8761c';
      ctx.lineWidth = 7;
      ctx.stroke();
    }
    // 9 golden piercing lances fanning out!
    for (let i = -4; i <= 4; i++) {
      const a = ang + i * 0.14;
      const len = rad * Math.min(1, prog * 1.6);
      const ex = v.x + Math.cos(a) * len;
      const ey = v.y - 20 + Math.sin(a) * len;
      ctx.strokeStyle = 'rgba(20, 10, 4, 0.42)';
      ctx.lineWidth = 8;
      ctx.beginPath();
      ctx.moveTo(v.x, v.y - 20);
      ctx.lineTo(ex, ey);
      ctx.stroke();
      ctx.strokeStyle = i % 2 === 0 ? '#ebb424' : '#e8761c';
      ctx.lineWidth = 5.5;
      ctx.stroke();
      drawFourPointSparkle(ctx, ex, ey, 6, '#f5cb42');
    }
    ctx.restore();
    ctx.restore();
    return true;
  }

  // ================= 4. PHAP =================
  if (sid === 'basic_phap' || v.kind === 'phap_orb') {
    const tx = v.tx ?? v.x + 150;
    const ty = v.ty ?? v.y;
    const fly = Math.min(1, prog * 1.65);
    const ox = v.x + (tx - v.x) * fly;
    const oy = v.y - 24 + (ty - v.y) * fly;
    ctx.save();
    if (fly < 0.92) {
      ctx.fillStyle = '#4e1e8a';
      ctx.beginPath();
      ctx.arc(ox, oy, 20, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#9a4eff';
      ctx.beginPath();
      ctx.arc(ox, oy, 16, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#e4c2ff';
      ctx.beginPath();
      ctx.arc(ox, oy, 7, 0, Math.PI * 2);
      ctx.fill();
    } else {
      const rr = (v.radius || 110) * ((prog - 0.5) * 1.9);
      ctx.strokeStyle = '#d9389c';
      ctx.lineWidth = 8;
      ctx.beginPath();
      ctx.arc(ox, oy, Math.max(8, rr), 0, Math.PI * 2);
      ctx.stroke();
      drawGroundRuneArray(ctx, tx, ty, Math.max(30, rr * 0.8), prog * 6, '#9a4eff', 6, alpha);
    }
    ctx.restore();
    ctx.restore();
    return true;
  }

  if (sid === 'thuan_di_phap_tran') {
    const ox = v.tx ?? v.x;
    const oy = v.ty ?? v.y;
    drawGroundRuneArray(ctx, ox, oy, 64, prog * 5, '#9a4eff', 6, alpha * 0.8);
    drawGroundRuneArray(ctx, v.x, v.y, 74, -prog * 5, '#d9389c', 6, alpha);
    drawJaggedLightning(ctx, ox, oy - 24, v.x, v.y - 24, '#9a4eff', prog * 10, 7, 6);
    ctx.restore();
    return true;
  }

  if (sid === 'cuu_tieu_thien_loi') {
    // Signature Bat-Hoang-Luc Sky-to-Ground Violet Column + 3 counter-rotating elliptical halos!
    const rad = v.radius || 155;
    drawGroundRuneArray(ctx, v.x, v.y, rad * 0.85, prog * 4, '#8c44eb', 8, alpha);
    drawSkyBeam(ctx, v.x, v.y, 54, 340, '#8c44eb', prog);
    ctx.save();
    for (let ring = 0; ring < 3; ring++) {
      const ry = v.y - 40 - ring * 55;
      ctx.save();
      ctx.translate(v.x, ry);
      ctx.scale(1, 0.42);
      ctx.rotate((ring % 2 === 0 ? 1 : -1) * prog * 6 + ring);
      ctx.strokeStyle = 'rgba(16, 8, 28, 0.45)';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.arc(0, 0, 48 + ring * 12, 0.3, Math.PI * 1.75);
      ctx.stroke();
      ctx.strokeStyle = ring === 1 ? '#d0a8ff' : '#9a4eff';
      ctx.lineWidth = 4;
      ctx.stroke();
      ctx.restore();
    }
    ctx.restore();
    ctx.restore();
    return true;
  }

  if (sid === 'thien_hoa_luu_tinh' || v.kind === 'phap_meteor') {
    const rad = v.radius || 250;
    drawDomainBackdrop(ctx, v.x, v.y, rad * 1.05, 'rgba(26, 6, 36, 0.42)', Math.sin(clamp01(prog) * Math.PI));
    // Crimson/magenta warning ring telegraph before meteor impact!
    if (prog < 0.48) {
      drawGroundRuneArray(ctx, v.x, v.y, rad * (0.4 + prog * 1.2), prog * 5, '#d61c63', 8, 0.9);
      const dropY = v.y - (1 - prog / 0.48) * 340;
      const dropX = v.x + (1 - prog / 0.48) * 90;
      ctx.save();
      ctx.fillStyle = '#941247';
      ctx.beginPath();
      ctx.arc(dropX, dropY, 44, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#e0317c';
      ctx.beginPath();
      ctx.arc(dropX, dropY, 36, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ebb424';
      ctx.beginPath();
      ctx.arc(dropX, dropY, 20, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    } else {
      const imp = (prog - 0.48) / 0.52;
      drawGroundRuneArray(ctx, v.x, v.y, rad * (0.3 + 0.7 * imp), imp * 4, '#d61c63', 10, alpha);
      drawSkyBeam(ctx, v.x, v.y, 76 * (1 - imp * 0.6), 220, '#d61c63', 1 - imp);
      ctx.save();
      ctx.strokeStyle = '#ebb424';
      ctx.lineWidth = 9 * (1 - imp);
      ctx.beginPath();
      ctx.arc(v.x, v.y - 14, rad * imp * 0.85, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
    ctx.restore();
    return true;
  }

  // ================= 5. HOA (Ink & Calligraphy) =================
  if (sid === 'mac_thuan_gioi') {
    // Rotating Taiji / Ink-Gold Calligraphy Ring
    drawGroundRuneArray(ctx, v.x, v.y, 76, prog * 4, '#24b896', 8, alpha);
    ctx.save();
    ctx.translate(v.x, v.y - 26);
    ctx.rotate(prog * Math.PI * 3);
    ctx.strokeStyle = '#182038';
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.arc(0, 0, 42, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = '#ebb424';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, 42, 0, Math.PI * 1.4);
    ctx.stroke();
    ctx.restore();
    ctx.restore();
    return true;
  }

  if (sid === 'than_long_xuat_thuy' || v.kind === 'hoa_dragon') {
    // Undulating Ink-Gold Dragon + "Diem Mat" red-gold eye flash!
    const sx = v.x;
    const sy = v.y - 22;
    const tx = v.tx ?? v.x + 260;
    const ty = (v.ty ?? v.y) - 22;
    const headFrac = Math.min(1, prog * 1.35);
    const hx = sx + (tx - sx) * headFrac;
    const hy = sy + (ty - sy) * headFrac + Math.sin(headFrac * Math.PI * 3) * 26;

    ctx.save();
    ctx.strokeStyle = '#141a2e';
    ctx.lineWidth = 18;
    ctx.beginPath();
    for (let i = 0; i <= 14; i++) {
      const f = (i / 14) * headFrac;
      const px = sx + (tx - sx) * f;
      const py = sy + (ty - sy) * f + Math.sin(f * Math.PI * 3 + prog * 4) * 26;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();
    ctx.strokeStyle = '#ebb424';
    ctx.lineWidth = 5;
    ctx.stroke();
    // Dragon Head + Crimson "Diem Mat" Eye Glow!
    ctx.fillStyle = '#ebb424';
    ctx.fillRect(Math.round(hx - 12), Math.round(hy - 10), 24, 20);
    ctx.fillStyle = '#e01b42';
    ctx.fillRect(Math.round(hx + 2), Math.round(hy - 5), 6, 6);
    ctx.restore();
    ctx.restore();
    return true;
  }

  if (sid === 'giang_son_nhu_hoa') {
    // Unrolling Golden Scroll Painting + Ink Mountains + Cyan Spirit Blossoms!
    const rad = Math.min(340, v.radius || 340);
    const open = Math.min(1, prog * 1.7);
    drawDomainBackdrop(ctx, v.x, v.y, rad * 1.02, 'rgba(8, 20, 32, 0.38)', Math.sin(clamp01(prog) * Math.PI));
    drawGroundRuneArray(ctx, v.x, v.y, rad * 0.78 * open, prog * 2, '#24b896', 8, alpha);
    // Horizontal golden scroll rollers opening left & right
    for (const dir of [-1, 1]) {
      const rx = v.x + dir * (rad * 0.68 * open);
      ctx.fillStyle = '#ebb424';
      ctx.fillRect(Math.round(rx - 5), Math.round(v.y - 72), 10, 120);
      ctx.fillStyle = '#182038';
      ctx.fillRect(Math.round(rx - 3), Math.round(v.y - 68), 6, 112);
    }
    // Calligraphic ink peak silhouettes + cyan/gold blooms
    for (let m = -2; m <= 2; m++) {
      const mx = v.x + m * 58 * open;
      const mh = (64 - Math.abs(m) * 14) * open;
      ctx.fillStyle = 'rgba(20, 28, 48, 0.75)';
      ctx.beginPath();
      ctx.moveTo(mx - 34, v.y + 8);
      ctx.lineTo(mx, v.y - mh);
      ctx.lineTo(mx + 34, v.y + 8);
      ctx.fill();
      drawFourPointSparkle(ctx, mx, v.y - mh - 8, 6, m % 2 === 0 ? '#24b896' : '#ebb424');
    }
    ctx.restore();
    return true;
  }

  if (sid === 'basic_hoa' || v.kind === 'hoa_splash') {
    const tx = v.tx ?? v.x + 160;
    const ty = v.ty ?? v.y;
    const px = v.x + (tx - v.x) * Math.min(1, prog * 1.5);
    const py = v.y - 22 + (ty - v.y) * Math.min(1, prog * 1.5);
    ctx.strokeStyle = '#182038';
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.moveTo(v.x, v.y - 22);
    ctx.quadraticCurveTo((v.x + px) / 2, (v.y + py) / 2 - 34 * Math.sin(prog * Math.PI * 2), px, py);
    ctx.stroke();
    ctx.strokeStyle = v.color || '#24b896';
    ctx.lineWidth = 4;
    ctx.stroke();
    drawFourPointSparkle(ctx, px, py, 7, '#ebb424');
    ctx.restore();
    return true;
  }

  // ================= 6. CUNG =================
  if (sid === 'dap_phong_bo') {
    if (v.tx !== undefined && v.ty !== undefined) {
      for (let i = 0; i < 5; i++) {
        const f = i / 4;
        drawPixelSakuraPetal(ctx, v.tx + (v.x - v.tx) * f, v.ty + (v.y - v.ty) * f - 20, i, 4, '#24c45a');
      }
    }
    drawGroundRuneArray(ctx, v.x, v.y, 70, -prog * 5, '#24c45a', 6, alpha);
    ctx.restore();
    return true;
  }

  if (sid === 'basic_cung' || sid === 'tam_lien_tien' || v.kind === 'cung_arrow') {
    const tx = v.tx ?? v.x + 220;
    const ty = v.ty ?? v.y;
    const fly = Math.min(1, prog * 1.65);
    const px = v.x + (tx - v.x) * fly;
    const py = v.y - 24 + (ty - v.y) * fly;
    const ang = Math.atan2(ty - v.y, tx - v.x);
    ctx.save();
    ctx.strokeStyle = 'rgba(10, 44, 22, 0.5)';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(v.x, v.y - 24);
    ctx.lineTo(px, py);
    ctx.stroke();
    ctx.strokeStyle = '#24c45a';
    ctx.lineWidth = 4.5;
    ctx.stroke();
    ctx.translate(px, py);
    ctx.rotate(ang);
    ctx.fillStyle = '#d9a416';
    ctx.fillRect(-30, -2, 36, 4);
    ctx.fillStyle = '#fff4c2';
    ctx.fillRect(-10, -1, 24, 2);
    ctx.fillStyle = '#24c45a';
    ctx.fillRect(4, -5, 10, 10);
    ctx.restore();
    ctx.restore();
    return true;
  }

  if (sid === 'luu_tinh_tien_vu' || v.kind === 'cung_rain') {
    const r = v.radius || 240;
    drawDomainBackdrop(ctx, v.x, v.y, r * 1.05, 'rgba(8, 28, 16, 0.38)', Math.sin(clamp01(prog) * Math.PI));
    drawGroundRuneArray(ctx, v.x, v.y, r * 0.85, prog * 3, '#24c45a', 8, alpha);
    ctx.save();
    for (let i = 0; i < 20; i++) {
      const rx = v.x + Math.sin(i * 4.3) * r * 0.78;
      const ry = v.y + Math.cos(i * 2.7) * r * 0.34;
      const fall = (1 - clamp01(prog * 1.7 - (i % 5) * 0.1)) * 220;
      ctx.fillStyle = 'rgba(10, 32, 16, 0.5)';
      ctx.fillRect(Math.round(rx - 3), Math.round(ry - fall - 29), 6, 30);
      ctx.fillStyle = i % 2 === 0 ? '#ebb424' : '#24c45a';
      ctx.fillRect(Math.round(rx - 2), Math.round(ry - fall - 28), 4, 28);
      ctx.fillStyle = '#fff4c2';
      ctx.fillRect(Math.round(rx - 1), Math.round(ry - fall - 8), 2, 10);
    }
    ctx.restore();
    ctx.restore();
    return true;
  }

  // ================= 7. QUAT =================
  if (sid === 'phong_quyen_van') {
    drawGroundRuneArray(ctx, v.x, v.y, (v.radius || 160) * (0.45 + 0.55 * prog), prog * 7, '#1bb8d4', 8, alpha);
    ctx.restore();
    return true;
  }

  if (sid === 'basic_quat' || v.kind === 'quat_wind') {
    const tx = v.tx ?? v.x + 180;
    const ty = v.ty ?? v.y;
    const px = v.x + (tx - v.x) * prog;
    const py = v.y - 20 + (ty - v.y) * prog;
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(prog * Math.PI * 7);
    ctx.strokeStyle = 'rgba(8, 28, 38, 0.48)';
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.arc(0, 0, 30, 0, Math.PI * 1.45);
    ctx.stroke();
    ctx.strokeStyle = '#1bb8d4';
    ctx.lineWidth = 7.5;
    ctx.stroke();
    ctx.strokeStyle = '#a8f2ff';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(0, 0, 26, 0.2, Math.PI * 1.25);
    ctx.stroke();
    ctx.restore();
    ctx.restore();
    return true;
  }

  if (sid === 'bao_tap_cuong_phien') {
    // Super Tempest Eye + 4 orbiting mini-tornadoes!
    const rad = Math.min(350, v.radius || 340);
    drawDomainBackdrop(ctx, v.x, v.y, rad * 1.02, 'rgba(6, 24, 34, 0.4)', Math.sin(clamp01(prog) * Math.PI));
    drawGroundRuneArray(ctx, v.x, v.y, rad * 0.72, prog * Math.PI * 4, '#1bb8d4', 10, alpha);
    ctx.save();
    for (let t = 0; t < 4; t++) {
      const a = prog * Math.PI * 4 + (t * Math.PI) / 2;
      const tx = v.x + Math.cos(a) * rad * 0.45;
      const ty = v.y + Math.sin(a) * rad * 0.24;
      for (let ring = 0; ring < 5; ring++) {
        ctx.strokeStyle = 'rgba(8, 28, 38, 0.4)';
        ctx.lineWidth = 6;
        ctx.beginPath();
        ctx.ellipse(tx + Math.sin(prog * 18 + ring) * 8, ty - ring * 20, 14 + ring * 10, 5 + ring * 3, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.strokeStyle = ring % 2 === 0 ? '#1bb8d4' : '#7ae8fa';
        ctx.lineWidth = 3.8;
        ctx.stroke();
      }
    }
    ctx.restore();
    ctx.restore();
    return true;
  }

  // Fallback / long_quyen_phong / quat_tornado
  ctx.save();
  ctx.translate(v.x, v.y);
  drawGroundRuneArray(ctx, 0, 0, 105, prog * 6, v.color || '#1bb8d4', 6, alpha);
  for (let ring = 0; ring < 6; ring++) {
    const rr = 18 + ring * 18;
    const yy = -ring * 24 - 8;
    ctx.strokeStyle = 'rgba(8, 28, 38, 0.4)';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.ellipse(Math.sin(prog * 16 + ring) * 10, yy, rr, rr * 0.34, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = ring % 2 === 0 ? '#1bb8d4' : '#7ae8fa';
    ctx.lineWidth = 4.5;
    ctx.stroke();
  }
  ctx.restore();
  ctx.restore();
  return true;
}
