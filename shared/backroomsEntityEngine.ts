// Independent Predator AI Engine for The Backrooms Level 0 — "Hắc Nịch Thể (The Hollow)"
// Zero DO/SQLite storage, deterministic infinite-chunk A* corridor pathfinding,
// distant human-voice mimicry lure, 4-stage body-horror transformation, fair & terrifying
// low-ceiling humanoid crawler chase with REAL Escape (break LOS + distance) & Kill counterplay!

import {
  BR_CHUNK_PX,
  BR_SPAWN,
  BR_TILE,
  clampToNearestBackroomsFloor,
  isBackroomsTileWall,
  isBackroomsWalkable,
  resolveBackroomsMove,
} from './backroomsGen';

export type HollowPhase =
  | 'dormant'
  | 'luring'
  | 'dialogue'
  | 'transforming'
  | 'hunting'
  | 'dead';

export interface HollowSlimeTrail {
  x: number;
  y: number;
  r: number;
  bornAt: number;
  maxAgeMs: number;
}

export interface HollowGoreParticle {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  size: number;
  color: string;
  stuck: boolean;
}

export interface HollowTendrilShot {
  id: number;
  x: number;
  y: number;
  tx: number;
  ty: number;
  bornAt: number;
  durationMs: number;
  hitApplied: boolean;
}

export interface HollowEntityState {
  phase: HollowPhase;
  enteredAt: number; // performance.now()
  x: number;
  y: number;
  vx: number;
  vy: number;
  angle: number;
  stridePhase: number;
  hp: number;
  maxHp: number;
  npcName: string;
  // Transformation & Death timers (performance.now())
  transformStartedAt: number;
  deadAt: number;
  // Lure voice mimicry
  nextLureChatAt: number;
  lureChatIdx: number;
  // A* pathfinding cache
  path: { x: number; y: number }[];
  lastRepathAt: number;
  // Combat AI abilities & counterplay windows
  lungeWindupUntil: number;
  lungeUntil: number;
  lungeDirX: number;
  lungeDirY: number;
  lungeHitDone: boolean;
  nextLungeAt: number;
  vulnerableUntil: number; // Post-lunge exhaustion window (takes 1.5x CRIT damage!)
  meleeWindupUntil: number; // Clear 0.42s claw windup before melee bite so player can dodge!
  meleeStrikePending: boolean;
  recoilUntil: number; // Post-hit separation recoil so monster NEVER glues onto player!
  nextTendrilAt: number;
  nextBlackoutAt: number;
  blackoutUntil: number;
  lastMeleeAt: number;
  hitFlashUntil: number;
  staggerUntil: number;
  flinchUntil: number;
  // Escape / Break-LOS stealth tracker
  losDurationMs: number;
  lostSightMs: number; // Reaches 6500ms while out of LOS & >720px -> player ESCAPES!
  escapeProgress: number; // 0..1 UI progress while shaking pursuit
  dormantUntil: number;
  // Visual persistence arrays
  trails: HollowSlimeTrail[];
  gore: HollowGoreParticle[];
  tendril: HollowTendrilShot | null;
  lastTrailAt: number;
  // Corpse shell location left behind after ripping out of NPC
  corpseX: number;
  corpseY: number;
  // Player combat state inside Backrooms
  playerSlowUntil: number;
  // Shred-death animation state
  playerDeathActive: boolean;
  playerDeathStartedAt: number;
  playerDeathModalFired: boolean;
  playerDeathX: number;
  playerDeathY: number;
  playerShreds: HollowGoreParticle[];
}

export interface HollowStepOutput {
  chatBroadcast?: { sender: string; text: string; distorted: boolean };
  sfxCue?: 'lure_cry' | 'rip' | 'screech' | 'lunge' | 'tendril' | 'blackout' | 'maul' | 'shred_death' | 'hollow_die';
  playerDamagePct?: number;
  cameraShake?: number;
  playerKilled?: boolean;
  openDeathModal?: boolean;
  hollowDefeated?: boolean;
  escapedPursuit?: boolean;
  floatingText?: { x: number; y: number; text: string; color: string };
}

const LURE_CHAT_LINES = [
  'Cứu... cứu tôi với... có ai ở xa phía kia không...?',
  'Làm ơn... tôi bị lạc sâu trong mê cung vàng này rồi... xa lắm...',
  'Đạo hữu ơi! Tôi nghe tiếng bước chân vọng lại... theo hướng này cứu tôi với!',
  'Đừng bỏ tôi lại một mình trong này... tôi không tự đi nổi nữa...',
  'Ở sâu trong hành lang phía trước... làm ơn lại đây giúp tôi...',
];

const CHASE_MIMIC_LINES = [
  'CỨU... TÔI... VỚI... CHẠY ĐÂU VẬY ĐẠO HỮU?',
  'Ở ĐÂY NÈ... ĐỪNG QUAY ĐẦU LẠI...',
  'CƠ THỂ NGƯƠI... ĐỨNG LẠI ĐỂ TA MẶC THỬ...',
  'CÓ AI Ở ĐÓ KHÔNG? ... TA NGHE THẤY TIẾNG THỞ CỦA NGƯƠI...',
  'GIÚP TÔI VỚI... GIÚP TÔI VỚI... GIÚP TÔI VỚI...',
];

export function createInitialHollowState(now: number, playerPower: number): HollowEntityState {
  // Balanced & killable boss HP (~15-25s of skilled kiting + skill combos)
  const scaledHp = Math.max(42_000, Math.round(Math.max(8_000, playerPower) * 11));
  return {
    phase: 'dormant',
    enteredAt: now,
    x: BR_SPAWN.x,
    y: BR_SPAWN.y,
    vx: 0,
    vy: 0,
    angle: 0,
    stridePhase: 0,
    hp: scaledHp,
    maxHp: scaledHp,
    npcName: 'Lâm Thanh · Đệ Tử Lạc Đường',
    transformStartedAt: 0,
    deadAt: 0,
    nextLureChatAt: now + 14000,
    lureChatIdx: 0,
    path: [],
    lastRepathAt: 0,
    lungeWindupUntil: 0,
    lungeUntil: 0,
    lungeDirX: 1,
    lungeDirY: 0,
    lungeHitDone: false,
    nextLungeAt: 0,
    vulnerableUntil: 0,
    meleeWindupUntil: 0,
    meleeStrikePending: false,
    recoilUntil: 0,
    nextTendrilAt: 0,
    nextBlackoutAt: 0,
    blackoutUntil: 0,
    lastMeleeAt: 0,
    hitFlashUntil: 0,
    staggerUntil: 0,
    flinchUntil: 0,
    losDurationMs: 0,
    lostSightMs: 0,
    escapeProgress: 0,
    dormantUntil: 0,
    trails: [],
    gore: [],
    tendril: null,
    lastTrailAt: 0,
    corpseX: 0,
    corpseY: 0,
    playerSlowUntil: 0,
    playerDeathActive: false,
    playerDeathStartedAt: 0,
    playerDeathModalFired: false,
    playerDeathX: 0,
    playerDeathY: 0,
    playerShreds: [],
  };
}

/** Find an open walkable floor spot DEEP inside Level 0 at distance [minDist..maxDist] from player */
function findLureSpawnNearPlayer(px: number, py: number, facing: string, minDist = 1750, maxDist = 2400): { x: number; y: number } {
  const baseAng =
    facing === 'left' ? Math.PI : facing === 'up' ? -Math.PI / 2 : facing === 'down' ? Math.PI / 2 : 0;
  for (let attempt = 0; attempt < 36; attempt++) {
    const spread = attempt < 14 ? 1.15 : Math.PI * 2;
    const ang = baseAng + (Math.random() - 0.5) * spread;
    const dist = minDist + Math.random() * (maxDist - minDist);
    const tx = Math.floor((px + Math.cos(ang) * dist) / BR_TILE);
    const ty = Math.floor((py + Math.sin(ang) * dist) / BR_TILE);
    const wx = tx * BR_TILE + BR_TILE * 0.5;
    const wy = ty * BR_TILE + BR_TILE * 0.5;
    if (isBackroomsWalkable(wx, wy, 24)) {
      // Prefer a wide room spot with at least 3 open neighbor tiles so the transformation is clearly visible!
      let openNeighbors = 0;
      if (!isBackroomsTileWall(tx + 1, ty)) openNeighbors++;
      if (!isBackroomsTileWall(tx - 1, ty)) openNeighbors++;
      if (!isBackroomsTileWall(tx, ty + 1)) openNeighbors++;
      if (!isBackroomsTileWall(tx, ty - 1)) openNeighbors++;
      if (openNeighbors >= 3) return { x: wx, y: wy };
    }
  }
  return clampToNearestBackroomsFloor(px + Math.cos(baseAng) * 1920, py + Math.sin(baseAng) * 1920);
}

/** Fast bounded A* pathfinder across infinite Backrooms tiles (max 240 nodes — <0.25ms!) */
function computeBackroomsAStar(
  sx: number,
  sy: number,
  gx: number,
  gy: number
): { x: number; y: number }[] {
  const stx = Math.floor(sx / BR_TILE);
  const sty = Math.floor(sy / BR_TILE);
  const gtx = Math.floor(gx / BR_TILE);
  const gty = Math.floor(gy / BR_TILE);
  if (stx === gtx && sty === gty) return [{ x: gx, y: gy }];

  const key = (tx: number, ty: number) => `${tx},${ty}`;
  const startKey = key(stx, sty);
  const goalKey = key(gtx, gty);

  interface Node {
    tx: number;
    ty: number;
    g: number;
    f: number;
  }
  const open: Node[] = [{ tx: stx, ty: sty, g: 0, f: Math.abs(gtx - stx) + Math.abs(gty - sty) }];
  const gScore = new Map<string, number>([[startKey, 0]]);
  const cameFrom = new Map<string, string>();
  const closed = new Set<string>();

  const dirs = [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ];

  let bestKey = startKey;
  let bestH = Math.abs(gtx - stx) + Math.abs(gty - sty);
  let expanded = 0;

  while (open.length > 0 && expanded < 240) {
    let bestIdx = 0;
    for (let i = 1; i < open.length; i++) {
      if (open[i].f < open[bestIdx].f) bestIdx = i;
    }
    const cur = open.splice(bestIdx, 1)[0];
    const ck = key(cur.tx, cur.ty);
    if (closed.has(ck)) continue;
    closed.add(ck);
    expanded++;

    const h = Math.abs(gtx - cur.tx) + Math.abs(gty - cur.ty);
    if (h < bestH) {
      bestH = h;
      bestKey = ck;
    }
    if (ck === goalKey) {
      bestKey = goalKey;
      break;
    }

    for (const [dx, dy] of dirs) {
      const ntx = cur.tx + dx;
      const nty = cur.ty + dy;
      const nk = key(ntx, nty);
      if (closed.has(nk)) continue;
      if (isBackroomsTileWall(ntx, nty)) continue;
      const ng = cur.g + 1;
      const prevG = gScore.get(nk);
      if (prevG === undefined || ng < prevG) {
        gScore.set(nk, ng);
        cameFrom.set(nk, ck);
        open.push({ tx: ntx, ty: nty, g: ng, f: ng + Math.abs(gtx - ntx) + Math.abs(gty - nty) });
      }
    }
  }

  const out: { x: number; y: number }[] = [];
  let trace: string | undefined = bestKey;
  while (trace && trace !== startKey) {
    const [txs, tys] = trace.split(',');
    out.push({ x: Number(txs) * BR_TILE + BR_TILE * 0.5, y: Number(tys) * BR_TILE + BR_TILE * 0.5 });
    trace = cameFrom.get(trace);
  }
  out.reverse();
  if (bestKey === goalKey && out.length > 0) {
    out[out.length - 1] = { x: gx, y: gy };
  }
  return out;
}

/** Check line-of-sight between two world points in Level 0 */
export function hasBackroomsLineOfSight(x1: number, y1: number, x2: number, y2: number): boolean {
  const dist = Math.hypot(x2 - x1, y2 - y1);
  const steps = Math.max(1, Math.ceil(dist / 24));
  for (let i = 1; i < steps; i++) {
    const t = i / steps;
    const px = x1 + (x2 - x1) * t;
    const py = y1 + (y2 - y1) * t;
    if (isBackroomsTileWall(Math.floor(px / BR_TILE), Math.floor(py / BR_TILE))) {
      return false;
    }
  }
  return true;
}

/** Trigger the visceral 4-stage NPC body-horror rupture transformation! */
export function startHollowTransformation(st: HollowEntityState, now: number) {
  if (st.phase === 'transforming' || st.phase === 'hunting' || st.phase === 'dead') return;
  st.phase = 'transforming';
  st.transformStartedAt = now;
  st.corpseX = st.x;
  st.corpseY = st.y;
  st.gore = [];
  st.trails = [{ x: st.x, y: st.y + 10, r: 30, bornAt: now, maxAgeMs: 50000 }];
}

/** Emergency Spirit Repel when player drinks Heal Potion / Almond Water! Pushes monster back & staggers it! */
export function repelHollowFromPlayer(
  st: HollowEntityState,
  px: number,
  py: number,
  now: number
): boolean {
  st.playerSlowUntil = 0; // Cleanse tar slow immediately
  if (st.phase !== 'hunting' || st.playerDeathActive) return false;
  const dx = st.x - px;
  const dy = st.y - py;
  const dist = Math.hypot(dx, dy);
  if (dist > 280) return false;
  const nx = dist > 1 ? dx / dist : 1;
  const ny = dist > 1 ? dy / dist : 0;
  const pushed = resolveBackroomsMove(st.x, st.y, st.x + nx * 105, st.y + ny * 105, 18);
  st.x = pushed.x;
  st.y = pushed.y;
  st.staggerUntil = Math.max(st.staggerUntil, now + 1550);
  st.vulnerableUntil = Math.max(st.vulnerableUntil, now + 1700);
  st.lungeWindupUntil = 0;
  st.lungeUntil = 0;
  st.meleeWindupUntil = 0;
  st.meleeStrikePending = false;
  st.recoilUntil = Math.max(st.recoilUntil, now + 900);
  st.hitFlashUntil = now + 220;
  return true;
}

/** Spawn 148 gruesome shredding fragments when The Hollow kills the player! */
export function triggerPlayerShredDeath(st: HollowEntityState, px: number, py: number, now: number) {
  if (st.playerDeathActive) return;
  st.playerDeathActive = true;
  st.playerDeathStartedAt = now;
  st.playerDeathModalFired = false;
  st.playerDeathX = px;
  st.playerDeathY = py;
  st.playerShreds = [];
  const palette = ['#8c0818', '#b91c1c', '#dc2626', '#450a0a', '#0c0c0f', '#1f2937', '#e5d8c5', '#3b4f78'];
  for (let i = 0; i < 148; i++) {
    const ang = Math.random() * Math.PI * 2;
    const spd = 75 + Math.random() * 340;
    st.playerShreds.push({
      x: px + (Math.random() - 0.5) * 18,
      y: py + (Math.random() - 0.5) * 18,
      z: 10 + Math.random() * 24,
      vx: Math.cos(ang) * spd,
      vy: Math.sin(ang) * spd * 0.85,
      vz: 90 + Math.random() * 230,
      size: i % 5 === 0 ? 6 : i % 2 === 0 ? 4 : 3,
      color: palette[i % palette.length],
      stuck: false,
    });
  }
}

/** Spawn NPC rupture gore burst right at the 750ms torso-split frame */
function spawnNpcRuptureGore(st: HollowEntityState) {
  const colors = ['#7f0a17', '#b91c1c', '#0b0b0e', '#17171c', '#334e7c', '#d6c7b2'];
  for (let i = 0; i < 88; i++) {
    const ang = Math.random() * Math.PI * 2;
    const spd = 55 + Math.random() * 240;
    st.gore.push({
      x: st.corpseX + (Math.random() - 0.5) * 16,
      y: st.corpseY + (Math.random() - 0.5) * 14,
      z: 14 + Math.random() * 22,
      vx: Math.cos(ang) * spd,
      vy: Math.sin(ang) * spd * 0.8,
      vz: 75 + Math.random() * 185,
      size: i % 4 === 0 ? 6 : 4,
      color: colors[i % colors.length],
      stuck: false,
    });
  }
}

/** Step gore particle physics (gravity + splatter bounce onto damp carpet) */
function stepGoreParticles(list: HollowGoreParticle[], dt: number) {
  for (const g of list) {
    if (g.stuck) continue;
    g.x += g.vx * dt;
    g.y += g.vy * dt;
    g.vz -= 540 * dt;
    g.z += g.vz * dt;
    if (g.z <= 0) {
      g.z = 0;
      g.vx *= 0.25;
      g.vy *= 0.25;
      if (Math.hypot(g.vx, g.vy) < 14) {
        g.stuck = true;
      } else {
        g.vz = Math.abs(g.vz) * 0.18;
      }
    }
  }
}

/** Apply player skill/basic attack damage against The Hollow in Level 0 (with knockback, interrupt & vulnerable 1.5x CRIT!) */
export function applyPlayerAttackToHollow(
  st: HollowEntityState,
  px: number,
  py: number,
  damage: number,
  range: number,
  now: number,
  isUlt: boolean
): { hit: boolean; dmg: number; killed: boolean; crit: boolean } {
  if (st.phase !== 'hunting' || st.hp <= 0 || st.playerDeathActive) {
    return { hit: false, dmg: 0, killed: false, crit: false };
  }
  const dx = st.x - px;
  const dy = st.y - py;
  const dist = Math.hypot(dx, dy);
  if (dist > range + 92) return { hit: false, dmg: 0, killed: false, crit: false };

  const isVulnerable = now < st.vulnerableUntil || now < st.staggerUntil;
  const critMult = isVulnerable ? 1.5 : 1;
  const dmg = Math.max(180, Math.round(damage * critMult));
  st.hp = Math.max(0, st.hp - dmg);
  st.hitFlashUntil = now + 145;

  // Knockback & counterplay flinch/interrupt!
  const nx = dist > 1 ? dx / dist : 1;
  const ny = dist > 1 ? dy / dist : 0;
  if (isUlt) {
    st.staggerUntil = Math.max(st.staggerUntil, now + 850);
    st.vulnerableUntil = Math.max(st.vulnerableUntil, now + 1100);
    st.lungeWindupUntil = 0;
    st.lungeUntil = 0;
    st.meleeWindupUntil = 0;
    st.meleeStrikePending = false;
    const kb = resolveBackroomsMove(st.x, st.y, st.x + nx * 62, st.y + ny * 62, 18);
    st.x = kb.x;
    st.y = kb.y;
  } else {
    st.flinchUntil = Math.max(st.flinchUntil, now + 220);
    const kb = resolveBackroomsMove(st.x, st.y, st.x + nx * 16, st.y + ny * 16, 18);
    st.x = kb.x;
    st.y = kb.y;
  }

  // Black tar + dark crimson hit-splatter
  for (let i = 0; i < (isUlt ? 16 : 6); i++) {
    const a = Math.random() * Math.PI * 2;
    const s = 48 + Math.random() * 140;
    st.gore.push({
      x: st.x,
      y: st.y,
      z: 18,
      vx: Math.cos(a) * s,
      vy: Math.sin(a) * s * 0.8,
      vz: 65 + Math.random() * 125,
      size: 4,
      color: i % 4 === 0 ? '#7f0a17' : i % 3 === 0 ? '#272b38' : '#060609',
      stuck: false,
    });
  }
  if (st.gore.length > 150) st.gore.splice(0, st.gore.length - 150);

  if (st.hp <= 0) {
    st.phase = 'dead';
    st.deadAt = now;
    st.vx = 0;
    st.vy = 0;
    st.tendril = null;
    st.escapeProgress = 0;
    return { hit: true, dmg, killed: true, crit: isVulnerable };
  }
  return { hit: true, dmg, killed: false, crit: isVulnerable };
}

/** Main 60fps AI Tick for Hắc Nịch Thể (The Hollow) */
export function stepHollowEngine(
  st: HollowEntityState,
  dt: number,
  now: number,
  px: number,
  py: number,
  playerFacing: string,
  playerGodMode: boolean,
  playerDashing: boolean
): HollowStepOutput {
  const out: HollowStepOutput = {};

  // Update lingering gore & trails
  if (st.gore.length > 0) stepGoreParticles(st.gore, dt);
  if (st.trails.length > 0) {
    st.trails = st.trails.filter((tr) => now - tr.bornAt < tr.maxAgeMs);
  }

  // Handle Player Shred-Death Sequence first!
  if (st.playerDeathActive) {
    stepGoreParticles(st.playerShreds, dt);
    const el = now - st.playerDeathStartedAt;
    if (el >= 2100 && !st.playerDeathModalFired) {
      st.playerDeathModalFired = true;
      out.openDeathModal = true;
    }
    return out;
  }

  if (st.phase === 'dead') {
    return out;
  }

  // 1) DORMANT -> Activate distant lure after exploring deep (>= 2.2 chunks or 20s inside Level 0, respecting escape cooldown)
  if (st.phase === 'dormant') {
    if (now < st.dormantUntil) return out;
    const distFromSpawn = Math.hypot(px - BR_SPAWN.x, py - BR_SPAWN.y);
    if (distFromSpawn >= BR_CHUNK_PX * 2.2 || now - st.enteredAt >= 20000) {
      const spawn = findLureSpawnNearPlayer(px, py, playerFacing, 1750, 2400);
      st.x = spawn.x;
      st.y = spawn.y;
      st.phase = 'luring';
      st.nextLureChatAt = now + 12500;
      st.lureChatIdx = 1;
      out.chatBroadcast = {
        sender: '???',
        text: LURE_CHAT_LINES[0],
        distorted: false,
      };
      out.sfxCue = 'lure_cry';
    }
    return out;
  }

  // 2) LURING (Disguised as trapped cultivator NPC FAR AWAY deep in the corridors!)
  if (st.phase === 'luring') {
    const d = Math.hypot(px - st.x, py - st.y);
    // Only relocate if player wandered way off in the total opposite direction (> 4400px)
    if (d > 4400) {
      const resp = findLureSpawnNearPlayer(px, py, playerFacing, 1750, 2350);
      st.x = resp.x;
      st.y = resp.y;
    }
    if (now >= st.nextLureChatAt && d > 140) {
      st.nextLureChatAt = now + 11500 + Math.random() * 5000;
      const line = LURE_CHAT_LINES[st.lureChatIdx % LURE_CHAT_LINES.length];
      st.lureChatIdx++;
      out.chatBroadcast = {
        sender: d < 540 ? 'Lâm Thanh' : '???',
        text: line,
        distorted: d < 320,
      };
      out.sfxCue = 'lure_cry';
    }
    return out;
  }

  // 3) DIALOGUE (Player is talking to the disguised NPC)
  if (st.phase === 'dialogue') {
    return out;
  }

  // 4) TRANSFORMING (2.9s 4-stage body-horror rupture & ceiling crouch)
  if (st.phase === 'transforming') {
    const el = now - st.transformStartedAt;
    if (el >= 750 && st.gore.length === 0) {
      spawnNpcRuptureGore(st);
      out.sfxCue = 'rip';
      out.cameraShake = 16;
    }
    if (el >= 2250 && el - dt * 1000 < 2250) {
      out.sfxCue = 'screech';
      out.cameraShake = 13;
      out.chatBroadcast = {
        sender: 'HẮC NỊCH THỂ',
        text: 'CỨU... TÔI... VỚI!! ... CẢM ƠN ĐÃ TỚI!!',
        distorted: true,
      };
    }
    if (el >= 2900) {
      st.phase = 'hunting';
      st.nextLungeAt = now + 4200;
      st.nextTendrilAt = now + 6200;
      st.nextBlackoutAt = now + 9500;
      st.lastRepathAt = 0;
      st.losDurationMs = 0;
      st.lostSightMs = 0;
      st.escapeProgress = 0;
    }
    return out;
  }

  // 5) HUNTING — Intense, Fair Predator AI with REAL Escape (break LOS!) & Counterplay!
  const distToPlayer = Math.hypot(px - st.x, py - st.y);
  const los = distToPlayer < 480 && hasBackroomsLineOfSight(st.x, st.y, px, py);

  if (los) {
    st.losDurationMs = Math.min(4000, st.losDurationMs + dt * 1000);
    st.lostSightMs = Math.max(0, st.lostSightMs - dt * 1500);
  } else {
    st.losDurationMs = Math.max(0, st.losDurationMs - dt * 1600);
    if (distToPlayer >= 280) {
      // Faster escape gauge when player breaks LOS and puts distance between them!
      const rate = distToPlayer >= 680 ? 1.6 : distToPlayer >= 460 ? 1.2 : 0.8;
      st.lostSightMs += dt * 1000 * rate;
    }
  }
  st.escapeProgress = Math.max(0, Math.min(1, st.lostSightMs / 5000));

  // SUCCESSFUL ESCAPE! Player broke line-of-sight and outmaneuvered it through the maze!
  if (st.lostSightMs >= 5000 && !los && distToPlayer >= 460) {
    st.phase = 'dormant';
    st.dormantUntil = now + 45000; // Safe breathing room for 45s to hunt Exit Door or Almond Water!
    st.lostSightMs = 0;
    st.escapeProgress = 0;
    st.path = [];
    st.tendril = null;
    st.blackoutUntil = 0;
    st.lungeWindupUntil = 0;
    st.lungeUntil = 0;
    st.meleeWindupUntil = 0;
    st.meleeStrikePending = false;
    st.recoilUntil = 0;
    out.escapedPursuit = true;
    out.floatingText = { x: px, y: py - 42, text: 'ĐÃ CẮT ĐUÔI HẮC NỊCH THỂ!', color: '#72ffe0' };
    return out;
  }

  // Update active Tendril Snare projectile
  if (st.tendril) {
    const tEl = now - st.tendril.bornAt;
    if (tEl >= st.tendril.durationMs) {
      st.tendril = null;
    } else if (!st.tendril.hitApplied && tEl >= 180 && tEl <= 420) {
      const ax = st.tendril.x;
      const ay = st.tendril.y;
      const bx = st.tendril.tx;
      const by = st.tendril.ty;
      const abx = bx - ax;
      const aby = by - ay;
      const lenSq = Math.max(1, abx * abx + aby * aby);
      const proj = Math.max(0, Math.min(1, ((px - ax) * abx + (py - ay) * aby) / lenSq));
      const dSeg = Math.hypot(px - (ax + abx * proj), py - (ay + aby * proj));
      if (dSeg <= 32 && !playerDashing) {
        st.tendril.hitApplied = true;
        st.playerSlowUntil = now + 1200; // Shorter fair slow (35% in GameCanvas)
        if (!playerGodMode) {
          out.playerDamagePct = 0.12;
          out.cameraShake = 8;
          out.floatingText = { x: px, y: py - 38, text: 'TRÓI HẮC DỊCH! -12%', color: '#ff4d6d' };
        }
      }
    }
  }

  // Trigger Ability: Fluorescent Blackout (plunge corridor into dark!)
  if (now >= st.nextBlackoutAt && distToPlayer < 500 && now > st.staggerUntil) {
    st.blackoutUntil = now + 2400;
    st.nextBlackoutAt = now + 15000;
    out.sfxCue = 'blackout';
    out.chatBroadcast = {
      sender: 'HẮC NỊCH THỂ',
      text: CHASE_MIMIC_LINES[Math.floor(Math.random() * CHASE_MIMIC_LINES.length)],
      distorted: true,
    };
  }

  // Trigger Ability: Viscous Tendril Snare down straight corridor
  if (
    now >= st.nextTendrilAt &&
    now > st.lungeUntil &&
    now > st.lungeWindupUntil &&
    now > st.staggerUntil &&
    now > st.vulnerableUntil &&
    los &&
    distToPlayer >= 165 &&
    distToPlayer <= 350
  ) {
    st.nextTendrilAt = now + 8200;
    const ang = Math.atan2(py - st.y, px - st.x);
    st.tendril = {
      id: Math.floor(now),
      x: st.x,
      y: st.y,
      tx: st.x + Math.cos(ang) * Math.min(350, distToPlayer + 45),
      ty: st.y + Math.sin(ang) * Math.min(350, distToPlayer + 45),
      bornAt: now,
      durationMs: 600,
      hitApplied: false,
    };
    out.sfxCue = 'tendril';
  }

  // Trigger Ability: Telegraphed Viscous Lunge Pounce (0.65s windup -> 0.42s lunge -> 1.15s EXHAUSTED vulnerable window!)
  if (
    now >= st.nextLungeAt &&
    now > st.staggerUntil &&
    now > st.vulnerableUntil &&
    now > st.recoilUntil &&
    !st.meleeStrikePending &&
    los &&
    distToPlayer >= 150 &&
    distToPlayer <= 310
  ) {
    const ang = Math.atan2(py - st.y, px - st.x);
    st.lungeDirX = Math.cos(ang);
    st.lungeDirY = Math.sin(ang);
    st.angle = ang;
    st.lungeWindupUntil = now + 650;
    st.lungeUntil = now + 1070;
    st.vulnerableUntil = now + 2220; // 1.15s panting recovery after pounce — 1.5x CRIT counter window!
    st.lungeHitDone = false;
    st.nextLungeAt = now + 8200;
    out.sfxCue = 'lunge';
  }

  // Trigger Telegraphed Melee Claw Strike (0.42s visible claw-raise + minimum 1.85s interval + recoil step-back!)
  if (
    !st.meleeStrikePending &&
    distToPlayer <= 86 &&
    now >= st.lastMeleeAt + 1850 &&
    now > st.staggerUntil &&
    now > st.lungeUntil &&
    now > st.lungeWindupUntil &&
    now > st.recoilUntil
  ) {
    st.meleeStrikePending = true;
    st.meleeWindupUntil = now + 420;
    st.angle = Math.atan2(py - st.y, px - st.x);
  }

  if (st.meleeStrikePending && now >= st.meleeWindupUntil) {
    st.meleeStrikePending = false;
    st.lastMeleeAt = now;
    if (distToPlayer <= 90 && !playerDashing) {
      out.sfxCue = 'maul';
      out.cameraShake = 11;
      // Post-bite separation recoil so it NEVER glues onto the player!
      st.recoilUntil = now + 950;
      const rx = distToPlayer > 1 ? (st.x - px) / distToPlayer : 1;
      const ry = distToPlayer > 1 ? (st.y - py) / distToPlayer : 0;
      const back = resolveBackroomsMove(st.x, st.y, st.x + rx * 52, st.y + ry * 52, 18);
      st.x = back.x;
      st.y = back.y;
      if (!playerGodMode) {
        out.playerDamagePct = 0.20;
      }
    }
  }

  // HARD MINIMUM SEPARATION: NEVER walk on top of the player's body ("không dính vô người")!
  const MIN_STANDOFF = 64;
  if (now >= st.lungeUntil && distToPlayer > 0.5 && distToPlayer < MIN_STANDOFF) {
    const pushOut = Math.min(28, (MIN_STANDOFF - distToPlayer) * Math.min(1, dt * 10));
    const ux = (st.x - px) / distToPlayer;
    const uy = (st.y - py) / distToPlayer;
    const pushed = resolveBackroomsMove(st.x, st.y, st.x + ux * pushOut, st.y + uy * pushOut, 18);
    st.x = pushed.x;
    st.y = pushed.y;
  }

  // Movement physics — Fair & NERFED speed! Base 162, LOS stalk 192 (always slower than player 230 walk!), stops cleanly at standoff 68px!
  let moveX = 0;
  let moveY = 0;
  let speed = st.losDurationMs > 1600 ? 192 : 162;

  if (now < st.staggerUntil) {
    speed = 0;
  } else if (now < st.lungeWindupUntil || st.meleeStrikePending) {
    speed = 0;
    st.angle = Math.atan2(py - st.y, px - st.x);
  } else if (now < st.lungeUntil) {
    speed = distToPlayer < 52 ? 80 : 350;
    moveX = st.lungeDirX;
    moveY = st.lungeDirY;
  } else if (now < st.recoilUntil) {
    // Slow backing-off recovery right after striking player
    speed = 35;
    if (distToPlayer < 90 && distToPlayer > 1) {
      moveX = (st.x - px) / distToPlayer;
      moveY = (st.y - py) / distToPlayer;
    }
  } else if (now < st.vulnerableUntil) {
    // Exhausted panting recovery right after a pounce!
    speed = 42;
  } else if (distToPlayer <= 68) {
    // Hold melee standoff distance instead of glomming onto player's coordinates!
    speed = 0;
    st.angle = Math.atan2(py - st.y, px - st.x);
  } else {
    if (now < st.flinchUntil) speed *= 0.52;
    if (los && distToPlayer < 260) {
      const ang = Math.atan2(py - st.y, px - st.x);
      moveX = Math.cos(ang);
      moveY = Math.sin(ang);
      st.angle = ang;
    } else {
      if (now - st.lastRepathAt >= 280 || st.path.length === 0) {
        st.lastRepathAt = now;
        st.path = computeBackroomsAStar(st.x, st.y, px, py);
      }
      while (st.path.length > 0 && Math.hypot(st.path[0].x - st.x, st.path[0].y - st.y) < 26) {
        st.path.shift();
      }
      const nextWp = st.path[0] || { x: px, y: py };
      const ang = Math.atan2(nextWp.y - st.y, nextWp.x - st.x);
      moveX = Math.cos(ang);
      moveY = Math.sin(ang);
      st.angle = ang;
    }
  }

  if (speed > 0 && (moveX !== 0 || moveY !== 0)) {
    const res = resolveBackroomsMove(st.x, st.y, st.x + moveX * speed * dt, st.y + moveY * speed * dt, 18);
    st.vx = (res.x - st.x) / Math.max(0.001, dt);
    st.vy = (res.y - st.y) / Math.max(0.001, dt);
    st.x = res.x;
    st.y = res.y;
    st.stridePhase += dt * (speed / 38);

    // Leave wide glistening black wet slime puddles & droplets along carpet
    if (now - st.lastTrailAt >= (now < st.lungeUntil ? 60 : 145)) {
      st.lastTrailAt = now;
      st.trails.push({
        x: st.x + (Math.random() - 0.5) * 34,
        y: st.y + 20 + (Math.random() - 0.5) * 14,
        r: now < st.lungeUntil ? 20 + Math.random() * 10 : 13 + Math.random() * 8,
        bornAt: now,
        maxAgeMs: 7000,
      });
      if (st.trails.length > 48) st.trails.shift();
    }
  } else {
    st.vx = 0;
    st.vy = 0;
  }

  // Lunge Pounce Contact Check (22% MaxHP, dodgeable with Dash K or stepping sideways! Triggers recoil so it doesn't glue!)
  if (now < st.lungeUntil && !st.lungeHitDone && distToPlayer <= 68 && !playerDashing) {
    st.lungeHitDone = true;
    st.lastMeleeAt = now;
    st.recoilUntil = now + 850;
    out.sfxCue = 'maul';
    out.cameraShake = 14;
    if (!playerGodMode) {
      out.playerDamagePct = 0.22;
    }
  }

  return out;
}
