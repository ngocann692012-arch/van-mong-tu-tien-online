// Pure Stepped-FPS (18fps) Integer-Grid Pixel-Art Cutscene Engine
// Zero static AI images, ZERO smooth anti-aliased curves, ZERO PvP input lock.
// 13 EPIC hand-crafted pixel-art choreographies with perimeter arenas, flame pillars,
// tapered crescent slashes, runic circles, ground craters, and hero portrait cut-ins!

import {
  acquirePixelBuffer,
  pxBolt,
  pxCornerHorizon,
  pxCrater,
  pxCrescentSlash,
  pxDisk,
  pxDitherBlob,
  pxDitherVignette,
  pxDragon,
  pxFlamePillar,
  pxLine,
  pxRect,
  pxRing,
  pxRunicCircle,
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

export const PVP_SUPER_DURATION_MS = 2000;
const PIXEL_STEP_FPS = 18; // >= 10fps crisp stepped arcade pixel sakuga (~36 frames)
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
  { core: string; glow: string; dark: string; sub: string; tag: string; horizon: 'peaks' | 'pillars' | 'city' | 'clouds' }
> = {
  vuonglam: { core: '#e11d48', glow: '#ff6b8b', dark: '#180207', sub: '#fbbf24', tag: 'CỔ THẦN CỬU TINH', horizon: 'pillars' },
  huyetnhan: { core: '#ff1e56', glow: '#fb7185', dark: '#17020a', sub: '#f59e0b', tag: 'HUYẾT NHÃN THIÊN CƠ', horizon: 'pillars' },
  thanhhuyen: { core: '#14b8a6', glow: '#67e8f9', dark: '#021619', sub: '#c4b5fd', tag: 'NGỌC HOÀN THANH LIÊN', horizon: 'clouds' },
  ultraman: { core: '#38bdf8', glow: '#e0f2fe', dark: '#020b1c', sub: '#ef4444', tag: 'M78 SPACIUM MATRIX', horizon: 'city' },
  yui: { core: '#fb7185', glow: '#fbcfe8', dark: '#1b0310', sub: '#fde047', tag: 'SAKURA GUITAR ENCORE', horizon: 'city' },
  mio: { core: '#8b5cf6', glow: '#c4b5fd', dark: '#0b031a', sub: '#22d3ee', tag: 'MIDNIGHT BASS DROP', horizon: 'city' },
  dao: { core: '#f97316', glow: '#fed7aa', dark: '#1b0602', sub: '#ef4444', tag: 'MA ĐẠO LOẠN VŨ', horizon: 'peaks' },
  thuong: { core: '#f59e0b', glow: '#fef08a', dark: '#190c02', sub: '#fb7185', tag: 'BÁCH ĐIỂU TRIỀU PHƯỢNG', horizon: 'clouds' },
  phap: { core: '#a855f7', glow: '#e9d5ff', dark: '#0f031d', sub: '#38bdf8', tag: 'THIÊN HỎA LƯU TINH', horizon: 'pillars' },
  hoa: { core: '#2dd4bf', glow: '#fef3c7', dark: '#060c14', sub: '#f5c451', tag: 'GIANG SƠN NHƯ HỌA', horizon: 'peaks' },
  cung: { core: '#22c55e', glow: '#bbf7d0', dark: '#031208', sub: '#fde047', tag: 'TINH HÀ TIỄN VŨ', horizon: 'peaks' },
  quat: { core: '#06b6d4', glow: '#a5f3fc', dark: '#031119', sub: '#86efac', tag: 'BÃO TÁP CUỒNG PHIẾN', horizon: 'clouds' },
  xianxia: { core: '#38bdf8', glow: '#72ffe0', dark: '#040c1b', sub: '#f5c451', tag: 'VẠN KIẾM QUY TÔNG', horizon: 'peaks' },
};

/**
 * PvP-SAFE Cinematic Camera Mod: gentle framing & stepped punch without locking player input!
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

  if (el < 280) {
    const p = el / 280;
    const easeOut = 1 - (1 - p) * (1 - p);
    zoomMult = 1 + easeOut * 0.1;
    tiltRad = -0.018 * easeOut;
    focusBlend = 0.16 * easeOut;
    shakeAmp = 3 * easeOut;
  } else if (el < 1080) {
    const p = (el - 280) / 800;
    zoomMult = 1.1 - p * 0.03;
    tiltRad = -0.018 + p * 0.033;
    focusBlend = 0.16;
    shakeAmp = 3.4 + p * 4.2;
  } else if (el < 1280) {
    zoomMult = 1.13;
    tiltRad = 0.015;
    focusBlend = 0.12;
    shakeAmp = 10.5;
  } else {
    const p = (el - 1280) / Math.max(1, anim.durationMs - 1280);
    const ease = 1 - p * p;
    zoomMult = 1 + 0.1 * ease;
    tiltRad = 0.015 * ease;
    focusBlend = 0.12 * ease;
    shakeAmp = 5.5 * ease;
  }

  const midX = anim.casterX + (anim.targetX - anim.casterX) * 0.45;
  const midY = anim.casterY + (anim.targetY - anim.casterY) * 0.45;
  return { zoomMult, tiltRad, focusX: midX, focusY: midY, focusBlend, shakeAmp, inHitstop: false };
}

export function drawPvpSuperWorldLayer(
  _ctx: CanvasRenderingContext2D,
  _anim: PvpSuperAnimState,
  _now: number,
  _camX: number,
  _camY: number,
  _viewW: number,
  _viewH: number
) {
  // Handled on the unified 18fps integer pixel framebuffer in drawPvpSuperScreenOverlay
}

/** 18fps Pure Pixel-Art Super-Move Scene + Hero Portrait Cut-In Strip */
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

  // Quantize time to crisp 18 FPS arcade pixel keyframes
  const frameIdx = Math.floor(rawEl / PIXEL_STEP_MS);
  const el = frameIdx * PIXEL_STEP_MS;
  const pal = THEME_PALETTE[anim.theme];

  const pxScale = Math.max(2, Math.round(Math.min(viewW, viewH) / 210));
  const bw = Math.max(160, Math.ceil(viewW / pxScale));
  const bh = Math.max(120, Math.ceil(viewH / pxScale));
  const buf = acquirePixelBuffer(bw, bh);
  if (!buf) return;
  const p = buf.ctx;

  const vx = opts?.viewX ?? anim.casterX;
  const vy = opts?.viewY ?? anim.casterY;
  const zm = opts?.zoom ?? 1;
  const cx = Math.round(((anim.casterX - vx) * zm + viewW * 0.5) / pxScale);
  const cy = Math.round(((anim.casterY - vy) * zm + viewH * 0.5) / pxScale);
  const tx = Math.round(((anim.targetX - vx) * zm + viewW * 0.5) / pxScale);
  const ty = Math.round(((anim.targetY - vy) * zm + viewH * 0.5) / pxScale);
  const ang = Math.atan2(ty - cy, tx - cx);

  const chargeP = Math.min(1, el / 250);
  const atkP = Math.max(0, Math.min(1, (el - 55) / 1020));
  const climaxP = el >= 1020 ? Math.min(1, (el - 1020) / 980) : 0;
  const fadeOut = el > 1340 ? Math.max(0, 1 - (el - 1340) / Math.max(1, anim.durationMs - 1340)) : 1;

  // Slim Pixel Cinema Letterbox Height
  const barIn = Math.min(1, el / 120);
  const barOut = el > 1420 ? Math.max(0, 1 - (el - 1420) / Math.max(1, anim.durationMs - 1420)) : 1;
  const barH = Math.round(Math.min(12, bh * 0.06) * barIn * barOut);
  const borderCol = anim.isOpponent ? '#ff2454' : pal.core;

  p.save();
  p.globalAlpha = fadeOut;

  // 1) Dual-Tone Bayer 4x4 Domain Expansion Border Sky + Perimeter Silhouettes (center battle stays crystal clear!)
  const vigStrength = el < 200 ? (el / 200) * 0.82 : el < 1300 ? 0.82 : Math.max(0, 0.82 * fadeOut);
  const midPxX = Math.round((cx + tx) * 0.5);
  const midPxY = Math.round((cy + ty) * 0.5);
  pxDitherVignette(p, bw, bh, midPxX, midPxY, Math.round(Math.min(bw, bh) * 0.3), pal.dark, pal.core, vigStrength);
  pxCornerHorizon(p, bw, bh, barH, pal.dark, pal.core, pal.horizon);

  // 2) Stepped Radial Pixel Speedlines (two-tier thickness around perimeter)
  if (el < 1450) {
    const lineCount = 36;
    const screenCx = Math.round(bw * 0.5);
    const screenCy = Math.round(bh * 0.5);
    const minDim = Math.min(bw, bh);
    const maxDim = Math.max(bw, bh);
    for (let i = 0; i < lineCount; i++) {
      const a = (i / lineCount) * Math.PI * 2 + (frameIdx % 2) * 0.025;
      const inR = minDim * 0.42 + ((i * 13 + frameIdx * 7) % 16);
      const outR = maxDim * 0.8;
      const col = i % 4 === 0 ? '#ffffff' : i % 3 === 0 ? pal.sub : pal.glow;
      pxLine(
        p,
        screenCx + Math.cos(a) * inR,
        screenCy + Math.sin(a) * inR,
        screenCx + Math.cos(a) * outR,
        screenCy + Math.sin(a) * outR,
        col,
        i % 5 === 0 ? 2 : 1
      );
    }
  }

  // 3) Act I Caster Pixel Initiation Seal & Rising Aura Sparkles
  if (chargeP > 0) {
    pxRunicCircle(p, cx, cy + 4, 16 + chargeP * 14, 8 + chargeP * 7, frameIdx * 0.22, pal.glow, pal.sub, 6);
    for (let s = 0; s < 6; s++) {
      const sp = ((frameIdx * 0.14 + s * 0.17) % 1);
      pxStar(p, cx + Math.sin(s * 2.1 + frameIdx * 0.3) * 18, cy + 6 - sp * 34, 2, s % 2 === 0 ? pal.sub : '#ffffff');
    }
  }

  // ============================================================================
  // 13 BOSS-TIER PIXEL-ART SUPER-MOVE CHOREOGRAPHIES
  // ============================================================================

  if (anim.theme === 'vuonglam') {
    // Giant Ancient God Titan Cloak Silhouette looming behind caster
    const titanH = Math.round(52 * Math.min(1, chargeP * 1.4 + 0.3));
    pxDitherBlob(p, cx, cy - 22, 34, titanH, '#7f1d1d', 0.55);
    // Colossal 9-Star Ancient God Forehead Matrix spinning behind caster
    const haloR = Math.round(28 * Math.max(0.35, chargeP));
    const hx = cx;
    const hy = cy - 14;
    pxRunicCircle(p, hx, hy, haloR, haloR, frameIdx * 0.16, '#fbbf24', '#e11d48', 8);
    pxStar(p, hx, hy, 6, '#fde047', '#ffffff');
    const lit = Math.min(9, Math.floor(atkP * 11) + 1);
    for (let i = 0; i < 9; i++) {
      const sa = (i * Math.PI * 2) / 9 + frameIdx * 0.14;
      const sx = hx + Math.cos(sa) * (haloR - 2);
      const sy = hy + Math.sin(sa) * (haloR - 2);
      if (i < lit) pxStar(p, sx, sy, 3, '#fde047', '#ffffff');
      else pxDisk(p, sx, sy, 2, 2, '#450a0a', '#090104');
    }
    // 6 Spiked Gold-Crimson Soul Chains snapping inward onto target
    const cP = Math.min(1, atkP * 1.85 + 0.15);
    for (let c = 0; c < 6; c++) {
      const ca = (c * Math.PI) / 3 + 0.3;
      const sx = tx + Math.cos(ca) * 76;
      const sy = ty + Math.sin(ca) * 46;
      const ex = sx + (tx - sx) * cP;
      const ey = sy + (ty - sy) * cP;
      pxLine(p, sx, sy, ex, ey, '#fbbf24', 2, '#1f0308');
      pxStar(p, ex, ey, 3, '#ff6b8b');
    }
    // Twin Colossal Pixel Blood-Gold Dragons + Erupting Crimson Flame Pillars + Ground Crater!
    const dist = Math.max(108, Math.hypot(tx - cx, ty - cy) + 64);
    pxDragon(p, cx, cy - 6, ang, -10 + atkP * dist, el, 24, 10, '#dc2626', '#fb7185', '#fbbf24', 6);
    pxDragon(p, cx, cy - 12, ang, -20 + atkP * dist * 0.94, el + 210, 18, -8, '#991b1b', '#fbbf24', '#fde047', 5);
    if (climaxP > 0) {
      pxFlamePillar(p, tx - 18, ty + 6, 16, Math.round(52 * (1 - climaxP * 0.45)), frameIdx, '#b91c1c', '#fbbf24', '#ffffff');
      pxFlamePillar(p, tx + 18, ty + 6, 16, Math.round(52 * (1 - climaxP * 0.45)), frameIdx + 3, '#b91c1c', '#fbbf24', '#ffffff');
      pxCrater(p, tx, ty, 54, '#e11d48', '#fbbf24', climaxP);
    }

  } else if (anim.theme === 'huyetnhan') {
    const lr = Math.round(48 * Math.min(1, atkP * 2 + 0.25));
    pxRunicCircle(p, tx, ty, lr, Math.round(lr * 0.56), -frameIdx * 0.14, '#ff1e56', '#f59e0b', 6);
    // Giant Sky-Splitting Pixel Blood Eye!
    const ex = cx;
    const ey = Math.max(30, cy - 42);
    const open = Math.min(1, atkP * 2.5 + 0.22);
    const ew = 54;
    const eh = Math.max(3, Math.round(25 * open));
    pxDisk(p, ex, ey, ew, eh, '#3f0514', '#ff2a55');
    pxDitherBlob(p, ex, ey, 30, Math.max(2, Math.round(eh * 0.8)), '#e11d48', 0.72);
    pxDisk(p, ex, ey, Math.round(14 * open), Math.round(14 * open), '#ff1744', '#090205');
    pxRing(p, ex, ey, Math.round(9 * open), Math.round(9 * open), '#fbbf24', 1);
    pxDisk(p, ex, ey, Math.max(1, Math.round(3 * open)), Math.round(13 * open), '#090205');
    pxRect(p, ex - 3, ey - Math.round(5 * open), 3, 2, '#ffffff');
    // Multi-Strand Gaze Laser + Dual Crimson Lightning Bolts
    if (atkP > 0.14) {
      pxLine(p, ex, ey, tx, ty, '#ff1e56', 6, '#2b030e');
      pxLine(p, ex, ey, tx, ty, '#ffe4e6', 2);
      pxBolt(p, ex - 6, ey, tx, ty, frameIdx, '#ff7597', '#ffffff', 7);
      pxBolt(p, ex + 6, ey, tx, ty, frameIdx + 5, '#f59e0b', '#ffffff', 7);
    }
    // 12 3D-Shaded Pixel Mahjong Tiles whirling inward then bursting!
    const tileR = climaxP > 0 ? 8 + climaxP * 76 : 58 * Math.max(0.1, 1 - Math.max(0, atkP - 0.48) * 1.8) + 8;
    for (let i = 0; i < 12; i++) {
      const a = frameIdx * 0.25 + (i * Math.PI * 2) / 12;
      const mx = Math.round(tx + Math.cos(a) * tileR);
      const my = Math.round(ty + Math.sin(a) * tileR * 0.6);
      pxRect(p, mx - 4, my - 5, 8, 10, '#090205');
      pxRect(p, mx - 3, my - 4, 6, 8, '#fff5e4');
      pxRect(p, mx - 1, my - 3, 2, 6, i % 2 === 0 ? '#e11d48' : '#16a34a');
      pxRect(p, mx - 2, my - 1, 4, 2, i % 2 === 0 ? '#e11d48' : '#16a34a');
    }
    if (climaxP > 0) pxCrater(p, tx, ty, 52, '#ff1e56', '#fde047', climaxP);

  } else if (anim.theme === 'thanhhuyen') {
    pxRunicCircle(p, cx, cy - 8, 24, 24, frameIdx * 0.18, '#5eead4', '#c4b5fd', 8);
    // Towering Jade Waterfall Spirit Column
    const ph = Math.round(Math.min(1, atkP * 1.9 + 0.15) * 108);
    pxDitherBlob(p, tx, ty - Math.round(ph * 0.46), 30, Math.max(10, Math.round(ph * 0.52)), '#14b8a6', 0.66);
    for (let strand = 0; strand < 2; strand++) {
      const col = strand === 0 ? '#5eead4' : '#c4b5fd';
      let prevX = tx;
      let prevY = ty;
      for (let st = 1; st <= 18; st++) {
        const t = st / 18;
        const a = t * Math.PI * 4 - frameIdx * 0.44 + strand * Math.PI;
        const nx = tx + Math.cos(a) * (32 * (1 - t * 0.45));
        const ny = ty - t * ph;
        pxLine(p, prevX, prevY, nx, ny, col, 2, '#031d21');
        prevX = nx;
        prevY = ny;
      }
    }
    // Ascending Jade Celestial Dragon!
    pxDragon(p, tx - 14, ty + 6, -Math.PI * 0.5, atkP * 108, el, 18, 8, '#14b8a6', '#67e8f9', '#c4b5fd', 5);
    // 16-Petal Three-Layer Blooming Pixel Spirit Lotus!
    const bloom = Math.min(1, atkP * 1.8 + 0.25);
    for (let i = 0; i < 16; i++) {
      const a = (i * Math.PI) / 8 + frameIdx * 0.06;
      const tier = i % 3;
      const dist = (tier === 0 ? 28 : tier === 1 ? 19 : 11) * bloom;
      const lx = tx + Math.cos(a) * dist;
      const ly = ty + 2 + Math.sin(a) * dist * 0.56;
      const col = tier === 0 ? '#5eead4' : tier === 1 ? '#c4b5fd' : '#ffffff';
      pxDisk(p, lx, ly, Math.round(8 * bloom), Math.round(4 * bloom), col, '#042024');
    }
    for (let m = 0; m < 20; m++) {
      const mp = ((frameIdx * 0.075 + m * 0.05) % 1);
      pxStar(p, tx + Math.sin(m * 3.1 + frameIdx * 0.22) * 34, ty + 4 - mp * 96, 2, m % 2 === 0 ? '#67e8f9' : '#c4b5fd');
    }

  } else if (anim.theme === 'ultraman') {
    const beamLen = Math.min(1, atkP * 2.2 + 0.15) * 260;
    const beamW = Math.max(5, Math.round((11 + Math.sin(frameIdx * 1.5) * 2.5) * fadeOut));
    // 3 Counter-Rotating M78 Holographic Prism Diamonds!
    for (let d = 0; d < 3; d++) {
      const mx = cx + Math.cos(ang) * (8 + d * 8);
      const my = cy - 6 + Math.sin(ang) * (8 + d * 8);
      const rot = (d % 2 === 0 ? 1 : -1) * frameIdx * 0.28;
      const r = 12 - d * 1.5;
      for (let k = 0; k < 4; k++) {
        const a1 = rot + (k * Math.PI) / 2;
        const a2 = rot + ((k + 1) * Math.PI) / 2;
        pxLine(p, mx + Math.cos(a1) * r, my + Math.sin(a1) * r, mx + Math.cos(a2) * r, my + Math.sin(a2) * r, d === 1 ? '#ef4444' : '#38bdf8', 2, '#040a18');
      }
    }
    // Giant Pixel Spacium Beam + 3 Crackling Electric Bolts + 8 Mach Cones + Detonation Dome!
    const bx0 = cx + Math.cos(ang) * 8;
    const by0 = cy - 6 + Math.sin(ang) * 8;
    const bx1 = bx0 + Math.cos(ang) * beamLen;
    const by1 = by0 + Math.sin(ang) * beamLen;
    pxLine(p, bx0, by0, bx1, by1, '#38bdf8', beamW + 5, '#021226');
    pxLine(p, bx0, by0, bx1, by1, '#bae6fd', beamW);
    pxLine(p, bx0, by0, bx1, by1, '#ffffff', Math.max(3, Math.floor(beamW * 0.55)));
    pxBolt(p, bx0, by0, bx1, by1, frameIdx, '#38bdf8', '#ffffff', 9);
    pxBolt(p, bx0, by0, bx1, by1, frameIdx + 7, '#ef4444', '#e0f2fe', 7);
    const perpX = -Math.sin(ang);
    const perpY = Math.cos(ang);
    for (let r = 0; r < 8; r++) {
      const distAlong = ((frameIdx * 20 + r * 32) % Math.max(36, beamLen)) + 10;
      const rx = bx0 + Math.cos(ang) * distAlong;
      const ry = by0 + Math.sin(ang) * distAlong;
      const tipX = rx + Math.cos(ang) * 11;
      const tipY = ry + Math.sin(ang) * 11;
      const wing = beamW + 5;
      pxLine(p, tipX, tipY, rx - Math.cos(ang) * 6 + perpX * wing, ry - Math.sin(ang) * 6 + perpY * wing, r % 2 === 0 ? '#ffffff' : '#38bdf8', 2);
      pxLine(p, tipX, tipY, rx - Math.cos(ang) * 6 - perpX * wing, ry - Math.sin(ang) * 6 - perpY * wing, r % 2 === 0 ? '#ffffff' : '#38bdf8', 2);
    }
    if (climaxP > 0) {
      pxDitherBlob(p, tx, ty, Math.round(24 + climaxP * 36), Math.round(18 + climaxP * 26), '#38bdf8', 0.8 * (1 - climaxP));
      pxCrater(p, tx, ty, 52, '#38bdf8', '#ffffff', climaxP);
    }

  } else if (anim.theme === 'yui') {
    // Dual Pixel Concert Stage Spotlights
    pxDitherBlob(p, tx, ty - 18, 42, 30, '#fb7185', 0.5);
    pxStar(p, tx, ty - 48, 8, '#fde047', '#ffffff');
    // 6 Vibrating Pixel Guitar Fret Strings
    for (let s = -2; s <= 3; s++) {
      const syOff = s * 4;
      const vib = Math.round(Math.sin(frameIdx * 1.5 + s * 1.7) * (1 - atkP * 0.4) * 7);
      const midX = Math.round((cx + tx) * 0.5);
      const midY = Math.round((cy + ty) * 0.5 - 6 + syOff + vib);
      const col = s % 2 === 0 ? '#fde047' : '#f472b6';
      pxLine(p, cx, cy - 6 + syOff, midX, midY, col, 1, '#240414');
      pxLine(p, midX, midY, tx, ty - 4 + syOff, col, 1, '#240414');
    }
    // 28 Multi-Scale 5-Petal Sakura Blossoms + Golden Star Picks + Pink Concert Flame Pillars!
    for (let i = 0; i < 28; i++) {
      const a = (i / 28) * Math.PI * 2 + frameIdx * 0.16;
      const r = 10 + atkP * 72 + climaxP * 22 + (i % 3) * 10;
      const sx = tx + Math.cos(a) * r;
      const sy = ty - 6 + Math.sin(a) * r * 0.62;
      if (i % 4 === 0) pxStar(p, sx, sy, 4, '#fde047', '#ffffff');
      else pxSakura(p, sx, sy, i % 2 === 0 ? 4 : 3, frameIdx + i, '#fbcfe8', '#fb7185');
    }
    if (climaxP > 0) {
      pxFlamePillar(p, tx - 22, ty + 4, 14, Math.round(44 * (1 - climaxP * 0.5)), frameIdx, '#fb7185', '#fde047', '#ffffff');
      pxFlamePillar(p, tx + 22, ty + 4, 14, Math.round(44 * (1 - climaxP * 0.5)), frameIdx + 2, '#fb7185', '#fde047', '#ffffff');
    }

  } else if (anim.theme === 'mio') {
    // 4-Tower Marshall Bass Amp Wall behind caster with bouncing LED VU bars!
    const ampScale = Math.min(1, atkP * 2.5 + 0.35);
    for (const [side, tierY] of [[-1, 0], [1, 0], [-1, -24], [1, -24]] as [number, number][]) {
      const ax = Math.round(cx + side * 28);
      const ay = Math.round(cy - 14 * ampScale + tierY * ampScale);
      const w = Math.max(8, Math.round(16 * ampScale));
      const h = Math.max(10, Math.round(22 * ampScale));
      pxRect(p, ax - Math.floor(w / 2) - 1, ay - Math.floor(h / 2) - 1, w + 2, h + 2, '#090214');
      pxRect(p, ax - Math.floor(w / 2), ay - Math.floor(h / 2), w, h, '#1e1038');
      pxRect(p, ax - Math.floor(w / 2), ay - Math.floor(h / 2), w, 2, tierY === 0 ? '#a855f7' : '#22d3ee');
      const thump = (frameIdx % 2 === 0) ? 4 : 3;
      for (const wy of [-4, 4]) {
        pxDisk(p, ax, ay + wy, thump, thump, '#22d3ee', '#070210');
        pxRect(p, ax, ay + wy, 1, 1, '#ffffff');
      }
    }
    // 36-Bar Full-Arena Synth Equalizer Ring + Sub-Bass Cyber Lightning!
    const eqR = 22 + atkP * 48;
    for (let i = 0; i < 36; i++) {
      const a = (i / 36) * Math.PI * 2 + frameIdx * 0.14;
      const h = 6 + Math.abs(Math.sin(frameIdx * 0.95 + i * 0.7)) * 20;
      pxLine(
        p,
        tx + Math.cos(a) * eqR,
        ty + Math.sin(a) * eqR * 0.58,
        tx + Math.cos(a) * (eqR + h),
        ty + Math.sin(a) * (eqR + h) * 0.58,
        i % 3 === 0 ? '#f472b6' : i % 2 === 0 ? '#a855f7' : '#22d3ee',
        2,
        '#090214'
      );
    }
    pxBolt(p, cx, cy - 12, tx, ty, frameIdx, '#22d3ee', '#ffffff', 10);
    if (climaxP > 0) pxCrater(p, tx, ty, 50, '#a855f7', '#22d3ee', climaxP);

  } else if (anim.theme === 'dao') {
    const overallP = Math.min(1, el / 1550);
    pxRunicCircle(p, tx, ty + 2, 46, 25, frameIdx * 0.2, '#ef4444', '#f97316', 6);
    pxDitherBlob(p, tx, ty, 32, 18, '#ea580c', 0.52);
    // 9 High-Speed Tapered Pixel Crescent Sabre Blades carving target!
    for (let s = 0; s < 9; s++) {
      const sp = Math.max(0, Math.min(1, (overallP - s * 0.055) / 0.48));
      if (sp <= 0) continue;
      const rot = -1.1 + s * 0.95;
      const rad = Math.round(30 + sp * 24);
      pxCrescentSlash(p, tx, ty - 4, rad, 5, rot, s % 2 === 0 ? '#f97316' : '#ef4444', '#fff7ed', '#1a0207');
    }
    // Colossal Final Crimson X-Cleave + Twin Magma Flame Pillars + Crater!
    if (el >= 920) {
      const xp = Math.min(1, (el - 920) / 420);
      const len = Math.round(18 + 56 * xp);
      for (const xa of [-0.72, 0.72]) {
        const dx = Math.cos(xa) * len;
        const dy = Math.sin(xa) * len;
        pxLine(p, tx - dx, ty - 4 - dy, tx + dx, ty - 4 + dy, '#ff2442', 5, '#1a0207');
        pxLine(p, tx - dx * 0.85, ty - 4 - dy * 0.85, tx + dx * 0.85, ty - 4 + dy * 0.85, '#ffffff', 2);
      }
      pxFlamePillar(p, tx - 20, ty + 6, 16, Math.round(48 * (1 - climaxP * 0.4)), frameIdx, '#ef4444', '#f97316', '#ffffff');
      pxFlamePillar(p, tx + 20, ty + 6, 16, Math.round(48 * (1 - climaxP * 0.4)), frameIdx + 4, '#ef4444', '#f97316', '#ffffff');
      pxCrater(p, tx, ty, 56, '#ef4444', '#fde047', climaxP);
    }

  } else if (anim.theme === 'thuong') {
    const flightP = Math.min(1, el / 1060);
    const pxPos = cx + (tx - cx) * flightP;
    const pyPos = cy - 30 + (ty - cy + 24) * flightP;
    const c = Math.cos(ang);
    const s = Math.sin(ang);
    const perpX = -s;
    const perpY = c;

    // 10 V-Formation Pixel Fire-Spear Hawks flanking Sovereign Phoenix!
    for (let b = -5; b <= 5; b++) {
      if (b === 0) continue;
      const dp = Math.max(0, Math.min(1, (el - Math.abs(b) * 44) / 980));
      if (dp <= 0) continue;
      const ox = -Math.abs(b) * 9;
      const oy = b * 9;
      const bx = cx + (tx - cx) * dp + c * ox + perpX * oy;
      const by = cy - 18 + (ty - cy + 14) * dp + s * ox + perpY * oy;
      pxLine(p, bx + c * 10, by + s * 10, bx - c * 6 + perpX * 5, by - s * 6 + perpY * 5, Math.abs(b) % 2 === 0 ? '#fde047' : '#fb7185', 2, '#240702');
      pxLine(p, bx + c * 10, by + s * 10, bx - c * 6 - perpX * 5, by - s * 6 - perpY * 5, Math.abs(b) % 2 === 0 ? '#fde047' : '#fb7185', 2, '#240702');
    }

    // Colossal Pixel Sovereign Golden Phoenix + Multi-Tier Flapping Wings + Flame Pillars on Climax!
    const flap = Math.sin(frameIdx * 1.15) * 11;
    pxDitherBlob(p, pxPos - c * 12, pyPos - s * 12, 18, 12, '#ea580c', 0.78);
    const tipX = pxPos + c * 22;
    const tipY = pyPos + s * 22;
    const w1X = pxPos - c * 14 + perpX * (34 + flap);
    const w1Y = pyPos - s * 14 + perpY * (34 + flap);
    const w2X = pxPos - c * 14 - perpX * (34 + flap);
    const w2Y = pyPos - s * 14 - perpY * (34 + flap);
    pxLine(p, tipX, tipY, w1X, w1Y, '#f59e0b', 5, '#240c02');
    pxLine(p, tipX, tipY, w2X, w2Y, '#f59e0b', 5, '#240c02');
    pxLine(p, tipX - c * 4, tipY - s * 4, (tipX + w1X) * 0.5, (tipY + w1Y) * 0.5, '#fde047', 2);
    pxLine(p, tipX - c * 4, tipY - s * 4, (tipX + w2X) * 0.5, (tipY + w2Y) * 0.5, '#fde047', 2);
    pxLine(p, tipX, tipY, pxPos - c * 18, pyPos - s * 18, '#fef08a', 4, '#240c02');
    for (let t = -2; t <= 2; t++) {
      pxLine(p, pxPos - c * 6 + perpX * t * 2, pyPos - s * 6 + perpY * t * 2, pxPos - c * 44 + perpX * (t * 6 + Math.sin(frameIdx + t) * 4), pyPos - s * 44 + perpY * (t * 6), t === 0 ? '#ef4444' : '#fde047', 2);
    }
    if (climaxP > 0) {
      pxFlamePillar(p, tx, ty + 6, 28, Math.round(64 * (1 - climaxP * 0.45)), frameIdx, '#ea580c', '#fde047', '#ffffff');
      pxCrater(p, tx, ty, 54, '#f59e0b', '#fef08a', climaxP);
    }

  } else if (anim.theme === 'phap') {
    const skyY = Math.max(28, ty - 80);
    pxRunicCircle(p, tx, skyY, 58, 25, frameIdx * 0.16, '#a855f7', '#38bdf8', 8);
    if (atkP > 0.15) pxBolt(p, tx, skyY, tx, ty - 16, frameIdx, '#a855f7', '#ffffff', 8);
    // 9 Flaming Pixel Meteors + Ground Crater Explosions & Flame Pillars!
    for (let m = 0; m < 9; m++) {
      const mStart = 80 + m * 105;
      const mp = Math.max(0, Math.min(1, (el - mStart) / 440));
      if (mp <= 0) continue;
      const ox = (m - 4) * 14;
      const oy = Math.round(Math.sin(m * 2.1) * 11);
      const endX = tx + ox;
      const endY = ty + oy;
      if (mp < 1) {
        const mx = endX - Math.round(48 * (1 - mp));
        const my = endY - Math.round(92 * (1 - mp));
        pxLine(p, mx - 20, my - 36, mx, my, '#a855f7', 5, '#140324');
        pxLine(p, mx - 16, my - 28, mx, my, '#38bdf8', 2);
        pxDisk(p, mx, my, 7, 7, '#f5d0fe', '#180329');
        pxDisk(p, mx, my, 3, 3, '#38bdf8');
      } else {
        const bp = Math.min(1, (el - (mStart + 440)) / 460);
        const cr = Math.round(7 + bp * 28);
        pxDitherBlob(p, endX, endY, cr, Math.round(cr * 0.56), m % 2 === 0 ? '#a855f7' : '#38bdf8', Math.max(0, 1 - bp));
        pxRing(p, endX, endY, cr + 3, Math.round((cr + 3) * 0.52), '#f5d0fe', 1);
      }
    }
    if (climaxP > 0) pxCrater(p, tx, ty, 60, '#a855f7', '#38bdf8', climaxP);

  } else if (anim.theme === 'hoa') {
    const scrollP = Math.min(1, el / 720);
    const halfW = Math.round(72 * scrollP);
    const sy = ty + 4;
    pxRect(p, tx - halfW - 1, sy - 8, halfW * 2 + 2, 16, '#f5c451');
    pxRect(p, tx - halfW, sy - 7, Math.max(2, halfW * 2), 14, '#241c14');
    pxDitherBlob(p, tx, sy, Math.max(4, halfW - 4), 6, '#fef3c7', 0.42);
    for (const sx of [tx - halfW, tx + halfW]) {
      pxRect(p, sx - 2, sy - 10, 4, 20, '#92400e');
      pxRect(p, sx - 1, sy - 11, 2, 2, '#fde047');
      pxRect(p, sx - 1, sy + 9, 2, 2, '#fde047');
    }
    const inkP = Math.max(0, Math.min(1, (el - 90) / 650));
    if (inkP > 0) {
      for (let k = -1; k <= 1; k++) {
        const pxBase = tx + k * 32;
        const ph = Math.round((k === 0 ? 58 : 38) * inkP);
        for (let row = 0; row < ph; row++) {
          const hw = Math.max(1, Math.round((row / ph) * 23));
          pxRect(p, pxBase - hw, sy - ph + row, hw * 2, 1, '#080c16');
        }
        pxLine(p, pxBase - 23, sy, pxBase, sy - ph, k === 0 ? '#f5c451' : '#2dd4bf', 1);
        pxLine(p, pxBase, sy - ph, pxBase + 23, sy, k === 0 ? '#f5c451' : '#2dd4bf', 1);
      }
    }
    const ensoP = Math.max(0, Math.min(1, (el - 130) / 760));
    if (ensoP > 0) {
      const endA = -Math.PI + Math.PI * 2 * ensoP;
      pxRing(p, tx, sy - 22, 46, 46, '#2dd4bf', 3, -Math.PI, endA, 0, '#041214');
      pxRing(p, tx, sy - 22, 46, 46, '#fef3c7', 1, -Math.PI, endA);
      if (ensoP < 0.99) {
        const bx = tx + Math.cos(endA) * 46;
        const by = sy - 22 + Math.sin(endA) * 46;
        // Pixel Calligraphy Bamboo Brush Sprite!
        pxLine(p, bx, by, bx + 6, by - 14, '#92400e', 2, '#090402');
        pxStar(p, bx, by, 4, '#fde047', '#ffffff');
      }
    }
    // Red Pixel Seal Stamp slamming into corner of scroll on Climax!
    if (climaxP > 0) {
      pxRect(p, tx + halfW - 14, sy - 10, 10, 10, '#dc2626');
      pxRect(p, tx + halfW - 13, sy - 9, 8, 8, '#fef2f2');
      pxRect(p, tx + halfW - 12, sy - 8, 6, 6, '#dc2626');
    }
    for (let c = 0; c < 7; c++) {
      const ca = frameIdx * 0.22 + c * 0.9;
      const cr = 24 + c * 7;
      const kx = Math.round(tx + Math.cos(ca) * cr);
      const ky = Math.round(sy - 28 - Math.abs(Math.sin(ca * 0.7)) * 24);
      const flap = (frameIdx + c) % 2 === 0 ? -2 : 2;
      pxLine(p, kx - 5, ky + flap, kx, ky, c % 2 === 0 ? '#fde047' : '#5eead4', 1);
      pxLine(p, kx, ky, kx + 5, ky + flap, c % 2 === 0 ? '#fde047' : '#5eead4', 1);
    }

  } else if (anim.theme === 'cung') {
    const drawBack = Math.max(0, 1 - Math.min(1, el / 440));
    const bowR = 28;
    pxRing(p, cx, cy - 8, bowR, bowR, '#4ade80', 3, ang - 1.25, ang + 1.25, 0, '#04140a');
    const bTopX = cx + Math.cos(ang - 1.25) * bowR;
    const bTopY = cy - 8 + Math.sin(ang - 1.25) * bowR;
    const bBotX = cx + Math.cos(ang + 1.25) * bowR;
    const bBotY = cy - 8 + Math.sin(ang + 1.25) * bowR;
    const nockX = cx - Math.cos(ang) * 16 * drawBack;
    const nockY = cy - 8 - Math.sin(ang) * 16 * drawBack;
    pxLine(p, bTopX, bTopY, nockX, nockY, '#fde047', 1);
    pxLine(p, bBotX, bBotY, nockX, nockY, '#fde047', 1);
    // Sky Constellation Rift
    pxBolt(p, tx - 38, Math.max(22, ty - 78), tx + 38, Math.max(22, ty - 72), frameIdx, '#22c55e', '#fde047', 4);
    for (let i = 0; i < 24; i++) {
      const aStart = 140 + i * 44;
      const sp = Math.max(0, Math.min(1, (el - aStart) / 340));
      if (sp <= 0) continue;
      const ox = Math.sin(i * 4.3) * 56;
      const oy = Math.cos(i * 3.1) * 20;
      const endX = tx + ox;
      const endY = ty + oy;
      if (sp < 1) {
        const ax = endX - 62 * (1 - sp);
        const ay = endY - 88 * (1 - sp);
        pxLine(p, ax - 13, ay - 18, ax, ay, i % 2 === 0 ? '#4ade80' : '#fde047', 2, '#041a0b');
        pxRect(p, Math.round(ax) - 1, Math.round(ay) - 1, 3, 3, '#ffffff');
      } else {
        const bp = Math.min(1, (el - (aStart + 340)) / 300);
        if (bp < 1) pxStar(p, endX, endY, Math.round(3 + (1 - bp) * 4), i % 2 === 0 ? '#4ade80' : '#fde047');
      }
    }
    if (climaxP > 0) pxCrater(p, tx, ty, 52, '#22c55e', '#fde047', climaxP);

  } else if (anim.theme === 'quat') {
    const exp = Math.min(1, el / 480 + 0.3);
    pxDitherBlob(p, tx, ty - 34, Math.round(34 * exp), 44, '#06b6d4', 0.52);
    // 9-Tier Towering Emerald Tempest Hurricane!
    for (let ring = 0; ring < 9; ring++) {
      const ryOff = -ring * 10;
      const rad = Math.round((15 + ring * 7.5) * exp);
      pxRing(
        p,
        tx,
        ty + ryOff,
        rad,
        Math.round(rad * 0.42),
        ring % 2 === 0 ? '#06b6d4' : '#86efac',
        2,
        frameIdx * 0.48 + ring,
        frameIdx * 0.48 + ring + Math.PI * 1.48
      );
    }
    // 8 Orbiting Pixel Silk Folding Fans!
    for (let f = 0; f < 8; f++) {
      const a = frameIdx * 0.34 + (f * Math.PI * 2) / 8;
      const fx = tx + Math.cos(a) * 52 * exp;
      const fy = ty - 14 + Math.sin(a) * 29 * exp;
      const fRot = a + frameIdx * 0.42;
      for (let rib = -2; rib <= 2; rib++) {
        const ra = fRot + rib * 0.28;
        pxLine(p, fx, fy, fx + Math.cos(ra) * 10, fy + Math.sin(ra) * 10, '#f5c451', 1);
      }
      pxRing(p, fx, fy, 10, 10, f % 2 === 0 ? '#a5f3fc' : '#6ee7b7', 3, fRot - 0.7, fRot + 0.7);
    }
    if (climaxP > 0) pxCrater(p, tx, ty, 52, '#06b6d4', '#a5f3fc', climaxP);

  } else {
    // 13) XIANXIA · VẠN KIẾM QUY TÔNG: Pixel Bagua Sky Matrix + 36 Diving Spirit Swords + Sword Prison Crater!
    const skyY = Math.max(28, ty - 62);
    const br = Math.round(68 * Math.max(0.35, chargeP));
    pxRunicCircle(p, tx, skyY, br, Math.round(br * 0.45), frameIdx * 0.14, '#f5c451', '#72ffe0', 8);
    for (let i = 0; i < 36; i++) {
      const delay = (i / 36) * 0.45;
      const sp = Math.max(0, Math.min(1, (atkP - delay) / 0.42));
      if (sp <= 0) continue;
      const ra = (i / 36) * Math.PI * 2;
      const sx = tx + Math.cos(ra) * (16 + (i % 4) * 15);
      const sy = skyY - 12 + Math.sin(ra) * 16;
      const ex = tx + Math.cos(ra + 0.5) * (6 + (i % 5) * 13);
      const ey = ty + Math.sin(ra + 0.5) * (4 + (i % 4) * 9);
      const curX = sx + (ex - sx) * sp;
      const curY = sy + (ey - sy) * sp;
      const sAng = Math.atan2(ey - sy, ex - sx);
      pxSwordSprite(
        p,
        curX,
        curY,
        sAng,
        15,
        i % 2 === 0 ? '#72ffe0' : '#38bdf8',
        '#f5c451',
        sp < 0.96 ? 13 : 0,
        i % 2 === 0 ? '#72ffe0' : '#f5c451'
      );
    }
    if (climaxP > 0) pxCrater(p, tx, ty, 58, '#38bdf8', '#f5c451', climaxP);
  }

  // 4) Brief 2-Keyframe Anime Pixel Sakuga Impact Burst (`~1020..1140ms`)
  if (el >= 1015 && el < 1140) {
    pxDitherBlob(p, tx, ty, 44, 32, '#ffffff', 0.48);
    pxLine(p, 0, Math.round(bh * 0.78), bw, Math.round(bh * 0.22), '#ffffff', 4, pal.core);
    pxLine(p, 0, Math.round(bh * 0.82), bw, Math.round(bh * 0.26), pal.sub, 2);
    pxStar(p, tx, ty, 15, pal.sub, '#ffffff');
  }

  // 5) Dual Expanding Bayer-Dithered Shockwaves at Climax Target
  if (el >= 1020) {
    const ep = Math.min(1, (el - 1020) / 680);
    const inv = Math.max(0, 1 - ep);
    const sr1 = Math.round(10 + ep * 96);
    const sr2 = Math.round(6 + Math.max(0, ep - 0.12) * 80);
    pxRing(p, tx, ty, sr1, Math.round(sr1 * 0.56), pal.sub, Math.max(1, Math.round(3 * inv)));
    pxRing(p, tx, ty, sr2, Math.round(sr2 * 0.56), pal.core, Math.max(1, Math.round(2 * inv)));
  }

  // 6) Stepped Pixel Cinema Letterbox Bars
  if (barH >= 1) {
    pxRect(p, 0, 0, bw, barH, '#040208');
    pxRect(p, 0, bh - barH, bw, barH, '#040208');
    pxRect(p, 0, barH, bw, 1, borderCol);
    pxRect(p, 0, bh - barH - 1, bw, 1, borderCol);
  }

  // 7) Dramatic Opening Hero Portrait Cut-In Strip (Enlarged during Act I -> Locks sleekly above bar!)
  let ribbonScreenRect: { rx: number; ry: number; pSz: number; alpha: number; hero: boolean } | null = null;
  if (el >= 0 && el < 1680) {
    const enterP = Math.min(1, el / 135);
    const exitP = el > 1360 ? Math.min(1, (el - 1360) / 320) : 0;
    const ribbonA = (1 - exitP) * Math.max(0.25, enterP);
    const isHero = el < 540;
    const slidePx = Math.round((1 - enterP) * -48 + exitP * 62);
    const rx = slidePx + 5;
    const ry = barH + 5;
    const rw = Math.min(isHero ? 196 : 162, Math.round(bw * (isHero ? 0.68 : 0.54)));
    const rh = isHero ? 34 : 24;

    p.save();
    p.globalAlpha = fadeOut * ribbonA;
    for (let y = 0; y < rh; y++) {
      const slant = Math.round((y / rh) * 7);
      pxRect(p, rx + 7 - slant, ry + y, rw - 7, 1, '#070311');
      if (y % 2 === 0) pxRect(p, rx + rw - 18 - slant, ry + y, 14, 1, pal.core);
    }
    pxRect(p, rx + 7, ry, rw - 7, 1, borderCol);
    pxRect(p, rx + 6, ry, 2, rh, borderCol);
    pxRect(p, rx, ry + rh - 1, Math.round((rw - 7) * Math.min(1, el / 1150)), 1, pal.sub);

    const pSz = isHero ? 30 : 20;
    const pBoxX = rx + 9;
    const pBoxY = ry + 2;
    pxRect(p, pBoxX - 1, pBoxY - 1, pSz + 2, pSz + 2, borderCol);
    pxRect(p, pBoxX, pBoxY, pSz, pSz, '#110a1e');
    if (opts?.portraitImg && opts.portraitImg.complete && opts.portraitImg.naturalWidth > 0) {
      p.drawImage(opts.portraitImg, pBoxX, pBoxY, pSz, pSz);
    } else if (opts?.cultImg && opts.cultImg.complete && opts.cultImg.naturalWidth > 0) {
      const row = opts.cultRow ?? 0;
      p.drawImage(opts.cultImg, 0, row * 56, 56, 56, pBoxX, pBoxY, pSz, pSz);
    } else {
      pxStar(p, pBoxX + Math.round(pSz / 2), pBoxY + Math.round(pSz / 2), 7, pal.sub, '#ffffff');
    }
    p.restore();

    ribbonScreenRect = {
      rx: Math.round((pBoxX + pSz + 6) * pxScale),
      ry: Math.round(ry * pxScale),
      pSz: Math.round(pSz * pxScale),
      alpha: ribbonA,
      hero: isHero,
    };
  }

  p.restore();

  // Nearest-neighbor 100% crisp pixel blit onto main Canvas
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(buf.canvas, 0, 0, bw, bh, 0, 0, bw * pxScale, bh * pxScale);

  // Crisp Vietnamese Pixel Typography over the Cut-In Ribbon
  if (ribbonScreenRect && ribbonScreenRect.alpha > 0.05) {
    ctx.globalAlpha = fadeOut * ribbonScreenRect.alpha;
    ctx.textAlign = 'left';
    const txPos = ribbonScreenRect.rx;
    const topY = ribbonScreenRect.ry;
    const subSize = Math.max(9, Math.round(pxScale * (ribbonScreenRect.hero ? 2.8 : 2.4)));
    const titleSize = Math.max(13, Math.round(pxScale * (ribbonScreenRect.hero ? 4.4 : 3.5)));

    ctx.font = `${subSize}px "Galmuri11", "DeterminationMono", monospace`;
    ctx.fillStyle = anim.isOpponent ? '#ff7597' : pal.sub;
    ctx.fillText(
      `${anim.isOpponent ? 'ĐỐI THỦ · ' : ''}${pal.tag} · ${anim.casterName.toUpperCase()}`,
      txPos,
      topY + Math.round(pxScale * (ribbonScreenRect.hero ? 10.5 : 7.5))
    );

    ctx.font = `${titleSize}px "Galmuri11", "DeterminationMono", monospace`;
    ctx.fillStyle = '#070311';
    ctx.fillText(`${anim.skillName.toUpperCase()}!!`, txPos + 2, topY + Math.round(pxScale * (ribbonScreenRect.hero ? 25.5 : 18.5)) + 2);
    ctx.fillStyle = '#ffffff';
    ctx.fillText(`${anim.skillName.toUpperCase()}!!`, txPos, topY + Math.round(pxScale * (ribbonScreenRect.hero ? 25.5 : 18.5)));
  }

  ctx.restore();
}
