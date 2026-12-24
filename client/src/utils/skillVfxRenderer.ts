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
  if (v.kind === 'thien_kiep') return 1.45;
  if (v.kind === 'dotpha') return 1.05;
  const sid = v.skillId || '';
  if (
    v.kind === 'vankiem' ||
    v.kind === 'dao_whirl' ||
    v.kind === 'thuong_barrage' ||
    v.kind === 'phap_meteor' ||
    v.kind === 'cung_rain' ||
    v.kind === 'quat_tornado' ||
    sid === 'giang_son_nhu_hoa' ||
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
  ctx.globalCompositeOperation = 'lighter';
  ctx.globalAlpha = alpha;

  // Outer dashed arcane ring
  ctx.save();
  ctx.rotate(rot);
  ctx.strokeStyle = color;
  ctx.lineWidth = 4;
  ctx.setLineDash([16, 10]);
  ctx.beginPath();
  ctx.arc(0, 0, radius, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  // Inner counter-rotating polygon + core circle
  ctx.save();
  ctx.rotate(-rot * 1.4);
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(0, 0, radius * 0.66, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  for (let i = 0; i <= nodeCount; i++) {
    const a = (i * Math.PI * 2) / nodeCount;
    const px = Math.cos(a) * radius * 0.88;
    const py = Math.sin(a) * radius * 0.88;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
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
  const wOuter = width * (0.65 + 0.55 * pulse);
  const wCore = wOuter * 0.36;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const grad = ctx.createLinearGradient(x - wOuter / 2, 0, x + wOuter / 2, 0);
  grad.addColorStop(0, 'rgba(0,0,0,0)');
  grad.addColorStop(0.25, outerColor);
  grad.addColorStop(0.5, '#ffffff');
  grad.addColorStop(0.75, outerColor);
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(Math.round(x - wOuter / 2), Math.round(y - height), Math.round(wOuter), Math.round(height));
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(Math.round(x - wCore / 2), Math.round(y - height), Math.max(4, Math.round(wCore)), Math.round(height));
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
  ctx.globalCompositeOperation = 'lighter';
  const pts: [number, number][] = [[x0, y0]];
  for (let s = 1; s < segments; s++) {
    const t = s / segments;
    const jitter = Math.sin(t * 19 + seed * 7.3) * 20;
    const jx = x0 + (x1 - x0) * t + jitter;
    const jy = y0 + (y1 - y0) * t;
    pts.push([Math.round(jx / 3) * 3, Math.round(jy / 3) * 3]);
  }
  pts.push([x1, y1]);

  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.beginPath();
  pts.forEach(([px, py], i) => (i === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py)));
  ctx.stroke();

  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = Math.max(2, width * 0.42);
  ctx.beginPath();
  pts.forEach(([px, py], i) => (i === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py)));
  ctx.stroke();
  ctx.restore();
}

export interface SpecialVfxSheets {
  yui?: HTMLImageElement;
  thanhHuyen?: HTMLImageElement;
}

function drawSheetSprite(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement | undefined,
  cellSize: number,
  col: number,
  x: number,
  y: number,
  size: number,
  rot = 0,
  additive = true,
  flipX = false
) {
  if (!img || !img.complete || img.naturalWidth === 0) return false;
  ctx.save();
  if (additive) ctx.globalCompositeOperation = 'lighter';
  ctx.imageSmoothingEnabled = false;
  ctx.translate(Math.round(x), Math.round(y));
  if (rot !== 0) ctx.rotate(rot);
  if (flipX) ctx.scale(-1, 1);
  ctx.drawImage(
    img,
    col * cellSize,
    0,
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

function drawYuiSprite(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement | undefined,
  col: number,
  x: number,
  y: number,
  size: number,
  rot = 0,
  additive = true
) {
  return drawSheetSprite(ctx, img, 64, col, x, y, size, rot, additive, false);
}

function renderThanhHuyenVfx(ctx: CanvasRenderingContext2D, v: ActiveVfx, prog: number, thImg?: HTMLImageElement) {
  const sid = v.skillId || '';
  const alpha = prog < 0.74 ? 1 : Math.max(0.08, (1 - prog) / 0.26);
  const JADE_HOT = '#61afb1';
  const JADE_BRIGHT = '#a9eedf';
  const SILVER = '#d8ccf0';

  ctx.save();
  ctx.globalAlpha = alpha;

  // 1) Basic Attack: Ngọc Ảnh Trảm (col 6 jade_slash + col 2 jade_ribbon + jade petals)
  if (sid.startsWith('basic_')) {
    const ang = v.angle ?? (v.tx !== undefined && v.ty !== undefined ? Math.atan2(v.ty - v.y, v.tx - v.x) : 0);
    const tx = v.tx ?? v.x + Math.cos(ang) * 180;
    const ty = v.ty ?? v.y + Math.sin(ang) * 180;
    const fly = clamp01(prog * 1.45);
    const cx = v.x + (tx - v.x) * fly;
    const cy = v.y - 26 + (ty - v.y) * fly;

    drawSheetSprite(ctx, thImg, 80, 6, cx, cy, 94 + prog * 24, ang, true);
    drawSheetSprite(ctx, thImg, 80, 2, cx - Math.cos(ang) * 26, cy - Math.sin(ang) * 26, 84, ang, true);
    drawFourPointSparkle(ctx, cx, cy, 7, JADE_BRIGHT);
    ctx.restore();
    return;
  }

  // 2) s1 Shield / Dash: Thiên Hoàn Bích Ngọc (col 4 halo_seal + col 0 jade_lotus_ring)
  if (
    sid === 'kiem_dot' ||
    sid === 'thiet_bo_sam' ||
    sid === 'long_thuong_bich' ||
    sid === 'thuan_di_phap_tran' ||
    sid === 'mac_thuan_gioi' ||
    sid === 'dap_phong_bo' ||
    sid === 'phong_quyen_van'
  ) {
    if (v.tx !== undefined && v.ty !== undefined && Math.hypot(v.x - v.tx, v.y - v.ty) > 25) {
      drawSheetSprite(ctx, thImg, 80, 2, (v.x + v.tx) / 2, (v.y + v.ty) / 2 - 22, 118, Math.atan2(v.y - v.ty, v.x - v.tx), true);
    }
    drawGroundRuneArray(ctx, v.x, v.y, 88, prog * Math.PI * 2, JADE_HOT, 8, alpha * 0.9);
    drawSheetSprite(ctx, thImg, 80, 0, v.x, v.y - 6, 128 + prog * 18, 0, true);
    drawSheetSprite(ctx, thImg, 80, 4, v.x, v.y - 44, 112 + Math.sin(prog * Math.PI) * 22, prog * 0.6, true);
    ctx.restore();
    return;
  }

  // 3) s3 Heal: Ngọc Lộ Liên Hoa (col 0 jade_lotus_ring + col 1 jade_pillars + col 5 lotus_petals)
  if (
    sid === 'thanh_tam_kiem' ||
    sid === 'huyet_chien' ||
    sid === 'chien_hon' ||
    sid === 'tu_nguyen_hoan' ||
    sid === 'tay_mac_hoi_xuan' ||
    sid === 'cam_lo_tien' ||
    sid === 'xuan_phong_hoa_vu'
  ) {
    drawGroundRuneArray(ctx, v.x, v.y, 96, prog * 2.2, JADE_BRIGHT, 8, alpha * 0.9);
    drawSheetSprite(ctx, thImg, 80, 1, v.x, v.y - 46, 140, 0, true);
    drawSheetSprite(ctx, thImg, 80, 0, v.x, v.y - 4, 124, 0, true);
    drawSheetSprite(ctx, thImg, 80, 5, v.x, v.y - 44 - prog * 36, 118, prog * 0.5, true);
    ctx.restore();
    return;
  }

  // 4) s2 Burst / Pierce: Thanh Long Xuất Uyên (col 3 thanh_long + col 2 jade_ribbon + emerald sky pillar)
  if (
    sid === 'thien_loi_kiem' ||
    sid === 'liet_dia_tram' ||
    sid === 'pha_quan_dot_kich' ||
    sid === 'cuu_tieu_thien_loi' ||
    sid === 'than_long_xuat_thuy' ||
    sid === 'tam_lien_tien' ||
    sid === 'long_quyen_phong'
  ) {
    const sx = v.tx ?? v.x - 130;
    const sy = v.ty ?? v.y;
    const ex = v.x;
    const ey = v.y;
    const fly = clamp01(prog * 1.4);
    const dx = sx + (ex - sx) * fly;
    const dy = sy - 30 + (ey - sy) * fly - Math.sin(fly * Math.PI) * 34;
    const facingRight = ex >= sx;

    drawGroundRuneArray(ctx, ex, ey, Math.min(138, v.radius || 115), prog * 4.5, JADE_HOT, 8, alpha);
    drawSheetSprite(ctx, thImg, 80, 2, (sx + dx) / 2, (sy + dy) / 2 - 12, 132, Math.atan2(ey - sy, ex - sx), true);
    drawSheetSprite(ctx, thImg, 80, 3, dx, dy, 148 + prog * 24, 0, true, facingRight);
    if (prog > 0.22) {
      drawSkyBeam(ctx, ex, ey, 48, 250, JADE_BRIGHT, (prog - 0.22) / 0.78);
      drawSheetSprite(ctx, thImg, 80, 0, ex, ey - 8, 126, 0, true);
    }
    ctx.restore();
    return;
  }

  // 5) Ultimate s4: Thanh Long Ngọc Ảnh · Cửu Thiên (Dual Dragons + Giant Halo Seal + Jade Pillars + Lotus Bloom!)
  const rad = Math.min(350, v.radius || 300);
  drawGroundRuneArray(ctx, v.x, v.y, rad * 0.76, prog * Math.PI * 2.4, JADE_HOT, 10, alpha);
  drawGroundRuneArray(ctx, v.x, v.y, rad * 0.46, -prog * Math.PI * 3.2, SILVER, 8, alpha);
  drawSkyBeam(ctx, v.x, v.y, 76, 330, JADE_BRIGHT, prog);

  // Sacred Halo Seal & Rising Jade Pillars
  drawSheetSprite(ctx, thImg, 80, 4, v.x, v.y - 74, 152 + Math.sin(prog * Math.PI) * 38, prog * 1.1, true);
  drawSheetSprite(ctx, thImg, 80, 1, v.x - 82, v.y - 44, 138, 0, true);
  drawSheetSprite(ctx, thImg, 80, 1, v.x + 82, v.y - 44, 138, 0, true);
  drawSheetSprite(ctx, thImg, 80, 0, v.x, v.y + 4, 162, 0, true);

  // Dual soaring Thanh Long dragons orbiting around Thanh Huyền!
  for (let d = 0; d < 2; d++) {
    const a = prog * Math.PI * 3.2 + d * Math.PI;
    const lx = v.x + Math.cos(a) * rad * (0.34 + 0.34 * prog);
    const ly = v.y - 42 + Math.sin(a) * rad * 0.24 - prog * 28;
    drawSheetSprite(ctx, thImg, 80, 3, lx, ly, 156, 0, true, Math.sin(a) < 0);
  }
  // Swirling Lotus Petals
  for (let p = 0; p < 4; p++) {
    const a = prog * 4 + (p * Math.PI) / 2;
    drawSheetSprite(ctx, thImg, 80, 5, v.x + Math.cos(a) * rad * 0.56, v.y - 26 + Math.sin(a) * rad * 0.25, 92, a, true);
  }
  ctx.restore();
}

function renderYuiConcertVfx(ctx: CanvasRenderingContext2D, v: ActiveVfx, prog: number, yuiVfxImg?: HTMLImageElement) {
  const sid = v.skillId || '';
  const alpha = prog < 0.72 ? 1 : Math.max(0.08, (1 - prog) / 0.28);
  const PINK_HOT = '#ff5eb8';
  const PINK_SOFT = '#ffb8e6';
  const GOLD = '#ffe27a';

  ctx.save();
  ctx.globalAlpha = alpha;

  // 1) Basic Guitar Strum (Exact 1:1 Traced Guitar Slash Crescent + Traced Notes!)
  if (sid.startsWith('basic_')) {
    const ang = v.angle ?? (v.tx !== undefined && v.ty !== undefined ? Math.atan2(v.ty - v.y, v.tx - v.x) : 0);
    const tx = v.tx ?? v.x + Math.cos(ang) * 165;
    const ty = v.ty ?? v.y + Math.sin(ang) * 165;
    const fly = clamp01(prog * 1.45);
    const cx = v.x + (tx - v.x) * fly;
    const cy = v.y - 26 + (ty - v.y) * fly;

    if (!drawYuiSprite(ctx, yuiVfxImg, 6, cx, cy, 82 + prog * 18, ang, false)) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.translate(cx, cy);
      ctx.rotate(ang);
      ctx.strokeStyle = PINK_HOT;
      ctx.lineWidth = 10 * (1 - prog * 0.5);
      ctx.beginPath();
      ctx.arc(-8, 0, 32, -1.05, 1.05);
      ctx.stroke();
      ctx.restore();
    }
    drawYuiSprite(ctx, yuiVfxImg, 2, cx + 10, cy - 18 - prog * 22, 54, 0, true);
    for (let i = 0; i < 4; i++) {
      const pa = ang + (i - 1.5) * 0.5;
      drawPixelSakuraPetal(ctx, cx + Math.cos(pa) * 28, cy + Math.sin(pa) * 22, prog * 5 + i, 3.5, PINK_SOFT);
    }
    ctx.restore();
    return;
  }

  // 2) Skill s1 (Exact 1:1 Traced Music Circle #0 + Audio Equalizer #1 + Sakura Dash Trail)
  if (
    sid === 'kiem_dot' ||
    sid === 'thiet_bo_sam' ||
    sid === 'long_thuong_bich' ||
    sid === 'thuan_di_phap_tran' ||
    sid === 'mac_thuan_gioi' ||
    sid === 'dap_phong_bo' ||
    sid === 'phong_quyen_van'
  ) {
    if (v.tx !== undefined && v.ty !== undefined && Math.hypot(v.x - v.tx, v.y - v.ty) > 25) {
      for (let i = 0; i < 6; i++) {
        const f = i / 5;
        const px = v.tx + (v.x - v.tx) * f;
        const py = v.ty + (v.y - v.ty) * f;
        drawPixelSakuraPetal(ctx, px, py - 24 + Math.sin(i * 2 + prog * 8) * 10, i + prog * 4, 4, PINK_HOT);
      }
    }
    drawGroundRuneArray(ctx, v.x, v.y, 82, prog * Math.PI * 2, PINK_HOT, 6, alpha * 0.85);
    drawYuiSprite(ctx, yuiVfxImg, 0, v.x, v.y - 12, 118 + prog * 18, 0, true);
    drawYuiSprite(ctx, yuiVfxImg, 1, v.x, v.y - 42 - Math.sin(prog * Math.PI) * 14, 108, 0, true);
    ctx.restore();
    return;
  }

  // 3) Skill s3 (Exact 1:1 Traced Sakura Branch #5 + Floating Notes #2 + Heal Aura)
  if (
    sid === 'thanh_tam_kiem' ||
    sid === 'huyet_chien' ||
    sid === 'chien_hon' ||
    sid === 'tu_nguyen_hoan' ||
    sid === 'tay_mac_hoi_xuan' ||
    sid === 'cam_lo_tien' ||
    sid === 'xuan_phong_hoa_vu'
  ) {
    drawGroundRuneArray(ctx, v.x, v.y, 92, prog * 2.4, PINK_SOFT, 8, alpha * 0.85);
    drawYuiSprite(ctx, yuiVfxImg, 5, v.x + 8, v.y - 36, 128 + prog * 14, -0.08 + prog * 0.12, false);
    drawYuiSprite(ctx, yuiVfxImg, 2, v.x - 18, v.y - 44 - prog * 36, 72, 0, true);
    drawYuiSprite(ctx, yuiVfxImg, 2, v.x + 28, v.y - 30 - prog * 44, 62, 0.15, true);
    ctx.restore();
    return;
  }

  // 4) Skill s2 (Exact 1:1 Traced Music Staff Wave #3 + Spotlight Beam + Star Burst #4)
  if (
    sid === 'thien_loi_kiem' ||
    sid === 'liet_dia_tram' ||
    sid === 'pha_quan_dot_kich' ||
    sid === 'cuu_tieu_thien_loi' ||
    sid === 'than_long_xuat_thuy' ||
    sid === 'tam_lien_tien' ||
    sid === 'long_quyen_phong'
  ) {
    const sx = v.tx ?? v.x - 120;
    const sy = v.ty ?? v.y;
    const ex = v.x;
    const ey = v.y;
    const ang = Math.atan2(ey - sy, ex - sx);
    const fly = clamp01(prog * 1.45);
    const mx = sx + (ex - sx) * fly;
    const my = sy - 26 + (ey - sy) * fly;
    drawGroundRuneArray(ctx, ex, ey, Math.min(132, v.radius || 110), prog * 5, PINK_HOT, 8, alpha);
    drawYuiSprite(ctx, yuiVfxImg, 3, mx, my, 124, Math.max(-0.5, Math.min(0.5, ang * 0.4)), true);
    if (prog > 0.22) {
      drawSkyBeam(ctx, ex, ey, 44, 240, PINK_HOT, (prog - 0.22) / 0.78);
      drawYuiSprite(ctx, yuiVfxImg, 4, ex, ey - 32, 94 + prog * 38, prog * 1.5, true);
    }
    ctx.restore();
    return;
  }

  // 5) Ultimate s4 (Fuwa Fuwa Encore! Giant Traced Star #4 + Equalizer #1 + Music Staff #3 + Sakura Branch #5!)
  const rad = Math.min(340, v.radius || 280);
  drawGroundRuneArray(ctx, v.x, v.y, rad * 0.74, prog * Math.PI * 2.5, PINK_HOT, 10, alpha);
  drawGroundRuneArray(ctx, v.x, v.y, rad * 0.44, -prog * Math.PI * 3.5, GOLD, 6, alpha);
  drawSkyBeam(ctx, v.x, v.y, 70, 310, PINK_HOT, prog);

  // Orbiting 1:1 traced Equalizer, Music Staff, Sakura Branch & Notes!
  drawYuiSprite(ctx, yuiVfxImg, 1, v.x - 74, v.y - 36, 118, 0, true);
  drawYuiSprite(ctx, yuiVfxImg, 1, v.x + 74, v.y - 36, 118, 0, true);
  drawYuiSprite(ctx, yuiVfxImg, 4, v.x, v.y - 68, 138 + Math.sin(prog * Math.PI) * 44, prog * Math.PI * 1.2, true);
  drawYuiSprite(ctx, yuiVfxImg, 3, v.x - 82 * prog, v.y - 52, 116, -0.25, true);
  drawYuiSprite(ctx, yuiVfxImg, 3, v.x + 82 * prog, v.y - 52, 116, 0.25, true);
  drawYuiSprite(ctx, yuiVfxImg, 5, v.x, v.y + 12, 132, 0, false);

  for (let i = 0; i < 10; i++) {
    const a = (i * Math.PI * 2) / 10 + prog * 4.2;
    const ox = v.x + Math.cos(a) * rad * (0.35 + 0.45 * prog);
    const oy = v.y - 26 + Math.sin(a) * rad * 0.28 - prog * 35;
    if (i % 3 === 0) {
      drawPixelNote(ctx, ox, oy, 2.2, i % 2 === 0 ? GOLD : PINK_SOFT, true);
    } else {
      drawPixelSakuraPetal(ctx, ox, oy, a * 2, 4.5, i % 2 === 0 ? PINK_HOT : PINK_SOFT);
    }
  }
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

  // Special Skins exclusive animations across every skill & basic attack!
  if (v.casterSkinId === 'admin_yui' && v.kind !== 'thien_kiep' && v.kind !== 'dotpha') {
    renderYuiConcertVfx(ctx, v, prog, sheets?.yui);
    return true;
  }
  if (v.casterSkinId === 'special_thanhhuyen' && v.kind !== 'thien_kiep' && v.kind !== 'dotpha') {
    renderThanhHuyenVfx(ctx, v, prog, sheets?.thanhHuyen);
    return true;
  }

  const alpha = prog < 0.72 ? 1 : Math.max(0.08, (1 - prog) / 0.28);
  const sid = v.skillId || v.kind;
  ctx.save();
  ctx.globalAlpha = alpha;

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
    const col = v.color || '#72ffe0';
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.translate(cx, cy);
    ctx.rotate(ang);
    ctx.strokeStyle = col;
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.arc(-8, 0, 28, -1.1, 1.1);
    ctx.stroke();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 3;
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
        ctx.fillStyle = `rgba(114, 255, 224, ${(1 - prog) * (0.2 + f * 0.25)})`;
        ctx.fillRect(Math.round(ax - 10), Math.round(ay - 44), 20, 42);
      }
    }
    drawGroundRuneArray(ctx, v.x, v.y, 72, prog * Math.PI * 3, '#3ec79a', 6, alpha);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let s = 0; s < 4; s++) {
      const a = prog * Math.PI * 5 + (s * Math.PI) / 2;
      const sx = v.x + Math.cos(a) * 44;
      const sy = v.y - 26 + Math.sin(a) * 20;
      ctx.save();
      ctx.translate(sx, sy);
      ctx.rotate(a + Math.PI / 2);
      ctx.fillStyle = '#72ffe0';
      ctx.fillRect(-2, -14, 4, 24);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(-1, -12, 2, 18);
      ctx.restore();
    }
    ctx.restore();
    ctx.restore();
    return true;
  }

  if (sid === 'thien_loi_kiem') {
    const col = v.color || '#a875ff';
    drawGroundRuneArray(ctx, v.x, v.y, 112, prog * 4, col, 8, alpha);
    drawJaggedLightning(ctx, v.x - 18, v.y - 280, v.x, v.y - 12, col, prog * 12, 8, 8);
    drawJaggedLightning(ctx, v.x + 22, v.y - 270, v.x + 8, v.y - 8, '#72ffe0', prog * 15 + 3, 7, 5);
    // Giant spirit thunder-sword plunging down!
    const swordY = v.y - 240 + Math.min(1, prog * 2.1) * 232;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = col;
    ctx.fillRect(Math.round(v.x - 9), Math.round(swordY - 82), 18, 82);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(Math.round(v.x - 4), Math.round(swordY - 78), 8, 76);
    ctx.fillStyle = '#ffe875';
    ctx.fillRect(Math.round(v.x - 20), Math.round(swordY - 82), 40, 8);
    ctx.restore();
    ctx.restore();
    return true;
  }

  if (sid === 'thanh_tam_kiem' || sid === 'huyet_chien' || sid === 'chien_hon' || sid === 'tu_nguyen_hoan' || sid === 'tay_mac_hoi_xuan' || sid === 'cam_lo_tien' || sid === 'xuan_phong_hoa_vu') {
    // Distinct per-sect s3 healing/recovery animations!
    const r = sid === 'xuan_phong_hoa_vu' ? (v.radius || 220) * (0.3 + 0.7 * prog) : 84;
    const mainC = v.color || '#58e396';
    drawGroundRuneArray(ctx, v.x, v.y, r, prog * 2.5, mainC, 8, alpha);
    if (sid === 'huyet_chien') {
      // Swirling crimson blood-flame spirals inward into caster
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 6; i++) {
        const a = prog * 7 + (i * Math.PI) / 3;
        const dist = (1 - prog) * 85;
        ctx.fillStyle = i % 2 === 0 ? '#ff4769' : '#ffe28a';
        ctx.fillRect(Math.round(v.x + Math.cos(a) * dist) - 4, Math.round(v.y - 26 + Math.sin(a) * dist * 0.6) - 4, 8, 8);
      }
      ctx.restore();
    } else if (sid === 'chien_hon') {
      // Glowing War Banner staff materializing behind caster
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = '#ffd147';
      ctx.fillRect(Math.round(v.x + 28), Math.round(v.y - 115), 4, 115);
      ctx.fillStyle = '#ff5c4a';
      ctx.fillRect(Math.round(v.x + 32), Math.round(v.y - 110), 28, 36);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(Math.round(v.x + 38), Math.round(v.y - 102), 16, 4);
      ctx.restore();
    } else if (sid === 'tu_nguyen_hoan') {
      // Starlight constellation above pouring azure droplets down
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (let s = 0; s < 5; s++) {
        const sx = v.x - 42 + s * 21;
        const sy = v.y - 125 + (s % 2) * 14;
        drawFourPointSparkle(ctx, sx, sy, 6, '#62c4ff');
        const dropY = sy + ((prog * 110 + s * 18) % 105);
        ctx.fillStyle = '#b8e8ff';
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
        ctx.fillStyle = p % 2 === 0 ? '#ff9ec4' : '#4de8c2';
        ctx.fillRect(-10, Math.round(14 + prog * 26), 20, 26);
        ctx.restore();
      }
      ctx.restore();
    } else if (sid === 'cam_lo_tien') {
      // Emerald Spirit Cloud + healing mist rain drops
      ctx.fillStyle = 'rgba(110, 255, 135, 0.45)';
      ctx.fillRect(Math.round(v.x - 48), Math.round(v.y - 115), 96, 18);
      for (let d = 0; d < 8; d++) {
        const dx = v.x - 36 + d * 10;
        const dy = v.y - 95 + ((prog * 100 + d * 14) % 90);
        ctx.fillStyle = d % 2 === 0 ? '#ffffff' : '#6eff87';
        ctx.fillRect(Math.round(dx), Math.round(dy), 3, 10);
      }
    } else {
      // Ascending jade light pillar & orbiting healing sparkles
      drawSkyBeam(ctx, v.x, v.y, 48, 175, mainC, prog);
      for (let k = 0; k < 6; k++) {
        const a = prog * 6 + k * 1.05;
        drawFourPointSparkle(ctx, v.x + Math.cos(a) * 52, v.y - 20 - prog * 65 + Math.sin(a) * 18, 5, '#ffffff');
      }
    }
    ctx.restore();
    return true;
  }

  if (sid === 'van_kiem_quy_tong' || v.kind === 'vankiem') {
    const rad = Math.min(340, v.radius || 320);
    drawGroundRuneArray(ctx, v.x, v.y, rad * 0.72, prog * Math.PI * 2.5, '#52c8ff', 10, alpha);
    drawGroundRuneArray(ctx, v.x, v.y, rad * 0.42, -prog * Math.PI * 3, '#ffe875', 6, alpha);
    drawSkyBeam(ctx, v.x, v.y, 68, 280, '#52c8ff', prog);
    // 14 spectral swords raining down & fanning across AoE
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 14; i++) {
      const a = (i * Math.PI * 2) / 14;
      const d = rad * (0.2 + 0.65 * Math.min(1, prog * 1.3));
      const tx = v.x + Math.cos(a) * d;
      const ty = v.y + Math.sin(a) * d * 0.52;
      const fall = (1 - clamp01(prog * 1.6 - (i % 4) * 0.12)) * 220;
      ctx.fillStyle = i % 3 === 0 ? '#ffe875' : '#52c8ff';
      ctx.fillRect(Math.round(tx - 3), Math.round(ty - fall - 44), 6, 44);
      ctx.fillStyle = '#ffffff';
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
    ctx.globalCompositeOperation = 'lighter';
    ctx.translate(v.x, v.y - 20);
    ctx.strokeStyle = '#ff5c4a';
    ctx.lineWidth = 20 * (1 - prog * 0.55);
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.72, ang - 1.3, ang + 1.3);
    ctx.stroke();
    ctx.strokeStyle = '#ffe875';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.76, ang - 1.15, ang + 1.15);
    ctx.stroke();
    ctx.restore();
    ctx.restore();
    return true;
  }

  if (sid === 'thiet_bo_sam') {
    drawGroundRuneArray(ctx, v.x, v.y, 78, prog * 2, '#ffb84d', 6, alpha);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = '#ffb84d';
    ctx.lineWidth = 4;
    ctx.beginPath();
    for (let i = 0; i <= 6; i++) {
      const a = (i * Math.PI) / 3 + prog * 1.2;
      const hx = v.x + Math.cos(a) * 44;
      const hy = v.y - 28 + Math.sin(a) * 44;
      if (i === 0) ctx.moveTo(hx, hy);
      else ctx.lineTo(hx, hy);
    }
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
    ctx.globalCompositeOperation = 'lighter';
    for (let i = -2; i <= 2; i++) {
      const a = ang + i * 0.36;
      const dist = rad * (0.35 + (Math.abs(i) === 0 ? 0.52 : 0.4));
      const px = v.x + Math.cos(a) * dist;
      const py = v.y + Math.sin(a) * dist * 0.65;
      // Glowing fissure crack line
      ctx.strokeStyle = '#ff5c4a';
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.moveTo(v.x, v.y - 10);
      ctx.lineTo(px, py);
      ctx.stroke();
      // Erupting fiery column!
      const pillarH = (75 + Math.sin(prog * Math.PI) * 95) * (1 - Math.abs(i) * 0.12);
      ctx.fillStyle = '#ff6b4a';
      ctx.fillRect(Math.round(px - 14), Math.round(py - pillarH), 28, Math.round(pillarH));
      ctx.fillStyle = '#ffe875';
      ctx.fillRect(Math.round(px - 6), Math.round(py - pillarH * 0.85), 12, Math.round(pillarH * 0.85));
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(Math.round(px - 2), Math.round(py - pillarH * 0.65), 4, Math.round(pillarH * 0.65));
    }
    ctx.restore();
    ctx.restore();
    return true;
  }

  if (sid === 'ma_dao_loan_vu' || v.kind === 'dao_whirl') {
    const r = (v.radius || 300) * (0.45 + 0.55 * prog);
    drawGroundRuneArray(ctx, v.x, v.y, r * 0.85, prog * Math.PI * 3, '#ff4747', 8, alpha);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.translate(v.x, v.y - 20);
    ctx.rotate(prog * Math.PI * 6);
    for (let k = 0; k < 4; k++) {
      ctx.rotate(Math.PI / 2);
      ctx.strokeStyle = k % 2 === 0 ? '#ff5c4a' : '#ffe6b3';
      ctx.lineWidth = 14;
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.62, -0.6, 0.9);
      ctx.stroke();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 4;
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
    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = '#ff9640';
    ctx.lineWidth = isSkill ? 16 : 10;
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(ex, ey);
    ctx.stroke();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = isSkill ? 6 : 3;
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(ex, ey);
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
        ctx.strokeStyle = '#ffe066';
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
    drawGroundRuneArray(ctx, v.x, v.y, 92, prog * Math.PI * 4, '#ffd147', 6, alpha);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.translate(v.x, v.y - 24);
    ctx.rotate(prog * Math.PI * 8);
    ctx.fillStyle = '#ffd147';
    ctx.fillRect(-52, -3, 104, 6);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(-42, -1, 84, 2);
    ctx.restore();
    ctx.restore();
    return true;
  }

  if (sid === 'bach_dieu_trieu_phuong' || v.kind === 'thuong_barrage') {
    const ang = v.angle ?? 0;
    const rad = v.radius || 360;
    drawGroundRuneArray(ctx, v.x, v.y, 120, prog * 3, '#ffe066', 8, alpha);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    // Phoenix wing arcs flanking caster
    for (const sign of [-1, 1]) {
      ctx.strokeStyle = '#ff9640';
      ctx.lineWidth = 8;
      ctx.beginPath();
      ctx.arc(v.x, v.y - 30, 62 + prog * 45, ang + sign * 0.7, ang + sign * 2.1, sign < 0);
      ctx.stroke();
    }
    // 9 golden piercing lances fanning out!
    for (let i = -4; i <= 4; i++) {
      const a = ang + i * 0.14;
      const len = rad * Math.min(1, prog * 1.6);
      const ex = v.x + Math.cos(a) * len;
      const ey = v.y - 20 + Math.sin(a) * len;
      ctx.strokeStyle = i % 2 === 0 ? '#ffe066' : '#ff9640';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(v.x, v.y - 20);
      ctx.lineTo(ex, ey);
      ctx.stroke();
      drawFourPointSparkle(ctx, ex, ey, 6, '#ffffff');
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
    ctx.globalCompositeOperation = 'lighter';
    if (fly < 0.92) {
      ctx.fillStyle = '#c37dff';
      ctx.beginPath();
      ctx.arc(ox, oy, 18, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(ox, oy, 8, 0, Math.PI * 2);
      ctx.fill();
    } else {
      const rr = (v.radius || 110) * ((prog - 0.5) * 1.9);
      ctx.strokeStyle = '#ff70c8';
      ctx.lineWidth = 8;
      ctx.beginPath();
      ctx.arc(ox, oy, Math.max(8, rr), 0, Math.PI * 2);
      ctx.stroke();
      drawGroundRuneArray(ctx, tx, ty, Math.max(30, rr * 0.8), prog * 6, '#c37dff', 6, alpha);
    }
    ctx.restore();
    ctx.restore();
    return true;
  }

  if (sid === 'thuan_di_phap_tran') {
    const ox = v.tx ?? v.x;
    const oy = v.ty ?? v.y;
    drawGroundRuneArray(ctx, ox, oy, 64, prog * 5, '#c37dff', 6, alpha * 0.8);
    drawGroundRuneArray(ctx, v.x, v.y, 74, -prog * 5, '#ff70c8', 6, alpha);
    drawJaggedLightning(ctx, ox, oy - 24, v.x, v.y - 24, '#c37dff', prog * 10, 7, 6);
    ctx.restore();
    return true;
  }

  if (sid === 'cuu_tieu_thien_loi') {
    // Signature Bat-Hoang-Luc Sky-to-Ground Violet Column + 3 counter-rotating elliptical halos!
    const rad = v.radius || 155;
    drawGroundRuneArray(ctx, v.x, v.y, rad * 0.85, prog * 4, '#b876ff', 8, alpha);
    drawSkyBeam(ctx, v.x, v.y, 58, 340, '#a855f7', prog);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let ring = 0; ring < 3; ring++) {
      const ry = v.y - 40 - ring * 55;
      ctx.save();
      ctx.translate(v.x, ry);
      ctx.scale(1, 0.42);
      ctx.rotate((ring % 2 === 0 ? 1 : -1) * prog * 6 + ring);
      ctx.strokeStyle = ring === 1 ? '#ffffff' : '#c37dff';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(0, 0, 48 + ring * 12, 0.3, Math.PI * 1.75);
      ctx.stroke();
      ctx.restore();
    }
    ctx.restore();
    ctx.restore();
    return true;
  }

  if (sid === 'thien_hoa_luu_tinh' || v.kind === 'phap_meteor') {
    const rad = v.radius || 250;
    // Crimson/magenta warning ring telegraph before meteor impact!
    if (prog < 0.48) {
      drawGroundRuneArray(ctx, v.x, v.y, rad * (0.4 + prog * 1.2), prog * 5, '#ff3b7f', 8, 0.9);
      const dropY = v.y - (1 - prog / 0.48) * 340;
      const dropX = v.x + (1 - prog / 0.48) * 90;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = '#ff69b4';
      ctx.beginPath();
      ctx.arc(dropX, dropY, 42, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffe28a';
      ctx.beginPath();
      ctx.arc(dropX, dropY, 24, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(dropX, dropY, 12, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    } else {
      const imp = (prog - 0.48) / 0.52;
      drawGroundRuneArray(ctx, v.x, v.y, rad * (0.3 + 0.7 * imp), imp * 4, '#ff69b4', 10, alpha);
      drawSkyBeam(ctx, v.x, v.y, 90 * (1 - imp * 0.6), 220, '#ff69b4', 1 - imp);
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = '#ffe875';
      ctx.lineWidth = 10 * (1 - imp);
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
    drawGroundRuneArray(ctx, v.x, v.y, 76, prog * 4, '#4de8c2', 8, alpha);
    ctx.save();
    ctx.translate(v.x, v.y - 26);
    ctx.rotate(prog * Math.PI * 3);
    ctx.strokeStyle = '#182038';
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.arc(0, 0, 42, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = '#ffe28a';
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
    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = '#ffe28a';
    ctx.lineWidth = 5;
    ctx.stroke();
    // Dragon Head + Crimson "Diem Mat" Eye Glow!
    ctx.fillStyle = '#ffe28a';
    ctx.fillRect(Math.round(hx - 12), Math.round(hy - 10), 24, 20);
    ctx.fillStyle = '#ff3b5c';
    ctx.fillRect(Math.round(hx + 2), Math.round(hy - 5), 6, 6);
    ctx.restore();
    ctx.restore();
    return true;
  }

  if (sid === 'giang_son_nhu_hoa') {
    // Unrolling Golden Scroll Painting + Ink Mountains + Cyan Spirit Blossoms!
    const rad = Math.min(340, v.radius || 340);
    const open = Math.min(1, prog * 1.7);
    drawGroundRuneArray(ctx, v.x, v.y, rad * 0.78 * open, prog * 2, '#4de8c2', 8, alpha);
    // Horizontal golden scroll rollers opening left & right
    for (const dir of [-1, 1]) {
      const rx = v.x + dir * (rad * 0.68 * open);
      ctx.fillStyle = '#f5c451';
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
      drawFourPointSparkle(ctx, mx, v.y - mh - 8, 6, m % 2 === 0 ? '#72ffe0' : '#ffe28a');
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
    ctx.strokeStyle = v.color || '#4de8c2';
    ctx.lineWidth = 4;
    ctx.stroke();
    drawFourPointSparkle(ctx, px, py, 7, '#ffe28a');
    ctx.restore();
    return true;
  }

  // ================= 6. CUNG =================
  if (sid === 'dap_phong_bo') {
    if (v.tx !== undefined && v.ty !== undefined) {
      for (let i = 0; i < 5; i++) {
        const f = i / 4;
        drawPixelSakuraPetal(ctx, v.tx + (v.x - v.tx) * f, v.ty + (v.y - v.ty) * f - 20, i, 4, '#6eff87');
      }
    }
    drawGroundRuneArray(ctx, v.x, v.y, 70, -prog * 5, '#6eff87', 6, alpha);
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
    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = 'rgba(110, 255, 135, 0.55)';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(v.x, v.y - 24);
    ctx.lineTo(px, py);
    ctx.stroke();
    ctx.translate(px, py);
    ctx.rotate(ang);
    ctx.fillStyle = '#ffe86b';
    ctx.fillRect(-30, -2, 36, 4);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(-10, -1, 24, 2);
    ctx.fillStyle = '#6eff87';
    ctx.fillRect(4, -5, 10, 10);
    ctx.restore();
    ctx.restore();
    return true;
  }

  if (sid === 'luu_tinh_tien_vu' || v.kind === 'cung_rain') {
    const r = v.radius || 240;
    drawGroundRuneArray(ctx, v.x, v.y, r * 0.85, prog * 3, '#6eff87', 8, alpha);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 20; i++) {
      const rx = v.x + Math.sin(i * 4.3) * r * 0.78;
      const ry = v.y + Math.cos(i * 2.7) * r * 0.34;
      const fall = (1 - clamp01(prog * 1.7 - (i % 5) * 0.1)) * 220;
      ctx.fillStyle = i % 2 === 0 ? '#ffe86b' : '#6eff87';
      ctx.fillRect(Math.round(rx - 2), Math.round(ry - fall - 28), 4, 28);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(Math.round(rx - 1), Math.round(ry - fall - 8), 2, 10);
    }
    ctx.restore();
    ctx.restore();
    return true;
  }

  // ================= 7. QUAT =================
  if (sid === 'phong_quyen_van') {
    drawGroundRuneArray(ctx, v.x, v.y, (v.radius || 160) * (0.45 + 0.55 * prog), prog * 7, '#63f2ff', 8, alpha);
    ctx.restore();
    return true;
  }

  if (sid === 'basic_quat' || v.kind === 'quat_wind') {
    const tx = v.tx ?? v.x + 180;
    const ty = v.ty ?? v.y;
    const px = v.x + (tx - v.x) * prog;
    const py = v.y - 20 + (ty - v.y) * prog;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.translate(px, py);
    ctx.rotate(prog * Math.PI * 7);
    ctx.strokeStyle = '#63f2ff';
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.arc(0, 0, 30, 0, Math.PI * 1.45);
    ctx.stroke();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 3;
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
    drawGroundRuneArray(ctx, v.x, v.y, rad * 0.72, prog * Math.PI * 4, '#63f2ff', 10, alpha);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let t = 0; t < 4; t++) {
      const a = prog * Math.PI * 4 + (t * Math.PI) / 2;
      const tx = v.x + Math.cos(a) * rad * 0.45;
      const ty = v.y + Math.sin(a) * rad * 0.24;
      for (let ring = 0; ring < 5; ring++) {
        ctx.strokeStyle = ring % 2 === 0 ? '#63f2ff' : '#ffffff';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.ellipse(tx + Math.sin(prog * 18 + ring) * 8, ty - ring * 20, 14 + ring * 10, 5 + ring * 3, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
    ctx.restore();
    ctx.restore();
    return true;
  }

  // Fallback / long_quyen_phong / quat_tornado
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.translate(v.x, v.y);
  drawGroundRuneArray(ctx, 0, 0, 105, prog * 6, v.color || '#63f2ff', 6, alpha);
  for (let ring = 0; ring < 6; ring++) {
    const rr = 18 + ring * 18;
    const yy = -ring * 24 - 8;
    ctx.strokeStyle = ring % 2 === 0 ? '#63f2ff' : '#ffffff';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.ellipse(Math.sin(prog * 16 + ring) * 10, yy, rr, rr * 0.34, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
  ctx.restore();
  return true;
}
