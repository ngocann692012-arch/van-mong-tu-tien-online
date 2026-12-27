// Pure Real-Time 60fps PvP Ultimate Super-Move Animation Engine
// Zero static AI images — 100% live game-canvas choreography inspired by Guilty Gear / DFO / Street Fighter / Jujutsu Shenanigans:
// Stage 1 (0..260ms): Domain Blackout + Dynamic Camera Snap-Zoom & Dutch Tilt + Caster Super-Flash Ring
// Stage 2 (260..940ms): Unique 60fps Multi-Element Procedural Animation per Skin/Weapon (24-seg coiling Dragons, 28 diving Swords, Roaring Laser, Opening Blood Eye, Neon Stage Equalizer)
// Stage 3 (940..1080ms): True 2-Frame High-Contrast B&W Anime Impact Frames + Hitstop Freeze + RGB Split
// Stage 4 (1080..1580ms): Cataclysmic Shockwave Finisher + Debris Burst + Camera Ease-Back

export type PvpSuperTheme =
  | 'vuonglam'
  | 'huyetnhan'
  | 'thanhhuyen'
  | 'ultraman'
  | 'band'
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
  if (skinId === 'special_vuonglam' || vfxKind === 'vl_huyet_long') return 'vuonglam';
  if (skinId === 'special_huyetnhan' || vfxKind === 'than_long') return 'huyetnhan';
  if (skinId === 'special_thanhhuyen' || vfxKind === 'ngoclong_ulti') return 'thanhhuyen';
  if (skinId === 'special_ultraman' || vfxKind === 'ultraman_beam') return 'ultraman';
  if (
    skinId === 'admin_yui' ||
    skinId === 'special_mio' ||
    vfxKind === 'guitar_encore' ||
    vfxKind === 'mio_amp_drop'
  ) {
    return 'band';
  }
  return 'xianxia';
}

const THEME_PALETTE: Record<
  PvpSuperTheme,
  { core: string; glow: string; dark: string; sub: string; tag: string }
> = {
  vuonglam: {
    core: '#ff1744',
    glow: '#ff5252',
    dark: '#220309',
    sub: '#ffd166',
    tag: 'CỔ THẦN HUYẾT ĐẠO',
  },
  huyetnhan: {
    core: '#e11d48',
    glow: '#fb7185',
    dark: '#1c030a',
    sub: '#f59e0b',
    tag: 'HUYẾT NHÃN NHÃN GIỚI',
  },
  thanhhuyen: {
    core: '#14b8a6',
    glow: '#5eead4',
    dark: '#041d22',
    sub: '#ddd6fe',
    tag: 'CỬU THIÊN THANH LONG',
  },
  ultraman: {
    core: '#38bdf8',
    glow: '#e0f2fe',
    dark: '#041226',
    sub: '#ef4444',
    tag: 'SPACIUM OVERDRIVE',
  },
  band: {
    core: '#ec4899',
    glow: '#f472b6',
    dark: '#1f061d',
    sub: '#facc15',
    tag: 'LIVE STAGE ENCORE',
  },
  xianxia: {
    core: '#38bdf8',
    glow: '#72ffe0',
    dark: '#061126',
    sub: '#f5c451',
    tag: 'ĐẠI ĐẠO TUYỆT KỸ',
  },
};

/** Compute real-time cinematic camera zoom, Dutch tilt, tracking target, and Hitstop freeze */
export function getPvpSuperCameraMod(anim: PvpSuperAnimState | null, now: number): PvpSuperCameraMod | null {
  if (!anim) return null;
  const el = now - anim.startedAt;
  if (el < 0 || el >= anim.durationMs) return null;

  let zoomMult = 1;
  let tiltRad = 0;
  let focusBlend = 0;
  let shakeAmp = 0;
  let inHitstop = false;

  if (el < 260) {
    // Stage 1: Aggressive Snap-Zoom onto caster + Dutch Tilt windup
    const p = el / 260;
    const easeOut = 1 - (1 - p) * (1 - p) * (1 - p);
    zoomMult = 1 + easeOut * 0.34;
    tiltRad = -0.055 * easeOut;
    focusBlend = easeOut * 0.78;
    shakeAmp = 4 * easeOut;
  } else if (el < 940) {
    // Stage 2: Track along the animated attack path from caster toward target
    const p = (el - 260) / 680;
    zoomMult = 1.34 - p * 0.14;
    tiltRad = -0.055 + p * 0.085;
    focusBlend = 0.78;
    shakeAmp = 5 + p * 7;
  } else if (el < 1080) {
    // Stage 3: HITSTOP + Peak Impact Punch Zoom!
    inHitstop = el < 1030;
    zoomMult = 1.28;
    tiltRad = 0.04;
    focusBlend = 0.72;
    shakeAmp = 22;
  } else {
    // Stage 4: Shockwave Fallout + Smooth Ease-Back to 1.0x
    const p = (el - 1080) / (anim.durationMs - 1080);
    const ease = 1 - p * p;
    zoomMult = 1 + 0.22 * ease;
    tiltRad = 0.04 * ease;
    focusBlend = 0.72 * ease;
    shakeAmp = 16 * ease;
  }

  const trackP = el < 260 ? 0 : Math.min(1, (el - 260) / 720);
  const focusX = anim.casterX + (anim.targetX - anim.casterX) * trackP * 0.55;
  const focusY = anim.casterY + (anim.targetY - anim.casterY) * trackP * 0.55;

  return { zoomMult, tiltRad, focusX, focusY, focusBlend, shakeAmp, inHitstop };
}

/** Draw world-space Domain Dimming + 60fps Animated Super-Move Entities (Dragons, Swords, Laser, Eye, Stage) */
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

  // 1) World-space Domain Darkening (isolates caster & super-move lighting like Guilty Gear / DFO!)
  let dimAlpha = 0;
  if (el < 200) dimAlpha = (el / 200) * 0.62;
  else if (el < 1120) dimAlpha = 0.62;
  else dimAlpha = Math.max(0, 0.62 * (1 - (el - 1120) / (anim.durationMs - 1120)));

  ctx.save();
  ctx.fillStyle = pal.dark;
  ctx.globalAlpha = dimAlpha;
  ctx.fillRect(camX - viewW, camY - viewH, viewW * 3, viewH * 3);
  ctx.restore();

  // 2) Stage 1 Super-Flash Ring & Rotating Domain Magic Circle under Caster
  if (el < 1250) {
    const ringFade = el < 950 ? 1 : Math.max(0, 1 - (el - 950) / 300);
    const expand = Math.min(1, el / 260);
    const radius = 55 + expand * 185;
    ctx.save();
    ctx.translate(anim.casterX, anim.casterY);
    ctx.globalAlpha = ringFade * 0.9;
    ctx.strokeStyle = pal.core;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.ellipse(0, 8, radius, radius * 0.52, 0, 0, Math.PI * 2);
    ctx.stroke();

    // Inner spinning rune octagon
    ctx.save();
    ctx.scale(1, 0.52);
    ctx.rotate(el * 0.0045);
    ctx.strokeStyle = pal.sub;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const rx = Math.cos(a) * radius * 0.78;
      const ry = Math.sin(a) * radius * 0.78;
      if (i === 0) ctx.moveTo(rx, ry);
      else ctx.lineTo(rx, ry);
    }
    ctx.closePath();
    ctx.stroke();
    ctx.restore();

    // Initial Super-Flash Starburst on Caster (0..280ms)
    if (el < 280) {
      const sp = el / 280;
      const starR = 24 + sp * 210;
      ctx.globalAlpha = (1 - sp) * 0.95;
      ctx.fillStyle = '#ffffff';
      for (let i = 0; i < 4; i++) {
        ctx.save();
        ctx.rotate((i * Math.PI) / 4 + sp * 0.4);
        ctx.beginPath();
        ctx.ellipse(0, -18, starR, 6 * (1 - sp) + 1.5, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }
    ctx.restore();
  }

  // 3) Stage 2..4 UNIQUE 60FPS ANIMATED CHOREOGRAPHY PER SKIN / WEAPON!
  const atkP = Math.max(0, Math.min(1, (el - 180) / 860));
  const fadeOut = el > 1120 ? Math.max(0, 1 - (el - 1120) / (anim.durationMs - 1120)) : 1;
  if (el < 160) return;

  ctx.save();
  ctx.globalAlpha = fadeOut;

  if (anim.theme === 'vuonglam' || anim.theme === 'huyetnhan' || anim.theme === 'thanhhuyen') {
    // 24-SEGMENT ARTICULATED COILING EASTERN DRAGON + SIGNATURE DOMAIN FX!
    if (anim.theme === 'huyetnhan') {
      // Opening Giant Blood Domain Eye right above the arena!
      const eyeOpen = Math.min(1, atkP * 2.2);
      const ex = anim.casterX + (anim.targetX - anim.casterX) * 0.35;
      const ey = anim.casterY - 120;
      ctx.save();
      ctx.translate(ex, ey);
      ctx.fillStyle = 'rgba(130, 8, 28, 0.72)';
      ctx.strokeStyle = '#ff2a55';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(-165, 0);
      ctx.quadraticCurveTo(0, -95 * eyeOpen, 165, 0);
      ctx.quadraticCurveTo(0, 95 * eyeOpen, -165, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Rotating iris & glowing slit pupil
      ctx.fillStyle = '#ff1744';
      ctx.beginPath();
      ctx.arc(0, 0, 44 * eyeOpen, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#090205';
      ctx.beginPath();
      ctx.ellipse(0, 0, 11 * eyeOpen, 38 * eyeOpen, 0, 0, Math.PI * 2);
      ctx.fill();
      // Orbiting flying glowing mahjong/talisman tiles!
      for (let i = 0; i < 8; i++) {
        const a = el * 0.006 + (i * Math.PI * 2) / 8;
        const tx = Math.cos(a) * (120 + Math.sin(el * 0.01 + i) * 28);
        const ty = Math.sin(a) * 62;
        ctx.save();
        ctx.translate(tx, ty);
        ctx.rotate(a);
        ctx.fillStyle = '#fff5e4';
        ctx.fillRect(-7, -10, 14, 20);
        ctx.strokeStyle = '#e11d48';
        ctx.lineWidth = 2;
        ctx.strokeRect(-7, -10, 14, 20);
        ctx.fillStyle = '#e11d48';
        ctx.fillRect(-3, -4, 6, 8);
        ctx.restore();
      }
      ctx.restore();
    } else if (anim.theme === 'vuonglam') {
      // Rotating Ancient Golden Celestial Halo behind Vương Lâm + Blood Lightning Web
      ctx.save();
      ctx.translate(anim.casterX, anim.casterY - 26);
      ctx.rotate(el * 0.005);
      ctx.strokeStyle = '#ffd166';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(0, 0, 74, 0, Math.PI * 2);
      ctx.stroke();
      for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI) / 4;
        ctx.fillStyle = '#ffd166';
        ctx.beginPath();
        ctx.arc(Math.cos(a) * 74, Math.sin(a) * 74, 5, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    } else {
      // Thanh Huyền: Swirling Jade Lotus Petals & Ring Arrays
      for (let i = 0; i < 16; i++) {
        const a = el * 0.005 + (i * Math.PI * 2) / 16;
        const r = 60 + atkP * 260 + (i % 3) * 35;
        const px = anim.casterX + Math.cos(a) * r;
        const py = anim.casterY + Math.sin(a) * r * 0.6;
        ctx.save();
        ctx.translate(px, py);
        ctx.rotate(a + 0.8);
        ctx.fillStyle = i % 2 === 0 ? '#5eead4' : '#ddd6fe';
        ctx.beginPath();
        ctx.ellipse(0, 0, 11, 4.5, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }

    // Draw the 24-segment articulated coiling Spirit Dragon surging from caster across target!
    const distTotal = Math.max(360, Math.hypot(anim.targetX - anim.casterX, anim.targetY - anim.casterY) + 220);
    const headDist = -60 + atkP * (distTotal + 160);
    const cosA = Math.cos(anim.angle);
    const sinA = Math.sin(anim.angle);
    const perpX = -sinA;
    const perpY = cosA;

    const segs = 24;
    const pts: { x: number; y: number; r: number }[] = [];
    for (let s = segs - 1; s >= 0; s--) {
      const d = headDist - s * 19;
      const wave = Math.sin(d * 0.022 - el * 0.016) * (36 + s * 1.1);
      const px = anim.casterX + cosA * d + perpX * wave;
      const py = anim.casterY - 22 + sinA * d + perpY * wave;
      const radius = Math.max(5, (1 - s / segs) * 28 + 4);
      pts.push({ x: px, y: py, r: radius });
    }

    // Outer fiery aura spine
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = pal.core;
    ctx.lineWidth = 44;
    ctx.globalAlpha = fadeOut * 0.32;
    ctx.beginPath();
    pts.forEach((p, idx) => (idx === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
    ctx.stroke();

    // Articulated dragon scales body
    ctx.globalAlpha = fadeOut * 0.96;
    for (let i = 0; i < pts.length; i++) {
      const p = pts[i];
      ctx.fillStyle = i % 2 === 0 ? pal.core : pal.glow;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#120309';
      ctx.lineWidth = 2;
      ctx.stroke();
      // Dorsal glowing fin spikes
      if (i > 2 && i < pts.length - 1 && i % 2 === 0) {
        ctx.fillStyle = pal.sub;
        ctx.beginPath();
        ctx.arc(p.x + perpX * (p.r + 4), p.y + perpY * (p.r + 4), 4.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Fierce Animated Dragon Head (Horns, Snapping Jaw, Glowing Eyes, Whiskers)
    const head = pts[pts.length - 1];
    const neck = pts[pts.length - 2] || head;
    const headAng = Math.atan2(head.y - neck.y, head.x - neck.x);
    ctx.save();
    ctx.translate(head.x, head.y);
    ctx.rotate(headAng);
    // Horns
    ctx.strokeStyle = pal.sub;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(-6, -14);
    ctx.lineTo(-34, -36);
    ctx.moveTo(-6, 14);
    ctx.lineTo(-34, 36);
    ctx.stroke();
    // Upper snout & lower snapping jaw
    const jawOpen = 0.25 + Math.abs(Math.sin(el * 0.025)) * 0.35;
    ctx.fillStyle = pal.core;
    ctx.beginPath();
    ctx.moveTo(-18, -22);
    ctx.lineTo(36, -10);
    ctx.lineTo(24, 2);
    ctx.lineTo(-18, 4);
    ctx.closePath();
    ctx.fill();
    ctx.save();
    ctx.rotate(jawOpen);
    ctx.beginPath();
    ctx.moveTo(-14, 4);
    ctx.lineTo(30, 8);
    ctx.lineTo(20, 18);
    ctx.lineTo(-14, 14);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    // Blazing eyes + white fangs
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(6, -10, 5.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = pal.sub;
    ctx.beginPath();
    ctx.arc(8, -10, 3, 0, Math.PI * 2);
    ctx.fill();
    // Flowing glowing whiskers
    ctx.strokeStyle = pal.glow;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(22, -8);
    ctx.quadraticCurveTo(4, -34, -26, -24 + Math.sin(el * 0.03) * 10);
    ctx.moveTo(22, 8);
    ctx.quadraticCurveTo(4, 34, -26, 24 - Math.sin(el * 0.03) * 10);
    ctx.stroke();
    ctx.restore();

    // Jagged lightning arcs leaping along dragon body
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2.5;
    for (let b = 0; b < 5; b++) {
      const pi = Math.floor(((b * 5 + Math.floor(el / 35)) % (pts.length - 2)) + 1);
      const aPt = pts[pi];
      ctx.beginPath();
      ctx.moveTo(aPt.x, aPt.y);
      ctx.lineTo(aPt.x + (Math.random() - 0.5) * 90, aPt.y + (Math.random() - 0.5) * 90);
      ctx.lineTo(aPt.x + (Math.random() - 0.5) * 140, aPt.y + (Math.random() - 0.5) * 140);
      ctx.stroke();
    }
  } else if (anim.theme === 'ultraman') {
    // SPACIUM BEAM: Converging Charge Orbs -> Colossal Multi-Layer Plasma Cannon + Shockwave Rings!
    const beamLen = Math.min(1, atkP * 2.1) * 860;
    const beamWidth = (36 + Math.sin(el * 0.09) * 10) * (el > 1060 ? fadeOut : 1);
    ctx.save();
    ctx.translate(anim.casterX, anim.casterY - 22);
    ctx.rotate(anim.angle);

    // Outer plasma glow
    const grad = ctx.createLinearGradient(0, -beamWidth * 1.4, 0, beamWidth * 1.4);
    grad.addColorStop(0, 'rgba(56, 189, 248, 0)');
    grad.addColorStop(0.25, 'rgba(56, 189, 248, 0.85)');
    grad.addColorStop(0.5, '#ffffff');
    grad.addColorStop(0.75, 'rgba(56, 189, 248, 0.85)');
    grad.addColorStop(1, 'rgba(56, 189, 248, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(14, -beamWidth * 1.4, beamLen, beamWidth * 2.8);

    // Core beam
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(14, -beamWidth * 0.42, beamLen, beamWidth * 0.84);

    // Racing concentric shockwave rings firing down the beam!
    for (let r = 0; r < 6; r++) {
      const rx = ((el * 1.4 + r * 150) % Math.max(120, beamLen)) + 20;
      ctx.strokeStyle = r % 2 === 0 ? '#7dd3fc' : '#ffffff';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.ellipse(rx, 0, 14, beamWidth * 1.45, 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Crackling plasma bolts wrapping the beam
    ctx.strokeStyle = '#e0f2fe';
    ctx.lineWidth = 2.5;
    for (let s = 0; s < 3; s++) {
      ctx.beginPath();
      ctx.moveTo(16, 0);
      for (let x = 40; x <= beamLen; x += 65) {
        ctx.lineTo(x, (Math.random() - 0.5) * beamWidth * 2.4);
      }
      ctx.stroke();
    }
    ctx.restore();
  } else if (anim.theme === 'band') {
    // ROCK CONCERT ENCORE: Sweeping Stage Spotlights + Pulsing Equalizer Rings + Flying Neon Notes!
    ctx.save();
    ctx.translate(anim.casterX, anim.casterY - 12);
    // Sweeping concert beams
    for (let i = -2; i <= 2; i++) {
      const ang = -Math.PI / 2 + i * 0.38 + Math.sin(el * 0.008 + i) * 0.25;
      ctx.save();
      ctx.rotate(ang);
      ctx.fillStyle = i % 2 === 0 ? 'rgba(244, 63, 142, 0.28)' : 'rgba(250, 204, 21, 0.24)';
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(-42, -520);
      ctx.lineTo(42, -520);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
    // 32-bar animated radial neon equalizer ring!
    const eqR = 75 + atkP * 250;
    for (let i = 0; i < 32; i++) {
      const a = (i / 32) * Math.PI * 2 + el * 0.003;
      const barH = 18 + Math.abs(Math.sin(el * 0.025 + i * 0.7)) * 68;
      ctx.strokeStyle = i % 3 === 0 ? '#facc15' : i % 2 === 0 ? '#f43f8e' : '#38bdf8';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * eqR, Math.sin(a) * eqR * 0.62);
      ctx.lineTo(Math.cos(a) * (eqR + barH), Math.sin(a) * (eqR + barH) * 0.62);
      ctx.stroke();
    }
    // Flying glowing musical notes & stars
    for (let n = 0; n < 14; n++) {
      const a = (n / 14) * Math.PI * 2 + el * 0.004;
      const r = 45 + atkP * 340 + (n % 3) * 40;
      const nx = Math.cos(a) * r;
      const ny = Math.sin(a) * r * 0.65 - 16;
      ctx.fillStyle = n % 2 === 0 ? '#facc15' : '#f472b6';
      ctx.beginPath();
      ctx.ellipse(nx, ny, 7, 5, -0.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillRect(nx + 5, ny - 22, 3, 22);
      ctx.fillRect(nx + 5, ny - 22, 11, 5);
    }
    ctx.restore();
  } else {
    // VẠN KIẾM QUY TÔNG: Giant Spinning Golden Bagua Sky Array + 28 Individually Animated Diving Spirit Swords!
    const cx = anim.targetX;
    const cy = anim.targetY;
    // Giant spinning Bagua array hovering in sky
    ctx.save();
    ctx.translate(cx, cy - 175);
    ctx.scale(1, 0.45);
    ctx.rotate(el * 0.004);
    ctx.strokeStyle = '#f5c451';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(0, 0, 210, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = '#72ffe0';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, 150, 0, Math.PI * 2);
    ctx.stroke();
    // 8 Bagua trigram dashes
    for (let t = 0; t < 8; t++) {
      ctx.save();
      ctx.rotate((t * Math.PI) / 4);
      ctx.fillStyle = '#ffe28a';
      ctx.fillRect(-18, -190, 36, 6);
      ctx.fillRect(-18, -178, 15, 6);
      ctx.fillRect(3, -178, 15, 6);
      ctx.fillRect(-18, -166, 36, 6);
      ctx.restore();
    }
    ctx.restore();

    // 28 Individually animated glowing spirit swords diving from the sky array into the battlefield!
    for (let i = 0; i < 28; i++) {
      const delay = (i / 28) * 0.45;
      const sp = Math.max(0, Math.min(1, (atkP - delay) / 0.42));
      if (sp <= 0) continue;
      const ringA = (i / 28) * Math.PI * 2;
      const sx = cx + Math.cos(ringA) * (50 + (i % 4) * 48);
      const sy = cy - 220 + Math.sin(ringA) * 55;
      const tx = cx + Math.cos(ringA + 0.5) * (20 + (i % 5) * 42);
      const ty = cy + Math.sin(ringA + 0.5) * (12 + (i % 4) * 28);
      const curX = sx + (tx - sx) * sp;
      const curY = sy + (ty - sy) * sp;
      const ang = Math.atan2(ty - sy, tx - sx);

      ctx.save();
      ctx.translate(curX, curY);
      ctx.rotate(ang);
      // Glowing blade trail
      ctx.strokeStyle = i % 2 === 0 ? 'rgba(114, 255, 224, 0.55)' : 'rgba(245, 196, 81, 0.55)';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(-65 * Math.min(1, sp * 2), 0);
      ctx.lineTo(14, 0);
      ctx.stroke();
      // Razor sword silhouette
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.moveTo(22, 0);
      ctx.lineTo(-14, -4.5);
      ctx.lineTo(-14, 4.5);
      ctx.closePath();
      ctx.fill();
      // Golden hilt
      ctx.fillStyle = '#f5c451';
      ctx.fillRect(-17, -9, 4, 18);
      ctx.restore();
    }
  }

  // 4) Stage 4 Cataclysmic Multi-Ring Shockwave Explosion at Target (960..1580ms)
  if (el >= 940) {
    const ep = Math.min(1, (el - 940) / 580);
    const inv = Math.max(0, 1 - ep);
    ctx.save();
    ctx.translate(anim.targetX, anim.targetY);
    for (let r = 0; r < 3; r++) {
      const rp = Math.max(0, ep - r * 0.08);
      ctx.strokeStyle = r === 0 ? '#ffffff' : r === 1 ? pal.sub : pal.core;
      ctx.lineWidth = (14 - r * 3) * inv + 1;
      ctx.globalAlpha = inv * 0.9;
      ctx.beginPath();
      ctx.ellipse(0, 0, 28 + rp * 340, (28 + rp * 340) * 0.58, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  ctx.restore();
}

/** Draw Screen-Space Cinema Letterbox, Anime Impact Frames (B&W + Accent Invert!), Speedlines & Animated Skill Banner */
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

  // 1) TRUE ANIME IMPACT FRAMES (Stage 3: 940..1045ms — Iconic B&W + Accent High-Contrast Slash Flash!)
  if (el >= 940 && el < 1045) {
    const isFrame1 = el < 992;
    ctx.fillStyle = isFrame1 ? '#050507' : pal.core;
    ctx.globalAlpha = isFrame1 ? 0.88 : 0.72;
    ctx.fillRect(0, 0, viewW, viewH);

    // Stark white/black jagged anime impact star-burst lines!
    ctx.globalAlpha = 1;
    const cx = viewW * 0.5;
    const cy = viewH * 0.48;
    ctx.fillStyle = isFrame1 ? '#ffffff' : '#050507';
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2 + (isFrame1 ? 0 : 0.14);
      const inner = 50 + (i % 3) * 35;
      const outer = Math.max(viewW, viewH) * 0.9;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * inner, cy + Math.sin(a) * inner);
      ctx.lineTo(cx + Math.cos(a - 0.045) * outer, cy + Math.sin(a - 0.045) * outer);
      ctx.lineTo(cx + Math.cos(a + 0.045) * outer, cy + Math.sin(a + 0.045) * outer);
      ctx.closePath();
      ctx.fill();
    }
    // Giant diagonal graphic katana/energy impact tear across screen
    ctx.strokeStyle = isFrame1 ? pal.sub : '#ffffff';
    ctx.lineWidth = 22;
    ctx.beginPath();
    ctx.moveTo(0, viewH * 0.82);
    ctx.lineTo(viewW, viewH * 0.18);
    ctx.stroke();
    ctx.restore();
    return;
  }

  // 2) Radial High-Speed Manga Action Lines around edges (0..1200ms)
  if (el < 1220) {
    const lineA = el < 920 ? 0.45 : Math.max(0, 0.45 * (1 - (el - 920) / 300));
    const cx = viewW * 0.5;
    const cy = viewH * 0.5;
    ctx.save();
    ctx.translate(cx, cy);
    for (let i = 0; i < 36; i++) {
      const a = (i / 36) * Math.PI * 2 + Math.sin(el * 0.02 + i) * 0.02;
      const innerR = Math.min(viewW, viewH) * 0.34 + ((i * 37 + Math.floor(el * 0.6)) % 70);
      const outerR = Math.max(viewW, viewH) * 0.78;
      ctx.strokeStyle = i % 3 === 0 ? pal.sub : pal.glow;
      ctx.globalAlpha = lineA * (i % 2 === 0 ? 0.8 : 0.4);
      ctx.lineWidth = i % 4 === 0 ? 3 : 1.5;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * innerR, Math.sin(a) * innerR);
      ctx.lineTo(Math.cos(a) * outerR, Math.sin(a) * outerR);
      ctx.stroke();
    }
    ctx.restore();
  }

  // 3) Smooth Animated Cinema Letterbox Bars (Top & Bottom)
  const barIn = Math.min(1, el / 160);
  const barOut = el > 1220 ? Math.max(0, 1 - (el - 1220) / (anim.durationMs - 1220)) : 1;
  const barH = Math.round(Math.min(54, viewH * 0.095) * barIn * barOut);
  const borderCol = anim.isOpponent ? '#ff2454' : pal.core;
  if (barH > 1) {
    ctx.fillStyle = '#040208';
    ctx.fillRect(0, 0, viewW, barH);
    ctx.fillRect(0, viewH - barH, viewW, barH);
    ctx.fillStyle = borderCol;
    ctx.fillRect(0, barH - 2, viewW, 2);
    ctx.fillRect(0, viewH - barH, viewW, 2);
  }

  // 4) Dynamic Kinetic Calligraphic Skill Ribbon (NO static image — pure animated slashing energy banner!)
  if (el >= 60 && el < 1340) {
    const enterP = Math.min(1, (el - 60) / 140);
    const exitP = el > 1080 ? Math.min(1, (el - 1080) / 260) : 0;
    const ribbonA = (1 - exitP) * enterP;
    const slideX = (1 - enterP) * -120 + exitP * 140;
    const ry = viewH - barH - 56;

    ctx.save();
    ctx.globalAlpha = ribbonA;
    ctx.translate(slideX, ry);

    // Slanted dark kinetic ribbon background
    const rw = Math.min(540, viewW * 0.82);
    ctx.fillStyle = 'rgba(7, 4, 15, 0.88)';
    ctx.beginPath();
    ctx.moveTo(16, 0);
    ctx.lineTo(rw, 0);
    ctx.lineTo(rw - 26, 46);
    ctx.lineTo(0, 46);
    ctx.closePath();
    ctx.fill();

    // Accent glowing top/left edge
    ctx.fillStyle = borderCol;
    ctx.fillRect(14, 0, rw - 14, 3);
    ctx.fillRect(12, 0, 5, 46);

    // Sub-tag
    ctx.font = 'bold 11px monospace';
    ctx.fillStyle = anim.isOpponent ? '#ff7597' : pal.sub;
    ctx.textAlign = 'left';
    ctx.fillText(
      `${anim.isOpponent ? 'ĐỐI THỦ TUNG TUYỆT KỸ' : pal.tag} · ${anim.casterName.toUpperCase()}`,
      26,
      16
    );

    // Bold Ultimate Skill Title
    ctx.font = '900 22px monospace';
    ctx.fillStyle = '#ffffff';
    ctx.shadowColor = pal.core;
    ctx.shadowBlur = 14;
    ctx.fillText(`${anim.skillName.toUpperCase()}!!`, 26, 39);
    ctx.restore();
  }

  ctx.restore();
}
