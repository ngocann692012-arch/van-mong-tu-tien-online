// Pure Real-Time 60fps PvP Ultimate Super-Move Animation Engine
// Zero static AI images, ZERO PvP disruption (no Hitstop input freeze, no blinding blackout,
// gentle non-disorienting camera framing).
// 13 RADICALLY DISTINCT choreographies — every special skin & every weapon has its own signature stagecraft!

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

export function resolvePvpSuperTheme(skinId?: string, vfxKind?: string, skillId?: string): PvpSuperTheme {
  // 1) Signature Skin Ultimates first
  if (skinId === 'special_vuonglam' || vfxKind === 'vl_huyet_long') return 'vuonglam';
  if (skinId === 'special_huyetnhan' || vfxKind === 'than_long') return 'huyetnhan';
  if (skinId === 'special_thanhhuyen' || vfxKind === 'ngoclong_ulti') return 'thanhhuyen';
  if (skinId === 'special_ultraman' || vfxKind === 'ultraman_beam') return 'ultraman';
  if (skinId === 'admin_yui' || vfxKind === 'guitar_encore') return 'yui';
  if (skinId === 'special_mio' || vfxKind === 'mio_amp_drop') return 'mio';
  // 2) Weapon-specific Ultimates for regular cultivators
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
  vuonglam: { core: '#e11d48', glow: '#ff6b8b', dark: '#24040b', sub: '#fbbf24', tag: 'CỔ THẦN CỬU TINH' },
  huyetnhan: { core: '#ff1e56', glow: '#fb7185', dark: '#21030d', sub: '#f59e0b', tag: 'HUYẾT NHÃN THIÊN CƠ' },
  thanhhuyen: { core: '#14b8a6', glow: '#67e8f9', dark: '#032024', sub: '#c4b5fd', tag: 'NGỌC HOÀN THANH LIÊN' },
  ultraman: { core: '#38bdf8', glow: '#e0f2fe', dark: '#03132b', sub: '#ef4444', tag: 'M78 SPACIUM MATRIX' },
  yui: { core: '#fb7185', glow: '#fbcfe8', dark: '#29071a', sub: '#fde047', tag: 'SAKURA GUITAR ENCORE' },
  mio: { core: '#8b5cf6', glow: '#c4b5fd', dark: '#100626', sub: '#22d3ee', tag: 'MIDNIGHT BASS DROP' },
  dao: { core: '#f97316', glow: '#fed7aa', dark: '#260b03', sub: '#ef4444', tag: 'MA ĐẠO LOẠN VŨ' },
  thuong: { core: '#f59e0b', glow: '#fef08a', dark: '#241403', sub: '#fb7185', tag: 'BÁCH ĐIỂU TRIỀU PHƯỢNG' },
  phap: { core: '#a855f7', glow: '#e9d5ff', dark: '#160629', sub: '#38bdf8', tag: 'THIÊN HỎA LƯU TINH' },
  hoa: { core: '#2dd4bf', glow: '#fef3c7', dark: '#0b131e', sub: '#f5c451', tag: 'GIANG SƠN NHƯ HỌA' },
  cung: { core: '#22c55e', glow: '#bbf7d0', dark: '#051f10', sub: '#fde047', tag: 'TINH HÀ TIỄN VŨ' },
  quat: { core: '#06b6d4', glow: '#a5f3fc', dark: '#041a24', sub: '#86efac', tag: 'BÃO TÁP CUỒNG PHIẾN' },
  xianxia: { core: '#38bdf8', glow: '#72ffe0', dark: '#061329', sub: '#f5c451', tag: 'VẠN KIẾM QUY TÔNG' },
};

/**
 * PvP-SAFE Cinematic Camera Mod:
 * Gentle framing & punch WITHOUT locking player controls/frames (inHitstop stays false)
 * and WITHOUT pulling the camera blindly off the player's own fight!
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

  if (el < 240) {
    const p = el / 240;
    const easeOut = 1 - (1 - p) * (1 - p);
    zoomMult = 1 + easeOut * 0.095;
    tiltRad = -0.017 * easeOut;
    focusBlend = 0.16 * easeOut;
    shakeAmp = 2.8 * easeOut;
  } else if (el < 1020) {
    const p = (el - 240) / 780;
    zoomMult = 1.095 - p * 0.03;
    tiltRad = -0.017 + p * 0.031;
    focusBlend = 0.16;
    shakeAmp = 3.2 + p * 3.8;
  } else if (el < 1200) {
    zoomMult = 1.12;
    tiltRad = 0.014;
    focusBlend = 0.12;
    shakeAmp = 9.5;
  } else {
    const p = (el - 1200) / Math.max(1, anim.durationMs - 1200);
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

/** Shared helper: Draw tapered glowing dragon */
function drawSculptedDragon(
  ctx: CanvasRenderingContext2D,
  sx: number,
  sy: number,
  angle: number,
  headDist: number,
  el: number,
  segs: number,
  waveAmp: number,
  bodyCol: string,
  glowCol: string,
  hornCol: string,
  scaleSize = 24
) {
  const cosA = Math.cos(angle);
  const sinA = Math.sin(angle);
  const perpX = -sinA;
  const perpY = cosA;
  const pts: { x: number; y: number; r: number }[] = [];
  for (let s = segs - 1; s >= 0; s--) {
    const d = headDist - s * 16;
    const wave = Math.sin(d * 0.025 - el * 0.017) * (waveAmp + s * 0.9);
    const px = sx + cosA * d + perpX * wave;
    const py = sy + sinA * d + perpY * wave;
    pts.push({ x: px, y: py, r: Math.max(4, (1 - s / segs) * scaleSize + 3.5) });
  }
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = glowCol;
  ctx.lineWidth = scaleSize * 1.7;
  ctx.globalAlpha *= 0.34;
  ctx.beginPath();
  pts.forEach((p, idx) => (idx === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
  ctx.stroke();
  ctx.restore();

  for (let i = 0; i < pts.length; i++) {
    const p = pts[i];
    ctx.fillStyle = i % 2 === 0 ? bodyCol : glowCol;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#110309';
    ctx.lineWidth = 1.6;
    ctx.stroke();
    if (i > 2 && i < pts.length - 1 && i % 2 === 0) {
      ctx.fillStyle = hornCol;
      ctx.beginPath();
      ctx.arc(p.x + perpX * (p.r + 3), p.y + perpY * (p.r + 3), 3.6, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  const head = pts[pts.length - 1];
  const neck = pts[pts.length - 2] || head;
  ctx.save();
  ctx.translate(head.x, head.y);
  ctx.rotate(Math.atan2(head.y - neck.y, head.x - neck.x));
  ctx.strokeStyle = hornCol;
  ctx.lineWidth = 4.2;
  ctx.beginPath();
  ctx.moveTo(-4, -12);
  ctx.lineTo(-28, -31);
  ctx.moveTo(-4, 12);
  ctx.lineTo(-28, 31);
  ctx.stroke();

  const jawOpen = 0.2 + Math.abs(Math.sin(el * 0.025)) * 0.34;
  ctx.fillStyle = bodyCol;
  ctx.beginPath();
  ctx.moveTo(-14, -18);
  ctx.lineTo(31, -8);
  ctx.lineTo(20, 2);
  ctx.lineTo(-14, 3);
  ctx.closePath();
  ctx.fill();
  ctx.save();
  ctx.rotate(jawOpen);
  ctx.beginPath();
  ctx.moveTo(-12, 3);
  ctx.lineTo(26, 7);
  ctx.lineTo(17, 15);
  ctx.lineTo(-12, 12);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(6, -8, 4.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = hornCol;
  ctx.beginPath();
  ctx.arc(7.5, -8, 2.3, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/** Helper: Draw crisp 5-petal sakura blossom */
function drawSakuraPetalCluster(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, rot: number, fillCol: string, coreCol: string) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.fillStyle = fillCol;
  for (let p = 0; p < 5; p++) {
    const a = (p * Math.PI * 2) / 5;
    ctx.save();
    ctx.rotate(a);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(r * 0.55, -r * 0.45, r, 0);
    ctx.quadraticCurveTo(r * 0.55, r * 0.45, 0, 0);
    ctx.fill();
    ctx.restore();
  }
  ctx.fillStyle = coreCol;
  ctx.beginPath();
  ctx.arc(0, 0, Math.max(1.5, r * 0.25), 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/** World-space 60fps Signature Choreography (non-blocking — soft translucent aura behind/around players!) */
export function drawPvpSuperWorldLayer(
  ctx: CanvasRenderingContext2D,
  anim: PvpSuperAnimState,
  now: number,
  camX: number,
  camY: number,
  viewW: number,
  viewH: number
) {
  const el = anim.startedAt < 0 ? 0 : Math.max(0, now - anim.startedAt);
  if (el >= anim.durationMs) return;
  const pal = THEME_PALETTE[anim.theme];

  // Soft edge-only radial ambient tint (NEVER obscures center battlefield or players!)
  let dimAlpha = 0;
  if (el < 180) dimAlpha = (el / 180) * 0.36;
  else if (el < 1180) dimAlpha = 0.36;
  else dimAlpha = Math.max(0, 0.36 * (1 - (el - 1180) / Math.max(1, anim.durationMs - 1180)));

  if (dimAlpha > 0.01) {
    ctx.save();
    const grad = ctx.createRadialGradient(
      anim.casterX + (anim.targetX - anim.casterX) * 0.4,
      anim.casterY + (anim.targetY - anim.casterY) * 0.4,
      120,
      camX,
      camY,
      Math.max(viewW, viewH) * 0.74
    );
    grad.addColorStop(0, 'rgba(0,0,0,0)');
    grad.addColorStop(1, pal.dark);
    ctx.globalAlpha = dimAlpha;
    ctx.fillStyle = grad;
    ctx.fillRect(camX - viewW, camY - viewH, viewW * 2.5, viewH * 2.5);
    ctx.restore();
  }

  const chargeP = Math.min(1, el / 220);
  const atkP = Math.max(0, Math.min(1, (el - 90) / 960));
  const impactP = el >= 1020 ? Math.min(1, (el - 1020) / 730) : 0;
  const fadeOut = el > 1180 ? Math.max(0, 1 - (el - 1180) / Math.max(1, anim.durationMs - 1180)) : 1;

  ctx.save();
  ctx.globalAlpha = fadeOut;

  // Opening Caster Initiation Halo Ring (Act I: immediate feedback from millisecond 0!)
  if (chargeP > 0) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.translate(anim.casterX, anim.casterY + 4);
    ctx.scale(1, 0.48);
    ctx.rotate(el * 0.005);
    ctx.strokeStyle = pal.glow;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, 22 + chargeP * 44, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = pal.sub;
    ctx.setLineDash([8, 6]);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, 34 + chargeP * 54, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
  }

  // ============================================================================
  // 1) VƯƠNG LÂM · CỔ THẦN CỬU TINH: 8-Star Ancient God Seal + Anchoring Blood Chains + Twin Blood Dragons
  // ============================================================================
  if (anim.theme === 'vuonglam') {
    ctx.save();
    ctx.translate(anim.casterX, anim.casterY - 28);
    ctx.rotate(el * 0.0044);
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.arc(0, 0, 82 * Math.max(0.3, chargeP), 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = '#e11d48';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(0, 0, 62 * Math.max(0.3, chargeP), 0, Math.PI * 2);
    ctx.stroke();
    // Glowing center eye sigil
    ctx.fillStyle = 'rgba(225, 29, 72, 0.55)';
    ctx.beginPath();
    ctx.arc(0, 0, 14 * chargeP, 0, Math.PI * 2);
    ctx.fill();
    // 8 Ancient God Stars igniting sequentially!
    const litStars = Math.min(8, Math.floor(atkP * 10) + 1);
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4;
      const sx = Math.cos(a) * 72 * Math.max(0.3, chargeP);
      const sy = Math.sin(a) * 72 * Math.max(0.3, chargeP);
      ctx.fillStyle = i < litStars ? '#fde047' : '#450a0a';
      ctx.beginPath();
      for (let p = 0; p < 4; p++) {
        const pa = a + (p * Math.PI) / 2;
        ctx.lineTo(sx + Math.cos(pa) * 10, sy + Math.sin(pa) * 10);
        ctx.lineTo(sx + Math.cos(pa + Math.PI / 4) * 3.8, sy + Math.sin(pa + Math.PI / 4) * 3.8);
      }
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();

    // 4 Criss-crossing Ancient Gold-Blood Chains shooting into the target
    const chainP = Math.min(1, atkP * 1.7 + 0.12);
    for (let c = 0; c < 4; c++) {
      const offA = (c * Math.PI) / 2 + 0.4;
      const startX = anim.targetX + Math.cos(offA) * 220;
      const startY = anim.targetY + Math.sin(offA) * 125;
      const endX = startX + (anim.targetX - startX) * chainP;
      const endY = startY + (anim.targetY - startY) * chainP;
      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = 4;
      ctx.setLineDash([12, 6]);
      ctx.lineDashOffset = -el * 0.24;
      ctx.beginPath();
      ctx.moveTo(startX, startY);
      ctx.lineTo(endX, endY);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // Twin Intertwined Crimson & Gold-Ember Ancestral Dragons!
    const dist = Math.max(350, Math.hypot(anim.targetX - anim.casterX, anim.targetY - anim.casterY) + 210);
    drawSculptedDragon(ctx, anim.casterX, anim.casterY - 18, anim.angle, -20 + atkP * dist, el, 20, 32, '#dc2626', '#fb7185', '#fbbf24', 22);
    drawSculptedDragon(ctx, anim.casterX, anim.casterY - 26, anim.angle, -55 + atkP * dist * 0.94, el + 190, 14, -26, '#991b1b', '#fbbf24', '#fde047', 16);

  // ============================================================================
  // 2) HUYẾT NHÃN · THIÊN CƠ: Giant Blood Eye + Gaze Beam + Orbiting & Bursting Mahjong Tiles
  // ============================================================================
  } else if (anim.theme === 'huyetnhan') {
    ctx.save();
    ctx.translate(anim.targetX, anim.targetY);
    ctx.scale(1, 0.56);
    ctx.rotate(-el * 0.0045);
    ctx.strokeStyle = '#ff1e56';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.arc(0, 0, 152 * Math.min(1, atkP * 2 + 0.25), 0, Math.PI * 2);
    ctx.stroke();
    for (let t = 0; t < 2; t++) {
      ctx.save();
      ctx.rotate(t * (Math.PI / 3));
      ctx.strokeStyle = '#f59e0b';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      for (let k = 0; k < 3; k++) {
        const ka = (k * Math.PI * 2) / 3;
        if (k === 0) ctx.moveTo(Math.cos(ka) * 122, Math.sin(ka) * 122);
        else ctx.lineTo(Math.cos(ka) * 122, Math.sin(ka) * 122);
      }
      ctx.closePath();
      ctx.stroke();
      ctx.restore();
    }
    ctx.restore();

    const eyeOpen = Math.min(1, atkP * 2.5 + 0.15);
    const ex = anim.casterX;
    const ey = anim.casterY - 125;
    ctx.save();
    ctx.translate(ex, ey);
    ctx.fillStyle = 'rgba(105, 6, 26, 0.88)';
    ctx.strokeStyle = '#ff2a55';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(-140, 0);
    ctx.quadraticCurveTo(0, -78 * eyeOpen, 140, 0);
    ctx.quadraticCurveTo(0, 78 * eyeOpen, -140, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#ff1744';
    ctx.beginPath();
    ctx.arc(0, 0, 38 * eyeOpen, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fbbf24';
    ctx.beginPath();
    ctx.arc(0, 0, 22 * eyeOpen, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#090205';
    ctx.beginPath();
    ctx.ellipse(0, 0, 9 * eyeOpen, 34 * eyeOpen, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    if (atkP > 0.18) {
      const beamW = (9 + Math.sin(el * 0.08) * 5) * fadeOut;
      ctx.strokeStyle = 'rgba(255, 30, 86, 0.68)';
      ctx.lineWidth = beamW * 2.5;
      ctx.beginPath();
      ctx.moveTo(ex, ey);
      ctx.lineTo(anim.targetX, anim.targetY);
      ctx.stroke();
      ctx.strokeStyle = '#ffe4e6';
      ctx.lineWidth = beamW * 0.72;
      ctx.stroke();
    }

    const tileOrbit = impactP > 0 ? 18 + impactP * 210 : 175 * Math.max(0.1, 1 - Math.max(0, atkP - 0.5) * 1.8) + 18;
    for (let i = 0; i < 10; i++) {
      const a = el * 0.008 + (i * Math.PI * 2) / 10;
      const tx = anim.targetX + Math.cos(a) * tileOrbit;
      const ty = anim.targetY + Math.sin(a) * tileOrbit * 0.62;
      ctx.save();
      ctx.translate(tx, ty);
      ctx.rotate(a + Math.PI / 2);
      ctx.fillStyle = '#fff5e4';
      ctx.fillRect(-8, -12, 16, 24);
      ctx.strokeStyle = '#e11d48';
      ctx.lineWidth = 2;
      ctx.strokeRect(-8, -12, 16, 24);
      ctx.fillStyle = i % 2 === 0 ? '#e11d48' : '#16a34a';
      ctx.fillRect(-3, -6, 6, 12);
      ctx.restore();
    }

  // ============================================================================
  // 3) THANH HUYỀN · DẠ NGỌC: Helical Jade-Amethyst Ribbon Vortex + 12-Petal Spirit Lotus + Jade Motes
  // ============================================================================
  } else if (anim.theme === 'thanhhuyen') {
    ctx.save();
    ctx.translate(anim.casterX, anim.casterY - 22);
    ctx.rotate(el * 0.005);
    ctx.strokeStyle = '#5eead4';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(0, 0, 64, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = '#c4b5fd';
    ctx.lineWidth = 2.5;
    ctx.setLineDash([14, 10]);
    ctx.beginPath();
    ctx.arc(0, 0, 84, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();

    const pillarH = Math.min(1, atkP * 1.9 + 0.12) * 330;
    const gPillar = ctx.createLinearGradient(anim.targetX - 80, anim.targetY, anim.targetX + 80, anim.targetY);
    gPillar.addColorStop(0, 'rgba(20, 184, 166, 0)');
    gPillar.addColorStop(0.5, 'rgba(94, 234, 212, 0.45)');
    gPillar.addColorStop(1, 'rgba(20, 184, 166, 0)');
    ctx.fillStyle = gPillar;
    ctx.fillRect(anim.targetX - 80, anim.targetY - pillarH, 160, pillarH + 20);

    for (let strand = 0; strand < 2; strand++) {
      ctx.strokeStyle = strand === 0 ? '#5eead4' : '#c4b5fd';
      ctx.lineWidth = 5;
      ctx.beginPath();
      for (let step = 0; step <= 24; step++) {
        const t = step / 24;
        const a = t * Math.PI * 4 - el * 0.013 + strand * Math.PI;
        const rx = anim.targetX + Math.cos(a) * (92 * (1 - t * 0.45));
        const ry = anim.targetY - t * pillarH;
        if (step === 0) ctx.moveTo(rx, ry);
        else ctx.lineTo(rx, ry);
      }
      ctx.stroke();
    }

    // 12-Petal Dual-Layer Blooming Jade Spirit Lotus!
    const bloom = Math.min(1, atkP * 1.8 + 0.2);
    ctx.save();
    ctx.translate(anim.targetX, anim.targetY + 6);
    ctx.scale(1, 0.56);
    for (let i = 0; i < 12; i++) {
      const a = (i * Math.PI) / 6 + el * 0.002;
      const isOuter = i % 2 === 0;
      ctx.save();
      ctx.rotate(a);
      ctx.fillStyle = isOuter ? 'rgba(94, 234, 212, 0.72)' : 'rgba(196, 181, 253, 0.74)';
      ctx.beginPath();
      ctx.ellipse((isOuter ? 62 : 42) * bloom, 0, (isOuter ? 48 : 34) * bloom, (isOuter ? 16 : 12) * bloom, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    ctx.restore();

    // Ascending Jade & Lavender Spirit Motes
    for (let m = 0; m < 16; m++) {
      const mp = ((el * 0.001 + m * 0.0625) % 1);
      const mx = anim.targetX + Math.sin(m * 3.1 + el * 0.005) * 90;
      const my = anim.targetY + 10 - mp * 260;
      ctx.fillStyle = m % 2 === 0 ? '#67e8f9' : '#c4b5fd';
      ctx.fillRect(Math.round(mx - 2), Math.round(my - 2), 5, 5);
    }

  // ============================================================================
  // 4) ULTRAMAN · M78 SPACIUM MATRIX: Rotating Energy Prisms + Giant Plasma Beam + Electric Arcs
  // ============================================================================
  } else if (anim.theme === 'ultraman') {
    const beamLen = Math.min(1, atkP * 2.2 + 0.12) * 880;
    const beamW = (30 + Math.sin(el * 0.1) * 7) * fadeOut;
    ctx.save();
    ctx.translate(anim.casterX, anim.casterY - 22);
    ctx.rotate(anim.angle);

    for (let d = 0; d < 2; d++) {
      ctx.save();
      ctx.translate(28 + d * 18, 0);
      ctx.rotate(el * 0.006 * (d === 0 ? 1 : -1));
      ctx.strokeStyle = d === 0 ? '#38bdf8' : '#ef4444';
      ctx.lineWidth = 3;
      ctx.strokeRect(-26, -26, 52, 52);
      ctx.restore();
    }

    const grad = ctx.createLinearGradient(0, -beamW * 1.45, 0, beamW * 1.45);
    grad.addColorStop(0, 'rgba(56, 189, 248, 0)');
    grad.addColorStop(0.25, 'rgba(56, 189, 248, 0.88)');
    grad.addColorStop(0.5, '#ffffff');
    grad.addColorStop(0.75, 'rgba(56, 189, 248, 0.88)');
    grad.addColorStop(1, 'rgba(56, 189, 248, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(22, -beamW * 1.45, beamLen, beamW * 2.9);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(22, -beamW * 0.44, beamLen, beamW * 0.88);

    // Crackling Electric Plasma Arcs wrapping the Spacium Beam!
    ctx.strokeStyle = '#bae6fd';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    for (let ax = 24; ax <= beamLen + 20; ax += 42) {
      const ay = Math.sin(ax * 0.08 + el * 0.04) * beamW * 1.25;
      if (ax === 24) ctx.moveTo(ax, ay);
      else ctx.lineTo(ax, ay);
    }
    ctx.stroke();

    for (let r = 0; r < 6; r++) {
      const rx = ((el * 1.6 + r * 150) % Math.max(120, beamLen)) + 36;
      ctx.strokeStyle = r % 2 === 0 ? '#e0f2fe' : '#38bdf8';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.moveTo(rx + 28, 0);
      ctx.lineTo(rx - 18, -beamW * 1.55);
      ctx.moveTo(rx + 28, 0);
      ctx.lineTo(rx - 18, beamW * 1.55);
      ctx.stroke();
    }
    ctx.restore();

  // ============================================================================
  // 5) YUI · SAKURA GUITAR ENCORE: Vibrating Guitar Strings + Authentic 5-Petal Sakura Blossoms
  // ============================================================================
  } else if (anim.theme === 'yui') {
    for (let s = -2; s <= 2; s++) {
      const yOff = s * 14;
      const vib = Math.sin(el * 0.08 + s * 1.7) * (1 - atkP * 0.45) * 20;
      ctx.strokeStyle = s === 0 ? '#fde047' : '#f472b6';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(anim.casterX, anim.casterY - 18 + yOff);
      ctx.quadraticCurveTo(
        (anim.casterX + anim.targetX) * 0.5,
        (anim.casterY + anim.targetY) * 0.5 - 18 + yOff + vib,
        anim.targetX,
        anim.targetY - 10 + yOff
      );
      ctx.stroke();
    }
    // Authentic 5-Petal Sakura Blossoms & Star Picks!
    for (let i = 0; i < 20; i++) {
      const a = (i / 20) * Math.PI * 2 + el * 0.0055;
      const r = 32 + atkP * 210 + impactP * 60 + (i % 3) * 26;
      const px = anim.targetX + Math.cos(a) * r;
      const py = anim.targetY + Math.sin(a) * r * 0.62 - 20;
      if (i % 4 === 0) {
        drawSakuraPetalCluster(ctx, px, py, 10, a + el * 0.008, '#fde047', '#ffffff');
      } else {
        drawSakuraPetalCluster(ctx, px, py, 11, a + el * 0.01, '#fbcfe8', '#fb7185');
      }
    }

  // ============================================================================
  // 6) MIO · MIDNIGHT BASS DROP: Twin Marshall Amp Stacks + 32-Bar Floor Equalizer + Shockwaves
  // ============================================================================
  } else if (anim.theme === 'mio') {
    const ampScale = Math.min(1, atkP * 2.5 + 0.25);
    for (const side of [-1, 1]) {
      const ax = anim.casterX + side * 80;
      const ay = anim.casterY - 64 * ampScale;
      ctx.save();
      ctx.translate(ax, ay);
      ctx.scale(ampScale, ampScale);
      ctx.fillStyle = '#0f081e';
      ctx.fillRect(-26, -34, 52, 68);
      ctx.strokeStyle = '#a855f7';
      ctx.lineWidth = 3;
      ctx.strokeRect(-26, -34, 52, 68);
      const thump = 1 + Math.abs(Math.sin(el * 0.045)) * 0.28;
      for (const wy of [-14, 14]) {
        ctx.fillStyle = '#22d3ee';
        ctx.beginPath();
        ctx.arc(0, wy, 12 * thump, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#090314';
        ctx.beginPath();
        ctx.arc(0, wy, 5, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
    const eqR = 72 + atkP * 140;
    for (let i = 0; i < 32; i++) {
      const a = (i / 32) * Math.PI * 2 + el * 0.004;
      const h = 16 + Math.abs(Math.sin(el * 0.032 + i * 0.7)) * 56;
      ctx.strokeStyle = i % 2 === 0 ? '#a855f7' : '#22d3ee';
      ctx.lineWidth = 4.5;
      ctx.beginPath();
      ctx.moveTo(anim.targetX + Math.cos(a) * eqR, anim.targetY + Math.sin(a) * eqR * 0.58);
      ctx.lineTo(anim.targetX + Math.cos(a) * (eqR + h), anim.targetY + Math.sin(a) * (eqR + h) * 0.58);
      ctx.stroke();
    }

  // ============================================================================
  // 7) ĐAO · MA ĐẠO LOẠN VŨ (FIXED & UPGRADED): Blazing Crimson-Magma Crescent Storm + Final X-Cleave!
  // ============================================================================
  } else if (anim.theme === 'dao') {
    const overallP = Math.min(1, el / 1380);
    // Fiery magma ground vortex beneath target
    ctx.save();
    ctx.translate(anim.targetX, anim.targetY + 4);
    ctx.scale(1, 0.55);
    ctx.rotate(el * 0.008);
    ctx.strokeStyle = '#ef4444';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(0, 0, 145 * Math.min(1, overallP * 2 + 0.2), 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    // 7 overlapping wide tapered sabre crescents sweeping through target!
    for (let s = 0; s < 7; s++) {
      const sp = Math.max(0, Math.min(1, (overallP - s * 0.07) / 0.52));
      if (sp <= 0) continue;
      const slashFade = sp > 0.72 ? Math.max(0, 1 - (sp - 0.72) / 0.28) : Math.min(1, sp * 3);
      const a = -0.9 + s * 1.12;
      ctx.save();
      ctx.globalAlpha = fadeOut * slashFade;
      ctx.translate(anim.targetX, anim.targetY - 14);
      ctx.rotate(a);
      ctx.strokeStyle = s % 2 === 0 ? '#f97316' : '#ef4444';
      ctx.lineWidth = 14 * (1 - sp * 0.4);
      ctx.beginPath();
      ctx.arc(0, 0, 118 + sp * 52, -1.25, 1.25);
      ctx.stroke();
      ctx.strokeStyle = '#fff7ed';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(0, 0, 118 + sp * 52, -0.95, 0.95);
      ctx.stroke();
      ctx.restore();
    }

    // Massive Final Crimson Cross X-Cleave at Impact (el >= 920ms)!
    if (el >= 920) {
      const xp = Math.min(1, (el - 920) / 360);
      const len = 185 * xp + 40;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.translate(anim.targetX, anim.targetY - 16);
      for (const ang of [-0.72, 0.72]) {
        ctx.save();
        ctx.rotate(ang);
        ctx.fillStyle = '#ff385c';
        ctx.fillRect(-len, -8 * (1 - xp * 0.5), len * 2, 16 * (1 - xp * 0.5));
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(-len * 0.9, -3, len * 1.8, 6);
        ctx.restore();
      }
      ctx.restore();
    }

  // ============================================================================
  // 8) THƯƠNG · BÁCH ĐIỂU TRIỀU PHƯỢNG (UPGRADED): Giant Golden Phoenix + Flock of 7 Diving Fire-Spears!
  // ============================================================================
  } else if (anim.theme === 'thuong') {
    const flightP = Math.min(1, el / 1060);
    const px = anim.casterX + (anim.targetX - anim.casterX) * flightP;
    const py = anim.casterY - 95 + (anim.targetY - anim.casterY + 80) * flightP;

    // Flock of 7 Smaller Spear-Phoenixes flanking in V-formation!
    for (let b = -3; b <= 3; b++) {
      if (b === 0) continue;
      const delayP = Math.max(0, Math.min(1, (el - Math.abs(b) * 55) / 980));
      if (delayP <= 0) continue;
      const ox = -Math.abs(b) * 32;
      const oy = b * 36;
      const cosA = Math.cos(anim.angle);
      const sinA = Math.sin(anim.angle);
      const bx = anim.casterX + (anim.targetX - anim.casterX) * delayP + cosA * ox - sinA * oy;
      const by = anim.casterY - 50 + (anim.targetY - anim.casterY + 35) * delayP + sinA * ox + cosA * oy;
      ctx.save();
      ctx.translate(bx, by);
      ctx.rotate(anim.angle);
      ctx.fillStyle = Math.abs(b) % 2 === 0 ? '#fde047' : '#fb7185';
      ctx.beginPath();
      ctx.moveTo(26, 0);
      ctx.lineTo(-14, -12);
      ctx.lineTo(-6, 0);
      ctx.lineTo(-14, 12);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    // Center Colossal Sovereign Golden Phoenix!
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(anim.angle);
    const wingFlap = Math.sin(el * 0.03) * 20;
    ctx.fillStyle = 'rgba(245, 158, 11, 0.9)';
    ctx.beginPath();
    ctx.moveTo(52, 0);
    ctx.lineTo(-32, -104 + wingFlap);
    ctx.lineTo(-10, 0);
    ctx.lineTo(-32, 104 - wingFlap);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#fef08a';
    ctx.lineWidth = 3.5;
    ctx.stroke();
    for (let t = -1; t <= 1; t++) {
      ctx.strokeStyle = t === 0 ? '#ef4444' : '#fde047';
      ctx.lineWidth = 4.5;
      ctx.beginPath();
      ctx.moveTo(-14, t * 9);
      ctx.quadraticCurveTo(-72, t * 28 + Math.sin(el * 0.022 + t) * 16, -138, t * 18);
      ctx.stroke();
    }
    ctx.restore();

  // ============================================================================
  // 9) PHÁP · THIÊN HỎA LƯU TINH (FIXED & UPGRADED): Overhead Violet Arcane Portal + 6 Crashing Star Meteors + Craters
  // ============================================================================
  } else if (anim.theme === 'phap') {
    // Rotating Sky Arcane Magic Portal above target
    ctx.save();
    ctx.translate(anim.targetX, anim.targetY - 220);
    ctx.scale(1, 0.44);
    ctx.rotate(el * 0.0055);
    ctx.strokeStyle = '#a855f7';
    ctx.lineWidth = 4.5;
    ctx.beginPath();
    ctx.arc(0, 0, 175 * Math.min(1, chargeP * 1.4 + 0.3), 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    for (let k = 0; k < 6; k++) {
      const a1 = (k * Math.PI) / 3;
      const a2 = ((k + 2) * Math.PI) / 3;
      ctx.moveTo(Math.cos(a1) * 160, Math.sin(a1) * 160);
      ctx.lineTo(Math.cos(a2) * 160, Math.sin(a2) * 160);
    }
    ctx.stroke();
    ctx.restore();

    for (let m = 0; m < 6; m++) {
      const mStart = 120 + m * 125;
      const mp = Math.max(0, Math.min(1, (el - mStart) / 480));
      if (mp <= 0) continue;
      const ox = (m - 2.5) * 52;
      const oy = Math.sin(m * 2.1) * 28;
      const endX = anim.targetX + ox;
      const endY = anim.targetY + oy;
      if (mp < 1) {
        const sx = endX - 150 * (1 - mp);
        const sy = endY - 270 * (1 - mp);
        ctx.strokeStyle = 'rgba(168, 85, 247, 0.78)';
        ctx.lineWidth = 15 * (1 - mp * 0.2);
        ctx.beginPath();
        ctx.moveTo(sx - 60, sy - 102);
        ctx.lineTo(sx, sy);
        ctx.stroke();
        ctx.fillStyle = '#f5d0fe';
        ctx.beginPath();
        ctx.arc(sx, sy, 18, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#38bdf8';
        ctx.beginPath();
        ctx.arc(sx, sy, 9, 0, Math.PI * 2);
        ctx.fill();
      } else {
        // Expanding Arcane Star Crater upon landing!
        const bp = Math.min(1, (el - (mStart + 480)) / 420);
        const bAlpha = Math.max(0, 1 - bp);
        ctx.save();
        ctx.globalAlpha = fadeOut * bAlpha;
        ctx.strokeStyle = m % 2 === 0 ? '#c084fc' : '#38bdf8';
        ctx.lineWidth = 5 * bAlpha + 1;
        ctx.beginPath();
        ctx.ellipse(endX, endY, 18 + bp * 85, (18 + bp * 85) * 0.52, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
    }

  // ============================================================================
  // 10) HỌA · GIANG SƠN NHƯ HỌA (FIXED & UPGRADED): Unrolling Paper Scroll + Sumi-e Peaks + Brush Ensō + Ink Cranes
  // ============================================================================
  } else if (anim.theme === 'hoa') {
    const scrollP = Math.min(1, el / 720);
    const halfW = 190 * scrollP;
    ctx.save();
    ctx.translate(anim.targetX, anim.targetY + 12);
    // Unrolling Parchment Rice-Paper Scroll Floor Strip!
    ctx.fillStyle = 'rgba(245, 232, 198, 0.22)';
    ctx.fillRect(-halfW, -18, halfW * 2, 34);
    ctx.strokeStyle = '#f5c451';
    ctx.lineWidth = 3;
    ctx.strokeRect(-halfW, -18, halfW * 2, 34);
    // Golden Scroll Rollers at left/right ends
    for (const sx of [-halfW, halfW]) {
      ctx.fillStyle = '#92400e';
      ctx.fillRect(sx - 5, -24, 10, 46);
      ctx.fillStyle = '#fde047';
      ctx.fillRect(sx - 4, -27, 8, 5);
      ctx.fillRect(sx - 4, 21, 8, 5);
    }

    // Layered Sumi-e Misty Mountain Peaks
    const inkP = Math.min(1, (el - 120) / 680);
    if (inkP > 0) {
      for (let p = -1; p <= 1; p++) {
        const h = (p === 0 ? 165 : 112) * inkP;
        ctx.fillStyle = 'rgba(9, 13, 24, 0.88)';
        ctx.strokeStyle = p === 0 ? '#f5c451' : '#2dd4bf';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(p * 86 - 62, 0);
        ctx.lineTo(p * 86, -h);
        ctx.lineTo(p * 86 + 62, 0);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
    }

    // Live Sweeping Jade Ink-Brush Ensō Circle + Moving Brush Tip!
    const ensoP = Math.max(0, Math.min(1, (el - 160) / 760));
    if (ensoP > 0) {
      const startA = -Math.PI;
      const endA = startA + Math.PI * 2 * ensoP;
      ctx.strokeStyle = '#2dd4bf';
      ctx.lineWidth = 11;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(0, -54, 130, startA, endA);
      ctx.stroke();
      ctx.strokeStyle = '#fef3c7';
      ctx.lineWidth = 3;
      ctx.stroke();
      if (ensoP < 0.99) {
        const bx = Math.cos(endA) * 130;
        const by = -54 + Math.sin(endA) * 130;
        ctx.fillStyle = '#fef08a';
        ctx.beginPath();
        ctx.arc(bx, by, 7, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // 5 Soaring Golden Ink Cranes circling upward!
    for (let c = 0; c < 5; c++) {
      const ca = el * 0.005 + c * 1.25;
      const cr = 75 + c * 22;
      const cx = Math.cos(ca) * cr;
      const cy = -75 - Math.abs(Math.sin(ca * 0.7)) * 70;
      ctx.strokeStyle = c % 2 === 0 ? '#fde047' : '#5eead4';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(cx - 10, cy - 4);
      ctx.quadraticCurveTo(cx - 4, cy - 9, cx, cy);
      ctx.quadraticCurveTo(cx + 4, cy - 9, cx + 10, cy - 4);
      ctx.stroke();
    }
    ctx.restore();

  // ============================================================================
  // 11) CUNG · TINH HÀ TIỄN VŨ (UPGRADED): Emerald Constellation Bow + 18 Fletched Star Arrows + Bursts
  // ============================================================================
  } else if (anim.theme === 'cung') {
    const drawBack = Math.max(0, 1 - Math.min(1, el / 440));
    ctx.save();
    ctx.translate(anim.casterX, anim.casterY - 24);
    ctx.rotate(anim.angle);
    ctx.strokeStyle = '#4ade80';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(-16, 0, 78, -1.25, 1.25);
    ctx.stroke();
    ctx.strokeStyle = '#fde047';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(8, -72);
    ctx.lineTo(-46 * drawBack, 0);
    ctx.lineTo(8, 72);
    ctx.stroke();
    ctx.restore();

    for (let i = 0; i < 18; i++) {
      const aStart = 180 + i * 52;
      const sp = Math.max(0, Math.min(1, (el - aStart) / 340));
      if (sp <= 0) continue;
      const ox = Math.sin(i * 4.3) * 155;
      const oy = Math.cos(i * 3.1) * 58;
      const endX = anim.targetX + ox;
      const endY = anim.targetY + oy;
      if (sp < 1) {
        const sx = endX - 180 * (1 - sp);
        const sy = endY - 250 * (1 - sp);
        ctx.save();
        ctx.translate(sx, sy);
        ctx.rotate(Math.atan2(250, 180));
        ctx.strokeStyle = i % 2 === 0 ? '#4ade80' : '#fde047';
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.moveTo(-48, 0);
        ctx.lineTo(8, 0);
        ctx.stroke();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.moveTo(14, 0);
        ctx.lineTo(2, -4);
        ctx.lineTo(2, 4);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      } else {
        const bp = Math.min(1, (el - (aStart + 340)) / 300);
        ctx.save();
        ctx.globalAlpha = fadeOut * Math.max(0, 1 - bp);
        ctx.strokeStyle = i % 2 === 0 ? '#4ade80' : '#fde047';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.ellipse(endX, endY, 6 + bp * 26, (6 + bp * 26) * 0.52, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
    }

  // ============================================================================
  // 12) QUẠT · BÃO TÁP CUỒNG PHIẾN (UPGRADED): Emerald Hurricane Funnel + 6 Pleated Silk Fans + Leaves
  // ============================================================================
  } else if (anim.theme === 'quat') {
    const funnelExpand = Math.min(1, el / 480 + 0.25);
    ctx.save();
    ctx.translate(anim.targetX, anim.targetY);
    for (let ring = 0; ring < 7; ring++) {
      const yOff = -ring * 34;
      const rad = (48 + ring * 25) * funnelExpand;
      ctx.strokeStyle = ring % 2 === 0 ? '#06b6d4' : '#86efac';
      ctx.lineWidth = 4.5;
      ctx.beginPath();
      ctx.ellipse(0, yOff, rad, rad * 0.42, 0, el * 0.016 + ring, el * 0.016 + ring + Math.PI * 1.55);
      ctx.stroke();
    }
    // 6 Detailed Orbiting Pleated Silk Fans with Gold Ribs!
    for (let f = 0; f < 6; f++) {
      const a = el * 0.012 + (f * Math.PI * 2) / 6;
      const fx = Math.cos(a) * 145 * funnelExpand;
      const fy = Math.sin(a) * 80 * funnelExpand - 32;
      ctx.save();
      ctx.translate(fx, fy);
      ctx.rotate(a + el * 0.015);
      ctx.fillStyle = f % 2 === 0 ? '#a5f3fc' : '#6ee7b7';
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, 26, -0.8, 0.8);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#f5c451';
      ctx.lineWidth = 1.8;
      ctx.stroke();
      for (const ra of [-0.4, 0, 0.4]) {
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(Math.cos(ra) * 26, Math.sin(ra) * 26);
        ctx.stroke();
      }
      ctx.restore();
    }
    ctx.restore();

  // ============================================================================
  // 13) KIẾM · VẠN KIẾM QUY TÔNG (UPGRADED): Spinning Golden Bagua Array + 28 Diving Spirit Swords
  // ============================================================================
  } else {
    const cx = anim.targetX;
    const cy = anim.targetY;
    ctx.save();
    ctx.translate(cx, cy - 172);
    ctx.scale(1, 0.45);
    ctx.rotate(el * 0.0048);
    ctx.strokeStyle = '#f5c451';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(0, 0, 200 * Math.max(0.3, chargeP), 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = '#72ffe0';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, 145 * Math.max(0.3, chargeP), 0, Math.PI * 2);
    ctx.stroke();
    // 8 Trigram Gate Spokes
    for (let g = 0; g < 8; g++) {
      const ga = (g * Math.PI) / 4;
      ctx.strokeStyle = '#f5c451';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(Math.cos(ga) * 155, Math.sin(ga) * 155);
      ctx.lineTo(Math.cos(ga) * 190, Math.sin(ga) * 190);
      ctx.stroke();
    }
    ctx.restore();

    for (let i = 0; i < 28; i++) {
      const delay = (i / 28) * 0.42;
      const sp = Math.max(0, Math.min(1, (atkP - delay) / 0.42));
      if (sp <= 0) continue;
      const ringA = (i / 28) * Math.PI * 2;
      const sx = cx + Math.cos(ringA) * (48 + (i % 4) * 44);
      const sy = cy - 210 + Math.sin(ringA) * 52;
      const tx = cx + Math.cos(ringA + 0.5) * (20 + (i % 5) * 38);
      const ty = cy + Math.sin(ringA + 0.5) * (10 + (i % 4) * 24);
      const curX = sx + (tx - sx) * sp;
      const curY = sy + (ty - sy) * sp;
      ctx.save();
      ctx.translate(curX, curY);
      ctx.rotate(Math.atan2(ty - sy, tx - sx));
      ctx.strokeStyle = i % 2 === 0 ? 'rgba(114, 255, 224, 0.58)' : 'rgba(245, 196, 81, 0.58)';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(-60 * Math.min(1, sp * 2), 0);
      ctx.lineTo(14, 0);
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.moveTo(22, 0);
      ctx.lineTo(-10, -4);
      ctx.lineTo(-10, 4);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#f5c451';
      ctx.fillRect(-13, -7, 4, 14);
      ctx.restore();
    }
  }

  // Dual Expanding Climax Finisher Shockwaves at Target (1020ms..durationMs)
  if (el >= 1020) {
    const ep = Math.min(1, (el - 1020) / 560);
    const inv = Math.max(0, 1 - ep);
    ctx.save();
    ctx.translate(anim.targetX, anim.targetY);
    for (let r = 0; r < 2; r++) {
      const rp = Math.max(0, ep - r * 0.12);
      ctx.strokeStyle = r === 0 ? pal.sub : pal.core;
      ctx.lineWidth = (11 - r * 3) * inv + 1;
      ctx.globalAlpha = inv * 0.85;
      ctx.beginPath();
      ctx.ellipse(0, 0, 28 + rp * 270, (28 + rp * 270) * 0.58, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  ctx.restore();
}

/** PvP-SAFE Screen Overlay: Slim Letterbox + Translucent Impact Flash + Per-Theme Animated Kinetic Ribbon */
export function drawPvpSuperScreenOverlay(
  ctx: CanvasRenderingContext2D,
  anim: PvpSuperAnimState,
  now: number,
  viewW: number,
  viewH: number
) {
  const el = anim.startedAt < 0 ? 0 : Math.max(0, now - anim.startedAt);
  if (el >= anim.durationMs) return;
  const pal = THEME_PALETTE[anim.theme];

  ctx.save();

  // Translucent Diagonal Dual-Slash Flash at impact moment (NEVER solid-fills screen so PvP stays 100% playable!)
  if (el >= 1000 && el < 1120) {
    const flashP = (el - 1000) / 120;
    ctx.fillStyle = pal.core;
    ctx.globalAlpha = 0.24 * (1 - flashP);
    ctx.fillRect(0, 0, viewW, viewH);
    ctx.globalAlpha = 0.85 * (1 - flashP * 0.55);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.moveTo(0, viewH * 0.78);
    ctx.lineTo(viewW, viewH * 0.22);
    ctx.stroke();
    ctx.strokeStyle = pal.sub;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(0, viewH * 0.81);
    ctx.lineTo(viewW, viewH * 0.25);
    ctx.stroke();
  }

  // Outer-edge Anime Speedlines (center circle kept crystal clear!)
  if (el < 1260) {
    const lineA = el < 980 ? 0.34 : Math.max(0, 0.34 * (1 - (el - 980) / 280));
    const cx = viewW * 0.5;
    const cy = viewH * 0.5;
    ctx.save();
    ctx.translate(cx, cy);
    for (let i = 0; i < 32; i++) {
      const a = (i / 32) * Math.PI * 2;
      const innerR = Math.min(viewW, viewH) * 0.44 + ((i * 29 + Math.floor(el * 0.55)) % 48);
      const outerR = Math.max(viewW, viewH) * 0.75;
      ctx.strokeStyle = i % 3 === 0 ? pal.sub : pal.glow;
      ctx.globalAlpha = lineA * (i % 2 === 0 ? 0.78 : 0.38);
      ctx.lineWidth = i % 4 === 0 ? 2.5 : 1.5;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * innerR, Math.sin(a) * innerR);
      ctx.lineTo(Math.cos(a) * outerR, Math.sin(a) * outerR);
      ctx.stroke();
    }
    ctx.restore();
  }

  // Slim Non-Intrusive Cinema Letterbox Bars (max 34px)
  const barIn = Math.min(1, el / 130);
  const barOut = el > 1280 ? Math.max(0, 1 - (el - 1280) / Math.max(1, anim.durationMs - 1280)) : 1;
  const barH = Math.round(Math.min(34, viewH * 0.06) * barIn * barOut);
  const borderCol = anim.isOpponent ? '#ff2454' : pal.core;
  if (barH > 1) {
    ctx.fillStyle = '#040208';
    ctx.fillRect(0, 0, viewW, barH);
    ctx.fillRect(0, viewH - barH, viewW, barH);
    ctx.fillStyle = borderCol;
    ctx.fillRect(0, barH - 2, viewW, 2);
    ctx.fillRect(0, viewH - barH, viewW, 2);
  }

  // Kinetic Calligraphic Skill Ribbon (positioned cleanly above top bar area, zero center obstruction)
  if (el >= 10 && el < 1460) {
    const enterP = Math.min(1, (el - 10) / 140);
    const exitP = el > 1160 ? Math.min(1, (el - 1160) / 300) : 0;
    const ribbonA = (1 - exitP) * enterP;
    const slideX = (1 - enterP) * -100 + exitP * 130;
    const ry = barH + 14;

    ctx.save();
    ctx.globalAlpha = ribbonA;
    ctx.translate(slideX + 12, ry);
    const rw = Math.min(440, viewW * 0.74);
    ctx.fillStyle = 'rgba(7, 4, 15, 0.88)';
    ctx.beginPath();
    ctx.moveTo(12, 0);
    ctx.lineTo(rw, 0);
    ctx.lineTo(rw - 22, 44);
    ctx.lineTo(0, 44);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = borderCol;
    ctx.fillRect(10, 0, rw - 10, 2.5);
    ctx.fillRect(8, 0, 4, 44);

    // Animated radiant progress bar along bottom edge of ribbon!
    const barProg = Math.min(1, el / 1050);
    ctx.fillStyle = pal.sub;
    ctx.fillRect(2, 42, Math.max(0, (rw - 24) * barProg), 2);

    ctx.font = '11px "Galmuri11", "DeterminationMono", monospace';
    ctx.fillStyle = anim.isOpponent ? '#ff7597' : pal.sub;
    ctx.textAlign = 'left';
    ctx.fillText(
      `${anim.isOpponent ? 'ĐỐI THỦ · ' : ''}${pal.tag} · ${anim.casterName.toUpperCase()}`,
      20,
      15
    );

    ctx.font = '17px "Galmuri11", "DeterminationMono", monospace';
    ctx.fillStyle = '#ffffff';
    ctx.shadowColor = pal.core;
    ctx.shadowBlur = 12;
    ctx.fillText(`${anim.skillName.toUpperCase()}!!`, 20, 36);
    ctx.restore();
  }

  ctx.restore();
}
