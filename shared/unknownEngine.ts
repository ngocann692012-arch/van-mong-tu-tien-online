/**
 * Dedicated Independent AI & Glitch Engine for Easter Egg Boss: [Entity: Unknown]
 * - Strongest, smartest independent bot engine in the game
 * - Smooth continuous human-like velocity steering: flanking arcs, strafing, kiting,
 *   reactive juking, punish-rushing heals, and predictive intercepting (NO choppy teleporting)
 * - Admin-level console command suite (NEVER /kill!):
 *   /kick, /cd_lock, /corrupt_ui, /ban_skill, /tp_swap, /slow, /drain_mp
 * - Unpredictable variable chaos damage + corrupted Zalgo nonsense speech
 * - Unknown NEVER dies: when defeated it runs `/disconnect --self`, flees into a void rift,
 *   and drops a physical `Chìa Khóa SS2` pickup on the arena floor!
 */

export type UnknownMode =
  | 'stalk'
  | 'strafe'
  | 'flank'
  | 'kite'
  | 'rush'
  | 'casting_cmd'
  | 'unstable_burst';

export type UnknownAdminCmdKind =
  | 'kick'
  | 'cd_lock'
  | 'corrupt_ui'
  | 'ban_skill'
  | 'tp_swap'
  | 'slow'
  | 'drain_mp';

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
  phase: 1 | 2 | 3;
  targetId: string | null;
  lastTargetHpRatio: number;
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

export const UNKNOWN_BASE_HP = 1_200_000;
export const UNKNOWN_CLEAR_STONES = 5_000_000;
export const UNKNOWN_CLEAR_JADE = 50_000;
export const SS2_KEY_REDEEM_STONES = 25_000_000;
export const SS2_KEY_REDEEM_JADE = 2_500_000;

export function getUnknownMaxHpForPlayers(playerCount: number, highestPlayerPower: number): number {
  const n = Math.max(1, playerCount);
  const baseByPower = Math.max(UNKNOWN_BASE_HP, Math.round(highestPlayerPower * 9.5));
  const coopMult = n === 1 ? 1 : 1 + (n - 1) * 0.85;
  return Math.round(baseByPower * coopMult);
}

export function createUnknownBrain(now: number): UnknownBrainState {
  return {
    mode: 'strafe',
    modeUntil: now + 2200,
    strafeDir: Math.random() > 0.5 ? 1 : -1,
    nextStrafeFlipAt: now + 1800,
    lastDecisionAt: now,
    lastBasicAt: now + 800,
    lastBeamAt: now + 2000,
    lastPillarAt: now + 3200,
    lastVortexAt: now + 6200,
    lastSidestepAt: now + 3500,
    lastAdminCmdAt: now + 5200,
    lastKickAt: now + 10000,
    lastNonsenseAt: now + 2500,
    phase: 1,
    targetId: null,
    lastTargetHpRatio: 1,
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
  'sk1ll.cd *= 999',
  'n0_esc4pe_???_¥',
  '0x7F 0x7F 0x7F...',
  'y0u_c4nt_k1ll_m3',
];

export function randomUnknownNonsense(intensity: 1 | 2 | 3 = 2): string {
  const raw = UNKNOWN_NONSENSE_LINES[Math.floor(Math.random() * UNKNOWN_NONSENSE_LINES.length)];
  return zalgoify(raw, intensity);
}

/**
 * Unpredictable variable damage roll — never fixed!
 * Strongest boss in the game: dangerous fluctuating spikes, yet always survivable with potions + dodging.
 */
export function rollUnknownDamage(
  targetMaxHp: number,
  attackKind: 'slash' | 'beam' | 'pillar' | 'vortex',
  phase: 1 | 2 | 3,
  coopPlayers: number
): { damage: number; tag: string; isGlitchCrit: boolean } {
  const basePct =
    attackKind === 'slash'
      ? 0.18
      : attackKind === 'beam'
        ? 0.25
        : attackKind === 'pillar'
          ? 0.31
          : 0.36;
  const phaseMult = phase === 1 ? 1.08 : phase === 2 ? 1.25 : 1.44;
  const coopMult = coopPlayers >= 2 ? 1.15 : 1;

  const r = Math.random();
  let chaosMult: number;
  let tag = 'ERR';
  let isGlitchCrit = false;
  if (r < 0.1) {
    chaosMult = 0.25 + Math.random() * 0.28;
    tag = 'NULL';
  } else if (r < 0.62) {
    chaosMult = 0.78 + Math.random() * 0.85;
    tag = r < 0.36 ? 'GLITCH' : '0x7F';
  } else if (r < 0.87) {
    chaosMult = 1.55 + Math.random() * 0.45;
    tag = 'CORRUPT!';
    isGlitchCrit = true;
  } else {
    chaosMult = 2.05 + Math.random() * 0.45;
    tag = 'FATAL_NaN!';
    isGlitchCrit = true;
  }

  const raw = Math.round(targetMaxHp * basePct * phaseMult * coopMult * chaosMult);
  // Cap single hit at 56% maxHp so Unknown hits terrifyingly hard yet stays survivable with potions + dodging
  const capped = Math.max(80, Math.min(Math.round(targetMaxHp * 0.56), raw));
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
 * - Escalates phases smoothly
 * - Allows players to stagger-interrupt active admin console commands
 * - Triggers smooth human-like reactive evasive dash/sidestep (NO abrupt choppy teleporting!)
 */
export function onUnknownDamaged(
  brain: UnknownBrainState,
  boss: { x: number; y: number; vx?: number; vy?: number; hp: number; maxHp: number },
  attacker: { id: string; x: number; y: number },
  damage: number,
  now: number
): { actions: UnknownTickAction[]; interruptedKick: boolean } {
  const actions: UnknownTickAction[] = [];
  let interruptedKick = false;
  brain.damageTakenSinceJuke += damage;

  const ratio = boss.hp / Math.max(1, boss.maxHp);
  const newPhase: 1 | 2 | 3 = ratio <= 0.34 ? 3 : ratio <= 0.7 ? 2 : 1;
  if (newPhase !== brain.phase) {
    brain.phase = newPhase;
    brain.mode = 'unstable_burst';
    brain.modeUntil = now + 2400;
    brain.anim = 'unstable';
    brain.animUntil = now + 1500;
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
          ? zalgoify('0x02::OVERRIDE // c0rrupt_all()', 2)
          : zalgoify('SYS.MELT!! ▓▓▓ k9x_FATAL_NaN', 3),
    });
  }

  // Interrupt active admin command if players deal enough burst damage!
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
    now - brain.lastSidestepAt >= (brain.phase === 3 ? 2800 : 4000)
  ) {
    brain.damageTakenSinceJuke = 0;
    brain.lastSidestepAt = now;
    brain.strafeDir = brain.strafeDir === 1 ? -1 : 1;
    brain.mode = Math.random() < 0.55 ? 'flank' : 'kite';
    brain.modeUntil = now + 1500;
    // Inject smooth lateral velocity burst (human juke, not jarring snap!)
    const ang = Math.atan2(boss.y - attacker.y, boss.x - attacker.x) + brain.strafeDir * 1.45;
    brain.vx = Math.cos(ang) * 390;
    brain.vy = Math.sin(ang) * 390;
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
      label: zalgoify('0x_EVADE', 1),
      color: '#e879f9',
    });
  }

  return { actions, interruptedKick };
}

/**
 * Independent Step Function for Entity: Unknown.
 * Smooth human-like steering + Admin-level Console Hacks + Chaotic Combat Skills.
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
      const spd = 150;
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

  // 0. Periodic eerie nonsense speech (makes Unknown feel alive & corrupted!)
  if (now - brain.lastNonsenseAt >= (brain.phase === 3 ? 5200 : 8200)) {
    brain.lastNonsenseAt = now;
    const line = randomUnknownNonsense(brain.phase === 3 ? 3 : 2);
    actions.push({
      type: 'text',
      x: boss.x,
      y: boss.y - 88,
      label: line,
      color: '#f0abfc',
    });
    if (Math.random() < 0.45) {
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
          const rolled = rollUnknownDamage(p.maxHp, tg.kind, brain.phase, alive.length);
          actions.push({
            type: 'damage_player',
            targetId: p.id,
            damage: rolled.damage,
            label: `-${rolled.damage} [${rolled.tag}]`,
            stunMs: tg.kind === 'pillar' && rolled.isGlitchCrit ? 850 : 0,
            slowMs: tg.kind === 'vortex' ? 2000 : 0,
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

  // 2. Smart Target Selection (reads HP, spacing, & co-op positioning like a human PvPer)
  let target = alive.find((p) => p.id === brain.targetId);
  if (!target || now - brain.lastDecisionAt >= 3200) {
    brain.lastDecisionAt = now;
    let best = alive[0];
    let bestScore = -Infinity;
    for (const cand of alive) {
      const dist = Math.hypot(cand.x - boss.x, cand.y - boss.y);
      const hpRatio = cand.hp / Math.max(1, cand.maxHp);
      const sc = (1.35 - hpRatio) * 480 - dist * 0.4 + Math.random() * 130;
      if (sc > bestScore) {
        bestScore = sc;
        best = cand;
      }
    }
    target = best;
    brain.targetId = target.id;
  }

  // Punish-rush if target just drank a potion!
  const curHpRatio = target.hp / Math.max(1, target.maxHp);
  if (curHpRatio - brain.lastTargetHpRatio >= 0.2 && !brain.kickCast) {
    brain.mode = 'rush';
    brain.modeUntil = now + 2200;
  }
  brain.lastTargetHpRatio = curHpRatio;

  // 3. Handle Active Admin Console Command Execution (NO /kill — all other admin powers!)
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
          color: kc.cmdKind === 'corrupt_ui' ? '#ff2e88' : '#c084fc',
        });
        actions.push({
          type: 'admin_hack_player',
          targetId: cmdTarget.id,
          hackKind: kc.cmdKind,
          hackDurationMs:
            kc.cmdKind === 'corrupt_ui'
              ? 8800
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
      // Smooth slow orbital drift even while typing commands (looks alive & intimidating!)
      const dx = cmdTarget.x - boss.x;
      const dy = cmdTarget.y - boss.y;
      const d = Math.hypot(dx, dy) || 1;
      const driftSpd = 65;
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

  // Trigger Admin Console Commands periodically — PRIMARILY visual obstruction / blinding glitch hacks (~70%) so it's hard to see!
  const adminCmdCd = brain.phase === 1 ? 9000 : brain.phase === 2 ? 7200 : 5800;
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
    let castMs = 2000;

    if (canKick && Math.random() < 0.35) {
      cmdKind = 'kick';
      commandText = `/kick @${handle}`;
      castMs = 2600;
    } else if (Math.random() < 0.7) {
      // 70% Visual-Obstruction / Screen-Glitch commands (makes screen & UI hard to see!)
      cmdKind = 'corrupt_ui';
      const visCmds = [
        `/blind_void @${handle} --static`,
        `/corrupt_ui @${handle} --melt`,
        `/desync_gpu @${handle} --invert`,
      ];
      commandText = visCmds[Math.floor(Math.random() * visCmds.length)];
    } else {
      const pool: UnknownAdminCmdKind[] = ['cd_lock', 'ban_skill', 'tp_swap', 'slow', 'drain_mp'];
      cmdKind = pool[Math.floor(Math.random() * pool.length)];
      if (cmdKind === 'cd_lock') {
        commandText = `/cd_lock @${handle} +5s`;
      } else if (cmdKind === 'ban_skill') {
        const slots: Array<'s1' | 's2' | 's3' | 's4'> = ['s1', 's2', 's3', 's4'];
        extraSlot = slots[Math.floor(Math.random() * slots.length)];
        commandText = `/ban_skill @${handle} ${extraSlot}`;
      } else if (cmdKind === 'tp_swap') {
        commandText = `/flicker_fog @${handle} --blind`;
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
      staggerThreshold: Math.max(3500, Math.round(boss.maxHp * 0.048)),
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

  // 4. Human-Like Continuous Tactical Steering (smooth inertia blending, curved orbits, reading player motion!)
  const dx = target.x - boss.x;
  const dy = target.y - boss.y;
  const dist = Math.hypot(dx, dy) || 1;
  brain.facing = dx < 0 ? 'left' : 'right';

  if (now >= brain.nextStrafeFlipAt) {
    brain.strafeDir = brain.strafeDir === 1 ? -1 : 1;
    brain.nextStrafeFlipAt = now + 1500 + Math.random() * 1900;
  }
  if (now >= brain.modeUntil) {
    const roll = Math.random();
    if (dist > 430) {
      brain.mode = roll < 0.6 ? 'rush' : 'flank';
    } else if (dist < 145) {
      brain.mode = roll < 0.44 ? 'kite' : roll < 0.8 ? 'strafe' : 'unstable_burst';
    } else {
      brain.mode = roll < 0.42 ? 'strafe' : roll < 0.74 ? 'flank' : roll < 0.9 ? 'rush' : 'kite';
    }
    brain.modeUntil = now + 1700 + Math.random() * 1500;
  }

  // Lead target slightly like a real PvP player cutting off escape angles
  const baseSpeed = (brain.phase === 1 ? 265 : brain.phase === 2 ? 305 : 345) * (alive.length >= 2 ? 1.08 : 1);
  const predX = target.x + target.vx * 0.32;
  const predY = target.y + target.vy * 0.32;
  const pdx = predX - boss.x;
  const pdy = predY - boss.y;
  const pdist = Math.hypot(pdx, pdy) || 1;
  const ux = pdx / pdist;
  const uy = pdy / pdist;
  const perpX = -uy * brain.strafeDir;
  const perpY = ux * brain.strafeDir;

  // Keep away from arena edge gracefully so boss curves smoothly around the platform
  const edgeDx = (boss.x - GLITCH_ARENA_CENTER.x) / 860;
  const edgeDy = (boss.y - GLITCH_ARENA_CENTER.y) / 460;
  const edgeDist = Math.hypot(edgeDx, edgeDy);
  const centerPullX = edgeDist > 0.78 ? -edgeDx * 0.85 : 0;
  const centerPullY = edgeDist > 0.78 ? -edgeDy * 0.85 : 0;

  let desiredX = 0;
  let desiredY = 0;
  if (brain.mode === 'rush') {
    desiredX = ux * 0.9 + perpX * 0.32;
    desiredY = uy * 0.9 + perpY * 0.32;
  } else if (brain.mode === 'flank') {
    desiredX = ux * 0.45 + perpX * 0.9;
    desiredY = uy * 0.45 + perpY * 0.9;
  } else if (brain.mode === 'strafe') {
    const radial = dist > 265 ? 0.36 : dist < 165 ? -0.42 : 0.04;
    desiredX = ux * radial + perpX * 0.94;
    desiredY = uy * radial + perpY * 0.94;
  } else if (brain.mode === 'kite') {
    desiredX = -ux * 0.68 + perpX * 0.74;
    desiredY = -uy * 0.68 + perpY * 0.74;
  } else {
    desiredX = ux * 0.35 + perpX * 0.55;
    desiredY = uy * 0.35 + perpY * 0.55;
  }

  desiredX += centerPullX;
  desiredY += centerPullY;
  const dLen = Math.hypot(desiredX, desiredY) || 1;
  const targetVx = (desiredX / dLen) * baseSpeed;
  const targetVy = (desiredY / dLen) * baseSpeed;

  // Smooth acceleration steering (human momentum, zero jerky reversals!)
  const steerAlpha = Math.min(1, dtSec * 4.2);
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

  // 5. High-Threat Combat Skill Patterns
  // A) Void Pillar Barrage (telegraphed, dodgeable for Perfect Dodge!)
  const pillarCd = brain.phase === 1 ? 4400 : brain.phase === 2 ? 3400 : 2600;
  if (now - brain.lastPillarAt >= pillarCd && dist <= 680) {
    brain.lastPillarAt = now;
    brain.anim = 'unstable';
    brain.animUntil = now + 650;
    const count = brain.phase === 3 ? 4 : brain.phase === 2 ? 3 : 2;
    for (let i = 0; i < count; i++) {
      const leadSec = 0.22 + i * 0.24;
      const aim = clampToGlitchArena(
        target.x + target.vx * leadSec + (i === 0 ? 0 : (Math.random() - 0.5) * 165),
        target.y + target.vy * leadSec + (i === 0 ? 0 : (Math.random() - 0.5) * 135)
      );
      const rad = brain.phase === 3 ? 136 : 122;
      brain.telegraphs.push({
        id: `utg_${now}_${i}`,
        kind: 'pillar',
        x: aim.x,
        y: aim.y,
        radius: rad,
        hitAt: now + 1150 + i * 150,
        color: i % 2 === 0 ? '#c87cff' : '#ff2e88',
      });
      actions.push({
        type: 'vfx',
        vfxKind: 'boss_telegraph',
        x: aim.x,
        y: aim.y,
        radius: rad,
        color: i % 2 === 0 ? '#c87cff' : '#ff2e88',
        durationMs: 1150 + i * 150,
      });
    }
  }

  // B) Spiral Void Vortex (close-mid AoE)
  const vortexCd = brain.phase === 3 ? 4800 : 6600;
  if (brain.phase >= 2 && now - brain.lastVortexAt >= vortexCd && dist <= 400) {
    brain.lastVortexAt = now;
    brain.anim = 'unstable';
    brain.animUntil = now + 850;
    const rad = 195;
    brain.telegraphs.push({
      id: `uvx_${now}`,
      kind: 'vortex',
      x: boss.x,
      y: boss.y,
      radius: rad,
      hitAt: now + 1100,
      color: '#ff2e88',
    });
    actions.push({
      type: 'vfx',
      vfxKind: 'boss_telegraph',
      x: boss.x,
      y: boss.y,
      radius: rad,
      color: '#ff2e88',
      durationMs: 1100,
    });
  }

  // C) Predictive Glitch Beam
  const beamCd = brain.phase === 1 ? 2600 : brain.phase === 2 ? 2050 : 1600;
  if (now - brain.lastBeamAt >= beamCd && dist >= 145 && dist <= 620) {
    brain.lastBeamAt = now;
    brain.anim = 'attack';
    brain.animUntil = now + 480;
    const aimX = target.x + target.vx * 0.3;
    const aimY = target.y + target.vy * 0.3;
    actions.push({
      type: 'vfx',
      vfxKind: 'unknown_beam',
      x: boss.x,
      y: boss.y,
      tx: aimX,
      ty: aimY,
      radius: 90,
      color: '#d48aff',
    });
    if (!target.godMode && Math.hypot(target.x - aimX, target.y - aimY) <= 108) {
      const rolled = rollUnknownDamage(target.maxHp, 'beam', brain.phase, alive.length);
      actions.push({
        type: 'damage_player',
        targetId: target.id,
        damage: rolled.damage,
        label: `-${rolled.damage} [${rolled.tag}]`,
      });
    }
  }

  // D) Fast Glitch Tendril Slash
  const slashCd = brain.phase === 1 ? 1250 : brain.phase === 2 ? 1000 : 820;
  if (now - brain.lastBasicAt >= slashCd && dist <= 195) {
    brain.lastBasicAt = now;
    brain.anim = 'attack';
    brain.animUntil = now + 420;
    actions.push({
      type: 'vfx',
      vfxKind: 'unknown_slash',
      x: boss.x,
      y: boss.y,
      tx: target.x,
      ty: target.y,
      radius: 98,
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
  '/corrupt_ui --all ... /kick ...',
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
        text: 'Không thể giết chết nó đâu — đánh tới cùng nó sẽ bỏ chạy vào hư vô và đánh rơi Chìa Khóa SS2! Nhớ mua sẵn thật nhiều Thuốc Hồi Máu ở Chưởng Quỹ Chợ Đen, vì nó có thể bẻ cong UI, kéo dài hồi chiêu và gõ lệnh như Admin!',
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
        text: 'Chúng ta ở trong thế giới này đều sống trong sợ hãi từng ngày... Có một Thực Thể Tối Cao nằm ngoài mọi quy luật ở phía ngoài góc trên bên phải. Nếu ngươi dám đối mặt nó, nhất định phải mang thật nhiều Thuốc Hồi Máu từ Chợ Đen!',
        glitchWord: '/̷c̸o̶r̴r̵u̸p̷t̵_u̶i̵',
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
        text: 'Khách... khách quý đừng nhắc tên nó trong tiệm ta! Hôm qua hai vị Chân Tiên kéo nhau ra ngoài góc trên bên phải... 1 người bị gõ /kick văng thẳng về sảnh, người kia thì UI tan chảy sạch!',
        glitchWord: '/̷k̸i̶c̴k̵ ̸@̴.̷.̵.',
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
