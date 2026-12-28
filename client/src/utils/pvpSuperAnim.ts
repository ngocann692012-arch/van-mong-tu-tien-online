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
  startedAt: number; // performance.now()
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

export function resolvePvpSuperTheme(skinId?: string, vfxKind?: string): PvpSuperTheme {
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
  if (vfxKind === 'hoa_dragon') return 'hoa';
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
  const el = now - anim.startedAt;
  if (el < 0 || el >= anim.durationMs) return null;

  let zoomMult = 1;
  let tiltRad = 0;
  let focusBlend = 0;
  let shakeAmp = 0;

  if (el < 220) {
    const p = el / 220;
    const easeOut = 1 - (1 - p) * (1 - p);
    zoomMult = 1 + easeOut * 0.09;
    tiltRad = -0.016 * easeOut;
    focusBlend = 0.14 * easeOut;
    shakeAmp = 2.5 * easeOut;
  } else if (el < 920) {
    const p = (el - 220) / 700;
    zoomMult = 1.09 - p * 0.03;
    tiltRad = -0.016 + p * 0.028;
    focusBlend = 0.14;
    shakeAmp = 3 + p * 3.5;
  } else if (el < 1080) {
    zoomMult = 1.11;
    tiltRad = 0.012;
    focusBlend = 0.1;
    shakeAmp = 9;
  } else {
    const p = (el - 1080) / (anim.durationMs - 1080);
    const ease = 1 - p * p;
    zoomMult = 1 + 0.09 * ease;
    tiltRad = 0.012 * ease;
    focusBlend = 0.1 * ease;
    shakeAmp = 5 * ease;
  }

  const midX = anim.casterX + (anim.targetX - anim.casterX) * 0.45;
  const midY = anim.casterY + (anim.targetY - anim.casterY) * 0.45;
  return { zoomMult, tiltRad, focusX: midX, focusY: midY, focusBlend, shakeAmp, inHitstop: false };
}

/** Shared helper: Draw tapered 18-segment dragon */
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
    const d = headDist - s * 17;
    const wave = Math.sin(d * 0.025 - el * 0.017) * (waveAmp + s * 0.9);
    const px = sx + cosA * d + perpX * wave;
    const py = sy + sinA * d + perpY * wave;
    pts.push({ x: px, y: py, r: Math.max(4, (1 - s / segs) * scaleSize + 3.5) });
  }
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = glowCol;
  ctx.lineWidth = scaleSize * 1.65;
  ctx.globalAlpha *= 0.28;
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
  const el = now - anim.startedAt;
  if (el < 0 || el >= anim.durationMs) return;
  const pal = THEME_PALETTE[anim.theme];

  // Soft edge-only radial ambient tint (NEVER obscures center battlefield or players!)
  let dimAlpha = 0;
  if (el < 180) dimAlpha = (el / 180) * 0.34;
  else if (el < 1080) dimAlpha = 0.34;
  else dimAlpha = Math.max(0, 0.34 * (1 - (el - 1080) / (anim.durationMs - 1080)));

  if (dimAlpha > 0.01) {
    ctx.save();
    const grad = ctx.createRadialGradient(
      anim.casterX + (anim.targetX - anim.casterX) * 0.4,
      anim.casterY + (anim.targetY - anim.casterY) * 0.4,
      110,
      camX,
      camY,
      Math.max(viewW, viewH) * 0.72
    );
    grad.addColorStop(0, 'rgba(0,0,0,0)');
    grad.addColorStop(1, pal.dark);
    ctx.globalAlpha = dimAlpha;
    ctx.fillStyle = grad;
    ctx.fillRect(camX - viewW, camY - viewH, viewW * 2.5, viewH * 2.5);
    ctx.restore();
  }

  const atkP = Math.max(0, Math.min(1, (el - 120) / 860));
  const fadeOut = el > 1060 ? Math.max(0, 1 - (el - 1060) / (anim.durationMs - 1060)) : 1;

  ctx.save();
  ctx.globalAlpha = fadeOut;

  // ============================================================================
  // 1) VƯƠNG LÂM · CỔ THẦN CỬU TINH: Rotating 8-Star Ancient God Seal + Anchoring Blood Chains + Coiling Ancestral Dragon
  // ============================================================================
  if (anim.theme === 'vuonglam') {
    ctx.save();
    ctx.translate(anim.casterX, anim.casterY - 28);
    // Giant Ancient God Forehead Star Ring spinning behind caster
    ctx.rotate(el * 0.0042);
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.arc(0, 0, 76, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = '#e11d48';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, 58, 0, Math.PI * 2);
    ctx.stroke();
    // 8 Ancient God Stars igniting sequentially!
    const litStars = Math.min(8, Math.floor(atkP * 11) + 1);
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4;
      const sx = Math.cos(a) * 67;
      const sy = Math.sin(a) * 67;
      ctx.fillStyle = i < litStars ? '#fde047' : '#450a0a';
      ctx.beginPath();
      for (let p = 0; p < 4; p++) {
        const pa = a + (p * Math.PI) / 2;
        ctx.lineTo(sx + Math.cos(pa) * 9, sy + Math.sin(pa) * 9);
        ctx.lineTo(sx + Math.cos(pa + Math.PI / 4) * 3.5, sy + Math.sin(pa + Math.PI / 4) * 3.5);
      }
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();

    // 4 Criss-crossing Ancient Gold-Blood Chains shooting into the target!
    const chainP = Math.min(1, atkP * 1.6);
    for (let c = 0; c < 4; c++) {
      const offA = (c * Math.PI) / 2 + 0.4;
      const startX = anim.targetX + Math.cos(offA) * 210;
      const startY = anim.targetY + Math.sin(offA) * 120;
      const endX = startX + (anim.targetX - startX) * chainP;
      const endY = startY + (anim.targetY - startY) * chainP;
      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = 4;
      ctx.setLineDash([12, 6]);
      ctx.lineDashOffset = -el * 0.2;
      ctx.beginPath();
      ctx.moveTo(startX, startY);
      ctx.lineTo(endX, endY);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // Dual-Hue Crimson-Gold Ancestral Dragon surging through the pinned target
    const dist = Math.max(320, Math.hypot(anim.targetX - anim.casterX, anim.targetY - anim.casterY) + 180);
    drawSculptedDragon(ctx, anim.casterX, anim.casterY - 18, anim.angle, -30 + atkP * dist, el, 20, 32, '#dc2626', '#fb7185', '#fbbf24', 22);

  // ============================================================================
  // 2) HUYẾT NHÃN · THIÊN CƠ: Giant Opening Blood Eye + Scanning Gaze Beam + Orbiting Mahjong Fate Tiles (NO DRAGON!)
  // ============================================================================
  } else if (anim.theme === 'huyetnhan') {
    // Rotating Crimson Luopan Fate Seal under target
    ctx.save();
    ctx.translate(anim.targetX, anim.targetY);
    ctx.scale(1, 0.56);
    ctx.rotate(-el * 0.004);
    ctx.strokeStyle = '#ff1e56';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.arc(0, 0, 145 * Math.min(1, atkP * 2), 0, Math.PI * 2);
    ctx.stroke();
    // Inner hexagram triangle pair
    for (let t = 0; t < 2; t++) {
      ctx.save();
      ctx.rotate(t * (Math.PI / 3));
      ctx.strokeStyle = '#f59e0b';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      for (let k = 0; k < 3; k++) {
        const ka = (k * Math.PI * 2) / 3;
        if (k === 0) ctx.moveTo(Math.cos(ka) * 115, Math.sin(ka) * 115);
        else ctx.lineTo(Math.cos(ka) * 115, Math.sin(ka) * 115);
      }
      ctx.closePath();
      ctx.stroke();
      ctx.restore();
    }
    ctx.restore();

    // Giant Opening Crimson Divine Eye directly above caster casting a Gaze Laser onto target!
    const eyeOpen = Math.min(1, atkP * 2.4);
    const ex = anim.casterX;
    const ey = anim.casterY - 125;
    ctx.save();
    ctx.translate(ex, ey);
    ctx.fillStyle = 'rgba(105, 6, 26, 0.85)';
    ctx.strokeStyle = '#ff2a55';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(-135, 0);
    ctx.quadraticCurveTo(0, -76 * eyeOpen, 135, 0);
    ctx.quadraticCurveTo(0, 76 * eyeOpen, -135, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#ff1744';
    ctx.beginPath();
    ctx.arc(0, 0, 36 * eyeOpen, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#090205';
    ctx.beginPath();
    ctx.ellipse(0, 0, 9 * eyeOpen, 32 * eyeOpen, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Gaze Laser locking from the Giant Eye down to Target!
    if (atkP > 0.25) {
      const beamW = 8 + Math.sin(el * 0.08) * 5;
      ctx.strokeStyle = 'rgba(255, 30, 86, 0.65)';
      ctx.lineWidth = beamW * 2.4;
      ctx.beginPath();
      ctx.moveTo(ex, ey);
      ctx.lineTo(anim.targetX, anim.targetY);
      ctx.stroke();
      ctx.strokeStyle = '#ffe4e6';
      ctx.lineWidth = beamW * 0.7;
      ctx.stroke();
    }

    // 10 Glowing Fate Tiles (Huyết Bài) spiraling inward and smashing target!
    const tileConverge = Math.max(0, 1 - Math.max(0, atkP - 0.55) / 0.45);
    for (let i = 0; i < 10; i++) {
      const a = el * 0.007 + (i * Math.PI * 2) / 10;
      const r = 165 * tileConverge + 18;
      const tx = anim.targetX + Math.cos(a) * r;
      const ty = anim.targetY + Math.sin(a) * r * 0.62;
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
  // 3) THANH HUYỀN · DẠ NGỌC: Twin Spiraling Jade-Amethyst Ribbon Vortex + Blooming Spirit Lotuses (NO DRAGON!)
  // ============================================================================
  } else if (anim.theme === 'thanhhuyen') {
    // Rotating Jade Bi-Disc Halo around caster
    ctx.save();
    ctx.translate(anim.casterX, anim.casterY - 22);
    ctx.rotate(el * 0.005);
    ctx.strokeStyle = '#5eead4';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(0, 0, 62, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = '#c4b5fd';
    ctx.lineWidth = 2.5;
    ctx.setLineDash([14, 10]);
    ctx.beginPath();
    ctx.arc(0, 0, 82, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();

    // Towering Jade Pillar & Twin Helical Water-Ink Spirit Ribbons around target
    const pillarH = Math.min(1, atkP * 1.9) * 320;
    const gPillar = ctx.createLinearGradient(anim.targetX - 75, anim.targetY, anim.targetX + 75, anim.targetY);
    gPillar.addColorStop(0, 'rgba(20, 184, 166, 0)');
    gPillar.addColorStop(0.5, 'rgba(94, 234, 212, 0.45)');
    gPillar.addColorStop(1, 'rgba(20, 184, 166, 0)');
    ctx.fillStyle = gPillar;
    ctx.fillRect(anim.targetX - 75, anim.targetY - pillarH, 150, pillarH + 20);

    // Rising double helix ribbons
    for (let strand = 0; strand < 2; strand++) {
      ctx.strokeStyle = strand === 0 ? '#5eead4' : '#c4b5fd';
      ctx.lineWidth = 5;
      ctx.beginPath();
      for (let step = 0; step <= 22; step++) {
        const t = step / 22;
        const a = t * Math.PI * 4 - el * 0.012 + strand * Math.PI;
        const rx = anim.targetX + Math.cos(a) * (88 * (1 - t * 0.45));
        const ry = anim.targetY - t * pillarH;
        if (step === 0) ctx.moveTo(rx, ry);
        else ctx.lineTo(rx, ry);
      }
      ctx.stroke();
    }

    // Blooming 8-Petal Jade Spirit Lotus opening beneath target!
    const bloom = Math.min(1, atkP * 1.7);
    ctx.save();
    ctx.translate(anim.targetX, anim.targetY + 6);
    ctx.scale(1, 0.56);
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4 + el * 0.002;
      ctx.save();
      ctx.rotate(a);
      ctx.fillStyle = i % 2 === 0 ? 'rgba(94, 234, 212, 0.72)' : 'rgba(196, 181, 253, 0.68)';
      ctx.beginPath();
      ctx.ellipse(54 * bloom, 0, 44 * bloom, 16 * bloom, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    ctx.restore();

  // ============================================================================
  // 4) ULTRAMAN · M78 SPACIUM MATRIX: Rotating Energy Prisms + Refracted Giant Plasma Beam + Mach Cones
  // ============================================================================
  } else if (anim.theme === 'ultraman') {
    const beamLen = Math.min(1, atkP * 2.2) * 860;
    const beamW = (28 + Math.sin(el * 0.1) * 7) * fadeOut;
    ctx.save();
    ctx.translate(anim.casterX, anim.casterY - 22);
    ctx.rotate(anim.angle);

    // M78 Diamond Shield Focus Matrix in front of crossed hands!
    for (let d = 0; d < 2; d++) {
      ctx.save();
      ctx.translate(28 + d * 18, 0);
      ctx.rotate((el * 0.006 * (d === 0 ? 1 : -1)));
      ctx.strokeStyle = d === 0 ? '#38bdf8' : '#ef4444';
      ctx.lineWidth = 3;
      ctx.strokeRect(-24, -24, 48, 48);
      ctx.restore();
    }

    // Colossal Multi-Layer Spacium Beam
    const grad = ctx.createLinearGradient(0, -beamW * 1.4, 0, beamW * 1.4);
    grad.addColorStop(0, 'rgba(56, 189, 248, 0)');
    grad.addColorStop(0.25, 'rgba(56, 189, 248, 0.85)');
    grad.addColorStop(0.5, '#ffffff');
    grad.addColorStop(0.75, 'rgba(56, 189, 248, 0.85)');
    grad.addColorStop(1, 'rgba(56, 189, 248, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(22, -beamW * 1.4, beamLen, beamW * 2.8);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(22, -beamW * 0.42, beamLen, beamW * 0.84);

    // Forward V-shaped Supersonic Mach Vapor Cones along beam
    for (let r = 0; r < 5; r++) {
      const rx = ((el * 1.5 + r * 170) % Math.max(120, beamLen)) + 36;
      ctx.strokeStyle = r % 2 === 0 ? '#e0f2fe' : '#38bdf8';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.moveTo(rx + 26, 0);
      ctx.lineTo(rx - 18, -beamW * 1.5);
      ctx.moveTo(rx + 26, 0);
      ctx.lineTo(rx - 18, beamW * 1.5);
      ctx.stroke();
    }
    ctx.restore();

  // ============================================================================
  // 5) YUI · SAKURA GUITAR ENCORE: Vibrating Guitar Strings Across Arena + Flying Sakura & Star-Pick Slashes
  // ============================================================================
  } else if (anim.theme === 'yui') {
    // 5 Warm Vibrating Guitar Stave Strings stretched between caster and target!
    for (let s = -2; s <= 2; s++) {
      const yOff = s * 14;
      const vib = Math.sin(el * 0.08 + s * 1.7) * (1 - atkP * 0.5) * 18;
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
    // Twirling Sakura Blossoms & Golden Pick-Stars showering around target
    for (let i = 0; i < 18; i++) {
      const a = (i / 18) * Math.PI * 2 + el * 0.005;
      const r = 35 + atkP * 220 + (i % 3) * 28;
      const px = anim.targetX + Math.cos(a) * r;
      const py = anim.targetY + Math.sin(a) * r * 0.62 - 20;
      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(a + el * 0.01);
      ctx.fillStyle = i % 3 === 0 ? '#fde047' : '#fda4af';
      ctx.beginPath();
      ctx.ellipse(0, 0, 9, 4.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

  // ============================================================================
  // 6) MIO · MIDNIGHT BASS DROP: Twin Marshall Amp Stacks + 32-Bar Floor Equalizer + Sub-Bass Sound Blades
  // ============================================================================
  } else if (anim.theme === 'mio') {
    // Two towering Pixel Bass Amplifier Stacks materializing behind caster!
    const ampScale = Math.min(1, atkP * 2.5);
    for (const side of [-1, 1]) {
      const ax = anim.casterX + side * 78;
      const ay = anim.casterY - 64 * ampScale;
      ctx.save();
      ctx.translate(ax, ay);
      ctx.scale(ampScale, ampScale);
      ctx.fillStyle = '#0f081e';
      ctx.fillRect(-26, -34, 52, 68);
      ctx.strokeStyle = '#a855f7';
      ctx.lineWidth = 3;
      ctx.strokeRect(-26, -34, 52, 68);
      // Pulsing woofer cones!
      const thump = 1 + Math.abs(Math.sin(el * 0.045)) * 0.25;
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
    // Midnight Equalizer Ring pulsing around target
    const eqR = 70 + atkP * 145;
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2 + el * 0.004;
      const h = 16 + Math.abs(Math.sin(el * 0.03 + i * 0.8)) * 52;
      ctx.strokeStyle = i % 2 === 0 ? '#a855f7' : '#22d3ee';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(anim.targetX + Math.cos(a) * eqR, anim.targetY + Math.sin(a) * eqR * 0.58);
      ctx.lineTo(anim.targetX + Math.cos(a) * (eqR + h), anim.targetY + Math.sin(a) * (eqR + h) * 0.58);
      ctx.stroke();
    }

  // ============================================================================
  // 7) ĐAO · MA ĐẠO LOẠN VŨ: Rapid Criss-Crossing Inferno Sabre Crescents Carve Target
  // ============================================================================
  } else if (anim.theme === 'dao') {
    for (let s = 0; s < 6; s++) {
      const sp = Math.max(0, Math.min(1, (atkP - s * 0.09) / 0.36));
      if (sp <= 0 || sp >= 1) continue;
      const a = -0.8 + s * 1.15;
      ctx.save();
      ctx.translate(anim.targetX, anim.targetY - 12);
      ctx.rotate(a);
      ctx.strokeStyle = s % 2 === 0 ? '#f97316' : '#ef4444';
      ctx.lineWidth = 10 * (1 - sp * 0.5);
      ctx.beginPath();
      ctx.arc(0, 0, 125 + sp * 45, -1.1, 1.1);
      ctx.stroke();
      ctx.strokeStyle = '#fff7ed';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.arc(0, 0, 125 + sp * 45, -0.85, 0.85);
      ctx.stroke();
      ctx.restore();
    }

  // ============================================================================
  // 8) THƯƠNG · BÁCH ĐIỂU TRIỀU PHƯỢNG: Swooping Blazing Golden Phoenix + Spear Flock
  // ============================================================================
  } else if (anim.theme === 'thuong') {
    const px = anim.casterX + (anim.targetX - anim.casterX) * atkP;
    const py = anim.casterY - 90 + (anim.targetY - anim.casterY + 75) * atkP;
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(anim.angle);
    const wingFlap = Math.sin(el * 0.028) * 18;
    // Blazing Phoenix wings
    ctx.fillStyle = 'rgba(245, 158, 11, 0.85)';
    ctx.beginPath();
    ctx.moveTo(42, 0);
    ctx.lineTo(-28, -92 + wingFlap);
    ctx.lineTo(-10, 0);
    ctx.lineTo(-28, 92 - wingFlap);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#fef08a';
    ctx.lineWidth = 3;
    ctx.stroke();
    // Long fiery tail ribbons
    for (let t = -1; t <= 1; t++) {
      ctx.strokeStyle = t === 0 ? '#ef4444' : '#fde047';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(-12, t * 8);
      ctx.quadraticCurveTo(-65, t * 26 + Math.sin(el * 0.02 + t) * 14, -120, t * 18);
      ctx.stroke();
    }
    ctx.restore();

  // ============================================================================
  // 9) PHÁP · THIÊN HỎA LƯU TINH: Rotating Sky Arcane Seal Dropping 5 Descending Star Meteors
  // ============================================================================
  } else if (anim.theme === 'phap') {
    for (let m = 0; m < 5; m++) {
      const mp = Math.max(0, Math.min(1, (atkP - m * 0.11) / 0.45));
      if (mp <= 0) continue;
      const ox = (m - 2) * 56;
      const sx = anim.targetX + ox - 130 * (1 - mp);
      const sy = anim.targetY - 260 * (1 - mp);
      ctx.strokeStyle = 'rgba(168, 85, 247, 0.72)';
      ctx.lineWidth = 14 * (1 - mp * 0.3);
      ctx.beginPath();
      ctx.moveTo(sx - 55, sy - 95);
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
    }

  // ============================================================================
  // 10) HỌA · GIANG SƠN NHƯ HỌA: Live Sumi-e Brush Calligraphy & Ink-Gold Mountain Scroll
  // ============================================================================
  } else if (anim.theme === 'hoa') {
    // Ink-Gold Scroll Mountain silhouettes sweeping up across target zone
    const inkP = Math.min(1, atkP * 1.6);
    ctx.save();
    ctx.translate(anim.targetX, anim.targetY + 12);
    for (let p = -1; p <= 1; p++) {
      const h = (p === 0 ? 155 : 105) * inkP;
      ctx.fillStyle = 'rgba(9, 13, 24, 0.86)';
      ctx.strokeStyle = '#f5c451';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(p * 82 - 58, 0);
      ctx.lineTo(p * 82, -h);
      ctx.lineTo(p * 82 + 58, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
    // Sweeping Sumi-e ink brush circle
    ctx.strokeStyle = '#2dd4bf';
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.arc(0, -48, 125, -Math.PI, -Math.PI + Math.PI * 2 * inkP);
    ctx.stroke();
    ctx.restore();

  // ============================================================================
  // 11) CUNG · TINH HÀ TIỄN VŨ: Celestial Constellation Longbow & Rain of Star Arrows
  // ============================================================================
  } else if (anim.theme === 'cung') {
    ctx.save();
    ctx.translate(anim.casterX, anim.casterY - 24);
    ctx.rotate(anim.angle);
    ctx.strokeStyle = '#4ade80';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(-18, 0, 74, -1.25, 1.25);
    ctx.stroke();
    ctx.strokeStyle = '#fde047';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(5, -69);
    ctx.lineTo(-42 * Math.max(0, 1 - atkP * 2), 0);
    ctx.lineTo(5, 69);
    ctx.stroke();
    ctx.restore();

    for (let i = 0; i < 16; i++) {
      const sp = Math.max(0, Math.min(1, (atkP - (i / 16) * 0.45) / 0.38));
      if (sp <= 0) continue;
      const ox = Math.sin(i * 4.3) * 145;
      const sx = anim.targetX + ox - 180 * (1 - sp);
      const sy = anim.targetY - 240 * (1 - sp) + Math.cos(i * 3.1) * 55;
      ctx.strokeStyle = i % 2 === 0 ? '#4ade80' : '#fde047';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(sx - 38, sy - 46);
      ctx.lineTo(sx, sy);
      ctx.stroke();
    }

  // ============================================================================
  // 12) QUẠT · BÃO TÁP CUỒNG PHIẾN: Twin Jade Hurricane Spirals & Orbiting Boomerang Fans
  // ============================================================================
  } else if (anim.theme === 'quat') {
    ctx.save();
    ctx.translate(anim.targetX, anim.targetY);
    for (let ring = 0; ring < 5; ring++) {
      const yOff = -ring * 38;
      const rad = 52 + ring * 26;
      ctx.strokeStyle = ring % 2 === 0 ? '#06b6d4' : '#86efac';
      ctx.lineWidth = 4.5;
      ctx.beginPath();
      ctx.ellipse(0, yOff, rad, rad * 0.42, 0, el * 0.015 + ring, el * 0.015 + ring + Math.PI * 1.45);
      ctx.stroke();
    }
    for (let f = 0; f < 6; f++) {
      const a = el * 0.011 + (f * Math.PI * 2) / 6;
      const fx = Math.cos(a) * 135;
      const fy = Math.sin(a) * 76 - 24;
      ctx.save();
      ctx.translate(fx, fy);
      ctx.rotate(a);
      ctx.fillStyle = '#a5f3fc';
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, 22, -0.7, 0.7);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
    ctx.restore();

  // ============================================================================
  // 13) KIẾM · VẠN KIẾM QUY TÔNG: Spinning Golden Bagua Array + 28 Diving Spirit Swords
  // ============================================================================
  } else {
    const cx = anim.targetX;
    const cy = anim.targetY;
    ctx.save();
    ctx.translate(cx, cy - 165);
    ctx.scale(1, 0.45);
    ctx.rotate(el * 0.0045);
    ctx.strokeStyle = '#f5c451';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(0, 0, 195, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = '#72ffe0';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, 140, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    for (let i = 0; i < 24; i++) {
      const delay = (i / 24) * 0.42;
      const sp = Math.max(0, Math.min(1, (atkP - delay) / 0.42));
      if (sp <= 0) continue;
      const ringA = (i / 24) * Math.PI * 2;
      const sx = cx + Math.cos(ringA) * (45 + (i % 4) * 44);
      const sy = cy - 205 + Math.sin(ringA) * 50;
      const tx = cx + Math.cos(ringA + 0.5) * (18 + (i % 5) * 38);
      const ty = cy + Math.sin(ringA + 0.5) * (10 + (i % 4) * 24);
      const curX = sx + (tx - sx) * sp;
      const curY = sy + (ty - sy) * sp;
      ctx.save();
      ctx.translate(curX, curY);
      ctx.rotate(Math.atan2(ty - sy, tx - sx));
      ctx.strokeStyle = i % 2 === 0 ? 'rgba(114, 255, 224, 0.55)' : 'rgba(245, 196, 81, 0.55)';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(-56 * Math.min(1, sp * 2), 0);
      ctx.lineTo(14, 0);
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.moveTo(20, 0);
      ctx.lineTo(-12, -4);
      ctx.lineTo(-12, 4);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  }

  // Subtle Expanding Finisher Ring at Target (940..1450ms)
  if (el >= 940) {
    const ep = Math.min(1, (el - 940) / 520);
    const inv = Math.max(0, 1 - ep);
    ctx.save();
    ctx.translate(anim.targetX, anim.targetY);
    for (let r = 0; r < 2; r++) {
      const rp = Math.max(0, ep - r * 0.1);
      ctx.strokeStyle = r === 0 ? pal.sub : pal.core;
      ctx.lineWidth = (10 - r * 3) * inv + 1;
      ctx.globalAlpha = inv * 0.8;
      ctx.beginPath();
      ctx.ellipse(0, 0, 26 + rp * 260, (26 + rp * 260) * 0.58, 0, 0, Math.PI * 2);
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
  const el = now - anim.startedAt;
  if (el < 0 || el >= anim.durationMs) return;
  const pal = THEME_PALETTE[anim.theme];

  ctx.save();

  // Translucent Diagonal Slash Flash at impact moment (NEVER solid-fills screen so PvP stays 100% playable!)
  if (el >= 940 && el < 1035) {
    const flashP = (el - 940) / 95;
    ctx.fillStyle = pal.core;
    ctx.globalAlpha = 0.22 * (1 - flashP);
    ctx.fillRect(0, 0, viewW, viewH);
    ctx.globalAlpha = 0.82 * (1 - flashP * 0.5);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.moveTo(0, viewH * 0.78);
    ctx.lineTo(viewW, viewH * 0.22);
    ctx.stroke();
  }

  // Outer-edge Anime Speedlines (center circle kept crystal clear!)
  if (el < 1150) {
    const lineA = el < 880 ? 0.32 : Math.max(0, 0.32 * (1 - (el - 880) / 270));
    const cx = viewW * 0.5;
    const cy = viewH * 0.5;
    ctx.save();
    ctx.translate(cx, cy);
    for (let i = 0; i < 28; i++) {
      const a = (i / 28) * Math.PI * 2;
      const innerR = Math.min(viewW, viewH) * 0.44 + ((i * 29 + Math.floor(el * 0.5)) % 48);
      const outerR = Math.max(viewW, viewH) * 0.75;
      ctx.strokeStyle = i % 3 === 0 ? pal.sub : pal.glow;
      ctx.globalAlpha = lineA * (i % 2 === 0 ? 0.75 : 0.35);
      ctx.lineWidth = i % 4 === 0 ? 2.5 : 1.5;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * innerR, Math.sin(a) * innerR);
      ctx.lineTo(Math.cos(a) * outerR, Math.sin(a) * outerR);
      ctx.stroke();
    }
    ctx.restore();
  }

  // Slim Non-Intrusive Cinema Letterbox Bars (max 34px)
  const barIn = Math.min(1, el / 140);
  const barOut = el > 1180 ? Math.max(0, 1 - (el - 1180) / (anim.durationMs - 1180)) : 1;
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

  // Kinetic Calligraphic Skill Ribbon (positioned cleanly above bottom bars so HUD/players stay clear)
  if (el >= 40 && el < 1320) {
    const enterP = Math.min(1, (el - 40) / 140);
    const exitP = el > 1060 ? Math.min(1, (el - 1060) / 260) : 0;
    const ribbonA = (1 - exitP) * enterP;
    const slideX = (1 - enterP) * -100 + exitP * 120;
    const ry = barH + 14;

    ctx.save();
    ctx.globalAlpha = ribbonA;
    ctx.translate(slideX + 12, ry);
    const rw = Math.min(430, viewW * 0.72);
    ctx.fillStyle = 'rgba(7, 4, 15, 0.86)';
    ctx.beginPath();
    ctx.moveTo(12, 0);
    ctx.lineTo(rw, 0);
    ctx.lineTo(rw - 20, 40);
    ctx.lineTo(0, 40);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = borderCol;
    ctx.fillRect(10, 0, rw - 10, 2.5);
    ctx.fillRect(8, 0, 4, 40);

    ctx.font = 'bold 10px monospace';
    ctx.fillStyle = anim.isOpponent ? '#ff7597' : pal.sub;
    ctx.textAlign = 'left';
    ctx.fillText(
      `${anim.isOpponent ? 'ĐỐI THỦ · ' : ''}${pal.tag} · ${anim.casterName.toUpperCase()}`,
      20,
      14
    );

    ctx.font = '900 18px monospace';
    ctx.fillStyle = '#ffffff';
    ctx.shadowColor = pal.core;
    ctx.shadowBlur = 10;
    ctx.fillText(`${anim.skillName.toUpperCase()}!!`, 20, 34);
    ctx.restore();
  }

  ctx.restore();
}
