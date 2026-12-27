// Crisp Pixel-Art Body-Horror Renderer for The Backrooms Level 0 — "Hắc Nịch Thể (The Hollow)"
// Handcrafted pixel-grid humanoid drowned-tar monstrosity (NOT a spider!):
// Exposed pale ribcage, tattered blue Sect robe shreds on hunched shoulders, long gaunt human arms
// with 5-fingered claws dragging across damp carpet, bent human legs, crooked neck & unhinged
// dripping jaw with uneven pixel teeth & hollow staring pinprick eyes beneath the low ceiling!

import type { HollowEntityState } from '../../../shared/backroomsEntityEngine';

/** Snap helper for crisp pixel-art blocks at pixel size `P` */
function pxRect(
  ctx: CanvasRenderingContext2D,
  gx: number,
  gy: number,
  gw: number,
  gh: number,
  P: number,
  color: string
) {
  ctx.fillStyle = color;
  ctx.fillRect(Math.round(gx) * P, Math.round(gy) * P, Math.max(1, Math.round(gw)) * P, Math.max(1, Math.round(gh)) * P);
}

/** Draw pixelated line using discrete stepped pixel squares (zero blurry vector strokes!) */
function pxLine(
  ctx: CanvasRenderingContext2D,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  thickness: number,
  P: number,
  color: string
) {
  ctx.fillStyle = color;
  const dx = x1 - x0;
  const dy = y1 - y0;
  const steps = Math.max(1, Math.ceil(Math.max(Math.abs(dx), Math.abs(dy))));
  const half = Math.floor(thickness / 2);
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const gx = Math.round(x0 + dx * t) - half;
    const gy = Math.round(y0 + dy * t) - half;
    ctx.fillRect(gx * P, gy * P, thickness * P, thickness * P);
  }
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

    // Pitch-black gnarled hands & glossy skull pushing out from center split!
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

/**
 * Draw CRISP HIGH-DETAIL PIXEL-ART HUMANOID HORROR ("Hắc Nịch Thể · The Hollow")!
 * NOT a spider: towering 3-meter emaciated wet black-tar humanoid horror forced to hunch
 * its exposed bone-ribbed spine & crooked skull under the low Backrooms ceiling, dragging
 * itself rapidly on giant 5-fingered human hands & bent legs with tattered Sect cloth scraps!
 */
function drawPixelHollowHorror(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  angle: number,
  stride: number,
  tSec: number,
  crouchAmt: number, // 0 = rising upright, 1 = sharply hunched under low ceiling crawling!
  isWarning: boolean, // Lunge or melee claw windup telegraph!
  isLunging: boolean,
  isVulnerable: boolean, // Exhausted / staggered 1.5x CRIT window!
  hitFlash: boolean,
  scaleMult = 1
) {
  ctx.save();
  ctx.translate(Math.round(x), Math.round(y));
  ctx.imageSmoothingEnabled = false;

  const faceSign = Math.cos(angle) < 0 ? -1 : 1;
  // Flip horizontally to face left/right cleanly in crisp pixel art!
  ctx.scale(faceSign * scaleMult, scaleMult);

  // Pixel unit size: 3px per art-pixel -> ~64x56 art-pixel sprite = ~192x168 towering crisp pixel horror!
  const P = 3;

  // Palette (Rich dark horror pixel-art ramps — glossy wet tar + exposed torn meat + wet bone + torn Sect cloth)
  const C_OUT = hitFlash ? '#ffffff' : '#020204';
  const C_TAR = hitFlash ? '#e2e8f0' : '#08090e';
  const C_MID = hitFlash ? '#cbd5e1' : '#151924';
  const C_HI = hitFlash ? '#ffffff' : '#323d54';
  const C_GLINT = '#8ea7cc';
  const C_FLESH_D = '#4a0610';
  const C_FLESH = '#880f22';
  const C_FLESH_B = '#c41c34';
  const C_BONE_D = '#7d7466';
  const C_BONE = '#d4cab8';
  const C_CLOTH_D = '#1d3254';
  const C_CLOTH = '#385d94';

  const breath = Math.round(Math.sin(tSec * (isVulnerable ? 9 : 4.2)) * 1.1);
  const bob = isVulnerable ? 4 : Math.round(Math.sin(stride * 2) * 1.6);

  // 1) Wide Wet Stepped Pixel-Art Black Oil Pool beneath the giant body
  pxRect(ctx, -26, 4, 52, 8, P, 'rgba(4, 4, 7, 0.85)');
  pxRect(ctx, -22, 2, 44, 12, P, 'rgba(4, 4, 7, 0.78)');
  pxRect(ctx, -18, 12, 36, 3, P, 'rgba(4, 4, 7, 0.55)');
  // Wet glossy pixel reflections on the tar pool
  pxRect(ctx, -16, 6, 7, 1, P, 'rgba(150, 178, 212, 0.32)');
  pxRect(ctx, 5, 9, 9, 1, P, 'rgba(150, 178, 212, 0.28)');
  pxRect(ctx, -6, 11, 5, 1, P, 'rgba(150, 178, 212, 0.22)');

  // Crimson danger pixel ring when telegraphing Lunge or Claw Strike!
  if (isWarning) {
    ctx.strokeStyle = 'rgba(255, 28, 66, 0.92)';
    ctx.lineWidth = 3;
    ctx.strokeRect(-28 * P, -2 * P, 56 * P, 16 * P);
  } else if (isVulnerable) {
    // Pale cyan-gold vulnerability ring indicating 1.5x CRIT counter window!
    ctx.strokeStyle = 'rgba(250, 204, 21, 0.78)';
    ctx.lineWidth = 2.5;
    ctx.strokeRect(-26 * P, 0, 52 * P, 14 * P);
  }

  // Anatomy coordinates in art-pixels (facing RIGHT before horizontal flip)
  const hipX = -15;
  const hipY = -12 + crouchAmt * 4 + bob;
  const chestX = 4;
  const chestY = -20 + crouchAmt * 7 + bob + breath;

  // Stride cycle for alternating human crawl gait (left arm + right leg, right arm + left leg)
  const s1 = Math.sin(stride);
  const s2 = Math.sin(stride + Math.PI);
  const lift1 = Math.max(0, Math.cos(stride)) * 5;
  const lift2 = Math.max(0, Math.cos(stride + Math.PI)) * 5;

  // Helper to draw an emaciated, knotted HUMAN leg (hip -> crooked knee -> ankle -> clawed foot)
  const drawHumanLeg = (phaseSw: number, lift: number, backLayer: boolean) => {
    const colMain = backLayer ? C_OUT : C_TAR;
    const colMid = backLayer ? C_TAR : C_MID;
    const footX = hipX - 8 + phaseSw * 10;
    const footY = 7 + (backLayer ? -2 : 2) - lift;
    // Tall emaciated human knee folding sharply upward beneath low ceiling
    const kneeX = hipX - 5 + phaseSw * 5;
    const kneeY = hipY - 12 + crouchAmt * 3;
    // Thigh + shin
    pxLine(ctx, hipX, hipY + 2, kneeX, kneeY, 4, P, C_OUT);
    pxLine(ctx, hipX, hipY + 2, kneeX, kneeY, 2, P, colMid);
    pxLine(ctx, kneeX, kneeY, footX, footY, 3, P, C_OUT);
    pxLine(ctx, kneeX, kneeY, footX, footY, 1, P, colMain);
    // Wet bony kneecap highlight
    pxRect(ctx, kneeX - 1, kneeY - 1, 2, 2, P, backLayer ? C_MID : C_HI);
    // Elongated gnarled human foot with pale claw tips digging into carpet
    pxRect(ctx, footX - 2, footY - 1, 6, 2, P, C_OUT);
    pxRect(ctx, footX + 3, footY, 2, 1, P, C_BONE_D);
  };

  // Helper to draw a terrifyingly long, gaunt HUMAN arm with giant 5-fingered claw hand!
  const drawHumanArm = (phaseSw: number, lift: number, backLayer: boolean, raisedStrike: boolean) => {
    const shX = chestX + (backLayer ? 3 : -1);
    const shY = chestY + (backLayer ? -2 : 1);
    let handX = chestX + 12 + phaseSw * 11;
    let handY = 8 + (backLayer ? -3 : 2) - lift;
    if (raisedStrike && !backLayer) {
      // Reared back/up high to swipe & maul during telegraph!
      handX = chestX + 20;
      handY = chestY - 11;
    } else if (isLunging) {
      // Both giant hands lunging wide forward to grab & rip!
      handX = chestX + 24 + (backLayer ? -3 : 3);
      handY = 1 + (backLayer ? -4 : 3);
    }
    const elbowX = (shX + handX) * 0.5 - 4;
    const elbowY = Math.min(shY, handY) - (raisedStrike ? 8 : 10 - crouchAmt * 2);

    // Upper gaunt humerus + knobby elbow + sinewy forearm
    pxLine(ctx, shX, shY, elbowX, elbowY, 4, P, C_OUT);
    pxLine(ctx, shX, shY, elbowX, elbowY, 2, P, backLayer ? C_TAR : C_MID);
    pxLine(ctx, elbowX, elbowY, handX, handY, 3, P, C_OUT);
    pxLine(ctx, elbowX, elbowY, handX, handY, 1, P, backLayer ? C_MID : C_HI);
    // Wet glistening slime highlight + elbow drip
    pxRect(ctx, elbowX, elbowY - 1, 2, 1, P, backLayer ? C_HI : C_GLINT);
    const dripY = elbowY + 2 + Math.floor(((tSec * 2.5 + (backLayer ? 0.4 : 0)) % 1) * 12);
    pxRect(ctx, elbowX, elbowY + 2, 1, 3, P, C_TAR);
    pxRect(ctx, elbowX, dripY, 1, 2, P, C_OUT);

    // GIANT 5-FINGERED HUMAN CLAW HAND (distinct splayed fingers!)
    pxRect(ctx, handX - 2, handY - 2, 5, 4, P, C_OUT);
    pxRect(ctx, handX - 1, handY - 1, 3, 2, P, C_MID);
    // 4 splayed forward claws + opposable thumb
    pxRect(ctx, handX + 3, handY - 3, 4, 1, P, C_OUT);
    pxRect(ctx, handX + 4, handY - 1, 5, 1, P, C_OUT);
    pxRect(ctx, handX + 3, handY + 1, 5, 1, P, C_OUT);
    pxRect(ctx, handX + 1, handY + 2, 4, 1, P, C_OUT);
    pxRect(ctx, handX - 3, handY + 1, 2, 2, P, C_OUT);
    // Pale blood-stained claw tips
    pxRect(ctx, handX + 6, handY - 3, 1, 1, P, C_BONE);
    pxRect(ctx, handX + 8, handY - 1, 1, 1, P, C_FLESH_B);
    pxRect(ctx, handX + 7, handY + 1, 1, 1, P, C_BONE);
  };

  // === BACK LIMBS ===
  drawHumanLeg(s2, lift2, true);
  drawHumanArm(s2, lift2, true, false);

  // === MASSIVE HUNCHED HUMANOID TORSO, TWISTED SPINE & EXPOSED RIBCAGE ===
  // Pelvis & emaciated waist curving sharply up into a huge hunched ribcage scraping the low ceiling
  pxLine(ctx, hipX, hipY, chestX - 5, chestY + 2, 7, P, C_OUT);
  pxLine(ctx, hipX, hipY, chestX - 5, chestY + 2, 5, P, C_TAR);

  // Huge arched upper ribcage silhouette
  pxRect(ctx, chestX - 14, chestY - 10, 22, 16, P, C_OUT);
  pxRect(ctx, chestX - 12, chestY - 12, 18, 19, P, C_OUT);
  pxRect(ctx, chestX - 11, chestY - 10, 17, 15, P, C_TAR);
  pxRect(ctx, chestX - 9, chestY - 9, 13, 6, P, C_MID);

  // Protruding jagged wet dorsal spine vertebrae arching along top of hunched back (scraping low ceiling!)
  for (let v = 0; v < 6; v++) {
    const vx = hipX + 2 + v * 4;
    const vy = Math.round(hipY - 4 - Math.sin((v / 5) * Math.PI) * 12) + Math.round(crouchAmt * 2);
    pxRect(ctx, vx, vy - 2, 2, 4, P, C_OUT);
    pxRect(ctx, vx, vy - 2, 2, 1, P, v % 2 === 0 ? C_BONE_D : C_HI);
  }

  // EXPOSED TORN CHEST CAVITY + WET PALE BONE RIBS (visceral body-horror detail!)
  pxRect(ctx, chestX - 8, chestY - 3, 12, 8, P, C_FLESH_D);
  pxRect(ctx, chestX - 6, chestY - 2, 9, 6, P, C_FLESH);
  // Pulsating dark crimson heart/organ core inside ribs
  const pulseW = Math.sin(tSec * 8.5) > 0 ? 3 : 2;
  pxRect(ctx, chestX - 2, chestY, pulseW, 3, P, C_FLESH_B);
  // 4 pale curving pixel ribs wrapping over the torn open cavity!
  for (let r = 0; r < 4; r++) {
    const rx = chestX - 7 + r * 3;
    pxRect(ctx, rx, chestY - 4, 1, 7, P, C_BONE);
    pxRect(ctx, rx + 1, chestY - 3, 1, 5, P, C_BONE_D);
  }

  // TATTERED BLUE SECT ROBE SHREDS (Lâm Thanh's torn robes still tangled on monster's hunched shoulders!)
  pxRect(ctx, chestX - 5, chestY - 10, 8, 3, P, C_CLOTH_D);
  pxRect(ctx, chestX - 3, chestY - 9, 5, 2, P, C_CLOTH);
  pxRect(ctx, chestX - 9, chestY - 6, 3, 5, P, C_CLOTH_D);
  pxRect(ctx, chestX - 8, chestY - 4, 2, 4, P, C_CLOTH);
  // Trailing torn cloth rag fluttering behind hip
  const ragSw = Math.round(Math.sin(tSec * 7) * 1.5);
  pxRect(ctx, hipX - 4, hipY - 3 + ragSw, 5, 3, P, C_CLOTH_D);
  pxRect(ctx, hipX - 6, hipY - 1 + ragSw, 3, 2, P, C_CLOTH);

  // Wet glossy pixel rim lights across arched tar shoulders
  pxRect(ctx, chestX - 8, chestY - 10, 8, 1, P, C_HI);
  pxRect(ctx, chestX - 6, chestY - 10, 3, 1, P, C_GLINT);

  // Hanging viscous black tar & crimson ichor strings dripping from belly/ribs to carpet!
  for (let d = 0; d < 5; d++) {
    const dx = chestX - 10 + d * 4;
    const cyc = (tSec * 2.1 + d * 0.43) % 1;
    const len = 3 + Math.floor((1 - cyc) * 4);
    const dropY = chestY + 6 + Math.floor(cyc * 14);
    pxRect(ctx, dx, chestY + 5, 1, len, P, d % 2 === 0 ? C_OUT : C_FLESH_D);
    pxRect(ctx, dx, Math.min(8, dropY), 1, 2, P, C_OUT);
  }

  // === CROOKED SINEWY NECK & GROTESQUE BOWED HUMANOID SKULL (UNHINGED JAW!) ===
  const twitchX = Math.sin(tSec * 43) > 0.84 ? Math.round((Math.random() - 0.5) * 2) : 0;
  const twitchY = Math.cos(tSec * 39) > 0.84 ? Math.round((Math.random() - 0.5) * 2) : 0;
  const headX = chestX + 10 + Math.round(crouchAmt * 6) + twitchX;
  const headY = chestY - Math.round(10 - crouchAmt * 11) + twitchY; // Sharply bowed low beneath ceiling!

  // Stretched crooked sinewy neck curving forward and DOWN
  pxLine(ctx, chestX + 5, chestY - 6, headX - 2, headY - 2, 5, P, C_OUT);
  pxLine(ctx, chestX + 5, chestY - 6, headX - 2, headY - 2, 2, P, C_MID);
  pxLine(ctx, chestX + 6, chestY - 4, headX - 2, headY + 1, 1, P, C_FLESH_D);

  // Cranium (elongated gaunt wet skull drenched in black oil & dripping matted hair tendrils)
  pxRect(ctx, headX - 6, headY - 9, 13, 10, P, C_OUT);
  pxRect(ctx, headX - 5, headY - 8, 11, 8, P, C_TAR);
  // Pale drowned/corpse skin patches peeking through melting black tar on cheekbones & brow!
  pxRect(ctx, headX - 3, headY - 7, 8, 2, P, C_MID);
  pxRect(ctx, headX - 1, headY - 6, 5, 4, P, '#494e5c'); // Pallid drowned flesh
  pxRect(ctx, headX + 1, headY - 5, 3, 2, P, '#7c8291');
  // Wet glistening skull glint
  pxRect(ctx, headX - 4, headY - 8, 5, 1, P, C_HI);
  pxRect(ctx, headX - 2, headY - 8, 2, 1, P, C_GLINT);

  // Dripping long matted wet hair / black tar tendrils hanging from back of head
  for (let h = 0; h < 4; h++) {
    const hLen = 5 + ((h * 3 + Math.floor(tSec * 5)) % 4);
    pxRect(ctx, headX - 6 + h * 2, headY - 9 - 1, 1, hLen, P, C_OUT);
  }

  // Deep hollowed-out black eye sockets + staring piercing white pinprick pupils!
  pxRect(ctx, headX - 1, headY - 4, 3, 3, P, '#010102');
  pxRect(ctx, headX + 4, headY - 4, 3, 3, P, '#010102');
  // Tiny jittering staring pupils
  const pupilJ = Math.sin(tSec * 29) > 0.7 ? 1 : 0;
  pxRect(ctx, headX + pupilJ, headY - 3, 1, 1, P, '#ffffff');
  pxRect(ctx, headX + 5, headY - 3, 1, 1, P, '#ffffff');
  // Black tears/oil streaming straight down from both sockets!
  pxRect(ctx, headX, headY - 1, 1, 4, P, C_OUT);
  pxRect(ctx, headX + 5, headY - 1, 1, 4, P, C_OUT);

  // UNHINGED ELONGATED VERTICAL JAW (rips wide open during lunge/warning/screech!)
  const jawDrop = isWarning || isLunging ? 8 : isVulnerable ? 5 : 3 + Math.round(Math.abs(Math.sin(tSec * 6.5)) * 2);
  // Gaping dark-crimson gullet interior
  pxRect(ctx, headX - 3, headY + 1, 10, jawDrop + 2, P, C_OUT);
  pxRect(ctx, headX - 2, headY + 1, 8, jawDrop, P, C_FLESH_D);
  pxRect(ctx, headX - 1, headY + 2, 6, Math.max(1, jawDrop - 2), P, C_FLESH);
  // Lower stretched dripping black mandible
  pxRect(ctx, headX - 3, headY + 1 + jawDrop, 10, 3, P, C_OUT);
  pxRect(ctx, headX - 2, headY + 1 + jawDrop, 8, 1, P, C_MID);
  // Uneven jagged pale pixel teeth (upper + lower fangs!)
  pxRect(ctx, headX - 1, headY + 1, 1, 2, P, C_BONE);
  pxRect(ctx, headX + 1, headY + 1, 1, 3, P, C_BONE);
  pxRect(ctx, headX + 3, headY + 1, 1, 2, P, C_BONE);
  pxRect(ctx, headX + 5, headY + 1, 1, 3, P, C_BONE);
  pxRect(ctx, headX, headY + jawDrop - 1, 1, 2, P, C_BONE_D);
  pxRect(ctx, headX + 2, headY + jawDrop - 1, 1, 2, P, C_BONE);
  pxRect(ctx, headX + 4, headY + jawDrop - 1, 1, 2, P, C_BONE_D);
  // Drooling wet slime strings hanging off unhinged chin!
  pxRect(ctx, headX - 1, headY + 4 + jawDrop, 1, 3 + Math.round(Math.sin(tSec * 10) * 1.5), P, C_OUT);
  pxRect(ctx, headX + 3, headY + 4 + jawDrop, 1, 4 + Math.round(Math.cos(tSec * 12) * 1.5), P, C_FLESH_D);

  // === FRONT LIMBS (drawn over torso for rich 3D depth!) ===
  drawHumanLeg(s1, lift1, false);
  drawHumanArm(s1, lift1, false, isWarning);

  ctx.restore();
}

/** Draw all world-space elements of Hắc Nịch Thể (NPC, Transformation, Pixel Horror, Gore, Trails, Tendrils, Player Shreds) */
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
    const a = Math.max(0, 1 - ageP) * 0.74;
    const rx = Math.round(tr.r);
    const ry = Math.round(tr.r * 0.52);
    ctx.fillStyle = `rgba(6, 6, 10, ${a.toFixed(3)})`;
    ctx.fillRect(Math.round(tr.x - rx), Math.round(tr.y - ry * 0.5), rx * 2, ry);
    ctx.fillRect(Math.round(tr.x - rx * 0.7), Math.round(tr.y - ry * 0.8), Math.round(rx * 1.4), Math.round(ry * 1.6));
    ctx.fillStyle = `rgba(170, 190, 215, ${(a * 0.28).toFixed(3)})`;
    ctx.fillRect(Math.round(tr.x - rx * 0.35), Math.round(tr.y - 1), Math.max(3, Math.round(rx * 0.45)), 2);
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
      // Stage 1: Convulsion, neck snap & black slime oozing from eyes/mouth
      const p = el / 750;
      const sx = (Math.random() - 0.5) * (4 + p * 8);
      const sy = (Math.random() - 0.5) * (3 + p * 6);
      drawDisguisedNpc(ctx, st.x, st.y, tSec, sx, sy, p > 0.35, p, 0);
    } else if (el < 1550) {
      // Stage 2: Torso literally splits open vertically from inside!
      const p = (el - 750) / 800;
      const splitGap = 3 + p * 24;
      drawDisguisedNpc(ctx, st.x, st.y, tSec, (Math.random() - 0.5) * 6, 0, true, 1, splitGap);
    } else if (el < 2250) {
      // Stage 3: Towering pixel-art humanoid nightmare climbs up out of split human shell!
      const p = (el - 1550) / 700;
      const ang = Math.atan2(playerY - st.y, playerX - st.x);
      drawPixelHollowHorror(ctx, st.x, st.y - p * 16, ang, tSec * 5, tSec, 0.06, false, false, false, false, 0.45 + p * 0.72);
    } else {
      // Stage 4: Massive hunched spine slams into low acoustic ceiling -> plaster dust showers down -> drops onto hands & knees!
      const p = Math.min(1, (el - 2250) / 650);
      const ang = Math.atan2(playerY - st.y, playerX - st.x);
      ctx.fillStyle = 'rgba(224, 214, 168, 0.88)';
      for (let i = 0; i < 30; i++) {
        const dx = st.x + Math.sin(i * 19.7) * 86;
        const dy = st.y - 118 + ((p * 135 + i * 11) % 135);
        ctx.fillRect(Math.round(dx), Math.round(dy), i % 3 === 0 ? 6 : 3, i % 3 === 0 ? 6 : 3);
      }
      drawPixelHollowHorror(ctx, st.x, st.y, ang, tSec * 9, tSec, 0.08 + p * 0.92, p > 0.65, false, false, false, 1.18);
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
    const isVulnerable = now < st.vulnerableUntil || now < st.staggerUntil;

    drawPixelHollowHorror(
      ctx,
      st.x,
      st.y,
      st.angle,
      st.stridePhase,
      tSec,
      1,
      isWarning,
      isLunging,
      isVulnerable,
      now < st.hitFlashUntil,
      1.22
    );

    // Towering Horror HP Bar & Counterplay State Cue above giant pixel monster
    const hpPct = Math.max(0, Math.min(1, st.hp / Math.max(1, st.maxHp)));
    const bw = 124;
    const bx = Math.round(st.x - bw / 2);
    const by = Math.round(st.y - 114);
    ctx.fillStyle = 'rgba(8, 6, 10, 0.92)';
    ctx.fillRect(bx - 2, by - 2, bw + 4, 11);
    ctx.fillStyle = isVulnerable ? '#f59e0b' : '#be123c';
    ctx.fillRect(bx, by, Math.round(bw * hpPct), 7);
    ctx.font = 'bold 12px monospace';
    ctx.textAlign = 'center';
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#050508';
    const statusTxt = isWarning
      ? '⚠ SẮP VỒ — NÉ NGAY! (K)'
      : isVulnerable
        ? 'HẮC NỊCH THỂ · CHOÁNG (x1.5 DMG!)'
        : 'HẮC NỊCH THỂ';
    ctx.strokeText(statusTxt, st.x, by - 7);
    ctx.fillStyle = isWarning ? '#ff4d6d' : isVulnerable ? '#fde047' : '#f8fafc';
    ctx.fillText(statusTxt, st.x, by - 7);
  } else if (st.phase === 'dead') {
    const deadP = Math.min(1, (now - st.deadAt) / 3000);
    ctx.fillStyle = `rgba(6, 6, 9, ${(0.9 * (1 - deadP * 0.4)).toFixed(2)})`;
    ctx.beginPath();
    ctx.ellipse(st.x, st.y + 16, 78 + deadP * 40, 36 + deadP * 18, 0, 0, Math.PI * 2);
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

  // 1.5) Live Escape / Survival Hint Bar during Hunting so player knows how to ESCAPE or FIGHT!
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
