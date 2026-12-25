import crypto from 'node:crypto';
import type WebSocket from 'ws';
import {
  ALCHEMY_RECIPES,
  DAILY_REWARDS,
  GONGFA_LIST,
  ITEMS,
  PETS,
  PVP_SPAWN,
  PVP_TO_SECT_PORTAL,
  QUESTS,
  REALMS,
  SECT_RETURN_SPAWN,
  SECT_TO_PVP_PORTAL,
  SKINS,
  TALENT_COMBOS,
  TALENT_MAP,
  TALENT_RARITIES,
  TITLE_MAP,
  TRIAL_BOSS_SPAWN,
  TRIAL_EXIT_PORTAL,
  TRIAL_SPAWN,
  WEAPONS,
  WEAPON_MAP,
  WORLD_HEIGHT,
  WORLD_WIDTH,
  type SkinId,
  type TalentId,
  type WeaponId,
  type WorldId,
  canUseWeapon,
  clampToNearestWalkable,
  computeBreakthroughChance,
  computeTalentRerollCost,
  computeTalentSummary,
  getRealmBossDef,
  getWeaponDef,
  getZoneAtPoint,
  isPointWalkable,
  isTitleUnlocked,
  resolveAllowedSkin,
  resolveAllowedWeapon,
  rollBreakthroughFailureTier,
  rollTalentSlots,
} from '../../shared/gameData.js';
import {
  type CombatActor,
  type CombatCallbacks,
  type CombatTarget,
  executeBasicAttack,
  executeInkStrokeAttack,
  executeWeaponSkill,
  sanitizeInkStroke,
} from '../../shared/combatLogic.js';
import type {
  AdminBonusStats,
  AdminPlayerSummary,
  ChatChannel,
  ChatMessage,
  ClientMessage,
  FloatingTextEvent,
  InkStrokeEvent,
  LeaderboardEntry,
  MarketListing,
  PlayerPrivateState,
  PlayerPublicState,
  RecoveryRequestSummary,
  SectInfo,
  ServerMessage,
  UserRole,
  VfxEvent,
  WorldEntityState,
} from '../../shared/protocol.js';
import { expForLevel } from '../../shared/expansion.js';
import { db, hashPassword } from './db.js';

interface OnlinePlayer extends PlayerPrivateState {
  ws: WebSocket;
  sectId: string | null;
  lastQiGrantAt: number;
  lastAutoAttackAt: number;
  lastSavedAt: number;
  lastTeleportAt: number;
  castAnimUntil: number;
  breakthroughAnimUntil: number;
  comboCount: number;
  moveSeq: number;
  lastBeastAttackAt?: number;
  counterBuffUntil?: number;
  killStreak?: number;
  killStreakUntil?: number;
}

interface EntityAiState {
  homeX: number;
  homeY: number;
  aggroTargetId?: string;
  aggroUntil: number;
  lastAttackAt: number;
  nextTelegraphAt: number;
  telegraph?: {
    x: number;
    y: number;
    radius: number;
    hitAt: number;
    targetId: string;
    isBoss: boolean;
    color: string;
  };
}

export class GameWorld {
  players = new Map<string, OnlinePlayer>();
  entities: WorldEntityState[] = [];
  inkStrokes: InkStrokeEvent[] = [];
  private pendingVfx: VfxEvent[] = [];
  private pendingTexts: FloatingTextEvent[] = [];
  private entityAi = new Map<string, EntityAiState>();
  private tickInterval: NodeJS.Timeout | null = null;

  constructor() {
    this.spawnInitialEntities();
  }

  private spawnInitialEntities() {
    this.entities = [
      // SECT MAP ENTITIES
      { id: 'npc_elder', worldId: 'sect', kind: 'elder', name: 'Trưởng Lão Tàng Kinh', zoneId: 'tang-kinh-cac', x: 1920, y: 580, hp: 99999, maxHp: 99999, respawnAt: 0, hitFlashUntil: 0 },
      { id: 'npc_alchemist', worldId: 'sect', kind: 'alchemist', name: 'Đan Sư Thanh Huyền', zoneId: 'luyen-dan-duoc-vien', x: 640, y: 1210, hp: 99999, maxHp: 99999, respawnAt: 0, hitFlashUntil: 0 },
      { id: 'npc_merchant', worldId: 'sect', kind: 'merchant', name: 'Chưởng Quỹ Chợ Đen', zoneId: 'phuong-thi', x: 3040, y: 1790, hp: 99999, maxHp: 99999, respawnAt: 0, hitFlashUntil: 0 },

      { id: 'herb_1', worldId: 'sect', kind: 'herb', name: 'Linh Thảo', zoneId: 'luyen-dan-duoc-vien', x: 430, y: 1690, hp: 1, maxHp: 1, respawnAt: 0, hitFlashUntil: 0 },
      { id: 'herb_2', worldId: 'sect', kind: 'herb', name: 'Linh Thảo', zoneId: 'luyen-dan-duoc-vien', x: 560, y: 1790, hp: 1, maxHp: 1, respawnAt: 0, hitFlashUntil: 0 },
      { id: 'herb_3', worldId: 'sect', kind: 'herb', name: 'Linh Thảo', zoneId: 'luyen-dan-duoc-vien', x: 750, y: 1720, hp: 1, maxHp: 1, respawnAt: 0, hitFlashUntil: 0 },
      { id: 'herb_4', worldId: 'sect', kind: 'herb', name: 'Linh Thảo', zoneId: 'luyen-dan-duoc-vien', x: 920, y: 1630, hp: 1, maxHp: 1, respawnAt: 0, hitFlashUntil: 0 },
      { id: 'herb_5', worldId: 'sect', kind: 'herb', name: 'Huyền Hỏa Thảo', zoneId: 'luyen-dan-duoc-vien', x: 670, y: 1930, hp: 1, maxHp: 1, respawnAt: 0, hitFlashUntil: 0 },

      { id: 'dummy_1', worldId: 'sect', kind: 'dummy', name: 'Mộc Nhân Thiết Cốt', zoneId: 'dien-vo-truong', x: 2980, y: 1180, hp: 8500, maxHp: 8500, respawnAt: 0, hitFlashUntil: 0 },
      { id: 'dummy_2', worldId: 'sect', kind: 'dummy', name: 'Mộc Nhân Thiết Cốt', zoneId: 'dien-vo-truong', x: 2980, y: 1360, hp: 8500, maxHp: 8500, respawnAt: 0, hitFlashUntil: 0 },

      { id: 'beast_1', worldId: 'sect', kind: 'demon_beast', name: 'Huyền Thiên Yêu Lang', zoneId: 'dien-vo-truong', x: 3440, y: 1200, hp: 24000, maxHp: 24000, respawnAt: 0, hitFlashUntil: 0 },
      { id: 'beast_2', worldId: 'sect', kind: 'demon_beast', name: 'Huyền Thiên Yêu Lang', zoneId: 'dien-vo-truong', x: 3440, y: 1370, hp: 24000, maxHp: 24000, respawnAt: 0, hitFlashUntil: 0 },
      { id: 'beast_3', worldId: 'sect', kind: 'demon_beast', name: 'Thủy Tinh Yêu Thú', zoneId: 'linh-mach-dong', x: 280, y: 560, hp: 62000, maxHp: 62000, respawnAt: 0, hitFlashUntil: 0 },
      { id: 'beast_boss_1', worldId: 'sect', kind: 'demon_beast', name: 'Hắc Phong Yêu Vương', zoneId: 'dien-vo-truong', x: 3580, y: 1280, hp: 180000, maxHp: 180000, respawnAt: 0, hitFlashUntil: 0 },
      { id: 'beast_boss_3', worldId: 'sect', kind: 'demon_beast', name: 'Thái Cổ Huyền Long', zoneId: 'dien-vo-truong', x: 3540, y: 1120, hp: 680000, maxHp: 680000, respawnAt: 0, hitFlashUntil: 0 },
      { id: 'beast_boss_2', worldId: 'pvp', kind: 'demon_beast', name: 'Viêm Ma Yêu Tướng', zoneId: 'pvp-center', x: 1920, y: 1580, hp: 380000, maxHp: 380000, respawnAt: 0, hitFlashUntil: 0 },

      // PVP ARENA ENTITIES
      { id: 'pvp_stele', worldId: 'pvp', kind: 'pvp_stele', name: 'Bảng Phong Thần', zoneId: 'pvp-leaderboard', x: 1920, y: 315, hp: 99999, maxHp: 99999, respawnAt: 0, hitFlashUntil: 0 },
      { id: 'pvp_dummy_1', worldId: 'pvp', kind: 'dummy', name: 'Mộc Nhân Đấu Trường', zoneId: 'pvp-center', x: 3250, y: 1120, hp: 16000, maxHp: 16000, respawnAt: 0, hitFlashUntil: 0 },
      { id: 'pvp_dummy_2', worldId: 'pvp', kind: 'dummy', name: 'Mộc Nhân Đấu Trường', zoneId: 'pvp-center', x: 3340, y: 1120, hp: 16000, maxHp: 16000, respawnAt: 0, hitFlashUntil: 0 },

      // KY NGO BAO RUONG (Mystery Treasure Chests)
      { id: 'treasure_1', worldId: 'sect', kind: 'treasure', name: 'Bảo Rương Vọng Tiên', zoneId: 'vong-tien-dinh', x: 2770, y: 265, hp: 1, maxHp: 1, respawnAt: 0, hitFlashUntil: 0 },
      { id: 'treasure_2', worldId: 'sect', kind: 'treasure', name: 'Bảo Rương Linh Mạch', zoneId: 'linh-mach-dong', x: 360, y: 740, hp: 1, maxHp: 1, respawnAt: 0, hitFlashUntil: 0 },
      { id: 'treasure_3', worldId: 'pvp', kind: 'treasure', name: 'Chiến Lợi Bảo Rương', zoneId: 'pvp-center', x: 3420, y: 1080, hp: 1, maxHp: 1, respawnAt: 0, hitFlashUntil: 0 },
    ];
  }

  start() {
    if (this.tickInterval) return;
    this.tickInterval = setInterval(() => this.tick(), 100);
  }

  stop() {
    if (this.tickInterval) {
      clearInterval(this.tickInterval);
      this.tickInterval = null;
    }
    for (const p of this.players.values()) {
      this.persistPlayer(p);
    }
  }

  private formatTime(): string {
    const d = new Date();
    return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  }

  private getSectName(sectId: string | null): string | null {
    if (!sectId) return null;
    const row = db.prepare('SELECT name FROM sects WHERE id = ?').get(sectId) as { name: string } | undefined;
    return row ? row.name : null;
  }

  private computeStats(p: OnlinePlayer, now: number) {
    const realm = REALMS[Math.min(REALMS.length - 1, Math.max(0, p.realmId))];

    let qiBonusPct = 0;
    let atkBonusPct = (p.weaponLevel || 0) * 8;
    let hpBonusPct = 0;

    for (const gf of GONGFA_LIST) {
      const lv = p.gongfa[gf.id] || 0;
      qiBonusPct += lv * gf.qiPctPerLevel;
      atkBonusPct += lv * gf.atkPctPerLevel;
      hpBonusPct += lv * gf.hpPctPerLevel;
    }

    if (p.petId) {
      const pet = PETS.find((x) => x.id === p.petId);
      if (pet) {
        qiBonusPct += pet.qiBonusPct;
        atkBonusPct += pet.atkBonusPct;
      }
    }

    const tSum = computeTalentSummary(p.talents, {
      weaponId: p.weaponId,
      hpRatio: p.hp / Math.max(1, p.maxHp || realm.maxHp),
      chaosStacks: p.chaosStacks || 0,
    });
    const ab = p.adminBonus || {};
    qiBonusPct += tSum.qiPct + (ab.qiPct || 0);
    hpBonusPct += tSum.hpPct;
    atkBonusPct += tSum.atkPct + tSum.weaponDmgPct;
    p.talentSpeedPct = tSum.speedPct;

    const zone = getZoneAtPoint(p.x, p.y, p.worldId);
    let mult = zone.qiMultiplier;

    if (zone.meditationSpot) {
      const dx = p.x - zone.meditationSpot.x;
      const dy = p.y - zone.meditationSpot.y;
      if (dx * dx + dy * dy <= zone.meditationSpot.radius ** 2 && p.meditating) {
        mult = Number((mult * 1.15).toFixed(2));
      }
    }

    if (p.doublePillUntil > now) mult = Number((mult * 2.0).toFixed(2));
    if (p.tuLinhBuffUntil > now) mult = Number((mult * 1.3).toFixed(2));
    if (p.shieldUntil > now) mult = Number((mult * 1.25).toFixed(2));
    if (p.role === 'admin') mult = Number((mult * 1.5).toFixed(2));

    p.maxHp = Math.max(100, Math.round(realm.maxHp * (1 + hpBonusPct / 100)) + (ab.hp || 0));
    p.maxMp = Math.max(50, realm.maxMp + (ab.mp || 0));
    p.maxTuVi = realm.maxTuVi;
    p.hp = Math.min(p.hp, p.maxHp);
    p.mp = Math.min(p.mp, p.maxMp);

    const activeDeviation = (p.deviationUntil || 0) > now ? p.deviationKind : 'none';
    const tauHoaAtkMult = activeDeviation === 'tau_hoa' ? 1.35 : 1;
    const injuredQiMult = activeDeviation === 'injured' ? 0.8 : 1;

    const effectiveAtk = Math.max(1, Math.round(realm.baseAtk * (1 + atkBonusPct / 100) * tauHoaAtkMult) + (ab.atk || 0));
    const wDef = getWeaponDef(p.weaponId);
    p.atk = effectiveAtk;
    p.critChance = Number(Math.min(0.99, Math.max(0.01, wDef.basicAttack.critChance + p.realmId * 0.006 + (p.weaponLevel || 0) * 0.01 + (tSum.critChancePct + (ab.critPct || 0)) / 100)).toFixed(3));
    p.qiPerSec = Math.max(1, Math.round(realm.qiPerSec * Math.max(0.5, 1 + qiBonusPct / 100) * injuredQiMult));
    p.qiMultiplier = Number(mult.toFixed(1));
    p.combatPower = Math.round(
      p.maxHp * 1.8 * (1 + tSum.defPct / 200) +
        p.maxMp * 1.4 +
        effectiveAtk * 32 +
        (p.realmId + 1) * 450 +
        (p.weaponLevel || 0) * 380 +
        (p.petId ? 1200 : 0) +
        (p.chaosStacks || 0) * 1800
    );
  }

  private getEffectiveAtk(p: OnlinePlayer): number {
    const realm = REALMS[Math.min(REALMS.length - 1, Math.max(0, p.realmId))];
    let atkBonusPct = (p.weaponLevel || 0) * 8;
    for (const gf of GONGFA_LIST) {
      atkBonusPct += (p.gongfa[gf.id] || 0) * gf.atkPctPerLevel;
    }
    if (p.petId) {
      const pet = PETS.find((x) => x.id === p.petId);
      if (pet) atkBonusPct += pet.atkBonusPct;
    }
    const tSum = computeTalentSummary(p.talents, {
      weaponId: p.weaponId,
      hpRatio: p.hp / Math.max(1, p.maxHp || realm.maxHp),
      chaosStacks: p.chaosStacks || 0,
    });
    atkBonusPct += tSum.atkPct + tSum.weaponDmgPct;
    const activeDev = (p.deviationUntil || 0) > Date.now() ? p.deviationKind : 'none';
    return Math.max(1, Math.round(realm.baseAtk * (1 + atkBonusPct / 100) * (activeDev === 'tau_hoa' ? 1.35 : 1)) + (p.adminBonus?.atk || 0));
  }

  addPlayer(accountId: string, ws: WebSocket) {
    const row = db.prepare('SELECT * FROM characters WHERE account_id = ?').get(accountId) as any;
    const acc = db.prepare('SELECT last_seen_at, role, banned, ban_reason, muted FROM accounts WHERE id = ?').get(accountId) as
      | { last_seen_at: number; role: string; banned?: number; ban_reason?: string; muted?: number }
      | undefined;
    if (!row || !acc || acc.banned) {
      if (acc?.banned) {
        this.send(ws, { type: 'kicked', reason: `Tài khoản đã bị Admin phong ấn: ${acc.ban_reason || 'Vi phạm quy tắc'}` });
      }
      ws.close();
      return;
    }
    const now = Date.now();

    let offlineReport: { seconds: number; tuViGained: number } | undefined;
    const awaySec = Math.floor((now - acc.last_seen_at) / 1000);
    const realm = REALMS[Math.min(REALMS.length - 1, row.realm_id)];
    let initialTuVi = row.tu_vi;
    if (awaySec >= 30 && awaySec < 86400 * 30) {
      const cappedSec = Math.min(awaySec, 12 * 3600);
      const gained = Math.round(cappedSec * realm.qiPerSec * 0.35);
      if (gained > 0) {
        initialTuVi = Math.min(realm.maxTuVi, initialTuVi + gained);
        offlineReport = { seconds: cappedSec, tuViGained: gained };
      }
    }

    const existing = this.players.get(accountId);
    if (existing) {
      try {
        existing.ws.close();
      } catch {
        // ignore
      }
    }

    const worldId: WorldId = row.world_id === 'pvp' ? 'pvp' : 'sect';
    const role: UserRole = acc.role === 'admin' ? 'admin' : 'player';
    let unlockedSkins: SkinId[] = [];
    try {
      const parsed = JSON.parse(row.unlocked_skins_json || '[]');
      if (Array.isArray(parsed)) unlockedSkins = parsed.filter((x): x is SkinId => SKINS.some((s) => s.id === x));
    } catch {
      unlockedSkins = [];
    }

    let talents: TalentId[] = [];
    try {
      const parsedT = JSON.parse(row.talents_json || '[]');
      if (Array.isArray(parsedT)) talents = parsedT.filter((x): x is TalentId => x in TALENT_MAP).slice(0, 3);
    } catch {
      talents = [];
    }
    if (talents.length === 0) {
      talents = rollTalentSlots({ current: [], lockedIndices: [], pityEpic: 0, pityLeg: 0 }).talents;
      db.prepare('UPDATE characters SET talents_json = ? WHERE account_id = ?').run(JSON.stringify(talents), accountId);
    }

    let adminBonus: AdminBonusStats = {};
    try {
      const parsedAb = JSON.parse(row.admin_bonus_json || '{}');
      if (parsedAb && typeof parsedAb === 'object') adminBonus = parsedAb;
    } catch {
      adminBonus = {};
    }

    const player: OnlinePlayer = {
      id: accountId,
      name: row.name,
      role,
      skinId: resolveAllowedSkin(row.skin_id, role, unlockedSkins),
      unlockedSkins,
      talents,
      pityEpic: row.pity_epic || 0,
      pityLeg: row.pity_leg || 0,
      chaosStacks: row.chaos_stacks || 0,
      talentSpeedPct: 0,
      adminBonus,
      stunnedUntil: 0,
      deviationKind: 'none',
      deviationUntil: 0,
      weaponId: resolveAllowedWeapon(row.weapon_id, role, unlockedSkins),
      worldId,
      realmId: row.realm_id,
      level: Math.max(1, Math.floor(row.level || 1)),
      exp: Math.max(0, Math.floor(row.exp || 0)),
      maxExp: expForLevel(Math.max(1, Math.floor(row.level || 1))),
      towerFloor: Math.max(0, Math.floor(row.tower_floor || 0)),
      x: row.x,
      y: row.y,
      vx: 0,
      vy: 0,
      facing: 'down',
      anim: 'meditate',
      flying: false,
      meditating: true,
      autoCultivate: true,
      godMode: Boolean(row.god_mode) && role === 'admin',
      shieldUntil: 0,
      hp: row.hp,
      maxHp: realm.maxHp,
      mp: row.mp,
      maxMp: realm.maxMp,
      atk: realm.baseAtk,
      critChance: 0.25,
      combatPower: row.combat_power || 18400,
      pvpKills: row.pvp_kills || 0,
      beastsKilled: row.beasts_killed || 0,
      pillsCrafted: row.pills_crafted || 0,
      treasuresOpened: row.treasures_opened || 0,
      weaponLevel: row.weapon_level || 0,
      titleId: row.title_id || (role === 'admin' ? 'thien_dao' : 'tan_tu'),
      bio: row.bio || 'Nhất niệm thành tiên, vạn kiếp bất diệt.',
      petId: row.pet_id || null,
      sectName: this.getSectName(row.sect_id),
      sectId: row.sect_id || null,
      tuVi: initialTuVi,
      maxTuVi: realm.maxTuVi,
      spiritStones: row.spirit_stones,
      immortalJade: row.immortal_jade,
      qiPerSec: realm.qiPerSec,
      qiMultiplier: 1.0,
      doublePillUntil: row.double_pill_until || 0,
      tuLinhBuffUntil: row.tu_linh_buff_until || 0,
      tribulationBuffUntil: row.tribulation_buff_until || 0,
      inventory: JSON.parse(row.inventory_json || '{}'),
      gongfa: JSON.parse(row.gongfa_json || '{}'),
      ownedPets: JSON.parse(row.owned_pets_json || '[]'),
      activeQuestId: row.active_quest_id || 'q_collect_herb',
      questProgress: row.quest_progress || 0,
      lastCheckinDay: row.last_checkin_day || '',
      checkinStreak: row.checkin_streak || 0,
      muted: Boolean(acc.muted),
      cooldowns: {},
      ws,
      lastQiGrantAt: now,
      lastAutoAttackAt: now,
      lastSavedAt: now,
      lastTeleportAt: 0,
      castAnimUntil: 0,
      breakthroughAnimUntil: 0,
      comboCount: 0,
      moveSeq: 0,
    };

    this.computeStats(player, now);
    this.players.set(accountId, player);

    const initMsg: ServerMessage = {
      type: 'init',
      self: this.toPrivate(player),
      players: this.getPublicPlayers(player.worldId),
      entities: this.entities.filter((e) => e.worldId === player.worldId),
      chats: this.getRecentChats(),
      sects: this.getSects(),
      market: this.getMarketListings(),
      leaderboard: this.getLeaderboard(),
      inkStrokes: this.inkStrokes.filter((s) => s.worldId === player.worldId && s.expiresAt > now),
      offlineReport,
    };
    this.send(ws, initMsg);
  }

  removePlayer(accountId: string) {
    this.clearPlayerTrialBoss(accountId);
    const p = this.players.get(accountId);
    if (!p) return;
    this.persistPlayer(p);
    db.prepare('UPDATE accounts SET last_seen_at = ? WHERE id = ?').run(Date.now(), accountId);
    this.players.delete(accountId);
  }

  private persistPlayer(p: OnlinePlayer) {
    db.prepare(`
      UPDATE characters SET
        name = ?, skin_id = ?, weapon_id = ?, world_id = ?, realm_id = ?, tu_vi = ?, hp = ?, mp = ?,
        spirit_stones = ?, immortal_jade = ?, x = ?, y = ?,
        inventory_json = ?, gongfa_json = ?, owned_pets_json = ?, pet_id = ?,
        active_quest_id = ?, quest_progress = ?, sect_id = ?,
        double_pill_until = ?, tu_linh_buff_until = ?, tribulation_buff_until = ?, pvp_kills = ?, combat_power = ?, god_mode = ?,
        title_id = ?, bio = ?, last_checkin_day = ?, checkin_streak = ?,
        beasts_killed = ?, pills_crafted = ?, treasures_opened = ?, weapon_level = ?, unlocked_skins_json = ?,
        talents_json = ?, pity_epic = ?, pity_leg = ?, chaos_stacks = ?, admin_bonus_json = ?, updated_at = ?
      WHERE account_id = ?
    `).run(
      p.name,
      p.skinId,
      p.weaponId,
      p.worldId === 'trial' ? 'sect' : p.worldId,
      p.realmId,
      p.tuVi,
      p.hp,
      p.mp,
      p.spiritStones,
      p.immortalJade,
      p.worldId === 'trial' ? 1920 : p.x > WORLD_WIDTH - 40 ? 3580 : p.x,
      p.worldId === 'trial' ? 1270 : p.x > WORLD_WIDTH - 40 ? 555 : p.y,
      JSON.stringify(p.inventory),
      JSON.stringify(p.gongfa),
      JSON.stringify(p.ownedPets),
      p.petId,
      p.activeQuestId,
      p.questProgress,
      p.sectId,
      p.doublePillUntil,
      p.tuLinhBuffUntil,
      p.tribulationBuffUntil,
      p.pvpKills,
      p.combatPower,
      p.godMode ? 1 : 0,
      p.titleId,
      p.bio,
      p.lastCheckinDay,
      p.checkinStreak,
      p.beastsKilled,
      p.pillsCrafted,
      p.treasuresOpened,
      p.weaponLevel || 0,
      JSON.stringify(p.unlockedSkins || []),
      JSON.stringify(p.talents || []),
      p.pityEpic || 0,
      p.pityLeg || 0,
      p.chaosStacks || 0,
      JSON.stringify(p.adminBonus || {}),
      Date.now(),
      p.id
    );
  }

  private toPublic(p: OnlinePlayer): PlayerPublicState {
    return {
      id: p.id,
      username: p.username,
      name: p.name,
      role: p.role,
      skinId: p.skinId,
      weaponId: p.weaponId,
      worldId: p.worldId,
      realmId: p.realmId,
      level: p.level || 1,
      exp: Math.round(p.exp || 0),
      maxExp: p.maxExp || expForLevel(p.level || 1),
      towerFloor: p.towerFloor || 0,
      partnerName: p.partnerName || null,
      titleId: p.titleId,
      bio: p.bio,
      x: p.x,
      y: p.y,
      vx: p.vx,
      vy: p.vy,
      facing: p.facing,
      anim: p.anim,
      flying: p.flying,
      meditating: p.meditating,
      autoCultivate: p.autoCultivate,
      godMode: p.godMode,
      shieldUntil: p.shieldUntil,
      hp: Math.round(p.hp),
      maxHp: p.maxHp,
      mp: Math.round(p.mp),
      maxMp: p.maxMp,
      atk: p.atk,
      critChance: p.critChance,
      combatPower: p.combatPower,
      pvpKills: p.pvpKills,
      beastsKilled: p.beastsKilled,
      pillsCrafted: p.pillsCrafted,
      treasuresOpened: p.treasuresOpened,
      weaponLevel: p.weaponLevel || 0,
      petId: p.petId,
      sectName: p.sectName,
      gongfa: p.gongfa,
      deviationKind: (p.deviationUntil || 0) > Date.now() ? p.deviationKind : 'none',
      deviationUntil: (p.deviationUntil || 0) > Date.now() ? p.deviationUntil : 0,
      stunnedUntil: (p.stunnedUntil || 0) > Date.now() ? p.stunnedUntil : 0,
      moveSeq: p.moveSeq,
    };
  }

  private toPrivate(p: OnlinePlayer): PlayerPrivateState {
    return {
      ...this.toPublic(p),
      tuVi: Math.round(p.tuVi),
      maxTuVi: p.maxTuVi,
      spiritStones: p.spiritStones,
      immortalJade: p.immortalJade,
      qiPerSec: p.qiPerSec,
      qiMultiplier: p.qiMultiplier,
      doublePillUntil: p.doublePillUntil,
      tuLinhBuffUntil: p.tuLinhBuffUntil,
      tribulationBuffUntil: p.tribulationBuffUntil,
      unlockedSkins: p.unlockedSkins || [],
      talents: p.talents || [],
      pityEpic: p.pityEpic || 0,
      pityLeg: p.pityLeg || 0,
      chaosStacks: p.chaosStacks || 0,
      talentSpeedPct: p.talentSpeedPct || 0,
      adminBonus: p.adminBonus || {},
      inventory: p.inventory,
      ownedPets: p.ownedPets,
      activeQuestId: p.activeQuestId,
      questProgress: p.questProgress,
      lastCheckinDay: p.lastCheckinDay,
      checkinStreak: p.checkinStreak,
      muted: p.muted,
      cooldowns: p.cooldowns,
    };
  }

  private getPublicPlayers(worldId: WorldId): PlayerPublicState[] {
    return Array.from(this.players.values())
      .filter((p) => p.worldId === worldId)
      .map((p) => this.toPublic(p));
  }

  private getRecentChats(): ChatMessage[] {
    return db
      .prepare('SELECT id, channel, sender_id as senderId, sender_name as senderName, realm_tag as realmTag, realm_color as realmColor, text, timestamp FROM chat_history ORDER BY created_at DESC LIMIT 45')
      .all()
      .reverse() as unknown as ChatMessage[];
  }

  private getSects(): SectInfo[] {
    const rows = db.prepare('SELECT id, name, leader_name as leaderName, level, notice FROM sects ORDER BY level DESC').all() as any[];
    return rows.map((r) => {
      const cnt = (db.prepare('SELECT COUNT(*) as c FROM characters WHERE sect_id = ?').get(r.id) as { c: number }).c;
      return { ...r, memberCount: cnt };
    });
  }

  private getMarketListings(): MarketListing[] {
    return db
      .prepare('SELECT id, seller_id as sellerId, seller_name as sellerName, item_id as itemId, qty, price_per_unit as pricePerUnit, created_at as createdAt FROM market_listings ORDER BY created_at DESC LIMIT 60')
      .all() as unknown as MarketListing[];
  }

  /**
   * Bảng Phong Thần: Strictly excludes accounts with role = 'admin'!
   */
  private getLeaderboard(): LeaderboardEntry[] {
    const rows = db
      .prepare(`
        SELECT c.account_id as id, a.username, c.name, c.skin_id as skinId, c.weapon_id as weaponId, c.realm_id as realmId,
               c.level, c.title_id as titleId, c.combat_power as combatPower, c.pvp_kills as pvpKills,
               c.beasts_killed as beastsKilled, c.spirit_stones as spiritStones, c.immortal_jade as immortalJade,
               c.tower_floor as towerFloor, s.name as sectName
        FROM characters c
        JOIN accounts a ON a.id = c.account_id
        LEFT JOIN sects s ON s.id = c.sect_id
        WHERE a.role != 'admin' AND a.banned = 0
        ORDER BY c.combat_power DESC, c.level DESC, c.realm_id DESC
        LIMIT 60
      `)
      .all() as any[];
    return rows.map((r) => ({
      id: r.id,
      username: r.username,
      name: r.name,
      skinId: r.skinId,
      weaponId: WEAPONS.some((w) => w.id === r.weaponId) ? r.weaponId : 'kiem',
      realmId: r.realmId,
      level: r.level || 1,
      titleId: r.titleId || 'tan_tu',
      combatPower: r.combatPower || 0,
      pvpKills: r.pvpKills || 0,
      beastsKilled: r.beastsKilled || 0,
      wealth: (r.spiritStones || 0) + (r.immortalJade || 0) * 100,
      towerFloor: r.towerFloor || 0,
      sectName: r.sectName || null,
      online: this.players.has(r.id),
    }));
  }

  private getAdminAccountSummaries(): AdminPlayerSummary[] {
    const rows = db
      .prepare(`
        SELECT a.id, a.username, c.name, a.role, a.banned, a.perma_banned as permaBanned, a.last_ip as lastIp, a.ban_reason as banReason, a.muted,
               c.realm_id as realmId, c.weapon_id as weaponId, c.weapon_level as weaponLevel, c.skin_id as skinId, c.unlocked_skins_json as unlockedSkinsJson,
               c.spirit_stones as spiritStones, c.immortal_jade as immortalJade, c.tu_vi as tuVi,
               c.combat_power as combatPower, c.pvp_kills as pvpKills,
               c.world_id as worldId, c.x, c.y,
               c.talents_json as talentsJson, c.chaos_stacks as chaosStacks, c.admin_bonus_json as adminBonusJson
        FROM accounts a
        JOIN characters c ON c.account_id = a.id
        ORDER BY a.created_at ASC
        LIMIT 120
      `)
      .all() as any[];
    return rows.map((r) => {
      const live = this.players.get(r.id);
      let unlockedSkins: SkinId[] = [];
      let talents: TalentId[] = [];
      let adminBonus: AdminBonusStats = {};
      if (live) {
        unlockedSkins = live.unlockedSkins || [];
        talents = live.talents || [];
        adminBonus = live.adminBonus || {};
      } else {
        try {
          const parsed = JSON.parse(r.unlockedSkinsJson || '[]');
          if (Array.isArray(parsed)) unlockedSkins = parsed;
        } catch {
          unlockedSkins = [];
        }
        try {
          const pt = JSON.parse(r.talentsJson || '[]');
          if (Array.isArray(pt)) talents = pt.filter((z): z is TalentId => z in TALENT_MAP).slice(0, 3);
        } catch {
          talents = [];
        }
        try {
          const pa = JSON.parse(r.adminBonusJson || '{}');
          if (pa && typeof pa === 'object') adminBonus = pa;
        } catch {
          adminBonus = {};
        }
      }
      const rDef = REALMS[Math.min(REALMS.length - 1, Math.max(0, live ? live.realmId : r.realmId))];
      return {
        id: r.id,
        username: r.username,
        name: live ? live.name : r.name,
        role: r.role === 'admin' ? 'admin' : 'player',
        realmId: live ? live.realmId : r.realmId,
        weaponId: resolveAllowedWeapon(live ? live.weaponId : r.weaponId, r.role, unlockedSkins),
        weaponLevel: live ? live.weaponLevel || 0 : r.weaponLevel || 0,
        skinId: resolveAllowedSkin(live ? live.skinId : r.skinId, r.role, unlockedSkins),
        spiritStones: live ? live.spiritStones : r.spiritStones,
        immortalJade: live ? live.immortalJade : r.immortalJade,
        tuVi: Math.round(live ? live.tuVi : r.tuVi || 0),
        maxTuVi: rDef.maxTuVi,
        maxHp: live ? live.maxHp : rDef.maxHp + (adminBonus.hp || 0),
        maxMp: live ? live.maxMp : rDef.maxMp + (adminBonus.mp || 0),
        atk: live ? live.atk : rDef.baseAtk + (adminBonus.atk || 0),
        critChance: live ? live.critChance : undefined,
        combatPower: live ? live.combatPower : (r.combatPower || 0),
        pvpKills: live ? live.pvpKills : (r.pvpKills || 0),
        talents,
        chaosStacks: live ? live.chaosStacks || 0 : r.chaosStacks || 0,
        adminBonus,
        online: Boolean(live),
        worldId: live ? live.worldId : r.worldId === 'pvp' ? 'pvp' : 'sect',
        x: live ? live.x : r.x,
        y: live ? live.y : r.y,
        banned: Boolean(r.banned),
        permaBanned: Boolean(r.permaBanned),
        lastIp: r.lastIp || '',
        banReason: r.banReason || '',
        muted: live ? live.muted : Boolean(r.muted),
        unlockedSkins,
      };
    });
  }

  private send(ws: WebSocket, msg: ServerMessage) {
    if (ws.readyState === 1) {
      ws.send(JSON.stringify(msg));
    }
  }

  private broadcast(msg: ServerMessage) {
    const raw = JSON.stringify(msg);
    for (const p of this.players.values()) {
      if (p.ws.readyState === 1) p.ws.send(raw);
    }
  }

  private pushChat(channel: ChatChannel, senderId: string, senderName: string, realmTag: string, realmColor: string, text: string) {
    const msg: ChatMessage = {
      id: crypto.randomUUID(),
      channel,
      senderId,
      senderName,
      realmTag,
      realmColor,
      text: text.slice(0, 180),
      timestamp: this.formatTime(),
    };
    db.prepare(
      `INSERT INTO chat_history (id, channel, sender_id, sender_name, realm_tag, realm_color, text, timestamp, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(msg.id, msg.channel, msg.senderId, msg.senderName, msg.realmTag, msg.realmColor, msg.text, msg.timestamp, Date.now());
    this.broadcast({ type: 'chat_msg', message: msg });
  }

  private advanceQuest(p: OnlinePlayer, type: 'herb' | 'meditate' | 'kill_dummy' | 'kill_beast' | 'craft_pill', amount = 1) {
    const q = QUESTS.find((x) => x.id === p.activeQuestId);
    if (!q || q.targetType !== type) return;
    p.questProgress = Math.min(q.targetCount, p.questProgress + amount);
  }

  private broadcastMove(p: OnlinePlayer) {
    const pkt = JSON.stringify({
      type: 'player_move',
      id: p.id,
      worldId: p.worldId,
      x: p.x,
      y: p.y,
      vx: p.vx,
      vy: p.vy,
      facing: p.facing,
      flying: p.flying,
      anim: p.anim,
      seq: p.moveSeq,
    } satisfies ServerMessage);
    for (const op of this.players.values()) {
      if (op.id !== p.id && op.worldId === p.worldId && op.ws.readyState === 1) {
        op.ws.send(pkt);
      }
    }
  }

  private getEntityAi(ent: WorldEntityState, now: number): EntityAiState {
    let ai = this.entityAi.get(ent.id);
    if (!ai) {
      ai = {
        homeX: ent.x,
        homeY: ent.y,
        aggroUntil: 0,
        lastAttackAt: 0,
        nextTelegraphAt: now + 3800,
      };
      this.entityAi.set(ent.id, ai);
    }
    return ai;
  }

  private clearPlayerTrialBoss(accountId: string) {
    for (const e of this.entities) {
      if (e.kind === 'trial_boss' && e.ownerId === accountId) {
        this.entityAi.delete(e.id);
      }
    }
    this.entities = this.entities.filter((e) => !(e.kind === 'trial_boss' && e.ownerId === accountId));
  }

  private enterBreakthroughTrial(p: OnlinePlayer, now = Date.now()) {
    const realm = REALMS[p.realmId];
    if (!realm || p.realmId >= REALMS.length - 1) return;
    if (p.tuVi < realm.maxTuVi && p.role !== 'admin') {
      this.send(p.ws, { type: 'toast', text: 'Tu Vi chưa đủ 100%, hãy tiếp tục Tụ Khí trước khi khiêu chiến Boss!', tone: 'error' });
      return;
    }
    const nextRealm = REALMS[p.realmId + 1];
    const reqItemId = realm.breakthroughItemId;
    const reqQty = realm.breakthroughItemQty || 1;
    if (reqItemId && p.role !== 'admin') {
      const owned = p.inventory[reqItemId] || 0;
      if (owned < reqQty) {
        const itemName = ITEMS[reqItemId]?.name || reqItemId;
        this.send(p.ws, {
          type: 'toast',
          text: `Đại cảnh giới cần ${reqQty}x ${itemName} trong túi mới mở được Bí Cảnh Độ Kiếp lên ${nextRealm.name}!`,
          tone: 'error',
        });
        return;
      }
    }

    this.clearPlayerTrialBoss(p.id);
    const bossDef = getRealmBossDef(p.realmId);
    this.entities.push({
      id: `trial_boss_${p.id}_${now}`,
      worldId: 'trial',
      kind: 'trial_boss',
      name: bossDef.name,
      zoneId: 'trial-altar',
      x: TRIAL_BOSS_SPAWN.x,
      y: TRIAL_BOSS_SPAWN.y,
      hp: bossDef.hp,
      maxHp: bossDef.hp,
      respawnAt: 0,
      hitFlashUntil: 0,
      bossRealmId: p.realmId,
      ownerId: p.id,
    });

    p.lastTeleportAt = now;
    p.worldId = 'trial';
    p.x = TRIAL_SPAWN.x;
    p.y = TRIAL_SPAWN.y;
    p.vx = 0;
    p.vy = 0;
    p.facing = 'up';
    p.flying = false;
    p.meditating = false;
    p.hp = Math.max(p.hp, Math.round(p.maxHp * 0.65));
    p.mp = Math.max(p.mp, Math.round(p.maxMp * 0.75));
    p.moveSeq += 1;

    this.pendingVfx.push({
      id: crypto.randomUUID(),
      kind: 'thien_kiep',
      x: TRIAL_BOSS_SPAWN.x,
      y: TRIAL_BOSS_SPAWN.y,
      color: realm.badgeColor,
      radius: 240,
    });
    this.send(p.ws, { type: 'force_sync', worldId: 'trial', x: p.x, y: p.y });
    this.send(p.ws, {
      type: 'toast',
      text: `⚡ Đã vào Thiên Kiếp Độ Phá Đài! Trảm [${bossDef.name}] để đột phá lên ${nextRealm.name}!`,
      tone: 'gold',
    });
  }

  private leaveBreakthroughTrial(p: OnlinePlayer, now = Date.now(), reason: 'retreat' | 'defeat' | 'victory' = 'retreat') {
    this.clearPlayerTrialBoss(p.id);
    p.lastTeleportAt = now;
    p.worldId = 'sect';
    p.x = 1920;
    p.y = 1270;
    p.vx = 0;
    p.vy = 0;
    p.facing = 'down';
    p.flying = false;
    p.meditating = false;
    p.moveSeq += 1;
    if (reason === 'defeat') {
      p.hp = Math.max(120, Math.round(p.maxHp * 0.45));
      p.mp = Math.round(p.maxMp * 0.6);
      if (p.role !== 'admin') {
        p.tuVi = Math.round(p.tuVi * 0.88);
      }
      this.send(p.ws, {
        type: 'toast',
        text: 'Bị Boss Độ Kiếp đánh bại! Tổn hao 12% Tu Vi (giữ nguyên đan dược), đã truyền tống về Đại Điện dưỡng thương.',
        tone: 'error',
      });
    } else if (reason === 'retreat') {
      this.send(p.ws, { type: 'toast', text: 'Đã rút lui khỏi Bí Cảnh Độ Kiếp, quay về Đại Điện an toàn.', tone: 'info' });
    }
    this.send(p.ws, { type: 'force_sync', worldId: p.worldId, x: p.x, y: p.y });
    this.broadcastMove(p);
    this.persistPlayer(p);
  }

  private teleportToWorld(p: OnlinePlayer, target: WorldId, now = Date.now()) {
    if (target === 'trial') {
      this.enterBreakthroughTrial(p, now);
      return;
    }
    if (p.worldId === 'trial') {
      this.clearPlayerTrialBoss(p.id);
    }
    p.lastTeleportAt = now;
    p.worldId = target;
    p.vx = 0;
    p.vy = 0;
    p.flying = false;
    p.meditating = false;
    if (target === 'pvp') {
      p.x = PVP_SPAWN.x;
      p.y = PVP_SPAWN.y;
      p.facing = 'up';
      this.send(p.ws, { type: 'toast', text: 'Đã truyền tống tới ĐẤU TRƯỜNG PVP!', tone: 'gold' });
    } else {
      p.x = SECT_RETURN_SPAWN.x;
      p.y = SECT_RETURN_SPAWN.y;
      p.facing = 'up';
      this.send(p.ws, { type: 'toast', text: 'Đã quay về Cổng Sơn Môn.', tone: 'info' });
    }
    p.moveSeq += 1;
    this.send(p.ws, { type: 'force_sync', worldId: p.worldId, x: p.x, y: p.y });
    this.broadcastMove(p);
    this.persistPlayer(p);
  }

  handleMessage(accountId: string, msg: ClientMessage) {
    const p = this.players.get(accountId);
    if (!p) return;
    const now = Date.now();

    switch (msg.type) {
      case 'move': {
        const maxX = p.worldId === 'sect' && msg.y >= 480 && msg.y <= 635 ? 7655 : WORLD_WIDTH - 40;
        let nx = Math.max(40, Math.min(maxX, msg.x));
        let ny = Math.max(40, Math.min(WORLD_HEIGHT - 40, msg.y));
        if (!p.flying && !isPointWalkable(nx, ny, p.worldId)) {
          const clamped = clampToNearestWalkable(nx, ny, p.worldId);
          nx = clamped.x;
          ny = clamped.y;
        }
        p.x = nx;
        p.y = ny;
        p.vx = msg.vx;
        p.vy = msg.vy;
        p.facing = msg.facing;
        p.moveSeq = Math.max(p.moveSeq + 1, msg.seq || 0);
        if (Math.hypot(p.vx, p.vy) > 5) {
          p.meditating = false;
        }
        p.anim = Math.hypot(p.vx, p.vy) > 5 ? (p.flying ? 'ngukiem' : 'walk') : p.meditating || p.autoCultivate ? 'meditate' : 'idle';
        this.broadcastMove(p);

        // Stairs portal auto-teleport between Cổng Sơn Môn <-> Đấu Trường PvP (2.5s cooldown)
        if (now - p.lastTeleportAt > 2500) {
          if (p.worldId === 'sect' && Math.hypot(p.x - SECT_TO_PVP_PORTAL.x, p.y - SECT_TO_PVP_PORTAL.y) <= SECT_TO_PVP_PORTAL.radius) {
            this.teleportToWorld(p, 'pvp', now);
          } else if (p.worldId === 'pvp' && Math.hypot(p.x - PVP_TO_SECT_PORTAL.x, p.y - PVP_TO_SECT_PORTAL.y) <= PVP_TO_SECT_PORTAL.radius) {
            this.teleportToWorld(p, 'sect', now);
          } else if (p.worldId === 'trial' && Math.hypot(p.x - TRIAL_EXIT_PORTAL.x, p.y - TRIAL_EXIT_PORTAL.y) <= TRIAL_EXIT_PORTAL.radius) {
            this.leaveBreakthroughTrial(p, now, 'retreat');
          }
        }
        break;
      }

      case 'enter_breakthrough_trial': {
        this.enterBreakthroughTrial(p, now);
        break;
      }

      case 'leave_breakthrough_trial': {
        if (p.worldId === 'trial') {
          this.leaveBreakthroughTrial(p, now, 'retreat');
        }
        break;
      }

      case 'teleport_world': {
        this.teleportToWorld(p, msg.target, now);
        break;
      }

      case 'get_leaderboard': {
        this.send(p.ws, { type: 'leaderboard_update', leaderboard: this.getLeaderboard() });
        break;
      }

      case 'change_skin': {
        const found = SKINS.find((s) => s.id === msg.skinId);
        if (!found) return;
        const canUse = !found.adminOnly || p.role === 'admin' || (p.unlockedSkins || []).includes(found.id);
        if (!canUse) {
          this.send(p.ws, { type: 'toast', text: `Ngoại hình ${found.label} cần được Admin ban tặng mới có thể dùng!`, tone: 'error' });
          return;
        }
        p.skinId = found.id;
        this.persistPlayer(p);
        this.send(p.ws, { type: 'toast', text: `Đã đổi ngoại hình: ${found.label}!`, tone: 'gold' });
        break;
      }

      case 'change_weapon': {
        const foundW = WEAPONS.find((w) => w.id === msg.weaponId);
        if (!foundW) return;
        if (!canUseWeapon(foundW.id, p.role, p.unlockedSkins)) {
          const reqSkin = SKINS.find((s) => s.id === foundW.requiredSkinId);
          this.send(p.ws, {
            type: 'toast',
            text: `Vũ khí ${foundW.weaponLabel} yêu cầu sở hữu Skin Đặc Biệt [${reqSkin?.label || foundW.requiredSkinId}] mới có thể dùng!`,
            tone: 'error',
          });
          return;
        }
        p.weaponId = foundW.id;
        p.cooldowns = {};
        p.comboCount = 0;
        this.persistPlayer(p);
        this.send(p.ws, { type: 'toast', text: `Đã chuyển tu ${foundW.sectName} (${foundW.weaponLabel})!`, tone: 'gold' });
        break;
      }

      case 'update_profile': {
        let changed = false;
        if (typeof msg.name === 'string') {
          const cleanName = msg.name.trim().slice(0, 18);
          if (cleanName.length < 2) {
            this.send(p.ws, { type: 'toast', text: 'Đạo hiệu phải có ít nhất 2 ký tự!', tone: 'error' });
            return;
          }
          if (cleanName !== p.name) {
            const oldName = p.name;
            p.name = cleanName;
            db.prepare('UPDATE accounts SET display_name = ? WHERE id = ?').run(cleanName, p.id);
            db.prepare('UPDATE sects SET leader_name = ? WHERE leader_name = ?').run(cleanName, oldName);
            this.broadcast({ type: 'sects_update', sects: this.getSects() });
            changed = true;
          }
        }
        if (typeof msg.titleId === 'string' && TITLE_MAP[msg.titleId]) {
          if (
            !isTitleUnlocked(msg.titleId, {
              role: p.role,
              realmId: p.realmId,
              pillsCrafted: p.pillsCrafted,
              pvpKills: p.pvpKills,
              beastsKilled: p.beastsKilled,
            })
          ) {
            this.send(p.ws, { type: 'toast', text: 'Chưa đủ điều kiện mở khóa danh hiệu này!', tone: 'error' });
            return;
          }
          p.titleId = msg.titleId;
          changed = true;
        }
        if (typeof msg.bio === 'string') {
          p.bio = msg.bio.trim().slice(0, 64) || 'Nhất niệm thành tiên, vạn kiếp bất diệt.';
          changed = true;
        }
        if (changed) {
          this.persistPlayer(p);
          this.broadcast({ type: 'leaderboard_update', leaderboard: this.getLeaderboard() });
          this.send(p.ws, { type: 'toast', text: 'Đã cập nhật Hồ Sơ Đạo Hữu!', tone: 'gold' });
        }
        break;
      }

      case 'claim_daily': {
        const today = new Date(now + 7 * 3600 * 1000).toISOString().slice(0, 10);
        if (p.lastCheckinDay === today) {
          this.send(p.ws, { type: 'toast', text: 'Hôm nay bạn đã Điểm Danh rồi! Hãy quay lại ngày mai.', tone: 'info' });
          return;
        }
        const nextStreak = (p.checkinStreak % DAILY_REWARDS.length) + 1;
        const reward = DAILY_REWARDS[nextStreak - 1];
        p.lastCheckinDay = today;
        p.checkinStreak = nextStreak;
        p.spiritStones += reward.spiritStones;
        p.immortalJade += reward.immortalJade;
        p.tuVi = Math.min(p.maxTuVi, p.tuVi + reward.tuVi);
        if (reward.itemId && reward.qty) {
          p.inventory[reward.itemId] = (p.inventory[reward.itemId] || 0) + reward.qty;
        }
        this.pendingVfx.push({ id: crypto.randomUUID(), kind: 'dotpha', x: p.x, y: p.y });
        this.persistPlayer(p);
        this.send(p.ws, {
          type: 'toast',
          text: `Điểm Danh Ngày ${nextStreak}: +${reward.spiritStones} Đá, +${reward.immortalJade} Ngọc, +${reward.tuVi} Tu Vi!`,
          tone: 'gold',
        });
        break;
      }

      case 'send_gift_player': {
        if (msg.targetAccountId === p.id) return;
        const target = this.players.get(msg.targetAccountId);
        if (!target) {
          this.send(p.ws, { type: 'toast', text: 'Đạo hữu nhận quà đang offline!', tone: 'error' });
          return;
        }
        const stones = Math.max(0, Math.round(msg.spiritStones || 0));
        const qty = Math.max(0, Math.round(msg.qty || 0));
        const item = msg.itemId ? ITEMS[msg.itemId] : undefined;
        if (stones === 0 && (!item || qty === 0)) return;
        if (p.spiritStones < stones) {
          this.send(p.ws, { type: 'toast', text: 'Không đủ Linh Thạch để tặng!', tone: 'error' });
          return;
        }
        if (item && qty > 0 && (p.inventory[item.id] || 0) < qty) {
          this.send(p.ws, { type: 'toast', text: `Không đủ ${item.name} trong hành trang!`, tone: 'error' });
          return;
        }
        p.spiritStones -= stones;
        target.spiritStones += stones;
        if (item && qty > 0) {
          p.inventory[item.id] -= qty;
          if (p.inventory[item.id] <= 0) delete p.inventory[item.id];
          target.inventory[item.id] = (target.inventory[item.id] || 0) + qty;
        }
        this.pendingVfx.push({ id: crypto.randomUUID(), kind: 'danhoi', x: target.x, y: target.y });
        this.persistPlayer(p);
        this.persistPlayer(target);
        const giftLabel = [stones > 0 ? `${stones} Đá` : '', item && qty > 0 ? `${qty}x ${item.name}` : ''].filter(Boolean).join(' & ');
        this.send(p.ws, { type: 'toast', text: `Đã tặng ${target.name}: ${giftLabel}!`, tone: 'gold' });
        this.send(target.ws, { type: 'toast', text: `${p.name} vừa tặng bạn ${giftLabel}!`, tone: 'gold' });
        break;
      }

      case 'toggle_fly': {
        p.flying = !p.flying;
        if (!p.flying && !isPointWalkable(p.x, p.y, p.worldId)) {
          const clamped = clampToNearestWalkable(p.x, p.y, p.worldId);
          p.x = clamped.x;
          p.y = clamped.y;
        }
        if (p.flying) p.meditating = false;
        this.send(p.ws, {
          type: 'toast',
          text: p.flying ? 'Ngự Kiếm Phi Hành: Đã triệu hồi phi kiếm!' : 'Đã thu hồi phi kiếm.',
          tone: 'info',
        });
        break;
      }

      case 'toggle_meditate': {
        p.meditating = !p.meditating;
        if (p.meditating) {
          p.flying = false;
          p.vx = 0;
          p.vy = 0;
        }
        break;
      }

      case 'toggle_auto': {
        p.autoCultivate = !p.autoCultivate;
        if (p.autoCultivate && Math.hypot(p.vx, p.vy) < 5 && !p.flying) {
          p.meditating = true;
        }
        break;
      }

      case 'basic_attack': {
        p.meditating = false;
        this.runBasicAttack(p, msg.aimAngle, now);
        break;
      }

      case 'cast_skill': {
        this.handleCastSkill(p, msg.skillId, msg.targetX, msg.targetY, msg.aimAngle, now);
        break;
      }

      case 'draw_ink': {
        if (p.weaponId !== 'hoa' || !Array.isArray(msg.points) || msg.points.length < 3) return;
        if ((p.cooldowns['ink_attack'] || 0) > now && !p.godMode) {
          this.send(p.ws, { type: 'toast', text: 'Thần Bút đang hồi tụ mực!', tone: 'info' });
          return;
        }
        if (p.mp < 25 && !p.godMode) {
          this.send(p.ws, { type: 'toast', text: 'Không đủ 25 Linh Lực cho Thần Bút!', tone: 'error' });
          return;
        }
        const pts = sanitizeInkStroke(p.x, p.y, msg.points);
        if (pts.length < 3) return;
        const color = typeof msg.color === 'string' && /^#[0-9a-fA-F]{3,8}$/.test(msg.color) ? msg.color : '#ffe28a';
        if (msg.attack !== false) {
          this.runInkAttack(p, pts, color, now);
        }
        const stroke: InkStrokeEvent = {
          id: crypto.randomUUID(),
          playerId: p.id,
          playerName: p.name,
          worldId: p.worldId,
          points: pts,
          color,
          width: 6,
          createdAt: now,
          expiresAt: now + 7000,
        };
        let ownCount = 0;
        this.inkStrokes = this.inkStrokes
          .filter((s) => s.expiresAt > now)
          .filter((s) => (s.playerId === p.id ? ++ownCount <= 2 : true))
          .slice(-30);
        this.inkStrokes.push(stroke);
        for (const op of this.players.values()) {
          if (op.worldId === p.worldId) {
            this.send(op.ws, { type: 'ink_stroke', stroke });
          }
        }
        break;
      }

      case 'interact': {
        const ent = this.entities.find((e) => e.id === msg.entityId && e.worldId === p.worldId);
        if (!ent || ent.respawnAt > now) return;
        const dist = Math.hypot(ent.x - p.x, ent.y - p.y);
        if (dist > 240) {
          this.send(p.ws, { type: 'toast', text: 'Hãy di chuyển lại gần mục tiêu hơn!', tone: 'error' });
          return;
        }
        if (ent.kind === 'herb') {
          const itemId = ent.name === 'Huyền Hỏa Thảo' ? 'huyen_hoa_thao' : 'linh_thao';
          p.inventory[itemId] = (p.inventory[itemId] || 0) + 1;
          ent.respawnAt = now + 12000;
          this.advanceQuest(p, 'herb', 1);
          this.pendingTexts.push({ id: crypto.randomUUID(), x: ent.x, y: ent.y - 24, text: `+1 ${ITEMS[itemId].name}`, color: '#58e396', kind: 'qi' });
        } else if (ent.kind === 'treasure') {
          ent.respawnAt = now + 45000;
          const stones = 380 + Math.floor(Math.random() * 480);
          const jade = 15 + Math.floor(Math.random() * 25);
          const tuVi = Math.max(220, Math.round(p.maxTuVi * 0.055));
          const lootPool = ['tu_khi_dan', 'hoi_linh_dan', 'truc_co_dan', 'kim_dan_bao_lo'];
          const bonusItem = lootPool[Math.floor(Math.random() * (p.realmId >= 6 ? 4 : 3))];
          p.spiritStones += stones;
          p.immortalJade += jade;
          p.tuVi = Math.min(p.maxTuVi, p.tuVi + tuVi);
          p.inventory[bonusItem] = (p.inventory[bonusItem] || 0) + 1;
          p.treasuresOpened += 1;
          this.pendingVfx.push({ id: crypto.randomUUID(), kind: 'dotpha', x: ent.x, y: ent.y });
          this.pendingTexts.push({ id: crypto.randomUUID(), x: ent.x, y: ent.y - 34, text: `KỲ NGỘ! +${stones} Đá +${jade} Ngọc`, color: '#f5c451', kind: 'system' });
          this.send(p.ws, { type: 'toast', text: `Mở ${ent.name}: +${stones} Đá, +${jade} Tiên Ngọc, +1 ${ITEMS[bonusItem].name}!`, tone: 'gold' });
          this.persistPlayer(p);
        } else if (ent.kind === 'dummy' || ent.kind === 'demon_beast') {
          this.damageEntity(p, ent, this.getEffectiveAtk(p), false, now);
        }
        break;
      }

      case 'breakthrough': {
        const realm = REALMS[p.realmId];
        if (!realm || p.realmId >= REALMS.length - 1) {
          this.send(p.ws, { type: 'toast', text: 'Đã đạt cảnh giới đỉnh phong!', tone: 'gold' });
          return;
        }
        if (p.tuVi < realm.maxTuVi && p.role !== 'admin') {
          this.send(p.ws, { type: 'toast', text: 'Tu Vi chưa đủ 100%, hãy tiếp tục Tụ Khí!', tone: 'error' });
          return;
        }
        const nextRealm = REALMS[p.realmId + 1];
        const reqItemId = realm.breakthroughItemId;
        const reqQty = realm.breakthroughItemQty || 1;
        if (reqItemId && p.role !== 'admin') {
          const owned = p.inventory[reqItemId] || 0;
          if (owned < reqQty) {
            const itemName = ITEMS[reqItemId]?.name || reqItemId;
            this.send(p.ws, {
              type: 'toast',
              text: `Đại cảnh giới cần ${reqQty}x ${itemName} để độ kiếp lên ${nextRealm.name}! (Luyện Đan từ Yêu Đan hoặc mua Chợ Đen)`,
              tone: 'error',
            });
            return;
          }
          p.inventory[reqItemId] = owned - reqQty;
          if (p.inventory[reqItemId] <= 0) delete p.inventory[reqItemId];
        }

        let choice = msg.choice;
        if (choice === 'pha_chuong' && p.role !== 'admin') {
          if (p.spiritStones < 250) {
            choice = 'dao_tam';
          } else {
            p.spiritStones -= 250;
          }
        }
        const finalRate = computeBreakthroughChance({
          baseRate: realm.breakthroughRate,
          hasHoKiepBuff: p.tribulationBuffUntil > now,
          choice,
          qteScore: msg.qteScore,
          dangerContext: Boolean(msg.dangerContext),
        });
        const success = p.role === 'admin' || Math.random() <= finalRate;

        this.pendingVfx.push({
          id: crypto.randomUUID(),
          kind: 'thien_kiep',
          x: p.x,
          y: p.y,
          color: realm.isMajorBreakthrough ? '#b876ff' : '#ffd56b',
          radius: realm.isMajorBreakthrough ? 260 : 180,
        });
        this.pendingVfx.push({ id: crypto.randomUUID(), kind: 'dotpha', x: p.x, y: p.y });
        p.breakthroughAnimUntil = now + 1500;

        if (success) {
          p.tribulationBuffUntil = 0;
          p.deviationKind = 'none';
          p.deviationUntil = 0;
          p.realmId += 1;
          p.tuVi = 0;
          this.computeStats(p, now);
          p.hp = p.maxHp;
          p.mp = p.maxMp;
          this.pendingTexts.push({
            id: crypto.randomUUID(),
            x: p.x,
            y: p.y - 45,
            text: `${realm.isMajorBreakthrough ? 'VƯỢT THIÊN KIẾP ' : 'ĐỘT PHÁ '}${nextRealm.name.toUpperCase()}!`,
            color: '#f5c451',
            kind: 'system',
          });
          this.send(p.ws, { type: 'toast', text: `Vượt Thiên Kiếp thành công (${Math.round(finalRate * 100)}%)! Tấn thăng ${nextRealm.name}!`, tone: 'gold' });
          this.pushChat('system', 'sys', 'Thiên Kiếp', 'ĐỘ KIẾP', '#f5c451', `Thiên Kiếp giáng thế! ${p.name} đã độ kiếp thành công lên ${nextRealm.name}!`);
          this.broadcast({ type: 'leaderboard_update', leaderboard: this.getLeaderboard() });
        } else {
          const failTier = rollBreakthroughFailureTier({
            isMajor: Boolean(realm.isMajorBreakthrough),
            choice,
            qteScore: msg.qteScore,
            dangerContext: Boolean(msg.dangerContext),
          });
          if (failTier === 'bao_the') {
            p.tuVi = Math.round(realm.maxTuVi * 0.72);
            p.hp = Math.max(40, Math.round(p.maxHp * 0.18));
            p.deviationKind = 'bao_the';
            p.deviationUntil = now + 35000;
            if (p.realmId > 0 && !REALMS[p.realmId - 1]?.isMajorBreakthrough && p.realmId % 3 !== 0) {
              p.realmId -= 1;
              this.computeStats(p, now);
            }
            if (this.entities.length < 32) {
              const bx = Math.min(WORLD_WIDTH - 120, p.x + 88);
              const by = p.y;
              this.entities.push({
                id: `tamma_${Date.now()}_${Math.floor(Math.random() * 999)}`,
                worldId: p.worldId,
                kind: 'demon_beast',
                name: `Tâm Ma · ${p.name}`,
                zoneId: getZoneAtPoint(bx, by, p.worldId).id,
                x: bx,
                y: by,
                hp: Math.max(1800, Math.round(p.maxHp * 2.2)),
                maxHp: Math.max(1800, Math.round(p.maxHp * 2.2)),
                respawnAt: 0,
                hitFlashUntil: 0,
              });
            }
            this.pendingVfx.push({ id: crypto.randomUUID(), kind: 'thien_kiep', x: p.x, y: p.y, color: '#ff385c', radius: 260 });
            this.pendingTexts.push({ id: crypto.randomUUID(), x: p.x, y: p.y - 45, text: 'BẠO THỂ · TÂM MA XUẤT THẾ!', color: '#ff385c', kind: 'crit' });
            this.send(p.ws, {
              type: 'toast',
              text: 'Bạo Thể / Tâm Ma phản phệ! Tổn hao kinh mạch nặng & Tâm Ma Hóa Thân vừa hiện hình bên cạnh — hãy tiêu diệt nó!',
              tone: 'error',
            });
            this.pushChat('system', 'sys', 'Thiên Kiếp', 'TÂM MA', '#ff385c', `${p.name} đột phá thất bại dính Bạo Thể, triệu hồi Tâm Ma Hóa Thân tại ${getZoneAtPoint(p.x, p.y, p.worldId).name}!`);
          } else if (failTier === 'tau_hoa') {
            p.tuVi = Math.round(realm.maxTuVi * 0.8);
            p.hp = Math.max(80, Math.round(p.hp * 0.55));
            p.deviationKind = 'tau_hoa';
            p.deviationUntil = now + 45000;
            this.computeStats(p, now);
            this.pendingVfx.push({ id: crypto.randomUUID(), kind: 'dao_whirl', x: p.x, y: p.y, color: '#ff385c', radius: 220 });
            this.pendingTexts.push({ id: crypto.randomUUID(), x: p.x, y: p.y - 45, text: 'TẨU HỎA NHẬP MA (+35% CÔNG)!', color: '#ff5277', kind: 'crit' });
            this.send(p.ws, {
              type: 'toast',
              text: 'Tẩu Hỏa Nhập Ma (45s)! Công pháp biến dị tăng +35% Công nhưng liên tục thiêu đốt Khí Huyết!',
              tone: 'error',
            });
            this.pushChat('system', 'sys', 'Thiên Kiếp', 'TẨU HỎA', '#ff5277', `${p.name} xung quan thất bại rơi vào trạng thái Tẩu Hỏa Nhập Ma!`);
          } else {
            p.tuVi = Math.round(realm.maxTuVi * 0.85);
            p.hp = Math.max(80, Math.round(p.hp * 0.65));
            p.deviationKind = 'injured';
            p.deviationUntil = now + 25000;
            this.computeStats(p, now);
            this.pendingTexts.push({ id: crypto.randomUUID(), x: p.x, y: p.y - 45, text: 'KINH MẠCH TỔN THƯƠNG!', color: '#ff8a6b', kind: 'crit' });
            this.send(p.ws, {
              type: 'toast',
              text: `Thất bại nhẹ (${Math.round(finalRate * 100)}%)! Tổn thương kinh mạch 25s (-20% tốc độ tụ khí) & hao 15% Tu Vi.`,
              tone: 'error',
            });
          }
        }
        this.persistPlayer(p);
        break;
      }

      case 'upgrade_weapon': {
        const curLv = p.weaponLevel || 0;
        if (curLv >= 15) {
          this.send(p.ws, { type: 'toast', text: 'Binh khí đã đạt đỉnh phong Thần Binh +15!', tone: 'gold' });
          return;
        }
        const stoneCost = (curLv + 1) * 350;
        const yeuDanCost = curLv + 1;
        const ownedYeuDan = p.inventory['yeu_dan'] || 0;
        if (p.spiritStones < stoneCost || ownedYeuDan < yeuDanCost) {
          this.send(p.ws, {
            type: 'toast',
            text: `Cần ${stoneCost.toLocaleString('en-US')} Linh Thạch & ${yeuDanCost} Yêu Đan để cường hóa +${curLv + 1}!`,
            tone: 'error',
          });
          return;
        }
        p.spiritStones -= stoneCost;
        p.inventory['yeu_dan'] = ownedYeuDan - yeuDanCost;
        if (p.inventory['yeu_dan'] <= 0) delete p.inventory['yeu_dan'];

        const rate = curLv < 4 ? 1.0 : Math.max(0.38, 1 - (curLv - 3) * 0.055);
        if (Math.random() <= rate) {
          p.weaponLevel = curLv + 1;
          this.computeStats(p, now);
          this.pendingVfx.push({ id: crypto.randomUUID(), kind: 'dotpha', x: p.x, y: p.y });
          this.pendingTexts.push({ id: crypto.randomUUID(), x: p.x, y: p.y - 45, text: `CƯỜNG HÓA +${p.weaponLevel}!`, color: '#ffbe55', kind: 'system' });
          this.send(p.ws, { type: 'toast', text: `Tôi luyện thành công! Vũ khí đạt +${p.weaponLevel} (+${p.weaponLevel * 8}% ATK)!`, tone: 'gold' });
        } else {
          this.send(p.ws, { type: 'toast', text: `Cường hóa +${curLv + 1} thất bại (${Math.round(rate * 100)}%) — cấp vũ khí vẫn giữ nguyên +${curLv}!`, tone: 'error' });
        }
        this.persistPlayer(p);
        break;
      }

      case 'use_item': {
        const count = p.inventory[msg.itemId] || 0;
        const item = ITEMS[msg.itemId];
        if (!item || count <= 0 || !item.effect) return;
        p.inventory[msg.itemId] = count - 1;
        if (p.inventory[msg.itemId] <= 0) delete p.inventory[msg.itemId];
        if (item.effect.hp) p.hp = Math.min(p.maxHp, p.hp + item.effect.hp);
        if (item.effect.mp) p.mp = Math.min(p.maxMp, p.mp + item.effect.mp);
        if (item.effect.tuVi) {
          p.tuVi = Math.min(p.maxTuVi, p.tuVi + item.effect.tuVi);
          this.pendingTexts.push({ id: crypto.randomUUID(), x: p.x, y: p.y - 34, text: `+${item.effect.tuVi} Tu Vi`, color: '#58e396', kind: 'qi' });
        }
        if (item.effect.buffDoublePillSec) {
          p.doublePillUntil = Math.max(now, p.doublePillUntil) + item.effect.buffDoublePillSec * 1000;
        }
        if (item.effect.breakthroughBonus) {
          p.tribulationBuffUntil = Math.max(now, p.tribulationBuffUntil) + 90_000;
          this.pendingTexts.push({ id: crypto.randomUUID(), x: p.x, y: p.y - 50, text: 'HỘ KIẾP +20% (90s)', color: '#c48bff', kind: 'system' });
        }
        this.pendingVfx.push({ id: crypto.randomUUID(), kind: 'danhoi', x: p.x, y: p.y });
        this.send(p.ws, { type: 'toast', text: `Đã sử dụng ${item.name}!`, tone: 'info' });
        break;
      }

      case 'craft_pill': {
        const recipe = ALCHEMY_RECIPES.find((r) => r.id === msg.recipeId);
        if (!recipe) return;
        if (p.realmId < recipe.minRealmId) {
          this.send(p.ws, { type: 'toast', text: `Cần đạt ${REALMS[recipe.minRealmId].name} để luyện đan này!`, tone: 'error' });
          return;
        }
        if (p.spiritStones < recipe.spiritStoneCost) {
          this.send(p.ws, { type: 'toast', text: 'Không đủ Linh Thạch!', tone: 'error' });
          return;
        }
        for (const ing of recipe.ingredients) {
          if ((p.inventory[ing.itemId] || 0) < ing.qty) {
            this.send(p.ws, { type: 'toast', text: `Thiếu ${ITEMS[ing.itemId]?.name || ing.itemId}!`, tone: 'error' });
            return;
          }
        }
        p.spiritStones -= recipe.spiritStoneCost;
        for (const ing of recipe.ingredients) {
          p.inventory[ing.itemId] -= ing.qty;
          if (p.inventory[ing.itemId] <= 0) delete p.inventory[ing.itemId];
        }
        const tAlch = computeTalentSummary(p.talents);
        const isSupreme = Math.random() * 100 < tAlch.doubleCraftPct + (tAlch.craftSuccessPct >= 10 ? 5 : 0);
        const qtyOut = isSupreme ? recipe.outputQty * 2 : recipe.outputQty;
        p.inventory[recipe.outputItemId] = (p.inventory[recipe.outputItemId] || 0) + qtyOut;
        p.pillsCrafted += 1;
        this.advanceQuest(p, 'craft_pill', 1);
        this.pendingVfx.push({ id: crypto.randomUUID(), kind: 'danhoi', x: p.x, y: p.y });
        this.send(p.ws, {
          type: 'toast',
          text: isSupreme
            ? `🌟 ĐAN CỰC PHẨM! Luyện thành công ${qtyOut}x ${ITEMS[recipe.outputItemId].name}!`
            : `Luyện thành công ${qtyOut}x ${ITEMS[recipe.outputItemId].name}!`,
          tone: 'gold',
        });
        break;
      }

      case 'upgrade_gongfa': {
        const gf = GONGFA_LIST.find((g) => g.id === msg.gongfaId);
        if (!gf) return;
        const lv = p.gongfa[gf.id] || 0;
        const tGf = computeTalentSummary(p.talents);
        if (lv >= 10 && !tGf.ignoreGongfaLimit && p.realmId < 15 && p.role !== 'admin') {
          this.send(p.ws, {
            type: 'toast',
            text: 'Công pháp vượt Tầng 10 cần cảnh giới Nguyên Anh I hoặc Thiên Phú [Ngũ Hành Tạp Linh Căn / Hỗn Độn Thần Thể]!',
            tone: 'error',
          });
          return;
        }
        if (lv >= gf.maxLevel) {
          this.send(p.ws, { type: 'toast', text: 'Công pháp đã đạt tầng tối đa!', tone: 'gold' });
          return;
        }
        const cost = gf.baseCost * (lv + 1);
        if (p.spiritStones < cost) {
          this.send(p.ws, { type: 'toast', text: `Cần ${cost} Linh Thạch để lĩnh ngộ!`, tone: 'error' });
          return;
        }
        p.spiritStones -= cost;
        p.gongfa[gf.id] = lv + 1;
        this.computeStats(p, now);
        this.send(p.ws, { type: 'toast', text: `Lĩnh ngộ ${gf.name} Tầng ${lv + 1}!`, tone: 'gold' });
        break;
      }

      case 'reroll_talents': {
        const locked = Array.isArray(msg.lockedIndices)
          ? Array.from(new Set(msg.lockedIndices.filter((n): n is number => typeof n === 'number' && n >= 0 && n < 3))).slice(0, 2)
          : [];
        const cost = computeTalentRerollCost(locked.length);
        if (p.role !== 'admin' && p.spiritStones < cost) {
          this.send(p.ws, {
            type: 'toast',
            text: `Cần ${cost.toLocaleString('en-US')} Linh Thạch để tẩy luyện Thiên Phú (khóa ${locked.length} ô)!`,
            tone: 'error',
          });
          return;
        }
        if (p.role !== 'admin') p.spiritStones -= cost;
        const rolled = rollTalentSlots({
          current: p.talents || [],
          lockedIndices: locked,
          pityEpic: p.pityEpic || 0,
          pityLeg: p.pityLeg || 0,
        });
        p.talents = rolled.talents;
        p.pityEpic = rolled.pityEpic;
        p.pityLeg = rolled.pityLeg;
        this.computeStats(p, now);
        this.persistPlayer(p);
        this.pendingVfx.push({ id: crypto.randomUUID(), kind: 'dotpha', x: p.x, y: p.y });
        this.send(p.ws, { type: 'toast', text: 'Đã tẩy luyện Thiên Phú thành công!', tone: 'gold' });
        break;
      }

      case 'buy_pet': {
        const pet = PETS.find((x) => x.id === msg.petId);
        if (!pet) return;
        if (p.ownedPets.includes(pet.id)) {
          p.petId = pet.id;
          this.computeStats(p, now);
          return;
        }
        if (p.spiritStones < pet.costSpiritStones) {
          this.send(p.ws, { type: 'toast', text: `Cần ${pet.costSpiritStones} Linh Thạch để khế ước ${pet.name}!`, tone: 'error' });
          return;
        }
        p.spiritStones -= pet.costSpiritStones;
        p.ownedPets.push(pet.id);
        p.petId = pet.id;
        this.computeStats(p, now);
        this.send(p.ws, { type: 'toast', text: `Khế ước thành công Linh Thú ${pet.name}!`, tone: 'gold' });
        break;
      }

      case 'equip_pet': {
        if (msg.petId === null || p.ownedPets.includes(msg.petId)) {
          p.petId = msg.petId;
          this.computeStats(p, now);
        }
        break;
      }

      case 'claim_quest': {
        const q = QUESTS.find((x) => x.id === p.activeQuestId);
        if (!q || p.questProgress < q.targetCount) {
          this.send(p.ws, { type: 'toast', text: 'Nhiệm vụ chưa hoàn thành!', tone: 'error' });
          return;
        }
        p.spiritStones += q.rewardSpiritStones;
        p.immortalJade += q.rewardJade;
        p.tuVi = Math.min(p.maxTuVi, p.tuVi + q.rewardTuVi);
        const idx = QUESTS.findIndex((x) => x.id === q.id);
        const nextQ = QUESTS[(idx + 1) % QUESTS.length];
        p.activeQuestId = nextQ.id;
        p.questProgress = 0;
        this.send(p.ws, {
          type: 'toast',
          text: `Hoàn thành "${q.title}"! Nhận +${q.rewardSpiritStones} Linh Thạch, +${q.rewardJade} Tiên Ngọc, +${q.rewardTuVi} Tu Vi.`,
          tone: 'gold',
        });
        break;
      }

      case 'activate_tulinh_buff': {
        if (p.tuLinhBuffUntil > now) {
          this.send(p.ws, { type: 'toast', text: 'Tụ Linh Trận cá nhân đang kích hoạt!', tone: 'info' });
          return;
        }
        if (p.immortalJade < 10 && p.role !== 'admin') {
          this.send(p.ws, { type: 'toast', text: 'Cần 10 Tiên Ngọc để khai mở Tụ Linh Trận!', tone: 'error' });
          return;
        }
        if (p.role !== 'admin') p.immortalJade -= 10;
        p.tuLinhBuffUntil = now + 180000;
        this.send(p.ws, { type: 'toast', text: 'Đã kích hoạt Tụ Linh x1.3 trong 3 phút!', tone: 'gold' });
        break;
      }

      case 'chat': {
        if (p.muted) {
          this.send(p.ws, { type: 'toast', text: 'Bạn đang bị Admin cấm chat trên toàn server!', tone: 'error' });
          return;
        }
        const clean = msg.text.trim();
        if (!clean) return;
        const realm = REALMS[p.realmId];
        const ch = msg.channel === 'system' ? 'world' : msg.channel;
        const tag = p.role === 'admin' ? 'ADMIN' : realm.shortTag;
        const col = p.role === 'admin' ? '#ff5c7a' : realm.badgeColor;
        this.pushChat(ch, p.id, p.name, tag, col, clean);
        break;
      }

      case 'sect_create': {
        const name = msg.name.trim().slice(0, 24);
        if (name.length < 3) {
          this.send(p.ws, { type: 'toast', text: 'Tên Tông Môn tối thiểu 3 ký tự!', tone: 'error' });
          return;
        }
        if (p.spiritStones < 1000 && p.role !== 'admin') {
          this.send(p.ws, { type: 'toast', text: 'Cần 1,000 Linh Thạch để lập Tông Môn!', tone: 'error' });
          return;
        }
        try {
          const sectId = `sect_${crypto.randomUUID().slice(0, 8)}`;
          db.prepare('INSERT INTO sects (id, name, leader_name, level, notice, created_at) VALUES (?, ?, ?, 1, ?, ?)').run(
            sectId,
            name,
            p.name,
            `Tông môn mới thành lập bởi ${p.name}!`,
            now
          );
          if (p.role !== 'admin') p.spiritStones -= 1000;
          p.sectId = sectId;
          p.sectName = name;
          this.persistPlayer(p);
          this.broadcast({ type: 'sects_update', sects: this.getSects() });
          this.pushChat('system', 'sys', 'Hệ Thống', 'Hệ Thống', '#f5c451', `${p.name} đã khai sơn lập phái [${name}]!`);
        } catch {
          this.send(p.ws, { type: 'toast', text: 'Tên Tông Môn đã tồn tại!', tone: 'error' });
        }
        break;
      }

      case 'sect_join': {
        const sect = db.prepare('SELECT id, name FROM sects WHERE id = ?').get(msg.sectId) as { id: string; name: string } | undefined;
        if (!sect) return;
        p.sectId = sect.id;
        p.sectName = sect.name;
        this.persistPlayer(p);
        this.broadcast({ type: 'sects_update', sects: this.getSects() });
        this.send(p.ws, { type: 'toast', text: `Đã gia nhập [${sect.name}]!`, tone: 'gold' });
        break;
      }

      case 'market_list': {
        const item = ITEMS[msg.itemId];
        if (!item || msg.qty <= 0 || msg.pricePerUnit <= 0) return;
        if ((p.inventory[msg.itemId] || 0) < msg.qty) {
          this.send(p.ws, { type: 'toast', text: 'Không đủ vật phẩm trong hành trang!', tone: 'error' });
          return;
        }
        p.inventory[msg.itemId] -= msg.qty;
        if (p.inventory[msg.itemId] <= 0) delete p.inventory[msg.itemId];
        db.prepare(
          'INSERT INTO market_listings (id, seller_id, seller_name, item_id, qty, price_per_unit, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)'
        ).run(`mkt_${crypto.randomUUID().slice(0, 8)}`, p.id, p.name, msg.itemId, msg.qty, msg.pricePerUnit, now);
        this.persistPlayer(p);
        this.broadcast({ type: 'market_update', market: this.getMarketListings() });
        this.send(p.ws, { type: 'toast', text: `Đã đăng bán ${msg.qty}x ${item.name} lên Chợ Đen!`, tone: 'gold' });
        break;
      }

      case 'market_buy': {
        const listing = db.prepare('SELECT * FROM market_listings WHERE id = ?').get(msg.listingId) as any;
        if (!listing) {
          this.send(p.ws, { type: 'toast', text: 'Vật phẩm đã có đạo hữu khác mua!', tone: 'error' });
          return;
        }
        const total = listing.qty * listing.price_per_unit;
        if (listing.seller_id === p.id) {
          db.prepare('DELETE FROM market_listings WHERE id = ?').run(listing.id);
          p.inventory[listing.item_id] = (p.inventory[listing.item_id] || 0) + listing.qty;
          this.broadcast({ type: 'market_update', market: this.getMarketListings() });
          this.send(p.ws, { type: 'toast', text: 'Đã thu hồi vật phẩm về Hành Trang.', tone: 'info' });
          return;
        }
        if (p.spiritStones < total) {
          this.send(p.ws, { type: 'toast', text: `Cần ${total} Linh Thạch!`, tone: 'error' });
          return;
        }
        p.spiritStones -= total;
        p.inventory[listing.item_id] = (p.inventory[listing.item_id] || 0) + listing.qty;
        db.prepare('DELETE FROM market_listings WHERE id = ?').run(listing.id);

        const seller = this.players.get(listing.seller_id);
        if (seller) {
          seller.spiritStones += total;
          this.send(seller.ws, { type: 'toast', text: `${p.name} đã mua ${listing.qty}x ${ITEMS[listing.item_id]?.name} (+${total} Linh Thạch)!`, tone: 'gold' });
        } else {
          db.prepare('UPDATE characters SET spirit_stones = spirit_stones + ? WHERE account_id = ?').run(total, listing.seller_id);
        }

        this.persistPlayer(p);
        this.broadcast({ type: 'market_update', market: this.getMarketListings() });
        this.send(p.ws, { type: 'toast', text: `Mua thành công ${listing.qty}x ${ITEMS[listing.item_id]?.name}!`, tone: 'gold' });
        break;
      }

      case 'market_cancel': {
        const listing = db.prepare('SELECT * FROM market_listings WHERE id = ? AND seller_id = ?').get(msg.listingId, p.id) as any;
        if (!listing) return;
        db.prepare('DELETE FROM market_listings WHERE id = ?').run(listing.id);
        p.inventory[listing.item_id] = (p.inventory[listing.item_id] || 0) + listing.qty;
        this.broadcast({ type: 'market_update', market: this.getMarketListings() });
        break;
      }

      // ======================== ADMIN PRIVILEGES ========================
      case 'admin_get_accounts': {
        if (p.role !== 'admin') return;
        const recs = db
          .prepare(
            `SELECT r.id, r.hint_name as hintName, r.note, r.client_ip as clientIp, r.status,
                    r.resolved_username as resolvedUsername, r.temp_password as tempPassword, r.created_at as createdAt,
                    a.username as matchedUsername, c.name as matchedName
             FROM recovery_requests r
             LEFT JOIN accounts a ON a.id = r.matched_account_id
             LEFT JOIN characters c ON c.account_id = r.matched_account_id
             ORDER BY CASE WHEN r.status = 'pending' THEN 0 ELSE 1 END, r.created_at DESC
             LIMIT 30`
          )
          .all() as unknown as RecoveryRequestSummary[];
        this.send(p.ws, { type: 'admin_accounts', accounts: this.getAdminAccountSummaries(), recoveryRequests: recs });
        break;
      }

      case 'admin_resolve_recovery': {
        if (p.role !== 'admin') return;
        if (msg.action === 'reject') {
          db.prepare("UPDATE recovery_requests SET status = 'rejected', resolved_at = ? WHERE id = ?").run(now, msg.requestId);
          this.send(p.ws, { type: 'toast', text: 'Đã từ chối yêu cầu khôi phục.', tone: 'info' });
        } else if (msg.targetAccountId) {
          const accRow = db.prepare('SELECT id, username FROM accounts WHERE id = ?').get(msg.targetAccountId) as { id: string; username: string } | undefined;
          if (!accRow) return;
          const resetPass = String(msg.newPassword || '').trim() || `tutien${Math.floor(1000 + Math.random() * 9000)}`;
          if (resetPass.length < 4) {
            this.send(p.ws, { type: 'toast', text: 'Mật khẩu mới phải >= 4 ký tự!', tone: 'error' });
            return;
          }
          db.prepare('UPDATE accounts SET password_hash = ? WHERE id = ?').run(hashPassword(resetPass), accRow.id);
          db.prepare(
            "UPDATE recovery_requests SET status = 'approved', matched_account_id = ?, resolved_username = ?, temp_password = ?, resolved_at = ? WHERE id = ?"
          ).run(accRow.id, accRow.username, resetPass, now, msg.requestId);
          this.send(p.ws, { type: 'toast', text: `Đã cấp lại @${accRow.username} / MK: ${resetPass}`, tone: 'gold' });
        }
        const recs = db
          .prepare(
            `SELECT r.id, r.hint_name as hintName, r.note, r.client_ip as clientIp, r.status,
                    r.resolved_username as resolvedUsername, r.temp_password as tempPassword, r.created_at as createdAt,
                    a.username as matchedUsername, c.name as matchedName
             FROM recovery_requests r
             LEFT JOIN accounts a ON a.id = r.matched_account_id
             LEFT JOIN characters c ON c.account_id = r.matched_account_id
             ORDER BY CASE WHEN r.status = 'pending' THEN 0 ELSE 1 END, r.created_at DESC
             LIMIT 30`
          )
          .all() as unknown as RecoveryRequestSummary[];
        this.send(p.ws, { type: 'admin_accounts', accounts: this.getAdminAccountSummaries(), recoveryRequests: recs });
        break;
      }

      case 'admin_toggle_godmode': {
        if (p.role !== 'admin') return;
        p.godMode = !p.godMode;
        if (p.godMode) {
          p.hp = p.maxHp;
          p.mp = p.maxMp;
        }
        this.persistPlayer(p);
        this.send(p.ws, {
          type: 'toast',
          text: p.godMode ? 'ADMIN: Đã bật Kim Thân Bất Tử (Miễn nhiễm sát thương & 0 tiêu hao)!' : 'ADMIN: Đã tắt chế độ Bất Tử.',
          tone: 'gold',
        });
        break;
      }

      case 'admin_heal_all': {
        if (p.role !== 'admin') return;
        for (const op of this.players.values()) {
          op.hp = op.maxHp;
          op.mp = op.maxMp;
          this.pendingVfx.push({ id: crypto.randomUUID(), kind: 'danhoi', x: op.x, y: op.y });
        }
        this.pushChat('system', 'sys', 'Hệ Thống', 'ADMIN', '#ff5c7a', `Đạo Tổ ${p.name} đã ban ơn hồi phục toàn bộ Khí Huyết & Linh Lực cho toàn server!`);
        break;
      }

      case 'admin_broadcast': {
        if (p.role !== 'admin') return;
        const clean = msg.text.trim();
        if (!clean) return;
        this.pushChat('system', 'sys', p.name, 'THIÊN ĐẠO', '#ff5c7a', clean);
        this.broadcast({ type: 'toast', text: `[THIÊN ĐẠO] ${clean}`, tone: 'gold' });
        break;
      }

      case 'admin_send_guide': {
        if (p.role !== 'admin') return;
        const targetLive = this.players.get(msg.targetAccountId);
        if (!targetLive) {
          this.send(p.ws, { type: 'toast', text: 'Đạo hữu này hiện đang offline, không thể chèn hướng dẫn trực tiếp!', tone: 'error' });
          return;
        }
        const safeMode = msg.mode === 'custom' || msg.mode === 'step' ? msg.mode : 'full';
        const safeTitle = (msg.title || '').trim().slice(0, 72);
        const safeMessage = (msg.message || '').trim().slice(0, 500);
        if (safeMode === 'custom' && !safeMessage) {
          this.send(p.ws, { type: 'toast', text: 'Hãy nhập nội dung hướng dẫn trước khi gửi!', tone: 'error' });
          return;
        }
        this.send(targetLive.ws, {
          type: 'guide_push',
          guide: {
            mode: safeMode,
            stepIndex: typeof msg.stepIndex === 'number' ? Math.max(0, Math.min(4, Math.floor(msg.stepIndex))) : 0,
            title: safeTitle || undefined,
            message: safeMessage || undefined,
            actionModal: msg.actionModal || undefined,
            actionLabel: (msg.actionLabel || '').trim().slice(0, 36) || undefined,
            senderName: p.name,
            forcedByAdmin: true,
          },
        });
        this.send(p.ws, {
          type: 'toast',
          text: `📖 Đã chèn hướng dẫn trực tiếp vào màn hình của ${targetLive.name}!`,
          tone: 'gold',
        });
        break;
      }

      case 'admin_gift': {
        if (p.role !== 'admin') return;
        const targetLive = this.players.get(msg.targetAccountId);
        const stones = Math.max(0, Math.round(msg.spiritStones || 0));
        const jade = Math.max(0, Math.round(msg.immortalJade || 0));
        const tuVi = Math.max(0, Math.round(msg.tuVi || 0));
        const qty = Math.max(0, Math.round(msg.qty || 0));
        const item = msg.itemId ? ITEMS[msg.itemId] : undefined;

        const rewardParts: string[] = [];
        if (stones > 0) rewardParts.push(`+${stones.toLocaleString('en-US')} Linh Thạch`);
        if (jade > 0) rewardParts.push(`+${jade.toLocaleString('en-US')} Tiên Ngọc`);
        if (tuVi > 0) rewardParts.push(`+${tuVi.toLocaleString('en-US')} Tu Vi`);
        if (item && qty > 0) rewardParts.push(`+${qty}x ${item.name}`);
        if (rewardParts.length === 0) return;

        if (targetLive) {
          targetLive.spiritStones += stones;
          targetLive.immortalJade += jade;
          targetLive.tuVi = Math.min(targetLive.maxTuVi, targetLive.tuVi + tuVi);
          if (item && qty > 0) {
            targetLive.inventory[item.id] = (targetLive.inventory[item.id] || 0) + qty;
          }
          this.pendingVfx.push({ id: crypto.randomUUID(), kind: 'dotpha', x: targetLive.x, y: targetLive.y });
          this.persistPlayer(targetLive);
          this.send(targetLive.ws, { type: 'toast', text: `Nhận quà từ Admin ${p.name}: ${rewardParts.join(', ')}!`, tone: 'gold' });
          this.send(p.ws, { type: 'toast', text: `Đã tặng ${targetLive.name}: ${rewardParts.join(', ')}!`, tone: 'gold' });
        } else {
          const row = db.prepare('SELECT name, inventory_json FROM characters WHERE account_id = ?').get(msg.targetAccountId) as any;
          if (!row) {
            this.send(p.ws, { type: 'toast', text: 'Không tìm thấy đạo hữu này!', tone: 'error' });
            return;
          }
          const inv = JSON.parse(row.inventory_json || '{}');
          if (item && qty > 0) inv[item.id] = (inv[item.id] || 0) + qty;
          db.prepare('UPDATE characters SET spirit_stones = spirit_stones + ?, immortal_jade = immortal_jade + ?, tu_vi = tu_vi + ?, inventory_json = ? WHERE account_id = ?').run(
            stones,
            jade,
            tuVi,
            JSON.stringify(inv),
            msg.targetAccountId
          );
          this.send(p.ws, { type: 'toast', text: `Đã gửi quà (offline) cho ${row.name}: ${rewardParts.join(', ')}!`, tone: 'gold' });
        }
        this.send(p.ws, { type: 'admin_accounts', accounts: this.getAdminAccountSummaries() });
        break;
      }

      case 'admin_rain_gifts': {
        if (p.role !== 'admin') return;
        const stones = Math.max(0, Math.round(msg.spiritStones || 0));
        const jade = Math.max(0, Math.round(msg.immortalJade || 0));
        const qty = Math.max(0, Math.round(msg.qty || 0));
        const item = msg.itemId ? ITEMS[msg.itemId] : undefined;

        for (const op of this.players.values()) {
          op.spiritStones += stones;
          op.immortalJade += jade;
          if (item && qty > 0) op.inventory[item.id] = (op.inventory[item.id] || 0) + qty;
          this.pendingVfx.push({ id: crypto.randomUUID(), kind: 'danhoi', x: op.x, y: op.y });
          this.persistPlayer(op);
        }
        this.pushChat(
          'system',
          'sys',
          'Hệ Thống',
          'PHÚC LỢI',
          '#f5c451',
          `Admin ${p.name} ban Mưa Quà Toàn Server: +${stones} Linh Thạch, +${jade} Tiên Ngọc${item && qty > 0 ? `, +${qty}x ${item.name}` : ''}!`
        );
        this.broadcast({ type: 'toast', text: `Mưa Quà Toàn Server từ Admin ${p.name}!`, tone: 'gold' });
        break;
      }

      case 'admin_set_realm': {
        if (p.role !== 'admin') return;
        const realmId = Math.max(0, Math.min(REALMS.length - 1, Math.round(msg.realmId)));
        const targetLive = this.players.get(msg.targetAccountId);
        if (targetLive) {
          targetLive.realmId = realmId;
          targetLive.tuVi = 0;
          this.computeStats(targetLive, now);
          targetLive.hp = targetLive.maxHp;
          targetLive.mp = targetLive.maxMp;
          this.pendingVfx.push({ id: crypto.randomUUID(), kind: 'dotpha', x: targetLive.x, y: targetLive.y });
          this.persistPlayer(targetLive);
          this.send(targetLive.ws, { type: 'toast', text: `Admin đã nâng cảnh giới của bạn lên ${REALMS[realmId].name}!`, tone: 'gold' });
          this.send(p.ws, { type: 'toast', text: `Đã chỉnh ${targetLive.name} → ${REALMS[realmId].name}!`, tone: 'gold' });
        } else {
          db.prepare('UPDATE characters SET realm_id = ?, tu_vi = 0 WHERE account_id = ?').run(realmId, msg.targetAccountId);
          this.send(p.ws, { type: 'toast', text: `Đã chỉnh cảnh giới → ${REALMS[realmId].name}!`, tone: 'gold' });
        }
        this.broadcast({ type: 'leaderboard_update', leaderboard: this.getLeaderboard() });
        this.send(p.ws, { type: 'admin_accounts', accounts: this.getAdminAccountSummaries() });
        break;
      }

      case 'admin_set_player_stats': {
        if (p.role !== 'admin') return;
        const cleanBonus: AdminBonusStats | undefined = msg.adminBonus
          ? {
              hp: Math.max(-5000000, Math.min(50000000, Math.round(Number(msg.adminBonus.hp) || 0))),
              mp: Math.max(-5000000, Math.min(50000000, Math.round(Number(msg.adminBonus.mp) || 0))),
              atk: Math.max(-500000, Math.min(5000000, Math.round(Number(msg.adminBonus.atk) || 0))),
              critPct: Math.max(-50, Math.min(95, Math.round(Number(msg.adminBonus.critPct) || 0))),
              qiPct: Math.max(-90, Math.min(2000, Math.round(Number(msg.adminBonus.qiPct) || 0))),
            }
          : undefined;
        const cleanTalents = Array.isArray(msg.talents)
          ? Array.from(new Set(msg.talents.filter((z): z is TalentId => z in TALENT_MAP))).slice(0, 3)
          : undefined;
        const targetLive = this.players.get(msg.targetAccountId);
        if (targetLive) {
          if (typeof msg.spiritStones === 'number' && Number.isFinite(msg.spiritStones)) {
            targetLive.spiritStones = Math.max(0, Math.round(msg.spiritStones));
          }
          if (typeof msg.immortalJade === 'number' && Number.isFinite(msg.immortalJade)) {
            targetLive.immortalJade = Math.max(0, Math.round(msg.immortalJade));
          }
          if (typeof msg.tuVi === 'number' && Number.isFinite(msg.tuVi)) {
            targetLive.tuVi = Math.max(0, Math.min(targetLive.maxTuVi, Math.round(msg.tuVi)));
          }
          if (typeof msg.weaponLevel === 'number' && Number.isFinite(msg.weaponLevel)) {
            targetLive.weaponLevel = Math.max(0, Math.min(15, Math.round(msg.weaponLevel)));
          }
          if (typeof msg.pvpKills === 'number' && Number.isFinite(msg.pvpKills)) {
            targetLive.pvpKills = Math.max(0, Math.round(msg.pvpKills));
          }
          if (typeof msg.chaosStacks === 'number' && Number.isFinite(msg.chaosStacks)) {
            targetLive.chaosStacks = Math.max(0, Math.min(99, Math.round(msg.chaosStacks)));
          }
          if (cleanBonus) targetLive.adminBonus = cleanBonus;
          if (cleanTalents && cleanTalents.length > 0) targetLive.talents = cleanTalents;
          this.computeStats(targetLive, now);
          if (msg.healFull) {
            targetLive.hp = targetLive.maxHp;
            targetLive.mp = targetLive.maxMp;
          }
          this.pendingVfx.push({ id: crypto.randomUUID(), kind: 'dotpha', x: targetLive.x, y: targetLive.y });
          this.persistPlayer(targetLive);
          this.send(targetLive.ws, { type: 'toast', text: `👑 Admin ${p.name} vừa tuỳ chỉnh chỉ số cho bạn!`, tone: 'gold' });
          this.send(p.ws, { type: 'toast', text: `Đã cập nhật chỉ số & thiên phú cho ${targetLive.name}!`, tone: 'gold' });
        } else {
          const cur = db
            .prepare('SELECT name, spirit_stones, immortal_jade, tu_vi, weapon_level, pvp_kills, chaos_stacks, talents_json, admin_bonus_json FROM characters WHERE account_id = ?')
            .get(msg.targetAccountId) as any;
          if (cur) {
            const nStones = typeof msg.spiritStones === 'number' && Number.isFinite(msg.spiritStones) ? Math.max(0, Math.round(msg.spiritStones)) : cur.spirit_stones;
            const nJade = typeof msg.immortalJade === 'number' && Number.isFinite(msg.immortalJade) ? Math.max(0, Math.round(msg.immortalJade)) : cur.immortal_jade;
            const nTuVi = typeof msg.tuVi === 'number' && Number.isFinite(msg.tuVi) ? Math.max(0, Math.round(msg.tuVi)) : cur.tu_vi;
            const nWepLv = typeof msg.weaponLevel === 'number' && Number.isFinite(msg.weaponLevel) ? Math.max(0, Math.min(15, Math.round(msg.weaponLevel))) : cur.weapon_level || 0;
            const nKills = typeof msg.pvpKills === 'number' && Number.isFinite(msg.pvpKills) ? Math.max(0, Math.round(msg.pvpKills)) : cur.pvp_kills || 0;
            const nChaos = typeof msg.chaosStacks === 'number' && Number.isFinite(msg.chaosStacks) ? Math.max(0, Math.min(99, Math.round(msg.chaosStacks))) : cur.chaos_stacks || 0;
            const nTalentsJson = cleanTalents && cleanTalents.length > 0 ? JSON.stringify(cleanTalents) : cur.talents_json || '[]';
            const nBonusJson = cleanBonus ? JSON.stringify(cleanBonus) : cur.admin_bonus_json || '{}';
            db.prepare(
              'UPDATE characters SET spirit_stones = ?, immortal_jade = ?, tu_vi = ?, weapon_level = ?, pvp_kills = ?, chaos_stacks = ?, talents_json = ?, admin_bonus_json = ? WHERE account_id = ?'
            ).run(nStones, nJade, nTuVi, nWepLv, nKills, nChaos, nTalentsJson, nBonusJson, msg.targetAccountId);
            this.send(p.ws, { type: 'toast', text: `Đã cập nhật chỉ số (offline) cho ${cur.name}!`, tone: 'gold' });
          }
        }
        this.broadcast({ type: 'leaderboard_update', leaderboard: this.getLeaderboard() });
        this.send(p.ws, { type: 'admin_accounts', accounts: this.getAdminAccountSummaries() });
        break;
      }

      case 'admin_teleport': {
        if (p.role !== 'admin') return;
        if (msg.targetPlayerId) {
          const tp = this.players.get(msg.targetPlayerId);
          if (tp) {
            p.worldId = tp.worldId;
            p.x = tp.x + 60;
            p.y = tp.y;
            p.moveSeq += 1;
            this.send(p.ws, { type: 'force_sync', worldId: p.worldId, x: p.x, y: p.y });
            this.broadcastMove(p);
            this.send(p.ws, { type: 'toast', text: `Đã dịch chuyển tới cạnh ${tp.name}!`, tone: 'gold' });
          }
        } else {
          if (msg.worldId) p.worldId = msg.worldId;
          if (msg.x !== undefined && msg.y !== undefined) {
            p.x = msg.x;
            p.y = msg.y;
          }
          p.moveSeq += 1;
          this.send(p.ws, { type: 'force_sync', worldId: p.worldId, x: p.x, y: p.y });
          this.broadcastMove(p);
          this.send(p.ws, { type: 'toast', text: `Đã dịch chuyển!`, tone: 'gold' });
        }
        break;
      }

      case 'admin_teleport_player': {
        if (p.role !== 'admin') return;
        const tp = this.players.get(msg.targetAccountId);
        if (!tp) {
          this.send(p.ws, { type: 'toast', text: 'Người chơi này hiện đang offline!', tone: 'error' });
          return;
        }
        tp.lastTeleportAt = now;
        tp.vx = 0;
        tp.vy = 0;
        if (msg.toSelf) {
          tp.worldId = p.worldId;
          tp.x = p.x + 56;
          tp.y = p.y;
        } else {
          if (msg.worldId) tp.worldId = msg.worldId;
          if (msg.x !== undefined && msg.y !== undefined) {
            tp.x = msg.x;
            tp.y = msg.y;
          }
        }
        tp.moveSeq += 1;
        this.send(tp.ws, { type: 'force_sync', worldId: tp.worldId, x: tp.x, y: tp.y });
        this.send(tp.ws, { type: 'toast', text: `Admin ${p.name} vừa dịch chuyển bạn!`, tone: 'gold' });
        this.broadcastMove(tp);
        this.persistPlayer(tp);
        this.send(p.ws, { type: 'toast', text: `Đã dịch chuyển ${tp.name}!`, tone: 'gold' });
        this.send(p.ws, { type: 'admin_accounts', accounts: this.getAdminAccountSummaries() });
        break;
      }

      case 'admin_ban': {
        if (p.role !== 'admin' || msg.targetAccountId === p.id) return;
        const targetAcc = db.prepare('SELECT id, username, role, last_ip FROM accounts WHERE id = ?').get(msg.targetAccountId) as
          | { id: string; username: string; role: string; last_ip?: string }
          | undefined;
        if (!targetAcc) return;
        if (msg.banned && targetAcc.role === 'admin') {
          this.send(p.ws, { type: 'toast', text: 'Admin luôn miễn nhiễm với lệnh BAN!', tone: 'error' });
          return;
        }
        const reason = String(msg.reason || (msg.perma ? 'Ban vĩnh viễn (Khóa IP)' : 'Vi phạm quy tắc tông môn')).trim().slice(0, 80);
        const bannedInt = msg.banned ? 1 : 0;
        const permaInt = msg.banned && msg.perma ? 1 : 0;
        const adminSharesIp = Boolean(
          msg.banned &&
            msg.perma &&
            targetAcc.last_ip &&
            db.prepare("SELECT id FROM accounts WHERE last_ip = ? AND role = 'admin' LIMIT 1").get(targetAcc.last_ip)
        );
        db.prepare('UPDATE accounts SET banned = ?, perma_banned = ?, ban_reason = ? WHERE id = ?').run(
          bannedInt,
          permaInt,
          msg.banned ? reason : '',
          msg.targetAccountId
        );
        if (msg.banned) {
          db.prepare('DELETE FROM sessions WHERE account_id = ?').run(msg.targetAccountId);
          const kickIds = new Set<string>([msg.targetAccountId]);
          if (msg.perma && targetAcc.last_ip && !adminSharesIp) {
            db.prepare('INSERT OR REPLACE INTO banned_ips (ip, account_id, reason, created_at) VALUES (?, ?, ?, ?)').run(
              targetAcc.last_ip,
              msg.targetAccountId,
              reason,
              now
            );
            const sameIpRows = db
              .prepare("SELECT id FROM accounts WHERE last_ip = ? AND role != 'admin'")
              .all(targetAcc.last_ip) as { id: string }[];
            for (const sr of sameIpRows) {
              kickIds.add(sr.id);
              db.prepare('DELETE FROM sessions WHERE account_id = ?').run(sr.id);
            }
          }
          for (const kid of kickIds) {
            const targetLive = this.players.get(kid);
            if (targetLive) {
              this.send(targetLive.ws, {
                type: 'kicked',
                reason: msg.perma
                  ? adminSharesIp
                    ? `Tài khoản đã bị Ban Vĩnh Viễn: ${reason}`
                    : `IP / Tài khoản đã bị Ban Vĩnh Viễn: ${reason}`
                  : `Tài khoản đã bị Admin phong ấn: ${reason}`,
              });
              try {
                targetLive.ws.close(4003, 'Banned');
              } catch {
                // ignore
              }
              this.players.delete(kid);
            }
          }
          this.pushChat(
            'system',
            'sys',
            'Hệ Thống',
            msg.perma ? 'BAN VĨNH VIỄN' : 'PHONG ẤN',
            '#ff5268',
            `Admin ${p.name} đã ${msg.perma ? (adminSharesIp ? 'ban vĩnh viễn riêng tài khoản' : 'ban vĩnh viễn & khóa IP') : 'phong ấn'} tài khoản (${reason}).`
          );
          this.send(p.ws, {
            type: 'toast',
            text: msg.perma
              ? adminSharesIp
                ? '☠ Đã Ban Vĩnh Viễn riêng tài khoản (không khóa IP vì trùng IP Admin)!'
                : `☠ Đã Ban Vĩnh Viễn & Khóa IP${targetAcc.last_ip ? ` (${targetAcc.last_ip})` : ''}!`
              : 'Đã Ban tài khoản thành công!',
            tone: 'gold',
          });
        } else {
          db.prepare('DELETE FROM banned_ips WHERE account_id = ?').run(msg.targetAccountId);
          if (targetAcc.last_ip) {
            db.prepare('DELETE FROM banned_ips WHERE ip = ?').run(targetAcc.last_ip);
          }
          this.send(p.ws, { type: 'toast', text: 'Đã mở ban & gỡ khóa IP (Unban) tài khoản!', tone: 'info' });
        }
        this.broadcast({ type: 'leaderboard_update', leaderboard: this.getLeaderboard() });
        this.send(p.ws, { type: 'admin_accounts', accounts: this.getAdminAccountSummaries() });
        break;
      }

      case 'admin_set_player_stats': {
        if (p.role !== 'admin') return;
        const cleanBonus: AdminBonusStats | undefined = msg.adminBonus
          ? {
              hp: Math.max(-5000000, Math.min(50000000, Math.round(Number(msg.adminBonus.hp) || 0))),
              mp: Math.max(-5000000, Math.min(50000000, Math.round(Number(msg.adminBonus.mp) || 0))),
              atk: Math.max(-500000, Math.min(5000000, Math.round(Number(msg.adminBonus.atk) || 0))),
              critPct: Math.max(-50, Math.min(95, Math.round(Number(msg.adminBonus.critPct) || 0))),
              qiPct: Math.max(-90, Math.min(2000, Math.round(Number(msg.adminBonus.qiPct) || 0))),
            }
          : undefined;
        const cleanTalents = Array.isArray(msg.talents)
          ? Array.from(new Set(msg.talents.filter((z): z is TalentId => z in TALENT_MAP))).slice(0, 3)
          : undefined;
        const targetLive = this.players.get(msg.targetAccountId);
        if (targetLive) {
          if (typeof msg.spiritStones === 'number' && Number.isFinite(msg.spiritStones)) {
            targetLive.spiritStones = Math.max(0, Math.round(msg.spiritStones));
          }
          if (typeof msg.immortalJade === 'number' && Number.isFinite(msg.immortalJade)) {
            targetLive.immortalJade = Math.max(0, Math.round(msg.immortalJade));
          }
          if (typeof msg.tuVi === 'number' && Number.isFinite(msg.tuVi)) {
            targetLive.tuVi = Math.max(0, Math.min(targetLive.maxTuVi, Math.round(msg.tuVi)));
          }
          if (typeof msg.weaponLevel === 'number' && Number.isFinite(msg.weaponLevel)) {
            targetLive.weaponLevel = Math.max(0, Math.min(15, Math.round(msg.weaponLevel)));
          }
          if (typeof msg.pvpKills === 'number' && Number.isFinite(msg.pvpKills)) {
            targetLive.pvpKills = Math.max(0, Math.round(msg.pvpKills));
          }
          if (typeof msg.chaosStacks === 'number' && Number.isFinite(msg.chaosStacks)) {
            targetLive.chaosStacks = Math.max(0, Math.min(99, Math.round(msg.chaosStacks)));
          }
          if (cleanBonus) targetLive.adminBonus = cleanBonus;
          if (cleanTalents && cleanTalents.length > 0) targetLive.talents = cleanTalents;
          this.computeStats(targetLive, now);
          if (msg.healFull) {
            targetLive.hp = targetLive.maxHp;
            targetLive.mp = targetLive.maxMp;
          }
          this.pendingVfx.push({ id: crypto.randomUUID(), kind: 'dotpha', x: targetLive.x, y: targetLive.y });
          this.persistPlayer(targetLive);
          this.send(targetLive.ws, { type: 'toast', text: `👑 Admin ${p.name} vừa tuỳ chỉnh chỉ số cho bạn!`, tone: 'gold' });
          this.send(p.ws, { type: 'toast', text: `Đã cập nhật chỉ số & thiên phú cho ${targetLive.name}!`, tone: 'gold' });
        } else {
          const cur = db
            .prepare('SELECT name, spirit_stones, immortal_jade, tu_vi, weapon_level, pvp_kills, chaos_stacks, talents_json, admin_bonus_json FROM characters WHERE account_id = ?')
            .get(msg.targetAccountId) as any;
          if (cur) {
            const nStones = typeof msg.spiritStones === 'number' && Number.isFinite(msg.spiritStones) ? Math.max(0, Math.round(msg.spiritStones)) : cur.spirit_stones;
            const nJade = typeof msg.immortalJade === 'number' && Number.isFinite(msg.immortalJade) ? Math.max(0, Math.round(msg.immortalJade)) : cur.immortal_jade;
            const nTuVi = typeof msg.tuVi === 'number' && Number.isFinite(msg.tuVi) ? Math.max(0, Math.round(msg.tuVi)) : cur.tu_vi;
            const nWepLv = typeof msg.weaponLevel === 'number' && Number.isFinite(msg.weaponLevel) ? Math.max(0, Math.min(15, Math.round(msg.weaponLevel))) : cur.weapon_level || 0;
            const nKills = typeof msg.pvpKills === 'number' && Number.isFinite(msg.pvpKills) ? Math.max(0, Math.round(msg.pvpKills)) : cur.pvp_kills || 0;
            const nChaos = typeof msg.chaosStacks === 'number' && Number.isFinite(msg.chaosStacks) ? Math.max(0, Math.min(99, Math.round(msg.chaosStacks))) : cur.chaos_stacks || 0;
            const nTalentsJson = cleanTalents && cleanTalents.length > 0 ? JSON.stringify(cleanTalents) : cur.talents_json || '[]';
            const nBonusJson = cleanBonus ? JSON.stringify(cleanBonus) : cur.admin_bonus_json || '{}';
            db.prepare(
              'UPDATE characters SET spirit_stones = ?, immortal_jade = ?, tu_vi = ?, weapon_level = ?, pvp_kills = ?, chaos_stacks = ?, talents_json = ?, admin_bonus_json = ? WHERE account_id = ?'
            ).run(nStones, nJade, nTuVi, nWepLv, nKills, nChaos, nTalentsJson, nBonusJson, msg.targetAccountId);
            this.send(p.ws, { type: 'toast', text: `Đã cập nhật chỉ số (offline) cho ${cur.name}!`, tone: 'gold' });
          }
        }
        this.broadcast({ type: 'leaderboard_update', leaderboard: this.getLeaderboard() });
        this.send(p.ws, { type: 'admin_accounts', accounts: this.getAdminAccountSummaries() });
        break;
      }

      case 'admin_kick': {
        if (p.role !== 'admin' || msg.targetAccountId === p.id) return;
        const targetLive = this.players.get(msg.targetAccountId);
        if (!targetLive) return;
        const reason = String(msg.reason || 'Bị Admin mời ra khỏi Sơn Môn').trim().slice(0, 80);
        this.send(targetLive.ws, { type: 'kicked', reason });
        try {
          targetLive.ws.close(4001, 'Kicked');
        } catch {
          // ignore
        }
        this.players.delete(msg.targetAccountId);
        this.send(p.ws, { type: 'toast', text: `Đã kick ${targetLive.name}!`, tone: 'gold' });
        this.send(p.ws, { type: 'admin_accounts', accounts: this.getAdminAccountSummaries() });
        break;
      }

      case 'admin_mute': {
        if (p.role !== 'admin' || msg.targetAccountId === p.id) return;
        db.prepare('UPDATE accounts SET muted = ? WHERE id = ?').run(msg.muted ? 1 : 0, msg.targetAccountId);
        const targetLive = this.players.get(msg.targetAccountId);
        if (targetLive) {
          targetLive.muted = msg.muted;
          this.send(targetLive.ws, {
            type: 'toast',
            text: msg.muted ? 'Bạn đã bị Admin cấm chat!' : 'Admin đã mở khóa chat cho bạn!',
            tone: msg.muted ? 'error' : 'gold',
          });
        }
        this.send(p.ws, { type: 'toast', text: msg.muted ? 'Đã cấm chat tài khoản này.' : 'Đã mở chat.', tone: 'gold' });
        this.send(p.ws, { type: 'admin_accounts', accounts: this.getAdminAccountSummaries() });
        break;
      }

      case 'admin_grant_pet': {
        if (p.role !== 'admin') return;
        const pet = PETS.find((x) => x.id === msg.petId);
        if (!pet) return;
        const targetLive = this.players.get(msg.targetAccountId);
        if (targetLive) {
          if (!targetLive.ownedPets.includes(pet.id)) targetLive.ownedPets.push(pet.id);
          targetLive.petId = pet.id;
          this.computeStats(targetLive, now);
          this.persistPlayer(targetLive);
          this.send(targetLive.ws, { type: 'toast', text: `Admin ${p.name} ban tặng Linh Thú ${pet.name}!`, tone: 'gold' });
          this.send(p.ws, { type: 'toast', text: `Đã tặng ${pet.name} cho ${targetLive.name}!`, tone: 'gold' });
        } else {
          const row = db.prepare('SELECT owned_pets_json FROM characters WHERE account_id = ?').get(msg.targetAccountId) as any;
          if (row) {
            const pets = JSON.parse(row.owned_pets_json || '[]') as ('crane' | 'fox')[];
            if (!pets.includes(pet.id)) pets.push(pet.id);
            db.prepare('UPDATE characters SET owned_pets_json = ?, pet_id = ? WHERE account_id = ?').run(JSON.stringify(pets), pet.id, msg.targetAccountId);
            this.send(p.ws, { type: 'toast', text: `Đã tặng ${pet.name} (offline)!`, tone: 'gold' });
          }
        }
        break;
      }

      case 'admin_grant_skin': {
        if (p.role !== 'admin') return;
        const skin = SKINS.find((s) => s.id === msg.skinId);
        if (!skin) return;
        const targetLive = this.players.get(msg.targetAccountId);
        if (targetLive) {
          const set = new Set<SkinId>(targetLive.unlockedSkins || []);
          if (msg.grant) {
            set.add(skin.id);
            if (msg.equipNow !== false) {
              targetLive.skinId = skin.id;
              if (skin.signatureWeaponId) {
                targetLive.weaponId = skin.signatureWeaponId;
                targetLive.cooldowns = {};
                targetLive.comboCount = 0;
              }
            }
          } else {
            set.delete(skin.id);
            if (targetLive.skinId === skin.id && targetLive.role !== 'admin') targetLive.skinId = 'male_thanhvan';
            if (targetLive.role !== 'admin' && WEAPON_MAP[targetLive.weaponId]?.requiredSkinId === skin.id) {
              targetLive.weaponId = 'kiem';
              targetLive.cooldowns = {};
              targetLive.comboCount = 0;
            }
          }
          targetLive.unlockedSkins = Array.from(set);
          this.persistPlayer(targetLive);
          if (msg.grant) {
            const sigDef = skin.signatureWeaponId ? WEAPON_MAP[skin.signatureWeaponId] : undefined;
            this.pendingVfx.push({ id: crypto.randomUUID(), kind: 'dotpha', x: targetLive.x, y: targetLive.y, casterSkinId: skin.id });
            this.send(targetLive.ws, { type: 'toast', text: `👑 Admin ${p.name} đã ban tặng Skin Đặc Biệt: ${skin.label}${sigDef ? ` & Vũ khí ${sigDef.weaponLabel}` : ''}!`, tone: 'gold' });
            this.pushChat('system', 'sys', 'Hệ Thống', 'BAN SKIN', skin.accent, `Đạo Tổ ${p.name} đã ban tặng ngoại hình đặc biệt [${skin.label}]${sigDef ? ` cùng binh khí [${sigDef.weaponLabel}]` : ''} cho ${targetLive.name}!`);
            this.send(p.ws, { type: 'toast', text: `Đã ban skin ${skin.label} cho ${targetLive.name}!`, tone: 'gold' });
          } else {
            this.send(targetLive.ws, { type: 'toast', text: `Admin đã thu hồi skin ${skin.label} và vũ khí độc quyền liên quan.`, tone: 'info' });
            this.send(p.ws, { type: 'toast', text: `Đã thu hồi skin ${skin.label} của ${targetLive.name}.`, tone: 'info' });
          }
        } else {
          const row = db.prepare('SELECT name, skin_id, weapon_id, unlocked_skins_json FROM characters WHERE account_id = ?').get(msg.targetAccountId) as any;
          if (row) {
            let arr: SkinId[] = [];
            try { arr = JSON.parse(row.unlocked_skins_json || '[]'); } catch { arr = []; }
            const set = new Set<SkinId>(arr);
            let nextSkinId = row.skin_id;
            let nextWeaponId = row.weapon_id || 'kiem';
            if (msg.grant) {
              set.add(skin.id);
              if (msg.equipNow !== false) {
                nextSkinId = skin.id;
                if (skin.signatureWeaponId) nextWeaponId = skin.signatureWeaponId;
              }
            } else {
              set.delete(skin.id);
              if (nextSkinId === skin.id) nextSkinId = 'male_thanhvan';
              if (WEAPON_MAP[nextWeaponId as WeaponId]?.requiredSkinId === skin.id) {
                nextWeaponId = 'kiem';
              }
            }
            db.prepare('UPDATE characters SET unlocked_skins_json = ?, skin_id = ?, weapon_id = ? WHERE account_id = ?').run(
              JSON.stringify(Array.from(set)),
              nextSkinId,
              nextWeaponId,
              msg.targetAccountId
            );
            this.send(p.ws, {
              type: 'toast',
              text: msg.grant ? `Đã ban skin ${skin.label} cho ${row.name} (offline)!` : `Đã thu hồi skin ${skin.label} (offline)!`,
              tone: 'gold',
            });
          }
        }
        this.send(p.ws, { type: 'admin_accounts', accounts: this.getAdminAccountSummaries() });
        break;
      }

      case 'admin_spawn_event': {
        if (p.role !== 'admin') return;
        if (msg.eventType === 'treasure') {
          for (let i = 0; i < 3; i++) {
            const eid = `evt_treasure_${Date.now()}_${i}`;
            const ox = p.x + (i - 1) * 95;
            const oy = p.y + 45;
            this.entities.push({
              id: eid,
              worldId: p.worldId,
              kind: 'treasure',
              name: 'Thiên Địa Bảo Rương',
              zoneId: getZoneAtPoint(ox, oy, p.worldId).id,
              x: ox,
              y: oy,
              hp: 1,
              maxHp: 1,
              respawnAt: 0,
              hitFlashUntil: 0,
            });
          }
          this.pushChat('system', 'sys', 'Hệ Thống', 'KỲ NGỘ', '#f5c451', `Admin ${p.name} vừa rải Thiên Địa Bảo Rương tại ${getZoneAtPoint(p.x, p.y, p.worldId).name}!`);
          this.broadcast({ type: 'toast', text: 'KỲ NGỘ: Thiên Địa Bảo Rương đã xuất hiện!', tone: 'gold' });
        } else {
          this.entities.push({
            id: `evt_boss_${Date.now()}`,
            worldId: p.worldId,
            kind: 'demon_beast',
            name: 'Thiên Ngoại Yêu Vương',
            zoneId: getZoneAtPoint(p.x, p.y, p.worldId).id,
            x: p.x + 80,
            y: p.y + 30,
            hp: 18000,
            maxHp: 18000,
            respawnAt: 0,
            hitFlashUntil: 0,
          });
          this.pushChat('system', 'sys', 'Hệ Thống', 'BOSS', '#ff5268', `Thiên Ngoại Yêu Vương vừa giáng lâm tại ${getZoneAtPoint(p.x, p.y, p.worldId).name}!`);
          this.broadcast({ type: 'toast', text: 'CẢNH BÁO: Thiên Ngoại Yêu Vương giáng lâm!', tone: 'error' });
        }
        break;
      }
    }
  }

  private buildCombatContext(p: OnlinePlayer, now: number): {
    actor: CombatActor;
    enemies: CombatTarget[];
    entities: CombatTarget[];
    allies: CombatTarget[];
    cb: CombatCallbacks;
  } {
    const actor: CombatActor = {
      id: p.id,
      name: p.name,
      skinId: p.skinId,
      weaponId: p.weaponId,
      worldId: p.worldId,
      x: p.x,
      y: p.y,
      facing: p.facing,
      flying: p.flying,
      godMode: p.godMode,
      mp: p.mp,
      maxMp: p.maxMp,
      hp: p.hp,
      maxHp: p.maxHp,
      atk: this.getEffectiveAtk(p),
      sectId: p.sectId,
      shieldUntil: p.shieldUntil,
      cooldowns: p.cooldowns,
      comboCount: p.comboCount,
    };
    const enemies: CombatTarget[] = [];
    const allies: CombatTarget[] = [];
    if (p.worldId !== 'trial') {
      for (const op of this.players.values()) {
        if (op.id !== p.id && op.worldId === p.worldId) {
          const tgt = { id: op.id, worldId: op.worldId, x: op.x, y: op.y, godMode: op.godMode, sectId: op.sectId };
          enemies.push(tgt);
          allies.push(tgt);
        }
      }
    }
    const entities: CombatTarget[] = this.entities
      .filter((e) => {
        if (e.worldId !== p.worldId || e.respawnAt > now) return false;
        if (p.worldId === 'trial') return e.kind === 'trial_boss' && e.ownerId === p.id;
        return e.kind === 'dummy' || e.kind === 'demon_beast';
      })
      .map((e) => ({ id: e.id, worldId: e.worldId, x: e.x, y: e.y }));

    const cb: CombatCallbacks = {
      damagePlayer: (tid, amount, crit) => {
        const victim = this.players.get(tid);
        if (victim) this.damagePlayer(p, victim, amount, crit, now);
      },
      damageEntity: (eid, amount, crit) => {
        const ent = this.entities.find((e) => e.id === eid);
        if (ent) this.damageEntity(p, ent, amount, crit, now);
      },
      healSelf: (hpD, mpD) => {
        p.hp = Math.min(p.maxHp, p.hp + hpD);
        p.mp = Math.min(p.maxMp, p.mp + mpD);
      },
      healAlly: (tid, hpD) => {
        const ally = this.players.get(tid);
        if (!ally) return;
        ally.hp = Math.min(ally.maxHp, ally.hp + hpD);
        this.pendingTexts.push({ id: crypto.randomUUID(), x: ally.x, y: ally.y - 36, text: `+${hpD} KH`, color: '#9effd8', kind: 'heal' });
      },
      moveActor: (tid, nx, ny) => {
        const tgt = tid === p.id ? p : this.players.get(tid);
        if (tgt) {
          tgt.x = nx;
          tgt.y = ny;
        }
      },
      setShieldUntil: (u) => {
        p.shieldUntil = u;
      },
      setCastAnimUntil: (u) => {
        p.castAnimUntil = u;
      },
      spendMp: (amt) => {
        p.mp = Math.max(0, p.mp - amt);
      },
      pushVfx: (v) =>
        this.pendingVfx.push({
          ...v,
          worldId: v.worldId ?? p.worldId,
          ownerId: v.ownerId ?? (p.worldId === 'trial' ? p.id : undefined),
        }),
      pushText: (t) =>
        this.pendingTexts.push({
          ...t,
          worldId: t.worldId ?? p.worldId,
          ownerId: t.ownerId ?? (p.worldId === 'trial' ? p.id : undefined),
        }),
      toast: (text, tone) => this.send(p.ws, { type: 'toast', text, tone }),
    };

    return { actor, enemies, entities, allies, cb };
  }

  private runBasicAttack(p: OnlinePlayer, aimAngle?: number, now = Date.now()) {
    const ctx = this.buildCombatContext(p, now);
    executeBasicAttack(ctx.actor, ctx.enemies, ctx.entities, ctx.cb, aimAngle, now);
    p.comboCount = ctx.actor.comboCount || 0;
  }

  private runInkAttack(p: OnlinePlayer, points: { x: number; y: number }[], color: string, now = Date.now()) {
    const ctx = this.buildCombatContext(p, now);
    executeInkStrokeAttack(ctx.actor, points, color, ctx.enemies, ctx.entities, ctx.cb, now);
  }

  private handleCastSkill(p: OnlinePlayer, skillId: string, targetX?: number, targetY?: number, aimAngle?: number, now = Date.now()) {
    const ctx = this.buildCombatContext(p, now);
    executeWeaponSkill(ctx.actor, skillId, ctx.enemies, ctx.entities, ctx.allies, ctx.cb, targetX, targetY, aimAngle, now);
  }

  private findNearestHostile(x: number, y: number, worldId: WorldId, maxRange: number, ownerId?: string): WorldEntityState | null {
    const now = Date.now();
    let best: WorldEntityState | null = null;
    let bestD = maxRange * maxRange;
    for (const e of this.entities) {
      if (e.worldId !== worldId || e.respawnAt > now) continue;
      if (worldId === 'trial') {
        if (e.kind !== 'trial_boss' || e.ownerId !== ownerId) continue;
      } else if (e.kind !== 'dummy' && e.kind !== 'demon_beast') {
        continue;
      }
      const d = (e.x - x) ** 2 + (e.y - y) ** 2;
      if (d < bestD) {
        bestD = d;
        best = e;
      }
    }
    return best;
  }

  private damagePlayer(attacker: OnlinePlayer, victim: OnlinePlayer, amount: number, isCrit: boolean, now: number) {
    if (victim.godMode) {
      this.pendingTexts.push({ id: crypto.randomUUID(), x: victim.x, y: victim.y - 38, text: 'MIỄN NHIỄM', color: '#f5c451', kind: 'system' });
      return;
    }
    const reduced = victim.shieldUntil > now ? Math.round(amount * 0.5) : amount;
    victim.hp = Math.max(0, victim.hp - reduced);
    this.pendingTexts.push({
      id: crypto.randomUUID(),
      x: victim.x + (Math.random() * 20 - 10),
      y: victim.y - 36,
      text: `-${reduced.toLocaleString('en-US')}`,
      color: isCrit ? '#ffbe55' : '#ff5268',
      kind: isCrit ? 'crit' : 'dmg',
    });

    if (victim.hp === 0) {
      victim.hp = victim.maxHp;
      victim.mp = victim.maxMp;
      victim.x = PVP_SPAWN.x;
      victim.y = PVP_SPAWN.y;
      victim.moveSeq += 1;
      this.send(victim.ws, { type: 'force_sync', worldId: victim.worldId, x: victim.x, y: victim.y });
      this.broadcastMove(victim);
      attacker.pvpKills += 1;
      attacker.spiritStones += 250;
      const pvpTuVi = Math.max(180, Math.round(attacker.maxTuVi * 0.04));
      attacker.tuVi = Math.min(attacker.maxTuVi, attacker.tuVi + pvpTuVi);
      this.persistPlayer(attacker);
      this.persistPlayer(victim);
      this.send(victim.ws, { type: 'toast', text: `Bạn đã bị ${attacker.name} đánh bại tại Đấu Trường PvP!`, tone: 'error' });
      this.send(attacker.ws, { type: 'toast', text: `Đánh bại ${victim.name}! +250 Linh Thạch, +${pvpTuVi.toLocaleString('en-US')} Tu Vi`, tone: 'gold' });
      this.pushChat('system', 'sys', 'Đấu Trường', 'PVP', '#ff5268', `${attacker.name} vừa đánh bại ${victim.name} tại Đấu Trường PvP!`);
      this.broadcast({ type: 'leaderboard_update', leaderboard: this.getLeaderboard() });
    }
  }

  private damageEntity(p: OnlinePlayer, ent: WorldEntityState, amount: number, isCrit: boolean, now: number) {
    const hasCounter = (p.counterBuffUntil || 0) > now;
    const finalAmt = hasCounter ? Math.round(amount * 1.35) : amount;
    ent.hp = Math.max(0, ent.hp - finalAmt);
    ent.hitFlashUntil = now + 220;
    this.pendingTexts.push({
      id: crypto.randomUUID(),
      worldId: ent.worldId,
      ownerId: ent.ownerId,
      x: ent.x + (Math.random() * 24 - 12),
      y: ent.y - 34,
      text: hasCounter ? `-${finalAmt.toLocaleString('en-US')} PHẢN KÍCH!` : `-${finalAmt.toLocaleString('en-US')}`,
      color: hasCounter ? '#72ffe0' : isCrit ? '#ffbe55' : '#ff6b7a',
      kind: isCrit || hasCounter ? 'crit' : 'dmg',
    });
    if (ent.hp > 0 && (ent.kind === 'demon_beast' || ent.kind === 'trial_boss')) {
      const ai = this.getEntityAi(ent, now);
      ai.aggroTargetId = p.id;
      ai.aggroUntil = now + 14000;
      ent.aggro = true;
      if (ent.kind === 'trial_boss' && !ent.enraged && ent.hp <= ent.maxHp * 0.5) {
        ent.enraged = true;
        this.pendingVfx.push({
          id: crypto.randomUUID(),
          worldId: 'trial',
          ownerId: p.id,
          kind: 'thien_kiep',
          x: ent.x,
          y: ent.y,
          color: '#ff4260',
          radius: 220,
        });
        this.pendingTexts.push({
          id: crypto.randomUUID(),
          worldId: 'trial',
          ownerId: p.id,
          x: ent.x,
          y: ent.y - 72,
          text: '🔥 BOSS CUỒNG NỘ (GIAI ĐOẠN 2)!',
          color: '#ff5277',
          kind: 'system',
        });
        this.send(p.ws, {
          type: 'toast',
          text: `🔥 [${ent.name}] tiến vào CUỒNG NỘ! Hãy né vòng cảnh báo đỏ để Phản Kích (+35% Công)!`,
          tone: 'error',
        });
      }
    }

    if (ent.hp === 0) {
      if (ent.kind === 'trial_boss') {
        this.clearPlayerTrialBoss(p.id);
        const realm = REALMS[p.realmId];
        const nextRealm = REALMS[Math.min(REALMS.length - 1, p.realmId + 1)];
        if (realm && p.realmId < REALMS.length - 1) {
          const reqItemId = realm.breakthroughItemId;
          const reqQty = realm.breakthroughItemQty || 1;
          if (reqItemId && p.role !== 'admin') {
            const owned = p.inventory[reqItemId] || 0;
            if (owned >= reqQty) {
              p.inventory[reqItemId] = owned - reqQty;
              if (p.inventory[reqItemId] <= 0) delete p.inventory[reqItemId];
            }
          }
          const tBrk = computeTalentSummary(p.talents, { chaosStacks: p.chaosStacks });
          p.tribulationBuffUntil = 0;
          p.deviationKind = 'none';
          p.deviationUntil = 0;
          p.realmId += 1;
          p.tuVi = 0;
          if (tBrk.hasAbsorbTribulation) {
            p.chaosStacks = (p.chaosStacks || 0) + 1;
          }
          p.spiritStones += 400 + p.realmId * 180;
          p.beastsKilled += 1;
          this.computeStats(p, now);
          p.hp = p.maxHp;
          p.mp = p.maxMp;
          p.breakthroughAnimUntil = now + 1800;
          this.leaveBreakthroughTrial(p, now, 'victory');
          this.pendingVfx.push({
            id: crypto.randomUUID(),
            kind: 'thien_kiep',
            x: p.x,
            y: p.y,
            color: realm.isMajorBreakthrough ? '#b876ff' : '#ffd56b',
            radius: 260,
          });
          this.pendingVfx.push({ id: crypto.randomUUID(), kind: 'dotpha', x: p.x, y: p.y });
          this.pendingTexts.push({
            id: crypto.randomUUID(),
            x: p.x,
            y: p.y - 48,
            text: `TRẢM BOSS · ĐỘT PHÁ ${nextRealm.name.toUpperCase()}!`,
            color: '#f5c451',
            kind: 'system',
          });
          this.send(p.ws, {
            type: 'toast',
            text: `⚔ Trảm thành công [${ent.name}]! Tấn thăng ${nextRealm.name} (+${400 + p.realmId * 180} Linh Thạch)!`,
            tone: 'gold',
          });
          this.pushChat(
            'system',
            'sys',
            'Thiên Kiếp',
            'TRẢM BOSS',
            '#f5c451',
            `⚡ ${p.name} đã trảm [${ent.name}] tại Thiên Kiếp Độ Phá Đài, đột phá thành công lên ${nextRealm.name}!`
          );
          this.broadcast({ type: 'leaderboard_update', leaderboard: this.getLeaderboard() });
          this.persistPlayer(p);
        } else {
          this.leaveBreakthroughTrial(p, now, 'victory');
        }
        return;
      }
      if (ent.id.startsWith('evt_')) {
        this.entities = this.entities.filter((e) => e.id !== ent.id);
        p.spiritStones += 1500;
        p.immortalJade += 75;
        const evtTuVi = Math.max(500, Math.round(p.maxTuVi * 0.14));
        p.tuVi = Math.min(p.maxTuVi, p.tuVi + evtTuVi);
        this.pushChat('system', 'sys', 'Hệ Thống', 'CHIẾN TÍCH', '#f5c451', `${p.name} đã tiêu diệt ${ent.name}!`);
      } else {
        ent.respawnAt = now + (ent.kind === 'dummy' ? 5000 : 12000);
      }
      const isBoss = ent.maxHp >= 100000;
      const isAncientBoss = ent.maxHp >= 500000;
      const stones = ent.kind === 'dummy' ? 65 : isAncientBoss ? 1400 : isBoss ? 680 : 240;
      const tuVi =
        ent.kind === 'dummy'
          ? Math.max(45, Math.min(12000, Math.round(p.maxTuVi * 0.015)))
          : isAncientBoss
          ? Math.max(700, Math.round(p.maxTuVi * 0.12))
          : isBoss
          ? Math.max(360, Math.round(p.maxTuVi * 0.08))
          : Math.max(120, Math.round(p.maxTuVi * 0.035));
      p.spiritStones += stones;
      p.tuVi = Math.min(p.maxTuVi, p.tuVi + tuVi);
      if (ent.kind === 'demon_beast') {
        p.beastsKilled += 1;
        p.inventory['huyen_hoa_thao'] = (p.inventory['huyen_hoa_thao'] || 0) + (isAncientBoss ? 3 : 1);
        const yeuDanDrop = isAncientBoss ? 6 : isBoss ? 3 : 1;
        p.inventory['yeu_dan'] = (p.inventory['yeu_dan'] || 0) + yeuDanDrop;
        let bonusNote = `+${yeuDanDrop} Yêu Đan`;
        if (isBoss) {
          if (Math.random() <= 0.4) {
            p.inventory['ho_kiep_dan'] = (p.inventory['ho_kiep_dan'] || 0) + 1;
            bonusNote += ' +1 Hộ Kiếp Đan';
          }
          if (Math.random() <= 0.35) {
            p.inventory['ket_kim_dan'] = (p.inventory['ket_kim_dan'] || 0) + 1;
            bonusNote += ' +1 Kết Kim Đan';
          }
        } else if (Math.random() <= 0.16) {
          p.inventory['truc_co_dan'] = (p.inventory['truc_co_dan'] || 0) + 1;
          bonusNote += ' +1 Trúc Cơ Đan';
        }
        this.advanceQuest(p, 'kill_beast', 1);
        this.send(p.ws, { type: 'toast', text: `Hạ ${ent.name}! Nhận ${bonusNote}`, tone: 'gold' });
      } else {
        this.advanceQuest(p, 'kill_dummy', 1);
      }
      this.pendingTexts.push({
        id: crypto.randomUUID(),
        x: ent.x,
        y: ent.y - 56,
        text: `+${tuVi} Tu Vi  +${stones} Linh Thạch`,
        color: '#58e396',
        kind: 'qi',
      });
    }
  }

  private tick() {
    const now = Date.now();

    for (const ent of this.entities) {
      if (ent.respawnAt > 0 && now >= ent.respawnAt) {
        ent.respawnAt = 0;
        ent.hp = ent.maxHp;
      }
    }

    for (const p of this.players.values()) {
      this.computeStats(p, now);

      const moving = Math.hypot(p.vx, p.vy) > 5;
      if (p.breakthroughAnimUntil > now) {
        p.anim = 'breakthrough';
      } else if (p.castAnimUntil > now) {
        p.anim = 'cast';
      } else if (p.flying) {
        p.anim = 'ngukiem';
      } else if (moving) {
        p.anim = 'walk';
      } else if (p.meditating || p.autoCultivate) {
        p.anim = 'meditate';
      } else {
        p.anim = 'idle';
      }

      if (now - p.lastQiGrantAt >= 1000) {
        p.lastQiGrantAt = now;
        const westHealing = p.worldId === 'pvp' && p.x <= 850 && p.y >= 920 && p.y <= 1160;
        const healFactor = westHealing ? 0.08 : 0.01;
        if (p.deviationKind === 'tau_hoa' && (p.deviationUntil || 0) > now && !p.godMode && Math.floor(now / 1000) % 3 === 0) {
          const burn = Math.max(12, Math.round(p.maxHp * 0.04));
          p.hp = Math.max(Math.round(p.maxHp * 0.15), p.hp - burn);
          this.pendingTexts.push({ id: crypto.randomUUID(), x: p.x, y: p.y - 46, text: `-${burn} Tẩu Hỏa`, color: '#ff385c', kind: 'dmg' });
        } else {
          p.hp = Math.min(p.maxHp, p.hp + Math.max(5, Math.round(p.maxHp * healFactor)));
        }
        p.mp = Math.min(p.maxMp, p.mp + Math.max(5, Math.round(p.maxMp * (westHealing ? 0.1 : 0.03))));

        if (p.meditating || p.autoCultivate) {
          const gained = Math.max(1, Math.round(p.qiPerSec * p.qiMultiplier));
          p.tuVi = Math.min(p.maxTuVi, p.tuVi + gained);
          if (p.worldId === 'sect' && getZoneAtPoint(p.x, p.y, 'sect').id === 'dai-dien') {
            this.advanceQuest(p, 'meditate', 1);
          }
          if (Math.floor(now / 1000) % 2 === 0) {
            this.pendingTexts.push({
              id: crypto.randomUUID(),
              x: p.x,
              y: p.y - 44,
              text: `+${gained} Linh Khí`,
              color: '#58e396',
              kind: 'qi',
            });
          }
        }
      }

      if (p.autoCultivate && !moving && now - p.lastAutoAttackAt >= 2600) {
        const near = this.findNearestHostile(p.x, p.y, p.worldId, 360, p.id);
        if (near) {
          p.lastAutoAttackAt = now;
          if ((p.cooldowns['s2'] || 0) <= now && p.mp >= 90) {
            this.handleCastSkill(p, 's2', near.x, near.y, undefined, now);
          } else {
            this.runBasicAttack(p, Math.atan2(near.y - p.y, near.x - p.x), now);
          }
        }
      }

      if (now - p.lastSavedAt >= 10000) {
        p.lastSavedAt = now;
        this.persistPlayer(p);
      }
    }

    for (const ent of this.entities) {
      if ((ent.kind !== 'demon_beast' && ent.kind !== 'trial_boss') || ent.respawnAt > now || ent.hp <= 0) continue;
      const ai = this.getEntityAi(ent, now);
      const isTrialBoss = ent.kind === 'trial_boss';
      const isWorldBoss = !isTrialBoss && ent.maxHp >= 15000;

      if (ai.telegraph && now >= ai.telegraph.hitAt) {
        const tg = ai.telegraph;
        ai.telegraph = undefined;
        const tgt = this.players.get(tg.targetId);
        this.pendingVfx.push({
          id: crypto.randomUUID(),
          worldId: ent.worldId,
          ownerId: ent.ownerId,
          kind: tg.isBoss ? 'loiphap' : 'dao_cleave',
          x: tg.x,
          y: tg.y,
          color: tg.color,
          radius: tg.radius,
        });
        if (tgt && tgt.worldId === ent.worldId) {
          const dTgt = Math.hypot(tgt.x - tg.x, tgt.y - tg.y);
          if (dTgt <= tg.radius + 14) {
            if (!tgt.godMode) {
              const tDef = computeTalentSummary(tgt.talents);
              let raw = Math.max(55, Math.round(tgt.maxHp * (isTrialBoss ? (ent.enraged ? 0.24 : 0.2) : isWorldBoss ? 0.2 : 0.15)));
              if (tgt.tribulationBuffUntil > now) raw = Math.round(raw * 0.65);
              if (tDef.defPct > 0) raw = Math.round(raw * (1 - Math.min(0.35, tDef.defPct / 180)));
              const finalDmg = Math.max(20, tgt.shieldUntil > now ? Math.round(raw * 0.45) : raw);
              tgt.hp = Math.max(0, tgt.hp - finalDmg);
              this.pendingTexts.push({
                id: crypto.randomUUID(),
                worldId: tgt.worldId,
                ownerId: isTrialBoss ? tgt.id : undefined,
                x: tgt.x,
                y: tgt.y - 46,
                text: `-${finalDmg} Trọng Kích!`,
                color: '#ff385c',
                kind: 'crit',
              });
              if (tgt.hp <= 0) {
                if (isTrialBoss) {
                  this.leaveBreakthroughTrial(tgt, now, 'defeat');
                } else {
                  tgt.hp = Math.max(120, Math.round(tgt.maxHp * 0.4));
                  tgt.mp = Math.round(tgt.maxMp * 0.6);
                  tgt.x = 1920;
                  tgt.y = 1270;
                  tgt.vx = 0;
                  tgt.vy = 0;
                  this.send(tgt.ws, { type: 'force_sync', x: tgt.x, y: tgt.y, worldId: tgt.worldId });
                  this.send(tgt.ws, { type: 'toast', text: `Trúng trọng kích từ ${ent.name}! Đã truyền tống về Đại Điện dưỡng thương.`, tone: 'error' });
                }
              }
            }
          } else if (dTgt <= tg.radius + 270) {
            tgt.counterBuffUntil = now + 4500;
            const mpGain = Math.max(18, Math.round(tgt.maxMp * 0.22));
            tgt.mp = Math.min(tgt.maxMp, tgt.mp + mpGain);
            this.pendingVfx.push({
              id: crypto.randomUUID(),
              worldId: tgt.worldId,
              ownerId: isTrialBoss ? tgt.id : undefined,
              kind: 'hothe',
              x: tgt.x,
              y: tgt.y,
              color: '#72ffe0',
              radius: 85,
            });
            this.pendingTexts.push({
              id: crypto.randomUUID(),
              worldId: tgt.worldId,
              ownerId: isTrialBoss ? tgt.id : undefined,
              x: tgt.x,
              y: tgt.y - 54,
              text: '✨ NÉ HOÀN HẢO! +35% PHẢN KÍCH',
              color: '#72ffe0',
              kind: 'system',
            });
          }
        }
      }

      let tgt: OnlinePlayer | undefined;
      if (isTrialBoss) {
        const owner = ent.ownerId ? this.players.get(ent.ownerId) : undefined;
        if (owner && owner.worldId === 'trial') tgt = owner;
      } else {
        if (ai.aggroTargetId && now < ai.aggroUntil) {
          const cand = this.players.get(ai.aggroTargetId);
          if (cand && cand.worldId === ent.worldId && Math.hypot(cand.x - ai.homeX, cand.y - ai.homeY) <= 440) {
            tgt = cand;
          }
        }
        if (!tgt) {
          let bestD = 215 * 215;
          for (const op of this.players.values()) {
            if (op.worldId !== ent.worldId) continue;
            const d2 = (op.x - ent.x) ** 2 + (op.y - ent.y) ** 2;
            if (d2 < bestD && Math.hypot(op.x - ai.homeX, op.y - ai.homeY) <= 360) {
              bestD = d2;
              tgt = op;
            }
          }
          if (tgt) {
            ai.aggroTargetId = tgt.id;
            ai.aggroUntil = now + 10000;
          }
        }
      }

      if (!tgt) {
        ent.aggro = false;
        ai.aggroTargetId = undefined;
        const dh = Math.hypot(ai.homeX - ent.x, ai.homeY - ent.y);
        if (dh > 12) {
          const step = Math.min(52, dh);
          ent.x += ((ai.homeX - ent.x) / dh) * step;
          ent.y += ((ai.homeY - ent.y) / dh) * step;
        }
        if (ent.hp < ent.maxHp && dh < 30) {
          ent.hp = Math.min(ent.maxHp, ent.hp + Math.max(10, Math.round(ent.maxHp * 0.08)));
        }
        continue;
      }

      ent.aggro = true;
      const dx = tgt.x - ent.x;
      const dy = tgt.y - ent.y;
      const dist = Math.hypot(dx, dy) || 1;

      if (dist > 88) {
        const step = Math.min(isTrialBoss ? (ent.enraged ? 72 : 56) : isWorldBoss ? 62 : 54, dist - 84);
        const nx = ent.x + (dx / dist) * step;
        const ny = ent.y + (dy / dist) * step;
        if (isTrialBoss) {
          ent.x = Math.max(1110, Math.min(2710, nx));
          ent.y = Math.max(645, Math.min(1415, ny));
        } else if (Math.hypot(nx - ai.homeX, ny - ai.homeY) <= 360 && isPointWalkable(nx, ny, ent.worldId)) {
          ent.x = nx;
          ent.y = ny;
        }
      }

      const tgCooldown = isTrialBoss ? (ent.enraged ? 4000 : 5200) : isWorldBoss ? 6200 : 7600;
      if (!ai.telegraph && now >= ai.nextTelegraphAt && dist <= 400) {
        const rad = isTrialBoss ? 130 : isWorldBoss ? 135 : 105;
        const col = isTrialBoss ? (ent.enraged ? '#ff385c' : '#b876ff') : '#ff5268';
        ai.telegraph = {
          x: tgt.x,
          y: tgt.y,
          radius: rad,
          hitAt: now + 1350,
          targetId: tgt.id,
          isBoss: isTrialBoss || isWorldBoss,
          color: col,
        };
        ai.nextTelegraphAt = now + tgCooldown;
        this.pendingVfx.push({
          id: crypto.randomUUID(),
          worldId: ent.worldId,
          ownerId: ent.ownerId,
          kind: 'boss_telegraph',
          x: tgt.x,
          y: tgt.y,
          color: col,
          radius: rad,
          durationMs: 1350,
        });
      }

      const atkCd = isTrialBoss ? (ent.enraged ? 1800 : 2200) : isWorldBoss ? 2200 : 2400;
      const atkRange = isTrialBoss ? 430 : isWorldBoss ? 340 : 290;
      if (!tgt.godMode && now - ai.lastAttackAt >= atkCd && dist <= atkRange) {
        ai.lastAttackAt = now;
        const tDef = computeTalentSummary(tgt.talents);
        const isRanged = dist > 145;
        let rawDmg: number;
        if (isTrialBoss) {
          const bossDef = getRealmBossDef(ent.bossRealmId ?? tgt.realmId);
          const cap = Math.round(tgt.maxHp * (ent.enraged ? 0.16 : 0.13));
          rawDmg = Math.min(cap, Math.max(40, Math.round(bossDef.atk * (isRanged ? 0.28 : 0.24) * (0.92 + Math.random() * 0.16))));
        } else {
          const pct = isWorldBoss ? (isRanged ? 0.095 : 0.115) : (isRanged ? 0.055 : 0.075);
          rawDmg = Math.max(30, Math.round(tgt.maxHp * pct * (0.9 + Math.random() * 0.2)));
        }
        if (tgt.tribulationBuffUntil > now) rawDmg = Math.round(rawDmg * 0.65);
        if (tDef.defPct > 0) rawDmg = Math.round(rawDmg * (1 - Math.min(0.35, tDef.defPct / 180)));
        const finalDmg = Math.max(15, tgt.shieldUntil > now ? Math.round(rawDmg * 0.48) : rawDmg);
        tgt.hp = Math.max(0, tgt.hp - finalDmg);
        const bossRealm = isTrialBoss ? REALMS[Math.min(REALMS.length - 1, ent.bossRealmId ?? tgt.realmId)] : undefined;
        this.pendingVfx.push({
          id: crypto.randomUUID(),
          worldId: ent.worldId,
          ownerId: ent.ownerId,
          kind: isRanged ? 'phap_orb' : 'kiemkhi',
          x: ent.x,
          y: ent.y,
          tx: tgt.x,
          ty: tgt.y,
          color: bossRealm?.badgeColor || (isWorldBoss ? '#ff5277' : '#ff7d6b'),
          radius: isRanged ? 65 : 55,
        });
        this.pendingTexts.push({
          id: crypto.randomUUID(),
          worldId: tgt.worldId,
          ownerId: isTrialBoss ? tgt.id : undefined,
          x: tgt.x,
          y: tgt.y - 42,
          text: `-${finalDmg} ${isTrialBoss ? ent.name : 'Yêu Khí'}`,
          color: '#ff6b86',
          kind: 'dmg',
        });
        if (tgt.hp <= 0) {
          if (isTrialBoss) {
            this.leaveBreakthroughTrial(tgt, now, 'defeat');
          } else {
            tgt.hp = Math.max(120, Math.round(tgt.maxHp * 0.4));
            tgt.mp = Math.round(tgt.maxMp * 0.6);
            if (tgt.worldId === 'sect') {
              tgt.x = 1920;
              tgt.y = 1270;
              tgt.vx = 0;
              tgt.vy = 0;
              this.send(tgt.ws, { type: 'force_sync', x: tgt.x, y: tgt.y, worldId: tgt.worldId });
              this.send(tgt.ws, { type: 'toast', text: `Thương nặng do ${ent.name}! Đã truyền tống về Đại Điện dưỡng thương.`, tone: 'error' });
            }
          }
        }
      }
    }

    if (this.players.size > 0) {
      const vfx = this.pendingVfx.splice(0);
      const floatingTexts = this.pendingTexts.splice(0);
      const sectPlayers = this.getPublicPlayers('sect');
      const pvpPlayers = this.getPublicPlayers('pvp');
      const sectEnts = this.entities.filter((e) => e.worldId === 'sect');
      const pvpEnts = this.entities.filter((e) => e.worldId === 'pvp');

      for (const p of this.players.values()) {
        const isTrial = p.worldId === 'trial';
        const pVfx = vfx.filter((v) => {
          if (v.worldId && v.worldId !== p.worldId) return false;
          if (isTrial && v.ownerId && v.ownerId !== p.id) return false;
          const d1 = Math.hypot(v.x - p.x, v.y - p.y);
          const d2 = v.tx !== undefined && v.ty !== undefined ? Math.hypot(v.tx - p.x, v.ty - p.y) : d1;
          return Math.min(d1, d2) <= 1150;
        });
        const pTexts = floatingTexts.filter((t) => {
          if (t.worldId && t.worldId !== p.worldId) return false;
          if (isTrial && t.ownerId && t.ownerId !== p.id) return false;
          return Math.hypot(t.x - p.x, t.y - p.y) <= 1100;
        });
        this.send(p.ws, {
          type: 'tick',
          self: this.toPrivate(p),
          players: isTrial ? [this.toPublic(p)] : p.worldId === 'pvp' ? pvpPlayers : sectPlayers,
          entities: isTrial
            ? this.entities.filter((e) => e.worldId === 'trial' && e.ownerId === p.id)
            : p.worldId === 'pvp'
              ? pvpEnts
              : sectEnts,
          vfx: pVfx.length ? pVfx : undefined,
          floatingTexts: pTexts.length ? pTexts : undefined,
        });
      }
    } else {
      this.pendingVfx.length = 0;
      this.pendingTexts.length = 0;
    }
  }
}
