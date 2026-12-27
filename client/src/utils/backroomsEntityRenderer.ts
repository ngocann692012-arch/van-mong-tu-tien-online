// 60fps Pixel-Art Body-Horror Renderer for The Backrooms Level 0 — "Hắc Nịch Thể (The Hollow)"
// Renders: Disguised Cultivator NPC -> 4-Stage Visceral Torso-Split & Slimy Emergence ->
// Low-Ceiling Hunched 4-Limbed Wet Black Crawler -> Directional Lure Arrow -> 150-Piece Shred-Death & Blackout!

import type { HollowEntityState } from '../../../shared/backroomsEntityEngine';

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
  ctx.ellipse(0, 12, 16 + splitGap * 0.4, 7, 0, 0, Math.PI * 2);
  ctx.fill();

  const breath = Math.sin(tSec * 5.2) * 1.3;

  if (splitGap > 1) {
    // VISCERAL VERTICAL TORSO SPLIT: Blood-dark cavity widening in center while two halves peel outward!
    ctx.fillStyle = '#4a040c';
    ctx.fillRect(-splitGap, -26, splitGap * 2, 34);
    ctx.fillStyle = '#8c0a18';
    ctx.fillRect(-splitGap + 2, -24, Math.max(2, splitGap * 2 - 4), 28);
    // Rib-like pale pixel fragments along torn inner seam
    ctx.fillStyle = '#e5d4c0';
    for (let r = -20; r <= -4; r += 6) {
      ctx.fillRect(-splitGap, r, 4, 2);
      ctx.fillRect(splitGap - 4, r, 4, 2);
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

    // Pitch-black glossy tendrils pushing out from center cavity
    ctx.fillStyle = '#070709';
    ctx.fillRect(-Math.min(10, splitGap * 0.7), -22, Math.min(20, splitGap * 1.4), 24);
    ctx.fillStyle = '#2d313d';
    ctx.fillRect(-Math.min(6, splitGap * 0.4), -18, 3, 12);
    ctx.restore();
    return;
  }

  // Normal injured crouching Sect cultivator silhouette
  // Legs / dusty boots
  ctx.fillStyle = '#181e2c';
  ctx.fillRect(-8, 2, 6, 10);
  ctx.fillRect(2, 2, 6, 10);

  // Dusty Sect indigo-blue robes
  ctx.fillStyle = '#1d2d4a';
  ctx.fillRect(-12, -18 + breath, 24, 22);
  ctx.fillStyle = '#335280';
  ctx.fillRect(-9, -16 + breath, 18, 18);
  // Gold sash & white inner collar
  ctx.fillStyle = '#d4b464';
  ctx.fillRect(-10, -4 + breath, 20, 3);
  ctx.fillStyle = '#d7e2f2';
  ctx.fillRect(-4, -17 + breath, 8, 5);

  // Arms clutching stomach/chest
  ctx.fillStyle = '#284369';
  ctx.fillRect(-14, -14 + breath, 5, 13);
  ctx.fillRect(9, -14 + breath, 5, 13);
  ctx.fillStyle = '#f0cfb2';
  ctx.fillRect(-13, -2 + breath, 4, 4);
  ctx.fillRect(9, -2 + breath, 4, 4);

  // Head (snaps unnaturally sideways during convulsion!)
  ctx.save();
  ctx.translate(0, -20 + breath);
  if (neckSnap) ctx.rotate(0.95);
  ctx.fillStyle = '#151824'; // Disheveled dark hair
  ctx.fillRect(-9, -15, 18, 13);
  ctx.fillStyle = '#f0cfb2'; // Pale frightened face
  ctx.fillRect(-6, -11, 12, 10);
  // Eyes
  ctx.fillStyle = slimeOoze > 0.2 ? '#050507' : '#1a1d2b';
  ctx.fillRect(-4, -8, 2, 2);
  ctx.fillRect(2, -8, 2, 2);
  // Black tar oozing from eyes, mouth, and collar during Stage 1 convulsion!
  if (slimeOoze > 0) {
    ctx.fillStyle = '#060608';
    const dripLen = Math.round(slimeOoze * 16);
    ctx.fillRect(-4, -6, 2, dripLen);
    ctx.fillRect(2, -6, 2, dripLen);
    ctx.fillRect(-3, -3, 6, Math.round(2 + slimeOoze * 6));
    ctx.fillStyle = '#3a4252'; // Wet glossy sheen on black tar
    ctx.fillRect(-3, -5, 1, Math.max(1, dripLen - 3));
  }
  ctx.restore();

  ctx.restore();
}

/** Draw the torn hollow NPC shell left collapsed on the carpet */
function drawTornCorpseShell(ctx: CanvasRenderingContext2D, x: number, y: number) {
  ctx.save();
  ctx.translate(Math.round(x), Math.round(y));
  ctx.imageSmoothingEnabled = false;
  // Wide dark crimson + black tar pool beneath corpse
  ctx.fillStyle = 'rgba(72, 6, 14, 0.72)';
  ctx.beginPath();
  ctx.ellipse(0, 6, 36, 18, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(6, 6, 9, 0.85)';
  ctx.beginPath();
  ctx.ellipse(0, 4, 24, 12, 0, 0, Math.PI * 2);
  ctx.fill();
  // Two collapsed hollow robe halves
  ctx.fillStyle = '#253959';
  ctx.fillRect(-28, -4, 14, 12);
  ctx.fillRect(14, -2, 15, 11);
  ctx.fillStyle = '#7f0a17';
  ctx.fillRect(-15, -2, 6, 9);
  ctx.fillRect(10, 0, 6, 8);
  // Glossy wet sheen highlights
  ctx.fillStyle = 'rgba(180, 198, 220, 0.28)';
  ctx.fillRect(-8, 2, 5, 2);
  ctx.fillRect(4, 6, 4, 2);
  ctx.restore();
}

/** Draw Pitch-Black Wet Slimy Entity — Low-Ceiling Crouched 4-Limbed Crawler! */
function drawHollowCrawler(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  angle: number,
  stride: number,
  tSec: number,
  crouchAmt: number, // 0 = rising upright, 1 = hunched low under ceiling crawling!
  isWindingUp: boolean,
  isLunging: boolean,
  hitFlash: boolean,
  emergeScale = 1
) {
  ctx.save();
  ctx.translate(Math.round(x), Math.round(y));
  ctx.scale(emergeScale, emergeScale);
  ctx.imageSmoothingEnabled = false;

  const faceSign = Math.cos(angle) < 0 ? -1 : 1;

  // Wet glistening black puddle directly under the entity
  ctx.fillStyle = 'rgba(5, 5, 8, 0.78)';
  ctx.beginPath();
  ctx.ellipse(0, 14, 28 + (isLunging ? 8 : 0), 12, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(148, 168, 194, 0.22)';
  ctx.fillRect(-12, 12, 9, 2);
  ctx.fillRect(6, 16, 7, 2);

  // Crimson-black pounce telegraph ring during Lunge windup!
  if (isWindingUp) {
    ctx.strokeStyle = 'rgba(255, 28, 66, 0.85)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.ellipse(0, 10, 38, 18, 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  const bodyColor = hitFlash ? '#e2e8f0' : '#050507';
  const rimColor = hitFlash ? '#ffffff' : '#2c3342';
  const dripColor = '#09090d';

  // 4 Articulated Spindly Wet Black Limbs (2-segment IK crawl stride!)
  const legOffsets = [
    { side: -1, front: 1, phase: 0 },
    { side: 1, front: 1, phase: Math.PI },
    { side: -1, front: -1, phase: Math.PI * 0.5 },
    { side: 1, front: -1, phase: Math.PI * 1.5 },
  ];

  const torsoY = -14 + crouchAmt * 10 + Math.sin(stride * 2) * 2.2;
  const headX = faceSign * (14 + crouchAmt * 13);
  const headY = torsoY - (18 - crouchAmt * 15); // Sharply ducked low to avoid low Backrooms ceiling!

  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (const lg of legOffsets) {
    const sw = Math.sin(stride + lg.phase);
    const lift = Math.max(0, Math.cos(stride + lg.phase)) * 10;
    const rootX = lg.front * faceSign * 10;
    const rootY = torsoY + 2;
    const footX = lg.front * faceSign * 22 + sw * 16;
    const footY = 12 + lg.side * 6 - lift;
    // High bent insectoid/humanoid elbow/knee joint hunched below low ceiling
    const kneeX = (rootX + footX) * 0.5 + lg.side * 8;
    const kneeY = Math.min(rootY, footY) - (14 + (1 - crouchAmt) * 8);

    // Thick wet black outer limb
    ctx.strokeStyle = bodyColor;
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(rootX, rootY);
    ctx.lineTo(kneeX, kneeY);
    ctx.lineTo(footX, footY);
    ctx.stroke();

    // Wet specular highlight streak along slimy black skin
    ctx.strokeStyle = rimColor;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(rootX, rootY - 1);
    ctx.lineTo(kneeX, kneeY - 1);
    ctx.stroke();

    // Sharp clawed fingers digging into carpet
    ctx.fillStyle = bodyColor;
    ctx.fillRect(Math.round(footX - 3), Math.round(footY - 1), 6, 4);
  }

  // Hunched Elongated Spine / Wet Tar Torso
  ctx.save();
  ctx.fillStyle = bodyColor;
  ctx.beginPath();
  ctx.ellipse(0, torsoY, 20 + crouchAmt * 6, 13 - crouchAmt * 3, faceSign * 0.15 * crouchAmt, 0, Math.PI * 2);
  ctx.fill();
  // Spine ribs & glossy wet water highlights on arched back
  ctx.fillStyle = rimColor;
  ctx.fillRect(-10, torsoY - 7, 16, 2);
  ctx.fillRect(-4, torsoY - 4, 10, 2);
  // Hanging viscous slime/water drips falling off belly & spine!
  for (let d = -2; d <= 2; d++) {
    const dropCycle = (tSec * 2.4 + d * 0.71) % 1;
    const dx = d * 7;
    const dy = torsoY + 6 + dropCycle * 16;
    ctx.fillStyle = dripColor;
    ctx.fillRect(Math.round(dx), Math.round(torsoY + 5), 2, Math.round(4 + (1 - dropCycle) * 5));
    ctx.fillRect(Math.round(dx), Math.round(dy), 2, 3);
  }
  ctx.restore();

  // Ducked Head (Bowed forward beneath low ceiling, trembling slightly, twin piercing white pinprick eyes!)
  const headTwitchX = Math.sin(tSec * 41) > 0.85 ? (Math.random() - 0.5) * 4 : 0;
  const headTwitchY = Math.cos(tSec * 37) > 0.85 ? (Math.random() - 0.5) * 3 : 0;
  const hx = Math.round(headX + headTwitchX);
  const hy = Math.round(headY + headTwitchY);

  ctx.fillStyle = bodyColor;
  ctx.beginPath();
  ctx.ellipse(hx, hy, 11, 13, faceSign * 0.35, 0, Math.PI * 2);
  ctx.fill();
  // Wet sheen on pitch-black skull
  ctx.fillStyle = rimColor;
  ctx.fillRect(hx - 4, hy - 9, 6, 2);
  // Dripping wet jaw tendrils
  ctx.fillStyle = dripColor;
  ctx.fillRect(hx - 4, hy + 8, 2, 6 + Math.round(Math.sin(tSec * 9) * 2));
  ctx.fillRect(hx + 2, hy + 9, 2, 5 + Math.round(Math.cos(tSec * 11) * 2));
  // Piercing tiny pale white pinprick eyes staring dead at the player!
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(hx + faceSign * 3 - 2, hy - 2, 2, 2);
  ctx.fillRect(hx + faceSign * 3 + 3, hy - 2, 2, 2);

  ctx.restore();
}

/** Draw all world-space elements of Hắc Nịch Thể (NPC, Transformation, Crawler, Gore, Trails, Tendrils, Player Shreds) */
export function drawHollowWorldLayer(
  ctx: CanvasRenderingContext2D,
  st: HollowEntityState,
  now: number,
  tSec: number,
  playerX: number,
  playerY: number
) {
  if (st.phase === 'dormant' && !st.playerDeathActive) return;

  ctx.save();
  ctx.imageSmoothingEnabled = false;

  // 1) Glistening black wet slime puddles left on damp yellow carpet
  for (const tr of st.trails) {
    const ageP = (now - tr.bornAt) / Math.max(1, tr.maxAgeMs);
    const a = Math.max(0, 1 - ageP) * 0.72;
    ctx.fillStyle = `rgba(6, 6, 10, ${a.toFixed(3)})`;
    ctx.beginPath();
    ctx.ellipse(tr.x, tr.y, tr.r, tr.r * 0.55, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = `rgba(170, 190, 215, ${(a * 0.25).toFixed(3)})`;
    ctx.fillRect(Math.round(tr.x - tr.r * 0.35), Math.round(tr.y - 1), Math.max(2, Math.round(tr.r * 0.4)), 2);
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
    // Soft pale-amber pulsing rescue beacon ring under the "injured NPC"
    const pulse = 0.65 + 0.35 * Math.sin(tSec * 4.5);
    ctx.strokeStyle = `rgba(245, 206, 102, ${(0.55 * pulse).toFixed(2)})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(st.x, st.y + 10, 26 + pulse * 6, 13 + pulse * 3, 0, 0, Math.PI * 2);
    ctx.stroke();

    drawDisguisedNpc(ctx, st.x, st.y, tSec);

    // Friendly-looking NPC nameplate above head (glitches subtly for 1 frame every ~3s when close!)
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
      // Stage 1: Convulsion, neck snap & black slime oozing from eyes/mouth
      const p = el / 750;
      const sx = (Math.random() - 0.5) * (4 + p * 8);
      const sy = (Math.random() - 0.5) * (3 + p * 6);
      drawDisguisedNpc(ctx, st.x, st.y, tSec, sx, sy, p > 0.35, p, 0);
    } else if (el < 1550) {
      // Stage 2: Torso literally splits open vertically from inside!
      const p = (el - 750) / 800;
      const splitGap = 3 + p * 22;
      drawDisguisedNpc(ctx, st.x, st.y, tSec, (Math.random() - 0.5) * 5, 0, true, 1, splitGap);
    } else if (el < 2250) {
      // Stage 3: Pitch-black slimy monster crawls out of split corpse!
      const p = (el - 1550) / 700;
      const ang = Math.atan2(playerY - st.y, playerX - st.x);
      drawHollowCrawler(ctx, st.x, st.y - p * 8, ang, tSec * 6, tSec, 0.15, false, false, false, 0.55 + p * 0.55);
    } else {
      // Stage 4: Hits low acoustic ceiling (plaster dust falls!) -> ducks head sharply & drops into 4-leg crawl!
      const p = Math.min(1, (el - 2250) / 650);
      const ang = Math.atan2(playerY - st.y, playerX - st.x);
      // Falling ceiling dust particles
      ctx.fillStyle = 'rgba(224, 214, 168, 0.75)';
      for (let i = 0; i < 14; i++) {
        const dx = st.x + Math.sin(i * 19.7) * 32;
        const dy = st.y - 54 + ((p * 75 + i * 9) % 75);
        ctx.fillRect(Math.round(dx), Math.round(dy), 3, 3);
      }
      drawHollowCrawler(ctx, st.x, st.y, ang, tSec * 12, tSec, 0.15 + p * 0.85, p > 0.65, false, false, 1.1);
    }
  } else if (st.phase === 'hunting') {
    // Active Viscous Tendril Snare snapping down hallway
    if (st.tendril) {
      const tp = Math.min(1, (now - st.tendril.bornAt) / st.tendril.durationMs);
      const reach = tp < 0.35 ? tp / 0.35 : Math.max(0, 1 - (tp - 0.35) / 0.65);
      const ex = st.tendril.x + (st.tendril.tx - st.tendril.x) * reach;
      const ey = st.tendril.y + (st.tendril.ty - st.tendril.y) * reach;
      ctx.strokeStyle = '#07070a';
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.moveTo(st.tendril.x, st.tendril.y);
      ctx.quadraticCurveTo(
        (st.tendril.x + ex) * 0.5 + Math.sin(tSec * 40) * 16,
        (st.tendril.y + ey) * 0.5 + Math.cos(tSec * 40) * 16,
        ex,
        ey
      );
      ctx.stroke();
      ctx.strokeStyle = '#525b70';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }

    drawHollowCrawler(
      ctx,
      st.x,
      st.y,
      st.angle,
      st.stridePhase,
      tSec,
      1,
      now < st.lungeWindupUntil,
      now < st.lungeUntil,
      now < st.hitFlashUntil,
      1.12
    );

    // Compact Horror HP Bar above entity
    const hpPct = Math.max(0, Math.min(1, st.hp / Math.max(1, st.maxHp)));
    const bw = 66;
    const bx = Math.round(st.x - bw / 2);
    const by = Math.round(st.y - 46);
    ctx.fillStyle = 'rgba(8, 6, 10, 0.86)';
    ctx.fillRect(bx - 1, by - 1, bw + 2, 7);
    ctx.fillStyle = '#be123c';
    ctx.fillRect(bx, by, Math.round(bw * hpPct), 5);
    ctx.font = 'bold 10px monospace';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#f8fafc';
    ctx.fillText('HẮC NỊCH THỂ', st.x, by - 4);
  } else if (st.phase === 'dead') {
    const deadP = Math.min(1, (now - st.deadAt) / 3000);
    ctx.fillStyle = `rgba(6, 6, 9, ${(0.9 * (1 - deadP * 0.4)).toFixed(2)})`;
    ctx.beginPath();
    ctx.ellipse(st.x, st.y + 8, 34 + deadP * 18, 16 + deadP * 8, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // 5) Player Shred-Death: 148 crimson/robe/tar pieces scattering violently across the yellow carpet!
  if (st.playerDeathActive) {
    // Giant blood & black slime splatter pool under player's torn remains
    const el = now - st.playerDeathStartedAt;
    const poolR = Math.min(58, 12 + el * 0.08);
    ctx.fillStyle = 'rgba(115, 6, 18, 0.82)';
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

/** Screen-Space Directional Lure Arrow + Fluorescent Blackout + Player Shred-Death Blackout Overlay */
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

  // 1) Directional Rescue Arrow while entity is luring the player!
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
      const glitchHint = dist < 320 && Math.sin(tSec * 31) > 0.93;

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

      // Distance & lure label right below arrow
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

  // 2) Fluorescent Blackout Ability — Plunges screen pitch-dark except narrow glow around player!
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
      // Intense crimson-black splatter impact flash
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
      // Pitch black void while waiting for/displaying the chilling post-death dialogue!
      ctx.fillStyle = '#000000';
      ctx.fillRect(0, 0, viewW, viewH);
      // Faint dripping black-grey slime droplets falling on black screen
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
