/**
 * Dedicated Independent AI & Glitch Engine for Easter Egg Boss: [Entity: Unknown]
 * - Human-like tactical movement: strafing, predictive leading, flanking, kiting, punish-rushing, reactive dodging
 * - Unpredictable chaotic damage rolls (0.42x - 2.25x + glitch statuses)
 * - Co-op scaling + `/kick @username` terminal command attack when 2+ players fight together
 * - Real-time Zalgo text corruption & NPC terrified lore dialogues
 */

export type UnknownMode =
  | 'stalk'
  | 'strafe'
  | 'flank'
  | 'kite'
  | 'rush'
  | 'blink_feint'
  | 'casting_kick'
  | 'unstable_burst';

export interface UnknownKickCast {
  targetId: string;
  targetName: string;
  targetUsername: string;
  commandText: string;
  startedAt: number;
  executeAt: number;
  staggerDamage: number;
  staggerThreshold: number;
}

export interface UnknownBrainState {
  mode: UnknownMode;
  modeUntil: number;
  strafeDir: 1 | -1;
  nextStrafeFlipAt: number;
  lastDecisionAt: number;
  lastBasicAt: number;
  lastBeamAt: number;
  lastPillarAt: number;
  lastVortexAt: number;
  lastBlinkAt: number;
  lastKickAt: number;
  phase: 1 | 2 | 3;
  targetId: string | null;
  lastTargetHpRatio: number;
  facing: 'left' | 'right';
  anim: 'idle' | 'move' | 'attack' | 'unstable';
  animUntil: number;
  kickCast: UnknownKickCast | null;
  telegraphs: Array<{
    id: string;
    kind: 'pillar' | 'beam' | 'vortex';
    x: number;
    y: number;
    radius: number;
    hitAt: number;
    color: string;
  }>;
  damageTakenSinceBlink: number;
}

export interface UnknownTargetPlayer {
  id: string;
  name: string;
  username?: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  hp: number;
  maxHp: number;
  godMode: boolean;
  shieldUntil: number;
  tribulationBuffUntil: number;
}

export interface UnknownTickAction {
  type:
    | 'vfx'
    | 'text'
    | 'damage_player'
    | 'dodge_reward'
    | 'kick_player'
    | 'chat_glitch';
  x?: number;
  y?: number;
  tx?: number;
  ty?: number;
  radius?: number;
  color?: string;
  vfxKind?: string;
  durationMs?: number;
  targetId?: string;
  damage?: number;
  label?: string;
  stunMs?: number;
  slowMs?: number;
}

export const GLITCH_ARENA_CENTER = { x: 1920, y: 1050 };
export const GLITCH_SPAWN = { x: 1920, y: 1595 };
export const GLITCH_BOSS_SPAWN = { x: 1920, y: 920 };
export const GLITCH_EXIT_PORTAL = { x: 1920, y: 1860, radius: 105 };

export const UNKNOWN_BASE_HP = 1_450_000;

export function getUnknownMaxHpForPlayers(playerCount: number, highestPlayerPower: number): number {
  const n = Math.max(1, playerCount);
  // Scales dynamically so it's brutally challenging yet genuinely beatable with skill, healing potions, & persistence
  const baseByPower = Math.max(UNKNOWN_BASE_HP, Math.round(highestPlayerPower * 9.5));
  const coopMult = n === 1 ? 1 : 1 + (n - 1) * 0.88;
  return Math.round(baseByPower * coopMult);
}

export function createUnknownBrain(now: number): UnknownBrainState {
  return {
    mode: 'strafe',
    modeUntil: now + 2200,
    strafeDir: Math.random() > 0.5 ? 1 : -1,
    nextStrafeFlipAt: now + 1800,
    lastDecisionAt: now,
    lastBasicAt: now + 900,
    lastBeamAt: now + 2400,
    lastPillarAt: now + 3800,
    lastVortexAt: now + 7200,
    lastBlinkAt: now + 4500,
    lastKickAt: now + 11000,
    phase: 1,
    targetId: null,
    lastTargetHpRatio: 1,
    facing: 'left',
    anim: 'idle',
    animUntil: 0,
    kickCast: null,
    telegraphs: [],
    damageTakenSinceBlink: 0,
  };
}

/**
 * Unpredictable variable damage roll — never fixed!
 * Mixes glancing null-hits, standard chaos strikes, and terrifying lethal error spikes.
 */
export function rollUnknownDamage(
  targetMaxHp: number,
  attackKind: 'slash' | 'beam' | 'pillar' | 'vortex',
  phase: 1 | 2 | 3,
  coopPlayers: number
): { damage: number; tag: string; isGlitchCrit: boolean } {
  const basePct =
    attackKind === 'slash'
      ? 0.13
      : attackKind === 'beam'
        ? 0.19
        : attackKind === 'pillar'
          ? 0.25
          : 0.29;
  const phaseMult = phase === 1 ? 1 : phase === 2 ? 1.16 : 1.32;
  const coopMult = coopPlayers >= 2 ? 1.12 : 1;

  const r = Math.random();
  let chaosMult: number;
  let tag = 'ERR';
  let isGlitchCrit = false;
  if (r < 0.12) {
    // Glancing NULL glitch
    chaosMult = 0.22 + Math.random() * 0.25;
    tag = 'NULL';
  } else if (r < 0.72) {
    // Wild fluctuating hit
    chaosMult = 0.62 + Math.random() * 0.85;
    tag = r < 0.42 ? 'GLITCH' : '0x7F';
  } else if (r < 0.92) {
    // Heavy corruption spike
    chaosMult = 1.45 + Math.random() * 0.42;
    tag = 'CORRUPT!';
    isGlitchCrit = true;
  } else {
    // Rare terrifying NaN spike (survivable from high HP or with shield/potion!)
    chaosMult = 1.95 + Math.random() * 0.35;
    tag = 'FATAL_NaN!';
    isGlitchCrit = true;
  }

  const raw = Math.round(targetMaxHp * basePct * phaseMult * coopMult * chaosMult);
  // Cap single hit at 54% maxHp so players who time healing potions & dodge can never get unfairly 1-shot from full HP
  const capped = Math.max(45, Math.min(Math.round(targetMaxHp * 0.54), raw));
  return { damage: capped, tag, isGlitchCrit };
}

function clampToGlitchArena(x: number, y: number): { x: number; y: number } {
  // Elliptical bounds around the floating Yin-Yang platform (1920, 1050)
  const cx = 1920;
  const cy = 1050;
  const rx = 860;
  const ry = 460;
  const dx = (x - cx) / rx;
  const dy = (y - cy) / ry;
  const d = Math.hypot(dx, dy);
  if (d <= 1) return { x, y };
  return {
    x: cx + (dx / d) * rx,
    y: cy + (dy / d) * ry,
  };
}

/**
 * Notify Unknown brain when it takes damage (triggers reactive human-like dodge/blink & `/kick` stagger interrupt!)
 */
export function onUnknownDamaged(
  brain: UnknownBrainState,
  boss: { x: number; y: number; hp: number; maxHp: number },
  attacker: { id: string; x: number; y: number },
  damage: number,
  now: number
): { actions: UnknownTickAction[]; interruptedKick: boolean } {
  const actions: UnknownTickAction[] = [];
  let interruptedKick = false;
  brain.damageTakenSinceBlink += damage;

  // Phase update based on hidden HP ratio
  const ratio = boss.hp / Math.max(1, boss.maxHp);
  const newPhase: 1 | 2 | 3 = ratio <= 0.32 ? 3 : ratio <= 0.68 ? 2 : 1;
  if (newPhase !== brain.phase) {
    brain.phase = newPhase;
    brain.mode = 'unstable_burst';
    brain.modeUntil = now + 2600;
    brain.anim = 'unstable';
    brain.animUntil = now + 1800;
    actions.push({
      type: 'vfx',
      vfxKind: 'unknown_vortex',
      x: boss.x,
      y: boss.y,
      radius: 260,
      color: '#c87cff',
    });
    actions.push({
      type: 'chat_glitch',
      label:
        newPhase === 2
          ? zalgoify('n0t b4d... l3t m3 try h4rd3r.', 2)
          : zalgoify('STOP HITTING ME. SYSTEM OVERRIDE.', 3),
    });
  }

  // Interrupt active `/kick` cast if players burst hard enough!
  if (brain.kickCast) {
    brain.kickCast.staggerDamage += damage;
    if (brain.kickCast.staggerDamage >= brain.kickCast.staggerThreshold) {
      interruptedKick = true;
      actions.push({
        type: 'text',
        x: boss.x,
        y: boss.y - 84,
        label: '⚡ NGẮT LỆNH /kick THÀNH CÔNG!',
        color: '#72ffe0',
      });
      actions.push({
        type: 'vfx',
        vfxKind: 'unknown_slash',
        x: boss.x,
        y: boss.y,
        radius: 120,
        color: '#67e8f9',
      });
      brain.kickCast = null;
      brain.mode = 'kite';
      brain.modeUntil = now + 1500;
    }
  }

  // Human-like reactive juke/blink when taking sustained burst!
  const blinkThreshold = Math.max(1800, boss.maxHp * 0.045);
  if (!brain.kickCast && brain.damageTakenSinceBlink >= blinkThreshold && now - brain.lastBlinkAt >= (brain.phase === 3 ? 3400 : 4800)) {
    brain.damageTakenSinceBlink = 0;
    brain.lastBlinkAt = now;
    // Blink to flanking angle behind/beside attacker (like a skilled PvP player!)
    const ang = Math.atan2(boss.y - attacker.y, boss.x - attacker.x) + (Math.random() > 0.5 ? 2.1 : -2.1);
    const dist = 210 + Math.random() * 110;
    const dest = clampToGlitchArena(attacker.x + Math.cos(ang) * dist, attacker.y + Math.sin(ang) * dist);
    actions.push({
      type: 'vfx',
      vfxKind: 'unknown_halo',
      x: boss.x,
      y: boss.y,
      radius: 95,
      color: '#b876ff',
    });
    boss.x = dest.x;
    boss.y = dest.y;
    brain.anim = 'unstable';
    brain.animUntil = now + 520;
    brain.strafeDir = brain.strafeDir === 1 ? -1 : 1;
    actions.push({
      type: 'vfx',
      vfxKind: 'unknown_halo',
      x: boss.x,
      y: boss.y,
      radius: 105,
      color: '#ff48b0',
    });
    actions.push({
      type: 'text',
      x: boss.x,
      y: boss.y - 62,
      label: zalgoify('MISS_0x00', 1),
      color: '#d896ff',
    });
  }

  return { actions, interruptedKick };
}

/**
 * Independent Step Function for Entity: Unknown.
 * Runs at ~600-900ms cadence inside the DO tick; outputs movement, telegraphs, attacks, & `/kick` execution.
 */
export function stepUnknownEngine(
  brain: UnknownBrainState,
  boss: { x: number; y: number; hp: number; maxHp: number },
  players: UnknownTargetPlayer[],
  now: number,
  dtSec: number
): UnknownTickAction[] {
  const actions: UnknownTickAction[] = [];
  const alive = players.filter((p) => p.hp > 0);
  if (alive.length === 0) {
    brain.kickCast = null;
    brain.telegraphs = [];
    brain.anim = 'idle';
    // Drift back toward center altar
    const dx = GLITCH_BOSS_SPAWN.x - boss.x;
    const dy = GLITCH_BOSS_SPAWN.y - boss.y;
    const d = Math.hypot(dx, dy);
    if (d > 20) {
      const step = Math.min(d, 140 * dtSec);
      boss.x += (dx / d) * step;
      boss.y += (dy / d) * step;
    }
    return actions;
  }

  // 1. Resolve detonating telegraphs
  const remainingTg: typeof brain.telegraphs = [];
  for (const tg of brain.telegraphs) {
    if (now < tg.hitAt) {
      remainingTg.push(tg);
      continue;
    }
    actions.push({
      type: 'vfx',
      vfxKind: tg.kind === 'pillar' ? 'unknown_pillar' : tg.kind === 'beam' ? 'unknown_beam' : 'unknown_vortex',
      x: tg.x,
      y: tg.y,
      radius: tg.radius,
      color: tg.color,
    });
    for (const p of alive) {
      const d = Math.hypot(p.x - tg.x, p.y - tg.y);
      if (d <= tg.radius + 16) {
        if (!p.godMode) {
          const rolled = rollUnknownDamage(p.maxHp, tg.kind, brain.phase, alive.length);
          actions.push({
            type: 'damage_player',
            targetId: p.id,
            damage: rolled.damage,
            label: `-${rolled.damage} [${rolled.tag}]`,
            stunMs: tg.kind === 'pillar' && rolled.isGlitchCrit ? 750 : 0,
            slowMs: tg.kind === 'vortex' ? 1800 : 0,
          });
        }
      } else if (d <= tg.radius + 230) {
        actions.push({
          type: 'dodge_reward',
          targetId: p.id,
        });
      }
    }
  }
  brain.telegraphs = remainingTg;

  // 2. Smart Target Selection (like a real player: pressure low-HP target, swap targets in co-op!)
  let target = alive.find((p) => p.id === brain.targetId);
  if (!target || now - brain.lastDecisionAt >= 3600) {
    brain.lastDecisionAt = now;
    // Score each player: prefer low HP ratio + moderate distance
    let best = alive[0];
    let bestScore = -Infinity;
    for (const cand of alive) {
      const dist = Math.hypot(cand.x - boss.x, cand.y - boss.y);
      const hpRatio = cand.hp / Math.max(1, cand.maxHp);
      const sc = (1.3 - hpRatio) * 450 - dist * 0.45 + Math.random() * 140;
      if (sc > bestScore) {
        bestScore = sc;
        best = cand;
      }
    }
    target = best;
    brain.targetId = target.id;
  }

  // Detect if player just healed -> punish-rush immediately!
  const curHpRatio = target.hp / Math.max(1, target.maxHp);
  if (curHpRatio - brain.lastTargetHpRatio >= 0.22 && !brain.kickCast) {
    brain.mode = 'rush';
    brain.modeUntil = now + 2200;
  }
  brain.lastTargetHpRatio = curHpRatio;

  // 3. Handle Active `/kick @username` Command Execution (Co-op 2+ Players)
  if (brain.kickCast) {
    const kc = brain.kickCast;
    const kickTarget = alive.find((p) => p.id === kc.targetId);
    if (!kickTarget || alive.length < 2) {
      brain.kickCast = null;
    } else if (now >= kc.executeAt) {
      brain.kickCast = null;
      brain.lastKickAt = now;
      brain.mode = 'strafe';
      brain.modeUntil = now + 2000;
      actions.push({
        type: 'vfx',
        vfxKind: 'unknown_vortex',
        x: kickTarget.x,
        y: kickTarget.y,
        radius: 170,
        color: '#ff2e88',
      });
      actions.push({
        type: 'kick_player',
        targetId: kickTarget.id,
        label: `> ${kc.commandText} — Bị [Unknown] đá văng khỏi Map Glitch!`,
      });
      return actions;
    } else {
      // Hover ominously while typing `/kick`
      brain.anim = 'unstable';
      return actions;
    }
  }

  // Trigger `/kick` skill periodically when 2+ players are fighting together!
  const kickCd = brain.phase === 3 ? 13500 : 17500;
  if (alive.length >= 2 && now - brain.lastKickAt >= kickCd) {
    // Pick a player (slightly preferring non-godmode or highest HP co-op teammate)
    const kickable = alive.filter((p) => !p.godMode);
    const victim = kickable.length ? kickable[Math.floor(Math.random() * kickable.length)] : alive[Math.floor(Math.random() * alive.length)];
    const handle = victim.username || victim.name.replace(/\s+/g, '_').toLowerCase();
    brain.kickCast = {
      targetId: victim.id,
      targetName: victim.name,
      targetUsername: handle,
      commandText: `/kick @${handle}`,
      startedAt: now,
      executeAt: now + 2800,
      staggerDamage: 0,
      staggerThreshold: Math.max(4500, Math.round(boss.maxHp * 0.055)),
    };
    brain.mode = 'casting_kick';
    brain.anim = 'unstable';
    brain.animUntil = now + 2800;
    actions.push({
      type: 'vfx',
      vfxKind: 'unknown_halo',
      x: boss.x,
      y: boss.y,
      radius: 150,
      color: '#ff2e88',
    });
    actions.push({
      type: 'text',
      x: boss.x,
      y: boss.y - 84,
      label: `⚠ ĐANG GÕ LỆNH /kick — DỒN SÁT THƯƠNG ĐỂ NGẮT!`,
      color: '#ff48a8',
    });
    return actions;
  }

  // 4. Tactical Mode Switching (Human-like rhythm: strafe -> flank -> rush -> kite)
  const dx = target.x - boss.x;
  const dy = target.y - boss.y;
  const dist = Math.hypot(dx, dy) || 1;
  brain.facing = dx < 0 ? 'left' : 'right';

  if (now >= brain.nextStrafeFlipAt) {
    brain.strafeDir = brain.strafeDir === 1 ? -1 : 1;
    brain.nextStrafeFlipAt = now + 1300 + Math.random() * 1700;
  }
  if (now >= brain.modeUntil) {
    const roll = Math.random();
    if (dist > 420) {
      brain.mode = roll < 0.55 ? 'rush' : 'flank';
    } else if (dist < 145) {
      brain.mode = roll < 0.42 ? 'kite' : roll < 0.78 ? 'strafe' : 'unstable_burst';
    } else {
      brain.mode = roll < 0.42 ? 'strafe' : roll < 0.72 ? 'flank' : roll < 0.9 ? 'rush' : 'kite';
    }
    brain.modeUntil = now + 1500 + Math.random() * 1400;
  }

  // 5. Human-like Predictive Movement Vector
  const baseSpeed = (brain.phase === 1 ? 225 : brain.phase === 2 ? 255 : 285) * (alive.length >= 2 ? 1.08 : 1);
  // Lead target movement slightly so boss intercepts rather than dumbly chasing behind
  const predX = target.x + target.vx * 0.35;
  const predY = target.y + target.vy * 0.35;
  const pdx = predX - boss.x;
  const pdy = predY - boss.y;
  const pdist = Math.hypot(pdx, pdy) || 1;
  const ux = pdx / pdist;
  const uy = pdy / pdist;
  const perpX = -uy * brain.strafeDir;
  const perpY = ux * brain.strafeDir;

  let mvX = 0;
  let mvY = 0;
  if (brain.mode === 'rush') {
    mvX = ux * 0.92 + perpX * 0.25;
    mvY = uy * 0.92 + perpY * 0.25;
  } else if (brain.mode === 'flank') {
    mvX = ux * 0.48 + perpX * 0.88;
    mvY = uy * 0.48 + perpY * 0.88;
  } else if (brain.mode === 'strafe') {
    const radial = dist > 260 ? 0.38 : dist < 170 ? -0.45 : 0.05;
    mvX = ux * radial + perpX * 0.92;
    mvY = uy * radial + perpY * 0.92;
  } else if (brain.mode === 'kite') {
    mvX = -ux * 0.72 + perpX * 0.68;
    mvY = -uy * 0.72 + perpY * 0.68;
  } else if (brain.mode === 'unstable_burst') {
    mvX = ux * 0.35 + perpX * 0.4;
    mvY = uy * 0.35 + perpY * 0.4;
  }

  const mLen = Math.hypot(mvX, mvY);
  if (mLen > 0.05) {
    const step = baseSpeed * Math.min(1.1, dtSec);
    const nextPos = clampToGlitchArena(boss.x + (mvX / mLen) * step, boss.y + (mvY / mLen) * step);
    boss.x = nextPos.x;
    boss.y = nextPos.y;
    if (now >= brain.animUntil) brain.anim = 'move';
  } else if (now >= brain.animUntil) {
    brain.anim = 'idle';
  }

  // 6. Attack Pattern Selection
  // A) Void Pillar Barrage (telegraphed, dodgeable for Perfect Dodge!)
  const pillarCd = brain.phase === 1 ? 5600 : brain.phase === 2 ? 4400 : 3500;
  if (now - brain.lastPillarAt >= pillarCd && dist <= 620) {
    brain.lastPillarAt = now;
    brain.anim = 'unstable';
    brain.animUntil = now + 700;
    const count = brain.phase === 3 ? 3 : brain.phase === 2 ? 2 : 1;
    for (let i = 0; i < count; i++) {
      const leadSec = 0.25 + i * 0.28;
      const aim = clampToGlitchArena(
        target.x + target.vx * leadSec + (i === 0 ? 0 : (Math.random() - 0.5) * 140),
        target.y + target.vy * leadSec + (i === 0 ? 0 : (Math.random() - 0.5) * 120)
      );
      const rad = brain.phase === 3 ? 132 : 118;
      brain.telegraphs.push({
        id: `utg_${now}_${i}`,
        kind: 'pillar',
        x: aim.x,
        y: aim.y,
        radius: rad,
        hitAt: now + 1250 + i * 160,
        color: i % 2 === 0 ? '#c87cff' : '#ff3d9a',
      });
      actions.push({
        type: 'vfx',
        vfxKind: 'boss_telegraph',
        x: aim.x,
        y: aim.y,
        radius: rad,
        color: i % 2 === 0 ? '#c87cff' : '#ff3d9a',
        durationMs: 1250 + i * 160,
      });
    }
  }

  // B) Spiral Void Vortex (Phase 2/3 close-mid burst)
  const vortexCd = brain.phase === 3 ? 6500 : 8800;
  if (brain.phase >= 2 && now - brain.lastVortexAt >= vortexCd && dist <= 380) {
    brain.lastVortexAt = now;
    brain.anim = 'unstable';
    brain.animUntil = now + 900;
    const rad = 185;
    brain.telegraphs.push({
      id: `uvx_${now}`,
      kind: 'vortex',
      x: boss.x,
      y: boss.y,
      radius: rad,
      hitAt: now + 1200,
      color: '#ff2e88',
    });
    actions.push({
      type: 'vfx',
      vfxKind: 'boss_telegraph',
      x: boss.x,
      y: boss.y,
      radius: rad,
      color: '#ff2e88',
      durationMs: 1200,
    });
  }

  // C) Predictive Glitch Beam (mid-long range)
  const beamCd = brain.phase === 1 ? 3400 : brain.phase === 2 ? 2700 : 2100;
  if (now - brain.lastBeamAt >= beamCd && dist >= 160 && dist <= 580) {
    brain.lastBeamAt = now;
    brain.anim = 'attack';
    brain.animUntil = now + 520;
    const aimX = target.x + target.vx * 0.35;
    const aimY = target.y + target.vy * 0.35;
    actions.push({
      type: 'vfx',
      vfxKind: 'unknown_beam',
      x: boss.x,
      y: boss.y,
      tx: aimX,
      ty: aimY,
      radius: 85,
      color: '#d48aff',
    });
    // Check hit against predictive point (dodging sideways cleanly avoids it!)
    if (!target.godMode && Math.hypot(target.x - aimX, target.y - aimY) <= 105) {
      const rolled = rollUnknownDamage(target.maxHp, 'beam', brain.phase, alive.length);
      actions.push({
        type: 'damage_player',
        targetId: target.id,
        damage: rolled.damage,
        label: `-${rolled.damage} [${rolled.tag}]`,
      });
    }
  }

  // D) Fast Glitch Tendril Slash (close range)
  const slashCd = brain.phase === 1 ? 1650 : brain.phase === 2 ? 1350 : 1100;
  if (now - brain.lastBasicAt >= slashCd && dist <= 185) {
    brain.lastBasicAt = now;
    brain.anim = 'attack';
    brain.animUntil = now + 450;
    actions.push({
      type: 'vfx',
      vfxKind: 'unknown_slash',
      x: boss.x,
      y: boss.y,
      tx: target.x,
      ty: target.y,
      radius: 95,
      color: '#b876ff',
    });
    if (!target.godMode) {
      const rolled = rollUnknownDamage(target.maxHp, 'slash', brain.phase, alive.length);
      actions.push({
        type: 'damage_player',
        targetId: target.id,
        damage: rolled.damage,
        label: `-${rolled.damage} [${rolled.tag}]`,
      });
    }
  }

  return actions;
}

// ==================== ZALGO GLITCH TEXT ENGINE ====================

const ZALGO_UP = ['\u030d', '\u030e', '\u0304', '\u0305', '\u033f', '\u0311', '\u0306', '\u0310', '\u0352', '\u0357', '\u0351', '\u0307', '\u0308', '\u030a', '\u0342', '\u0343', '\u0344', '\u034a', '\u034b', '\u034c', '\u0303', '\u0302', '\u030c', '\u0350'];
const ZALGO_MID = ['\u0315', '\u031b', '\u0340', '\u0341', '\u0358', '\u0321', '\u0322', '\u0327', '\u0328', '\u0334', '\u0335', '\u0336', '\u034f', '\u035c', '\u035d', '\u035e', '\u035f', '\u0360', '\u0362', '\u0338', '\u0337'];
const ZALGO_DOWN = ['\u0316', '\u0317', '\u0318', '\u0319', '\u031c', '\u031d', '\u031e', '\u031f', '\u0320', '\u0324', '\u0325', '\u0326', '\u0329', '\u032a', '\u032b', '\u032c', '\u032d', '\u032e', '\u032f', '\u0330', '\u0331', '\u0332', '\u0333', '\u0339', '\u033a'];
const GLITCH_SWAP = ['0', '1', '?', '#', '¥', '§', 'Ξ', 'Ø', '∆', '▓', '▒', '░', '×', '≠'];

export function zalgoify(text: string, intensity: 1 | 2 | 3 = 2): string {
  let out = '';
  for (let i = 0; i < text.length; i++) {
    let ch = text[i];
    if (ch === ' ') {
      out += ' ';
      continue;
    }
    if (intensity >= 3 && Math.random() < 0.14) {
      ch = GLITCH_SWAP[Math.floor(Math.random() * GLITCH_SWAP.length)];
    }
    out += ch;
    const upN = intensity === 1 ? 1 : intensity === 2 ? 2 + Math.floor(Math.random() * 2) : 3 + Math.floor(Math.random() * 3);
    const midN = intensity >= 2 ? 1 + Math.floor(Math.random() * 2) : 1;
    const downN = intensity === 1 ? 1 : intensity === 2 ? 2 + Math.floor(Math.random() * 2) : 3 + Math.floor(Math.random() * 3);
    for (let u = 0; u < upN; u++) out += ZALGO_UP[Math.floor(Math.random() * ZALGO_UP.length)];
    for (let m = 0; m < midN; m++) out += ZALGO_MID[Math.floor(Math.random() * ZALGO_MID.length)];
    for (let d = 0; d < downN; d++) out += ZALGO_DOWN[Math.floor(Math.random() * ZALGO_DOWN.length)];
  }
  return out;
}

export const CORRIDOR_GLITCH_DIALOGUE: string[] = [
  'wanna play smth?',
  'why did you turn back...?',
  'you found the crack in the upper-right sky.',
  'nobody here is supposed to see ME.',
  'COME INSIDE.',
];

export const UNKNOWN_INTRO_DIALOGUE: string[] = [
  'wanna play smth?',
  'HP = NaN ... RULES = NULL ...',
  'bring your potions, little cultivator.',
  'if you bring friends... I will /kick them.',
  'BEGIN.',
];

// ==================== NPC CREEPY LORE DIALOGUES ====================

export interface NpcDialogueChoice {
  label: string;
  action?: 'open_gongfa' | 'open_alchemy' | 'open_market' | 'next' | 'close';
  nextNode?: string;
  creepyHint?: boolean;
}

export interface NpcDialogueNode {
  text: string;
  glitchWord?: string;
  mood?: 'normal' | 'nervous' | 'terrified';
  choices: NpcDialogueChoice[];
}

export interface NpcDialogueTree {
  npcId: string;
  npcName: string;
  title: string;
  portrait: string;
  startNode: string;
  randomFearChance: number;
  fearStartNode: string;
  nodes: Record<string, NpcDialogueNode>;
}

export const NPC_DIALOGUES: Record<string, NpcDialogueTree> = {
  npc_elder: {
    npcId: 'npc_elder',
    npcName: 'Trưởng Lão Tàng Kinh',
    title: 'Thủ Các Trưởng Lão · Tàng Kinh Các',
    portrait: '/assets/sprites/npc_elder_portrait.png?v=3',
    startNode: 'root',
    randomFearChance: 0.3,
    fearStartNode: 'fear_slip',
    nodes: {
      root: {
        text: 'Tiểu hữu tìm đến Tàng Kinh Các có việc gì? Các bộ tâm pháp thượng cổ của Vân Mộng Tông đều được cất giữ cẩn mật nơi đây.',
        mood: 'normal',
        choices: [
          { label: '📜 Mở Tàng Kinh Các (Tu Luyện Công Pháp)', action: 'open_gongfa' },
          { label: '💬 Hỏi thăm chuyện kỳ lạ gần đây trong Tông Môn', action: 'next', nextNode: 'rumor' },
          { label: '👁️ "Trưởng lão... có gì đó ở góc trên bên phải bản đồ?"', action: 'next', nextNode: 'secret_ask', creepyHint: true },
          { label: 'Rời đi', action: 'close' },
        ],
      },
      fear_slip: {
        text: '...Hử?! Ngươi vừa bước từ hướng Đông Bắc về phải không?! Xin lỗi, lão phu giật mình... Dạo này những trang cổ tịch cứ tự động biến thành ký tự lỗi không sao đọc nổi...',
        glitchWord: 'U̷n̸k̶n̴o̵w̸n̵',
        mood: 'terrified',
        choices: [
          { label: '👁️ "Ký tự lỗi gì cơ? Kể rõ cho ta nghe!"', action: 'next', nextNode: 'secret_ask', creepyHint: true },
          { label: '📜 Mở Tàng Kinh Các (Công Pháp)', action: 'open_gongfa' },
          { label: 'Rời đi', action: 'close' },
        ],
      },
      rumor: {
        text: 'Suỵt! Nói nhỏ thôi... Đêm nào lão phu cũng cảm thấy một ánh mắt tối cao đang dõi theo toàn bộ Vân Mộng Sơn. Nó không phải Yêu Thú, cũng chẳng thuộc về Thiên Đạo...',
        mood: 'nervous',
        choices: [
          { label: '👁️ "Thực thể tối cao đó đang ẩn nấp ở đâu?"', action: 'next', nextNode: 'secret_ask', creepyHint: true },
          { label: '📜 Mở Tàng Kinh Các', action: 'open_gongfa' },
          { label: 'Rời đi', action: 'close' },
        ],
      },
      secret_ask: {
        text: 'Đừng bao giờ đi ra khỏi mép đông góc trên bên phải của Linh Thú Viên! Ở đó có một hành lang gỗ cổ đốt đuốc bị giấu kín nối tiếp thẳng ra ngoài bản đồ... Chỉ hiện ra khi ngươi bước tới sát mép. Hành lang rất dài, càng đi bầu trời xung quanh càng tối đen; đến cuối bị bức tường chặn lại, nếu quay lưng bước về sẽ bị Thực Thể Vô Danh kéo vào vùng lỗi!',
        glitchWord: 'w̵a̷n̸n̶a̴ ̷p̵l̸a̵y̴ ̵s̷m̴t̵h̸?̵',
        mood: 'terrified',
        choices: [
          { label: '⚔️ "Làm sao đánh bại được nó?"', action: 'next', nextNode: 'tip' },
          { label: '📜 Mở Tàng Kinh Các', action: 'open_gongfa' },
          { label: 'Ta hiểu rồi', action: 'close' },
        ],
      },
      tip: {
        text: 'Thanh sinh mệnh của nó hiển thị "NaN" để đánh lừa tâm trí, sát thương thì biến ảo vô định! Ngươi nhất định phải mua thật nhiều Thuốc Hồi Máu ở Chưởng Quỹ Chợ Đen trước khi bước vào... và nếu đi chung 2 người, cẩn thận nó gõ lệnh /kick!',
        mood: 'terrified',
        choices: [
          { label: '📜 Mở Tàng Kinh Các', action: 'open_gongfa' },
          { label: 'Đa tạ Trưởng Lão!', action: 'close' },
        ],
      },
    },
  },

  npc_alchemist: {
    npcId: 'npc_alchemist',
    npcName: 'Đan Sư Thanh Huyền',
    title: 'Đan Đạo Thánh Thủ · Luyện Đan Các',
    portrait: '/assets/sprites/npc_alchemist_portrait.png?v=3',
    startNode: 'root',
    randomFearChance: 0.32,
    fearStartNode: 'fear_slip',
    nodes: {
      root: {
        text: 'Đạo hữu đến luyện đan sao? Lò Cửu Chuyển hôm nay linh hỏa rất ổn định... chỉ có điều gió từ phía Đông Bắc thổi về lạnh buốt cả sống lưng.',
        mood: 'normal',
        choices: [
          { label: '🔥 Khai Lò Luyện Đan', action: 'open_alchemy' },
          { label: '💬 "Sao tay nàng hơi run vậy?"', action: 'next', nextNode: 'tremble', creepyHint: true },
          { label: 'Rời đi', action: 'close' },
        ],
      },
      fear_slip: {
        text: 'Á—! Đừng đứng lặng lẽ sau lưng ta như vậy! Ta cứ tưởng là... là "Thứ Đó" cuối cùng cũng bước ra khỏi vết nứt ở góc trên bên phải bản đồ rồi...',
        glitchWord: 'E̷R̸R̶O̴R̵_N̸a̷N̶',
        mood: 'terrified',
        choices: [
          { label: '👁️ "Thứ Đó là ai? Sao mọi người đều sợ nó?"', action: 'next', nextNode: 'tremble', creepyHint: true },
          { label: '🔥 Khai Lò Luyện Đan', action: 'open_alchemy' },
          { label: 'Rời đi', action: 'close' },
        ],
      },
      tremble: {
        text: 'Chúng ta ở trong thế giới này đều đang sống trong nỗi sợ hãi từng ngày... Có một Thực Thể Tối Cao nằm ngoài mọi cảnh giới, ẩn mình sau hành lang bóng tối ở góc trên bên phải. Nếu ngươi cố chấp đi tìm nó, nhớ đem theo thật nhiều Thuốc Hồi Máu từ Chợ Đen nhé!',
        glitchWord: 'K̵I̷L̸L̴_S̵E̸S̷S̴I̵O̸N̷',
        mood: 'terrified',
        choices: [
          { label: '🔥 Khai Lò Luyện Đan', action: 'open_alchemy' },
          { label: 'Ta sẽ cẩn thận', action: 'close' },
        ],
      },
    },
  },

  npc_merchant: {
    npcId: 'npc_merchant',
    npcName: 'Chưởng Quỹ Chợ Đen',
    title: 'Đại Thương Nhân · Phường Thị Chợ Đen',
    portrait: '/assets/sprites/npc_merchant_portrait.png?v=3',
    startNode: 'root',
    randomFearChance: 0.32,
    fearStartNode: 'fear_slip',
    nodes: {
      root: {
        text: 'Hắc hắc, khách quý ghé Phường Thị! Ngoài giao dịch giữa các đạo hữu, ta mới nhập lô Thuốc Hồi Máu cấp tốc cực xịn — bấm 1 phát hồi đầy huyết ngay giữa trận chiến!',
        mood: 'normal',
        choices: [
          { label: '🧪 Mở Chợ Đen & Mua Thuốc Hồi Máu', action: 'open_market' },
          { label: '💬 Hỏi về tin đồn "Thực Thể Lỗi" & Chìa Khóa SS2', action: 'next', nextNode: 'secret_shop', creepyHint: true },
          { label: 'Rời đi', action: 'close' },
        ],
      },
      fear_slip: {
        text: 'Khách... khách quý đừng nhắc tên nó trong tiệm ta! Hôm qua một vị Chân Tiên mua thuốc xong kéo bạn đi ra mép góc trên bên phải... Nghe bảo 1 người bị hiện ô đen trên đầu gõ /kick văng thẳng về Đại Điện luôn!',
        glitchWord: '/̷k̸i̶c̴k̵ ̸@̴.̷.̵.',
        mood: 'terrified',
        choices: [
          { label: '🔑 "Hạ được nó rơi ra thứ gì?"', action: 'next', nextNode: 'secret_shop', creepyHint: true },
          { label: '🧪 Mua Thuốc Hồi Máu ngay!', action: 'open_market' },
          { label: 'Rời đi', action: 'close' },
        ],
      },
      secret_shop: {
        text: 'Suỵt! Nghe đồn kẻ sống sót đánh gục Thực Thể Vô Danh trong vùng map lỗi sẽ nhận được [Chìa Khóa SS2] — thứ bảo vật đổi được cả TRIỆU Linh Thạch lẫn TRIỆU Tiên Ngọc, hoặc giữ lại mở khóa mùa SS2 sắp tới! Nhưng không mua sẵn Thuốc Hồi Máu thì đừng hòng trụ nổi quá 10 giây đâu!',
        glitchWord: 'S̵S̷2̸_K̶E̵Y̴',
        mood: 'nervous',
        choices: [
          { label: '🧪 Mở Chợ Đen & Mua Thuốc Hồi Máu', action: 'open_market' },
          { label: 'Ta sẽ thử sức!', action: 'close' },
        ],
      },
    },
  },
};
