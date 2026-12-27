// Independent Predator AI Engine for The Backrooms Level 0 — "Hắc Nịch Thể (The Hollow)"
// Zero DO/SQLite storage, deterministic infinite-chunk A* corridor pathfinding,
// human-voice mimicry lure, 4-stage body-horror transformation, low-ceiling high-speed crawl chase,
// and gruesome shred-death state machine.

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
  // Combat AI abilities
  lungeWindupUntil: number;
  lungeUntil: number;
  lungeDirX: number;
  lungeDirY: number;
  lungeHitDone: boolean;
  nextLungeAt: number;
  nextTendrilAt: number;
  nextBlackoutAt: number;
  blackoutUntil: number;
  nextAmbushAt: number;
  lastMeleeAt: number;
  hitFlashUntil: number;
  staggerUntil: number;
  // Visual persistence arrays
  trails: HollowSlimeTrail[];
  gore: HollowGoreParticle[];
  tendril: HollowTendrilShot | null;
  lastTrailAt: number;
  // Corpse shell location left behind after ripping out of NPC
  corpseX: number;
  corpseY: number;
  // Player combat state inside Backrooms (local HP synced with server maxHp)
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
  floatingText?: { x: number; y: number; text: string; color: string };
}

const LURE_CHAT_LINES = [
  'Cứu... cứu tôi với... có ai ở dưới này không...?',
  'Làm ơn... tôi bị lạc ở mấy hành lang vàng này lâu lắm rồi...',
  'Đạo hữu ơi! Tôi nghe thấy tiếng bước chân... lại đây giúp tôi với!',
  'Đừng bỏ tôi lại một mình ở đây... có ai không...?',
  'Hướng này nè... tôi không tự đứng dậy được... cứu tôi...',
];

const CHASE_MIMIC_LINES = [
  'CỨU... TÔI... VỚI... CHẠY ĐÂU VẬY ĐẠO HỮU?',
  'Ở ĐÂY NÈ... ĐỪNG QUAY ĐẦU LẠI...',
  'CƠ THỂ NGƯƠI... ĐỨNG LẠI ĐỂ TA MẶC THỬ...',
  'CÓ AI Ở ĐÓ KHÔNG? ... TA ĐANG NGAY SAU LƯNG NGƯƠI.',
  'GIÚP TÔI VỚI... GIÚP TÔI VỚI... GIÚP TÔI VỚI...',
];

export function createInitialHollowState(now: number, playerPower: number): HollowEntityState {
  // Scales fairly so low & high combatPower players both face a terrifying ~40-60s boss fight
  const scaledHp = Math.max(85_000, Math.round(Math.max(10_000, playerPower) * 28));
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
    nextLureChatAt: now + 9000,
    lureChatIdx: 0,
    path: [],
    lastRepathAt: 0,
    lungeWindupUntil: 0,
    lungeUntil: 0,
    lungeDirX: 1,
    lungeDirY: 0,
    lungeHitDone: false,
    nextLungeAt: 0,
    nextTendrilAt: 0,
    nextBlackoutAt: 0,
    blackoutUntil: 0,
    nextAmbushAt: 0,
    lastMeleeAt: 0,
    hitFlashUntil: 0,
    staggerUntil: 0,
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

/** Find an open walkable floor spot inside Level 0 at distance [minDist..maxDist] from player */
function findLureSpawnNearPlayer(px: number, py: number, facing: string, minDist = 660, maxDist = 940): { x: number; y: number } {
  const baseAng =
    facing === 'left' ? Math.PI : facing === 'up' ? -Math.PI / 2 : facing === 'down' ? Math.PI / 2 : 0;
  for (let attempt = 0; attempt < 28; attempt++) {
    const spread = attempt < 10 ? 0.9 : Math.PI * 2;
    const ang = baseAng + (Math.random() - 0.5) * spread;
    const dist = minDist + Math.random() * (maxDist - minDist);
    const tx = Math.floor((px + Math.cos(ang) * dist) / BR_TILE);
    const ty = Math.floor((py + Math.sin(ang) * dist) / BR_TILE);
    const wx = tx * BR_TILE + BR_TILE * 0.5;
    const wy = ty * BR_TILE + BR_TILE * 0.5;
    if (isBackroomsWalkable(wx, wy, 24)) {
      // Prefer a spot with at least 3 open neighbor tiles so the transformation is clearly visible!
      let openNeighbors = 0;
      if (!isBackroomsTileWall(tx + 1, ty)) openNeighbors++;
      if (!isBackroomsTileWall(tx - 1, ty)) openNeighbors++;
      if (!isBackroomsTileWall(tx, ty + 1)) openNeighbors++;
      if (!isBackroomsTileWall(tx, ty - 1)) openNeighbors++;
      if (openNeighbors >= 3) return { x: wx, y: wy };
    }
  }
  return clampToNearestBackroomsFloor(px + Math.cos(baseAng) * 720, py + Math.sin(baseAng) * 720);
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
    // Pick lowest f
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
  st.trails = [{ x: st.x, y: st.y + 8, r: 24, bornAt: now, maxAgeMs: 45000 }];
}

/** Spawn 140+ gruesome shredding fragments when The Hollow kills the player! */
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
  for (let i = 0; i < 72; i++) {
    const ang = Math.random() * Math.PI * 2;
    const spd = 45 + Math.random() * 210;
    st.gore.push({
      x: st.corpseX + (Math.random() - 0.5) * 12,
      y: st.corpseY + (Math.random() - 0.5) * 10,
      z: 14 + Math.random() * 18,
      vx: Math.cos(ang) * spd,
      vy: Math.sin(ang) * spd * 0.78,
      vz: 65 + Math.random() * 165,
      size: i % 4 === 0 ? 5 : 3.5,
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

/** Apply player skill/basic attack damage against The Hollow in Level 0 */
export function applyPlayerAttackToHollow(
  st: HollowEntityState,
  px: number,
  py: number,
  damage: number,
  range: number,
  now: number,
  isUlt: boolean
): { hit: boolean; dmg: number; killed: boolean } {
  if (st.phase !== 'hunting' || st.hp <= 0 || st.playerDeathActive) {
    return { hit: false, dmg: 0, killed: false };
  }
  const dist = Math.hypot(st.x - px, st.y - py);
  if (dist > range + 84) return { hit: false, dmg: 0, killed: false };

  const dmg = Math.max(120, Math.round(damage));
  st.hp = Math.max(0, st.hp - dmg);
  st.hitFlashUntil = now + 130;
  if (isUlt) {
    st.staggerUntil = Math.max(st.staggerUntil, now + 380);
  }

  // Slight black slime hit-splatter
  for (let i = 0; i < (isUlt ? 12 : 5); i++) {
    const a = Math.random() * Math.PI * 2;
    const s = 40 + Math.random() * 120;
    st.gore.push({
      x: st.x,
      y: st.y,
      z: 14,
      vx: Math.cos(a) * s,
      vy: Math.sin(a) * s * 0.8,
      vz: 60 + Math.random() * 110,
      size: 4,
      color: i % 3 === 0 ? '#27272e' : '#08080b',
      stuck: false,
    });
  }
  if (st.gore.length > 140) st.gore.splice(0, st.gore.length - 140);

  if (st.hp <= 0) {
    st.phase = 'dead';
    st.deadAt = now;
    st.vx = 0;
    st.vy = 0;
    st.tendril = null;
    return { hit: true, dmg, killed: true };
  }
  return { hit: true, dmg, killed: false };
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

  // 1) DORMANT -> Activate lure after exploring >= 1.2 chunks or 11s inside Level 0
  if (st.phase === 'dormant') {
    const distFromSpawn = Math.hypot(px - BR_SPAWN.x, py - BR_SPAWN.y);
    if (distFromSpawn >= BR_CHUNK_PX * 1.15 || now - st.enteredAt >= 11000) {
      const spawn = findLureSpawnNearPlayer(px, py, playerFacing, 680, 960);
      st.x = spawn.x;
      st.y = spawn.y;
      st.phase = 'luring';
      st.nextLureChatAt = now + 11500;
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

  // 2) LURING (Disguised as trapped cultivator NPC, calling for help)
  if (st.phase === 'luring') {
    const d = Math.hypot(px - st.x, py - st.y);
    // Keep NPC reachable if player ran way off in opposite direction
    if (d > 2200) {
      const resp = findLureSpawnNearPlayer(px, py, playerFacing, 720, 980);
      st.x = resp.x;
      st.y = resp.y;
    }
    if (now >= st.nextLureChatAt && d > 110) {
      st.nextLureChatAt = now + 9500 + Math.random() * 4500;
      const line = LURE_CHAT_LINES[st.lureChatIdx % LURE_CHAT_LINES.length];
      st.lureChatIdx++;
      out.chatBroadcast = {
        sender: d < 420 ? 'Lâm Thanh' : '???',
        text: line,
        distorted: d < 280,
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
      out.cameraShake = 12;
      out.chatBroadcast = {
        sender: 'HẮC NỊCH THỂ',
        text: 'CỨU... TÔI... VỚI!! ... CẢM ƠN ĐÃ TỚI!!',
        distorted: true,
      };
    }
    if (el >= 2900) {
      st.phase = 'hunting';
      st.nextLungeAt = now + 3400;
      st.nextTendrilAt = now + 5200;
      st.nextBlackoutAt = now + 7600;
      st.nextAmbushAt = now + 11000;
      st.lastRepathAt = 0;
    }
    return out;
  }

  // 5) HUNTING — High-Speed Low-Ceiling Crawl Predator AI!
  const distToPlayer = Math.hypot(px - st.x, py - st.y);
  const los = distToPlayer < 460 && hasBackroomsLineOfSight(st.x, st.y, px, py);

  // Ambush teleport ahead through drop ceiling if player somehow outruns > 1350px!
  if (distToPlayer > 1350 && now >= st.nextAmbushAt) {
    const ambushSpot = findLureSpawnNearPlayer(px, py, playerFacing, 430, 620);
    st.x = ambushSpot.x;
    st.y = ambushSpot.y;
    st.path = [];
    st.nextAmbushAt = now + 10000;
    out.sfxCue = 'lure_cry';
    out.chatBroadcast = {
      sender: '???',
      text: CHASE_MIMIC_LINES[Math.floor(Math.random() * CHASE_MIMIC_LINES.length)],
      distorted: true,
    };
  }

  // Update active Tendril Snare projectile
  if (st.tendril) {
    const tEl = now - st.tendril.bornAt;
    if (tEl >= st.tendril.durationMs) {
      st.tendril = null;
    } else if (!st.tendril.hitApplied && tEl >= 160 && tEl <= 420) {
      // Distance from player to tendril line segment
      const ax = st.tendril.x;
      const ay = st.tendril.y;
      const bx = st.tendril.tx;
      const by = st.tendril.ty;
      const abx = bx - ax;
      const aby = by - ay;
      const lenSq = Math.max(1, abx * abx + aby * aby);
      const proj = Math.max(0, Math.min(1, ((px - ax) * abx + (py - ay) * aby) / lenSq));
      const dSeg = Math.hypot(px - (ax + abx * proj), py - (ay + aby * proj));
      if (dSeg <= 34 && !playerDashing) {
        st.tendril.hitApplied = true;
        st.playerSlowUntil = now + 1700;
        if (!playerGodMode) {
          out.playerDamagePct = 0.16;
          out.cameraShake = 9;
          out.floatingText = { x: px, y: py - 38, text: 'TRÓI HẮC DỊCH! -16%', color: '#ff3b5c' };
        }
      }
    }
  }

  // Trigger Ability: Fluorescent Blackout (plunge corridor into dark!)
  if (now >= st.nextBlackoutAt && distToPlayer < 520) {
    st.blackoutUntil = now + 2600;
    st.nextBlackoutAt = now + 13500;
    out.sfxCue = 'blackout';
    out.chatBroadcast = {
      sender: 'HẮC NỊCH THỂ',
      text: CHASE_MIMIC_LINES[Math.floor(Math.random() * CHASE_MIMIC_LINES.length)],
      distorted: true,
    };
  }

  // Trigger Ability: Viscous Tendril Snare down straight corridor
  if (now >= st.nextTendrilAt && now > st.lungeUntil && now > st.lungeWindupUntil && los && distToPlayer >= 135 && distToPlayer <= 350) {
    st.nextTendrilAt = now + 6800;
    const ang = Math.atan2(py - st.y, px - st.x);
    st.tendril = {
      id: Math.floor(now),
      x: st.x,
      y: st.y,
      tx: st.x + Math.cos(ang) * Math.min(360, distToPlayer + 55),
      ty: st.y + Math.sin(ang) * Math.min(360, distToPlayer + 55),
      bornAt: now,
      durationMs: 580,
      hitApplied: false,
    };
    out.sfxCue = 'tendril';
  }

  // Trigger Ability: Viscous Lunge Pounce!
  if (now >= st.nextLungeAt && now > st.staggerUntil && los && distToPlayer >= 100 && distToPlayer <= 340) {
    const ang = Math.atan2(py - st.y, px - st.x);
    st.lungeDirX = Math.cos(ang);
    st.lungeDirY = Math.sin(ang);
    st.angle = ang;
    st.lungeWindupUntil = now + 350;
    st.lungeUntil = now + 760;
    st.lungeHitDone = false;
    st.nextLungeAt = now + 5200;
    out.sfxCue = 'lunge';
  }

  // Movement physics
  let moveX = 0;
  let moveY = 0;
  let speed = 286; // Faster than base walk (230) — terrifying relentless crawl!

  if (now < st.staggerUntil) {
    speed = 70;
  } else if (now < st.lungeWindupUntil) {
    // Low crouched coiled anticipation before pouncing!
    speed = 0;
    st.angle = Math.atan2(py - st.y, px - st.x);
  } else if (now < st.lungeUntil) {
    // High-speed slime pounce!
    speed = 485;
    moveX = st.lungeDirX;
    moveY = st.lungeDirY;
  } else {
    // A* Pathfinding when not in direct short LOS
    if (los && distToPlayer < 260) {
      const ang = Math.atan2(py - st.y, px - st.x);
      moveX = Math.cos(ang);
      moveY = Math.sin(ang);
      st.angle = ang;
    } else {
      if (now - st.lastRepathAt >= 260 || st.path.length === 0) {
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
    if (now - st.lastTrailAt >= (now < st.lungeUntil ? 55 : 130)) {
      st.lastTrailAt = now;
      st.trails.push({
        x: st.x + (Math.random() - 0.5) * 32,
        y: st.y + 18 + (Math.random() - 0.5) * 14,
        r: now < st.lungeUntil ? 20 + Math.random() * 10 : 14 + Math.random() * 8,
        bornAt: now,
        maxAgeMs: 7000,
      });
      if (st.trails.length > 48) st.trails.shift();
    }
  } else {
    st.vx = 0;
    st.vy = 0;
  }

  // Contact / Maul Damage Check (~31% MaxHP per claw strike, 36% on lunge!)
  const hitRadius = now < st.lungeUntil ? 72 : 58;
  if (distToPlayer <= hitRadius && !playerDashing) {
    const isLungeHit = now < st.lungeUntil && !st.lungeHitDone;
    if (isLungeHit || now - st.lastMeleeAt >= 920) {
      st.lastMeleeAt = now;
      if (isLungeHit) st.lungeHitDone = true;
      out.sfxCue = 'maul';
      out.cameraShake = isLungeHit ? 16 : 11;
      if (!playerGodMode) {
        out.playerDamagePct = isLungeHit ? 0.36 : 0.31;
      }
    }
  }

  return out;
}
