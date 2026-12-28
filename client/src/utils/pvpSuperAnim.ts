// Pure Stepped-FPS (>=15fps) Integer-Grid Pixel-Art Cutscene Engine
// Zero static AI images, ZERO smooth anti-aliased curves, ZERO PvP input lock.
// 13 RADICALLY DISTINCT pixel-art super-move choreographies + pixel portrait cut-ins!

import {
  acquirePixelBuffer,
  pxBolt,
  pxDisk,
  pxDitherBlob,
  pxDitherVignette,
  pxDragon,
  pxLine,
  pxRect,
  pxRing,
  pxSakura,
  pxStar,
  pxSwordSprite,
} from './pvpSuperPixelPrimitives';

export type PvpSuperTheme =
  | 'vuonglam'
  | 'huyetnhan'
  | 'thanhhuyen'
  | 'ultraman'
  | 'yui'
  | 'mio'
  | 'dao'
  | 'thuong'
  | 'phap'
  | 'hoa'
  | 'cung'
  | 'quat'
  | 'xianxia';

export interface PvpSuperAnimState {
  id: number;
  theme: PvpSuperTheme;
  startedAt: number; // -1 until latched to rAF `now`
  durationMs: number;
  casterX: number;
  casterY: number;
  targetX: number;
  targetY: number;
  angle: number;
  skillName: string;
  casterName: string;
  casterSkinId?: string;
  accent: string;
  isOpponent: boolean;
}

export interface PvpSuperCameraMod {
  zoomMult: number;
  tiltRad: number;
  focusX: number;
  focusY: number;
  focusBlend: number;
  shakeAmp: number;
  inHitstop: boolean;
}

export interface PvpSuperRenderOpts {
  viewX: number;
  viewY: number;
  zoom: number;
  portraitImg?: HTMLImageElement | null;
  cultImg?: HTMLImageElement | null;
  cultRow?: number;
}

export const PVP_SUPER_DURATION_MS = 1850;
const PIXEL_STEP_FPS = 15; // >= 10fps crisp stepped arcade pixel keyframes (~28 frames)
const PIXEL_STEP_MS = 1000 / PIXEL_STEP_FPS;

export function resolvePvpSuperTheme(skinId?: string, vfxKind?: string, skillId?: string): PvpSuperTheme {
  if (skinId === 'special_vuonglam' || vfxKind === 'vl_huyet_long') return 'vuonglam';
  if (skinId === 'special_huyetnhan' || vfxKind === 'than_long') return 'huyetnhan';
  if (skinId === 'special_thanhhuyen' || vfxKind === 'ngoclong_ulti') return 'thanhhuyen';
  if (skinId === 'special_ultraman' || vfxKind === 'ultraman_beam') return 'ultraman';
  if (skinId === 'admin_yui' || vfxKind === 'guitar_encore') return 'yui';
  if (skinId === 'special_mio' || vfxKind === 'mio_amp_drop') return 'mio';
  if (vfxKind === 'dao_whirl') return 'dao';
  if (vfxKind === 'thuong_barrage') return 'thuong';
  if (vfxKind === 'phap_meteor') return 'phap';
  if (vfxKind === 'hoa_dragon' || vfxKind === 'hoa_splash' || skillId === 'giang_son_nhu_hoa') return 'hoa';
  if (vfxKind === 'cung_rain') return 'cung';
  if (vfxKind === 'quat_tornado') return 'quat';
  return 'xianxia';
}

const THEME_PALETTE: Record<
  PvpSuperTheme,
  { core: string; glow: string; dark: string; sub: string; tag: string }
> = {
  vuonglam: { core: '#e11d48', glow: '#ff6b8b', dark: '#1a0308', sub: '#fbbf24', tag: 'CỔ THẦN CỬU TINH' },
  huyetnhan: { core: '#ff1e56', glow: '#fb7185', dark: '#18020a', sub: '#f59e0b', tag: 'HUYẾT NHÃN THIÊN CƠ' },
  thanhhuyen: { core: '#14b8a6', glow: '#67e8f9', dark: '#02171a', sub: '#c4b5fd', tag: 'NGỌC HOÀN THANH LIÊN' },
  ultraman: { core: '#38bdf8', glow: '#e0f2fe', dark: '#020d1f', sub: '#ef4444', tag: 'M78 SPACIUM MATRIX' },
  yui: { core: '#fb7185', glow: '#fbcfe8', dark: '#1e0412', sub: '#fde047', tag: 'SAKURA GUITAR ENCORE' },
  mio: { core: '#8b5cf6', glow: '#c4b5fd', dark: '#0c041c', sub: '#22d3ee', tag: 'MIDNIGHT BASS DROP' },
  dao: { core: '#f97316', glow: '#fed7aa', dark: '#1c0702', sub: '#ef4444', tag: 'MA ĐẠO LOẠN VŨ' },
  thuong: { core: '#f59e0b', glow: '#fef08a', dark: '#1a0d02', sub: '#fb7185', tag: 'BÁCH ĐIỂU TRIỀU PHƯỢNG' },
  phap: { core: '#a855f7', glow: '#e9d5ff', dark: '#11041f', sub: '#38bdf8', tag: 'THIÊN HỎA LƯU TINH' },
  hoa: { core: '#2dd4bf', glow: '#fef3c7', dark: '#070e16', sub: '#f5c451', tag: 'GIANG SƠN NHƯ HỌA' },
  cung: { core: '#22c55e', glow: '#bbf7d0', dark: '#04140a', sub: '#fde047', tag: 'TINH HÀ TIỄN VŨ' },
  quat: { core: '#06b6d4', glow: '#a5f3fc', dark: '#03121a', sub: '#86efac', tag: 'BÃO TÁP CUỒNG PHIẾN' },
  xianxia: { core: '#38bdf8', glow: '#72ffe0', dark: '#040e1f', sub: '#f5c451', tag: 'VẠN KIẾM QUY TÔNG' },
};

/**
 * PvP-SAFE Cinematic Camera Mod: gentle framing & stepped punch without blocking controls!
 */
export function getPvpSuperCameraMod(anim: PvpSuperAnimState | null, now: number): PvpSuperCameraMod | null {
  if (!anim) return null;
  const el = anim.startedAt < 0 ? 0 : now - anim.startedAt;
  if (el < 0) {
    return { zoomMult: 1, tiltRad: 0, focusX: anim.casterX, focusY: anim.casterY, focusBlend: 0, shakeAmp: 0, inHitstop: false };
  }
  if (el >= anim.durationMs) return null;

  let zoomMult = 1;
  let tiltRad = 0;
  let focusBlend = 0;
  let shakeAmp = 0;

  if (el < 260) {
    const p = el / 260;
    const easeOut = 1 - (1 - p) * (1 - p);
    zoomMult = 1 + easeOut * 0.095;
    tiltRad = -0.016 * easeOut;
    focusBlend = 0.16 * easeOut;
    shakeAmp = 2.8 * easeOut;
  } else if (el < 1040) {
    const p = (el - 260) / 780;
    zoomMult = 1.095 - p * 0.025;
    tiltRad = -0.016 + p * 0.03;
    focusBlend = 0.16;
    shakeAmp = 3.2 + p * 4;
  } else if (el < 1230) {
    zoomMult = 1.12;
    tiltRad = 0.014;
    focusBlend = 0.12;
    shakeAmp = 10;
  } else {
    const p = (el - 1230) / Math.max(1, anim.durationMs - 1230);
    const ease = 1 - p * p;
    zoomMult = 1 + 0.095 * ease;
    tiltRad = 0.014 * ease;
    focusBlend = 0.12 * ease;
    shakeAmp = 5.5 * ease;
  }

  const midX = anim.casterX + (anim.targetX - anim.casterX) * 0.45;
  const midY = anim.casterY + (anim.targetY - anim.casterY) * 0.45;
  return { zoomMult, tiltRad, focusX: midX, focusY: midY, focusBlend, shakeAmp, inHitstop: false };
}

/** World-space pass stays minimal/empty because the unified Pixel Framebuffer handles 100% crisp grid-locked pixel art! */
export function drawPvpSuperWorldLayer(
  _ctx: CanvasRenderingContext2D,
  _anim: PvpSuperAnimState,
  _now: number,
  _camX: number,
  _camY: number,
  _viewW: number,
  _viewH: number
) {
  // Intentionally empty: world-projected pixel choreography is rendered on the unified integer pixel framebuffer
  // in drawPvpSuperScreenOverlay so zero smooth anti-aliased strokes or mixels can ever appear.
}

/** Stepped-FPS Pure Pixel-Art Choreography + Pixel Portrait Cut-In Banner */
export function drawPvpSuperScreenOverlay(
  ctx: CanvasRenderingContext2D,
  anim: PvpSuperAnimState,
  now: number,
  viewW: number,
  viewH: number,
  opts?: PvpSuperRenderOpts
) {
  const rawEl = anim.startedAt < 0 ? 0 : Math.max(0, now - anim.startedAt);
  if (rawEl >= anim.durationMs) return;

  // Quantize animation to crisp 15 FPS stepped keyframes!
  const frameIdx = Math.floor(rawEl / PIXEL_STEP_MS);
  const el = frameIdx * PIXEL_STEP_MS;
  const pal = THEME_PALETTE[anim.theme];

  // Uniform true-pixel framebuffer (~384x216 at 1080p, ~420x195 on mobile landscape)
  const pxScale = Math.max(2, Math.round(Math.min(viewW, viewH) / 210));
  const bw = Math.max(160, Math.ceil(viewW / pxScale));
  const bh = Math.max(120, Math.ceil(viewH / pxScale));
  const buf = acquirePixelBuffer(bw, bh);
  if (!buf) return;
  const p = buf.ctx;

  // Project world coordinates onto exact pixel framebuffer coordinates
  const vx = opts?.viewX ?? anim.casterX;
  const vy = opts?.viewY ?? anim.casterY;
  const zm = opts?.zoom ?? 1;
  const cx = Math.round(((anim.casterX - vx) * zm + viewW * 0.5) / pxScale);
  const cy = Math.round(((anim.casterY - vy) * zm + viewH * 0.5) / pxScale);
  const tx = Math.round(((anim.targetX - vx) * zm + viewW * 0.5) / pxScale);
  const ty = Math.round(((anim.targetY - vy) * zm + viewH * 0.5) / pxScale);
  const ang = Math.atan2(ty - cy, tx - cx);

  const chargeP = Math.min(1, el / 240);
  const atkP = Math.max(0, Math.min(1, (el - 66) / 1000));
  const impactP = el >= 1000 ? Math.min(1, (el - 1000) / 850) : 0;
  const fadeOut = el > 1250 ? Math.max(0, 1 - (el - 1250) / Math.max(1, anim.durationMs - 1250)) : 1;

  p.save();
  p.globalAlpha = fadeOut;

  // 1) Bayer 4x4 Ordered-Dithered Edge Vignette (keeps duel center completely readable!)
  const vigStrength = el < 200 ? (el / 200) * 0.72 : el < 1200 ? 0.72 : Math.max(0, 0.72 * fadeOut);
  const midPxX = Math.round((cx + tx) * 0.5);
  const midPxY = Math.round((cy + ty) * 0.5);
  pxDitherVignette(p, bw, bh, midPxX, midPxY, Math.round(Math.min(bw, bh) * 0.28), pal.dark, vigStrength);

  // 2) Stepped Radial Pixel Speedlines around outer edge
  if (el < 1320) {
    const lineCount = 32;
    const screenCx = Math.round(bw * 0.5);
    const screenCy = Math.round(bh * 0.5);
    const minDim = Math.min(bw, bh);
    const maxDim = Math.max(bw, bh);
    for (let i = 0; i < lineCount; i++) {
      const a = (i / lineCount) * Math.PI * 2 + (frameIdx % 2) * 0.03;
      const inR = minDim * 0.43 + ((i * 11 + frameIdx * 7) % 14);
      const outR = maxDim * 0.78;
      const col = i % 3 === 0 ? pal.sub : i % 2 === 0 ? pal.glow : pal.core;
      pxLine(
        p,
        screenCx + Math.cos(a) * inR,
        screenCy + Math.sin(a) * inR,
        screenCx + Math.cos(a) * outR,
        screenCy + Math.sin(a) * outR,
        col,
        i % 4 === 0 ? 2 : 1
      );
    }
  }

  // 3) Pixel Caster Initiation Ring (Act I: immediate impact from Frame 0)
  if (chargeP > 0) {
    const r = Math.round(8 + chargeP * 14);
    pxRing(p, cx, cy + 2, r, Math.round(r * 0.5), pal.glow, 1, 0, Math.PI * 2, frameIdx * 0.25);
    pxRing(p, cx, cy + 2, r + 4, Math.round((r + 4) * 0.5), pal.sub, 1, frameIdx * 0.3, frameIdx * 0.3 + Math.PI * 1.4);
  }

  // ============================================================================
  // 13 HAND-PIXELATED SUPER-MOVE CHOREOGRAPHIES ON THE PIXEL FRAMEBUFFER
  // ============================================================================

  if (anim.theme === 'vuonglam') {
    // Rotating 8-Star Ancient God Forehead Matrix behind caster
    const haloR = Math.round(24 * Math.max(0.35, chargeP));
    const hx = cx;
    const hy = cy - 10;
    pxRing(p, hx, hy, haloR, haloR, '#fbbf24', 2, 0, Math.PI * 2);
    pxRing(p, hx, hy, Math.max(4, haloR - 5), Math.max(4, haloR - 5), '#e11d48', 1, 0, Math.PI * 2);
    pxDitherBlob(p, hx, hy, 8, 8, '#e11d48', 0.9);
    pxStar(p, hx, hy, 4, '#fde047');
    const lit = Math.min(8, Math.floor(atkP * 10) + 1);
    for (let i = 0; i < 8; i++) {
      const sa = (i * Math.PI) / 4 + frameIdx * 0.14;
      const sx = hx + Math.cos(sa) * (haloR - 2);
      const sy = hy + Math.sin(sa) * (haloR - 2);
      if (i < lit) pxStar(p, sx, sy, 3, '#fde047', '#ffffff');
      else pxDisk(p, sx, sy, 2, 2, '#450a0a', '#090104');
    }
    // 4 Spiked Golden Soul-Lock Chains snapping onto target
    const cP = Math.min(1, atkP * 1.8 + 0.15);
    for (let c = 0; c < 4; c++) {
      const ca = (c * Math.PI) / 2 + 0.45;
      const sx = tx + Math.cos(ca) * 65;
      const sy = ty + Math.sin(ca) * 40;
      const ex = sx + (tx - sx) * cP;
      const ey = sy + (ty - sy) * cP;
      pxLine(p, sx, sy, ex, ey, '#fbbf24', 2, '#24040b');
      if (cP > 0.4) pxStar(p, ex, ey, 3, '#ff6b8b');
    }
    // Twin Coiling Pixel Ancestral Blood-Gold Dragons
    const dist = Math.max(96, Math.hypot(tx - cx, ty - cy) + 56);
    pxDragon(p, cx, cy - 6, ang, -8 + atkP * dist, el, 20, 9, '#dc2626', '#fb7185', '#fbbf24', 6);
    pxDragon(p, cx, cy - 10, ang, -18 + atkP * dist * 0.94, el + 200, 14, -7, '#991b1b', '#fbbf24', '#fde047', 4);
    if (impactP > 0) pxDitherBlob(p, tx, ty, Math.round(16 + impactP * 28), Math.round(12 + impactP * 20), '#e11d48', 0.85 * (1 - impactP));

  } else if (anim.theme === 'huyetnhan') {
    // Rotating Crimson Pixel Luopan Hexagram beneath target
    const lr = Math.round(42 * Math.min(1, atkP * 2 + 0.25));
    pxRing(p, tx, ty, lr, Math.round(lr * 0.56), '#ff1e56', 2);
    for (let t = 0; t < 2; t++) {
      const rot = t * (Math.PI / 3) - frameIdx * 0.12;
      for (let k = 0; k < 3; k++) {
        const a1 = rot + (k * Math.PI * 2) / 3;
        const a2 = rot + ((k + 1) * Math.PI * 2) / 3;
        pxLine(
          p,
          tx + Math.cos(a1) * lr * 0.8,
          ty + Math.sin(a1) * lr * 0.44,
          tx + Math.cos(a2) * lr * 0.8,
          ty + Math.sin(a2) * lr * 0.44,
          '#f59e0b',
          1
        );
      }
    }
    // Giant Pixel Celestial Blood Eye above caster
    const ex = cx;
    const ey = Math.max(28, cy - 38);
    const open = Math.min(1, atkP * 2.5 + 0.2);
    const ew = 44;
    const eh = Math.max(3, Math.round(22 * open));
    pxDisk(p, ex, ey, ew, eh, '#3f0514', '#ff2a55');
    pxDitherBlob(p, ex, ey, 22, Math.max(2, Math.round(eh * 0.8)), '#e11d48', 0.7);
    pxDisk(p, ex, ey, Math.round(12 * open), Math.round(12 * open), '#ff1744', '#090205');
    pxDisk(p, ex, ey, Math.max(1, Math.round(3 * open)), Math.round(11 * open), '#090205');
    pxRect(p, ex - 2, ey - Math.round(4 * open), 2, 2, '#ffffff');
    // Zigzag Crimson-White Gaze Beam down to target
    if (atkP > 0.15) {
      pxLine(p, ex, ey, tx, ty, '#ff1e56', 5, '#2b030e');
      pxLine(p, ex, ey, tx, ty, '#ffe4e6', 2);
      pxBolt(p, ex, ey, tx, ty, frameIdx, '#ff7597', '#ffffff', 6);
    }
    // 10 Chunky Pixel Mahjong Fate Tiles converging & bursting!
    const tileR = impactP > 0 ? 6 + impactP * 68 : 54 * Math.max(0.12, 1 - Math.max(0, atkP - 0.5) * 1.8) + 6;
    for (let i = 0; i < 10; i++) {
      const a = frameIdx * 0.24 + (i * Math.PI * 2) / 10;
      const mx = Math.round(tx + Math.cos(a) * tileR);
      const my = Math.round(ty + Math.sin(a) * tileR * 0.6);
      pxRect(p, mx - 3, my - 4, 6, 8, '#090205');
      pxRect(p, mx - 2, my - 3, 4, 6, '#fff5e4');
      pxRect(p, mx - 1, my - 2, 2, 4, i % 2 === 0 ? '#e11d48' : '#16a34a');
    }

  } else if (anim.theme === 'thanhhuyen') {
    // Rotating Jade Bi-Disc Halo around caster
    pxRing(p, cx, cy - 6, 20, 20, '#5eead4', 2);
    pxRing(p, cx, cy - 6, 26, 26, '#c4b5fd', 1, frameIdx * 0.3, frameIdx * 0.3 + Math.PI * 1.4);
    // Rising Dithered Jade-Amethyst Waterfall Pillar at target
    const ph = Math.round(Math.min(1, atkP * 1.9 + 0.15) * 100);
    pxDitherBlob(p, tx, ty - Math.round(ph * 0.45), 24, Math.max(8, Math.round(ph * 0.5)), '#14b8a6', 0.62);
    // Twin Stepped Helical Ribbons
    for (let strand = 0; strand < 2; strand++) {
      const col = strand === 0 ? '#5eead4' : '#c4b5fd';
      let prevX = tx;
      let prevY = ty;
      for (let st = 1; st <= 16; st++) {
        const t = st / 16;
        const a = t * Math.PI * 3.8 - frameIdx * 0.42 + strand * Math.PI;
        const nx = tx + Math.cos(a) * (28 * (1 - t * 0.45));
        const ny = ty - t * ph;
        pxLine(p, prevX, prevY, nx, ny, col, 2, '#031d21');
        prevX = nx;
        prevY = ny;
      }
    }
    // 12-Petal Pixel Spirit Lotus underneath target
    const bloom = Math.min(1, atkP * 1.8 + 0.25);
    for (let i = 0; i < 12; i++) {
      const a = (i * Math.PI) / 6 + frameIdx * 0.06;
      const dist = (i % 2 === 0 ? 22 : 14) * bloom;
      const lx = tx + Math.cos(a) * dist;
      const ly = ty + 2 + Math.sin(a) * dist * 0.56;
      pxDisk(p, lx, ly, Math.round(8 * bloom), Math.round(4 * bloom), i % 2 === 0 ? '#5eead4' : '#c4b5fd', '#042024');
    }
    // Ascending Pixel Spirit Stars
    for (let m = 0; m < 14; m++) {
      const mp = ((frameIdx * 0.07 + m * 0.071) % 1);
      pxStar(p, tx + Math.sin(m * 3.1 + frameIdx * 0.2) * 28, ty + 4 - mp * 90, 2, m % 2 === 0 ? '#67e8f9' : '#c4b5fd');
    }

  } else if (anim.theme === 'ultraman') {
    const beamLen = Math.min(1, atkP * 2.2 + 0.15) * 240;
    const beamW = Math.max(4, Math.round((9 + Math.sin(frameIdx * 1.4) * 2) * fadeOut));
    // M78 Spinning Pixel Diamond Focus Matrix in front of caster
    for (let d = 0; d < 2; d++) {
      const mx = cx + Math.cos(ang) * (10 + d * 7);
      const my = cy - 6 + Math.sin(ang) * (10 + d * 7);
      const rot = (d === 0 ? 1 : -1) * frameIdx * 0.25;
      const r = 10;
      for (let k = 0; k < 4; k++) {
        const a1 = rot + (k * Math.PI) / 2;
        const a2 = rot + ((k + 1) * Math.PI) / 2;
        pxLine(p, mx + Math.cos(a1) * r, my + Math.sin(a1) * r, mx + Math.cos(a2) * r, my + Math.sin(a2) * r, d === 0 ? '#38bdf8' : '#ef4444', 2, '#040a18');
      }
    }
    // Giant Pixel Spacium Beam + Crackling Lightning Arcs
    const bx0 = cx + Math.cos(ang) * 8;
    const by0 = cy - 6 + Math.sin(ang) * 8;
    const bx1 = bx0 + Math.cos(ang) * beamLen;
    const by1 = by0 + Math.sin(ang) * beamLen;
    pxLine(p, bx0, by0, bx1, by1, '#38bdf8', beamW + 4, '#021226');
    pxLine(p, bx0, by0, bx1, by1, '#bae6fd', beamW);
    pxLine(p, bx0, by0, bx1, by1, '#ffffff', Math.max(2, Math.floor(beamW * 0.5)));
    pxBolt(p, bx0, by0, bx1, by1, frameIdx, '#38bdf8', '#ffffff', 8);
    // Supersonic Pixel Mach Chevrons rushing along beam
    const perpX = -Math.sin(ang);
    const perpY = Math.cos(ang);
    for (let r = 0; r < 6; r++) {
      const distAlong = ((frameIdx * 18 + r * 42) % Math.max(36, beamLen)) + 12;
      const rx = bx0 + Math.cos(ang) * distAlong;
      const ry = by0 + Math.sin(ang) * distAlong;
      const tipX = rx + Math.cos(ang) * 10;
      const tipY = ry + Math.sin(ang) * 10;
      const wing = beamW + 4;
      pxLine(p, tipX, tipY, rx - Math.cos(ang) * 6 + perpX * wing, ry - Math.sin(ang) * 6 + perpY * wing, r % 2 === 0 ? '#ffffff' : '#38bdf8', 2);
      pxLine(p, tipX, tipY, rx - Math.cos(ang) * 6 - perpX * wing, ry - Math.sin(ang) * 6 - perpY * wing, r % 2 === 0 ? '#ffffff' : '#38bdf8', 2);
    }

  } else if (anim.theme === 'yui') {
    // 5 Vibrating Pixel Guitar Strings arching across battlefield
    for (let s = -2; s <= 2; s++) {
      const syOff = s * 5;
      const vib = Math.round(Math.sin(frameIdx * 1.4 + s * 1.6) * (1 - atkP * 0.4) * 6);
      const midX = Math.round((cx + tx) * 0.5);
      const midY = Math.round((cy + ty) * 0.5 - 6 + syOff + vib);
      const col = s === 0 ? '#fde047' : '#f472b6';
      pxLine(p, cx, cy - 6 + syOff, midX, midY, col, 1, '#240414');
      pxLine(p, midX, midY, tx, ty - 4 + syOff, col, 1, '#240414');
    }
    // Pixel Stage Spotlight Cone onto target
    pxDitherBlob(p, tx, ty - 14, 34, 24, '#fb7185', 0.45);
    // 22 Authentic 5-Petal Pixel Sakura Blossoms + Gold Stars + Pixel Musical Notes
    for (let i = 0; i < 22; i++) {
      const a = (i / 22) * Math.PI * 2 + frameIdx * 0.16;
      const r = 10 + atkP * 68 + impactP * 20 + (i % 3) * 9;
      const sx = tx + Math.cos(a) * r;
      const sy = ty - 6 + Math.sin(a) * r * 0.62;
      if (i % 4 === 0) pxStar(p, sx, sy, 3, '#fde047', '#ffffff');
      else pxSakura(p, sx, sy, 3, frameIdx + i, '#fbcfe8', '#fb7185');
    }

  } else if (anim.theme === 'mio') {
    const ampScale = Math.min(1, atkP * 2.5 + 0.35);
    for (const side of [-1, 1]) {
      const ax = Math.round(cx + side * 26);
      const ay = Math.round(cy - 18 * ampScale);
      const w = Math.max(8, Math.round(16 * ampScale));
      const h = Math.max(12, Math.round(24 * ampScale));
      pxRect(p, ax - Math.floor(w / 2) - 1, ay - Math.floor(h / 2) - 1, w + 2, h + 2, '#090214');
      pxRect(p, ax - Math.floor(w / 2), ay - Math.floor(h / 2), w, h, '#1e1038');
      pxRect(p, ax - Math.floor(w / 2), ay - Math.floor(h / 2), w, 2, '#a855f7');
      const thump = (frameIdx % 2 === 0) ? 4 : 3;
      for (const wy of [-4, 5]) {
        pxDisk(p, ax, ay + wy, thump, thump, '#22d3ee', '#070210');
        pxRect(p, ax, ay + wy, 1, 1, '#ffffff');
      }
    }
    // 28-Bar Pixel Midnight Equalizer Ring around target
    const eqR = 22 + atkP * 44;
    for (let i = 0; i < 28; i++) {
      const a = (i / 28) * Math.PI * 2 + frameIdx * 0.14;
      const h = 5 + Math.abs(Math.sin(frameIdx * 0.9 + i * 0.7)) * 18;
      pxLine(
        p,
        tx + Math.cos(a) * eqR,
        ty + Math.sin(a) * eqR * 0.58,
        tx + Math.cos(a) * (eqR + h),
        ty + Math.sin(a) * (eqR + h) * 0.58,
        i % 2 === 0 ? '#a855f7' : '#22d3ee',
        2,
        '#090214'
      );
    }
    if (impactP > 0) pxBolt(p, cx, cy - 10, tx, ty, frameIdx, '#22d3ee', '#ffffff', 10);

  } else if (anim.theme === 'dao') {
    const overallP = Math.min(1, el / 1450);
    // Magma Ground Vortex
    const vr = Math.round(44 * Math.min(1, overallP * 2 + 0.25));
    pxRing(p, tx, ty + 2, vr, Math.round(vr * 0.54), '#ef4444', 2, frameIdx * 0.3, frameIdx * 0.3 + Math.PI * 1.5);
    pxDitherBlob(p, tx, ty, Math.round(vr * 0.65), Math.round(vr * 0.36), '#ea580c', 0.5);
    // 7 Overlapping Stepped Pixel Sabre Crescents (stay visible past climax!)
    for (let s = 0; s < 7; s++) {
      const sp = Math.max(0, Math.min(1, (overallP - s * 0.07) / 0.55));
      if (sp <= 0) continue;
      const rot = -0.9 + s * 1.1;
      const rad = Math.round(32 + sp * 18);
      const col = s % 2 === 0 ? '#f97316' : '#ef4444';
      pxRing(p, tx, ty - 4, rad, rad, col, 3, -1.2, 1.2, rot);
      pxRing(p, tx, ty - 4, rad, rad, '#fff7ed', 1, -0.9, 0.9, rot);
    }
    // Massive Pixel Cross X-Cleave at Impact (el >= 920ms)!
    if (el >= 920) {
      const xp = Math.min(1, (el - 920) / 380);
      const len = Math.round(16 + 50 * xp);
      for (const xa of [-0.72, 0.72]) {
        const dx = Math.cos(xa) * len;
        const dy = Math.sin(xa) * len;
        pxLine(p, tx - dx, ty - 4 - dy, tx + dx, ty - 4 + dy, '#ff2442', 4, '#1a0207');
        pxLine(p, tx - dx * 0.85, ty - 4 - dy * 0.85, tx + dx * 0.85, ty - 4 + dy * 0.85, '#ffffff', 1);
      }
      pxStar(p, tx, ty - 4, 8, '#fde047', '#ffffff');
    }

  } else if (anim.theme === 'thuong') {
    const flightP = Math.min(1, el / 1060);
    const pxPos = cx + (tx - cx) * flightP;
    const pyPos = cy - 28 + (ty - cy + 22) * flightP;
    const c = Math.cos(ang);
    const s = Math.sin(ang);
    const perpX = -s;
    const perpY = c;

    // V-Formation Flock of 6 Pixel Fire-Spear Phoenixes!
    for (let b = -3; b <= 3; b++) {
      if (b === 0) continue;
      const dp = Math.max(0, Math.min(1, (el - Math.abs(b) * 55) / 980));
      if (dp <= 0) continue;
      const ox = -Math.abs(b) * 10;
      const oy = b * 11;
      const bx = cx + (tx - cx) * dp + c * ox + perpX * oy;
      const by = cy - 16 + (ty - cy + 12) * dp + s * ox + perpY * oy;
      pxLine(p, bx + c * 9, by + s * 9, bx - c * 6 + perpX * 5, by - s * 6 + perpY * 5, Math.abs(b) % 2 === 0 ? '#fde047' : '#fb7185', 2, '#240702');
      pxLine(p, bx + c * 9, by + s * 9, bx - c * 6 - perpX * 5, by - s * 6 - perpY * 5, Math.abs(b) % 2 === 0 ? '#fde047' : '#fb7185', 2, '#240702');
    }

    // Center Pixel Sovereign Golden Phoenix with Flapping Wings!
    const flap = Math.sin(frameIdx * 1.1) * 9;
    pxDitherBlob(p, pxPos - c * 10, pyPos - s * 10, 14, 10, '#ea580c', 0.72);
    const tipX = pxPos + c * 18;
    const tipY = pyPos + s * 18;
    const w1X = pxPos - c * 12 + perpX * (28 + flap);
    const w1Y = pyPos - s * 12 + perpY * (28 + flap);
    const w2X = pxPos - c * 12 - perpX * (28 + flap);
    const w2Y = pyPos - s * 12 - perpY * (28 + flap);
    pxLine(p, tipX, tipY, w1X, w1Y, '#f59e0b', 4, '#240c02');
    pxLine(p, tipX, tipY, w2X, w2Y, '#f59e0b', 4, '#240c02');
    pxLine(p, tipX, tipY, pxPos - c * 16, pyPos - s * 16, '#fef08a', 3, '#240c02');
    for (let t = -1; t <= 1; t++) {
      pxLine(p, pxPos - c * 6 + perpX * t * 3, pyPos - s * 6 + perpY * t * 3, pxPos - c * 36 + perpX * (t * 6 + Math.sin(frameIdx + t) * 4), pyPos - s * 36 + perpY * (t * 6), t === 0 ? '#ef4444' : '#fde047', 2);
    }

  } else if (anim.theme === 'phap') {
    // Rotating Sky Pixel Violet Star-Seal Portal above target
    const skyY = Math.max(26, ty - 74);
    const pr = Math.round(52 * Math.min(1, chargeP * 1.5 + 0.3));
    pxRing(p, tx, skyY, pr, Math.round(pr * 0.44), '#a855f7', 2);
    for (let k = 0; k < 6; k++) {
      const a1 = frameIdx * 0.16 + (k * Math.PI) / 3;
      const a2 = frameIdx * 0.16 + ((k + 2) * Math.PI) / 3;
      pxLine(p, tx + Math.cos(a1) * pr * 0.9, skyY + Math.sin(a1) * pr * 0.4, tx + Math.cos(a2) * pr * 0.9, skyY + Math.sin(a2) * pr * 0.4, '#38bdf8', 1);
    }
    // 7 Pixel Flaming Meteors + Expanding Pixel Crater Explosions!
    for (let m = 0; m < 7; m++) {
      const mStart = 90 + m * 120;
      const mp = Math.max(0, Math.min(1, (el - mStart) / 460));
      if (mp <= 0) continue;
      const ox = (m - 3) * 16;
      const oy = Math.round(Math.sin(m * 2.1) * 9);
      const endX = tx + ox;
      const endY = ty + oy;
      if (mp < 1) {
        const mx = endX - Math.round(45 * (1 - mp));
        const my = endY - Math.round(86 * (1 - mp));
        pxLine(p, mx - 18, my - 32, mx, my, '#a855f7', 4, '#140324');
        pxLine(p, mx - 14, my - 24, mx, my, '#38bdf8', 2);
        pxDisk(p, mx, my, 6, 6, '#f5d0fe', '#180329');
        pxDisk(p, mx, my, 3, 3, '#38bdf8');
      } else {
        const bp = Math.min(1, (el - (mStart + 460)) / 420);
        const cr = Math.round(6 + bp * 26);
        pxDitherBlob(p, endX, endY, cr, Math.round(cr * 0.56), m % 2 === 0 ? '#a855f7' : '#38bdf8', Math.max(0, 1 - bp));
        pxRing(p, endX, endY, cr + 2, Math.round((cr + 2) * 0.52), '#f5d0fe', 1);
      }
    }

  } else if (anim.theme === 'hoa') {
    const scrollP = Math.min(1, el / 720);
    const halfW = Math.round(62 * scrollP);
    const sy = ty + 4;
    // Pixel Rice-Paper Scroll Unrolling across floor!
    pxRect(p, tx - halfW - 1, sy - 7, halfW * 2 + 2, 14, '#f5c451');
    pxRect(p, tx - halfW, sy - 6, Math.max(2, halfW * 2), 12, '#2d241a');
    pxDitherBlob(p, tx, sy, Math.max(4, halfW - 4), 5, '#fef3c7', 0.35);
    for (const sx of [tx - halfW, tx + halfW]) {
      pxRect(p, sx - 2, sy - 9, 4, 18, '#92400e');
      pxRect(p, sx - 1, sy - 10, 2, 2, '#fde047');
      pxRect(p, sx - 1, sy + 8, 2, 2, '#fde047');
    }
    // 3 Stepped Pixel Sumi-e Mountain Peaks
    const inkP = Math.max(0, Math.min(1, (el - 100) / 650));
    if (inkP > 0) {
      for (let k = -1; k <= 1; k++) {
        const pxBase = tx + k * 28;
        const ph = Math.round((k === 0 ? 52 : 35) * inkP);
        for (let row = 0; row < ph; row++) {
          const hw = Math.max(1, Math.round((row / ph) * 20));
          pxRect(p, pxBase - hw, sy - ph + row, hw * 2, 1, '#090e18');
        }
        pxLine(p, pxBase - 20, sy, pxBase, sy - ph, k === 0 ? '#f5c451' : '#2dd4bf', 1);
        pxLine(p, pxBase, sy - ph, pxBase + 20, sy, k === 0 ? '#f5c451' : '#2dd4bf', 1);
      }
    }
    // Sweeping Jade-Gold Pixel Ensō Calligraphy Circle + Moving Brush Tip!
    const ensoP = Math.max(0, Math.min(1, (el - 140) / 760));
    if (ensoP > 0) {
      const endA = -Math.PI + Math.PI * 2 * ensoP;
      pxRing(p, tx, sy - 20, 42, 42, '#2dd4bf', 3, -Math.PI, endA);
      pxRing(p, tx, sy - 20, 42, 42, '#fef3c7', 1, -Math.PI, endA);
      if (ensoP < 0.99) {
        pxStar(p, tx + Math.cos(endA) * 42, sy - 20 + Math.sin(endA) * 42, 4, '#fde047', '#ffffff');
      }
    }
    // 5 Soaring Pixel Ink Cranes
    for (let c = 0; c < 5; c++) {
      const ca = frameIdx * 0.22 + c * 1.25;
      const cr = 24 + c * 7;
      const kx = Math.round(tx + Math.cos(ca) * cr);
      const ky = Math.round(sy - 26 - Math.abs(Math.sin(ca * 0.7)) * 22);
      const flap = (frameIdx + c) % 2 === 0 ? -2 : 2;
      pxLine(p, kx - 4, ky + flap, kx, ky, c % 2 === 0 ? '#fde047' : '#5eead4', 1);
      pxLine(p, kx, ky, kx + 4, ky + flap, c % 2 === 0 ? '#fde047' : '#5eead4', 1);
    }

  } else if (anim.theme === 'cung') {
    const drawBack = Math.max(0, 1 - Math.min(1, el / 440));
    const bowR = 25;
    pxRing(p, cx, cy - 8, bowR, bowR, '#4ade80', 2, ang - 1.2, ang + 1.2);
    const bTopX = cx + Math.cos(ang - 1.2) * bowR;
    const bTopY = cy - 8 + Math.sin(ang - 1.2) * bowR;
    const bBotX = cx + Math.cos(ang + 1.2) * bowR;
    const bBotY = cy - 8 + Math.sin(ang + 1.2) * bowR;
    const nockX = cx - Math.cos(ang) * 14 * drawBack;
    const nockY = cy - 8 - Math.sin(ang) * 14 * drawBack;
    pxLine(p, bTopX, bTopY, nockX, nockY, '#fde047', 1);
    pxLine(p, bBotX, bBotY, nockX, nockY, '#fde047', 1);
    // 20 Pixel Feathered Star-Arrows Raining Down!
    for (let i = 0; i < 20; i++) {
      const aStart = 160 + i * 50;
      const sp = Math.max(0, Math.min(1, (el - aStart) / 340));
      if (sp <= 0) continue;
      const ox = Math.sin(i * 4.3) * 50;
      const oy = Math.cos(i * 3.1) * 18;
      const endX = tx + ox;
      const endY = ty + oy;
      if (sp < 1) {
        const ax = endX - 58 * (1 - sp);
        const ay = endY - 82 * (1 - sp);
        pxLine(p, ax - 11, ay - 16, ax, ay, i % 2 === 0 ? '#4ade80' : '#fde047', 2, '#041a0b');
        pxRect(p, Math.round(ax) - 1, Math.round(ay) - 1, 3, 3, '#ffffff');
      } else {
        const bp = Math.min(1, (el - (aStart + 340)) / 280);
        if (bp < 1) pxStar(p, endX, endY, Math.round(3 + (1 - bp) * 3), i % 2 === 0 ? '#4ade80' : '#fde047');
      }
    }

  } else if (anim.theme === 'quat') {
    const exp = Math.min(1, el / 480 + 0.3);
    pxDitherBlob(p, tx, ty - 28, Math.round(28 * exp), 36, '#06b6d4', 0.48);
    // 7-Tier Pixel Emerald Hurricane Funnel
    for (let ring = 0; ring < 7; ring++) {
      const ryOff = -ring * 11;
      const rad = Math.round((16 + ring * 8) * exp);
      pxRing(
        p,
        tx,
        ty + ryOff,
        rad,
        Math.round(rad * 0.42),
        ring % 2 === 0 ? '#06b6d4' : '#86efac',
        2,
        frameIdx * 0.45 + ring,
        frameIdx * 0.45 + ring + Math.PI * 1.45
      );
    }
    // 6 Spinning Pixel Pleated Silk Folding Fans!
    for (let f = 0; f < 6; f++) {
      const a = frameIdx * 0.32 + (f * Math.PI * 2) / 6;
      const fx = tx + Math.cos(a) * 46 * exp;
      const fy = ty - 10 + Math.sin(a) * 26 * exp;
      const fRot = a + frameIdx * 0.4;
      for (let rib = -2; rib <= 2; rib++) {
        const ra = fRot + rib * 0.28;
        pxLine(p, fx, fy, fx + Math.cos(ra) * 9, fy + Math.sin(ra) * 9, '#f5c451', 1);
      }
      pxRing(p, fx, fy, 9, 9, f % 2 === 0 ? '#a5f3fc' : '#6ee7b7', 3, fRot - 0.65, fRot + 0.65);
    }

  } else {
    // 13) XIANXIA · VẠN KIẾM QUY TÔNG: Pixel Bagua Sky Array + 28 Handcrafted Pixel Spirit Swords!
    const skyY = Math.max(28, ty - 56);
    const br = Math.round(62 * Math.max(0.35, chargeP));
    pxRing(p, tx, skyY, br, Math.round(br * 0.45), '#f5c451', 2);
    pxRing(p, tx, skyY, Math.round(br * 0.72), Math.round(br * 0.32), '#72ffe0', 1);
    for (let g = 0; g < 8; g++) {
      const ga = (g * Math.PI) / 4 + frameIdx * 0.1;
      pxLine(
        p,
        tx + Math.cos(ga) * br * 0.76,
        skyY + Math.sin(ga) * br * 0.34,
        tx + Math.cos(ga) * br * 0.94,
        skyY + Math.sin(ga) * br * 0.42,
        '#f5c451',
        2
      );
    }
    for (let i = 0; i < 28; i++) {
      const delay = (i / 28) * 0.44;
      const sp = Math.max(0, Math.min(1, (atkP - delay) / 0.42));
      if (sp <= 0) continue;
      const ra = (i / 28) * Math.PI * 2;
      const sx = tx + Math.cos(ra) * (14 + (i % 4) * 14);
      const sy = skyY - 12 + Math.sin(ra) * 16;
      const ex = tx + Math.cos(ra + 0.5) * (6 + (i % 5) * 12);
      const ey = ty + Math.sin(ra + 0.5) * (4 + (i % 4) * 8);
      const curX = sx + (ex - sx) * sp;
      const curY = sy + (ey - sy) * sp;
      const sAng = Math.atan2(ey - sy, ex - sx);
      pxSwordSprite(
        p,
        curX,
        curY,
        sAng,
        14,
        i % 2 === 0 ? '#72ffe0' : '#38bdf8',
        '#f5c451',
        sp < 0.96 ? 12 : 0,
        i % 2 === 0 ? '#72ffe0' : '#f5c451'
      );
    }
  }

  // 4) Brief 2-Keyframe Anime Pixel Climax Flash + Cross Tear (`frame 15..16` around 1000..1130ms)
  if (el >= 990 && el < 1135) {
    pxDitherBlob(p, tx, ty, 38, 28, '#ffffff', 0.42);
    pxLine(p, 0, Math.round(bh * 0.78), bw, Math.round(bh * 0.22), '#ffffff', 3, pal.core);
    pxLine(p, 0, Math.round(bh * 0.82), bw, Math.round(bh * 0.26), pal.sub, 1);
    pxStar(p, tx, ty, 12, pal.sub, '#ffffff');
  }

  // 5) Stepped Expanding Bayer-Dithered Pixel Finisher Shockwave at Target
  if (el >= 1000) {
    const ep = Math.min(1, (el - 1000) / 620);
    const inv = Math.max(0, 1 - ep);
    const sr1 = Math.round(10 + ep * 88);
    const sr2 = Math.round(6 + Math.max(0, ep - 0.12) * 74);
    pxRing(p, tx, ty, sr1, Math.round(sr1 * 0.56), pal.sub, Math.max(1, Math.round(3 * inv)));
    pxRing(p, tx, ty, sr2, Math.round(sr2 * 0.56), pal.core, Math.max(1, Math.round(2 * inv)));
  }

  // 6) Slim Stepped Pixel Cinema Letterbox Bars
  const barIn = Math.min(1, el / 130);
  const barOut = el > 1340 ? Math.max(0, 1 - (el - 1340) / Math.max(1, anim.durationMs - 1340)) : 1;
  const barH = Math.round(Math.min(11, bh * 0.06) * barIn * barOut);
  const borderCol = anim.isOpponent ? '#ff2454' : pal.core;
  if (barH >= 1) {
    pxRect(p, 0, 0, bw, barH, '#040208');
    pxRect(p, 0, bh - barH, bw, barH, '#040208');
    pxRect(p, 0, barH, bw, 1, borderCol);
    pxRect(p, 0, bh - barH - 1, bw, 1, borderCol);
  }

  // 7) Pixelated Arcade Portrait Cut-In Banner drawn directly on Pixel Framebuffer!
  let ribbonScreenRect: { rx: number; ry: number; rw: number; rh: number; alpha: number } | null = null;
  if (el >= 0 && el < 1520) {
    const enterP = Math.min(1, el / 135);
    const exitP = el > 1220 ? Math.min(1, (el - 1220) / 300) : 0;
    const ribbonA = (1 - exitP) * Math.max(0.2, enterP);
    const slidePx = Math.round((1 - enterP) * -42 + exitP * 54);
    const rx = slidePx + 5;
    const ry = barH + 5;
    const rw = Math.min(156, Math.round(bw * 0.54));
    const rh = 24;

    p.save();
    p.globalAlpha = fadeOut * ribbonA;
    // Bayer-dithered dark-slanted banner plate
    for (let y = 0; y < rh; y++) {
      const slant = Math.round((y / rh) * 6);
      pxRect(p, rx + 6 - slant, ry + y, rw - 6, 1, '#070311');
      if (y % 2 === 0) pxRect(p, rx + rw - 14 - slant, ry + y, 10, 1, pal.dark);
    }
    // Crisp Pixel Frame & Energy Bar
    pxRect(p, rx + 6, ry, rw - 6, 1, borderCol);
    pxRect(p, rx + 5, ry, 2, rh, borderCol);
    pxRect(p, rx, ry + rh - 1, Math.round((rw - 6) * Math.min(1, el / 1100)), 1, pal.sub);

    // Embedded Pixel Portrait Sprite (20x20 crisp square inside dark outline frame)
    const pSz = 20;
    const pBoxX = rx + 8;
    const pBoxY = ry + 2;
    pxRect(p, pBoxX - 1, pBoxY - 1, pSz + 2, pSz + 2, borderCol);
    pxRect(p, pBoxX, pBoxY, pSz, pSz, '#110a1e');
    if (opts?.portraitImg && opts.portraitImg.complete && opts.portraitImg.naturalWidth > 0) {
      p.drawImage(opts.portraitImg, pBoxX, pBoxY, pSz, pSz);
    } else if (opts?.cultImg && opts.cultImg.complete && opts.cultImg.naturalWidth > 0) {
      const row = opts.cultRow ?? 0;
      p.drawImage(opts.cultImg, 0, row * 56, 56, 56, pBoxX, pBoxY, pSz, pSz);
    } else {
      pxStar(p, pBoxX + 10, pBoxY + 10, 6, pal.sub, '#ffffff');
    }
    p.restore();

    ribbonScreenRect = {
      rx: Math.round((pBoxX + pSz + 5) * pxScale),
      ry: Math.round(ry * pxScale),
      rw: Math.round((rw - pSz - 16) * pxScale),
      rh: Math.round(rh * pxScale),
      alpha: ribbonA,
    };
  }

  p.restore();

  // Blit unified Pixel Framebuffer onto main Canvas with 100% crisp nearest-neighbor!
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(buf.canvas, 0, 0, bw, bh, 0, 0, bw * pxScale, bh * pxScale);

  // Render Vietnamese Cut-In Text cleanly over the pixel ribbon using our crisp Galmuri11 font
  if (ribbonScreenRect && ribbonScreenRect.alpha > 0.05) {
    ctx.globalAlpha = fadeOut * ribbonScreenRect.alpha;
    ctx.textAlign = 'left';
    const txPos = ribbonScreenRect.rx;
    const topY = ribbonScreenRect.ry;
    const subSize = Math.max(9, Math.round(pxScale * 2.5));
    const titleSize = Math.max(13, Math.round(pxScale * 3.6));

    ctx.font = `${subSize}px "Galmuri11", "DeterminationMono", monospace`;
    ctx.fillStyle = anim.isOpponent ? '#ff7597' : pal.sub;
    ctx.fillText(
      `${anim.isOpponent ? 'ĐỐI THỦ · ' : ''}${pal.tag} · ${anim.casterName.toUpperCase()}`,
      txPos,
      topY + Math.round(pxScale * 7.5)
    );

    ctx.font = `${titleSize}px "Galmuri11", "DeterminationMono", monospace`;
    ctx.fillStyle = '#070311';
    ctx.fillText(`${anim.skillName.toUpperCase()}!!`, txPos + 2, topY + Math.round(pxScale * 18.5) + 2);
    ctx.fillStyle = '#ffffff';
    ctx.fillText(`${anim.skillName.toUpperCase()}!!`, txPos, topY + Math.round(pxScale * 18.5));
  }

  ctx.restore();
}
