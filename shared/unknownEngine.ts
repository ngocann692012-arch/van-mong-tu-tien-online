/**
 * Dedicated Independent AI & Glitch Engine v3.0 for Easter Egg Boss: [Entity: Unknown]
 * - "Apex Sentient Predator Engine" — smartest bot in the game:
 *   * Power-based Mocking System (Mock Tier 0/1/2/3): scans player combatPower & scoffs at high-power players,
 *     dynamically scaling HP & damage separately for Main Entity vs Split Clones
 *   * Player Behavior Memory: tracks player strafe/turn bias & stationary camping (>2.8s anti-cheese)
 *   * Weapon-Aware Tactics: ranged weapons -> cut-off pressure; melee weapons -> orbit-kiting & bait-counter
 *   * Mind-Game Feint Dash: lunges straight then whips 90 deg behind target
 *   * Adaptive Armor (Tier 2/3): reduces repeated spam damage until shattered by Perfect Dodge counter
 *   * 75% Visual-Obstruction Admin Commands (/blind_void, /corrupt_ui, /desync_gpu, /spawn_err_box)
 *     + 25% Tactical Commands (/cd_lock, /ban_skill, /gravity, /drain_mp) — NEVER /kill, NEVER forced teleport
 *   * Unknown NEVER dies: flees via `/disconnect --self` and drops physical `Chìa Khóa SS2` on arena floor
 */

export type UnknownMode =
  | 'stalk'
  | 'strafe'
  | 'flank'
  | 'kite'
  | 'rush'
  | 'cut_off'
  | 'bait_counter'
  | 'feint_dash'
  | 'predator_rush'
  | 'casting_cmd'
  | 'unstable_burst';

export type UnknownAdminCmdKind =
  | 'kick'
  | 'cd_lock'
  | 'corrupt_ui'
  | 'fake_error'
  | 'ban_skill'
  | 'tp_swap'
  | 'slow'
  | 'drain_mp';

export type UnknownMockTier = 0 | 1 | 2 | 3;

export interface UnknownKickCast {
  targetId: string;
  targetName: string;
  targetUsername: string;
  cmdKind: UnknownAdminCmdKind;
  commandText: string;
  startedAt: number;
  executeAt: number;
  staggerDamage: number;
  staggerThreshold: number;
  extraSlot?: 's1' | 's2' | 's3' | 's4';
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
  lastSidestepAt: number;
  lastAdminCmdAt: number;
  lastKickAt: number;
  lastNonsenseAt: number;
  lastFeintAt: number;
  phase: 1 | 2 | 3;
  mockTier: UnknownMockTier;
  targetId: string | null;
  lastTargetHpRatio: number;
  // Player Behavior Memory
  targetTurnBias: number; // -1 (counter-clockwise) .. +1 (clockwise)
  lastTargetPosX: number;
  lastTargetPosY: number;
  targetStillSince: number;
  lastCampPunishAt: number;
  // Adaptive Armor (Tier 2/3)
  rapidHitsWindow: number;
  rapidHitsResetAt: number;
  adaptedUntil: number;
  vx: number;
  vy: number;
  facing: 'left' | 'right';
  anim: 'idle' | 'move' | 'attack' | 'unstable' | 'flee';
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
  damageTakenSinceJuke: number;
}

export interface UnknownTargetPlayer {
  id: string;
  name: string;
  username?: string;
  weaponId?: string;
  combatPower?: number;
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
    | 'admin_hack_player'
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
  hackKind?: UnknownAdminCmdKind;
  hackDurationMs?: number;
  hackSlot?: 's1' | 's2' | 's3' | 's4';
  commandText?: string;
}

export const GLITCH_ARENA_CENTER = { x: 1920, y: 1050 };
export const GLITCH_SPAWN = { x: 1920, y: 1595 };
export const GLITCH_BOSS_SPAWN = { x: 1920, y: 920 };
export const GLITCH_EXIT_PORTAL = { x: 1920, y: 1860, radius: 105 };

export const UNKNOWN_BASE_HP = 650_000;
export const UNKNOWN_CLONE_BASE_HP = 520_000;
export const UNKNOWN_CLEAR_STONES = 5_000_000;
export const UNKNOWN_CLEAR_JADE = 50_000;
export const SS2_KEY_REDEEM_STONES = 25_000_000;
export const SS2_KEY_REDEEM_JADE = 2_500_000;

const RANGED_WEAPONS = new Set(['cung', 'phap', 'quat', 'hoa', 'spacium', 'mio_bass', 'bass', 'guitar']);

export function getUnknownMockTier(power: number): UnknownMockTier {
  if (power >= 8_000_000) return 3;
  if (power >= 2_000_000) return 2;
  if (power >= 500_000) return 1;
  return 0;
}

export function getUnknownMaxHpForPlayers(
  playerCount: number,
  highestPlayerPower: number,
  isClone = false
): number {
  const n = Math.max(1, playerCount);
  const tier = getUnknownMockTier(highestPlayerPower);
  const mult = isClone
    ? tier === 3
      ? 7.8
      : tier === 2
        ? 6.2
        : tier === 1
          ? 4.8
          : 3.8
    : tier === 3
      ? 9.5
      : tier === 2
        ? 7.5
        : tier === 1
          ? 5.8
          : 4.5;
  const floor = isClone ? UNKNOWN_CLONE_BASE_HP : UNKNOWN_BASE_HP;
  const baseByPower = Math.max(floor, Math.round(highestPlayerPower * mult));
  const coopMult = n === 1 ? 1 : 1 + (n - 1) * 0.85;
  return Math.round(baseByPower * coopMult);
}

export function getUnknownMockIntroCmd(handle: string, power: number, tier: UnknownMockTier, isClone: boolean): string {
  const pStr = power >= 1_000_000 ? `${(power / 1_000_000).toFixed(1)}M` : `${Math.round(power / 1000)}K`;
  if (tier === 3) {
    return isClone
      ? `/clone_apex @${handle} :: ${pStr}?? R4C_ST4T`
      : `/scan @${handle} ${pStr}?? /scale_hp --APEX`;
  }
  if (tier === 2) {
    return isClone
      ? `/clone_mock @${handle} :: ${pStr} -> x15`
      : `/scan @${handle} ${pStr}?? TR4SH /scale_hp`;
  }
  if (tier === 1) {
    return isClone ? `/clone_void @${handle} --overclock` : `/override_void @${handle} --v3`;
  }
  return isClone ? `/clone_void @${handle} --1v1` : `/override_void @${handle} --start`;
}

export function getUnknownMockOpeningChat(name: string, power: number, tier: UnknownMockTier): string | null {
  const pStr = power >= 1_000_000 ? `${(power / 1_000_000).toFixed(1)}M` : `${Math.round(power / 1000)}K`;
  if (tier === 3) {
    return zalgoify(`${name} ${pStr} luc chien?? CHI SO AO THE... de tao chinh lai luat.`, 2);
  }
  if (tier === 2) {
    return zalgoify(`h3h3... ${pStr} luc chien tuong manh lam a? /scale_hp --mock_mode`, 2);
  }
  if (tier === 1) {
    return zalgoify(`0h... ${pStr} kha day... let me try harder.`, 2);
  }
  return null;
}

export function createUnknownBrain(now: number, mockTier: UnknownMockTier = 0): UnknownBrainState {
  return {
    mode: 'strafe',
    modeUntil: now + 2000,
    strafeDir: Math.random() > 0.5 ? 1 : -1,
    nextStrafeFlipAt: now + 1600,
    lastDecisionAt: now,
    lastBasicAt: now + 750,
    lastBeamAt: now + 1800,
    lastPillarAt: now + 2800,
    lastVortexAt: now + 5600,
    lastSidestepAt: now + 3200,
    lastAdminCmdAt: now + 4800,
    lastKickAt: now + 10000,
    lastNonsenseAt: now + 2600,
    lastFeintAt: now + 4500,
    phase: 1,
    mockTier,
    targetId: null,
    lastTargetHpRatio: 1,
    targetTurnBias: 0,
    lastTargetPosX: GLITCH_SPAWN.x,
    lastTargetPosY: GLITCH_SPAWN.y,
    targetStillSince: now,
    lastCampPunishAt: 0,
    rapidHitsWindow: 0,
    rapidHitsResetAt: now + 3000,
    adaptedUntil: 0,
    vx: 0,
    vy: 0,
    facing: 'left',
    anim: 'idle',
    animUntil: 0,
    kickCast: null,
    telegraphs: [],
    damageTakenSinceJuke: 0,
  };
}

export const UNKNOWN_NONSENSE_LINES: string[] = [
  'k9x_0xFF ?? ▓▒░',
  'a_a_a_NaN_NaN_///',
  '010011?? != NULL',
  'xX_m3lt_u1_0x00',
  '???! ∆∅§ r34d_err',
  'wanna play smth?',
  'h3h3_0xDEAD_771',
  '###___//void//___',
  'n0_esc4pe_???_¥',
  '0x7F 0x7F 0x7F...',
  'y0u_c4nt_k1ll_m3',
];

export const UNKNOWN_MOCK_TAUNTS: string[] = [
  'luc chien cao ma danh nhu gãi ngua??',
  'ch1 s0 t0 nhung n3 d0n ch4m qua...',
  't4o d0c h3t hu0ng ch4y cu4 m4y r0i',
  'spam 1 chieu hoai? ADAPTED_0x01',
  'u0ng thu0c tiep di... h3h3 // 0xDEAD',
  'd3 t4o che m4n hinh cho kho nhin nhe?',
];

export function randomUnknownNonsense(intensity: 1 | 2 | 3 = 2, mockTier: UnknownMockTier = 0): string {
  const useMock = mockTier >= 2 && Math.random() < 0.55;
  const list = useMock ? UNKNOWN_MOCK_TAUNTS : UNKNOWN_NONSENSE_LINES;
  const raw = list[Math.floor(Math.random() * list.length)];
  return zalgoify(raw, intensity);
}

/**
 * Unpredictable variable damage roll — scales up slightly at high Mock Tiers!
 */
export function rollUnknownDamage(
  targetMaxHp: number,
  attackKind: 'slash' | 'beam' | 'pillar' | 'vortex',
  phase: 1 | 2 | 3,
  coopPlayers: number,
  mockTier: UnknownMockTier = 0
): { damage: number; tag: string; isGlitchCrit: boolean } {
  const basePct =
    attackKind === 'slash'
      ? 0.075
      : attackKind === 'beam'
        ? 0.105
        : attackKind === 'pillar'
          ? 0.13
          : 0.15;
  const phaseMult = phase === 1 ? 1.0 : phase === 2 ? 1.12 : 1.24;
  const mockMult = mockTier === 3 ? 1.15 : mockTier === 2 ? 1.1 : mockTier === 1 ? 1.05 : 1;
  const coopMult = coopPlayers >= 2 ? 1.08 : 1;

  const r = Math.random();
  let chaosMult: number;
  let tag = 'ERR';
  let isGlitchCrit = false;
  if (r < 0.16) {
    chaosMult = 0.42 + Math.random() * 0.25;
    tag = 'NULL';
  } else if (r < 0.7) {
    chaosMult = 0.78 + Math.random() * 0.44;
    tag = r < 0.42 ? 'GLITCH' : '0x7F';
  } else if (r < 0.92) {
    chaosMult = 1.22 + Math.random() * 0.26;
    tag = mockTier >= 2 ? 'MOCK_CRIT!' : 'CORRUPT!';
    isGlitchCrit = true;
  } else {
    chaosMult = 1.48 + Math.random() * 0.22;
    tag = 'FATAL_NaN!';
    isGlitchCrit = true;
  }

  const maxCapPct = mockTier === 3 ? 0.22 : mockTier === 2 ? 0.2 : mockTier === 1 ? 0.18 : 0.16;
  const raw = Math.round(targetMaxHp * basePct * phaseMult * mockMult * coopMult * chaosMult);
  const capped = Math.max(45, Math.min(Math.round(targetMaxHp * maxCapPct), raw));
  return { damage: capped, tag, isGlitchCrit };
}

export function clampToGlitchArena(x: number, y: number): { x: number; y: number } {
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
 * Notify Unknown brain when it takes damage:
 * - Escalates phases & tracks rapid spam hits to activate Adaptive Armor (Tier 2/3)
 * - Allows players to stagger-interrupt active terminal commands
 * - Triggers smooth human-like reactive sidestep juke!
 */
export function onUnknownDamaged(
  brain: UnknownBrainState,
  boss: { x: number; y: number; vx?: number; vy?: number; hp: number; maxHp: number },
  attacker: { id: string; x: number; y: number },
  damage: number,
  now: number,
  isCounterHit = false
): { actions: UnknownTickAction[]; interruptedKick: boolean; brokeArmor: boolean } {
  const actions: UnknownTickAction[] = [];
  let interruptedKick = false;
  let brokeArmor = false;
  brain.damageTakenSinceJuke += damage;

  // Perfect Dodge Counter shatters Adaptive Armor immediately!
  if (isCounterHit && brain.adaptedUntil > now) {
    brain.adaptedUntil = 0;
    brain.rapidHitsWindow = 0;
    brokeArmor = true;
    actions.push({
      type: 'text',
      x: boss.x,
      y: boss.y - 96,
      label: '⚡ PHÁ GIÁP THÍCH NGHI!',
      color: '#72ffe0',
    });
    actions.push({
      type: 'vfx',
      vfxKind: 'unknown_slash',
      x: boss.x,
      y: boss.y,
      radius: 145,
      color: '#72ffe0',
    });
  } else if (brain.mockTier >= 2 && brain.adaptedUntil <= now) {
    // Track rapid hits in a 3s window -> activate Adaptive Armor (-25% DMG for 4s)
    if (now > brain.rapidHitsResetAt) {
      brain.rapidHitsWindow = 0;
      brain.rapidHitsResetAt = now + 3200;
    }
    brain.rapidHitsWindow += 1;
    const hitLimit = brain.mockTier === 3 ? 8 : 10;
    if (brain.rapidHitsWindow >= hitLimit) {
      brain.rapidHitsWindow = 0;
      brain.adaptedUntil = now + 3500;
      actions.push({
        type: 'text',
        x: boss.x,
        y: boss.y - 84,
        label: zalgoify('ADAPTED_0x01 (-18% DMG)', 1),
        color: '#ff48b0',
      });
      actions.push({
        type: 'vfx',
        vfxKind: 'unknown_halo',
        x: boss.x,
        y: boss.y,
        radius: 135,
        color: '#ff2e88',
      });
    }
  }

  const ratio = boss.hp / Math.max(1, boss.maxHp);
  const newPhase: 1 | 2 | 3 = ratio <= 0.34 ? 3 : ratio <= 0.7 ? 2 : 1;
  if (newPhase !== brain.phase) {
    brain.phase = newPhase;
    brain.mode = 'unstable_burst';
    brain.modeUntil = now + 2200;
    brain.anim = 'unstable';
    brain.animUntil = now + 1400;
    actions.push({
      type: 'vfx',
      vfxKind: 'unknown_vortex',
      x: boss.x,
      y: boss.y,
      radius: 280,
      color: '#ff2e88',
    });
    actions.push({
      type: 'chat_glitch',
      label:
        newPhase === 2
          ? zalgoify(brain.mockTier >= 2 ? '0x02::KH4_D4Y... /overdrive_ai' : '0x02::OVERRIDE // c0rrupt_all()', 2)
          : zalgoify('SYS.MELT!! ▓▓▓ APEX_PREDATOR_MODE', 3),
    });
  }

  // Interrupt active terminal command if players deal enough burst damage!
  if (brain.kickCast) {
    brain.kickCast.staggerDamage += damage;
    if (brain.kickCast.staggerDamage >= brain.kickCast.staggerThreshold) {
      interruptedKick = true;
      actions.push({
        type: 'text',
        x: boss.x,
        y: boss.y - 84,
        label: `⚡ NGẮT LỆNH ${brain.kickCast.commandText.split(' ')[0]} THÀNH CÔNG!`,
        color: '#72ffe0',
      });
      actions.push({
        type: 'vfx',
        vfxKind: 'unknown_slash',
        x: boss.x,
        y: boss.y,
        radius: 130,
        color: '#67e8f9',
      });
      brain.kickCast = null;
      brain.mode = 'kite';
      brain.modeUntil = now + 1400;
    }
  }

  // Smooth human-like reactive sidestep & flank-sprint when taking sustained burst!
  const jukeThreshold = Math.max(2400, boss.maxHp * 0.042);
  if (
    !brain.kickCast &&
    brain.damageTakenSinceJuke >= jukeThreshold &&
    now - brain.lastSidestepAt >= (brain.phase === 3 ? 2500 : 3600)
  ) {
    brain.damageTakenSinceJuke = 0;
    brain.lastSidestepAt = now;
    brain.strafeDir = brain.strafeDir === 1 ? -1 : 1;
    brain.mode = Math.random() < 0.58 ? 'flank' : 'bait_counter';
    brain.modeUntil = now + 1500;
    const ang = Math.atan2(boss.y - attacker.y, boss.x - attacker.x) + brain.strafeDir * 1.48;
    brain.vx = Math.cos(ang) * 410;
    brain.vy = Math.sin(ang) * 410;
    boss.vx = brain.vx;
    boss.vy = brain.vy;
    brain.anim = 'move';
    actions.push({
      type: 'vfx',
      vfxKind: 'unknown_halo',
      x: boss.x,
      y: boss.y,
      radius: 95,
      color: '#c87cff',
    });
    actions.push({
      type: 'text',
      x: boss.x,
      y: boss.y - 62,
      label: zalgoify('0x_READ', 1),
      color: '#e879f9',
    });
  }

  return { actions, interruptedKick, brokeArmor };
}

/**
 * Independent Step Function v3.0 for Entity: Unknown.
 * Adaptive Behavior Memory + Weapon-Aware Tactics + Mind-Game Feints + 75% Vision-Obstruction Admin Commands.
 */
export function stepUnknownEngine(
  brain: UnknownBrainState,
  boss: { x: number; y: number; vx?: number; vy?: number; hp: number; maxHp: number },
  players: UnknownTargetPlayer[],
  now: number,
  dtSec: number
): UnknownTickAction[] {
  const actions: UnknownTickAction[] = [];
  const alive = players.filter((p) => p.hp > 0);
  if (alive.length === 0) {
    brain.kickCast = null;
    brain.telegraphs = [];
    const dx = GLITCH_BOSS_SPAWN.x - boss.x;
    const dy = GLITCH_BOSS_SPAWN.y - boss.y;
    const d = Math.hypot(dx, dy);
    if (d > 24) {
      const spd = 155;
      brain.vx = (dx / d) * spd;
      brain.vy = (dy / d) * spd;
      boss.x += brain.vx * Math.min(0.9, dtSec);
      boss.y += brain.vy * Math.min(0.9, dtSec);
      boss.vx = brain.vx;
      boss.vy = brain.vy;
      brain.facing = brain.vx < 0 ? 'left' : 'right';
      brain.anim = 'move';
    } else {
      brain.vx = 0;
      brain.vy = 0;
      boss.vx = 0;
      boss.vy = 0;
      brain.anim = 'idle';
    }
    return actions;
  }

  // 0. Periodic eerie nonsense / mocking speech (ONLY sent inside Glitch dimension!)
  if (now - brain.lastNonsenseAt >= (brain.phase === 3 ? 5200 : 7800)) {
    brain.lastNonsenseAt = now;
    const line = randomUnknownNonsense(brain.phase === 3 ? 3 : 2, brain.mockTier);
    actions.push({
      type: 'text',
      x: boss.x,
      y: boss.y - 88,
      label: line,
      color: brain.mockTier >= 2 ? '#ff6ba8' : '#f0abfc',
    });
    if (Math.random() < 0.5) {
      actions.push({ type: 'chat_glitch', label: line });
    }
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
      if (d <= tg.radius + 18) {
        if (!p.godMode) {
          const rolled = rollUnknownDamage(p.maxHp, tg.kind, brain.phase, alive.length, brain.mockTier);
          actions.push({
            type: 'damage_player',
            targetId: p.id,
            damage: rolled.damage,
            label: `-${rolled.damage} [${rolled.tag}]`,
            stunMs: tg.kind === 'pillar' && rolled.isGlitchCrit ? 750 : 0,
            slowMs: tg.kind === 'vortex' ? 1800 : 0,
          });
        }
      } else if (d <= tg.radius + 235) {
        actions.push({
          type: 'dodge_reward',
          targetId: p.id,
        });
      }
    }
  }
  brain.telegraphs = remainingTg;

  // 2. Smart Target Selection
  let target = alive.find((p) => p.id === brain.targetId);
  if (!target || now - brain.lastDecisionAt >= 3000) {
    brain.lastDecisionAt = now;
    let best = alive[0];
    let bestScore = -Infinity;
    for (const cand of alive) {
      const dist = Math.hypot(cand.x - boss.x, cand.y - boss.y);
      const hpRatio = cand.hp / Math.max(1, cand.maxHp);
      const sc = (1.35 - hpRatio) * 480 - dist * 0.4 + Math.random() * 120;
      if (sc > bestScore) {
        bestScore = sc;
        best = cand;
      }
    }
    target = best;
    brain.targetId = target.id;
  }

  // 2b. Player Behavior Memory: learn strafe direction bias + detect stationary camping (>2.8s)!
  const tMoved = Math.hypot(target.x - brain.lastTargetPosX, target.y - brain.lastTargetPosY);
  if (tMoved > 22) {
    // Cross product of (boss->target) x (target velocity) reveals clockwise (+1) vs counter-clockwise (-1) dodge habit!
    const relX = target.x - boss.x;
    const relY = target.y - boss.y;
    const cross = relX * target.vy - relY * target.vx;
    const obsBias = cross > 150 ? 1 : cross < -150 ? -1 : 0;
    brain.targetTurnBias = brain.targetTurnBias * 0.72 + obsBias * 0.28;
    brain.lastTargetPosX = target.x;
    brain.lastTargetPosY = target.y;
    brain.targetStillSince = now;
  } else if (now - brain.targetStillSince >= 4200 && now - brain.lastCampPunishAt >= 6200 && !brain.kickCast) {
    // Anti-Cheese: punish standing still >4.2s with a clearly telegraphed Void Pillar
    brain.lastCampPunishAt = now;
    const campX = target.x + (Math.random() - 0.5) * 44;
    const campY = target.y + (Math.random() - 0.5) * 44;
    brain.telegraphs.push({
      id: `ucamp_${now}`,
      kind: 'pillar',
      x: campX,
      y: campY,
      radius: 108,
      hitAt: now + 1300,
      color: '#ff2e88',
    });
    actions.push({
      type: 'vfx',
      vfxKind: 'boss_telegraph',
      x: campX,
      y: campY,
      radius: 108,
      color: '#ff2e88',
      durationMs: 1300,
    });
    actions.push({
      type: 'text',
      x: boss.x,
      y: boss.y - 76,
      label: zalgoify('DUNG_YEN_A??', 1),
      color: '#ff48b0',
    });
  }

  // Detect heal or low-HP -> Predator Rush + immediate pressure!
  const curHpRatio = target.hp / Math.max(1, target.maxHp);
  const justHealed = curHpRatio - brain.lastTargetHpRatio >= 0.18;
  if (justHealed && !brain.kickCast) {
    brain.mode = 'predator_rush';
    brain.modeUntil = now + 2200;
    // Accelerate next visual-obstruction command to pressure the heal!
    brain.lastAdminCmdAt = Math.min(brain.lastAdminCmdAt, now - 5500);
  } else if (curHpRatio < 0.35 && !brain.kickCast && brain.mode !== 'predator_rush') {
    brain.mode = 'predator_rush';
    brain.modeUntil = now + 2000;
  }
  brain.lastTargetHpRatio = curHpRatio;

  // 3. Handle Active Admin Console Command Execution (NO /kill, NO forced player teleport!)
  if (brain.kickCast) {
    const kc = brain.kickCast;
    const cmdTarget = alive.find((p) => p.id === kc.targetId) || target;
    if (!cmdTarget || (kc.cmdKind === 'kick' && alive.length < 2)) {
      brain.kickCast = null;
    } else if (now >= kc.executeAt) {
      brain.kickCast = null;
      brain.lastAdminCmdAt = now;
      if (kc.cmdKind === 'kick') brain.lastKickAt = now;
      brain.mode = 'flank';
      brain.modeUntil = now + 1800;

      if (kc.cmdKind === 'kick') {
        actions.push({
          type: 'vfx',
          vfxKind: 'unknown_vortex',
          x: cmdTarget.x,
          y: cmdTarget.y,
          radius: 175,
          color: '#ff2e88',
        });
        actions.push({
          type: 'kick_player',
          targetId: cmdTarget.id,
          commandText: kc.commandText,
          label: `> ${kc.commandText} — Bị [Unknown] đá văng khỏi Map Glitch!`,
        });
      } else {
        actions.push({
          type: 'vfx',
          vfxKind: 'unknown_halo',
          x: cmdTarget.x,
          y: cmdTarget.y,
          radius: 165,
          color: kc.cmdKind === 'corrupt_ui' || kc.cmdKind === 'fake_error' ? '#ff2e88' : '#c084fc',
        });
        actions.push({
          type: 'admin_hack_player',
          targetId: cmdTarget.id,
          hackKind: kc.cmdKind,
          hackDurationMs:
            kc.cmdKind === 'corrupt_ui'
              ? 8800
              : kc.cmdKind === 'fake_error'
                ? 4600
                : kc.cmdKind === 'cd_lock'
                  ? 7000
                  : kc.cmdKind === 'ban_skill'
                    ? 5500
                    : 2400,
          hackSlot: kc.extraSlot,
          commandText: kc.commandText,
          label: `> ${kc.commandText}`,
        });
      }
      return actions;
    } else {
      const dx = cmdTarget.x - boss.x;
      const dy = cmdTarget.y - boss.y;
      const d = Math.hypot(dx, dy) || 1;
      const driftSpd = 75;
      brain.vx = (-dy / d) * driftSpd * brain.strafeDir;
      brain.vy = (dx / d) * driftSpd * brain.strafeDir;
      const nextPos = clampToGlitchArena(
        boss.x + brain.vx * Math.min(0.9, dtSec),
        boss.y + brain.vy * Math.min(0.9, dtSec)
      );
      boss.x = nextPos.x;
      boss.y = nextPos.y;
      boss.vx = brain.vx;
      boss.vy = brain.vy;
      brain.facing = dx < 0 ? 'left' : 'right';
      brain.anim = 'unstable';
      return actions;
    }
  }

  // Trigger Admin Console Commands — 75% Visual-Obstruction (/blind_void, /corrupt_ui, /desync_gpu, /spawn_err_box), 25% Tactical!
  const mockFast = brain.mockTier >= 2 ? 0.86 : 1;
  const adminCmdCd = Math.round((brain.phase === 1 ? 8800 : brain.phase === 2 ? 7000 : 5600) * mockFast);
  if (now - brain.lastAdminCmdAt >= adminCmdCd) {
    const kickCd = brain.phase === 3 ? 14000 : 18500;
    const canKick = alive.length >= 2 && now - brain.lastKickAt >= kickCd;
    const nonGod = alive.filter((p) => !p.godMode);
    const victim = nonGod.length
      ? nonGod[Math.floor(Math.random() * nonGod.length)]
      : alive[Math.floor(Math.random() * alive.length)];
    const handle = victim.username || victim.name.replace(/\s+/g, '_').toLowerCase();

    let cmdKind: UnknownAdminCmdKind;
    let commandText: string;
    let extraSlot: 's1' | 's2' | 's3' | 's4' | undefined;
    let castMs = 1950;

    if (canKick && Math.random() < 0.35) {
      cmdKind = 'kick';
      commandText = `/kick @${handle}`;
      castMs = 2600;
    } else if (Math.random() < 0.75) {
      // 75% Vision-Obstruction / Screen-Glitch Commands (58% Native OS Error Dialogs, 42% Screen Corrupt)!
      const visRoll = Math.random();
      if (visRoll < 0.58) {
        cmdKind = 'fake_error';
        commandText = `/spawn_err_box @${handle} --x3`;
      } else {
        cmdKind = 'corrupt_ui';
        const visCmds = [
          `/blind_void @${handle} --static`,
          `/corrupt_ui @${handle} --melt`,
          `/desync_gpu @${handle} --invert`,
        ];
        commandText = visCmds[Math.floor(Math.random() * visCmds.length)];
      }
    } else {
      const pool: UnknownAdminCmdKind[] = ['cd_lock', 'ban_skill', 'slow', 'drain_mp'];
      cmdKind = pool[Math.floor(Math.random() * pool.length)];
      if (cmdKind === 'cd_lock') {
        commandText = `/cd_lock @${handle} +5s`;
      } else if (cmdKind === 'ban_skill') {
        const slots: Array<'s1' | 's2' | 's3' | 's4'> = ['s1', 's2', 's3', 's4'];
        extraSlot = slots[Math.floor(Math.random() * slots.length)];
        commandText = `/ban_skill @${handle} ${extraSlot}`;
      } else if (cmdKind === 'slow') {
        commandText = `/gravity @${handle} 0.45`;
      } else {
        commandText = `/drain_mp @${handle} 40%`;
      }
    }

    brain.kickCast = {
      targetId: victim.id,
      targetName: victim.name,
      targetUsername: handle,
      cmdKind,
      commandText,
      startedAt: now,
      executeAt: now + castMs,
      staggerDamage: 0,
      staggerThreshold: Math.max(3500, Math.round(boss.maxHp * 0.045)),
      extraSlot,
    };
    brain.mode = 'casting_cmd';
    brain.anim = 'unstable';
    brain.animUntil = now + castMs;
    actions.push({
      type: 'vfx',
      vfxKind: 'unknown_halo',
      x: boss.x,
      y: boss.y,
      radius: 155,
      color: '#ff2e88',
    });
    return actions;
  }

  // 4. Weapon-Aware + Mind-Game Feint Tactical Steering
  const dx = target.x - boss.x;
  const dy = target.y - boss.y;
  const dist = Math.hypot(dx, dy) || 1;
  brain.facing = dx < 0 ? 'left' : 'right';
  const targetIsRanged = Boolean(target.weaponId && RANGED_WEAPONS.has(target.weaponId));

  if (now >= brain.nextStrafeFlipAt) {
    // Counter player's learned turn bias 60% of the time so Unknown cuts off their circle!
    if (Math.abs(brain.targetTurnBias) > 0.25 && Math.random() < 0.6) {
      brain.strafeDir = brain.targetTurnBias > 0 ? -1 : 1;
    } else {
      brain.strafeDir = brain.strafeDir === 1 ? -1 : 1;
    }
    brain.nextStrafeFlipAt = now + 1300 + Math.random() * 1700;
  }

  // Mind-Game Feint Dash in Phase 2/3 or Mock Mode!
  if (
    (brain.phase >= 2 || brain.mockTier >= 2) &&
    dist > 170 &&
    dist < 420 &&
    now - brain.lastFeintAt >= 5800 &&
    Math.random() < 0.35
  ) {
    brain.lastFeintAt = now;
    brain.mode = 'feint_dash';
    brain.modeUntil = now + 950;
    brain.strafeDir = brain.strafeDir === 1 ? -1 : 1;
  } else if (now >= brain.modeUntil) {
    const roll = Math.random();
    if (targetIsRanged) {
      // Against Ranged (Bow/Magic/Fan/Brush/Ultraman/Mio): relentlessly cut off angles & rush!
      brain.mode = dist > 300 ? (roll < 0.65 ? 'cut_off' : 'rush') : roll < 0.55 ? 'flank' : 'strafe';
    } else {
      // Against Melee (Sword/Blade/Spear/NgocLong): orbit-kite & bait-counter!
      brain.mode =
        dist > 400
          ? roll < 0.5 ? 'flank' : 'rush'
          : dist < 155
            ? roll < 0.45 ? 'kite' : roll < 0.8 ? 'bait_counter' : 'strafe'
            : roll < 0.48 ? 'strafe' : roll < 0.78 ? 'flank' : 'bait_counter';
    }
    brain.modeUntil = now + 1500 + Math.random() * 1400;
  }

  const speedBoost = brain.mockTier === 3 ? 1.12 : brain.mockTier === 2 ? 1.07 : 1;
  const baseSpeed =
    (brain.phase === 1 ? 270 : brain.phase === 2 ? 310 : 350) *
    speedBoost *
    (brain.mode === 'predator_rush' || brain.mode === 'feint_dash' ? 1.16 : 1) *
    (alive.length >= 2 ? 1.06 : 1);

  // Predictive intercept factoring in learned player turn bias!
  const predLead = brain.mode === 'cut_off' ? 0.46 : 0.34;
  const predX = target.x + target.vx * predLead;
  const predY = target.y + target.vy * predLead;
  const pdx = predX - boss.x;
  const pdy = predY - boss.y;
  const pdist = Math.hypot(pdx, pdy) || 1;
  const ux = pdx / pdist;
  const uy = pdy / pdist;
  const perpX = -uy * brain.strafeDir;
  const perpY = ux * brain.strafeDir;

  const edgeDx = (boss.x - GLITCH_ARENA_CENTER.x) / 860;
  const edgeDy = (boss.y - GLITCH_ARENA_CENTER.y) / 460;
  const edgeDist = Math.hypot(edgeDx, edgeDy);
  const centerPullX = edgeDist > 0.78 ? -edgeDx * 0.88 : 0;
  const centerPullY = edgeDist > 0.78 ? -edgeDy * 0.88 : 0;

  let desiredX = 0;
  let desiredY = 0;
  if (brain.mode === 'rush' || brain.mode === 'predator_rush' || brain.mode === 'cut_off') {
    desiredX = ux * 0.92 + perpX * 0.34;
    desiredY = uy * 0.92 + perpY * 0.34;
  } else if (brain.mode === 'feint_dash') {
    // First half lunges directly, second half snaps 90 deg sideways behind player!
    const lateHalf = brain.modeUntil - now < 480;
    desiredX = lateHalf ? perpX * 0.96 + ux * 0.25 : ux * 0.95 - perpX * 0.2;
    desiredY = lateHalf ? perpY * 0.96 + uy * 0.25 : uy * 0.95 - perpY * 0.2;
  } else if (brain.mode === 'flank') {
    desiredX = ux * 0.46 + perpX * 0.9;
    desiredY = uy * 0.46 + perpY * 0.9;
  } else if (brain.mode === 'strafe') {
    const radial = dist > 265 ? 0.36 : dist < 165 ? -0.44 : 0.04;
    desiredX = ux * radial + perpX * 0.94;
    desiredY = uy * radial + perpY * 0.94;
  } else if (brain.mode === 'kite' || brain.mode === 'bait_counter') {
    desiredX = -ux * 0.66 + perpX * 0.76;
    desiredY = -uy * 0.66 + perpY * 0.76;
  } else {
    desiredX = ux * 0.35 + perpX * 0.55;
    desiredY = uy * 0.35 + perpY * 0.55;
  }

  desiredX += centerPullX;
  desiredY += centerPullY;
  const dLen = Math.hypot(desiredX, desiredY) || 1;
  const targetVx = (desiredX / dLen) * baseSpeed;
  const targetVy = (desiredY / dLen) * baseSpeed;

  const steerAlpha = Math.min(1, dtSec * 4.6);
  brain.vx += (targetVx - brain.vx) * steerAlpha;
  brain.vy += (targetVy - brain.vy) * steerAlpha;

  const clampedDt = Math.min(0.85, Math.max(0.05, dtSec));
  const nextPos = clampToGlitchArena(boss.x + brain.vx * clampedDt, boss.y + brain.vy * clampedDt);
  boss.x = nextPos.x;
  boss.y = nextPos.y;
  boss.vx = brain.vx;
  boss.vy = brain.vy;
  if (now >= brain.animUntil) {
    brain.anim = Math.hypot(brain.vx, brain.vy) > 18 ? 'move' : 'idle';
  }

  // 5. Human-Like Combat Skill Patterns (clear dodge windows + natural human aim scatter — NO aimbot!)
  // A) Void Pillar Barrage (humanized prediction with natural scatter & generous 1.35s dodge window)
  const pillarCd = Math.round((brain.phase === 1 ? 5200 : brain.phase === 2 ? 4200 : 3400) * mockFast);
  if (now - brain.lastPillarAt >= pillarCd && dist <= 700) {
    brain.lastPillarAt = now;
    brain.anim = 'unstable';
    brain.animUntil = now + 580;
    const count = brain.phase === 3 ? 3 : 2;
    const biasSign = brain.targetTurnBias >= 0 ? 1 : -1;
    for (let i = 0; i < count; i++) {
      const leadSec = 0.14 + i * 0.14;
      const biasAngle = i === 0 ? 0 : biasSign * (0.22 * i);
      const lvx = target.vx * Math.cos(biasAngle) - target.vy * Math.sin(biasAngle);
      const lvy = target.vx * Math.sin(biasAngle) + target.vy * Math.cos(biasAngle);
      const aim = clampToGlitchArena(
        target.x + lvx * leadSec + (Math.random() - 0.5) * (i === 0 ? 90 : 175),
        target.y + lvy * leadSec + (Math.random() - 0.5) * (i === 0 ? 85 : 160)
      );
      const rad = brain.phase === 3 ? 114 : 104;
      brain.telegraphs.push({
        id: `utg_${now}_${i}`,
        kind: 'pillar',
        x: aim.x,
        y: aim.y,
        radius: rad,
        hitAt: now + 1350 + i * 170,
        color: i % 2 === 0 ? '#c87cff' : '#ff2e88',
      });
      actions.push({
        type: 'vfx',
        vfxKind: 'boss_telegraph',
        x: aim.x,
        y: aim.y,
        radius: rad,
        color: i % 2 === 0 ? '#c87cff' : '#ff2e88',
        durationMs: 1350 + i * 170,
      });
    }
  }

  // B) Spiral Void Vortex
  const vortexCd = Math.round((brain.phase === 3 ? 5800 : 7200) * mockFast);
  if ((brain.phase >= 2 || brain.mode === 'bait_counter') && now - brain.lastVortexAt >= vortexCd && dist <= 360) {
    brain.lastVortexAt = now;
    brain.anim = 'unstable';
    brain.animUntil = now + 760;
    const rad = 168;
    brain.telegraphs.push({
      id: `uvx_${now}`,
      kind: 'vortex',
      x: boss.x,
      y: boss.y,
      radius: rad,
      hitAt: now + 1300,
      color: '#ff2e88',
    });
    actions.push({
      type: 'vfx',
      vfxKind: 'boss_telegraph',
      x: boss.x,
      y: boss.y,
      radius: rad,
      color: '#ff2e88',
      durationMs: 1300,
    });
  }

  // C) Human-Aimed Telegraphed Glitch Beam (780ms warning + human scatter so sidestepping cleanly dodges!)
  const beamCd = Math.round((brain.phase === 1 ? 3500 : brain.phase === 2 ? 2850 : 2350) * mockFast);
  if (now - brain.lastBeamAt >= beamCd && dist >= 145 && dist <= 620) {
    brain.lastBeamAt = now;
    brain.anim = 'attack';
    brain.animUntil = now + 440;
    // Human reaction scatter ±75px + mild imperfect lead -> feels like a real player aiming manually!
    const aim = clampToGlitchArena(
      target.x + target.vx * 0.16 + (Math.random() - 0.5) * 145,
      target.y + target.vy * 0.16 + (Math.random() - 0.5) * 145
    );
    const beamRad = 86;
    brain.telegraphs.push({
      id: `ubm_${now}`,
      kind: 'beam',
      x: aim.x,
      y: aim.y,
      radius: beamRad,
      hitAt: now + 780,
      color: '#d48aff',
    });
    actions.push({
      type: 'vfx',
      vfxKind: 'boss_telegraph',
      x: aim.x,
      y: aim.y,
      radius: beamRad,
      color: '#d48aff',
      durationMs: 780,
    });
  }

  // D) Melee Glitch Tendril Slash (short range, misses if target is actively dodging fast!)
  const slashCd = Math.round((brain.phase === 1 ? 1750 : brain.phase === 2 ? 1450 : 1200) * mockFast);
  if (now - brain.lastBasicAt >= slashCd && dist <= 148) {
    brain.lastBasicAt = now;
    brain.anim = 'attack';
    brain.animUntil = now + 380;
    const missOffsetX = (Math.random() - 0.5) * 40;
    const missOffsetY = (Math.random() - 0.5) * 40;
    actions.push({
      type: 'vfx',
      vfxKind: 'unknown_slash',
      x: boss.x,
      y: boss.y,
      tx: target.x + missOffsetX,
      ty: target.y + missOffsetY,
      radius: 88,
      color: '#b876ff',
    });
    const targetSpeed = Math.hypot(target.vx, target.vy);
    const humanWhiff = targetSpeed > 130 && Math.random() < 0.34;
    if (!target.godMode && !humanWhiff) {
      const rolled = rollUnknownDamage(target.maxHp, 'slash', brain.phase, alive.length, brain.mockTier);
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
    if (intensity >= 3 && Math.random() < 0.18) {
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
  'k9x_0xFF ?? ▓▒░ ... 0110_ERR',
  'why did you turn back...?',
  'u_i.melt() // ∅≠∆ ???',
  'COME INSIDE.',
];

export const UNKNOWN_INTRO_DIALOGUE: string[] = [
  'wanna play smth?',
  '0xDEAD_NaN // ▓▒░ xX??!',
  'HP = NaN ... RULES = NULL ...',
  '/blind_void --static ... /clone --split',
  'B3G1N_0x00.',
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
          { label: '📜 Mở Tàng Kinh Các', action: 'open_gongfa' },
          { label: '💬 Chuyện kỳ lạ gần đây?', action: 'next', nextNode: 'rumor' },
          { label: '👁️ Góc trên bên phải map...', action: 'next', nextNode: 'secret_ask', creepyHint: true },
          { label: 'Rời đi', action: 'close' },
        ],
      },
      fear_slip: {
        text: '...Hử?! Ngươi vừa bước từ phía Đông Bắc về phải không?! Xin lỗi, lão phu giật mình... Dạo này những trang cổ tịch cứ tự động biến thành ký tự lỗi không sao đọc nổi...',
        glitchWord: 'U̷n̸k̶n̴o̵w̸n̵',
        mood: 'terrified',
        choices: [
          { label: '👁️ Ký tự lỗi gì cơ?', action: 'next', nextNode: 'secret_ask', creepyHint: true },
          { label: '📜 Mở Tàng Kinh Các', action: 'open_gongfa' },
          { label: 'Rời đi', action: 'close' },
        ],
      },
      rumor: {
        text: 'Suỵt! Nói nhỏ thôi... Đêm nào lão phu cũng cảm thấy một thực thể tối cao đang dõi theo toàn bộ Vân Mộng Sơn. Nó thậm chí nắm quyền bẻ cong cả giao diện và luật lệ nơi này...',
        mood: 'nervous',
        choices: [
          { label: '👁️ Nó đang ẩn nấp ở đâu?', action: 'next', nextNode: 'secret_ask', creepyHint: true },
          { label: '📜 Mở Tàng Kinh Các', action: 'open_gongfa' },
          { label: 'Rời đi', action: 'close' },
        ],
      },
      secret_ask: {
        text: 'Đừng bao giờ bước ra ngoài mép góc trên bên phải của bản đồ! Ai cố đi sâu ra khỏi rìa trời nơi đó sẽ thấy thứ không nên thấy... một hành lang gỗ tối đen chỉ hiện ra bên ngoài bản đồ.',
        glitchWord: 'w̵a̷n̸n̶a̴ ̷p̵l̸a̵y̴ ̵s̷m̴t̵h̸?̵',
        mood: 'terrified',
        choices: [
          { label: '⚔️ Làm sao đối phó nó?', action: 'next', nextNode: 'tip' },
          { label: '📜 Mở Tàng Kinh Các', action: 'open_gongfa' },
          { label: 'Ta hiểu rồi', action: 'close' },
        ],
      },
      tip: {
        text: 'Không thể giết chết nó đâu — đánh tới cùng nó sẽ bỏ chạy vào hư vô và đánh rơi Chìa Khóa SS2! Ngươi càng mạnh nó càng khinh thường và tự đẩy sinh mệnh lên cao hơn nữa...',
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
          { label: '💬 Sao tay nàng run vậy?', action: 'next', nextNode: 'tremble', creepyHint: true },
          { label: 'Rời đi', action: 'close' },
        ],
      },
      fear_slip: {
        text: 'Á—! Đừng đứng lặng lẽ sau lưng ta như vậy! Ta cứ tưởng là... là "Thứ Đó" cuối cùng cũng bước ra khỏi góc trên bên phải bản đồ rồi...',
        glitchWord: 'E̷R̸R̶O̴R̵_N̸a̷N̶',
        mood: 'terrified',
        choices: [
          { label: '👁️ Thứ Đó là ai?', action: 'next', nextNode: 'tremble', creepyHint: true },
          { label: '🔥 Khai Lò Luyện Đan', action: 'open_alchemy' },
          { label: 'Rời đi', action: 'close' },
        ],
      },
      tremble: {
        text: 'Chúng ta ở trong thế giới này đều sống trong sợ hãi từng ngày... Có một Thực Thể Tối Cao nằm ngoài mọi quy luật ở phía ngoài góc trên bên phải. Một khi đã bước vào đó... sẽ không có đường quay ra đâu!',
        glitchWord: '/̷b̸l̶i̴n̵d̸_v̷o̵i̶d̵',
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
          { label: '🧪 Mở Chợ Đen & Mua Thuốc', action: 'open_market' },
          { label: '💬 Tin đồn Thực Thể & SS2', action: 'next', nextNode: 'secret_shop', creepyHint: true },
          { label: 'Rời đi', action: 'close' },
        ],
      },
      fear_slip: {
        text: 'Khách... khách quý đừng nhắc tên nó trong tiệm ta! Hôm qua hai vị Chân Tiên kéo nhau ra ngoài góc trên bên phải... Nó phân thân tách đôi không gian, rồi che mù màn hình cả hai luôn!',
        glitchWord: '/̷c̸l̶o̴n̵e̸ ̸-̴-̷s̵p̶l̵i̸t̵',
        mood: 'terrified',
        choices: [
          { label: '🔑 Đánh xong rơi thứ gì?', action: 'next', nextNode: 'secret_shop', creepyHint: true },
          { label: '🧪 Mua Thuốc Hồi Máu!', action: 'open_market' },
          { label: 'Rời đi', action: 'close' },
        ],
      },
      secret_shop: {
        text: 'Suỵt! Con Thực Thể đó không bao giờ chết — bức nó bỏ chạy sẽ rơi lại [Chìa Khóa SS2] ngay trên sàn! Nhặt lên trị giá tới 25 TRIỆU Linh Thạch + 2.5 TRIỆU Tiên Ngọc, hoặc giữ lại mở bản cập nhật SS2!',
        glitchWord: 'S̵S̷2̸_K̶E̵Y̴',
        mood: 'nervous',
        choices: [
          { label: '🧪 Mở Chợ Đen & Mua Thuốc', action: 'open_market' },
          { label: 'Ta sẽ thử sức!', action: 'close' },
        ],
      },
    },
  },
};
