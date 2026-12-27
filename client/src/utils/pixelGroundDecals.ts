import type { VfxEvent } from '../../../shared/protocol';

export type PixelDecalStyle =
  | 'vuonglam_ult'
  | 'vuonglam_slash'
  | 'huyetnhan_ult'
  | 'huyetnhan_claw'
  | 'thanhhuyen_jade'
  | 'ultraman_plasma'
  | 'yui_stage'
  | 'mio_bass'
  | 'kiem_slash'
  | 'dao_cleave'
  | 'thuong_thrust'
  | 'phap_scorch'
  | 'hoa_ink'
  | 'cung_arrow'
  | 'quat_wind'
  | 'boss_unknown'
  | 'boss_tamnguyet';

export interface GroundDecal {
  id: number;
  x: number;
  y: number;
  tx?: number;
  ty?: number;
  angle: number;
  radius: number;
  style: PixelDecalStyle;
  isUlt: boolean;
  isMedium: boolean;
  seed: number;
  appearAt: number;
  maxLife: number;
  primaryColor: string;
}

let nextDecalId = 1;

/** Deterministic fast pseudo-random helper per decal seed */
function pRand(seed: number, idx: number): number {
  const s = Math.sin(seed * 127.1 + idx * 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

/** Snap scalar value to crisp pixel grid size G */
function snap(v: number, g = 3): number {
  return Math.round(v / g) * g;
}

/** Draw a quantized pixel rectangle centered or offset on grid */
function pxRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, g = 3) {
  ctx.fillRect(snap(x, g), snap(y, g), Math.max(g, snap(w, g)), Math.max(g, snap(h, g)));
}

/** Draw a stepped pixel line between two points using Bresenham-style pixel blocks */
function drawPixelCrackLine(
  ctx: CanvasRenderingContext2D,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  g: number,
  thicknessBlocks: number,
  seed: number,
  jitterPx = 6
) {
  const dx = x1 - x0;
  const dy = y1 - y0;
  const dist = Math.hypot(dx, dy);
  const steps = Math.max(3, Math.ceil(dist / (g * 1.4)));
  const nx = dist > 0 ? -dy / dist : 0;
  const ny = dist > 0 ? dx / dist : 1;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const mid = Math.sin(t * Math.PI);
    const j = Math.sin(t * 14 + seed * 9.1) * jitterPx * mid;
    const px = x0 + dx * t + nx * j;
    const py = y0 + dy * t + ny * j;
    const sz = g * thicknessBlocks;
    ctx.fillRect(snap(px - sz / 2, g), snap(py - sz / 2, g), sz, sz);
  }
}

/** Draw a dithered 2.5D pixel oval crater (deep core + dithered rim) */
function drawPixelCrater(
  ctx: CanvasRenderingContext2D,
  rx: number,
  ry: number,
  g: number,
  coreColor: string,
  midColor: string,
  rimColor: string,
  emberColor: string | null,
  coolGlow: number,
  seed: number
) {
  const cols = Math.ceil((rx * 1.25) / g);
  const rows = Math.ceil((ry * 1.25) / g);
  for (let iy = -rows; iy <= rows; iy++) {
    for (let ix = -cols; ix <= cols; ix++) {
      const gx = ix * g;
      const gy = iy * g;
      const nDist = Math.hypot(gx / rx, gy / ry);
      if (nDist > 1.15) continue;
      const jitter = (pRand(seed, ix * 37 + iy * 19) - 0.5) * 0.24;
      const d = nDist + jitter;
      if (d < 0.44) {
        ctx.fillStyle = coreColor;
        ctx.fillRect(gx, gy, g, g);
      } else if (d < 0.78) {
        // Checkerboard dither between mid and core
        ctx.fillStyle = (ix + iy) % 2 === 0 ? midColor : coreColor;
        ctx.fillRect(gx, gy, g, g);
      } else if (d < 1.0) {
        if ((ix + iy) % 2 === 0 || pRand(seed, ix * 13 + iy * 41) > 0.35) {
          ctx.fillStyle = rimColor;
          ctx.fillRect(gx, gy, g, g);
        }
      }
      if (emberColor && coolGlow > 0.04 && d > 0.22 && d < 0.85 && pRand(seed + 5, ix * 23 + iy * 11) > 0.86) {
        ctx.save();
        ctx.globalAlpha *= coolGlow;
        ctx.fillStyle = emberColor;
        ctx.fillRect(gx, gy, g, g);
        ctx.restore();
      }
    }
  }
}

/** Draw radiating jagged pixel cracks around origin */
function drawRadiatingPixelCracks(
  ctx: CanvasRenderingContext2D,
  count: number,
  minR: number,
  maxR: number,
  g: number,
  crackColor: string,
  highlightColor: string | null,
  seed: number,
  tiltY = 0.52
) {
  for (let i = 0; i < count; i++) {
    const a = (i * Math.PI * 2) / count + (pRand(seed, i) - 0.5) * 0.5;
    const len = minR + pRand(seed + 2, i) * (maxR - minR);
    const sx = Math.cos(a) * (g * 2);
    const sy = Math.sin(a) * (g * 2) * tiltY;
    const ex = Math.cos(a) * len;
    const ey = Math.sin(a) * len * tiltY;
    if (highlightColor) {
      ctx.fillStyle = highlightColor;
      drawPixelCrackLine(ctx, sx, sy + g, ex, ey + g, g, 1, seed + i, 5);
    }
    ctx.fillStyle = crackColor;
    drawPixelCrackLine(ctx, sx, sy, ex, ey, g, i % 3 === 0 ? 2 : 1, seed + i, 6);
  }
}

export function createGroundDecalFromVfx(v: VfxEvent, nowMs: number): GroundDecal | null {
  if (!v || v.kind === 'boss_telegraph' || v.kind === 'danhoi' || v.kind === 'hothe') {
    // Heals & telegraphs generally shouldn't clutter the ground, except special skin heals that leave pretty marks (Yui sakura / VL blood pool)
    if (
      v.kind === 'boss_telegraph' ||
      (v.casterSkinId !== 'admin_yui' && v.casterSkinId !== 'special_vuonglam' && v.casterSkinId !== 'special_thanhhuyen')
    ) {
      return null;
    }
  }

  const sid = v.skillId || '';
  const skin = v.casterSkinId || '';

  const isUlt =
    v.kind === 'vl_huyet_long' ||
    v.kind === 'than_long' ||
    v.kind === 'ngoclong_ulti' ||
    v.kind === 'ultraman_beam' ||
    v.kind === 'mio_amp_drop' ||
    v.kind === 'guitar_encore' ||
    v.kind === 'vankiem' ||
    v.kind === 'dao_whirl' ||
    v.kind === 'thuong_barrage' ||
    v.kind === 'phap_meteor' ||
    v.kind === 'cung_rain' ||
    v.kind === 'quat_tornado' ||
    v.kind === 'thien_kiep' ||
    v.kind === 'tam_nguyet_nova' ||
    v.kind === 'unknown_vortex' ||
    sid === 'vl_phong_rong_mau' ||
    sid === 'than_long_huyet_anh' ||
    sid === 'cuu_thien_thanh_long' ||
    sid === 'spacium_beam' ||
    sid === 'mio_bass_solo' ||
    sid === 'fuwa_fuwa_encore' ||
    sid === 'giang_son_nhu_hoa';

  const isMedium =
    !isUlt &&
    !sid.startsWith('basic_') &&
    v.kind !== 'kiemkhi' &&
    v.kind !== 'dao_cleave' &&
    v.kind !== 'cung_arrow' &&
    v.kind !== 'quat_wind' &&
    v.kind !== 'hoa_splash';

  // Determine exact bespoke pixel decal style
  let style: PixelDecalStyle = 'kiem_slash';
  if (v.kind.startsWith('unknown_')) style = 'boss_unknown';
  else if (v.kind.startsWith('tam_nguyet_')) style = 'boss_tamnguyet';
  else if (skin === 'special_vuonglam' || v.kind.startsWith('vl_') || sid.startsWith('vl_')) {
    style = isUlt ? 'vuonglam_ult' : 'vuonglam_slash';
  } else if (skin === 'special_huyetnhan' || v.kind === 'than_long' || v.kind === 'huyet_an' || v.kind === 'huyet_trao' || v.kind === 'huyet_lien' || v.kind === 'vuc_huyet' || sid.includes('huyet_')) {
    style = isUlt || v.kind === 'huyet_an' || sid === 'huyet_an_nhan_gioi' ? 'huyetnhan_ult' : 'huyetnhan_claw';
  } else if (skin === 'special_thanhhuyen' || v.kind === 'ngoclong_slash' || v.kind === 'ngoclong_ulti') {
    style = 'thanhhuyen_jade';
  } else if (skin === 'special_ultraman' || v.kind.startsWith('ultraman_')) {
    style = 'ultraman_plasma';
  } else if (skin === 'admin_yui' || v.kind.startsWith('guitar_')) {
    style = 'yui_stage';
  } else if (skin === 'special_mio' || v.kind.startsWith('mio_')) {
    style = 'mio_bass';
  } else if (v.kind === 'hoa_splash' || v.kind === 'hoa_dragon' || sid.includes('hoa') || sid === 'mac_thuan_gioi' || sid === 'than_long_xuat_thuy' || sid === 'giang_son_nhu_hoa') {
    style = 'hoa_ink';
  } else if (v.kind === 'dao_cleave' || v.kind === 'dao_whirl' || sid === 'basic_dao' || sid === 'liet_dia_tram' || sid === 'ma_dao_loan_vu') {
    style = 'dao_cleave';
  } else if (v.kind === 'thuong_thrust' || v.kind === 'thuong_barrage' || sid === 'basic_thuong' || sid === 'pha_quan_dot_kich' || sid === 'bach_dieu_trieu_phuong') {
    style = 'thuong_thrust';
  } else if (v.kind === 'cung_arrow' || v.kind === 'cung_rain' || sid === 'basic_cung' || sid === 'tam_lien_tien' || sid === 'luu_tinh_tien_vu') {
    style = 'cung_arrow';
  } else if (v.kind === 'quat_wind' || v.kind === 'quat_tornado' || sid === 'basic_quat' || sid === 'bao_tap_cuong_phien') {
    style = 'quat_wind';
  } else if (v.kind === 'phap_orb' || v.kind === 'phap_meteor' || v.kind === 'loiphap' || v.kind === 'thien_kiep' || sid === 'thien_hoa_luu_tinh' || sid === 'cuu_tieu_thien_loi') {
    style = 'phap_scorch';
  } else {
    style = 'kiem_slash';
  }

  const ang =
    v.angle ??
    (v.tx !== undefined && v.ty !== undefined ? Math.atan2(v.ty - v.y, v.tx - v.x) : ((nextDecalId * 0.7) % (Math.PI * 2)));

  // Pick where the scar lands on the ground (impact spot or caster epicenter)
  const useCasterCenter =
    isUlt ||
    style === 'mio_bass' ||
    style === 'yui_stage' ||
    v.kind === 'dotpha' ||
    v.kind === 'thien_kiep' ||
    v.kind === 'phap_meteor';

  const anchorX = useCasterCenter ? v.x : (v.tx ?? v.x);
  const anchorY = (useCasterCenter ? v.y : (v.ty ?? v.y)) + 4;

  // Delay appearance slightly so the scar lands as the attack strikes the ground
  let delayMs = 110;
  if (style === 'phap_scorch' && (v.kind === 'phap_meteor' || sid === 'thien_hoa_luu_tinh')) delayMs = 420;
  else if (isUlt) delayMs = 240;
  else if (isMedium) delayMs = 170;

  const baseR = v.radius ? Math.min(210, Math.max(40, v.radius * 0.48)) : isUlt ? 150 : isMedium ? 78 : 42;

  return {
    id: nextDecalId++,
    x: anchorX,
    y: anchorY,
    tx: v.tx,
    ty: v.ty,
    angle: ang,
    radius: baseR,
    style,
    isUlt,
    isMedium,
    seed: (nextDecalId * 1.618 + anchorX * 0.03 + anchorY * 0.07) % 997,
    appearAt: nowMs + delayMs,
    maxLife: isUlt ? 7.5 : isMedium ? 5.0 : 3.2,
    primaryColor: v.color || '#b80012',
  };
}

/** Render all active pixel battle scars at Layer 2.6 (underneath shadows, players & entities!) */
export function renderPixelGroundDecals(
  ctx: CanvasRenderingContext2D,
  decals: GroundDecal[],
  nowMs: number,
  viewLeft: number,
  viewTop: number,
  viewRight: number,
  viewBottom: number
): GroundDecal[] {
  if (decals.length === 0) return decals;
  const g = 3; // Crisp 3px pixel block grid matching 3x sprite upscaling

  const alive: GroundDecal[] = [];
  for (let i = 0; i < decals.length; i++) {
    const d = decals[i];
    if (nowMs < d.appearAt) {
      alive.push(d);
      continue;
    }
    const age = (nowMs - d.appearAt) / 1000;
    if (age >= d.maxLife) continue;
    alive.push(d);

    // Viewport culling (allow extra margin for long beams/dragon trenches)
    const cullPad = d.isUlt ? 380 : 180;
    if (d.x < viewLeft - cullPad || d.x > viewRight + cullPad || d.y < viewTop - cullPad || d.y > viewBottom + cullPad) {
      continue;
    }

    const fadeIn = Math.min(1, age / 0.14);
    const fadeWindow = d.isUlt ? 2.4 : d.isMedium ? 1.8 : 1.4;
    const fadeOut = age > d.maxLife - fadeWindow ? Math.max(0, (d.maxLife - age) / fadeWindow) : 1;
    const baseAlpha = 0.72 * fadeIn * fadeOut;
    const coolGlow = Math.max(0, 1 - age / (d.isUlt ? 2.0 : 1.1));

    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.globalAlpha = baseAlpha;
    ctx.translate(snap(d.x, g), snap(d.y, g));

    switch (d.style) {
      case 'vuonglam_ult': {
        // Long diagonal pixel dragon furrow + blood-obsidian crater at end
        const len = 290;
        const dx = Math.cos(d.angle) * len;
        const dy = Math.sin(d.angle) * len * 0.62;
        // Dark trench outline + deep gouge
        ctx.fillStyle = '#240104';
        drawPixelCrackLine(ctx, 0, 0, dx, dy, g, 5, d.seed, 11);
        ctx.fillStyle = '#5c0008';
        drawPixelCrackLine(ctx, 0, 0, dx, dy, g, 3, d.seed + 1, 9);
        ctx.fillStyle = '#9e0010';
        drawPixelCrackLine(ctx, 0, 0, dx, dy, g, 1, d.seed + 2, 7);
        // Blood puddles & shattered stone rubble along trench
        for (let k = 1; k <= 10; k++) {
          const t = k / 10;
          const off = (pRand(d.seed, k) - 0.5) * 44;
          const rx = dx * t + off;
          const ry = dy * t + (pRand(d.seed + 3, k) - 0.5) * 24;
          ctx.fillStyle = k % 2 === 0 ? '#7a0009' : '#3a343d';
          pxRect(ctx, rx, ry, g * (k % 3 === 0 ? 3 : 2), g * 2, g);
        }
        // End impact crater
        ctx.save();
        ctx.translate(snap(dx, g), snap(dy, g));
        drawPixelCrater(ctx, 58, 29, g, '#1a0103', '#5c0008', '#9e0010', '#ec0814', coolGlow, d.seed);
        drawRadiatingPixelCracks(ctx, 6, 28, 78, g, '#2b0205', '#9e0010', d.seed);
        ctx.restore();
        break;
      }

      case 'vuonglam_slash': {
        // Stepped crescent slash or Ancient God blood seal crater
        if (d.isMedium) {
          drawPixelCrater(ctx, 56, 28, g, '#1f0204', '#5c0008', '#9e0010', '#ec0814', coolGlow, d.seed);
          drawRadiatingPixelCracks(ctx, 6, 24, 72, g, '#260104', '#9e0010', d.seed);
        } else {
          const sLen = 38;
          const cx = Math.cos(d.angle + Math.PI / 2) * sLen;
          const cy = Math.sin(d.angle + Math.PI / 2) * sLen * 0.55;
          ctx.fillStyle = '#240104';
          drawPixelCrackLine(ctx, -cx, -cy, cx, cy, g, 3, d.seed, 6);
          ctx.fillStyle = '#9e0010';
          drawPixelCrackLine(ctx, -cx * 0.9, -cy * 0.9 + g, cx * 0.9, cy * 0.9 + g, g, 1, d.seed + 1, 5);
        }
        for (let b = 0; b < 5; b++) {
          const bx = (pRand(d.seed, b * 3) - 0.5) * 64;
          const by = (pRand(d.seed, b * 3 + 1) - 0.5) * 32;
          ctx.fillStyle = b % 2 === 0 ? '#7a0009' : '#b80012';
          pxRect(ctx, bx, by, g * (b % 2 === 0 ? 2 : 1), g, g);
        }
        break;
      }

      case 'huyetnhan_ult': {
        const rad = Math.min(135, d.radius);
        drawPixelCrater(ctx, rad, rad * 0.48, g, '#1a040a', '#4d081a', '#9e0c32', '#ff2957', coolGlow, d.seed);
        drawRadiatingPixelCracks(ctx, 8, rad * 0.5, rad * 1.18, g, '#29040f', '#9e0c32', d.seed);
        // Carved Pixel Blood Eye slit inside crater
        ctx.fillStyle = '#b80c34';
        pxRect(ctx, -18, -3, 36, 6, g);
        ctx.fillStyle = '#e0a82e';
        pxRect(ctx, -3, -9, 6, 18, g);
        // Fractured pixel Mahjong tiles lying around the blast!
        const tileCount = d.isUlt ? 6 : 3;
        for (let m = 0; m < tileCount; m++) {
          const ma = (m * Math.PI * 2) / tileCount + d.seed;
          const mr = rad * (0.65 + pRand(d.seed, m) * 0.55);
          const mx = snap(Math.cos(ma) * mr, g);
          const my = snap(Math.sin(ma) * mr * 0.48, g);
          ctx.fillStyle = '#240812';
          ctx.fillRect(mx - g, my - g, g * 4, g * 3);
          ctx.fillStyle = '#e6d6cf';
          ctx.fillRect(mx, my, g * 3, g * 2);
          ctx.fillStyle = '#c4123a';
          ctx.fillRect(mx + g, my, g, g);
        }
        break;
      }

      case 'huyetnhan_claw': {
        // 3 parallel claw slash marks perpendicular to aim + blood droplets + chipped tile
        const perp = d.angle + Math.PI / 2;
        const dx = Math.cos(d.angle) * 28;
        const dy = Math.sin(d.angle) * 28 * 0.55;
        for (let c = -1; c <= 1; c++) {
          const ox = Math.cos(perp) * c * 11;
          const oy = Math.sin(perp) * c * 6;
          ctx.fillStyle = '#21030b';
          drawPixelCrackLine(ctx, ox - dx, oy - dy, ox + dx, oy + dy, g, 2, d.seed + c, 3);
          ctx.fillStyle = '#b00c34';
          drawPixelCrackLine(ctx, ox - dx, oy - dy + g, ox + dx, oy + dy + g, g, 1, d.seed + c, 3);
        }
        ctx.fillStyle = '#e6d6cf';
        pxRect(ctx, 18, 8, g * 2, g * 2, g);
        ctx.fillStyle = '#c4123a';
        pxRect(ctx, 21, 8, g, g, g);
        break;
      }

      case 'thanhhuyen_jade': {
        if (d.isUlt || d.isMedium) {
          const rad = Math.min(125, d.radius);
          drawPixelCrater(ctx, rad * 0.75, rad * 0.36, g, '#0b2226', '#15474a', '#268082', '#64d9c4', coolGlow, d.seed);
          // 8-petal etched Jade Lotus pixel pattern
          for (let p = 0; p < 8; p++) {
            const pa = (p * Math.PI) / 4;
            const px = Math.cos(pa) * rad * 0.72;
            const py = Math.sin(pa) * rad * 0.35;
            ctx.fillStyle = '#15474a';
            pxRect(ctx, px - g * 2, py - g, g * 4, g * 2, g);
            ctx.fillStyle = '#38a6a8';
            pxRect(ctx, px - g, py - g, g * 2, g, g);
          }
        } else {
          const cx = Math.cos(d.angle) * 26;
          const cy = Math.sin(d.angle) * 26 * 0.55;
          ctx.fillStyle = '#0d262b';
          drawPixelCrackLine(ctx, -cx, -cy, cx, cy, g, 2, d.seed, 4);
          ctx.fillStyle = '#2d9396';
          drawPixelCrackLine(ctx, -cx, -cy + g, cx, cy + g, g, 1, d.seed, 4);
        }
        break;
      }

      case 'ultraman_plasma': {
        if (d.isUlt) {
          // Long scorched Spacium Laser trench!
          const len = 340;
          const dx = Math.cos(d.angle) * len;
          const dy = Math.sin(d.angle) * len * 0.65;
          ctx.fillStyle = '#112c66';
          drawPixelCrackLine(ctx, 0, 0, dx, dy, g, 6, d.seed, 4);
          ctx.fillStyle = '#0b101d';
          drawPixelCrackLine(ctx, 0, 0, dx, dy, g, 4, d.seed + 1, 3);
          if (coolGlow > 0.05) {
            ctx.save();
            ctx.globalAlpha *= coolGlow;
            ctx.fillStyle = '#36c2f0';
            drawPixelCrackLine(ctx, 0, 0, dx, dy, g, 1, d.seed + 2, 2);
            ctx.restore();
          }
        } else {
          drawPixelCrater(ctx, d.radius * 0.68, d.radius * 0.34, g, '#0a101d', '#16356e', '#2872d4', '#4ecaff', coolGlow, d.seed);
          drawRadiatingPixelCracks(ctx, 5, 16, d.radius * 0.85, g, '#101b33', '#2872d4', d.seed);
        }
        break;
      }

      case 'yui_stage': {
        // Scattered pixel sakura petals & musical notes resting on ground
        if (d.isUlt || d.isMedium) {
          drawPixelCrater(ctx, d.radius * 0.62, d.radius * 0.3, g, '#2b1024', '#6b1d52', '#c43180', '#ebb424', coolGlow * 0.8, d.seed);
        }
        const petalCount = d.isUlt ? 16 : d.isMedium ? 9 : 5;
        for (let p = 0; p < petalCount; p++) {
          const a = (p * Math.PI * 2) / petalCount + d.seed;
          const r = (d.isUlt ? 130 : 48) * (0.3 + pRand(d.seed, p) * 0.8);
          const px = Math.cos(a) * r;
          const py = Math.sin(a) * r * 0.48;
          ctx.fillStyle = p % 3 === 0 ? '#ebb424' : p % 2 === 0 ? '#e63e96' : '#f28ac4';
          pxRect(ctx, px, py, g * 2, g, g);
          ctx.fillStyle = '#ffd1eb';
          pxRect(ctx, px, py, g, g, g);
        }
        break;
      }

      case 'mio_bass': {
        // Concentric cracked purple pixel speaker ripples + bass amp slam crater
        const rad = Math.min(130, d.radius);
        drawPixelCrater(ctx, rad * 0.55, rad * 0.28, g, '#160d2e', '#321c6b', '#6940d6', '#b399ff', coolGlow, d.seed);
        for (let ring = 1; ring <= (d.isUlt ? 3 : 2); ring++) {
          const rr = rad * (0.55 + ring * 0.28);
          const segs = 16;
          for (let s = 0; s < segs; s++) {
            if ((s + ring) % 3 === 0) continue;
            const sa = (s * Math.PI * 2) / segs;
            ctx.fillStyle = ring === 1 ? '#5734b8' : '#2b1a59';
            pxRect(ctx, Math.cos(sa) * rr, Math.sin(sa) * rr * 0.46, g * 2, g, g);
          }
        }
        break;
      }

      case 'hoa_ink': {
        // Pixel Sumi-e black ink puddle + golden calligraphy flecks
        const rad = d.isUlt ? 110 : d.isMedium ? 65 : 34;
        drawPixelCrater(ctx, rad, rad * 0.48, g, '#0b0e1c', '#182038', '#29375e', '#d9a416', coolGlow * 0.7, d.seed);
        for (let k = 0; k < (d.isUlt ? 10 : 5); k++) {
          const a = pRand(d.seed, k * 5) * Math.PI * 2;
          const dist = rad * (0.65 + pRand(d.seed, k * 5 + 1) * 0.7);
          ctx.fillStyle = k % 3 === 0 ? '#d9a416' : k % 2 === 0 ? '#182038' : '#229e80';
          pxRect(ctx, Math.cos(a) * dist, Math.sin(a) * dist * 0.5, g * 2, g, g);
        }
        break;
      }

      case 'dao_cleave': {
        // Heavy blade chop groove + magma embers
        drawPixelCrater(ctx, d.radius * 0.65, d.radius * 0.34, g, '#1a0a07', '#4a170c', '#9c2d19', '#eb8c26', coolGlow, d.seed);
        drawRadiatingPixelCracks(ctx, d.isUlt ? 8 : 4, 18, d.radius * 0.95, g, '#260b06', '#b82e18', d.seed);
        break;
      }

      case 'thuong_thrust': {
        // Piercing pit + directional dust skid
        const bx = -Math.cos(d.angle) * 34;
        const by = -Math.sin(d.angle) * 34 * 0.55;
        ctx.fillStyle = '#291c0e';
        drawPixelCrackLine(ctx, bx, by, 0, 0, g, 3, d.seed, 3);
        drawPixelCrater(ctx, d.radius * 0.45, d.radius * 0.24, g, '#1a1108', '#422c13', '#8a5e22', '#ebb424', coolGlow, d.seed);
        break;
      }

      case 'phap_scorch': {
        // Sooty dark meteor / lightning scorch crater
        const rad = Math.min(135, d.radius);
        drawPixelCrater(ctx, rad, rad * 0.48, g, '#0a0812', '#1d142e', '#452b73', d.primaryColor, coolGlow, d.seed);
        drawRadiatingPixelCracks(ctx, d.isUlt ? 9 : 5, rad * 0.45, rad * 1.15, g, '#161024', '#6d3ec4', d.seed);
        break;
      }

      case 'cung_arrow': {
        // Scorch spot + stuck diagonal pixel arrows in the ground!
        if (d.isUlt || d.isMedium) {
          drawPixelCrater(ctx, d.radius * 0.65, d.radius * 0.32, g, '#101f14', '#1d4026', '#2c693a', null, 0, d.seed);
        }
        const arrCount = d.isUlt ? 7 : 2;
        for (let a = 0; a < arrCount; a++) {
          const ang = (a * Math.PI * 2) / arrCount + d.seed;
          const dist = arrCount === 2 ? a * 18 : 18 + pRand(d.seed, a) * d.radius * 0.7;
          const ax = snap(Math.cos(ang) * dist, g);
          const ay = snap(Math.sin(ang) * dist * 0.46, g);
          // Tiny ground shadow
          ctx.fillStyle = 'rgba(10, 18, 12, 0.55)';
          ctx.fillRect(ax - g, ay, g * 3, g);
          // Stuck angled pixel shaft + green fletching
          ctx.fillStyle = '#9c7822';
          ctx.fillRect(ax, ay - g * 3, g, g * 3);
          ctx.fillRect(ax + g, ay - g * 5, g, g * 2);
          ctx.fillStyle = '#24c45a';
          ctx.fillRect(ax + g * 2, ay - g * 6, g * 2, g * 2);
        }
        break;
      }

      case 'quat_wind': {
        // Swirling pixel wind-gouge rings + fallen cyan/emerald leaves
        const rad = d.radius;
        for (let k = 0; k < (d.isUlt ? 10 : 5); k++) {
          const a = d.seed + k * 0.85;
          const r = rad * (0.35 + (k % 3) * 0.25);
          ctx.fillStyle = k % 2 === 0 ? '#185463' : '#268ea3';
          pxRect(ctx, Math.cos(a) * r, Math.sin(a) * r * 0.46, g * 3, g, g);
          ctx.fillStyle = '#5edef0';
          pxRect(ctx, Math.cos(a + 0.35) * r * 0.9, Math.sin(a + 0.35) * r * 0.42, g, g, g);
        }
        break;
      }

      case 'boss_unknown': {
        // Flickering pixel glitch blocks eating the stone floor
        const rad = d.radius;
        for (let b = 0; b < (d.isUlt ? 16 : 9); b++) {
          const bx = (pRand(d.seed, b * 2) - 0.5) * rad * 1.6;
          const by = (pRand(d.seed, b * 2 + 1) - 0.5) * rad * 0.78;
          ctx.fillStyle = b % 3 === 0 ? '#07040c' : b % 3 === 1 ? '#5b138a' : '#b832eb';
          pxRect(ctx, bx, by, g * (2 + (b % 3)), g * (1 + (b % 2)), g);
        }
        break;
      }

      case 'boss_tamnguyet': {
        // Dark horror ichor pool & purple-crimson rifts
        drawPixelCrater(ctx, d.radius * 0.9, d.radius * 0.42, g, '#120208', '#420520', '#8f0d3c', '#ff245b', coolGlow, d.seed);
        drawRadiatingPixelCracks(ctx, 7, d.radius * 0.4, d.radius * 1.15, g, '#1a020c', '#8f0d3c', d.seed);
        break;
      }

      case 'kiem_slash':
      default: {
        // Crisp stepped pixel sword slash + optional spirit sword hilt on Ult
        if (d.isUlt) {
          drawPixelCrater(ctx, d.radius * 0.75, d.radius * 0.36, g, '#0d1b26', '#18425e', '#2680b8', '#63c8ff', coolGlow, d.seed);
          drawRadiatingPixelCracks(ctx, 6, 20, d.radius * 0.95, g, '#0e1e2b', '#2680b8', d.seed);
          for (let s = 0; s < 4; s++) {
            const sa = (s * Math.PI) / 2 + 0.4 + d.seed;
            const sx = snap(Math.cos(sa) * d.radius * 0.52, g);
            const sy = snap(Math.sin(sa) * d.radius * 0.25, g);
            ctx.fillStyle = '#3daee8';
            ctx.fillRect(sx, sy - g * 5, g, g * 5);
            ctx.fillStyle = '#e6b822';
            ctx.fillRect(sx - g, sy - g * 5, g * 3, g);
          }
        } else {
          const cx = Math.cos(d.angle + Math.PI / 2) * 24;
          const cy = Math.sin(d.angle + Math.PI / 2) * 24 * 0.55;
          ctx.fillStyle = '#11262e';
          drawPixelCrackLine(ctx, -cx, -cy, cx, cy, g, 2, d.seed, 4);
          ctx.fillStyle = d.primaryColor || '#3ec79a';
          drawPixelCrackLine(ctx, -cx * 0.85, -cy * 0.85 + g, cx * 0.85, cy * 0.85 + g, g, 1, d.seed, 3);
        }
        break;
      }
    }

    ctx.restore();
  }

  return alive;
}
