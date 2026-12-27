import {
  WORLD_HEIGHT,
  WORLD_WIDTH,
  type SkinId,
  type WeaponId,
  type WorldId,
  clampToNearestWalkable,
  getWeaponDef,
  getWeaponSkill,
  isPointWalkable,
} from './gameData.js';
import type { FacingDir, FloatingTextEvent, VfxEvent } from './protocol.js';

export interface CombatActor {
  id: string;
  name: string;
  skinId?: SkinId;
  weaponId: WeaponId;
  worldId: WorldId;
  x: number;
  y: number;
  facing: FacingDir;
  flying: boolean;
  godMode: boolean;
  mp: number;
  maxMp: number;
  hp: number;
  maxHp: number;
  atk: number;
  sectId: string | null;
  shieldUntil: number;
  cooldowns: Record<string, number>;
  comboCount?: number;
  cdrPct?: number;
  bonusDmgPct?: number;
  bonusCritChance?: number;
  critStunChance?: number;
}

export interface CombatTarget {
  id: string;
  worldId: WorldId;
  x: number;
  y: number;
  godMode?: boolean;
  sectId?: string | null;
}

export interface CombatCallbacks {
  damagePlayer: (targetId: string, amount: number, isCrit: boolean) => void;
  damageEntity: (entityId: string, amount: number, isCrit: boolean) => void;
  healSelf: (hpDelta: number, mpDelta: number) => void;
  healAlly: (targetId: string, hpDelta: number) => void;
  moveActor: (targetId: string, nx: number, ny: number) => void;
  setShieldUntil: (until: number) => void;
  setCastAnimUntil: (until: number) => void;
  spendMp: (amount: number) => void;
  pushVfx: (v: VfxEvent) => void;
  pushText: (t: FloatingTextEvent) => void;
  toast: (text: string, tone?: 'info' | 'gold' | 'error') => void;
  onStunTarget?: (targetId: string, durationMs: number) => void;
}

export function facingToAngle(facing: FacingDir): number {
  if (facing === 'right') return 0;
  if (facing === 'left') return Math.PI;
  if (facing === 'up') return -Math.PI / 2;
  return Math.PI / 2;
}

function normAngleDiff(a: number, b: number): number {
  let d = a - b;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return Math.abs(d);
}

function pointToSegDist(px: number, py: number, ax: number, ay: number, bx: number, by: number): number {
  const dx = bx - ax;
  const dy = by - ay;
  const len2 = dx * dx + dy * dy;
  if (len2 === 0) return Math.hypot(px - ax, py - ay);
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / len2));
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
}

function stepPosition(x: number, y: number, dx: number, dy: number, flying: boolean, worldId: WorldId): { x: number; y: number } {
  const nx = Math.max(60, Math.min(WORLD_WIDTH - 60, x + dx));
  const ny = Math.max(60, Math.min(WORLD_HEIGHT - 60, y + dy));
  if (flying || isPointWalkable(nx, ny, worldId)) return { x: nx, y: ny };
  return clampToNearestWalkable(nx, ny, worldId);
}

function resolveAimAngle(p: CombatActor, aimAngle: number | undefined, enemies: CombatTarget[], entities: CombatTarget[], maxRange: number): number {
  if (typeof aimAngle === 'number' && Number.isFinite(aimAngle)) return aimAngle;
  let bestD = maxRange * maxRange;
  let bestAng: number | null = null;
  if (p.worldId === 'pvp') {
    for (const op of enemies) {
      if (op.id === p.id || op.worldId !== 'pvp' || op.godMode) continue;
      const d = (op.x - p.x) ** 2 + (op.y - p.y) ** 2;
      if (d < bestD) {
        bestD = d;
        bestAng = Math.atan2(op.y - p.y, op.x - p.x);
      }
    }
  }
  if (bestAng !== null) return bestAng;
  for (const e of entities) {
    if (e.worldId !== p.worldId) continue;
    const d = (e.x - p.x) ** 2 + (e.y - p.y) ** 2;
    if (d < bestD) {
      bestD = d;
      bestAng = Math.atan2(e.y - p.y, e.x - p.x);
    }
  }
  return bestAng ?? facingToAngle(p.facing);
}

function findNearestTarget(
  px: number,
  py: number,
  selfId: string,
  worldId: WorldId,
  enemies: CombatTarget[],
  entities: CombatTarget[],
  maxRange: number
): { kind: 'player' | 'entity'; target: CombatTarget } | null {
  let bestD = maxRange * maxRange;
  let bestP: CombatTarget | null = null;
  if (worldId === 'pvp') {
    for (const op of enemies) {
      if (op.id === selfId || op.worldId !== 'pvp' || op.godMode) continue;
      const d = (op.x - px) ** 2 + (op.y - py) ** 2;
      if (d < bestD) {
        bestD = d;
        bestP = op;
      }
    }
  }
  if (bestP) return { kind: 'player', target: bestP };
  let bestE: CombatTarget | null = null;
  for (const e of entities) {
    if (e.worldId !== worldId) continue;
    const d = (e.x - px) ** 2 + (e.y - py) ** 2;
    if (d < bestD) {
      bestD = d;
      bestE = e;
    }
  }
  return bestE ? { kind: 'entity', target: bestE } : null;
}

export function executeBasicAttack(
  p: CombatActor,
  enemies: CombatTarget[],
  entities: CombatTarget[],
  cb: CombatCallbacks,
  aimAngleInput?: number,
  now = Date.now()
): boolean {
  const weapon = getWeaponDef(p.weaponId);
  const b = weapon.basicAttack;
  if ((p.cooldowns['basic'] || 0) > now) return false;
  const cdrFactor = Math.max(0.45, 1 - (p.cdrPct || 0) / 100);
  const dmgFactor = 1 + (p.bonusDmgPct || 0) / 100;
  const critBonus = (p.bonusCritChance || 0) / 100;
  p.cooldowns['basic'] = now + (p.godMode ? Math.min(180, b.cooldownMs) : Math.max(120, Math.round(b.cooldownMs * cdrFactor)));
  cb.setCastAnimUntil(now + 320);
  const basicSkillId = `basic_${weapon.id}`;

  const ang = resolveAimAngle(p, aimAngleInput, enemies, entities, b.range);
  const nearest = findNearestTarget(p.x, p.y, p.id, p.worldId, enemies, entities, b.range);
  let totalDealt = 0;

  // 1. KIẾM: Ranged single + 3rd-hit Sword Intent guaranteed crit
  if (weapon.id === 'kiem') {
    p.comboCount = ((p.comboCount || 0) + 1) % (b.comboEvery || 3);
    const comboCrit = p.comboCount === 0;
    const isCrit = comboCrit || Math.random() < b.critChance;
    const dmg = Math.round(p.atk * b.damageMult * (isCrit ? (comboCrit ? 1.9 : b.critMult) : 1));
    const tx = nearest ? nearest.target.x : p.x + Math.cos(ang) * 140;
    const ty = nearest ? nearest.target.y : p.y + Math.sin(ang) * 140;
    cb.pushVfx({ id: crypto.randomUUID(), kind: 'kiemkhi', skillId: basicSkillId, casterSkinId: p.skinId, x: p.x, y: p.y, tx, ty, angle: Math.atan2(ty - p.y, tx - p.x), color: comboCrit ? '#ffe875' : weapon.accent });
    if (nearest) {
      if (nearest.kind === 'player') cb.damagePlayer(nearest.target.id, dmg, isCrit);
      else cb.damageEntity(nearest.target.id, dmg, isCrit);
      if (comboCrit) {
        cb.pushText({ id: crypto.randomUUID(), x: p.x, y: p.y - 42, text: 'Kiếm Ý!', color: '#72ffe0', kind: 'crit' });
      }
    }
    return true;
  }

  // 2. ĐAO: Wide 150deg Cone Cleave + Lifesteal
  if (weapon.id === 'dao') {
    const halfCone = (((b.coneDeg || 150) / 2) * Math.PI) / 180;
    cb.pushVfx({ id: crypto.randomUUID(), kind: 'dao_cleave', skillId: basicSkillId, casterSkinId: p.skinId, x: p.x, y: p.y, angle: ang, radius: b.range, color: weapon.color });
    for (const e of entities) {
      if (e.worldId !== p.worldId) continue;
      const dist = Math.hypot(e.x - p.x, e.y - p.y);
      if (dist <= b.range && (dist < 42 || normAngleDiff(Math.atan2(e.y - p.y, e.x - p.x), ang) <= halfCone)) {
        const isCrit = Math.random() < b.critChance;
        const dmg = Math.round(p.atk * b.damageMult * (isCrit ? b.critMult : 1));
        cb.damageEntity(e.id, dmg, isCrit);
        totalDealt += dmg;
      }
    }
    if (p.worldId === 'pvp') {
      for (const op of enemies) {
        if (op.id === p.id || op.worldId !== 'pvp' || op.godMode) continue;
        const dist = Math.hypot(op.x - p.x, op.y - p.y);
        if (dist <= b.range && (dist < 42 || normAngleDiff(Math.atan2(op.y - p.y, op.x - p.x), ang) <= halfCone)) {
          const isCrit = Math.random() < b.critChance;
          const dmg = Math.round(p.atk * b.damageMult * (isCrit ? b.critMult : 1));
          cb.damagePlayer(op.id, dmg, isCrit);
          totalDealt += dmg;
        }
      }
    }
    if (totalDealt > 0 && b.lifestealPct) {
      const heal = Math.max(8, Math.round(totalDealt * b.lifestealPct));
      cb.healSelf(heal, 0);
      cb.pushText({ id: crypto.randomUUID(), x: p.x, y: p.y - 34, text: `+${heal} KH`, color: '#ff8ea1', kind: 'heal' });
    }
    return true;
  }

  // 3. THƯƠNG: Forward Dash + Piercing Line Thrust
  if (weapon.id === 'thuong') {
    const startX = p.x;
    const startY = p.y;
    const endX = startX + Math.cos(ang) * b.range;
    const endY = startY + Math.sin(ang) * b.range;
    if (b.dashPx) {
      const moved = stepPosition(p.x, p.y, Math.cos(ang) * b.dashPx, Math.sin(ang) * b.dashPx, p.flying, p.worldId);
      cb.moveActor(p.id, moved.x, moved.y);
    }
    cb.pushVfx({ id: crypto.randomUUID(), kind: 'thuong_thrust', skillId: basicSkillId, casterSkinId: p.skinId, x: startX, y: startY, tx: endX, ty: endY, angle: ang, color: weapon.color });
    for (const e of entities) {
      if (e.worldId !== p.worldId) continue;
      if (pointToSegDist(e.x, e.y, startX, startY, endX, endY) <= 68) {
        const isCrit = Math.random() < b.critChance;
        cb.damageEntity(e.id, Math.round(p.atk * b.damageMult * (isCrit ? b.critMult : 1)), isCrit);
      }
    }
    if (p.worldId === 'pvp') {
      for (const op of enemies) {
        if (op.id === p.id || op.worldId !== 'pvp' || op.godMode) continue;
        if (pointToSegDist(op.x, op.y, startX, startY, endX, endY) <= 68) {
          const isCrit = Math.random() < b.critChance;
          cb.damagePlayer(op.id, Math.round(p.atk * b.damageMult * (isCrit ? b.critMult : 1)), isCrit);
          if (b.knockbackPx) {
            const kb = stepPosition(op.x, op.y, Math.cos(ang) * b.knockbackPx, Math.sin(ang) * b.knockbackPx, false, op.worldId);
            cb.moveActor(op.id, kb.x, kb.y);
          }
        }
      }
    }
    return true;
  }

  // 4 & 8. GUITAR: Unique 3-Beat Musical Sonic Chord Fan + Encore Beat Resonance!
  if (weapon.id === 'guitar') {
    const combo = p.comboCount || 0;
    const isEncoreBeat = combo % 3 === 2;
    p.comboCount = combo + 1;
    const chordAngles = [ang - 0.19, ang, ang + 0.19];
    const waveLen = b.range;
    const impactX = nearest ? nearest.target.x : p.x + Math.cos(ang) * 210;
    const impactY = nearest ? nearest.target.y : p.y + Math.sin(ang) * 210;

    cb.pushVfx({
      id: crypto.randomUUID(),
      kind: isEncoreBeat ? 'guitar_encore' : b.vfx,
      skillId: isEncoreBeat ? 'basic_guitar_chord3' : basicSkillId,
      casterSkinId: p.skinId,
      x: p.x,
      y: p.y,
      tx: impactX,
      ty: impactY,
      angle: ang,
      radius: isEncoreBeat ? (b.aoeRadius || 110) * 1.35 : b.aoeRadius || 110,
      color: isEncoreBeat ? '#ffe27a' : weapon.color,
    });

    if (isEncoreBeat) {
      cb.healSelf(0, 18);
      cb.pushText({ id: crypto.randomUUID(), x: p.x, y: p.y - 44, text: '♫ HÒA ÂM PHÁCH 3!', color: '#ffe27a', kind: 'qi' });
    }

    const hitByFan = (tx: number, ty: number) => {
      let fanHits = 0;
      for (const ca of chordAngles) {
        const ex = p.x + Math.cos(ca) * waveLen;
        const ey = p.y + Math.sin(ca) * waveLen;
        if (pointToSegDist(tx, ty, p.x, p.y, ex, ey) <= 58) fanHits++;
      }
      const inBeatBurst = isEncoreBeat && Math.hypot(tx - impactX, ty - impactY) <= (b.aoeRadius || 110) * 1.35;
      return fanHits > 0 ? fanHits : inBeatBurst ? 1 : 0;
    };

    for (const e of entities) {
      if (e.worldId !== p.worldId) continue;
      const hits = hitByFan(e.x, e.y);
      if (hits > 0) {
        const isCrit = Math.random() < b.critChance + critBonus || isEncoreBeat;
        const mult = b.damageMult * (0.68 + hits * 0.24) * (isEncoreBeat ? 1.25 : 1) * dmgFactor;
        cb.damageEntity(e.id, Math.round(p.atk * mult * (isCrit ? b.critMult : 1)), isCrit);
      }
    }
    if (p.worldId === 'pvp') {
      for (const op of enemies) {
        if (op.id === p.id || op.worldId !== 'pvp' || op.godMode) continue;
        const hits = hitByFan(op.x, op.y);
        if (hits > 0) {
          const isCrit = Math.random() < b.critChance + critBonus || isEncoreBeat;
          const mult = b.damageMult * (0.68 + hits * 0.24) * (isEncoreBeat ? 1.25 : 1) * dmgFactor;
          cb.damagePlayer(op.id, Math.round(p.atk * mult * (isCrit ? b.critMult : 1)), isCrit);
          if (isCrit && p.critStunChance && Math.random() * 100 < p.critStunChance) {
            cb.onStunTarget?.(op.id, 1600);
          }
        }
      }
    }
    return true;
  }

  // 10. SPACIUM (Ultraman Exclusive): Cyan Crescent Slash + 3rd-Hit Piercing Spacium Pulse Beam!
  if (weapon.id === 'spacium') {
    const combo = p.comboCount || 0;
    const isBeamBeat = combo % 3 === 2;
    p.comboCount = combo + 1;
    const beamLen = isBeamBeat ? 520 : b.range;
    const endX = p.x + Math.cos(ang) * beamLen;
    const endY = p.y + Math.sin(ang) * beamLen;
    const impactX = nearest ? nearest.target.x : p.x + Math.cos(ang) * 240;
    const impactY = nearest ? nearest.target.y : p.y + Math.sin(ang) * 240;

    cb.pushVfx({
      id: crypto.randomUUID(),
      kind: isBeamBeat ? 'ultraman_beam' : 'ultraman_slash',
      skillId: isBeamBeat ? 'basic_spacium_beam' : basicSkillId,
      casterSkinId: p.skinId,
      x: p.x,
      y: p.y,
      tx: isBeamBeat ? endX : impactX,
      ty: isBeamBeat ? endY : impactY,
      angle: ang,
      radius: isBeamBeat ? 115 : b.aoeRadius || 95,
      color: isBeamBeat ? '#c8f4ff' : weapon.color,
    });

    if (isBeamBeat) {
      cb.pushText({ id: crypto.randomUUID(), x: p.x, y: p.y - 48, text: '✦ TIA SPACIUM!', color: '#8ce0ff', kind: 'crit' });
    }

    const hitTarget = (tx: number, ty: number) =>
      isBeamBeat
        ? pointToSegDist(tx, ty, p.x, p.y, endX, endY) <= 82
        : Math.hypot(tx - impactX, ty - impactY) <= (b.aoeRadius || 95) || pointToSegDist(tx, ty, p.x, p.y, impactX, impactY) <= 58;

    for (const e of entities) {
      if (e.worldId !== p.worldId) continue;
      if (hitTarget(e.x, e.y)) {
        const isCrit = Math.random() < b.critChance + critBonus || isBeamBeat;
        const mult = b.damageMult * (isBeamBeat ? 1.55 : 1) * dmgFactor;
        cb.damageEntity(e.id, Math.round(p.atk * mult * (isCrit ? b.critMult : 1)), isCrit);
      }
    }
    if (p.worldId === 'pvp') {
      for (const op of enemies) {
        if (op.id === p.id || op.worldId !== 'pvp' || op.godMode) continue;
        if (hitTarget(op.x, op.y)) {
          const isCrit = Math.random() < b.critChance + critBonus || isBeamBeat;
          const mult = b.damageMult * (isBeamBeat ? 1.55 : 1) * dmgFactor;
          cb.damagePlayer(op.id, Math.round(p.atk * mult * (isCrit ? b.critMult : 1)), isCrit);
          if (isCrit && p.critStunChance && Math.random() * 100 < p.critStunChance) {
            cb.onStunTarget?.(op.id, 1600);
          }
        }
      }
    }
    return true;
  }

  // 11. BASS (Mio Akiyama Exclusive): Heavy Indigo Bass Shockwave + 3rd-Beat Amp Resonance!
  if (weapon.id === 'bass') {
    const combo = p.comboCount || 0;
    const isAmpBeat = combo % 3 === 2;
    p.comboCount = combo + 1;
    const impactX = nearest ? nearest.target.x : p.x + Math.cos(ang) * 230;
    const impactY = nearest ? nearest.target.y : p.y + Math.sin(ang) * 230;
    const splashR = isAmpBeat ? 150 : b.aoeRadius || 110;

    cb.pushVfx({
      id: crypto.randomUUID(),
      kind: isAmpBeat ? 'mio_amp_drop' : 'mio_bass_wave',
      skillId: isAmpBeat ? 'basic_bass_amp3' : basicSkillId,
      casterSkinId: p.skinId,
      x: p.x,
      y: p.y,
      tx: impactX,
      ty: impactY,
      angle: ang,
      radius: splashR,
      color: isAmpBeat ? '#dcd2ff' : weapon.color,
    });

    if (isAmpBeat) {
      cb.healSelf(0, 22);
      cb.pushText({ id: crypto.randomUUID(), x: p.x, y: p.y - 46, text: '♬ TRẦM ÂM CỘNG HƯỞNG!', color: '#c4a8ff', kind: 'qi' });
    }

    for (const e of entities) {
      if (e.worldId !== p.worldId) continue;
      if (Math.hypot(e.x - impactX, e.y - impactY) <= splashR) {
        const isCrit = Math.random() < b.critChance + critBonus || isAmpBeat;
        const mult = b.damageMult * (isAmpBeat ? 1.42 : 1) * dmgFactor;
        cb.damageEntity(e.id, Math.round(p.atk * mult * (isCrit ? b.critMult : 1)), isCrit);
      }
    }
    if (p.worldId === 'pvp') {
      for (const op of enemies) {
        if (op.id === p.id || op.worldId !== 'pvp' || op.godMode) continue;
        if (Math.hypot(op.x - impactX, op.y - impactY) <= splashR) {
          const isCrit = Math.random() < b.critChance + critBonus || isAmpBeat;
          const mult = b.damageMult * (isAmpBeat ? 1.42 : 1) * dmgFactor;
          cb.damagePlayer(op.id, Math.round(p.atk * mult * (isCrit ? b.critMult : 1)), isCrit);
          if (b.knockbackPx) {
            const kAng = Math.atan2(op.y - impactY, op.x - impactX);
            const kb = stepPosition(op.x, op.y, Math.cos(kAng) * b.knockbackPx, Math.sin(kAng) * b.knockbackPx, false, op.worldId);
            cb.moveActor(op.id, kb.x, kb.y);
          }
          if (isCrit && p.critStunChance && Math.random() * 100 < p.critStunChance) {
            cb.onStunTarget?.(op.id, 1600);
          }
        }
      }
    }
    return true;
  }

  // 12. HUYẾT BÀI · THIÊN CƠ (Thần Toán · Huyết Nhãn SSS Exclusive): Crimson Claw Slash + 3rd-Hit Dòng Huyết AoE + 12% Lifesteal!
  if (weapon.id === 'huyet_bai') {
    const combo = p.comboCount || 0;
    const isBloodSwirl = combo % 3 === 2;
    p.comboCount = combo + 1;
    const impactX = nearest ? nearest.target.x : p.x + Math.cos(ang) * 245;
    const impactY = nearest ? nearest.target.y : p.y + Math.sin(ang) * 245;
    const splashR = isBloodSwirl ? 165 : b.aoeRadius || 120;

    cb.pushVfx({
      id: crypto.randomUUID(),
      kind: isBloodSwirl ? 'vuc_huyet' : 'huyet_trao',
      skillId: isBloodSwirl ? 'basic_huyet_combo3' : basicSkillId,
      casterSkinId: p.skinId,
      x: p.x,
      y: p.y,
      tx: impactX,
      ty: impactY,
      angle: ang,
      radius: splashR,
      color: isBloodSwirl ? '#ff1446' : weapon.color,
    });

    if (isBloodSwirl) {
      cb.pushText({ id: crypto.randomUUID(), x: p.x, y: p.y - 48, text: '🩸 DÒNG HUYẾT LIÊN KÍCH!', color: '#ff4d6d', kind: 'crit' });
    }

    for (const e of entities) {
      if (e.worldId !== p.worldId) continue;
      if (Math.hypot(e.x - impactX, e.y - impactY) <= splashR || pointToSegDist(e.x, e.y, p.x, p.y, impactX, impactY) <= 64) {
        const isCrit = Math.random() < b.critChance + critBonus || isBloodSwirl;
        const mult = b.damageMult * (isBloodSwirl ? 1.52 : 1) * dmgFactor;
        const dmg = Math.round(p.atk * mult * (isCrit ? b.critMult : 1));
        cb.damageEntity(e.id, dmg, isCrit);
        totalDealt += dmg;
      }
    }
    if (p.worldId === 'pvp') {
      for (const op of enemies) {
        if (op.id === p.id || op.worldId !== 'pvp' || op.godMode) continue;
        if (Math.hypot(op.x - impactX, op.y - impactY) <= splashR || pointToSegDist(op.x, op.y, p.x, p.y, impactX, impactY) <= 64) {
          const isCrit = Math.random() < b.critChance + critBonus || isBloodSwirl;
          const mult = b.damageMult * (isBloodSwirl ? 1.52 : 1) * dmgFactor;
          const dmg = Math.round(p.atk * mult * (isCrit ? b.critMult : 1));
          cb.damagePlayer(op.id, dmg, isCrit);
          totalDealt += dmg;
          if (isCrit && p.critStunChance && Math.random() * 100 < p.critStunChance) {
            cb.onStunTarget?.(op.id, 1600);
          }
        }
      }
    }
    if (totalDealt > 0 && b.lifestealPct) {
      const heal = Math.max(12, Math.round(totalDealt * b.lifestealPct * (isBloodSwirl ? 1.25 : 0.7)));
      cb.healSelf(heal, isBloodSwirl ? 18 : 0);
      cb.pushText({ id: crypto.randomUUID(), x: p.x, y: p.y - 34, text: `+${heal} KH`, color: '#ff6e8a', kind: 'heal' });
    }
    return true;
  }

  // 11. CỔ THẦN MA ẤN (Vương Lâm · Cổ Thần [SSR]): Trảm Nguyệt + 3rd-hit Huyết Ấn detonator!
  if (weapon.id === 'co_than_an') {
    const combo = p.comboCount || 0;
    const isSealBurst = combo % 3 === 2;
    p.comboCount = combo + 1;
    const impactX = nearest ? nearest.target.x : p.x + Math.cos(ang) * 255;
    const impactY = nearest ? nearest.target.y : p.y + Math.sin(ang) * 255;
    const splashR = isSealBurst ? 175 : b.aoeRadius || 125;

    cb.pushVfx({
      id: crypto.randomUUID(),
      kind: isSealBurst ? 'vl_huyet_an' : 'vl_tram_nguyet',
      skillId: isSealBurst ? 'basic_vl_combo3' : basicSkillId,
      casterSkinId: p.skinId,
      x: p.x,
      y: p.y,
      tx: impactX,
      ty: impactY,
      angle: ang,
      radius: splashR,
      color: isSealBurst ? '#fbbf24' : weapon.color,
    });

    if (isSealBurst) {
      cb.pushText({ id: crypto.randomUUID(), x: p.x, y: p.y - 48, text: 'CỔ THẦN HUYẾT ẤN!', color: '#fbbf24', kind: 'crit' });
    }

    for (const e of entities) {
      if (e.worldId !== p.worldId) continue;
      if (Math.hypot(e.x - impactX, e.y - impactY) <= splashR || pointToSegDist(e.x, e.y, p.x, p.y, impactX, impactY) <= 68) {
        const isCrit = Math.random() < b.critChance + critBonus || isSealBurst;
        const mult = b.damageMult * (isSealBurst ? 1.58 : 1) * dmgFactor;
        const dmg = Math.round(p.atk * mult * (isCrit ? b.critMult : 1));
        cb.damageEntity(e.id, dmg, isCrit);
        totalDealt += dmg;
      }
    }
    if (p.worldId === 'pvp') {
      for (const op of enemies) {
        if (op.id === p.id || op.worldId !== 'pvp' || op.godMode) continue;
        if (Math.hypot(op.x - impactX, op.y - impactY) <= splashR || pointToSegDist(op.x, op.y, p.x, p.y, impactX, impactY) <= 68) {
          const isCrit = Math.random() < b.critChance + critBonus || isSealBurst;
          const mult = b.damageMult * (isSealBurst ? 1.58 : 1) * dmgFactor;
          const dmg = Math.round(p.atk * mult * (isCrit ? b.critMult : 1));
          cb.damagePlayer(op.id, dmg, isCrit);
          totalDealt += dmg;
          if (isCrit && p.critStunChance && Math.random() * 100 < p.critStunChance) {
            cb.onStunTarget?.(op.id, 1600);
          }
        }
      }
    }
    if (totalDealt > 0 && b.lifestealPct) {
      const heal = Math.max(14, Math.round(totalDealt * b.lifestealPct * (isSealBurst ? 1.3 : 0.75)));
      cb.healSelf(heal, isSealBurst ? 20 : 0);
      cb.pushText({ id: crypto.randomUUID(), x: p.x, y: p.y - 34, text: `+${heal} KH`, color: '#ff6e8a', kind: 'heal' });
    }
    return true;
  }

  // 4, 5 & 9. PHÁP / HOẠ / NGỌC LONG: Ranged Projectile with Splash AoE at impact!
  if (weapon.id === 'phap' || weapon.id === 'hoa' || weapon.id === 'ngoclong') {
    const impactX = nearest ? nearest.target.x : p.x + Math.cos(ang) * 235;
    const impactY = nearest ? nearest.target.y : p.y + Math.sin(ang) * 235;
    const splashR = b.aoeRadius || 95;
    const shotAng = Math.atan2(impactY - p.y, impactX - p.x);
    cb.pushVfx({ id: crypto.randomUUID(), kind: b.vfx, skillId: basicSkillId, casterSkinId: p.skinId, x: p.x, y: p.y, tx: impactX, ty: impactY, angle: shotAng, radius: splashR, color: weapon.color });
    for (const e of entities) {
      if (e.worldId !== p.worldId) continue;
      if (Math.hypot(e.x - impactX, e.y - impactY) <= splashR) {
        const isCrit = Math.random() < b.critChance + critBonus;
        cb.damageEntity(e.id, Math.round(p.atk * b.damageMult * dmgFactor * (isCrit ? b.critMult : 1)), isCrit);
      }
    }
    if (p.worldId === 'pvp') {
      for (const op of enemies) {
        if (op.id === p.id || op.worldId !== 'pvp' || op.godMode) continue;
        if (Math.hypot(op.x - impactX, op.y - impactY) <= splashR) {
          const isCrit = Math.random() < b.critChance + critBonus;
          cb.damagePlayer(op.id, Math.round(p.atk * b.damageMult * dmgFactor * (isCrit ? b.critMult : 1)), isCrit);
          if (isCrit && p.critStunChance && Math.random() * 100 < p.critStunChance) {
            cb.onStunTarget?.(op.id, 1600);
          }
        }
      }
    }
    return true;
  }

  // 6. CUNG: Long-range 500px high-crit arrow
  if (weapon.id === 'cung') {
    const tx = nearest ? nearest.target.x : p.x + Math.cos(ang) * 290;
    const ty = nearest ? nearest.target.y : p.y + Math.sin(ang) * 290;
    cb.pushVfx({ id: crypto.randomUUID(), kind: 'cung_arrow', skillId: basicSkillId, casterSkinId: p.skinId, x: p.x, y: p.y, tx, ty, angle: Math.atan2(ty - p.y, tx - p.x), color: weapon.color });
    if (nearest) {
      const isCrit = Math.random() < b.critChance;
      const dmg = Math.round(p.atk * b.damageMult * (isCrit ? b.critMult : 1));
      if (nearest.kind === 'player') cb.damagePlayer(nearest.target.id, dmg, isCrit);
      else cb.damageEntity(nearest.target.id, dmg, isCrit);
    }
    return true;
  }

  // 7. QUẠT: Boomerang Wind Blade with knockback on hit
  const tx = nearest ? nearest.target.x : p.x + Math.cos(ang) * 220;
  const ty = nearest ? nearest.target.y : p.y + Math.sin(ang) * 220;
  const windAng = Math.atan2(ty - p.y, tx - p.x);
  cb.pushVfx({ id: crypto.randomUUID(), kind: 'quat_wind', skillId: basicSkillId, casterSkinId: p.skinId, x: p.x, y: p.y, tx, ty, angle: windAng, color: weapon.color });
  for (const e of entities) {
    if (e.worldId !== p.worldId) continue;
    if (pointToSegDist(e.x, e.y, p.x, p.y, tx, ty) <= 58) {
      const isCrit = Math.random() < b.critChance;
      cb.damageEntity(e.id, Math.round(p.atk * b.damageMult * (isCrit ? b.critMult : 1)), isCrit);
    }
  }
  if (p.worldId === 'pvp') {
    for (const op of enemies) {
      if (op.id === p.id || op.worldId !== 'pvp' || op.godMode) continue;
      if (pointToSegDist(op.x, op.y, p.x, p.y, tx, ty) <= 58) {
        const isCrit = Math.random() < b.critChance;
        cb.damagePlayer(op.id, Math.round(p.atk * b.damageMult * (isCrit ? b.critMult : 1)), isCrit);
        if (b.knockbackPx) {
          const kb = stepPosition(op.x, op.y, Math.cos(windAng) * b.knockbackPx, Math.sin(windAng) * b.knockbackPx, false, op.worldId);
          cb.moveActor(op.id, kb.x, kb.y);
        }
      }
    }
  }
  return true;
}

export function executeWeaponSkill(
  p: CombatActor,
  slotOrLegacy: string,
  enemies: CombatTarget[],
  entities: CombatTarget[],
  allies: CombatTarget[],
  cb: CombatCallbacks,
  targetX?: number,
  targetY?: number,
  aimAngleInput?: number,
  now = Date.now()
): boolean {
  const skill = getWeaponSkill(p.weaponId, slotOrLegacy);
  const cdKey = skill.slot;
  if ((p.cooldowns[cdKey] || 0) > now && !p.godMode) return false;
  if (p.mp < skill.mpCost && !p.godMode) {
    cb.toast('Linh Lực không đủ!', 'error');
    return false;
  }

  if (!p.godMode) cb.spendMp(skill.mpCost);
  const cdrFactor = Math.max(0.45, 1 - (p.cdrPct || 0) / 100);
  const dmgFactor = 1 + (p.bonusDmgPct || 0) / 100;
  p.cooldowns[cdKey] = p.godMode ? now + 550 : now + Math.max(600, Math.round(skill.cooldownMs * cdrFactor));
  cb.setCastAnimUntil(now + 580);

  const dmgBase = Math.round(p.atk * skill.damageMult * dmgFactor);
  const aimAng = resolveAimAngle(p, aimAngleInput, enemies, entities, Math.max(240, skill.range));

  if (skill.behavior === 'shield' || skill.behavior === 'dash_shield' || skill.behavior === 'backstep_shield') {
    cb.setShieldUntil(now + 6000);
    const oldX = p.x;
    const oldY = p.y;
    let newX = p.x;
    let newY = p.y;
    if (skill.dashPx) {
      const moveAng = skill.behavior === 'backstep_shield' ? aimAng + Math.PI : aimAng;
      const moved = stepPosition(p.x, p.y, Math.cos(moveAng) * skill.dashPx, Math.sin(moveAng) * skill.dashPx, p.flying, p.worldId);
      newX = moved.x;
      newY = moved.y;
      cb.moveActor(p.id, moved.x, moved.y);
    }
    cb.pushVfx({ id: crypto.randomUUID(), kind: skill.vfx, skillId: skill.id, casterSkinId: p.skinId, x: newX, y: newY, tx: oldX, ty: oldY, angle: aimAng, radius: skill.range || 160, color: skill.color });
    cb.pushText({ id: crypto.randomUUID(), x: p.x, y: p.y - 38, text: `${skill.name}!`, color: skill.color, kind: 'heal' });

    if (skill.damageMult > 0) {
      const near = findNearestTarget(p.x, p.y, p.id, p.worldId, enemies, entities, skill.range || 240);
      if (near) {
        if (near.kind === 'player') cb.damagePlayer(near.target.id, dmgBase, false);
        else cb.damageEntity(near.target.id, dmgBase, false);
      }
    }
    if (skill.knockbackPx && p.worldId === 'pvp') {
      for (const op of enemies) {
        if (op.id === p.id || op.worldId !== 'pvp' || op.godMode) continue;
        const dist = Math.hypot(op.x - p.x, op.y - p.y);
        if (dist <= (skill.range || 220)) {
          const ka = Math.atan2(op.y - p.y, op.x - p.x);
          const kb = stepPosition(op.x, op.y, Math.cos(ka) * skill.knockbackPx, Math.sin(ka) * skill.knockbackPx, false, op.worldId);
          cb.moveActor(op.id, kb.x, kb.y);
        }
      }
    }
    return true;
  }

  if (skill.behavior === 'heal' || skill.behavior === 'heal_mp' || skill.behavior === 'heal_ally') {
    const hpPct = skill.behavior === 'heal_mp' ? 0.28 : skill.behavior === 'heal_ally' ? 0.38 : 0.35;
    const mpPct = skill.behavior === 'heal_mp' ? 0.48 : 0.28;
    const healHp = Math.round(p.maxHp * hpPct);
    const healMp = Math.round(p.maxMp * mpPct);
    cb.healSelf(healHp, healMp);
    cb.pushVfx({ id: crypto.randomUUID(), kind: skill.vfx, skillId: skill.id, casterSkinId: p.skinId, x: p.x, y: p.y, radius: skill.aoeRadius || skill.range || 180, color: skill.color });
    cb.pushText({ id: crypto.randomUUID(), x: p.x, y: p.y - 38, text: `+${healHp} KH`, color: '#58e396', kind: 'heal' });

    if (skill.behavior === 'heal_ally') {
      const r = skill.aoeRadius || 360;
      for (const al of allies) {
        if (al.id === p.id || al.worldId !== p.worldId) continue;
        if (p.worldId === 'pvp' && (!p.sectId || al.sectId !== p.sectId)) continue;
        if (Math.hypot(al.x - p.x, al.y - p.y) <= r) {
          const allyHeal = Math.max(40, Math.round(p.maxHp * 0.2));
          cb.healAlly(al.id, allyHeal);
        }
      }
    }
    return true;
  }

  if (skill.behavior === 'single_burst') {
    const near = findNearestTarget(targetX ?? p.x, targetY ?? p.y, p.id, p.worldId, enemies, entities, skill.range);
    const vx = near ? near.target.x : (targetX ?? p.x + Math.cos(aimAng) * 140);
    const vy = near ? near.target.y : (targetY ?? p.y + Math.sin(aimAng) * 140);
    cb.pushVfx({ id: crypto.randomUUID(), kind: skill.vfx, skillId: skill.id, casterSkinId: p.skinId, x: vx, y: vy, tx: p.x, ty: p.y, radius: skill.aoeRadius || 130, color: skill.color });
    const isCrit = Math.random() < 0.42;
    const dmg = isCrit ? Math.round(dmgBase * 1.65) : dmgBase;
    if (near) {
      if (near.kind === 'player') cb.damagePlayer(near.target.id, dmg, isCrit);
      else cb.damageEntity(near.target.id, dmg, isCrit);
    }
    return true;
  }

  if (skill.behavior === 'line_pierce') {
    const sx = p.x;
    const sy = p.y;
    const ex = sx + Math.cos(aimAng) * skill.range;
    const ey = sy + Math.sin(aimAng) * skill.range;
    if (skill.dashPx) {
      const moved = stepPosition(p.x, p.y, Math.cos(aimAng) * skill.dashPx, Math.sin(aimAng) * skill.dashPx, p.flying, p.worldId);
      cb.moveActor(p.id, moved.x, moved.y);
    }
    cb.pushVfx({ id: crypto.randomUUID(), kind: skill.vfx, skillId: skill.id, casterSkinId: p.skinId, x: sx, y: sy, tx: ex, ty: ey, angle: aimAng, color: skill.color });
    for (const e of entities) {
      if (e.worldId !== p.worldId) continue;
      if (pointToSegDist(e.x, e.y, sx, sy, ex, ey) <= 82) {
        cb.damageEntity(e.id, dmgBase, true);
      }
    }
    if (p.worldId === 'pvp') {
      for (const op of enemies) {
        if (op.id === p.id || op.worldId !== 'pvp' || op.godMode) continue;
        if (pointToSegDist(op.x, op.y, sx, sy, ex, ey) <= 82) {
          cb.damagePlayer(op.id, dmgBase, true);
          if (skill.knockbackPx) {
            const kb = stepPosition(op.x, op.y, Math.cos(aimAng) * skill.knockbackPx, Math.sin(aimAng) * skill.knockbackPx, false, op.worldId);
            cb.moveActor(op.id, kb.x, kb.y);
          }
        }
      }
    }
    return true;
  }

  if (skill.behavior === 'arrow_fan') {
    for (const offset of [-0.22, 0, 0.22]) {
      const a = aimAng + offset;
      cb.pushVfx({
        id: crypto.randomUUID(),
        kind: 'cung_arrow',
        skillId: skill.id,
        casterSkinId: p.skinId,
        x: p.x,
        y: p.y,
        tx: p.x + Math.cos(a) * skill.range,
        ty: p.y + Math.sin(a) * skill.range,
        angle: a,
        color: skill.color,
      });
    }
    const perArrow = Math.round(dmgBase * 0.45);
    const hitArrow = (tx: number, ty: number) => {
      let hits = 0;
      for (const offset of [-0.22, 0, 0.22]) {
        const a = aimAng + offset;
        const ex = p.x + Math.cos(a) * skill.range;
        const ey = p.y + Math.sin(a) * skill.range;
        if (pointToSegDist(tx, ty, p.x, p.y, ex, ey) <= 58) hits++;
      }
      return hits;
    };
    for (const e of entities) {
      if (e.worldId !== p.worldId) continue;
      const h = hitArrow(e.x, e.y);
      if (h > 0) cb.damageEntity(e.id, perArrow * h, h >= 2);
    }
    if (p.worldId === 'pvp') {
      for (const op of enemies) {
        if (op.id === p.id || op.worldId !== 'pvp' || op.godMode) continue;
        const h = hitArrow(op.x, op.y);
        if (h > 0) cb.damagePlayer(op.id, perArrow * h, h >= 2);
      }
    }
    return true;
  }

  if (skill.behavior === 'cone_multi') {
    if (skill.dashPx) {
      const moved = stepPosition(p.x, p.y, Math.cos(aimAng) * skill.dashPx, Math.sin(aimAng) * skill.dashPx, p.flying, p.worldId);
      cb.moveActor(p.id, moved.x, moved.y);
    }
    const radius = skill.aoeRadius || skill.range;
    cb.pushVfx({ id: crypto.randomUUID(), kind: skill.vfx, skillId: skill.id, casterSkinId: p.skinId, x: p.x, y: p.y, angle: aimAng, radius, color: skill.color });
    const halfCone = (140 / 2) * (Math.PI / 180);
    let totalDealt = 0;
    for (const e of entities) {
      if (e.worldId !== p.worldId) continue;
      const dist = Math.hypot(e.x - p.x, e.y - p.y);
      if (dist <= radius && (dist < 60 || normAngleDiff(Math.atan2(e.y - p.y, e.x - p.x), aimAng) <= halfCone)) {
        cb.damageEntity(e.id, dmgBase, true);
        totalDealt += dmgBase;
      }
    }
    if (p.worldId === 'pvp') {
      for (const op of enemies) {
        if (op.id === p.id || op.worldId !== 'pvp' || op.godMode) continue;
        const dist = Math.hypot(op.x - p.x, op.y - p.y);
        if (dist <= radius && (dist < 60 || normAngleDiff(Math.atan2(op.y - p.y, op.x - p.x), aimAng) <= halfCone)) {
          cb.damagePlayer(op.id, dmgBase, true);
          totalDealt += dmgBase;
        }
      }
    }
    if (totalDealt > 0 && skill.lifestealPct) {
      const heal = Math.max(12, Math.round(totalDealt * skill.lifestealPct));
      cb.healSelf(heal, 0);
      cb.pushText({ id: crypto.randomUUID(), x: p.x, y: p.y - 40, text: `+${heal} KH`, color: '#ff8ea1', kind: 'heal' });
    }
    return true;
  }

  if (skill.behavior === 'aoe_targeted') {
    const near = findNearestTarget(targetX ?? p.x, targetY ?? p.y, p.id, p.worldId, enemies, entities, skill.range);
    const cx = near ? near.target.x : (targetX ?? p.x + Math.cos(aimAng) * Math.min(260, skill.range));
    const cy = near ? near.target.y : (targetY ?? p.y + Math.sin(aimAng) * Math.min(260, skill.range));
    const r = skill.aoeRadius || 180;
    cb.pushVfx({ id: crypto.randomUUID(), kind: skill.vfx, skillId: skill.id, casterSkinId: p.skinId, x: cx, y: cy, tx: p.x, ty: p.y, radius: r, color: skill.color });
    for (const e of entities) {
      if (e.worldId !== p.worldId) continue;
      if (Math.hypot(e.x - cx, e.y - cy) <= r) {
        cb.damageEntity(e.id, dmgBase, true);
      }
    }
    if (p.worldId === 'pvp') {
      for (const op of enemies) {
        if (op.id === p.id || op.worldId !== 'pvp' || op.godMode) continue;
        if (Math.hypot(op.x - cx, op.y - cy) <= r) {
          cb.damagePlayer(op.id, dmgBase, true);
          if (skill.knockbackPx) {
            const ka = Math.atan2(op.y - cy, op.x - cx);
            const kb = stepPosition(op.x, op.y, Math.cos(ka) * skill.knockbackPx, Math.sin(ka) * skill.knockbackPx, false, op.worldId);
            cb.moveActor(op.id, kb.x, kb.y);
          }
        }
      }
    }
    return true;
  }

  // Default: aoe_self (Vạn Kiếm, Loạn Vũ, Giang Sơn, Cuồng Bão)
  const r = skill.aoeRadius || 380;
  cb.pushVfx({ id: crypto.randomUUID(), kind: skill.vfx, skillId: skill.id, casterSkinId: p.skinId, x: p.x, y: p.y, radius: r, color: skill.color });
  let totalDealt = 0;
  for (const e of entities) {
    if (e.worldId !== p.worldId) continue;
    if (Math.hypot(e.x - p.x, e.y - p.y) <= r) {
      cb.damageEntity(e.id, dmgBase, true);
      totalDealt += dmgBase;
    }
  }
  if (p.worldId === 'pvp') {
    for (const op of enemies) {
      if (op.id === p.id || op.worldId !== 'pvp' || op.godMode) continue;
      if (Math.hypot(op.x - p.x, op.y - p.y) <= r) {
        cb.damagePlayer(op.id, dmgBase, true);
        totalDealt += dmgBase;
        if (skill.knockbackPx) {
          const ka = Math.atan2(op.y - p.y, op.x - p.x);
          const kb = stepPosition(op.x, op.y, Math.cos(ka) * skill.knockbackPx, Math.sin(ka) * skill.knockbackPx, false, op.worldId);
          cb.moveActor(op.id, kb.x, kb.y);
        }
      }
    }
  }
  if (totalDealt > 0 && skill.lifestealPct) {
    const heal = Math.max(15, Math.round(totalDealt * skill.lifestealPct));
    cb.healSelf(heal, 0);
    cb.pushText({ id: crypto.randomUUID(), x: p.x, y: p.y - 42, text: `+${heal} KH`, color: '#ff8ea1', kind: 'heal' });
  }
  return true;
}

export const MAX_INK_REACH_PX = 360;
export const MAX_INK_TOTAL_LEN_PX = 620;

export function sanitizeInkStroke(
  actorX: number,
  actorY: number,
  rawPoints: { x: number; y: number }[]
): { x: number; y: number }[] {
  if (!Array.isArray(rawPoints) || rawPoints.length < 2) return [];
  const out: { x: number; y: number }[] = [];
  let totalLen = 0;

  for (const raw of rawPoints.slice(0, 60)) {
    const rx = Number(raw?.x);
    const ry = Number(raw?.y);
    if (!Number.isFinite(rx) || !Number.isFinite(ry)) continue;

    // Clamp every point strictly inside caster's ink reach radius
    let px = Math.max(0, Math.min(WORLD_WIDTH, rx));
    let py = Math.max(0, Math.min(WORLD_HEIGHT, ry));
    const dxCenter = px - actorX;
    const dyCenter = py - actorY;
    const distCenter = Math.hypot(dxCenter, dyCenter);
    if (distCenter > MAX_INK_REACH_PX) {
      const k = MAX_INK_REACH_PX / distCenter;
      px = actorX + dxCenter * k;
      py = actorY + dyCenter * k;
    }

    if (out.length > 0) {
      const prev = out[out.length - 1];
      const segLen = Math.hypot(px - prev.x, py - prev.y);
      // Reject abrupt multi-touch jump segments (>140px in a single sample)
      if (segLen > 140) continue;
      if (segLen < 4) continue;
      if (totalLen + segLen > MAX_INK_TOTAL_LEN_PX) {
        const rem = MAX_INK_TOTAL_LEN_PX - totalLen;
        if (rem >= 6) {
          const t = rem / segLen;
          out.push({ x: prev.x + (px - prev.x) * t, y: prev.y + (py - prev.y) * t });
        }
        break;
      }
      totalLen += segLen;
    }
    out.push({ x: Math.round(px), y: Math.round(py) });
  }
  return out;
}

export function executeInkStrokeAttack(
  p: CombatActor,
  points: { x: number; y: number }[],
  color: string,
  enemies: CombatTarget[],
  entities: CombatTarget[],
  cb: CombatCallbacks,
  now = Date.now()
): boolean {
  if (p.weaponId !== 'hoa' || points.length < 3) return false;
  if ((p.cooldowns['ink_attack'] || 0) > now && !p.godMode) return false;
  const mpCost = 25;
  if (p.mp < mpCost && !p.godMode) return false;

  if (!p.godMode) cb.spendMp(mpCost);
  p.cooldowns['ink_attack'] = p.godMode ? now + 600 : now + 2200;
  cb.setCastAnimUntil(now + 400);

  const hitRadius = 52;
  const critRate = getWeaponDef(p.weaponId).basicAttack.critChance;
  const isCrit = Math.random() < critRate;
  const dmg = Math.round(p.atk * 1.35 * (isCrit ? 1.55 : 1));
  let hitCount = 0;

  const isNearStroke = (tx: number, ty: number) => {
    for (let i = 0; i < points.length - 1; i++) {
      if (pointToSegDist(tx, ty, points[i].x, points[i].y, points[i + 1].x, points[i + 1].y) <= hitRadius) {
        return true;
      }
    }
    return false;
  };

  for (const e of entities) {
    if (e.worldId !== p.worldId) continue;
    if (isNearStroke(e.x, e.y)) {
      cb.damageEntity(e.id, dmg, isCrit);
      cb.pushVfx({ id: crypto.randomUUID(), kind: 'hoa_splash', x: e.x, y: e.y, tx: e.x, ty: e.y, radius: 58, color });
      hitCount++;
    }
  }
  if (p.worldId === 'pvp') {
    for (const op of enemies) {
      if (op.id === p.id || op.worldId !== 'pvp' || op.godMode) continue;
      if (isNearStroke(op.x, op.y)) {
        cb.damagePlayer(op.id, dmg, isCrit);
        cb.pushVfx({ id: crypto.randomUUID(), kind: 'hoa_splash', x: op.x, y: op.y, tx: op.x, ty: op.y, radius: 58, color });
        hitCount++;
      }
    }
  }

  if (hitCount > 0) {
    const mid = points[Math.floor(points.length / 2)];
    cb.pushText({ id: crypto.randomUUID(), x: mid.x, y: mid.y - 30, text: 'Thần Bút Hóa Thực!', color: '#ffe28a', kind: 'crit' });
  }
  return hitCount > 0;
}
