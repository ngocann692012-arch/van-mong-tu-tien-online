// Crisp Pixel-Art Body-Horror Renderer for The Backrooms Level 0 — "Hắc Nịch Thể (The Hollow)"
// Renders handcrafted 96x96 pixel sprite sheet (/assets/sprites/hollow_boss_sheet.png?v=1)
// at razor-sharp 2x integer pixel scale (192x192 world px), transitioning seamlessly from
// Disguised Cultivator NPC -> 4-Stage Torso Split & Emergence -> Towering Hunched Drowned Horror!

import type { HollowEntityState } from '../../../shared/backroomsEntityEngine';

export const HOLLOW_SPRITE_URL = '/assets/sprites/hollow_boss_sheet.png?v=1';

let cachedHollowSheet: HTMLImageElement | null = null;
let startedHollowLoad = false;

function getHollowSpriteSheet(passed?: HTMLImageElement | null): HTMLImageElement | null {
  if (passed && passed.complete && passed.naturalWidth > 0) return passed;
  if (!startedHollowLoad && typeof Image !== 'undefined') {
    startedHollowLoad = true;
    const img = new Image();
    img.src = HOLLOW_SPRITE_URL;
    cachedHollowSheet = img;
  }
  if (cachedHollowSheet && cachedHollowSheet.complete && cachedHollowSheet.naturalWidth > 0) {
    return cachedHollowSheet;
  }
  return null;
}

/** Draw pixel-art trapped Sect cultivator NPC (disguise before rupture) */
function drawDisguisedNpc(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  tSec: number,
  shakeX = 0,
  shakeY = 0,
  neckSnap = false,
  slimeOoze = 0,
  splitGap = 0
) {
  ctx.save();
  ctx.translate(Math.round(x + shakeX), Math.round(y + shakeY));
  ctx.imageSmoothingEnabled = false;

  // Ground shadow
  ctx.fillStyle = 'rgba(0, 0, 0, 0.42)';
  ctx.beginPath();
  ctx.ellipse(0, 12, 16 + splitGap * 0.45, 7, 0, 0, Math.PI * 2);
  ctx.fill();

  const breath = Math.round(Math.sin(tSec * 5.2) * 1.2);

  if (splitGap > 1) {
    // VISCERAL VERTICAL TORSO SPLIT: Blood-dark meaty cavity widening while two robe halves peel outward!
    ctx.fillStyle = '#45030b';
    ctx.fillRect(-splitGap, -28, splitGap * 2, 38);
    ctx.fillStyle = '#8f0a1b';
    ctx.fillRect(-splitGap + 2, -26, Math.max(2, splitGap * 2 - 4), 32);
    // Exposed pixel ribs along torn inner cavity
    ctx.fillStyle = '#e5d4c0';
    for (let r = -22; r <= -4; r += 5) {
      ctx.fillRect(-splitGap, r, 5, 2);
      ctx.fillRect(splitGap - 5, r, 5, 2);
    }
    // Left half peeling left
    ctx.save();
    ctx.translate(-splitGap - 4, 0);
    ctx.rotate(-Math.min(0.95, splitGap * 0.045));
    ctx.fillStyle = '#294066';
    ctx.fillRect(-10, -24, 10, 32);
    ctx.fillStyle = '#6086ba';
    ctx.fillRect(-8, -22, 6, 28);
    ctx.fillStyle = '#f2d2b6';
    ctx.fillRect(-6, -34, 6, 10);
    ctx.restore();

    // Right half peeling right
    ctx.save();
    ctx.translate(splitGap + 4, 0);
    ctx.rotate(Math.min(0.95, splitGap * 0.045));
    ctx.fillStyle = '#294066';
    ctx.fillRect(0, -24, 10, 32);
    ctx.fillStyle = '#6086ba';
    ctx.fillRect(2, -22, 6, 28);
    ctx.fillStyle = '#f2d2b6';
    ctx.fillRect(0, -34, 6, 10);
    ctx.restore();

    // Pitch-black gnarled silhouette pushing out from split torso!
    ctx.fillStyle = '#060609';
    ctx.fillRect(-Math.min(13, splitGap * 0.8), -26, Math.min(26, splitGap * 1.6), 28);
    ctx.fillStyle = '#384359';
    ctx.fillRect(-Math.min(7, splitGap * 0.45), -22, 4, 14);
    ctx.fillStyle = '#ffffff';
    if (splitGap > 9) {
      ctx.fillRect(-4, -18, 2, 2);
      ctx.fillRect(3, -18, 2, 2);
    }
    ctx.restore();
    return;
  }

  // Normal injured crouching Sect cultivator silhouette
  ctx.fillStyle = '#181e2c';
  ctx.fillRect(-8, 2, 6, 10);
  ctx.fillRect(2, 2, 6, 10);

  ctx.fillStyle = '#1d2d4a';
  ctx.fillRect(-12, -18 + breath, 24, 22);
  ctx.fillStyle = '#335280';
  ctx.fillRect(-9, -16 + breath, 18, 18);
  ctx.fillStyle = '#d4b464';
  ctx.fillRect(-10, -4 + breath, 20, 3);
  ctx.fillStyle = '#d7e2f2';
  ctx.fillRect(-4, -17 + breath, 8, 5);

  ctx.fillStyle = '#284369';
  ctx.fillRect(-14, -14 + breath, 5, 13);
  ctx.fillRect(9, -14 + breath, 5, 13);
  ctx.fillStyle = '#f0cfb2';
  ctx.fillRect(-13, -2 + breath, 4, 4);
  ctx.fillRect(9, -2 + breath, 4, 4);

  ctx.save();
  ctx.translate(0, -20 + breath);
  if (neckSnap) ctx.rotate(0.95);
  ctx.fillStyle = '#151824';
  ctx.fillRect(-9, -15, 18, 13);
  ctx.fillStyle = '#f0cfb2';
  ctx.fillRect(-6, -11, 12, 10);
  ctx.fillStyle = slimeOoze > 0.2 ? '#050507' : '#1a1d2b';
  ctx.fillRect(-4, -8, 2, 2);
  ctx.fillRect(2, -8, 2, 2);
  if (slimeOoze > 0) {
    ctx.fillStyle = '#060608';
    const dripLen = Math.round(slimeOoze * 16);
    ctx.fillRect(-4, -6, 2, dripLen);
    ctx.fillRect(2, -6, 2, dripLen);
    ctx.fillRect(-3, -3, 6, Math.round(2 + slimeOoze * 6));
    ctx.fillStyle = '#3a4252';
    ctx.fillRect(-3, -5, 1, Math.max(1, dripLen - 3));
  }
  ctx.restore();

  ctx.restore();
}

/** Draw the torn hollow NPC shell left collapsed on the damp yellow carpet */
function drawTornCorpseShell(ctx: CanvasRenderingContext2D, x: number, y: number) {
  ctx.save();
  ctx.translate(Math.round(x), Math.round(y));
  ctx.imageSmoothingEnabled = false;
  ctx.fillStyle = 'rgba(78, 6, 16, 0.78)';
  ctx.beginPath();
  ctx.ellipse(0, 6, 42, 20, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(5, 5, 8, 0.88)';
  ctx.beginPath();
  ctx.ellipse(0, 4, 28, 13, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#253959';
  ctx.fillRect(-30, -4, 15, 12);
  ctx.fillRect(15, -2, 16, 11);
  ctx.fillStyle = '#8b0c1c';
  ctx.fillRect(-16, -2, 7, 9);
  ctx.fillRect(10, 0, 7, 8);
  ctx.fillStyle = 'rgba(180, 198, 220, 0.3)';
  ctx.fillRect(-9, 2, 6, 2);
  ctx.fillRect(5, 6, 5, 2);
  ctx.restore();
}

/** Draw The Hollow from crisp 96x96 handcrafted sprite sheet (2x crisp scaling = 192x192px) */
function drawHollowSpriteActor(
  ctx: CanvasRenderingContext2D,
  sheet: HTMLImageElement | null,
  x: number,
  y: number,
  angle: number,
  stride: number,
  tSec: number,
  row: number,
  col: number,
  isWarning: boolean,
  isVulnerable: boolean,
  hitFlash: boolean,
  scaleMult = 1
) {
  ctx.save();
  ctx.translate(Math.round(x), Math.round(y));
  ctx.imageSmoothingEnabled = false;

  const faceSign = Math.cos(angle) < 0 ? -1 : 1;

  // Crimson danger pixel ring when telegraphing Lunge or Claw Strike, or gold ring when Staggered!
  if (isWarning) {
    ctx.strokeStyle = 'rgba(255, 28, 66, 0.92)';
    ctx.lineWidth = 3;
    ctx.strokeRect(-72, -16, 144, 34);
  } else if (isVulnerable) {
    ctx.strokeStyle = 'rgba(250, 204, 21, 0.8)';
    ctx.lineWidth = 2.5;
    ctx.strokeRect(-68, -14, 136, 30);
  }

  ctx.scale(faceSign * scaleMult, scaleMult);

  if (sheet) {
    const CELL = 96;
    const DRAW = 192; // Exact 2x crisp pixel scaling!
    const dx = -96;
    const dy = -170; // Feet at y ~ +2px below entity origin
    ctx.drawImage(sheet, col * CELL, row * CELL, CELL, CELL, dx, dy, DRAW, DRAW);

    // Lightweight additive flash on player hit
    if (hitFlash) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = 0.55;
      ctx.drawImage(sheet, col * CELL, row * CELL, CELL, CELL, dx, dy, DRAW, DRAW);
      ctx.restore();
    }

    // Subtle live animated dripping droplets around crouched jaw & elbows
    ctx.fillStyle = '#07070c';
    for (let i = 0; i < 3; i++) {
      const cyc = (tSec * 2.2 + i * 0.37) % 1;
      const drX = 12 + i * 16;
      const drY = -88 + i * 14 + Math.round(cyc * 76);
      ctx.fillRect(drX, drY, 3, 6);
    }
  } else {
    // Fallback crisp silhouette while PNG streams in (never looks like a spider)
    const bob = Math.round(Math.sin(stride * 2) * 3);
    ctx.fillStyle = hitFlash ? '#e2e8f0' : '#0b0c12';
    ctx.fillRect(-34, -110 + bob, 46, 56);
    ctx.fillRect(-44, -60, 18, 62);
    ctx.fillRect(10, -96 + bob, 32, 34);
    ctx.fillRect(18, -68, 12, 70);
    ctx.fillStyle = '#2c4b82';
    ctx.fillRect(-26, -106 + bob, 22, 16);
    ctx.fillStyle = '#9b1124';
    ctx.fillRect(-8, -94 + bob, 20, 18);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(28, -86 + bob, 4, 4);
    ctx.fillRect(36, -86 + bob, 4, 4);
  }

  ctx.restore();
}

/** Draw all world-space elements of Hắc Nịch Thể */
export function drawHollowWorldLayer(
  ctx: CanvasRenderingContext2D,
  st: HollowEntityState,
  now: number,
  tSec: number,
  playerX: number,
  playerY: number,
  spriteImg?: HTMLImageElement | null
) {
  if (st.phase === 'dormant' && !st.playerDeathActive) return;

  const sheet = getHollowSpriteSheet(spriteImg);

  ctx.save();
  ctx.imageSmoothingEnabled = false;

  // 1) Glistening black wet slime puddles left on damp yellow carpet
  for (const tr of st.trails) {
    const ageP = (now - tr.bornAt) / Math.max(1, tr.maxAgeMs);
    const a = Math.max(0, 1 - ageP) * 0.72;
    const rx = Math.round(tr.r);
    const ry = Math.round(tr.r * 0.5);
    ctx.fillStyle = `rgba(6, 6, 10, ${a.toFixed(3)})`;
    ctx.fillRect(Math.round(tr.x - rx), Math.round(tr.y - ry * 0.5), rx * 2, ry);
    ctx.fillRect(Math.round(tr.x - rx * 0.7), Math.round(tr.y - ry * 0.8), Math.round(rx * 1.4), Math.round(ry * 1.6));
    ctx.fillStyle = `rgba(170, 190, 215, ${(a * 0.25).toFixed(3)})`;
    ctx.fillRect(Math.round(tr.x - rx * 0.35), Math.round(tr.y - 1), Math.max(3, Math.round(rx * 0.4)), 2);
  }

  // 2) Lingering torn NPC corpse shell once transformation past 1550ms
  if (
    st.corpseX !== 0 &&
    (st.phase === 'hunting' || st.phase === 'dead' || (st.phase === 'transforming' && now - st.transformStartedAt >= 1550))
  ) {
    drawTornCorpseShell(ctx, st.corpseX, st.corpseY);
  }

  // 3) Gore & blood/slime splatter particles
  for (const g of st.gore) {
    ctx.fillStyle = g.color;
    ctx.fillRect(Math.round(g.x), Math.round(g.y - g.z), g.size, g.size);
  }

  // 4) Phase-specific Entity Rendering
  if (st.phase === 'luring' || st.phase === 'dialogue') {
    const pulse = 0.65 + 0.35 * Math.sin(tSec * 4.5);
    ctx.strokeStyle = `rgba(245, 206, 102, ${(0.55 * pulse).toFixed(2)})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(st.x, st.y + 10, 26 + pulse * 6, 13 + pulse * 3, 0, 0, Math.PI * 2);
    ctx.stroke();

    drawDisguisedNpc(ctx, st.x, st.y, tSec);

    const dist = Math.hypot(playerX - st.x, playerY - st.y);
    const glitchFrame = dist < 240 && Math.sin(tSec * 29) > 0.94;
    ctx.font = 'bold 12px monospace';
    ctx.textAlign = 'center';
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#080705';
    const label = glitchFrame ? 'KHÔNG PHẢI NGƯỜI' : st.npcName;
    ctx.strokeText(label, st.x, st.y - 44);
    ctx.fillStyle = glitchFrame ? '#ff2a55' : '#ffe494';
    ctx.fillText(label, st.x, st.y - 44);
  } else if (st.phase === 'transforming') {
    const el = now - st.transformStartedAt;
    if (el < 750) {
      const p = el / 750;
      const sx = (Math.random() - 0.5) * (4 + p * 8);
      const sy = (Math.random() - 0.5) * (3 + p * 6);
      drawDisguisedNpc(ctx, st.x, st.y, tSec, sx, sy, p > 0.35, p, 0);
    } else if (el < 1550) {
      const p = (el - 750) / 800;
      const splitGap = 3 + p * 24;
      drawDisguisedNpc(ctx, st.x, st.y, tSec, (Math.random() - 0.5) * 6, 0, true, 1, splitGap);
    } else if (el < 2250) {
      const p = (el - 1550) / 700;
      const ang = Math.atan2(playerY - st.y, playerX - st.x);
      drawHollowSpriteActor(ctx, sheet, st.x, st.y - p * 12, ang, tSec * 4, tSec, 1, 2, false, false, false, 0.48 + p * 0.52);
    } else {
      const p = Math.min(1, (el - 2250) / 650);
      const ang = Math.atan2(playerY - st.y, playerX - st.x);
      // Heavy falling ceiling plaster & dust particles across giant hunched back
      ctx.fillStyle = 'rgba(224, 214, 168, 0.88)';
      for (let i = 0; i < 30; i++) {
        const dx = st.x + Math.sin(i * 19.7) * 86;
        const dy = st.y - 135 + ((p * 145 + i * 11) % 145);
        ctx.fillRect(Math.round(dx), Math.round(dy), i % 3 === 0 ? 6 : 3, i % 3 === 0 ? 6 : 3);
      }
      const col = p < 0.55 ? 0 : 1;
      drawHollowSpriteActor(ctx, sheet, st.x, st.y, ang, tSec * 6, tSec, 1, col, p > 0.55, false, false, 1);
    }
  } else if (st.phase === 'hunting') {
    // Active Pixelated Viscous Tendril Snare snapping down hallway
    if (st.tendril) {
      const tp = Math.min(1, (now - st.tendril.bornAt) / st.tendril.durationMs);
      const reach = tp < 0.35 ? tp / 0.35 : Math.max(0, 1 - (tp - 0.35) / 0.65);
      const ex = st.tendril.x + (st.tendril.tx - st.tendril.x) * reach;
      const ey = st.tendril.y + (st.tendril.ty - st.tendril.y) * reach;
      const segs = 18;
      for (let i = 0; i <= segs; i++) {
        const f = i / segs;
        const wv = Math.sin(tSec * 36 + f * 7) * 14 * Math.sin(f * Math.PI);
        const sx = Math.round(st.tendril.x + (ex - st.tendril.x) * f + wv * 0.4);
        const sy = Math.round(st.tendril.y + (ey - st.tendril.y) * f + wv * 0.7);
        const sz = Math.round(12 - f * 5);
        ctx.fillStyle = '#050508';
        ctx.fillRect(sx - sz / 2, sy - sz / 2, sz, sz);
        ctx.fillStyle = i % 3 === 0 ? '#7f0a17' : '#4a556e';
        ctx.fillRect(sx - 2, sy - 2, 4, 3);
      }
    }

    const isWarning = now < st.lungeWindupUntil || st.meleeStrikePending;
    const isLunging = now < st.lungeUntil;
    const isFlinch = now < st.staggerUntil || now < st.flinchUntil;
    const isExhausted = now < st.vulnerableUntil && !isLunging && !isWarning;

    // Choose exact sprite sheet row/col matching combat state!
    let row = 0;
    let col = Math.floor((st.stridePhase * 1.15) % 4);
    if (isWarning) {
      row = 1;
      col = 0; // Raised claw overhead windup!
    } else if (isLunging) {
      row = 1;
      col = 1; // Giant bloody two-hand slash lunge!
    } else if (isFlinch) {
      row = 1;
      col = 2; // Stagger recoil in pain!
    } else if (isExhausted) {
      row = 1;
      col = 3; // Heavy exhausted panting pose!
    } else if (Math.hypot(st.vx, st.vy) < 10) {
      row = 0;
      col = Math.floor((tSec * 3.5) % 2) === 0 ? 0 : 2; // Idle breathing subtle shift
    }

    drawHollowSpriteActor(
      ctx,
      sheet,
      st.x,
      st.y,
      st.angle,
      st.stridePhase,
      tSec,
      row,
      col,
      isWarning,
      now < st.vulnerableUntil || now < st.staggerUntil,
      now < st.hitFlashUntil,
      1
    );

    // Towering Horror HP Bar & Counterplay State Cue above sprite
    const hpPct = Math.max(0, Math.min(1, st.hp / Math.max(1, st.maxHp)));
    const bw = 128;
    const bx = Math.round(st.x - bw / 2);
    const by = Math.round(st.y - 160);
    ctx.fillStyle = 'rgba(8, 6, 10, 0.92)';
    ctx.fillRect(bx - 2, by - 2, bw + 4, 11);
    ctx.fillStyle = now < st.vulnerableUntil || now < st.staggerUntil ? '#f59e0b' : '#be123c';
    ctx.fillRect(bx, by, Math.round(bw * hpPct), 7);
    ctx.font = 'bold 12px monospace';
    ctx.textAlign = 'center';
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#050508';
    const isVuln = now < st.vulnerableUntil || now < st.staggerUntil;
    const statusTxt = isWarning
      ? '⚠ SẮP VỒ — NÉ NGAY! (K)'
      : isVuln
        ? 'HẮC NỊCH THỂ · CHOÁNG (x1.5 DMG!)'
        : 'HẮC NỊCH THỂ';
    ctx.strokeText(statusTxt, st.x, by - 7);
    ctx.fillStyle = isWarning ? '#ff4d6d' : isVuln ? '#fde047' : '#f8fafc';
    ctx.fillText(statusTxt, st.x, by - 7);
  } else if (st.phase === 'dead') {
    const deadP = Math.min(1, (now - st.deadAt) / 3000);
    ctx.fillStyle = `rgba(6, 6, 9, ${(0.9 * (1 - deadP * 0.4)).toFixed(2)})`;
    ctx.beginPath();
    ctx.ellipse(st.x, st.y + 12, 78 + deadP * 40, 34 + deadP * 18, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // 5) Player Shred-Death: 148 crimson/robe/tar pieces scattering violently across the yellow carpet!
  if (st.playerDeathActive) {
    const el = now - st.playerDeathStartedAt;
    const poolR = Math.min(62, 12 + el * 0.08);
    ctx.fillStyle = 'rgba(115, 6, 18, 0.84)';
    ctx.beginPath();
    ctx.ellipse(st.playerDeathX, st.playerDeathY + 8, poolR, poolR * 0.52, 0, 0, Math.PI * 2);
    ctx.fill();
    for (const sh of st.playerShreds) {
      ctx.fillStyle = sh.color;
      ctx.fillRect(Math.round(sh.x), Math.round(sh.y - sh.z), sh.size, sh.size);
    }
  }

  ctx.restore();
}

/** Screen-Space Directional Lure Arrow + Escape Progress Gauge + Fluorescent Blackout + Player Shred-Death Blackout Overlay */
export function drawHollowScreenOverlay(
  ctx: CanvasRenderingContext2D,
  st: HollowEntityState,
  now: number,
  tSec: number,
  viewW: number,
  viewH: number,
  playerX: number,
  playerY: number
) {
  ctx.save();

  // 1) Directional Rescue Arrow while entity is luring the player from deep in the maze!
  if (st.phase === 'luring') {
    const dx = st.x - playerX;
    const dy = st.y - playerY;
    const dist = Math.hypot(dx, dy);
    if (dist > 95) {
      const ang = Math.atan2(dy, dx);
      const padX = Math.min(viewW * 0.38, 220);
      const padY = Math.min(viewH * 0.34, 150);
      const ax = viewW * 0.5 + Math.cos(ang) * padX;
      const ay = viewH * 0.5 + Math.sin(ang) * padY;
      const pulse = 0.72 + 0.28 * Math.sin(tSec * 5);
      const glitchHint = dist < 340 && Math.sin(tSec * 31) > 0.93;

      ctx.save();
      ctx.translate(ax, ay);
      ctx.rotate(ang);
      ctx.fillStyle = glitchHint ? '#ff2454' : `rgba(248, 214, 114, ${pulse.toFixed(2)})`;
      ctx.strokeStyle = '#120e05';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(18, 0);
      ctx.lineTo(-10, -11);
      ctx.lineTo(-5, 0);
      ctx.lineTo(-10, 11);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();

      ctx.font = 'bold 11px monospace';
      ctx.textAlign = 'center';
      ctx.lineWidth = 3;
      ctx.strokeStyle = '#090804';
      const txt = glitchHint ? 'LẠI GẦN NỮA...' : `Tiếng kêu cứu · ${Math.round(dist / 3)}m`;
      ctx.strokeText(txt, ax, ay + 24);
      ctx.fillStyle = glitchHint ? '#ff5278' : '#ffe89a';
      ctx.fillText(txt, ax, ay + 24);
    }
  }

  // 1.5) Live Escape / Survival Hint Bar during Hunting
  if (st.phase === 'hunting' && !st.playerDeathActive) {
    const barW = Math.min(280, viewW - 40);
    const bx = Math.round((viewW - barW) * 0.5);
    const by = 68;
    if (st.escapeProgress > 0.04) {
      ctx.fillStyle = 'rgba(7, 10, 18, 0.85)';
      ctx.fillRect(bx - 4, by - 18, barW + 8, 30);
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 2;
      ctx.strokeRect(bx - 4, by - 18, barW + 8, 30);
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(bx, by, barW, 8);
      ctx.fillStyle = '#38ef7d';
      ctx.fillRect(bx, by, Math.round(barW * st.escapeProgress), 8);
      ctx.font = 'bold 11px monospace';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#a7f3d0';
      ctx.fillText(`ĐANG CẮT ĐUÔI QUA HÀNH LANG... ${Math.round(st.escapeProgress * 100)}%`, viewW * 0.5, by - 5);
    } else {
      ctx.font = 'bold 11px monospace';
      ctx.textAlign = 'center';
      ctx.lineWidth = 3;
      ctx.strokeStyle = '#050508';
      const tip = 'Rẽ góc khuất tầm nhìn để cắt đuôi · [K] Lướt né · [Q] Hồi + Đẩy lùi · Chiêu cuối gây Choáng';
      ctx.strokeText(tip, viewW * 0.5, by);
      ctx.fillStyle = '#fde68a';
      ctx.fillText(tip, viewW * 0.5, by);
    }
  }

  // 2) Fluorescent Blackout Ability
  if (st.phase === 'hunting' && now < st.blackoutUntil) {
    const rem = st.blackoutUntil - now;
    const alpha = rem < 300 ? (rem / 300) * 0.88 : 0.88;
    const grad = ctx.createRadialGradient(
      viewW * 0.5,
      viewH * 0.5,
      Math.min(viewW, viewH) * 0.14,
      viewW * 0.5,
      viewH * 0.5,
      Math.min(viewW, viewH) * 0.44
    );
    grad.addColorStop(0, 'rgba(0, 0, 0, 0.1)');
    grad.addColorStop(1, `rgba(2, 2, 4, ${alpha.toFixed(3)})`);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, viewW, viewH);
  }

  // 3) Player Shred-Death Sequence Overlay (Blood Splatter Vignette -> Hard Cut Pitch Black!)
  if (st.playerDeathActive) {
    const el = now - st.playerDeathStartedAt;
    if (el < 1200) {
      const p = el / 1200;
      const rad = ctx.createRadialGradient(
        viewW * 0.5,
        viewH * 0.5,
        Math.min(viewW, viewH) * 0.12,
        viewW * 0.5,
        viewH * 0.5,
        Math.max(viewW, viewH) * 0.72
      );
      rad.addColorStop(0, `rgba(140, 8, 22, ${(0.22 + p * 0.35).toFixed(3)})`);
      rad.addColorStop(1, `rgba(18, 0, 4, ${(0.65 + p * 0.35).toFixed(3)})`);
      ctx.fillStyle = rad;
      ctx.fillRect(0, 0, viewW, viewH);
      if (el < 140) {
        ctx.fillStyle = `rgba(220, 20, 40, ${(0.65 * (1 - el / 140)).toFixed(3)})`;
        ctx.fillRect(0, 0, viewW, viewH);
      }
    } else {
      ctx.fillStyle = '#000000';
      ctx.fillRect(0, 0, viewW, viewH);
      ctx.fillStyle = 'rgba(130, 140, 155, 0.22)';
      for (let i = 0; i < 8; i++) {
        const dx = ((i * 197 + 80) % viewW);
        const dy = ((el * 0.18 + i * 113) % (viewH + 40)) - 20;
        ctx.fillRect(dx, Math.round(dy), 2, 10);
      }
    }
  }

  ctx.restore();
}
