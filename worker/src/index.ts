import { DurableObject } from 'cloudflare:workers';
import {
  ALCHEMY_RECIPES,
  DAILY_REWARDS,
  GONGFA_LIST,
  ITEMS,
  MARKET_POTION_IDS,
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
} from '../../shared/gameData';
import { getSeaMapDef, isSeaWorld, type SeaWorldId } from '../../shared/seaMaps';
import {
  BR_CHUNK_PX,
  BR_NOCLIP_SPOT,
  BR_SPAWN,
  findBackroomsAlmondNear,
  findBackroomsExitNear,
  isInBackroomsNoclipCorner,
  resolveBackroomsMove,
} from '../../shared/backroomsGen';
import {
  GLITCH_BOSS_SPAWN,
  GLITCH_EXIT_PORTAL,
  GLITCH_SPAWN,
  SS2_KEY_REDEEM_JADE,
  SS2_KEY_REDEEM_STONES,
  UNKNOWN_BASE_HP,
  UNKNOWN_CLEAR_JADE,
  UNKNOWN_CLEAR_STONES,
  type UnknownBrainState,
  clampToGlitchArena,
  createUnknownBrain,
  getUnknownMaxHpForPlayers,
  getUnknownMockIntroCmd,
  getUnknownMockOpeningChat,
  getUnknownMockTier,
  onUnknownDamaged,
  stepUnknownEngine,
  zalgoify,
} from '../../shared/unknownEngine';
import {
  SS2_BOSS_SPAWN,
  SS2_CLEAR_JADE,
  SS2_CLEAR_STONES,
  SS2_SPAWN,
  TAM_NGUYET_RESCUE_DIALOGUES,
  type TamNguyetAction,
  type TamNguyetBrain,
  type TamNguyetNpcId,
  capTamNguyetIncomingDamage,
  checkTamNguyetPhaseThreshold,
  clampToSs2Arena,
  computeTamNguyetMaxHp,
  createTamNguyetBrain,
  stepTamNguyetAI,
} from '../../shared/tamNguyetEngine';
import {
  type CombatActor,
  type CombatCallbacks,
  type CombatTarget,
  executeBasicAttack,
  executeInkStrokeAttack,
  executeWeaponSkill,
  sanitizeInkStroke,
} from '../../shared/combatLogic';
import type {
  AdminBonusStats,
  AdminPlayerSummary,
  AntiCheatLogEntry,
  ChatChannel,
  ChatMessage,
  ClientMessage,
  FloatingTextEvent,
  InkStrokeEvent,
  LeaderboardEntry,
  MarketListing,
  MinigameStats,
  PlayerPrivateState,
  PlayerPublicState,
  RecoveryRequestSummary,
  SectInfo,
  SectLeaderboardEntry,
  ServerMessage,
  UserRole,
  VfxEvent,
  WorldBossBannerState,
  WorldEntityState,
  WorldEventState,
} from '../../shared/protocol';
import {
  ACHIEVEMENTS,
  EQUIP_RARITIES,
  EQUIP_SLOTS,
  MAX_LEVEL,
  PARTNER_BUFF_RADIUS,
  PARTNER_EXP_BONUS_PCT,
  PARTNER_QI_BONUS_PCT,
  WORLD_BOSS_ROSTER,
  type EquipSlotId,
  type EquipmentMap,
  type StatPoints,
  applyExpGain,
  computeAllocatedStatBonus,
  computeEquipmentBonus,
  computeLevelBonus,
  expForLevel,
  forgeEquipmentItem,
  getForgeCost,
  getFreeStatPoints,
  getTotalStatPoints,
  getTowerFloorDef,
  normalizeLegacyLevel,
} from '../../shared/expansion';

export interface Env {
  ASSETS: Fetcher;
  WORLD_DO: DurableObjectNamespace<GameWorldDO>;
}

interface OnlinePlayer extends PlayerPrivateState {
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
  lastGrandEncounterAt?: number;
  counterBuffUntil?: number;
  killStreak?: number;
  killStreakUntil?: number;
  glitchInstId?: string;
  glitchHitIFrameUntil?: number;
  dashIframeUntil?: number;
  overdriveCharge: number;
  overdriveUntil: number;
  lastComboAt: number;
  minigameStats: MinigameStats;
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

async function hashPassword(password: string): Promise<string> {
  const saltBytes = crypto.getRandomValues(new Uint8Array(16));
  const saltHex = Array.from(saltBytes, (b) => b.toString(16).padStart(2, '0')).join('');
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', salt: saltBytes, iterations: 50000, hash: 'SHA-256' }, key, 256);
  const hashHex = Array.from(new Uint8Array(bits), (b) => b.toString(16).padStart(2, '0')).join('');
  return `${saltHex}:${hashHex}`;
}

async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const [saltHex, hashHex] = stored.split(':');
  if (!saltHex || !hashHex) return false;
  const saltBytes = new Uint8Array(saltHex.match(/.{1,2}/g)!.map((h) => parseInt(h, 16)));
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', salt: saltBytes, iterations: 50000, hash: 'SHA-256' }, key, 256);
  const checkHex = Array.from(new Uint8Array(bits), (b) => b.toString(16).padStart(2, '0')).join('');
  return checkHex === hashHex;
}

function acComputeSig(salt: string, seq: number, msgType: string): string {
  const input = `${salt}|${seq}|${msgType}|vmt9`;
  let h1 = 0x811c9dc5;
  let h2 = 0x9e3779b9;
  for (let i = 0; i < input.length; i++) {
    const c = input.charCodeAt(i);
    h1 ^= c;
    h1 = Math.imul(h1, 0x01000193);
    h2 ^= c + ((i * 31) & 0xff);
    h2 = Math.imul(h2, 0x85ebca6b);
  }
  h1 ^= h1 >>> 16;
  h2 ^= h2 >>> 13;
  return ((h1 >>> 0).toString(36) + (h2 >>> 0).toString(36)).slice(0, 12);
}

interface AcSessionState {
  salt: string;
  lastSeq: number;
  hasVerifiedSigned: boolean;
  score: number;
  winStart: number;
  msgCount: number;
  typeCounts: Record<string, number>;
  lastMoveX: number;
  lastMoveY: number;
  lastMoveAt: number;
  lastMoveWorld: WorldId;
  speedHits: number;
  speedWinAt: number;
  spamHits: number;
  spamWinAt: number;
  staleToastAt: number;
}

export class GameWorldDO extends DurableObject<Env> {
  players = new Map<string, OnlinePlayer>();
  entities: WorldEntityState[] = [];
  inkStrokes: InkStrokeEvent[] = [];
  pendingVfx: VfxEvent[] = [];
  pendingTexts: FloatingTextEvent[] = [];
  entityAi = new Map<string, EntityAiState>();
  worldBossDps = new Map<string, { name: string; username?: string; damage: number }>();
  unknownBrains = new Map<string, UnknownBrainState>();
  unknownDps = new Map<string, Map<string, { name: string; username?: string; damage: number }>>();
  unknownLastStepAt = new Map<string, number>();
  glitchPendingSplits = new Map<string, { joinerId: string; hostInstId: string; commandText: string; startedAt: number; executeAt: number }>();
  glitchIntroLocks = new Map<string, { targetId: string; targetName: string; commandText: string; startedAt: number; executeAt: number }>();
  glitchReconnectCache = new Map<string, { x: number; y: number; hp: number; mp: number; glitchInstId: string; expiresAt: number }>();
  tamNguyetBrains = new Map<string, TamNguyetBrain>();
  tamNguyetLastStepAt = new Map<string, number>();
  ss2ReconnectCache = new Map<string, { instId: string; x: number; y: number; hp: number; mp: number; bossHp: number; bossMaxHp: number; phase: 1 | 2 | 3; freedNpcs: TamNguyetNpcId[]; expiresAt: number }>();
  ss2GlobalUnlocked = false;
  backroomsCollected = new Map<string, Set<string>>();
  backroomsLastRewardAt = new Map<string, number>();
  acState = new Map<string, AcSessionState>();
  lastWorldBossSpawnAt = 0;
  worldBossRotation = 0;
  worldEvent: WorldEventState | null = null;
  lastWorldEventAt = 0;
  worldEventRotation = 0;
  lastCombatAt = 0;
  lastInputAt = 0;
  nextAlarmAt = 0;
  activeClientCastCid?: string;
  staticDirtyAccounts = new Set<string>();

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    ctx.blockConcurrencyWhile(async () => {
      this.initSchema();
      this.spawnInitialEntities();
      // Rehydrate active hibernated WebSockets if DO woke from sleep
      for (const ws of this.ctx.getWebSockets()) {
        const att = ws.deserializeAttachment() as { accountId?: string } | null;
        if (att?.accountId && !this.players.has(att.accountId)) {
          this.loadPlayerIntoMemory(att.accountId);
        }
      }
    });
  }

  private initSchema() {
    const sql = this.ctx.storage.sql;
    sql.exec(`
      CREATE TABLE IF NOT EXISTS accounts (
        id TEXT PRIMARY KEY,
        username TEXT UNIQUE NOT NULL,
        password_hash TEXT NOT NULL,
        display_name TEXT NOT NULL,
        role TEXT NOT NULL DEFAULT 'player',
        is_guest INTEGER NOT NULL DEFAULT 0,
        banned INTEGER NOT NULL DEFAULT 0,
        perma_banned INTEGER NOT NULL DEFAULT 0,
        ban_reason TEXT NOT NULL DEFAULT '',
        last_ip TEXT NOT NULL DEFAULT '',
        muted INTEGER NOT NULL DEFAULT 0,
        created_at INTEGER NOT NULL,
        last_seen_at INTEGER NOT NULL
      );

      CREATE TABLE IF NOT EXISTS sessions (
        token TEXT PRIMARY KEY,
        account_id TEXT NOT NULL,
        created_at INTEGER NOT NULL
      );

      CREATE TABLE IF NOT EXISTS characters (
        account_id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        realm_id INTEGER NOT NULL DEFAULT 0,
        tu_vi REAL NOT NULL DEFAULT 20,
        hp REAL NOT NULL DEFAULT 600,
        mp REAL NOT NULL DEFAULT 300,
        spirit_stones INTEGER NOT NULL DEFAULT 600,
        immortal_jade INTEGER NOT NULL DEFAULT 60,
        x REAL NOT NULL DEFAULT 1920,
        y REAL NOT NULL DEFAULT 1915,
        inventory_json TEXT NOT NULL DEFAULT '{}',
        gongfa_json TEXT NOT NULL DEFAULT '{}',
        owned_pets_json TEXT NOT NULL DEFAULT '[]',
        pet_id TEXT DEFAULT NULL,
        active_quest_id TEXT NOT NULL DEFAULT 'q_collect_herb',
        quest_progress INTEGER NOT NULL DEFAULT 0,
        sect_id TEXT DEFAULT 'sect_van_mong',
        double_pill_until INTEGER NOT NULL DEFAULT 0,
        tu_linh_buff_until INTEGER NOT NULL DEFAULT 0,
        skin_id TEXT NOT NULL DEFAULT 'male_thanhvan',
        weapon_id TEXT NOT NULL DEFAULT 'kiem',
        world_id TEXT NOT NULL DEFAULT 'sect',
        pvp_kills INTEGER NOT NULL DEFAULT 0,
        combat_power INTEGER NOT NULL DEFAULT 0,
        god_mode INTEGER NOT NULL DEFAULT 0,
        title_id TEXT NOT NULL DEFAULT 'tan_tu',
        bio TEXT NOT NULL DEFAULT 'Nhất niệm thành tiên, vạn kiếp bất diệt.',
        last_checkin_day TEXT NOT NULL DEFAULT '',
        checkin_streak INTEGER NOT NULL DEFAULT 0,
        beasts_killed INTEGER NOT NULL DEFAULT 0,
        pills_crafted INTEGER NOT NULL DEFAULT 0,
        treasures_opened INTEGER NOT NULL DEFAULT 0,
        weapon_level INTEGER NOT NULL DEFAULT 0,
        tribulation_buff_until INTEGER NOT NULL DEFAULT 0,
        updated_at INTEGER NOT NULL
      );

      CREATE TABLE IF NOT EXISTS sects (
        id TEXT PRIMARY KEY,
        name TEXT UNIQUE NOT NULL,
        leader_name TEXT NOT NULL,
        level INTEGER NOT NULL DEFAULT 3,
        notice TEXT NOT NULL,
        created_at INTEGER NOT NULL
      );

      CREATE TABLE IF NOT EXISTS market_listings (
        id TEXT PRIMARY KEY,
        seller_id TEXT NOT NULL,
        seller_name TEXT NOT NULL,
        item_id TEXT NOT NULL,
        qty INTEGER NOT NULL,
        price_per_unit INTEGER NOT NULL,
        created_at INTEGER NOT NULL
      );

      CREATE TABLE IF NOT EXISTS banned_ips (
        ip TEXT PRIMARY KEY,
        account_id TEXT NOT NULL,
        reason TEXT NOT NULL DEFAULT '',
        created_at INTEGER NOT NULL
      );

      CREATE TABLE IF NOT EXISTS recovery_requests (
        id TEXT PRIMARY KEY,
        hint_name TEXT NOT NULL,
        note TEXT NOT NULL DEFAULT '',
        matched_account_id TEXT DEFAULT NULL,
        client_ip TEXT NOT NULL DEFAULT '',
        status TEXT NOT NULL DEFAULT 'pending',
        resolved_username TEXT NOT NULL DEFAULT '',
        temp_password TEXT NOT NULL DEFAULT '',
        created_at INTEGER NOT NULL,
        resolved_at INTEGER NOT NULL DEFAULT 0
      );

      CREATE TABLE IF NOT EXISTS chat_history (
        id TEXT PRIMARY KEY,
        channel TEXT NOT NULL,
        sender_id TEXT NOT NULL,
        sender_name TEXT NOT NULL,
        realm_tag TEXT NOT NULL,
        realm_color TEXT NOT NULL,
        text TEXT NOT NULL,
        timestamp TEXT NOT NULL,
        created_at INTEGER NOT NULL
      );

      CREATE TABLE IF NOT EXISTS glitch_sessions (
        account_id TEXT PRIMARY KEY,
        glitch_inst_id TEXT NOT NULL,
        x REAL NOT NULL,
        y REAL NOT NULL,
        hp REAL NOT NULL,
        mp REAL NOT NULL,
        boss_hp REAL NOT NULL,
        boss_max_hp REAL NOT NULL,
        boss_phase INTEGER NOT NULL DEFAULT 1,
        mock_tier INTEGER NOT NULL DEFAULT 0,
        is_clone INTEGER NOT NULL DEFAULT 0,
        updated_at INTEGER NOT NULL
      );

      CREATE TABLE IF NOT EXISTS kv_settings (
        key TEXT PRIMARY KEY,
        val TEXT NOT NULL
      );
    `);

    const migrations = [
      "ALTER TABLE accounts ADD COLUMN banned INTEGER NOT NULL DEFAULT 0",
      "ALTER TABLE accounts ADD COLUMN ban_reason TEXT NOT NULL DEFAULT ''",
      "ALTER TABLE accounts ADD COLUMN muted INTEGER NOT NULL DEFAULT 0",
      "ALTER TABLE characters ADD COLUMN title_id TEXT NOT NULL DEFAULT 'tan_tu'",
      "ALTER TABLE characters ADD COLUMN bio TEXT NOT NULL DEFAULT 'Nhất niệm thành tiên, vạn kiếp bất diệt.'",
      "ALTER TABLE characters ADD COLUMN last_checkin_day TEXT NOT NULL DEFAULT ''",
      "ALTER TABLE characters ADD COLUMN checkin_streak INTEGER NOT NULL DEFAULT 0",
      "ALTER TABLE characters ADD COLUMN beasts_killed INTEGER NOT NULL DEFAULT 0",
      "ALTER TABLE characters ADD COLUMN pills_crafted INTEGER NOT NULL DEFAULT 0",
      "ALTER TABLE characters ADD COLUMN treasures_opened INTEGER NOT NULL DEFAULT 0",
      "ALTER TABLE characters ADD COLUMN weapon_level INTEGER NOT NULL DEFAULT 0",
      "ALTER TABLE characters ADD COLUMN tribulation_buff_until INTEGER NOT NULL DEFAULT 0",
      "ALTER TABLE characters ADD COLUMN unlocked_skins_json TEXT NOT NULL DEFAULT '[]'",
      "ALTER TABLE accounts ADD COLUMN perma_banned INTEGER NOT NULL DEFAULT 0",
      "ALTER TABLE accounts ADD COLUMN last_ip TEXT NOT NULL DEFAULT ''",
      "ALTER TABLE characters ADD COLUMN talents_json TEXT NOT NULL DEFAULT '[]'",
      "ALTER TABLE characters ADD COLUMN pity_epic INTEGER NOT NULL DEFAULT 0",
      "ALTER TABLE characters ADD COLUMN pity_leg INTEGER NOT NULL DEFAULT 0",
      "ALTER TABLE characters ADD COLUMN chaos_stacks INTEGER NOT NULL DEFAULT 0",
      "ALTER TABLE characters ADD COLUMN admin_bonus_json TEXT NOT NULL DEFAULT '{}'",
      "ALTER TABLE characters ADD COLUMN level INTEGER NOT NULL DEFAULT 1",
      "ALTER TABLE characters ADD COLUMN exp REAL NOT NULL DEFAULT 0",
      "ALTER TABLE characters ADD COLUMN tower_floor INTEGER NOT NULL DEFAULT 0",
      "ALTER TABLE characters ADD COLUMN stat_points_json TEXT NOT NULL DEFAULT '{}'",
      "ALTER TABLE characters ADD COLUMN equipment_json TEXT NOT NULL DEFAULT '{}'",
      "ALTER TABLE characters ADD COLUMN achievements_json TEXT NOT NULL DEFAULT '[]'",
      "ALTER TABLE characters ADD COLUMN perfect_dodges INTEGER NOT NULL DEFAULT 0",
      "ALTER TABLE characters ADD COLUMN partner_id TEXT DEFAULT NULL",
      "ALTER TABLE anticheat_logs ADD COLUMN status TEXT NOT NULL DEFAULT 'pending'",
      "ALTER TABLE anticheat_logs ADD COLUMN hits INTEGER NOT NULL DEFAULT 1",
      "ALTER TABLE characters ADD COLUMN minigame_stats_json TEXT NOT NULL DEFAULT '{}'",
    ];
    for (const m of migrations) {
      try {
        sql.exec(m);
      } catch {
        // column already exists
      }
    }

    // One-time cleanup: unban anyone falsely auto-banned by v1 Anti-Cheat
    if (sql.exec<{ val: string }>("SELECT val FROM kv_settings WHERE key = 'unban_false_ac_v2'").toArray().length === 0) {
      this.unbanAllAntiCheatAccounts();
      sql.exec("INSERT OR REPLACE INTO kv_settings (key, val) VALUES ('unban_false_ac_v2', '1')");
    }

    const sc = sql.exec<{ c: number }>('SELECT COUNT(*) as c FROM sects').one().c;
    if (sc === 0) {
      const now = Date.now();
      sql.exec(
        'INSERT INTO sects (id, name, leader_name, level, notice, created_at) VALUES (?, ?, ?, ?, ?, ?)',
        'sect_van_mong',
        'Vân Mộng Tông',
        'Huyền Cơ Chân Nhân',
        5,
        'Chào mừng đệ tử mới gia nhập Vân Mộng Sơn! Đứng tại Bát Quái Trận Đại Điện để nhận Tụ Khí x1.8.',
        now
      );
      sql.exec(
        'INSERT INTO sects (id, name, leader_name, level, notice, created_at) VALUES (?, ?, ?, ?, ?, ?)',
        'sect_thanh_van',
        'Thanh Vân Kiếm Các',
        'Kiếm Tôn',
        4,
        'Tuyển đạo hữu đi Bí Cảnh & Đấu Trường PvP mỗi tối.',
        now
      );
    }

    const mc = sql.exec<{ c: number }>('SELECT COUNT(*) as c FROM market_listings').one().c;
    if (mc === 0) {
      const now = Date.now();
      sql.exec(
        'INSERT INTO market_listings (id, seller_id, seller_name, item_id, qty, price_per_unit, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
        'mkt_1', 'npc_macvu', 'Mặc Vũ', 'linh_thao', 25, 18, now
      );
      sql.exec(
        'INSERT INTO market_listings (id, seller_id, seller_name, item_id, qty, price_per_unit, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
        'mkt_2', 'npc_bachlien', 'Bạch Liên', 'hoi_linh_dan', 5, 55, now
      );
      sql.exec(
        'INSERT INTO market_listings (id, seller_id, seller_name, item_id, qty, price_per_unit, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
        'mkt_3', 'npc_kiemton', 'Kiếm Tôn', 'truc_co_dan', 3, 280, now
      );
      sql.exec(
        'INSERT INTO market_listings (id, seller_id, seller_name, item_id, qty, price_per_unit, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
        'mkt_4', 'npc_huyenco', 'Huyền Cơ', 'ho_kiep_dan', 2, 420, now
      );
      sql.exec(
        'INSERT INTO market_listings (id, seller_id, seller_name, item_id, qty, price_per_unit, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
        'mkt_5', 'npc_diepthu', 'Diệp Thu', 'ket_kim_dan', 2, 720, now
      );
    }

    const cc = sql.exec<{ c: number }>('SELECT COUNT(*) as c FROM chat_history').one().c;
    if (cc === 0) {
      const now = Date.now();
      sql.exec(
        'INSERT INTO chat_history (id, channel, sender_id, sender_name, realm_tag, realm_color, text, timestamp, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
        'c_1', 'system', 'sys', 'Hệ Thống', 'Hệ Thống', '#f5c451', 'Chào mừng đạo hữu bước vào Vân Mộng Tu Tiên Online! Đi xuống cầu thang Cổng Sơn Môn để vào Đấu Trường PvP.', '20:20', now - 60000
      );
    }

    const ss2Flag = sql.exec<{ val: string }>("SELECT val FROM kv_settings WHERE key = 'ss2_global_unlocked'").toArray();
    this.ss2GlobalUnlocked = ss2Flag.length > 0 && ss2Flag[0].val === '1';

    sql.exec(`
      CREATE TABLE IF NOT EXISTS anticheat_logs (
        id TEXT PRIMARY KEY,
        account_id TEXT NOT NULL,
        username TEXT NOT NULL,
        name TEXT NOT NULL,
        ip TEXT NOT NULL DEFAULT '',
        reason TEXT NOT NULL,
        severity TEXT NOT NULL DEFAULT 'warn',
        detail TEXT NOT NULL DEFAULT '',
        created_at INTEGER NOT NULL
      );
    `);

    // One-time Season Hardcore Rebalance Nerf for ALL existing non-admin players (safe, preserves accounts & items!)
    const rbFlag = sql.exec<{ val: string }>("SELECT val FROM kv_settings WHERE key = 'rebalance_nerf_v2'").toArray();
    if (rbFlag.length === 0) {
      this.rebalanceAllNonAdminPlayers();
      sql.exec("INSERT OR REPLACE INTO kv_settings (key, val) VALUES ('rebalance_nerf_v2', '1')");
    }
  }

  private rebalanceSingleAccountSql(accountId: string, mode: 'rebalance' | 'hard_reset' = 'rebalance') {
    const sql = this.ctx.storage.sql;
    const acc = sql.exec<{ role: string }>('SELECT role FROM accounts WHERE id = ?', accountId).toArray()[0];
    if (!acc || acc.role === 'admin') return false;
    const row = sql.exec<any>('SELECT * FROM characters WHERE account_id = ?', accountId).toArray()[0];
    if (!row) return false;

    const oldRealm = Math.max(0, Math.floor(row.realm_id || 0));
    const oldLevel = Math.max(1, Math.floor(row.level || 1));
    let newRealm: number;
    let newLevel: number;
    let newStones: number;
    let newJade: number;
    let newChaos: number;
    let newWeaponLv: number;
    let newGongfa: Record<string, number> = {};
    let newAdminBonus: AdminBonusStats = {};

    if (mode === 'hard_reset') {
      newRealm = 0;
      newLevel = 1;
      newStones = 300;
      newJade = 20;
      newChaos = 0;
      newWeaponLv = 0;
      newGongfa = {};
      newAdminBonus = {};
    } else {
      newRealm = oldRealm > 12 ? Math.min(20, Math.round(12 + (oldRealm - 12) * 0.22)) : oldRealm;
      newLevel = oldLevel > 22 ? Math.min(52, Math.round(18 + (oldLevel - 18) * 0.4)) : oldLevel;
      newStones = Math.min(Math.max(0, Math.floor(row.spirit_stones || 0)), 450_000);
      newJade = Math.min(Math.max(0, Math.floor(row.immortal_jade || 0)), 12_000);
      newChaos = Math.min(12, Math.max(0, Math.floor(row.chaos_stacks || 0)));
      newWeaponLv = Math.min(12, Math.max(0, Math.floor(row.weapon_level || 0)));
      try {
        const gf = JSON.parse(row.gongfa_json || '{}');
        for (const [k, v] of Object.entries(gf)) {
          newGongfa[k] = Math.min(8, Math.max(0, Math.floor(Number(v) || 0)));
        }
      } catch {
        newGongfa = {};
      }
      try {
        const ab = JSON.parse(row.admin_bonus_json || '{}') as AdminBonusStats;
        newAdminBonus = {
          hp: Math.min(15_000, Math.max(0, Math.floor(ab.hp || 0))),
          mp: Math.min(8_000, Math.max(0, Math.floor(ab.mp || 0))),
          atk: Math.min(2_500, Math.max(0, Math.floor(ab.atk || 0))),
          critPct: Math.min(5, Math.max(0, Math.floor(ab.critPct || 0))),
          qiPct: Math.min(20, Math.max(0, Math.floor(ab.qiPct || 0))),
        };
      } catch {
        newAdminBonus = {};
      }
    }

    const rDef = REALMS[Math.min(REALMS.length - 1, newRealm)];
    const newPower = Math.round(rDef.maxHp * 1.8 + rDef.maxMp * 1.4 + rDef.baseAtk * 32 + (newRealm + 1) * 450 + newLevel * 120);
    sql.exec(
      `UPDATE characters SET
        realm_id = ?, level = ?, exp = 0, tu_vi = 0, hp = ?, mp = ?,
        spirit_stones = ?, immortal_jade = ?, chaos_stacks = ?, weapon_level = ?,
        gongfa_json = ?, admin_bonus_json = ?, stat_points_json = '{}',
        combat_power = ?, world_id = 'sect', x = 1920, y = 1270, updated_at = ?
      WHERE account_id = ?`,
      newRealm,
      newLevel,
      rDef.maxHp,
      rDef.maxMp,
      newStones,
      newJade,
      newChaos,
      newWeaponLv,
      JSON.stringify(newGongfa),
      JSON.stringify(newAdminBonus),
      newPower,
      Date.now(),
      accountId
    );

    const online = this.players.get(accountId);
    if (online) {
      online.realmId = newRealm;
      online.level = newLevel;
      online.exp = 0;
      online.tuVi = 0;
      online.spiritStones = newStones;
      online.immortalJade = newJade;
      online.chaosStacks = newChaos;
      online.weaponLevel = newWeaponLv;
      online.gongfa = newGongfa;
      online.adminBonus = newAdminBonus;
      online.statPoints = { vit: 0, str: 0, agi: 0, spi: 0 };
      online.worldId = 'sect';
      online.x = 1920;
      online.y = 1270;
      this.computeStats(online, Date.now());
      online.hp = online.maxHp;
      online.mp = online.maxMp;
      this.sendToPlayer(online.id, { type: 'force_sync', worldId: 'sect', x: online.x, y: online.y });
      this.sendToPlayer(online.id, {
        type: 'toast',
        text: mode === 'hard_reset'
          ? '⚖ Admin đã Reset chỉ số nhân vật của bạn về mốc khởi đầu!'
          : '⚖ Thiên Đạo Cân Bằng Mùa Mới: Toàn bộ chỉ số đã được chuẩn hóa để hành trình tu tiên công bằng hơn!',
        tone: 'gold',
      });
    }
    return true;
  }

  private rebalanceAllNonAdminPlayers(): number {
    const sql = this.ctx.storage.sql;
    const targets = sql.exec<{ id: string }>("SELECT id FROM accounts WHERE role != 'admin'").toArray();
    let count = 0;
    for (const row of targets) {
      if (this.rebalanceSingleAccountSql(row.id, 'rebalance')) count++;
    }
    return count;
  }

  private unbanAllAntiCheatAccounts(): number {
    const sql = this.ctx.storage.sql;
    const rows = sql
      .exec<{ id: string; last_ip: string }>("SELECT id, last_ip FROM accounts WHERE (banned = 1 OR perma_banned = 1) AND ban_reason LIKE 'Anti-Cheat:%'")
      .toArray();
    for (const r of rows) {
      sql.exec("UPDATE accounts SET banned = 0, perma_banned = 0, ban_reason = '' WHERE id = ?", r.id);
      sql.exec('DELETE FROM banned_ips WHERE account_id = ?', r.id);
      if (r.last_ip) sql.exec('DELETE FROM banned_ips WHERE ip = ?', r.last_ip);
      this.acState.delete(r.id);
    }
    sql.exec("DELETE FROM banned_ips WHERE reason LIKE 'Anti-Cheat:%'");
    sql.exec("UPDATE anticheat_logs SET status = 'dismissed' WHERE status = 'pending' OR severity = 'ban'");
    return rows.length;
  }

  private getAntiCheatData(): { logs: AntiCheatLogEntry[]; suspects: AdminPlayerSummary[] } {
    const sql = this.ctx.storage.sql;
    const logRows = sql
      .exec<any>("SELECT * FROM anticheat_logs ORDER BY CASE WHEN status = 'pending' THEN 0 ELSE 1 END, created_at DESC LIMIT 60")
      .toArray();
    const logs: AntiCheatLogEntry[] = logRows.map((r) => ({
      id: r.id,
      accountId: r.account_id,
      username: r.username,
      name: r.name,
      ip: r.ip || '',
      reason: r.reason,
      severity: (['low', 'medium', 'high', 'warn', 'kick', 'ban'].includes(r.severity) ? r.severity : 'medium') as AntiCheatLogEntry['severity'],
      status: (['pending', 'dismissed', 'kicked', 'nerfed', 'banned'].includes(r.status || '') ? r.status : 'pending') as AntiCheatLogEntry['status'],
      hits: r.hits || 1,
      detail: r.detail || '',
      createdAt: r.created_at,
    }));
    const allAccs = this.getAdminAccountSummaries();
    const pendingIds = new Set(logs.filter((l) => l.status === 'pending').map((l) => l.accountId));
    const suspects = allAccs.filter((a) => {
      if (a.role === 'admin' || a.permaBanned || a.banned) return false;
      if (pendingIds.has(a.id)) return true;
      const bk = a.beastsKilled || 0;
      if ((a.realmId >= 24 && bk < 250) || ((a.level || 1) >= 70 && bk < 180) || a.combatPower > 35_000_000) {
        return true;
      }
      return false;
    });
    return { logs, suspects };
  }

  private notifyAdminsAntiCheat(summaryText?: string) {
    const data = this.getAntiCheatData();
    for (const op of this.players.values()) {
      if (op.role !== 'admin') continue;
      this.sendToPlayer(op.id, { type: 'admin_anticheat_data', logs: data.logs, suspects: data.suspects });
      if (summaryText) {
        this.sendToPlayer(op.id, { type: 'toast', text: summaryText, tone: 'error' });
      }
    }
  }

  /**
   * Anti-Cheat v2: NEVER auto-bans players!
   * Exploits are blocked server-side and a structured Review Request is queued for Admin approval.
   */
  private recordAntiCheatViolation(p: OnlinePlayer, reason: string, severity: 'low' | 'medium' | 'high' = 'medium', detail = '', now = Date.now()): boolean {
    if (p.role === 'admin') return false;
    const sql = this.ctx.storage.sql;
    const accRow = sql.exec<{ last_ip: string }>('SELECT last_ip FROM accounts WHERE id = ?', p.id).toArray()[0];
    const ip = accRow?.last_ip || '';
    const existing = sql
      .exec<{ id: string; hits: number }>(
        "SELECT id, hits FROM anticheat_logs WHERE account_id = ? AND reason = ? AND status = 'pending' LIMIT 1",
        p.id,
        reason
      )
      .toArray()[0];
    if (existing) {
      sql.exec(
        'UPDATE anticheat_logs SET hits = ?, detail = ?, ip = ?, created_at = ?, severity = ? WHERE id = ?',
        (existing.hits || 1) + 1,
        detail.slice(0, 160),
        ip,
        now,
        severity,
        existing.id
      );
      this.notifyAdminsAntiCheat();
      return false;
    }
    sql.exec(
      "INSERT INTO anticheat_logs (id, account_id, username, name, ip, reason, severity, status, hits, detail, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, 'pending', 1, ?, ?)",
      `ac_${crypto.randomUUID().slice(0, 10)}`,
      p.id,
      p.username,
      p.name,
      ip,
      reason,
      severity,
      detail.slice(0, 160),
      now
    );
    this.notifyAdminsAntiCheat(`🛡 Anti-Cheat nghi vấn [@${p.username}]: ${reason} — Mở bảng Admin để xem xét duyệt!`);
    return false;
  }

  private spawnInitialEntities() {
    this.entities = [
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
      { id: 'pvp_stele', worldId: 'pvp', kind: 'pvp_stele', name: 'Bảng Phong Thần', zoneId: 'pvp-leaderboard', x: 1920, y: 315, hp: 99999, maxHp: 99999, respawnAt: 0, hitFlashUntil: 0 },
      { id: 'pvp_dummy_1', worldId: 'pvp', kind: 'dummy', name: 'Mộc Nhân Đấu Trường', zoneId: 'pvp-center', x: 3250, y: 1120, hp: 16000, maxHp: 16000, respawnAt: 0, hitFlashUntil: 0 },
      { id: 'pvp_dummy_2', worldId: 'pvp', kind: 'dummy', name: 'Mộc Nhân Đấu Trường', zoneId: 'pvp-center', x: 3340, y: 1120, hp: 16000, maxHp: 16000, respawnAt: 0, hitFlashUntil: 0 },
      { id: 'treasure_1', worldId: 'sect', kind: 'treasure', name: 'Bảo Rương Vọng Tiên', zoneId: 'vong-tien-dinh', x: 2770, y: 265, hp: 1, maxHp: 1, respawnAt: 0, hitFlashUntil: 0 },
      { id: 'treasure_2', worldId: 'sect', kind: 'treasure', name: 'Bảo Rương Linh Mạch', zoneId: 'linh-mach-dong', x: 360, y: 740, hp: 1, maxHp: 1, respawnAt: 0, hitFlashUntil: 0 },
      { id: 'treasure_3', worldId: 'pvp', kind: 'treasure', name: 'Chiến Lợi Bảo Rương', zoneId: 'pvp-center', x: 3420, y: 1080, hp: 1, maxHp: 1, respawnAt: 0, hitFlashUntil: 0 },
    ];
  }

  private createStarterCharacter(accountId: string, name: string, startAsDemoElder: boolean, skinId: string, weaponId = 'kiem') {
    const now = Date.now();
    const realmId = startAsDemoElder ? 6 : 0;
    const tuVi = startAsDemoElder ? 18500 : 20;
    const hp = startAsDemoElder ? 8500 : 900;
    const mp = startAsDemoElder ? 4200 : 450;
    const stones = startAsDemoElder ? 18480 : 600;
    const jade = startAsDemoElder ? 340 : 60;
    const x = 1920;
    const y = startAsDemoElder ? 1270 : 1915;
    const inv = startAsDemoElder
      ? '{"linh_thao":12,"huyen_hoa_thao":2,"tu_khi_dan":3,"hoi_linh_dan":3}'
      : '{"linh_thao":4,"hoi_linh_dan":2,"tu_khi_dan":1}';
    const gongfa = startAsDemoElder
      ? '{"thanh_van_quyet":2,"ngu_loi_kiem_phap":1,"bat_diet_kim_than":1}'
      : '{"thanh_van_quyet":1,"ngu_loi_kiem_phap":0,"bat_diet_kim_than":0}';
    const pets = startAsDemoElder ? '["crane"]' : '[]';
    const petId = startAsDemoElder ? 'crane' : null;
    const qProg = startAsDemoElder ? 8 : 0;
    const starterTalents = rollTalentSlots({ current: [], lockedIndices: [], pityEpic: 0, pityLeg: 0 }).talents;

    this.ctx.storage.sql.exec(
      `INSERT INTO characters (
        account_id, name, realm_id, tu_vi, hp, mp, spirit_stones, immortal_jade,
        x, y, inventory_json, gongfa_json, owned_pets_json, pet_id,
        active_quest_id, quest_progress, sect_id, double_pill_until, tu_linh_buff_until, skin_id, weapon_id, talents_json, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      accountId, name, realmId, tuVi, hp, mp, stones, jade, x, y, inv, gongfa, pets, petId,
      'q_collect_herb', qProg, 'sect_van_mong', 0, 0, skinId, weaponId, JSON.stringify(starterTalents), now
    );
  }

  async fetch(request: Request): Promise<Response> {
    const url = new URL(request.url);
    const sql = this.ctx.storage.sql;

    if (url.pathname === '/api/health') {
      return Response.json({ ok: true, onlinePlayers: this.players.size, runtime: 'cloudflare-do' });
    }

    if (url.pathname === '/api/auth/status') {
      const c = sql.exec<{ c: number }>("SELECT COUNT(*) as c FROM accounts WHERE role = 'admin'").one().c;
      return Response.json({ hasAdmin: c > 0 });
    }

    const clientIp = (
      request.headers.get('CF-Connecting-IP') ||
      request.headers.get('X-Forwarded-For')?.split(',')[0] ||
      ''
    ).trim().slice(0, 64);

    const getBannedIpRecord = (ip: string): { ip: string; account_id: string; reason: string } | null => {
      if (!ip) return null;
      const found = sql
        .exec<{ ip: string; account_id: string; reason: string }>(
          'SELECT ip, account_id, reason FROM banned_ips WHERE ip = ?',
          ip
        )
        .toArray();
      return found[0] || null;
    };

    if (url.pathname === '/api/auth/session') {
      const token = url.searchParams.get('token') || '';
      const rows = token
        ? sql.exec<{ account_id: string; role: string; banned: number; perma_banned: number }>(
            'SELECT s.account_id, a.role, a.banned, a.perma_banned FROM sessions s JOIN accounts a ON a.id = s.account_id WHERE s.token = ?',
            token
          ).toArray()
        : [];
      const ipBan = rows[0] && rows[0].role !== 'admin' ? getBannedIpRecord(clientIp) : null;
      if (rows.length === 0 || rows[0].banned || rows[0].perma_banned || ipBan) {
        if (token) sql.exec('DELETE FROM sessions WHERE token = ?', token);
        return Response.json({ valid: false }, { status: 401 });
      }
      if (clientIp) {
        sql.exec('UPDATE accounts SET last_ip = ? WHERE id = ?', clientIp, rows[0].account_id);
      }
      return Response.json({ valid: true, accountId: rows[0].account_id });
    }

    if (url.pathname === '/api/auth/logout' && request.method === 'POST') {
      const body = (await request.json().catch(() => ({}))) as any;
      if (body.token) sql.exec('DELETE FROM sessions WHERE token = ?', String(body.token));
      return Response.json({ ok: true });
    }

    if (url.pathname === '/api/auth/forgot' && request.method === 'POST') {
      const body = (await request.json().catch(() => ({}))) as any;
      const hintName = String(body.hintName || '').trim().slice(0, 32);
      const note = String(body.note || '').trim().slice(0, 120);
      if (hintName.length < 2) {
        return Response.json({ error: 'Vui lòng nhập tên nhân vật / gợi ý >= 2 ký tự để Admin đối chiếu.' }, { status: 400 });
      }
      const matchByName = sql
        .exec<{ id: string }>(
          "SELECT a.id FROM accounts a JOIN characters c ON c.account_id = a.id WHERE a.is_guest = 0 AND (lower(c.name) LIKE lower(?) OR lower(a.username) LIKE lower(?)) ORDER BY a.last_seen_at DESC LIMIT 1",
          `%${hintName}%`,
          `%${hintName}%`
        )
        .toArray();
      const matchByIp = clientIp
        ? sql
            .exec<{ id: string }>(
              'SELECT id FROM accounts WHERE last_ip = ? AND is_guest = 0 ORDER BY last_seen_at DESC LIMIT 1',
              clientIp
            )
            .toArray()
        : [];
      const matchedId = matchByName[0]?.id || matchByIp[0]?.id || null;
      const reqId = crypto.randomUUID();
      sql.exec(
        "INSERT INTO recovery_requests (id, hint_name, note, matched_account_id, client_ip, status, created_at) VALUES (?, ?, ?, ?, ?, 'pending', ?)",
        reqId,
        hintName,
        note,
        matchedId,
        clientIp,
        Date.now()
      );
      for (const adm of this.players.values()) {
        if (adm.role === 'admin') {
          this.sendToPlayer(adm.id, {
            type: 'toast',
            text: `🔑 Có yêu cầu Quên TK/MK mới từ "${hintName}" — hãy kiểm tra Admin Panel!`,
            tone: 'gold',
          });
          this.sendToPlayer(adm.id, {
            type: 'admin_accounts',
            accounts: this.getAdminAccountSummaries(),
            recoveryRequests: this.getRecoveryRequests(),
          });
        }
      }
      return Response.json({ requestId: reqId, status: 'pending' });
    }

    if (url.pathname === '/api/auth/forgot-status') {
      const reqId = url.searchParams.get('requestId') || '';
      if (!reqId) return Response.json({ error: 'Missing requestId' }, { status: 400 });
      const rows = sql
        .exec<{ status: string; resolved_username: string; temp_password: string }>(
          'SELECT status, resolved_username, temp_password FROM recovery_requests WHERE id = ?',
          reqId
        )
        .toArray();
      if (rows.length === 0) return Response.json({ error: 'Không tìm thấy yêu cầu!' }, { status: 404 });
      const r = rows[0];
      return Response.json({
        status: r.status,
        resolvedUsername: r.status === 'approved' ? r.resolved_username : undefined,
        tempPassword: r.status === 'approved' ? r.temp_password : undefined,
      });
    }

    if (url.pathname === '/api/auth/register' && request.method === 'POST') {
      const body = (await request.json().catch(() => ({}))) as any;
      const uname = String(body.username || '').trim().toLowerCase();
      const pwd = String(body.password || '');
      const dname = String(body.displayName || body.username || '').trim().slice(0, 18);

      if (uname.length < 3 || pwd.length < 4 || dname.length < 2) {
        return Response.json({ error: 'Tài khoản >= 3 ký tự, mật khẩu >= 4 ký tự, đạo hiệu >= 2 ký tự.' }, { status: 400 });
      }
      const existing = sql.exec<{ id: string }>('SELECT id FROM accounts WHERE username = ?', uname).toArray();
      if (existing.length > 0) {
        return Response.json({ error: 'Tên tài khoản đã có đạo hữu sử dụng!' }, { status: 409 });
      }

      const adminCheck = sql.exec<{ c: number }>("SELECT COUNT(*) as c FROM accounts WHERE role = 'admin'").one().c;
      const role = adminCheck === 0 ? 'admin' : 'player';
      const validSkin = resolveAllowedSkin(body.skinId, role);
      const validWeapon = resolveAllowedWeapon(body.weaponId, role);
      const id = crypto.randomUUID();
      const now = Date.now();
      const hash = await hashPassword(pwd);

      const regIpBan = getBannedIpRecord(clientIp);
      if (regIpBan) {
        return Response.json(
          { error: `IP của bạn đã bị Admin phong ấn vĩnh viễn (${regIpBan.reason || 'Vi phạm'}) — không thể tạo tài khoản mới!` },
          { status: 403 }
        );
      }

      sql.exec(
        'INSERT INTO accounts (id, username, password_hash, display_name, role, is_guest, last_ip, created_at, last_seen_at) VALUES (?, ?, ?, ?, ?, 0, ?, ?, ?)',
        id, uname, hash, dname, role, clientIp, now, now
      );
      this.createStarterCharacter(id, dname, false, validSkin, validWeapon);
      if (role === 'admin') {
        sql.exec("UPDATE characters SET title_id = 'thien_dao' WHERE account_id = ?", id);
      }

      const token = crypto.randomUUID();
      sql.exec('INSERT INTO sessions (token, account_id, created_at) VALUES (?, ?, ?)', token, id, now);
      return Response.json({ token, accountId: id, displayName: dname, role });
    }

    if (url.pathname === '/api/auth/login' && request.method === 'POST') {
      const body = (await request.json().catch(() => ({}))) as any;
      const uname = String(body.username || '').trim().toLowerCase();
      const pwd = String(body.password || '');
      const rows = sql.exec<{ id: string; password_hash: string; display_name: string; role: string; banned: number; perma_banned: number; ban_reason: string }>(
        'SELECT id, password_hash, display_name, role, banned, perma_banned, ban_reason FROM accounts WHERE username = ?',
        uname
      ).toArray();
      if (rows.length === 0 || !(await verifyPassword(pwd, rows[0].password_hash))) {
        return Response.json({ error: 'Sai tài khoản hoặc mật khẩu!' }, { status: 401 });
      }
      const row = rows[0];
      const loginIpBan = row.role !== 'admin' ? getBannedIpRecord(clientIp) : null;
      if (row.banned || row.perma_banned || loginIpBan) {
        const msgReason = row.ban_reason || loginIpBan?.reason || 'Vi phạm quy tắc';
        return Response.json(
          {
            error:
              row.perma_banned || loginIpBan
                ? `Tài khoản/IP đã bị Admin phong ấn VĨNH VIỄN: ${msgReason}`
                : `Tài khoản đã bị Admin phong ấn: ${msgReason}`,
          },
          { status: 403 }
        );
      }
      if (clientIp) {
        sql.exec('UPDATE accounts SET last_ip = ? WHERE id = ?', clientIp, row.id);
      }
      const token = crypto.randomUUID();
      sql.exec('INSERT INTO sessions (token, account_id, created_at) VALUES (?, ?, ?)', token, row.id, Date.now());
      return Response.json({ token, accountId: row.id, displayName: row.display_name, role: row.role });
    }

    if (url.pathname === '/api/auth/guest' && request.method === 'POST') {
      const guestIpBan = getBannedIpRecord(clientIp);
      if (guestIpBan) {
        return Response.json(
          { error: `IP của bạn đã bị Admin phong ấn vĩnh viễn (${guestIpBan.reason || 'Vi phạm'}) — không thể tạo tài khoản mới!` },
          { status: 403 }
        );
      }
      const body = (await request.json().catch(() => ({}))) as any;
      const suffix = Math.floor(100 + Math.random() * 899);
      const dname = String(body.displayName || '').trim().slice(0, 18) || (body.preset === 'lampham' ? 'Lâm Phàm' : `Đạo Hữu ${suffix}`);
      const validSkin = resolveAllowedSkin(body.skinId, 'player');
      const validWeapon = resolveAllowedWeapon(body.weaponId, 'player');
      const id = crypto.randomUUID();
      const uname = `guest_${id.slice(0, 10)}`;
      const now = Date.now();
      const hash = await hashPassword(id);

      sql.exec(
        "INSERT INTO accounts (id, username, password_hash, display_name, role, is_guest, last_ip, created_at, last_seen_at) VALUES (?, ?, ?, ?, 'player', 1, ?, ?, ?)",
        id, uname, hash, dname, clientIp, now, now
      );
      this.createStarterCharacter(id, dname, body.preset === 'lampham', validSkin, validWeapon);

      const token = crypto.randomUUID();
      sql.exec('INSERT INTO sessions (token, account_id, created_at) VALUES (?, ?, ?)', token, id, now);
      return Response.json({ token, accountId: id, displayName: dname, role: 'player' });
    }

    if (url.pathname === '/ws' && request.headers.get('Upgrade') === 'websocket') {
      const token = url.searchParams.get('token') || '';
      const sess = sql.exec<{ account_id: string; role: string; banned: number; perma_banned: number }>(
        'SELECT s.account_id, a.role, a.banned, a.perma_banned FROM sessions s JOIN accounts a ON a.id = s.account_id WHERE s.token = ?',
        token
      ).toArray();
      const wsIpBan = sess[0] && sess[0].role !== 'admin' ? getBannedIpRecord(clientIp) : null;
      if (sess.length === 0 || sess[0].banned || sess[0].perma_banned || wsIpBan) {
        if (token) sql.exec('DELETE FROM sessions WHERE token = ?', token);
        return new Response(sess[0]?.banned || sess[0]?.perma_banned || wsIpBan ? 'Account Banned' : 'Unauthorized', {
          status: sess[0]?.banned || sess[0]?.perma_banned || wsIpBan ? 403 : 401,
        });
      }
      if (clientIp) {
        sql.exec('UPDATE accounts SET last_ip = ? WHERE id = ?', clientIp, sess[0].account_id);
      }
      const accountId = sess[0].account_id;
      const pair = new WebSocketPair();
      const [client, server] = Object.values(pair);

      this.ctx.acceptWebSocket(server, [`acc:${accountId}`]);
      server.serializeAttachment({ accountId });

      const offlineReport = this.loadPlayerIntoMemory(accountId);
      const player = this.players.get(accountId);
      if (player) {
        const acSalt = crypto.randomUUID().replace(/-/g, '').slice(0, 16);
        const nowWs = Date.now();
        this.acState.set(accountId, {
          salt: acSalt,
          lastSeq: 0,
          hasVerifiedSigned: false,
          score: 0,
          winStart: nowWs,
          msgCount: 0,
          typeCounts: {},
          lastMoveX: player.x,
          lastMoveY: player.y,
          lastMoveAt: nowWs,
          lastMoveWorld: player.worldId,
          speedHits: 0,
          speedWinAt: nowWs,
          spamHits: 0,
          spamWinAt: nowWs,
          staleToastAt: 0,
        });
        const initMsg: ServerMessage = {
          type: 'init',
          self: this.toPrivate(player),
          players: this.getPublicPlayers(player.worldId),
          entities: this.entities.filter((e) => e.worldId === player.worldId),
          chats: this.getRecentChats(),
          sects: this.getSects(),
          market: this.getMarketListings(),
          leaderboard: this.getLeaderboard(),
          inkStrokes: this.inkStrokes.filter((s) => s.worldId === player.worldId && s.expiresAt > nowWs),
          offlineReport,
          acSalt,
          serverTime: nowWs,
          clientRev: '20261227-v15',
        };
        server.send(JSON.stringify(initMsg));
        if (url.searchParams.get('cv') !== '20261227-v15') {
          server.send(
            JSON.stringify({
              type: 'toast',
              text: 'Đã có bản cập nhật (Vương Lâm Đỏ Máu, Lướt [Shift], Reticle & Combat Polish)! Hãy Ctrl+F5 nếu chưa tự cập nhật!',
              tone: 'gold',
            })
          );
        }
      }

      await this.scheduleNextAlarm(Date.now(), true);
      return new Response(null, { status: 101, webSocket: client });
    }

    return new Response('Not Found', { status: 404 });
  }

  private loadPlayerIntoMemory(accountId: string): { seconds: number; tuViGained: number } | undefined {
    // Preserve active live player session (e.g. mobile WS reconnect mid-Glitch/Trial fight!)
    if (this.players.has(accountId)) {
      return undefined;
    }
    const sql = this.ctx.storage.sql;
    const rows = sql.exec<any>('SELECT * FROM characters WHERE account_id = ?', accountId).toArray();
    const accs = sql.exec<{ username: string; last_seen_at: number; role: string; banned: number; muted: number }>('SELECT username, last_seen_at, role, banned, muted FROM accounts WHERE id = ?', accountId).toArray();
    if (rows.length === 0 || accs.length === 0 || accs[0].banned) return undefined;

    const row = rows[0];
    const acc = accs[0];
    const now = Date.now();
    const realm = REALMS[Math.min(REALMS.length - 1, row.realm_id)];
    let offlineReport: { seconds: number; tuViGained: number } | undefined;
    const awaySec = Math.floor((now - acc.last_seen_at) / 1000);
    let initialTuVi = row.tu_vi;
    if (awaySec >= 30 && awaySec < 86400 * 30) {
      const cappedSec = Math.min(awaySec, 12 * 3600);
      const gained = Math.round(cappedSec * realm.qiPerSec * 0.35);
      if (gained > 0) {
        initialTuVi = Math.min(realm.maxTuVi, initialTuVi + gained);
        offlineReport = { seconds: cappedSec, tuViGained: gained };
      }
    }

    const worldId: WorldId = row.world_id === 'pvp' ? 'pvp' : isSeaWorld(row.world_id) ? row.world_id : 'sect';
    if (isSeaWorld(worldId)) {
      this.ensureSeaWorldEntities(worldId);
    }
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
      sql.exec('UPDATE characters SET talents_json = ? WHERE account_id = ?', JSON.stringify(talents), accountId);
    }

    let adminBonus: AdminBonusStats = {};
    try {
      const parsedAb = JSON.parse(row.admin_bonus_json || '{}');
      if (parsedAb && typeof parsedAb === 'object') adminBonus = parsedAb;
    } catch {
      adminBonus = {};
    }

    let statPoints: StatPoints = { vit: 0, str: 0, agi: 0, spi: 0 };
    try {
      const ps = JSON.parse(row.stat_points_json || '{}');
      if (ps && typeof ps === 'object') {
        statPoints = {
          vit: Math.max(0, Number(ps.vit) || 0),
          str: Math.max(0, Number(ps.str) || 0),
          agi: Math.max(0, Number(ps.agi) || 0),
          spi: Math.max(0, Number(ps.spi) || 0),
        };
      }
    } catch {
      // default
    }

    let equipment: EquipmentMap = {};
    try {
      const pe = JSON.parse(row.equipment_json || '{}');
      if (pe && typeof pe === 'object') equipment = pe;
    } catch {
      equipment = {};
    }

    let claimedAchievements: string[] = [];
    try {
      const pa = JSON.parse(row.achievements_json || '[]');
      if (Array.isArray(pa)) claimedAchievements = pa.filter((x): x is string => typeof x === 'string');
    } catch {
      claimedAchievements = [];
    }

    const rawLevel = Math.floor(row.level || 1);
    const level = normalizeLegacyLevel(rawLevel);
    const exp = rawLevel > MAX_LEVEL ? 0 : Math.max(0, Math.floor(row.exp || 0));
    const maxPts = getTotalStatPoints(level);
    const spentPts = statPoints.vit + statPoints.str + statPoints.agi + statPoints.spi;
    if (spentPts > maxPts) {
      statPoints = { vit: 0, str: 0, agi: 0, spi: 0 };
    }
    if (rawLevel > MAX_LEVEL || spentPts > maxPts) {
      sql.exec(
        'UPDATE characters SET level = ?, exp = ?, stat_points_json = ? WHERE account_id = ?',
        level,
        exp,
        JSON.stringify(statPoints),
        accountId
      );
    }
    const partnerId: string | null = row.partner_id || null;
    const partnerName = partnerId ? this.getPlayerDisplayName(partnerId) : null;

    let minigameStats: MinigameStats = {
      fishCaught: 0,
      fishSpecies: [],
      bestTrigramFloor: 0,
      perfectPills: 0,
      stonesCutToday: 0,
      stonesCutDate: '',
      totalStonesCut: 0,
      jackpots: 0,
      claimedMilestones: [],
    };
    try {
      const pmg = JSON.parse(row.minigame_stats_json || '{}');
      if (pmg && typeof pmg === 'object') {
        minigameStats = {
          fishCaught: Math.max(0, Number(pmg.fishCaught) || 0),
          fishSpecies: Array.isArray(pmg.fishSpecies) ? pmg.fishSpecies.filter((x: unknown): x is string => typeof x === 'string') : [],
          bestTrigramFloor: Math.max(0, Number(pmg.bestTrigramFloor) || 0),
          perfectPills: Math.max(0, Number(pmg.perfectPills) || 0),
          stonesCutToday: Math.max(0, Number(pmg.stonesCutToday) || 0),
          stonesCutDate: typeof pmg.stonesCutDate === 'string' ? pmg.stonesCutDate : '',
          totalStonesCut: Math.max(0, Number(pmg.totalStonesCut) || 0),
          jackpots: Math.max(0, Number(pmg.jackpots) || 0),
          claimedMilestones: Array.isArray(pmg.claimedMilestones) ? pmg.claimedMilestones.filter((x: unknown): x is string => typeof x === 'string') : [],
        };
      }
    } catch {
      // default
    }

    const player: OnlinePlayer = {
      id: accountId,
      username: acc.username,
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
      level,
      exp,
      maxExp: expForLevel(level),
      towerFloor: Math.max(0, Math.floor(row.tower_floor || 0)),
      statPoints,
      statPointsFree: getFreeStatPoints(level, statPoints),
      equipment,
      claimedAchievements,
      perfectDodges: Math.max(0, Math.floor(row.perfect_dodges || 0)),
      partnerId,
      partnerName,
      partnerRequestFrom: null,
      overdriveCharge: 0,
      overdriveUntil: 0,
      lastComboAt: 0,
      minigameStats,
      activeTowerFloor: 0,
      stunnedUntil: 0,
      deviationKind: 'none',
      deviationUntil: 0,
      weaponId: resolveAllowedWeapon(row.weapon_id, role, unlockedSkins),
      worldId,
      realmId: row.realm_id,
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
      lastQiGrantAt: now,
      lastAutoAttackAt: now,
      lastSavedAt: now,
      lastTeleportAt: 0,
      lastGrandEncounterAt: now,
      castAnimUntil: 0,
      breakthroughAnimUntil: 0,
      comboCount: 0,
      moveSeq: 0,
    };

    this.computeStats(player, now);
    const cachedGlitch = this.glitchReconnectCache.get(accountId);
    const dbGlitchRows = this.ctx.storage.sql
      .exec<{
        glitch_inst_id: string;
        x: number;
        y: number;
        hp: number;
        mp: number;
        boss_hp: number;
        boss_max_hp: number;
        boss_phase: number;
        mock_tier: number;
        is_clone: number;
        updated_at: number;
      }>('SELECT * FROM glitch_sessions WHERE account_id = ?', accountId)
      .toArray();
    const dbGlitch = dbGlitchRows[0];
    if (cachedGlitch && cachedGlitch.expiresAt > now) {
      this.glitchReconnectCache.delete(accountId);
      player.worldId = 'glitch';
      player.glitchInstId = cachedGlitch.glitchInstId;
      player.x = cachedGlitch.x;
      player.y = cachedGlitch.y;
      player.hp = Math.max(100, Math.min(player.maxHp, cachedGlitch.hp));
      player.mp = Math.max(50, Math.min(player.maxMp, cachedGlitch.mp));
      player.lastTeleportAt = now;
      const hasBoss = this.entities.some((e) => e.worldId === 'glitch' && e.kind === 'unknown_boss' && e.ownerId === cachedGlitch.glitchInstId && e.hp > 0);
      if (!hasBoss) {
        this.spawnUnknownInstance(cachedGlitch.glitchInstId, player, now, cachedGlitch.glitchInstId !== player.id);
      }
    } else if (dbGlitch && now - dbGlitch.updated_at < 600_000) {
      player.worldId = 'glitch';
      player.glitchInstId = dbGlitch.glitch_inst_id || player.id;
      player.x = dbGlitch.x || GLITCH_SPAWN.x;
      player.y = dbGlitch.y || GLITCH_SPAWN.y;
      player.hp = Math.max(100, Math.min(player.maxHp, dbGlitch.hp || player.maxHp));
      player.mp = Math.max(50, Math.min(player.maxMp, dbGlitch.mp || player.maxMp));
      player.lastTeleportAt = now;
      const hasBoss = this.entities.some(
        (e) =>
          e.worldId === 'glitch' &&
          (e.kind === 'unknown_boss' || e.kind === 'ss2_key_drop') &&
          e.ownerId === player.glitchInstId
      );
      if (!hasBoss) {
        if (dbGlitch.boss_hp > 0) {
          this.spawnUnknownInstance(player.glitchInstId, player, now, Boolean(dbGlitch.is_clone));
          const spawned = this.entities.find(
            (e) => e.worldId === 'glitch' && e.kind === 'unknown_boss' && e.ownerId === player.glitchInstId
          );
          if (spawned) {
            spawned.maxHp = Math.max(1000, dbGlitch.boss_max_hp || spawned.maxHp);
            spawned.hp = Math.max(1, Math.min(spawned.maxHp, dbGlitch.boss_hp));
            spawned.unknownPhase = (dbGlitch.boss_phase === 3 ? 3 : dbGlitch.boss_phase === 2 ? 2 : 1) as 1 | 2 | 3;
          }
        } else {
          this.entities.push({
            id: `ss2_key_drop_${player.glitchInstId}_${now}`,
            worldId: 'glitch',
            ownerId: player.glitchInstId,
            kind: 'ss2_key_drop',
            name: '🔑 Chìa Khóa SS2',
            zoneId: 'glitch-arena',
            x: GLITCH_BOSS_SPAWN.x,
            y: GLITCH_BOSS_SPAWN.y,
            hp: 1,
            maxHp: 1,
            respawnAt: 0,
            hitFlashUntil: 0,
          });
        }
      }
    }
    const cachedSs2 = this.ss2ReconnectCache.get(accountId);
    if (cachedSs2 && cachedSs2.expiresAt > now) {
      this.ss2ReconnectCache.delete(accountId);
      const rInst = cachedSs2.instId || player.id;
      player.worldId = 'ss2';
      player.glitchInstId = rInst;
      player.x = cachedSs2.x;
      player.y = cachedSs2.y;
      player.hp = Math.max(100, Math.min(player.maxHp, cachedSs2.hp));
      player.mp = Math.max(50, Math.min(player.maxMp, cachedSs2.mp));
      player.lastTeleportAt = now;
      if (!this.entities.some((e) => e.worldId === 'ss2' && e.kind === 'tam_nguyet_boss' && e.ownerId === rInst)) {
        this.spawnTamNguyetBoss(player, now, rInst, cachedSs2.bossHp, cachedSs2.bossMaxHp, cachedSs2.phase, cachedSs2.freedNpcs);
      }
    }
    this.players.set(accountId, player);
    return offlineReport;
  }

  async webSocketMessage(ws: WebSocket, message: string | ArrayBuffer): Promise<void> {
    const att = ws.deserializeAttachment() as { accountId?: string } | null;
    const accountId = att?.accountId;
    if (!accountId) return;
    if (!this.players.has(accountId)) {
      this.loadPlayerIntoMemory(accountId);
    }
    try {
      const text = typeof message === 'string' ? message : new TextDecoder().decode(message);
      if (text.length > 16384) return;
      const parsed = JSON.parse(text) as ClientMessage & { _sq?: number; _sig?: string };
      const player = this.players.get(accountId);
      const nowMs = Date.now();
      if (player && player.role !== 'admin') {
        const st = this.acState.get(accountId);
        if (st) {
          // 1. Per-second packet flood limiter
          if (nowMs - st.winStart >= 1000) {
            st.winStart = nowMs;
            st.msgCount = 0;
            st.typeCounts = {};
          }
          st.msgCount += 1;
          const mType = String(parsed?.type || '');
          st.typeCounts[mType] = (st.typeCounts[mType] || 0) + 1;
          if (st.msgCount > 70 || (mType === 'basic_attack' && st.typeCounts[mType] > 12) || (mType === 'interact' && st.typeCounts[mType] > 10)) {
            if (nowMs - st.spamWinAt > 20000) {
              st.spamWinAt = nowMs;
              st.spamHits = 1;
            } else {
              st.spamHits += 1;
            }
            if (st.spamHits === 4) {
              this.recordAntiCheatViolation(player, 'Spam Gói Tin / Macro Liên Tục', 'medium', `type=${mType} cnt=${st.typeCounts[mType]} total=${st.msgCount}/s`, nowMs);
            }
            return;
          }
          // 2. Cryptographic session packet signature verification
          // Note: stale cached clients without _sq/_sig are gently asked to refresh (NEVER banned!)
          const sensitive =
            mType === 'basic_attack' ||
            mType === 'cast_skill' ||
            mType === 'interact' ||
            mType === 'breakthrough' ||
            mType === 'enter_breakthrough_trial' ||
            mType === 'enter_glitch_world' ||
            mType === 'enter_ss2_world' ||
            mType === 'teleport_world' ||
            mType === 'forge_equipment' ||
            mType === 'use_item' ||
            mType === 'market_list' ||
            mType === 'send_gift_player' ||
            mType === 'allocate_stat';
          const hasSigFields = parsed._sq !== undefined || parsed._sig !== undefined;
          if (sensitive && st.salt) {
            if (!hasSigFields && !st.hasVerifiedSigned) {
              if (nowMs - st.staleToastAt > 15000) {
                st.staleToastAt = nowMs;
                this.sendToPlayer(player.id, { type: 'toast', text: '🔄 Game vừa cập nhật bản mới — vui lòng tải lại trang (F5) để tiếp tục!', tone: 'info' });
              }
              return;
            }
            const sq = Number(parsed._sq);
            const sig = typeof parsed._sig === 'string' ? parsed._sig : '';
            const expected = Number.isInteger(sq) ? acComputeSig(st.salt, sq, mType) : '';
            if (!Number.isInteger(sq) || sq <= st.lastSeq || sig !== expected) {
              this.recordAntiCheatViolation(player, 'Giả Mạo Gói Tin Console', 'high', `Chặn gói ${mType} sai chữ ký (sq=${sq})`, nowMs);
              return;
            }
            st.hasVerifiedSigned = true;
            st.lastSeq = sq;
          } else if (hasSigFields && Number.isInteger(Number(parsed._sq)) && Number(parsed._sq) > st.lastSeq) {
            const sq = Number(parsed._sq);
            if (typeof parsed._sig === 'string' && parsed._sig === acComputeSig(st.salt, sq, mType)) {
              st.hasVerifiedSigned = true;
              st.lastSeq = sq;
            }
          }
        }
      }
      this.handleMessage(accountId, ws, parsed);
      await this.scheduleNextAlarm(Date.now(), false);
    } catch {
      // ignore malformed
    }
  }

  async webSocketClose(ws: WebSocket): Promise<void> {
    const att = ws.deserializeAttachment() as { accountId?: string } | null;
    if (att?.accountId) {
      const remaining = this.ctx.getWebSockets(`acc:${att.accountId}`).filter((s) => s !== ws);
      if (remaining.length === 0) {
        const p = this.players.get(att.accountId);
        this.clearPlayerTrialBoss(att.accountId);
        if (p) {
          if (p.worldId === 'glitch' && p.hp > 0) {
            this.glitchReconnectCache.set(att.accountId, {
              x: p.x,
              y: p.y,
              hp: p.hp,
              mp: p.mp,
              glitchInstId: p.glitchInstId || p.id,
              expiresAt: Date.now() + 600000,
            });
          } else if (p.worldId === 'ss2' && p.hp > 0) {
            const sInst = p.glitchInstId || p.id;
            const tb = this.entities.find((e) => e.worldId === 'ss2' && e.kind === 'tam_nguyet_boss' && e.ownerId === sInst);
            const tbr = this.tamNguyetBrains.get(sInst);
            this.ss2ReconnectCache.set(att.accountId, {
              instId: sInst,
              x: p.x,
              y: p.y,
              hp: p.hp,
              mp: p.mp,
              bossHp: tb ? tb.hp : computeTamNguyetMaxHp(p.combatPower, this.getEffectiveAtk(p)),
              bossMaxHp: tb ? tb.maxHp : computeTamNguyetMaxHp(p.combatPower, this.getEffectiveAtk(p)),
              phase: tbr ? tbr.phase : 1,
              freedNpcs: tbr ? [...tbr.freedNpcs] : [],
              expiresAt: Date.now() + 600000,
            });
          }
          this.persistPlayer(p);
          this.ctx.storage.sql.exec('UPDATE accounts SET last_seen_at = ? WHERE id = ?', Date.now(), p.id);
          this.players.delete(att.accountId);
        }
      }
    }
  }

  async webSocketError(ws: WebSocket): Promise<void> {
    await this.webSocketClose(ws);
  }

  private async scheduleNextAlarm(nowMs: number, force = false): Promise<void> {
    if (this.ctx.getWebSockets().length === 0) return;
    const hasGlitchFight = Array.from(this.players.values()).some((p) => p.worldId === 'glitch' || p.worldId === 'ss2');
    const hasAggro = this.entities.some((e) => e.aggro && e.hp > 0);
    const inCombat = hasAggro || nowMs - this.lastCombatAt < 6500;
    const anyMoving = Array.from(this.players.values()).some((p) => Math.hypot(p.vx, p.vy) > 5);
    const isActive = anyMoving || nowMs - this.lastInputAt < 16000;
    const delay = hasGlitchFight ? 240 : inCombat ? 1150 : isActive ? 3200 : 18000;
    const targetAt = nowMs + delay;
    if (force || this.nextAlarmAt === 0 || targetAt + 250 < this.nextAlarmAt) {
      this.nextAlarmAt = targetAt;
      await this.ctx.storage.setAlarm(targetAt);
    }
  }

  async alarm(): Promise<void> {
    const sockets = this.ctx.getWebSockets();
    if (sockets.length === 0) {
      this.nextAlarmAt = 0;
      return;
    }
    try {
      this.tick();
    } catch {
      // Never let a transient tick exception reset the Durable Object and kick players!
    }
    await this.scheduleNextAlarm(Date.now(), true);
  }

  private getSectName(sectId: string | null): string | null {
    if (!sectId) return null;
    const rows = this.ctx.storage.sql.exec<{ name: string }>('SELECT name FROM sects WHERE id = ?', sectId).toArray();
    return rows.length ? rows[0].name : null;
  }

  private getPlayerDisplayName(accountId: string): string | null {
    const live = this.players.get(accountId);
    if (live) return live.name;
    const rows = this.ctx.storage.sql.exec<{ name: string }>('SELECT name FROM characters WHERE account_id = ?', accountId).toArray();
    return rows.length ? rows[0].name : null;
  }

  private isNearPartner(p: OnlinePlayer): boolean {
    if (!p.partnerId) return false;
    const partner = this.players.get(p.partnerId);
    if (!partner || partner.worldId !== p.worldId) return false;
    return Math.hypot(partner.x - p.x, partner.y - p.y) <= PARTNER_BUFF_RADIUS;
  }

  private grantExp(p: OnlinePlayer, baseExp: number, now: number) {
    if (baseExp <= 0 || p.level >= MAX_LEVEL) return;
    const partnerMult = this.isNearPartner(p) ? 1 + PARTNER_EXP_BONUS_PCT / 100 : 1;
    const gain = Math.max(1, Math.round(baseExp * partnerMult));
    const res = applyExpGain(p.level, p.exp, gain);
    p.level = res.level;
    p.exp = res.exp;
    p.maxExp = expForLevel(p.level);
    p.statPointsFree = getFreeStatPoints(p.level, p.statPoints);
    if (res.levelsGained > 0) {
      this.computeStats(p, now);
      if (p.level % 10 === 0) {
        p.hp = p.maxHp;
        p.mp = p.maxMp;
      }
      this.pendingVfx.push({
        id: crypto.randomUUID(),
        worldId: p.worldId,
        ownerId: p.worldId === 'trial' ? p.id : undefined,
        kind: 'dotpha',
        x: p.x,
        y: p.y,
      });
      this.pendingTexts.push({
        id: crypto.randomUUID(),
        worldId: p.worldId,
        ownerId: p.worldId === 'trial' ? p.id : undefined,
        x: p.x,
        y: p.y - 58,
        text: `⭐ LÊN CẤP Lv.${p.level}! (+${res.levelsGained * 10} Tiềm Năng)`,
        color: '#ffe27a',
        kind: 'system',
      });
      if ([15, 25, 36, 48, 60, 74, 88, 104, 122, 142, 165, 192, 220, 250].includes(p.level)) {
        this.pushChat('system', 'sys', 'Thiên Đạo', 'CẤP ĐỘ', '#f5c451', `🌟 ${p.name} (@${p.username}) vừa đột phá mốc Cấp Độ Lv.${p.level}!`);
      }
    }
  }

  private getWorldBossBanner(): WorldBossBannerState | null {
    return null;
  }

  private spawnWorldBoss(_now: number, _triggeredByAdmin = false) {
    return false;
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
    const lvBonus = computeLevelBonus(p.level);
    const statBonus = computeAllocatedStatBonus(p.statPoints);
    const eqBonus = computeEquipmentBonus(p.equipment);
    const ab = p.adminBonus || {};
    qiBonusPct += tSum.qiPct + statBonus.qiPct + eqBonus.qiPct + (ab.qiPct || 0);
    hpBonusPct += tSum.hpPct;
    atkBonusPct += tSum.atkPct + tSum.weaponDmgPct;
    p.talentSpeedPct = tSum.speedPct + statBonus.speedPct;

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
    if (this.isNearPartner(p)) mult = Number((mult * (1 + PARTNER_QI_BONUS_PCT / 100)).toFixed(2));
    if (
      this.worldEvent &&
      this.worldEvent.endsAt > now &&
      this.worldEvent.kind === 'qi_tide' &&
      p.worldId === 'sect' &&
      (!this.worldEvent.zoneId || zone.id === this.worldEvent.zoneId)
    ) {
      mult = Number((mult * 3.0).toFixed(2));
    }
    if (p.role === 'admin') mult = Number((mult * 1.5).toFixed(2));

    p.maxHp = Math.max(100, Math.round((realm.maxHp + lvBonus.hp + statBonus.hp + eqBonus.hp) * (1 + hpBonusPct / 100)) + (ab.hp || 0));
    p.maxMp = Math.max(50, realm.maxMp + lvBonus.mp + statBonus.mp + eqBonus.mp + (ab.mp || 0));
    p.maxTuVi = realm.maxTuVi;
    p.maxExp = expForLevel(p.level);
    p.statPointsFree = getFreeStatPoints(p.level, p.statPoints);
    p.hp = Math.min(p.hp, p.maxHp);
    p.mp = Math.min(p.mp, p.maxMp);

    const activeDeviation = (p.deviationUntil || 0) > now ? p.deviationKind : 'none';
    const tauHoaAtkMult = activeDeviation === 'tau_hoa' ? 1.35 : 1;
    const overdriveAtkMult = (p.overdriveUntil || 0) > now ? 1.35 : 1;
    const injuredQiMult = activeDeviation === 'injured' ? 0.8 : 1;

    const effectiveAtk = Math.max(1, Math.round((realm.baseAtk + lvBonus.atk + statBonus.atk + eqBonus.atk) * (1 + atkBonusPct / 100) * tauHoaAtkMult * overdriveAtkMult) + (ab.atk || 0));
    const wDef = getWeaponDef(p.weaponId);
    p.atk = effectiveAtk;
    p.critChance = Number(Math.min(0.75, Math.max(0.01, wDef.basicAttack.critChance + p.realmId * 0.003 + (p.weaponLevel || 0) * 0.008 + (tSum.critChancePct + statBonus.critPct + eqBonus.critPct + (ab.critPct || 0)) / 100)).toFixed(3));
    p.qiPerSec = Math.max(1, Math.round(realm.qiPerSec * Math.max(0.5, 1 + qiBonusPct / 100) * injuredQiMult));
    p.qiMultiplier = Number(mult.toFixed(1));
    p.combatPower = Math.round(
      p.maxHp * 1.8 * (1 + (tSum.defPct + statBonus.defPct) / 200) +
        p.maxMp * 1.4 +
        effectiveAtk * 32 +
        (p.realmId + 1) * 450 +
        p.level * 120 +
        (p.weaponLevel || 0) * 380 +
        (p.petId ? 1200 : 0) +
        (p.chaosStacks || 0) * 1800
    );
  }

  private getEffectiveAtk(p: OnlinePlayer): number {
    return p.atk || REALMS[Math.min(REALMS.length - 1, Math.max(0, p.realmId))].baseAtk;
  }

  private persistPlayer(p: OnlinePlayer) {
    this.ctx.storage.sql.exec(
      `UPDATE characters SET
        name = ?, skin_id = ?, weapon_id = ?, world_id = ?, realm_id = ?, tu_vi = ?, hp = ?, mp = ?,
        spirit_stones = ?, immortal_jade = ?, x = ?, y = ?,
        inventory_json = ?, gongfa_json = ?, owned_pets_json = ?, pet_id = ?,
        active_quest_id = ?, quest_progress = ?, sect_id = ?,
        double_pill_until = ?, tu_linh_buff_until = ?, tribulation_buff_until = ?, pvp_kills = ?, combat_power = ?, god_mode = ?,
        title_id = ?, bio = ?, last_checkin_day = ?, checkin_streak = ?,
        beasts_killed = ?, pills_crafted = ?, treasures_opened = ?, weapon_level = ?, unlocked_skins_json = ?,
        talents_json = ?, pity_epic = ?, pity_leg = ?, chaos_stacks = ?, admin_bonus_json = ?,
        level = ?, exp = ?, tower_floor = ?, stat_points_json = ?, equipment_json = ?, achievements_json = ?, perfect_dodges = ?, partner_id = ?, minigame_stats_json = ?,
        updated_at = ?
      WHERE account_id = ?`,
      p.name, p.skinId, p.weaponId, p.worldId === 'trial' || p.worldId === 'glitch' || p.worldId === 'ss2' || p.worldId === 'backrooms_l0' ? 'sect' : p.worldId, p.realmId, p.tuVi, p.hp, p.mp, p.spiritStones, p.immortalJade,
      p.worldId === 'trial' || p.worldId === 'glitch' || p.worldId === 'ss2' || p.worldId === 'backrooms_l0' ? 1920 : p.x > WORLD_WIDTH - 40 ? 3580 : p.x, p.worldId === 'trial' || p.worldId === 'glitch' || p.worldId === 'ss2' || p.worldId === 'backrooms_l0' ? 1270 : p.x > WORLD_WIDTH - 40 ? 555 : p.y, JSON.stringify(p.inventory), JSON.stringify(p.gongfa), JSON.stringify(p.ownedPets), p.petId,
      p.activeQuestId, p.questProgress, p.sectId, p.doublePillUntil, p.tuLinhBuffUntil, p.tribulationBuffUntil, p.pvpKills, p.combatPower, p.godMode ? 1 : 0,
      p.titleId, p.bio, p.lastCheckinDay, p.checkinStreak, p.beastsKilled, p.pillsCrafted, p.treasuresOpened, p.weaponLevel || 0,
      JSON.stringify(p.unlockedSkins || []),
      JSON.stringify(p.talents || []),
      p.pityEpic || 0,
      p.pityLeg || 0,
      p.chaosStacks || 0,
      JSON.stringify(p.adminBonus || {}),
      p.level || 1,
      p.exp || 0,
      p.towerFloor || 0,
      JSON.stringify(p.statPoints || { vit: 0, str: 0, agi: 0, spi: 0 }),
      JSON.stringify(p.equipment || {}),
      JSON.stringify(p.claimedAchievements || []),
      p.perfectDodges || 0,
      p.partnerId || null,
      JSON.stringify(p.minigameStats || {}),
      Date.now(), p.id
    );
    this.saveGlitchSessionSql(p);
  }

  private saveGlitchSessionSql(p: OnlinePlayer) {
    if (p.worldId !== 'glitch') return;
    const instId = p.glitchInstId || p.id;
    const boss = this.entities.find(
      (e) => e.worldId === 'glitch' && e.kind === 'unknown_boss' && e.ownerId === instId
    );
    const hasKey = this.entities.some(
      (e) => e.worldId === 'glitch' && e.kind === 'ss2_key_drop' && e.ownerId === instId
    );
    const bossHp = boss ? boss.hp : hasKey ? 0 : UNKNOWN_BASE_HP;
    const bossMaxHp = boss ? boss.maxHp : UNKNOWN_BASE_HP;
    const bossPhase = boss?.unknownPhase || 1;
    const mockTier = boss?.mockTier || 0;
    const isClone = instId !== p.id ? 1 : 0;
    this.ctx.storage.sql.exec(
      `INSERT INTO glitch_sessions (account_id, glitch_inst_id, x, y, hp, mp, boss_hp, boss_max_hp, boss_phase, mock_tier, is_clone, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(account_id) DO UPDATE SET
         glitch_inst_id = excluded.glitch_inst_id,
         x = excluded.x,
         y = excluded.y,
         hp = excluded.hp,
         mp = excluded.mp,
         boss_hp = excluded.boss_hp,
         boss_max_hp = excluded.boss_max_hp,
         boss_phase = excluded.boss_phase,
         mock_tier = excluded.mock_tier,
         is_clone = excluded.is_clone,
         updated_at = excluded.updated_at`,
      p.id, instId, p.x, p.y, p.hp, p.mp, bossHp, bossMaxHp, bossPhase, mockTier, isClone, Date.now()
    );
  }

  private clearGlitchSessionSql(accountId: string) {
    this.ctx.storage.sql.exec('DELETE FROM glitch_sessions WHERE account_id = ?', accountId);
  }

  private toPublic(p: OnlinePlayer): PlayerPublicState;
  private toPublic(p: OnlinePlayer, lite: boolean): Partial<PlayerPublicState> & { id: string; x: number; y: number };
  private toPublic(p: OnlinePlayer, lite = false): PlayerPublicState | (Partial<PlayerPublicState> & { id: string; x: number; y: number }) {
    if (lite) {
      return {
        id: p.id, username: p.username, name: p.name, role: p.role, skinId: p.skinId, weaponId: p.weaponId, worldId: p.worldId, realmId: p.realmId,
        level: p.level || 1, exp: Math.round(p.exp || 0), maxExp: p.maxExp || expForLevel(p.level || 1),
        towerFloor: p.towerFloor || 0, partnerName: p.partnerName || null, titleId: p.titleId,
        x: p.x, y: p.y, vx: p.vx, vy: p.vy, facing: p.facing, anim: p.anim, flying: p.flying,
        meditating: p.meditating, autoCultivate: p.autoCultivate, godMode: p.godMode, shieldUntil: p.shieldUntil,
        hp: Math.round(p.hp), maxHp: p.maxHp, mp: Math.round(p.mp), maxMp: p.maxMp,
        atk: p.atk, critChance: p.critChance, combatPower: p.combatPower,
        pvpKills: p.pvpKills, beastsKilled: p.beastsKilled, weaponLevel: p.weaponLevel || 0, petId: p.petId, sectName: p.sectName,
        deviationKind: (p.deviationUntil || 0) > Date.now() ? p.deviationKind : 'none',
        deviationUntil: (p.deviationUntil || 0) > Date.now() ? p.deviationUntil : 0,
        stunnedUntil: (p.stunnedUntil || 0) > Date.now() ? p.stunnedUntil : 0,
        dashIframeUntil: (p.dashIframeUntil || 0) > Date.now() ? p.dashIframeUntil : 0,
        overdriveUntil: (p.overdriveUntil || 0) > Date.now() ? p.overdriveUntil : 0,
        moveSeq: p.moveSeq,
      };
    }
    return {
      id: p.id, username: p.username, name: p.name, role: p.role, skinId: p.skinId, weaponId: p.weaponId, worldId: p.worldId, realmId: p.realmId,
      level: p.level || 1, exp: Math.round(p.exp || 0), maxExp: p.maxExp || expForLevel(p.level || 1),
      towerFloor: p.towerFloor || 0, partnerName: p.partnerName || null,
      titleId: p.titleId, bio: p.bio,
      x: p.x, y: p.y, vx: p.vx, vy: p.vy, facing: p.facing, anim: p.anim, flying: p.flying,
      meditating: p.meditating, autoCultivate: p.autoCultivate, godMode: p.godMode, shieldUntil: p.shieldUntil,
      hp: Math.round(p.hp), maxHp: p.maxHp, mp: Math.round(p.mp), maxMp: p.maxMp,
      atk: p.atk, critChance: p.critChance,
      combatPower: p.combatPower, pvpKills: p.pvpKills, beastsKilled: p.beastsKilled, pillsCrafted: p.pillsCrafted,
      treasuresOpened: p.treasuresOpened, weaponLevel: p.weaponLevel || 0, petId: p.petId, sectName: p.sectName, gongfa: p.gongfa,
      deviationKind: (p.deviationUntil || 0) > Date.now() ? p.deviationKind : 'none',
      deviationUntil: (p.deviationUntil || 0) > Date.now() ? p.deviationUntil : 0,
      stunnedUntil: (p.stunnedUntil || 0) > Date.now() ? p.stunnedUntil : 0,
      dashIframeUntil: (p.dashIframeUntil || 0) > Date.now() ? p.dashIframeUntil : 0,
      overdriveUntil: (p.overdriveUntil || 0) > Date.now() ? p.overdriveUntil : 0,
      moveSeq: p.moveSeq,
    };
  }

  private toPrivate(p: OnlinePlayer): PlayerPrivateState;
  private toPrivate(p: OnlinePlayer, lite: boolean): Partial<PlayerPrivateState> & { id: string; worldId: WorldId; x: number; y: number };
  private toPrivate(p: OnlinePlayer, lite = false): PlayerPrivateState | (Partial<PlayerPrivateState> & { id: string; worldId: WorldId; x: number; y: number }) {
    if (lite) {
      return {
        ...this.toPublic(p, true),
        worldId: p.worldId,
        tuVi: Math.round(p.tuVi), maxTuVi: p.maxTuVi, spiritStones: p.spiritStones, immortalJade: p.immortalJade,
        qiPerSec: p.qiPerSec, qiMultiplier: p.qiMultiplier, doublePillUntil: p.doublePillUntil, tuLinhBuffUntil: p.tuLinhBuffUntil, tribulationBuffUntil: p.tribulationBuffUntil,
        inventory: p.inventory, activeQuestId: p.activeQuestId, questProgress: p.questProgress, cooldowns: p.cooldowns,
        statPointsFree: getFreeStatPoints(p.level || 1, p.statPoints),
        activeTowerFloor: p.activeTowerFloor || 0,
        worldBoss: p.worldId === 'sect' ? this.getWorldBossBanner() : null,
        uiCorruptUntil: p.uiCorruptUntil || 0,
        fakeErrorUntil: p.fakeErrorUntil || 0,
        cdHackUntil: p.cdHackUntil || 0,
        jammedSkillSlot: (p.jammedSkillUntil || 0) > Date.now() ? p.jammedSkillSlot || null : null,
        jammedSkillUntil: (p.jammedSkillUntil || 0) > Date.now() ? p.jammedSkillUntil || 0 : 0,
        controlsInvertedUntil: (p.controlsInvertedUntil || 0) > Date.now() ? p.controlsInvertedUntil || 0 : 0,
        healLockedUntil: (p.healLockedUntil || 0) > Date.now() ? p.healLockedUntil || 0 : 0,
        ss2GlobalUnlocked: this.ss2GlobalUnlocked,
        overdriveCharge: Math.min(100, Math.round(p.overdriveCharge || 0)),
        comboCount: (p.lastComboAt || 0) + 5000 > Date.now() ? p.comboCount || 0 : 0,
        worldEvent: this.worldEvent && this.worldEvent.endsAt > Date.now() ? this.worldEvent : null,
      };
    }
    return {
      ...this.toPublic(p, false) as PlayerPublicState,
      tuVi: Math.round(p.tuVi), maxTuVi: p.maxTuVi, spiritStones: p.spiritStones, immortalJade: p.immortalJade,
      qiPerSec: p.qiPerSec, qiMultiplier: p.qiMultiplier, doublePillUntil: p.doublePillUntil, tuLinhBuffUntil: p.tuLinhBuffUntil, tribulationBuffUntil: p.tribulationBuffUntil,
      unlockedSkins: p.unlockedSkins || [],
      talents: p.talents || [],
      pityEpic: p.pityEpic || 0,
      pityLeg: p.pityLeg || 0,
      chaosStacks: p.chaosStacks || 0,
      talentSpeedPct: p.talentSpeedPct || 0,
      adminBonus: p.adminBonus || {},
      statPoints: p.statPoints || { vit: 0, str: 0, agi: 0, spi: 0 },
      statPointsFree: getFreeStatPoints(p.level || 1, p.statPoints),
      equipment: p.equipment || {},
      claimedAchievements: p.claimedAchievements || [],
      perfectDodges: p.perfectDodges || 0,
      partnerId: p.partnerId || null,
      partnerRequestFrom: p.partnerRequestFrom || null,
      activeTowerFloor: p.activeTowerFloor || 0,
      worldBoss: p.worldId === 'sect' ? this.getWorldBossBanner() : null,
      uiCorruptUntil: p.uiCorruptUntil || 0,
      fakeErrorUntil: p.fakeErrorUntil || 0,
      cdHackUntil: p.cdHackUntil || 0,
      jammedSkillSlot: (p.jammedSkillUntil || 0) > Date.now() ? p.jammedSkillSlot || null : null,
      jammedSkillUntil: (p.jammedSkillUntil || 0) > Date.now() ? p.jammedSkillUntil || 0 : 0,
      controlsInvertedUntil: (p.controlsInvertedUntil || 0) > Date.now() ? p.controlsInvertedUntil || 0 : 0,
      healLockedUntil: (p.healLockedUntil || 0) > Date.now() ? p.healLockedUntil || 0 : 0,
      ss2GlobalUnlocked: this.ss2GlobalUnlocked,
      overdriveCharge: Math.min(100, Math.round(p.overdriveCharge || 0)),
      comboCount: (p.lastComboAt || 0) + 5000 > Date.now() ? p.comboCount || 0 : 0,
      minigameStats: p.minigameStats,
      worldEvent: this.worldEvent && this.worldEvent.endsAt > Date.now() ? this.worldEvent : null,
      backroomsEscaped: Boolean(p.titleId === 'backrooms_escapee' || (p.claimedAchievements || []).includes('backrooms_escapee')),
      inventory: p.inventory, ownedPets: p.ownedPets, activeQuestId: p.activeQuestId,
      questProgress: p.questProgress, lastCheckinDay: p.lastCheckinDay, checkinStreak: p.checkinStreak, muted: p.muted,
      cooldowns: p.cooldowns,
    };
  }

  private getPublicPlayers(worldId: WorldId): PlayerPublicState[] {
    return Array.from(this.players.values()).filter((p) => p.worldId === worldId).map((p) => this.toPublic(p));
  }

  private getRecentChats(): ChatMessage[] {
    return this.ctx.storage.sql
      .exec<Record<string, any>>("SELECT id, channel, sender_id as senderId, sender_name as senderName, realm_tag as realmTag, realm_color as realmColor, text, timestamp FROM chat_history WHERE realm_tag != 'GLITCH' ORDER BY created_at DESC LIMIT 45")
      .toArray()
      .reverse() as unknown as ChatMessage[];
  }

  private sendGlitchOnlyChat(instId: string, senderName: string, text: string) {
    const now = new Date();
    const ts = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
    const msg: ChatMessage = {
      id: crypto.randomUUID(),
      channel: 'system',
      senderId: 'sys_glitch',
      senderName,
      realmTag: 'GLITCH',
      realmColor: '#e85cff',
      text,
      timestamp: ts,
    };
    for (const pl of this.players.values()) {
      if (pl.worldId === 'glitch' && (pl.glitchInstId || pl.id) === instId) {
        this.sendToPlayer(pl.id, { type: 'chat_msg', message: msg });
      }
    }
  }

  private getSects(): SectInfo[] {
    const rows = this.ctx.storage.sql.exec<any>('SELECT id, name, leader_name as leaderName, level, notice FROM sects ORDER BY level DESC').toArray();
    return rows.map((r) => ({
      ...r,
      memberCount: this.ctx.storage.sql.exec<{ c: number }>('SELECT COUNT(*) as c FROM characters WHERE sect_id = ?', r.id).one().c,
    }));
  }

  private getMarketListings(): MarketListing[] {
    return this.ctx.storage.sql
      .exec<Record<string, any>>('SELECT id, seller_id as sellerId, seller_name as sellerName, item_id as itemId, qty, price_per_unit as pricePerUnit, created_at as createdAt FROM market_listings ORDER BY created_at DESC LIMIT 60')
      .toArray() as unknown as MarketListing[];
  }

  private getLeaderboard(): LeaderboardEntry[] {
    const rows = this.ctx.storage.sql.exec<any>(`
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
    `).toArray();
    return rows.map((r) => {
      const live = this.players.get(r.id);
      const stones = live ? live.spiritStones : (r.spiritStones || 0);
      const jade = live ? live.immortalJade : (r.immortalJade || 0);
      return {
        id: r.id,
        username: r.username,
        name: live ? live.name : r.name,
        skinId: live ? live.skinId : r.skinId,
        weaponId: WEAPONS.some((w) => w.id === (live ? live.weaponId : r.weaponId)) ? (live ? live.weaponId : r.weaponId) : 'kiem',
        realmId: live ? live.realmId : (r.realmId || 0),
        level: live ? (live.level || 1) : (r.level || 1),
        titleId: live ? live.titleId : (r.titleId || 'tan_tu'),
        combatPower: live ? live.combatPower : (r.combatPower || 0),
        pvpKills: live ? live.pvpKills : (r.pvpKills || 0),
        beastsKilled: live ? live.beastsKilled : (r.beastsKilled || 0),
        wealth: stones + jade * 100,
        towerFloor: live ? (live.towerFloor || 0) : (r.towerFloor || 0),
        sectName: live ? live.sectName : (r.sectName || null),
        online: Boolean(live),
      };
    });
  }

  private getSectLeaderboard(): SectLeaderboardEntry[] {
    const rows = this.ctx.storage.sql.exec<any>(`
      SELECT s.id, s.name, s.leader_name as leaderName,
             COUNT(c.account_id) as memberCount,
             COALESCE(SUM(c.combat_power), 0) as totalCombatPower,
             COALESCE(AVG(c.level), 1) as avgLevel
      FROM sects s
      LEFT JOIN characters c ON c.sect_id = s.id
      LEFT JOIN accounts a ON a.id = c.account_id AND a.banned = 0 AND a.role != 'admin'
      GROUP BY s.id
      ORDER BY totalCombatPower DESC
      LIMIT 25
    `).toArray();
    return rows.map((r) => ({
      id: r.id,
      name: r.name,
      leaderName: r.leaderName,
      memberCount: Number(r.memberCount) || 0,
      totalCombatPower: Math.round(Number(r.totalCombatPower) || 0),
      avgLevel: Math.round(Number(r.avgLevel) || 1),
    }));
  }

  private getAdminAccountSummaries(): AdminPlayerSummary[] {
    const rows = this.ctx.storage.sql.exec<any>(`
      SELECT a.id, a.username, c.name, a.role, a.banned, a.perma_banned as permaBanned, a.ban_reason as banReason, a.last_ip as lastIp, a.muted,
             c.realm_id as realmId, c.level, c.exp, c.tower_floor as towerFloor, c.weapon_id as weaponId, c.weapon_level as weaponLevel, c.skin_id as skinId, c.unlocked_skins_json as unlockedSkinsJson,
             c.spirit_stones as spiritStones, c.immortal_jade as immortalJade, c.tu_vi as tuVi,
             c.combat_power as combatPower, c.pvp_kills as pvpKills, c.beasts_killed as beastsKilled, c.world_id as worldId, c.x, c.y,
             c.talents_json as talentsJson, c.chaos_stacks as chaosStacks, c.admin_bonus_json as adminBonusJson
      FROM accounts a JOIN characters c ON c.account_id = a.id
      ORDER BY a.banned DESC, a.last_seen_at DESC LIMIT 500
    `).toArray();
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
        level: live ? (live.level || 1) : (r.level || 1),
        exp: live ? (live.exp || 0) : (r.exp || 0),
        towerFloor: live ? (live.towerFloor || 0) : (r.towerFloor || 0),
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
        beastsKilled: live ? live.beastsKilled : (r.beastsKilled || 0),
        talents,
        chaosStacks: live ? live.chaosStacks || 0 : r.chaosStacks || 0,
        adminBonus,
        online: Boolean(live),
        worldId: live ? live.worldId : r.worldId === 'pvp' ? 'pvp' : 'sect',
        x: live ? live.x : r.x,
        y: live ? live.y : r.y,
        banned: Boolean(r.banned),
        permaBanned: Boolean(r.permaBanned),
        banReason: r.banReason || '',
        lastIp: r.lastIp || '',
        muted: live ? live.muted : Boolean(r.muted),
        unlockedSkins,
      };
    });
  }

  private getRecoveryRequests(): RecoveryRequestSummary[] {
    const rows = this.ctx.storage.sql
      .exec<any>(
        `SELECT r.id, r.hint_name as hintName, r.note, r.client_ip as clientIp, r.status,
                r.resolved_username as resolvedUsername, r.temp_password as tempPassword, r.created_at as createdAt,
                a.username as matchedUsername, c.name as matchedName
         FROM recovery_requests r
         LEFT JOIN accounts a ON a.id = r.matched_account_id
         LEFT JOIN characters c ON c.account_id = r.matched_account_id
         ORDER BY CASE WHEN r.status = 'pending' THEN 0 ELSE 1 END, r.created_at DESC
         LIMIT 30`
      )
      .toArray();
    return rows.map((r) => ({
      id: r.id,
      hintName: r.hintName,
      note: r.note || '',
      clientIp: r.clientIp || '',
      matchedUsername: r.matchedUsername || undefined,
      matchedName: r.matchedName || undefined,
      status: r.status === 'approved' || r.status === 'rejected' ? r.status : 'pending',
      resolvedUsername: r.resolvedUsername || undefined,
      tempPassword: r.tempPassword || undefined,
      createdAt: r.createdAt,
    }));
  }

  private sendToPlayer(accountId: string, msg: ServerMessage) {
    const raw = JSON.stringify(msg);
    for (const ws of this.ctx.getWebSockets(`acc:${accountId}`)) {
      try {
        ws.send(raw);
      } catch {
        // ignore
      }
    }
  }

  private broadcast(msg: ServerMessage) {
    const raw = JSON.stringify(msg);
    for (const ws of this.ctx.getWebSockets()) {
      try {
        ws.send(raw);
      } catch {
        // ignore
      }
    }
  }

  private pushChat(channel: ChatChannel, senderId: string, senderName: string, realmTag: string, realmColor: string, text: string) {
    const d = new Date();
    const ts = `${String(d.getUTCHours()).padStart(2, '0')}:${String(d.getUTCMinutes()).padStart(2, '0')}`;
    const msg: ChatMessage = {
      id: crypto.randomUUID(), channel, senderId, senderName, realmTag, realmColor, text: text.slice(0, 180), timestamp: ts,
    };
    this.ctx.storage.sql.exec(
      'INSERT INTO chat_history (id, channel, sender_id, sender_name, realm_tag, realm_color, text, timestamp, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
      msg.id, msg.channel, msg.senderId, msg.senderName, msg.realmTag, msg.realmColor, msg.text, msg.timestamp, Date.now()
    );
    this.broadcast({ type: 'chat_msg', message: msg });
  }

  private advanceQuest(p: OnlinePlayer, type: 'herb' | 'meditate' | 'kill_dummy' | 'kill_beast' | 'craft_pill', amount = 1) {
    const q = QUESTS.find((x) => x.id === p.activeQuestId);
    if (!q || q.targetType !== type) return;
    p.questProgress = Math.min(q.targetCount, p.questProgress + amount);
  }

  private broadcastMove(p: OnlinePlayer) {
    if (p.worldId === 'backrooms_l0') return;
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
      if (op.id !== p.id && op.worldId === p.worldId) {
        if ((p.worldId === 'ss2' || p.worldId === 'glitch') && (op.glitchInstId || op.id) !== (p.glitchInstId || p.id)) {
          continue;
        }
        for (const ws of this.ctx.getWebSockets(`acc:${op.id}`)) {
          try {
            ws.send(pkt);
          } catch {
            // ignore
          }
        }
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
      if ((e.kind === 'trial_boss' || e.kind === 'tower_boss') && e.ownerId === accountId) {
        this.entityAi.delete(e.id);
      }
    }
    this.entities = this.entities.filter((e) => !((e.kind === 'trial_boss' || e.kind === 'tower_boss') && e.ownerId === accountId));
  }

  private enterTower(p: OnlinePlayer, now = Date.now()) {
    const nextFloor = Math.min(200, (p.towerFloor || 0) + 1);
    const fDef = getTowerFloorDef(nextFloor);
    this.clearPlayerTrialBoss(p.id);
    this.entities.push({
      id: `tower_boss_${p.id}_${now}`,
      worldId: 'trial',
      kind: 'tower_boss',
      name: fDef.bossName,
      zoneId: 'trial-arena',
      x: TRIAL_BOSS_SPAWN.x,
      y: TRIAL_BOSS_SPAWN.y,
      hp: fDef.hp,
      maxHp: fDef.hp,
      respawnAt: 0,
      hitFlashUntil: 0,
      bossRealmId: fDef.spriteRow,
      towerFloor: nextFloor,
      ownerId: p.id,
    });
    p.activeTowerFloor = nextFloor;
    p.lastTeleportAt = now;
    p.worldId = 'trial';
    p.x = TRIAL_SPAWN.x;
    p.y = TRIAL_SPAWN.y;
    p.vx = 0;
    p.vy = 0;
    p.facing = 'up';
    p.flying = false;
    p.meditating = false;
    p.hp = Math.max(p.hp, Math.round(p.maxHp * 0.75));
    p.mp = Math.max(p.mp, Math.round(p.maxMp * 0.8));
    p.moveSeq += 1;
    this.lastCombatAt = now;
    this.pendingVfx.push({
      id: crypto.randomUUID(),
      worldId: 'trial',
      ownerId: p.id,
      kind: 'thien_kiep',
      x: TRIAL_BOSS_SPAWN.x,
      y: TRIAL_BOSS_SPAWN.y,
      color: fDef.isMilestone ? '#f5c451' : '#52e8b8',
      radius: 220,
    });
    this.sendToPlayer(p.id, { type: 'force_sync', worldId: 'trial', x: p.x, y: p.y });
    this.sendToPlayer(p.id, {
      type: 'toast',
      text: `🗼 Vào Tháp Trấn Ma — Tầng ${nextFloor}: [${fDef.bossName}]! Hạ Boss để nhận +${fDef.rewardExp.toLocaleString('en-US')} EXP!`,
      tone: 'gold',
    });
  }

  private enterBreakthroughTrial(p: OnlinePlayer, now = Date.now()) {
    const realm = REALMS[p.realmId];
    if (!realm || p.realmId >= REALMS.length - 1) return;
    if (p.tuVi < realm.maxTuVi && p.role !== 'admin') {
      this.sendToPlayer(p.id, { type: 'toast', text: 'Tu Vi chưa đủ 100%, hãy tiếp tục Tụ Khí trước khi khiêu chiến Boss!', tone: 'error' });
      return;
    }
    const nextRealm = REALMS[p.realmId + 1];
    if (nextRealm.minLevel && (p.level || 1) < nextRealm.minLevel && p.role !== 'admin') {
      this.sendToPlayer(p.id, {
        type: 'toast',
        text: `Cần đạt Cấp Độ Lv.${nextRealm.minLevel} (hiện tại Lv.${p.level || 1}) để đột phá lên ${nextRealm.name}! Hãy đánh quái, leo Tháp Trấn Ma hoặc làm Nhiệm Vụ!`,
        tone: 'error',
      });
      return;
    }
    p.activeTowerFloor = 0;
    const reqItemId = realm.breakthroughItemId;
    const reqQty = realm.breakthroughItemQty || 1;
    if (reqItemId && p.role !== 'admin') {
      const owned = p.inventory[reqItemId] || 0;
      if (owned < reqQty) {
        const itemName = ITEMS[reqItemId]?.name || reqItemId;
        this.sendToPlayer(p.id, {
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
    this.lastCombatAt = now;

    this.pendingVfx.push({
      id: crypto.randomUUID(),
      worldId: 'trial',
      ownerId: p.id,
      kind: 'thien_kiep',
      x: TRIAL_BOSS_SPAWN.x,
      y: TRIAL_BOSS_SPAWN.y,
      color: realm.badgeColor,
      radius: 240,
    });
    this.sendToPlayer(p.id, { type: 'force_sync', worldId: 'trial', x: p.x, y: p.y });
    this.sendToPlayer(p.id, {
      type: 'toast',
      text: `⚡ Đã vào Thiên Kiếp Độ Phá Đài! Trảm [${bossDef.name}] để đột phá lên ${nextRealm.name}!`,
      tone: 'gold',
    });
  }

  private leaveBreakthroughTrial(p: OnlinePlayer, now = Date.now(), reason: 'retreat' | 'defeat' | 'victory' = 'retreat') {
    const wasTower = (p.activeTowerFloor || 0) > 0;
    p.activeTowerFloor = 0;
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
      if (p.role !== 'admin' && !wasTower) {
        p.tuVi = Math.round(p.tuVi * 0.88);
      }
      this.sendToPlayer(p.id, {
        type: 'toast',
        text: wasTower
          ? 'Thất bại tại Tháp Trấn Ma! Đã truyền tống về Đại Điện dưỡng thương (giữ nguyên tầng đã vượt).'
          : 'Bị Boss Độ Kiếp đánh bại! Tổn hao 12% Tu Vi (giữ nguyên đan dược), đã truyền tống về Đại Điện dưỡng thương.',
        tone: 'error',
      });
    } else if (reason === 'retreat') {
      this.sendToPlayer(p.id, { type: 'toast', text: wasTower ? 'Đã rời Tháp Trấn Ma, quay về Đại Điện an toàn.' : 'Đã rút lui khỏi Bí Cảnh Độ Kiếp, quay về Đại Điện an toàn.', tone: 'info' });
    }
    this.sendToPlayer(p.id, { type: 'force_sync', worldId: p.worldId, x: p.x, y: p.y });
    this.broadcastMove(p);
    this.persistPlayer(p);
  }

  private ensureSeaWorldEntities(seaId: SeaWorldId) {
    if (this.entities.some((e) => e.worldId === seaId)) return;
    const def = getSeaMapDef(seaId);
    if (!def) return;
    const mobCoords: [number, number][] = [
      [1040, 1460],
      [2800, 1460],
      [1160, 780],
      [2680, 780],
      [1920, 1480],
    ];
    mobCoords.forEach(([mx, my], idx) => {
      this.entities.push({
        id: `sea_mob_${seaId}_${idx + 1}`,
        worldId: seaId,
        kind: 'demon_beast',
        name: def.mobName,
        zoneId: seaId,
        x: mx,
        y: my,
        hp: def.mobHp,
        maxHp: def.mobHp,
        respawnAt: 0,
        hitFlashUntil: 0,
      });
    });
    this.entities.push({
      id: `sea_boss_${seaId}`,
      worldId: seaId,
      kind: 'world_boss',
      name: def.bossName,
      zoneId: seaId,
      x: 1920,
      y: 680,
      hp: def.bossHp,
      maxHp: def.bossHp,
      respawnAt: 0,
      hitFlashUntil: 0,
      bossRealmId: def.bossSpriteRow,
    });
  }

  private teleportToWorld(p: OnlinePlayer, target: WorldId, now = Date.now()) {
    if (p.worldId === 'backrooms_l0' && p.role !== 'admin') {
      this.sendToPlayer(p.id, {
        type: 'toast',
        text: 'MẤT TÍN HIỆU THỰC TẠI: Không thể truyền tống khỏi Level 0! Hãy tìm Lối Thoát Thực Tại.',
        tone: 'error',
      });
      return;
    }
    if (target === 'backrooms_l0') {
      this.enterBackroomsLevel0(p, now);
      return;
    }
    if (target === 'trial') {
      this.enterBreakthroughTrial(p, now);
      return;
    }
    const seaDef = getSeaMapDef(target);
    if (seaDef) {
      if (p.role !== 'admin' && ((p.level || 1) < seaDef.minLevel || p.realmId < seaDef.minRealmId)) {
        this.sendToPlayer(p.id, {
          type: 'toast',
          text: `🔒 Cần đạt Lv.${seaDef.minLevel} và cảnh giới ${seaDef.minRealmName} để vào ${seaDef.name}!`,
          tone: 'error',
        });
        return;
      }
      this.ensureSeaWorldEntities(seaDef.id);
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
    if (seaDef) {
      p.x = seaDef.spawn.x;
      p.y = seaDef.spawn.y;
      p.facing = 'up';
      this.sendToPlayer(p.id, {
        type: 'toast',
        text: `🌊 Đã truyền tống tới ${seaDef.name} (Linh Khí ×${seaDef.qiMultiplier})!`,
        tone: 'gold',
      });
    } else if (target === 'pvp') {
      p.x = PVP_SPAWN.x;
      p.y = PVP_SPAWN.y;
      p.facing = 'up';
      this.sendToPlayer(p.id, { type: 'toast', text: 'Đã truyền tống tới ĐẤU TRƯỜNG PVP!', tone: 'gold' });
    } else {
      p.x = SECT_RETURN_SPAWN.x;
      p.y = SECT_RETURN_SPAWN.y;
      p.facing = 'up';
      this.sendToPlayer(p.id, { type: 'toast', text: 'Đã quay về Cổng Sơn Môn.', tone: 'info' });
    }
    p.moveSeq += 1;
    this.sendToPlayer(p.id, { type: 'force_sync', worldId: p.worldId, x: p.x, y: p.y });
    this.broadcastMove(p);
    this.persistPlayer(p);
  }

  private handleMessage(accountId: string, ws: WebSocket, msg: ClientMessage) {
    const p = this.players.get(accountId);
    if (!p) return;
    const now = Date.now();
    this.lastInputAt = now;
    const sql = this.ctx.storage.sql;

    switch (msg.type) {
      case 'move': {
        if ((p.stunnedUntil || 0) > now) {
          p.vx = 0;
          p.vy = 0;
          p.anim = 'idle';
          return;
        }
        let nx: number;
        let ny: number;
        if (p.worldId === 'backrooms_l0') {
          p.flying = false;
          const rawX = Number.isFinite(Number(msg.x)) ? Number(msg.x) : p.x;
          const rawY = Number.isFinite(Number(msg.y)) ? Number(msg.y) : p.y;
          const resolved = resolveBackroomsMove(p.x, p.y, rawX, rawY);
          nx = resolved.x;
          ny = resolved.y;
        } else {
          const maxX = p.worldId === 'sect' && msg.y >= 480 && msg.y <= 635 ? 7655 : WORLD_WIDTH - 40;
          nx = Math.max(40, Math.min(maxX, Number(msg.x) || p.x));
          ny = Math.max(40, Math.min(WORLD_HEIGHT - 40, Number(msg.y) || p.y));
          if (!p.flying && !isPointWalkable(nx, ny, p.worldId)) {
            const clamped = clampToNearestWalkable(nx, ny, p.worldId);
            nx = clamped.x;
            ny = clamped.y;
          }
        }
        // Server-side Speedhack & Teleport Hack Validation
        if (p.role !== 'admin' && now - p.lastTeleportAt > 1800) {
          const st = this.acState.get(p.id);
          if (st && st.lastMoveWorld === p.worldId) {
            const dtSec = Math.max(0.08, (now - st.lastMoveAt) / 1000);
            const dist = Math.hypot(nx - st.lastMoveX, ny - st.lastMoveY);
            const maxSpd = (p.flying ? 560 : 340) * (1 + Math.max(0, p.talentSpeedPct || 0) / 100) * 1.95;
            if (dist > maxSpd * dtSec + 420 && dtSec < 3.5) {
              this.sendToPlayer(p.id, { type: 'force_sync', worldId: p.worldId, x: st.lastMoveX, y: st.lastMoveY });
              if (now - st.speedWinAt > 30000) {
                st.speedWinAt = now;
                st.speedHits = 1;
              } else {
                st.speedHits += 1;
              }
              if (st.speedHits === 5) {
                this.recordAntiCheatViolation(p, 'Nghi Vấn Speedhack / Dịch Chuyển Lạ', 'medium', `dist=${Math.round(dist)}px trong ${dtSec.toFixed(2)}s (×5)`, now);
              }
              return;
            }
          }
          if (st) {
            st.lastMoveX = nx;
            st.lastMoveY = ny;
            st.lastMoveAt = now;
            st.lastMoveWorld = p.worldId;
          }
        }
        p.x = nx;
        p.y = ny;
        p.vx = msg.vx;
        p.vy = msg.vy;
        p.facing = msg.facing;
        p.moveSeq = Math.max(p.moveSeq + 1, msg.seq || 0);
        if (Math.hypot(p.vx, p.vy) > 5) p.meditating = false;
        p.anim = Math.hypot(p.vx, p.vy) > 5 ? (p.flying ? 'ngukiem' : 'walk') : p.meditating || p.autoCultivate ? 'meditate' : 'idle';
        this.broadcastMove(p);

        if (now - p.lastTeleportAt > 2500) {
          if (p.worldId === 'sect' && Math.hypot(p.x - SECT_TO_PVP_PORTAL.x, p.y - SECT_TO_PVP_PORTAL.y) <= SECT_TO_PVP_PORTAL.radius) {
            this.teleportToWorld(p, 'pvp', now);
          } else if (p.worldId === 'pvp' && Math.hypot(p.x - PVP_TO_SECT_PORTAL.x, p.y - PVP_TO_SECT_PORTAL.y) <= PVP_TO_SECT_PORTAL.radius) {
            this.teleportToWorld(p, 'sect', now);
          } else if (p.worldId === 'trial' && Math.hypot(p.x - TRIAL_EXIT_PORTAL.x, p.y - TRIAL_EXIT_PORTAL.y) <= TRIAL_EXIT_PORTAL.radius) {
            this.leaveBreakthroughTrial(p, now, 'retreat');
          } else {
            const curSea = getSeaMapDef(p.worldId);
            if (curSea && Math.hypot(p.x - curSea.exitPortal.x, p.y - curSea.exitPortal.y) <= curSea.exitPortal.radius) {
              this.teleportToWorld(p, 'sect', now);
            }
          }
        }
        break;
      }

      case 'enter_breakthrough_trial':
        this.enterBreakthroughTrial(p, now);
        break;
      case 'leave_breakthrough_trial':
      case 'leave_tower':
        if (p.worldId === 'trial') {
          this.leaveBreakthroughTrial(p, now, 'retreat');
        }
        break;
      case 'enter_tower':
        this.enterTower(p, now);
        break;
      case 'enter_glitch_world':
        if (p.role !== 'admin' && (p.worldId !== 'sect' || p.x < 7100 || p.y < 430 || p.y > 680)) {
          this.recordAntiCheatViolation(p, 'Vượt Rào Vào Map Ẩn Bằng Console', 'high', `Thử enter_glitch_world tại ${p.worldId}(${Math.round(p.x)},${Math.round(p.y)})`, now);
          return;
        }
        this.enterGlitchWorld(p, now);
        break;
      case 'leave_glitch_world':
        if (p.worldId === 'glitch') {
          this.leaveGlitchWorld(p, now, 'retreat');
        }
        break;
      case 'enter_ss2_world':
        this.enterSs2World(p, now);
        break;
      case 'leave_ss2_world':
        if (p.worldId === 'ss2') {
          this.leaveSs2World(p, now, 'retreat');
        }
        break;
      case 'enter_backrooms_l0': {
        const nearCorner =
          p.worldId === 'sect' &&
          (isInBackroomsNoclipCorner(p.x, p.y) || (p.x <= 680 && p.y >= 1620));
        if (p.role !== 'admin' && !nearCorner) {
          this.recordAntiCheatViolation(p, 'Noclip Trái Phép Vào Backrooms', 'medium', `Thử enter_backrooms_l0 tại ${p.worldId}(${Math.round(p.x)},${Math.round(p.y)})`, now);
          return;
        }
        this.enterBackroomsLevel0(p, now);
        break;
      }
      case 'leave_backrooms_l0': {
        if (p.worldId !== 'backrooms_l0') return;
        const exitFound = findBackroomsExitNear(p.x, p.y, 130);
        if (p.role !== 'admin' && !exitFound) {
          this.sendToPlayer(p.id, { type: 'toast', text: 'Hãy tiến sát Cửa Thoát / Khe Nứt Thực Tại để thoát khỏi Level 0!', tone: 'error' });
          return;
        }
        this.leaveBackroomsLevel0(p, now, Boolean(exitFound));
        break;
      }
      case 'backrooms_pickup': {
        if (p.worldId !== 'backrooms_l0') return;
        const found = findBackroomsAlmondNear(p.x, p.y, 115);
        if (!found || found.id !== msg.itemId) return;
        let bag = this.backroomsCollected.get(p.id);
        if (!bag) {
          bag = new Set<string>();
          this.backroomsCollected.set(p.id, bag);
        }
        if (bag.has(found.id)) return;
        bag.add(found.id);
        if (bag.size > 64) {
          const first = bag.values().next().value;
          if (first) bag.delete(first);
        }
        p.inventory['hanh_nhan_thuy'] = (p.inventory['hanh_nhan_thuy'] || 0) + 1;
        p.hp = Math.min(p.maxHp, p.hp + Math.round(p.maxHp * 0.35));
        p.mp = Math.min(p.maxMp, p.mp + Math.round(p.maxMp * 0.35));
        this.staticDirtyAccounts.add(p.id);
        this.persistPlayer(p);
        this.sendToPlayer(p.id, {
          type: 'toast',
          text: 'Đã nhặt Hạnh Nhân Thủy (+1) · Đạo Tâm ổn định, hồi 35% KH & LL!',
          tone: 'gold',
        });
        break;
      }
      case 'backrooms_hollow_killed': {
        if (p.worldId !== 'backrooms_l0') return;
        const alreadySlain = (p.claimedAchievements || []).includes('hollow_survivor');
        const lastRew = this.backroomsLastRewardAt.get(p.id) || 0;
        const rewardReady = !alreadySlain || now - lastRew >= 300_000;
        const stones = rewardReady ? (alreadySlain ? 65_000 : 250_000) : 0;
        const jade = rewardReady ? (alreadySlain ? 80 : 300) : 0;
        if (rewardReady) {
          this.backroomsLastRewardAt.set(p.id, now);
          p.spiritStones += stones;
          p.immortalJade += jade;
          p.inventory['hanh_nhan_thuy'] = (p.inventory['hanh_nhan_thuy'] || 0) + (alreadySlain ? 2 : 5);
        }
        if (!alreadySlain) {
          p.claimedAchievements = [...(p.claimedAchievements || []), 'hollow_survivor'];
          p.titleId = 'hollow_survivor';
        }
        this.staticDirtyAccounts.add(p.id);
        this.persistPlayer(p);
        this.sendToPlayer(p.id, {
          type: 'backrooms_hollow_reward',
          spiritStones: stones,
          immortalJade: jade,
          titleName: 'Kẻ Sống Sót Qua Tiếng Kêu Cứu',
        });
        break;
      }
      case 'backrooms_player_died': {
        if (p.worldId !== 'backrooms_l0') return;
        p.hp = p.maxHp;
        p.mp = p.maxMp;
        this.leaveBackroomsLevel0(p, now, false);
        this.sendToPlayer(p.id, {
          type: 'toast',
          text: 'Ngươi giật mình tỉnh giấc giữa Vân Mộng Đại Điện... quần áo vẫn còn mùi thảm ẩm mốc.',
          tone: 'error',
        });
        break;
      }
      case 'ss2_dialogue_choice':
        if (p.worldId === 'ss2') {
          this.handleSs2DialogueChoice(p, msg.npc, msg.choiceId, now);
        }
        break;
      case 'buy_shop_potion': {
        const pid = msg.itemId;
        if (!(MARKET_POTION_IDS as readonly string[]).includes(pid)) return;
        const pDef = ITEMS[pid];
        if (!pDef || !pDef.shopPrice) return;
        const qty = Math.max(1, Math.min(50, Math.floor(Number(msg.qty) || 1)));
        const cost = p.role === 'admin' ? 0 : pDef.shopPrice * qty;
        if (p.spiritStones < cost) {
          this.sendToPlayer(p.id, { type: 'toast', text: `Cần ${cost.toLocaleString('en-US')} Linh Thạch để mua ${qty} ${pDef.name}!`, tone: 'error' });
          return;
        }
        p.spiritStones -= cost;
        p.inventory[pid] = (p.inventory[pid] || 0) + qty;
        this.persistPlayer(p);
        this.sendToPlayer(p.id, { type: 'toast', text: `🧪 Đã mua x${qty} ${pDef.name} (Hiện có: ${p.inventory[pid]})!`, tone: 'gold' });
        break;
      }
      case 'quick_heal': {
        if ((p.healLockedUntil || 0) > now && !p.godMode) {
          const leftLock = Math.ceil(((p.healLockedUntil || 0) - now) / 1000);
          this.sendToPlayer(p.id, { type: 'toast', text: `🧪 Dược lực bị Lọ Dược Giả phong ấn (${leftLock}s)!`, tone: 'error' });
          return;
        }
        const readyAt = p.cooldowns['quick_heal'] || 0;
        if (readyAt > now && !p.godMode) {
          const left = Math.ceil((readyAt - now) / 1000);
          this.sendToPlayer(p.id, { type: 'toast', text: `Thuốc Hồi Máu đang hồi (${left}s)!`, tone: 'info' });
          return;
        }
        const order: string[] = msg.itemId && (MARKET_POTION_IDS as readonly string[]).includes(msg.itemId)
          ? [msg.itemId]
          : ['bat_tu_than_thuy', 'thuoc_hoi_mau_lon', 'thuoc_hoi_mau_nho'];
        const chosenId = order.find((id) => (p.inventory[id] || 0) > 0);
        if (!chosenId) {
          this.sendToPlayer(p.id, { type: 'toast', text: 'Hết Thuốc Hồi Máu! Mua thêm ở Quầy Thuốc Chợ Đen.', tone: 'error' });
          return;
        }
        const item = ITEMS[chosenId];
        if (!item?.effect) return;
        p.inventory[chosenId] = (p.inventory[chosenId] || 1) - 1;
        if (p.inventory[chosenId] <= 0) delete p.inventory[chosenId];
        const hpHeal = item.effect.hpPct ? Math.round((p.maxHp * item.effect.hpPct) / 100) : item.effect.hp || 0;
        const mpHeal = item.effect.mpPct ? Math.round((p.maxMp * item.effect.mpPct) / 100) : item.effect.mp || 0;
        p.hp = Math.min(p.maxHp, p.hp + hpHeal);
        p.mp = Math.min(p.maxMp, p.mp + mpHeal);
        if (item.effect.cleanse) p.stunnedUntil = 0;
        if (item.effect.shieldSec) p.shieldUntil = Math.max(p.shieldUntil, now + item.effect.shieldSec * 1000);
        if (!p.godMode) p.cooldowns['quick_heal'] = now + (item.healCdMs || 3500);
        this.pendingVfx.push({ id: crypto.randomUUID(), worldId: p.worldId, ownerId: p.worldId === 'trial' ? p.id : undefined, kind: 'danhoi', x: p.x, y: p.y, color: '#58e396', radius: 95 });
        this.pendingTexts.push({ id: crypto.randomUUID(), worldId: p.worldId, ownerId: p.worldId === 'trial' ? p.id : undefined, x: p.x, y: p.y - 46, text: `+${hpHeal.toLocaleString('en-US')} HP 🧪`, color: '#58e396', kind: 'heal' });
        this.persistPlayer(p);
        break;
      }
      case 'redeem_ss2_key': {
        const owned = p.inventory['chia_khoa_ss2'] || 0;
        if (owned <= 0) {
          this.sendToPlayer(p.id, { type: 'toast', text: 'Bạn chưa sở hữu Chìa Khóa SS2!', tone: 'error' });
          return;
        }
        p.inventory['chia_khoa_ss2'] = owned - 1;
        if (p.inventory['chia_khoa_ss2'] <= 0) delete p.inventory['chia_khoa_ss2'];
        p.spiritStones += SS2_KEY_REDEEM_STONES;
        p.immortalJade += SS2_KEY_REDEEM_JADE;
        this.persistPlayer(p);
        this.pendingVfx.push({ id: crypto.randomUUID(), worldId: p.worldId, ownerId: p.worldId === 'trial' ? p.id : undefined, kind: 'dotpha', x: p.x, y: p.y });
        this.pendingTexts.push({ id: crypto.randomUUID(), worldId: p.worldId, ownerId: p.worldId === 'trial' ? p.id : undefined, x: p.x, y: p.y - 54, text: `🔑 +${SS2_KEY_REDEEM_STONES.toLocaleString('en-US')} ĐÁ & +${SS2_KEY_REDEEM_JADE.toLocaleString('en-US')} NGỌC!`, color: '#f5c451', kind: 'system' });
        this.sendToPlayer(p.id, { type: 'toast', text: `🔑 Đã đổi Chìa Khóa SS2 nhận ${SS2_KEY_REDEEM_STONES.toLocaleString('en-US')} Linh Thạch & ${SS2_KEY_REDEEM_JADE.toLocaleString('en-US')} Tiên Ngọc!`, tone: 'gold' });
        this.pushChat('system', 'sys', 'Thiên Đạo', 'SS2 KEY', '#e85cff', `🔑 ${p.name} đã kích hoạt [Chìa Khóa SS2], nhận ${SS2_KEY_REDEEM_STONES.toLocaleString('en-US')} Linh Thạch & ${SS2_KEY_REDEEM_JADE.toLocaleString('en-US')} Tiên Ngọc!`);
        break;
      }
      case 'allocate_stat': {
        const branch = msg.branch;
        if (!['vit', 'str', 'agi', 'spi'].includes(branch)) return;
        const amt = Math.max(1, Math.min(1000, Math.floor(Number(msg.amount) || 1)));
        const free = getFreeStatPoints(p.level || 1, p.statPoints);
        if (free <= 0) {
          this.sendToPlayer(p.id, { type: 'toast', text: 'Bạn chưa có Điểm Tiềm Năng trống! Hãy lên Level để nhận thêm.', tone: 'error' });
          return;
        }
        const add = Math.min(free, amt);
        if (!p.statPoints) p.statPoints = { vit: 0, str: 0, agi: 0, spi: 0 };
        p.statPoints[branch] = (p.statPoints[branch] || 0) + add;
        this.computeStats(p, now);
        this.persistPlayer(p);
        this.sendToPlayer(p.id, { type: 'toast', text: `Đã cộng +${add} Điểm Tiềm Năng!`, tone: 'gold' });
        break;
      }
      case 'reset_stats': {
        const cost = p.role === 'admin' || (p.level || 1) < 30 ? 0 : 500;
        if (p.spiritStones < cost) {
          this.sendToPlayer(p.id, { type: 'toast', text: `Cần ${cost} Linh Thạch để tẩy Điểm Tiềm Năng!`, tone: 'error' });
          return;
        }
        p.spiritStones -= cost;
        p.statPoints = { vit: 0, str: 0, agi: 0, spi: 0 };
        this.computeStats(p, now);
        this.persistPlayer(p);
        this.sendToPlayer(p.id, { type: 'toast', text: 'Đã tẩy toàn bộ Điểm Tiềm Năng! Bạn có thể cộng lại tự do.', tone: 'gold' });
        break;
      }
      case 'forge_equipment': {
        const slot = msg.slot as EquipSlotId;
        if (!EQUIP_SLOTS.some((s) => s.id === slot)) return;
        const cur = p.equipment?.[slot];
        const nextTier = Math.min(20, (cur?.tier || 0) + 1);
        const cost = getForgeCost(cur?.tier || 0);
        if (p.role !== 'admin') {
          if (p.spiritStones < cost.spiritStones || (p.inventory['yeu_dan'] || 0) < cost.yeuDan) {
            this.sendToPlayer(p.id, {
              type: 'toast',
              text: `Cần ${cost.spiritStones.toLocaleString('en-US')} Linh Thạch & ${cost.yeuDan} Yêu Đan để rèn Bậc +${nextTier}!`,
              tone: 'error',
            });
            return;
          }
          p.spiritStones -= cost.spiritStones;
          p.inventory['yeu_dan'] = (p.inventory['yeu_dan'] || 0) - cost.yeuDan;
          if (p.inventory['yeu_dan'] <= 0) delete p.inventory['yeu_dan'];
        }
        const tDrop = computeTalentSummary(p.talents);
        const forged = forgeEquipmentItem(slot, nextTier, tDrop.rareDropPct);
        if (!p.equipment) p.equipment = {};
        p.equipment[slot] = forged;
        this.computeStats(p, now);
        this.persistPlayer(p);
        this.pendingVfx.push({ id: crypto.randomUUID(), worldId: p.worldId, ownerId: p.worldId === 'trial' ? p.id : undefined, kind: 'dotpha', x: p.x, y: p.y });
        this.sendToPlayer(p.id, {
          type: 'toast',
          text: `⚒ Rèn thành công [${EQUIP_RARITIES[forged.rarity].label}] ${forged.name}!`,
          tone: 'gold',
        });
        break;
      }
      case 'claim_achievement': {
        const ach = ACHIEVEMENTS.find((a) => a.id === msg.achievementId);
        if (!ach) return;
        if (!p.claimedAchievements) p.claimedAchievements = [];
        if (p.claimedAchievements.includes(ach.id)) return;
        const ok = ach.check({
          level: p.level || 1,
          realmId: p.realmId,
          beastsKilled: p.beastsKilled || 0,
          pvpKills: p.pvpKills || 0,
          towerFloor: p.towerFloor || 0,
          perfectDodges: p.perfectDodges || 0,
          equipCount: Object.keys(p.equipment || {}).length,
        });
        if (!ok) {
          this.sendToPlayer(p.id, { type: 'toast', text: 'Bạn chưa hoàn thành điều kiện thành tựu này!', tone: 'error' });
          return;
        }
        p.claimedAchievements.push(ach.id);
        p.spiritStones += ach.rewardStones;
        p.immortalJade += ach.rewardJade;
        if (ach.rewardItemId) {
          p.inventory[ach.rewardItemId] = (p.inventory[ach.rewardItemId] || 0) + (ach.rewardItemQty || 1);
        }
        this.persistPlayer(p);
        this.pendingVfx.push({ id: crypto.randomUUID(), worldId: p.worldId, ownerId: p.worldId === 'trial' ? p.id : undefined, kind: 'dotpha', x: p.x, y: p.y });
        this.sendToPlayer(p.id, {
          type: 'toast',
          text: `🏅 Đã nhận Thành Tựu [${ach.name}]: +${ach.rewardStones.toLocaleString('en-US')} Đá, +${ach.rewardJade} Tiên Ngọc!`,
          tone: 'gold',
        });
        break;
      }
      case 'partner_invite': {
        if (msg.targetAccountId === p.id) return;
        if (p.partnerId) {
          this.sendToPlayer(p.id, { type: 'toast', text: 'Bạn đã có Đạo Lữ rồi! Hãy giải ước trước nếu muốn kết duyên mới.', tone: 'error' });
          return;
        }
        const target = this.players.get(msg.targetAccountId);
        if (!target) {
          this.sendToPlayer(p.id, { type: 'toast', text: 'Đạo hữu này hiện không online!', tone: 'error' });
          return;
        }
        if (target.partnerId) {
          this.sendToPlayer(p.id, { type: 'toast', text: `${target.name} đã có Đạo Lữ rồi!`, tone: 'error' });
          return;
        }
        target.partnerRequestFrom = { id: p.id, name: p.name, username: p.username };
        this.sendToPlayer(target.id, { type: 'toast', text: `💍 ${p.name} (@${p.username}) gửi lời mời Kết Đạo Lữ! Vào Hồ Sơ để chấp nhận.`, tone: 'gold' });
        this.sendToPlayer(p.id, { type: 'toast', text: `Đã gửi lời mời Kết Đạo Lữ tới ${target.name}!`, tone: 'info' });
        break;
      }
      case 'partner_respond': {
        const req = p.partnerRequestFrom;
        p.partnerRequestFrom = null;
        if (!req) return;
        const sender = this.players.get(req.id);
        if (!msg.accept) {
          if (sender) this.sendToPlayer(sender.id, { type: 'toast', text: `${p.name} đã từ chối lời mời Kết Đạo Lữ.`, tone: 'info' });
          return;
        }
        if (!sender || sender.partnerId || p.partnerId) return;
        p.partnerId = sender.id;
        p.partnerName = sender.name;
        sender.partnerId = p.id;
        sender.partnerName = p.name;
        this.persistPlayer(p);
        this.persistPlayer(sender);
        this.pendingVfx.push({ id: crypto.randomUUID(), worldId: p.worldId, kind: 'dotpha', x: p.x, y: p.y });
        this.pushChat('system', 'sys', 'Nguyệt Lão', 'ĐẠO LỮ', '#ff78c8', `💍 Chúc mừng ${p.name} & ${sender.name} đã kết thành Đạo Lữ (đứng gần nhau +20% EXP & Tụ Khí)!`);
        break;
      }
      case 'partner_teleport': {
        if (!p.partnerId) return;
        const partner = this.players.get(p.partnerId);
        if (!partner) {
          this.sendToPlayer(p.id, { type: 'toast', text: 'Đạo Lữ của bạn hiện đang offline!', tone: 'error' });
          return;
        }
        if (partner.worldId === 'trial' || partner.worldId === 'glitch') {
          this.sendToPlayer(p.id, { type: 'toast', text: 'Đạo Lữ đang trong Bí Cảnh Boss riêng, không thể truyền tống vào!', tone: 'error' });
          return;
        }
        if (partner.worldId === 'ss2') {
          const pInst = partner.glitchInstId || partner.id;
          const curMembers = this.getSs2RoomPlayers(pInst).filter((m) => m.id !== p.id);
          if (curMembers.length >= 2) {
            this.sendToPlayer(p.id, { type: 'toast', text: 'Phòng Boss SS2 của Đạo Lữ đã đủ 2/2 người!', tone: 'error' });
            return;
          }
          if (p.worldId === 'trial') this.clearPlayerTrialBoss(p.id);
          this.joinExistingSs2Instance(p, pInst, partner, now);
          this.sendToPlayer(p.id, { type: 'toast', text: `💍🤝 Đã truyền tống vào chung phòng Boss SS2 hỗ trợ Đạo Lữ ${partner.name} (CO-OP 2/2)!`, tone: 'gold' });
          this.sendToPlayer(partner.id, { type: 'toast', text: `💍🤝 Đạo Lữ ${p.name} đã truyền tống vào cùng đánh Tam Nguyệt!`, tone: 'gold' });
          break;
        }
        if (p.worldId === 'trial') this.clearPlayerTrialBoss(p.id);
        if (p.worldId === 'ss2') this.cleanupOldSs2RoomIfEmpty(p);
        p.worldId = partner.worldId;
        p.glitchInstId = undefined;
        p.x = partner.x + 42;
        p.y = partner.y;
        p.vx = 0;
        p.vy = 0;
        p.lastTeleportAt = now;
        p.moveSeq += 1;
        this.sendToPlayer(p.id, { type: 'force_sync', worldId: p.worldId, x: p.x, y: p.y });
        this.broadcastMove(p);
        this.sendToPlayer(p.id, { type: 'toast', text: `💍 Đã truyền tống tới bên cạnh Đạo Lữ ${partner.name}!`, tone: 'gold' });
        break;
      }
      case 'partner_break': {
        if (!p.partnerId) return;
        const oldId = p.partnerId;
        p.partnerId = null;
        p.partnerName = null;
        this.persistPlayer(p);
        const partner = this.players.get(oldId);
        if (partner) {
          partner.partnerId = null;
          partner.partnerName = null;
          this.persistPlayer(partner);
          this.sendToPlayer(partner.id, { type: 'toast', text: `${p.name} đã giải ước Đạo Lữ.`, tone: 'info' });
        } else {
          sql.exec('UPDATE characters SET partner_id = NULL WHERE account_id = ?', oldId);
        }
        this.sendToPlayer(p.id, { type: 'toast', text: 'Đã giải ước Đạo Lữ.', tone: 'info' });
        break;
      }
      case 'admin_spawn_world_boss': {
        if (p.role !== 'admin') return;
        if (!this.spawnWorldBoss(now, true)) {
          this.sendToPlayer(p.id, { type: 'toast', text: 'Boss Thế Giới đang xuất hiện tại Diễn Võ Trường rồi!', tone: 'info' });
        }
        break;
      }

      case 'teleport_world':
        this.teleportToWorld(p, msg.target, now);
        break;
      case 'get_leaderboard':
        ws.send(JSON.stringify({ type: 'leaderboard_update', leaderboard: this.getLeaderboard(), sectLeaderboard: this.getSectLeaderboard() }));
        break;
      case 'change_skin': {
        const found = SKINS.find((s) => s.id === msg.skinId);
        if (!found) return;
        const canUse = !found.adminOnly || p.role === 'admin' || (p.unlockedSkins || []).includes(found.id);
        if (!canUse) {
          this.sendToPlayer(p.id, { type: 'toast', text: `Ngoại hình ${found.label} cần được Admin ban tặng mới có thể dùng!`, tone: 'error' });
          return;
        }
        p.skinId = found.id;
        this.persistPlayer(p);
        this.sendToPlayer(p.id, { type: 'toast', text: `Đã đổi ngoại hình: ${found.label}!`, tone: 'gold' });
        break;
      }
      case 'change_weapon': {
        const foundW = WEAPONS.find((w) => w.id === msg.weaponId);
        if (!foundW) return;
        if (!canUseWeapon(foundW.id, p.role, p.unlockedSkins)) {
          const reqSkin = SKINS.find((s) => s.id === foundW.requiredSkinId);
          this.sendToPlayer(p.id, {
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
        this.sendToPlayer(p.id, { type: 'toast', text: `Đã chuyển tu ${foundW.sectName} (${foundW.weaponLabel})!`, tone: 'gold' });
        break;
      }
      case 'update_profile': {
        let changed = false;
        if (typeof msg.name === 'string') {
          const cleanName = msg.name.trim().slice(0, 18);
          if (cleanName.length < 2) {
            this.sendToPlayer(p.id, { type: 'toast', text: 'Đạo hiệu phải có ít nhất 2 ký tự!', tone: 'error' });
            return;
          }
          if (cleanName !== p.name) {
            const oldName = p.name;
            p.name = cleanName;
            sql.exec('UPDATE accounts SET display_name = ? WHERE id = ?', cleanName, p.id);
            sql.exec('UPDATE sects SET leader_name = ? WHERE leader_name = ?', cleanName, oldName);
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
              unknownDefeated: Boolean(
                p.titleId === 'paradox_eraser' ||
                (p.inventory?.['chia_khoa_ss2'] || 0) > 0 ||
                (p.claimedAchievements || []).includes('unknown_slayer')
              ),
              tamNguyetDefeated: Boolean(
                p.titleId === 'tam_nguyet_slayer' ||
                (p.inventory?.['manh_ky_uc_tam_vi'] || 0) > 0 ||
                (p.claimedAchievements || []).includes('tam_nguyet_slayer')
              ),
              backroomsEscaped: Boolean(
                p.titleId === 'backrooms_escapee' ||
                (p.claimedAchievements || []).includes('backrooms_escapee')
              ),
              hollowDefeated: Boolean(
                p.titleId === 'hollow_survivor' ||
                (p.claimedAchievements || []).includes('hollow_survivor')
              ),
            })
          ) {
            this.sendToPlayer(p.id, { type: 'toast', text: 'Chưa đủ điều kiện mở khóa danh hiệu này!', tone: 'error' });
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
          this.sendToPlayer(p.id, { type: 'toast', text: 'Đã cập nhật Hồ Sơ Đạo Hữu!', tone: 'gold' });
        }
        break;
      }
      case 'claim_daily': {
        const today = new Date(now + 7 * 3600 * 1000).toISOString().slice(0, 10);
        if (p.lastCheckinDay === today) {
          this.sendToPlayer(p.id, { type: 'toast', text: 'Hôm nay bạn đã Điểm Danh rồi! Hãy quay lại ngày mai.', tone: 'info' });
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
        this.sendToPlayer(p.id, { type: 'toast', text: `Điểm Danh Ngày ${nextStreak}: +${reward.spiritStones} Đá, +${reward.immortalJade} Ngọc, +${reward.tuVi} Tu Vi!`, tone: 'gold' });
        break;
      }
      case 'send_gift_player': {
        if (msg.targetAccountId === p.id) return;
        const target = this.players.get(msg.targetAccountId);
        if (!target) {
          this.sendToPlayer(p.id, { type: 'toast', text: 'Đạo hữu nhận quà đang offline!', tone: 'error' });
          return;
        }
        const stones = Math.max(0, Math.round(msg.spiritStones || 0));
        const qty = Math.max(0, Math.round(msg.qty || 0));
        const item = msg.itemId ? ITEMS[msg.itemId] : undefined;
        if (stones === 0 && (!item || qty === 0)) return;
        if (p.spiritStones < stones) {
          this.sendToPlayer(p.id, { type: 'toast', text: 'Không đủ Linh Thạch để tặng!', tone: 'error' });
          return;
        }
        if (item && qty > 0 && (p.inventory[item.id] || 0) < qty) {
          this.sendToPlayer(p.id, { type: 'toast', text: `Không đủ ${item.name} trong hành trang!`, tone: 'error' });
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
        this.sendToPlayer(p.id, { type: 'toast', text: `Đã tặng ${target.name}: ${giftLabel}!`, tone: 'gold' });
        this.sendToPlayer(target.id, { type: 'toast', text: `${p.name} vừa tặng bạn ${giftLabel}!`, tone: 'gold' });
        break;
      }
      case 'toggle_fly':
        if (p.worldId === 'backrooms_l0') {
          this.sendToPlayer(p.id, { type: 'toast', text: 'Trần nhà quá thấp & linh khí nhiễu loạn — không thể Ngự Kiếm trong Level 0!', tone: 'error' });
          break;
        }
        p.flying = !p.flying;
        if (!p.flying && !isPointWalkable(p.x, p.y, p.worldId)) {
          const clamped = clampToNearestWalkable(p.x, p.y, p.worldId);
          p.x = clamped.x;
          p.y = clamped.y;
        }
        if (p.flying) p.meditating = false;
        this.sendToPlayer(p.id, { type: 'toast', text: p.flying ? 'Ngự Kiếm Phi Hành: Đã triệu hồi phi kiếm!' : 'Đã thu hồi phi kiếm.', tone: 'info' });
        break;
      case 'toggle_meditate':
        p.meditating = !p.meditating;
        if (p.meditating) {
          p.flying = false;
          p.vx = 0;
          p.vy = 0;
        }
        break;
      case 'toggle_auto':
        p.autoCultivate = !p.autoCultivate;
        if (p.autoCultivate && Math.hypot(p.vx, p.vy) < 5 && !p.flying) p.meditating = true;
        break;
      case 'basic_attack': {
        this.lastCombatAt = now;
        p.meditating = false;
        this.activeClientCastCid = typeof msg.cid === 'string' ? msg.cid : undefined;
        try {
          this.runBasicAttack(p, msg.aimAngle, now);
        } finally {
          this.activeClientCastCid = undefined;
        }
        break;
      }
      case 'cast_skill':
        this.lastCombatAt = now;
        this.activeClientCastCid = typeof msg.cid === 'string' ? msg.cid : undefined;
        try {
          this.handleCastSkill(p, msg.skillId, msg.targetX, msg.targetY, msg.aimAngle, now);
        } finally {
          this.activeClientCastCid = undefined;
        }
        break;
      case 'draw_ink': {
        if (p.weaponId !== 'hoa' || !Array.isArray(msg.points) || msg.points.length < 3) return;
        this.lastCombatAt = now;
        if ((p.cooldowns['ink_attack'] || 0) > now && !p.godMode) {
          this.sendToPlayer(p.id, { type: 'toast', text: 'Thần Bút đang hồi tụ mực!', tone: 'info' });
          return;
        }
        if (p.mp < 25 && !p.godMode) {
          this.sendToPlayer(p.id, { type: 'toast', text: 'Không đủ 25 Linh Lực cho Thần Bút!', tone: 'error' });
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
            this.sendToPlayer(op.id, { type: 'ink_stroke', stroke });
          }
        }
        break;
      }
      case 'interact': {
        const ent = this.entities.find((e) => e.id === msg.entityId && e.worldId === p.worldId);
        if (!ent || ent.respawnAt > now) return;
        if (Math.hypot(ent.x - p.x, ent.y - p.y) > 240) {
          this.sendToPlayer(p.id, { type: 'toast', text: 'Hãy di chuyển lại gần mục tiêu hơn!', tone: 'error' });
          return;
        }
        if (ent.kind === 'herb') {
          const tHerb = computeTalentSummary(p.talents);
          const itemId = ent.name === 'Huyền Hỏa Thảo' ? 'huyen_hoa_thao' : 'linh_thao';
          const bonusGather = Math.random() * 100 < tHerb.gatherBonusPct ? 2 : 1;
          p.inventory[itemId] = (p.inventory[itemId] || 0) + bonusGather;
          ent.respawnAt = now + 12000;
          this.advanceQuest(p, 'herb', 1);
          this.pendingTexts.push({ id: crypto.randomUUID(), x: ent.x, y: ent.y - 24, text: `+${bonusGather} ${ITEMS[itemId].name}`, color: '#58e396', kind: 'qi' });
          if (Math.random() * 100 < tHerb.encounterPct) {
            const encStones = 180 + Math.floor(Math.random() * 180);
            p.spiritStones += encStones;
            this.sendToPlayer(p.id, { type: 'toast', text: `Kỳ ngộ bất ngờ! Nhặt được thêm +${encStones} Linh Thạch!`, tone: 'gold' });
          }
        } else if (ent.kind === 'treasure') {
          ent.respawnAt = now + 45000;
          const tTr = computeTalentSummary(p.talents);
          const multBonus = Math.random() * 100 < tTr.gatherBonusPct + tTr.encounterPct ? 1.5 : 1;
          const stones = Math.round((380 + Math.floor(Math.random() * 480)) * multBonus);
          const jade = Math.round((15 + Math.floor(Math.random() * 25)) * multBonus);
          const tuVi = Math.max(220, Math.round(p.maxTuVi * 0.055));
          const lootPool = ['tu_khi_dan', 'hoi_linh_dan', 'truc_co_dan', 'kim_dan_bao_lo'];
          const bonusItem = lootPool[Math.floor(Math.random() * (p.realmId >= 6 ? 4 : 3))];
          p.spiritStones += stones;
          p.immortalJade += jade;
          p.tuVi = Math.min(p.maxTuVi, p.tuVi + tuVi);
          p.inventory[bonusItem] = (p.inventory[bonusItem] || 0) + 1;
          if (Math.random() * 100 < tTr.rareDropPct) {
            p.inventory['ho_kiep_dan'] = (p.inventory['ho_kiep_dan'] || 0) + 1;
          }
          p.treasuresOpened += 1;
          this.pendingVfx.push({ id: crypto.randomUUID(), kind: 'dotpha', x: ent.x, y: ent.y });
          this.pendingTexts.push({ id: crypto.randomUUID(), x: ent.x, y: ent.y - 34, text: `KỲ NGỘ! +${stones} Đá +${jade} Ngọc`, color: '#f5c451', kind: 'system' });
          this.sendToPlayer(p.id, { type: 'toast', text: `Mở ${ent.name}: +${stones} Đá, +${jade} Tiên Ngọc, +1 ${ITEMS[bonusItem].name}!`, tone: 'gold' });
          this.persistPlayer(p);
        } else if (ent.kind === 'ss2_key_drop') {
          if (ent.ownerId && ent.ownerId !== (p.glitchInstId || p.id)) return;
          this.entities = this.entities.filter((e) => e.id !== ent.id);
          p.inventory['chia_khoa_ss2'] = (p.inventory['chia_khoa_ss2'] || 0) + 1;
          if (!p.claimedAchievements) p.claimedAchievements = [];
          if (!p.claimedAchievements.includes('unknown_slayer')) p.claimedAchievements.push('unknown_slayer');
          p.titleId = 'paradox_eraser';
          const bonusStones = 2_000_000;
          const bonusJade = 100_000;
          p.spiritStones += bonusStones;
          p.immortalJade += bonusJade;
          this.persistPlayer(p);
          this.pendingVfx.push({ id: crypto.randomUUID(), worldId: 'glitch', kind: 'unknown_vortex', x: ent.x, y: ent.y, radius: 220, color: '#f5c451' });
          this.pendingTexts.push({ id: crypto.randomUUID(), worldId: 'glitch', x: ent.x, y: ent.y - 42, text: '🔑 NHẶT [CHÌA KHÓA SS2]!! ERR_TELEPORT...', color: '#f5c451', kind: 'system' });
          this.sendToPlayer(p.id, {
            type: 'key_pickup_glitch',
            itemName: 'Chìa Khóa SS2',
            spiritStones: bonusStones,
            immortalJade: bonusJade,
          });
          this.pushChat('system', 'sys', 'Vùng Lỗi', 'SS2 KEY', '#f5c451', `🔑 ${p.name} đã nhặt được [Chìa Khóa SS2] tại Vùng Lỗi trước khi không gian sụp đổ!`);
        } else if (ent.kind === 'dummy' || ent.kind === 'demon_beast') {
          // Route through standard weapon basic attack cooldown so interact CANNOT be spammed via Console!
          this.runBasicAttack(p, Math.atan2(ent.y - p.y, ent.x - p.x), now);
        }
        break;
      }
      case 'breakthrough': {
        if (p.role !== 'admin') {
          this.recordAntiCheatViolation(p, 'Thử Đột Phá Bỏ Qua Boss Bằng Console', 'high', 'Gửi gói breakthrough cũ không qua Boss Độ Kiếp', now);
          return;
        }
        const realm = REALMS[p.realmId];
        if (!realm || p.realmId >= REALMS.length - 1) return;
        if (p.tuVi < realm.maxTuVi && p.role !== 'admin') {
          this.sendToPlayer(p.id, { type: 'toast', text: 'Tu Vi chưa đủ 100%, hãy tiếp tục Tụ Khí!', tone: 'error' });
          return;
        }
        const nextRealm = REALMS[p.realmId + 1];
        const reqItemId = realm.breakthroughItemId;
        const reqQty = realm.breakthroughItemQty || 1;
        if (reqItemId && p.role !== 'admin') {
          const owned = p.inventory[reqItemId] || 0;
          if (owned < reqQty) {
            const itemName = ITEMS[reqItemId]?.name || reqItemId;
            this.sendToPlayer(p.id, {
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
        const tBrk = computeTalentSummary(p.talents, { chaosStacks: p.chaosStacks });
        const finalRate = computeBreakthroughChance({
          baseRate: realm.breakthroughRate + tBrk.breakthroughPct / 100,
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
          if (tBrk.hasAbsorbTribulation) {
            p.chaosStacks = (p.chaosStacks || 0) + 1;
          }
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
          this.sendToPlayer(p.id, {
            type: 'toast',
            text: `Vượt Thiên Kiếp thành công (${Math.round(finalRate * 100)}%)! Tấn thăng ${nextRealm.name}${tBrk.hasAbsorbTribulation ? ` · Hỗn Độn Thần Thể hấp thụ Lôi Kiếp (+8% Công/HP vĩnh viễn, tầng ${p.chaosStacks})!` : '!'}`,
            tone: 'gold',
          });
          this.pushChat('system', 'sys', 'Thiên Kiếp', 'ĐỘ KIẾP', '#f5c451', `Thiên Kiếp giáng thế! ${p.name} đã độ kiếp thành công lên ${nextRealm.name}!`);
          this.broadcast({ type: 'leaderboard_update', leaderboard: this.getLeaderboard() });
        } else {
          const failTier = rollBreakthroughFailureTier({
            isMajor: Boolean(realm.isMajorBreakthrough),
            choice,
            qteScore: msg.qteScore,
            dangerContext: Boolean(msg.dangerContext),
          });
          const toxinReduction = tBrk.toxinImmunePct > 0 ? 0.5 : 1;
          if (failTier === 'bao_the') {
            const retainFloor = tBrk.reincarnateRetainPct > 0 ? 0.85 : 0.72;
            p.tuVi = Math.round(realm.maxTuVi * retainFloor);
            p.hp = Math.max(40, Math.round(p.maxHp * 0.18));
            p.deviationKind = 'bao_the';
            p.deviationUntil = now + Math.round(35000 * toxinReduction);
            if (p.realmId > 0 && !REALMS[p.realmId - 1]?.isMajorBreakthrough && p.realmId % 3 !== 0 && tBrk.reincarnateRetainPct === 0) {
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
            this.sendToPlayer(p.id, {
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
            this.sendToPlayer(p.id, {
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
            this.sendToPlayer(p.id, {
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
          this.sendToPlayer(p.id, { type: 'toast', text: 'Binh khí đã đạt đỉnh phong Thần Binh +15!', tone: 'gold' });
          return;
        }
        const stoneCost = (curLv + 1) * 350;
        const yeuDanCost = curLv + 1;
        const ownedYeuDan = p.inventory['yeu_dan'] || 0;
        if (p.spiritStones < stoneCost || ownedYeuDan < yeuDanCost) {
          this.sendToPlayer(p.id, {
            type: 'toast',
            text: `Cần ${stoneCost.toLocaleString('en-US')} Linh Thạch & ${yeuDanCost} Yêu Đan để cường hóa +${curLv + 1}!`,
            tone: 'error',
          });
          return;
        }
        p.spiritStones -= stoneCost;
        p.inventory['yeu_dan'] = ownedYeuDan - yeuDanCost;
        if (p.inventory['yeu_dan'] <= 0) delete p.inventory['yeu_dan'];

        const tForge = computeTalentSummary(p.talents);
        const rate = (curLv < 4 ? 1.0 : Math.max(0.38, 1 - (curLv - 3) * 0.055)) + tForge.craftSuccessPct / 100;
        if (Math.random() <= rate) {
          p.weaponLevel = curLv + 1;
          this.computeStats(p, now);
          this.pendingVfx.push({ id: crypto.randomUUID(), kind: 'dotpha', x: p.x, y: p.y });
          this.pendingTexts.push({ id: crypto.randomUUID(), x: p.x, y: p.y - 45, text: `CƯỜNG HÓA +${p.weaponLevel}!`, color: '#ffbe55', kind: 'system' });
          this.sendToPlayer(p.id, { type: 'toast', text: `Tôi luyện thành công! Vũ khí đạt +${p.weaponLevel} (+${p.weaponLevel * 8}% ATK)!`, tone: 'gold' });
        } else {
          this.sendToPlayer(p.id, { type: 'toast', text: `Cường hóa +${curLv + 1} thất bại (${Math.round(rate * 100)}%) — cấp vũ khí giữ nguyên +${curLv}!`, tone: 'error' });
        }
        this.persistPlayer(p);
        break;
      }
      case 'use_item': {
        const count = p.inventory[msg.itemId] || 0;
        const item = ITEMS[msg.itemId];
        if (!item || count <= 0) return;
        if (msg.itemId === 'manh_ky_uc_tam_vi') {
          p.inventory[msg.itemId] = count - 1;
          if (p.inventory[msg.itemId] <= 0) delete p.inventory[msg.itemId];
          p.adminBonus = p.adminBonus || {};
          p.adminBonus.hp = (p.adminBonus.hp || 0) + 25_000;
          p.adminBonus.atk = (p.adminBonus.atk || 0) + 4_500;
          p.adminBonus.critPct = (p.adminBonus.critPct || 0) + 4;
          p.spiritStones += 2_500_000;
          this.computeStats(p, now);
          p.hp = p.maxHp;
          p.mp = p.maxMp;
          this.persistPlayer(p);
          this.pendingVfx.push({ id: crypto.randomUUID(), worldId: p.worldId, x: p.x, y: p.y, kind: 'dotpha' });
          this.sendToPlayer(p.id, { type: 'toast', text: '📖 Hấp thụ [Mảnh Ký Ức (Tam Vị)]: +25,000 HP, +4,500 ATK, +4% Crit vĩnh viễn & +2,500,000 Linh Thạch!', tone: 'gold' });
          break;
        }
        if (msg.itemId === 'vat_pham_an_ss2') {
          p.inventory[msg.itemId] = count - 1;
          if (p.inventory[msg.itemId] <= 0) delete p.inventory[msg.itemId];
          p.adminBonus = p.adminBonus || {};
          p.adminBonus.hp = (p.adminBonus.hp || 0) + 12_000;
          p.adminBonus.atk = (p.adminBonus.atk || 0) + 2_500;
          p.immortalJade += 150_000;
          p.spiritStones += 8_000_000;
          p.inventory['bat_tu_than_thuy'] = (p.inventory['bat_tu_than_thuy'] || 0) + 15;
          p.inventory['ho_kiep_dan'] = (p.inventory['ho_kiep_dan'] || 0) + 10;
          this.computeStats(p, now);
          this.persistPlayer(p);
          this.pendingVfx.push({ id: crypto.randomUUID(), worldId: p.worldId, x: p.x, y: p.y, kind: 'unknown_vortex', radius: 220, color: '#ff245b' });
          this.sendToPlayer(p.id, { type: 'toast', text: '🎲 Mở [Vật Phẩm Ẩn (?)]: +150,000 Tiên Ngọc, +8,000,000 Đá, +15 Bất Tử Thần Thủy & +12k HP / +2.5k ATK vĩnh viễn!', tone: 'gold' });
          break;
        }
        if (!item.effect) return;
        p.inventory[msg.itemId] = count - 1;
        if (p.inventory[msg.itemId] <= 0) delete p.inventory[msg.itemId];
        if (item.effect.hp) p.hp = Math.min(p.maxHp, p.hp + item.effect.hp);
        if (item.effect.mp) p.mp = Math.min(p.maxMp, p.mp + item.effect.mp);
        if (item.effect.tuVi) {
          p.tuVi = Math.min(p.maxTuVi, p.tuVi + item.effect.tuVi);
          this.pendingTexts.push({ id: crypto.randomUUID(), x: p.x, y: p.y - 34, text: `+${item.effect.tuVi} Tu Vi`, color: '#58e396', kind: 'qi' });
        }
        if (item.effect.buffDoublePillSec) p.doublePillUntil = Math.max(now, p.doublePillUntil) + item.effect.buffDoublePillSec * 1000;
        if (item.effect.breakthroughBonus) {
          p.tribulationBuffUntil = Math.max(now, p.tribulationBuffUntil) + 90_000;
          this.pendingTexts.push({ id: crypto.randomUUID(), x: p.x, y: p.y - 50, text: 'HỘ KIẾP +20% (90s)', color: '#c48bff', kind: 'system' });
        }
        this.pendingVfx.push({ id: crypto.randomUUID(), kind: 'danhoi', x: p.x, y: p.y });
        this.sendToPlayer(p.id, { type: 'toast', text: `Đã sử dụng ${item.name}!`, tone: 'info' });
        break;
      }
      case 'craft_pill': {
        const recipe = ALCHEMY_RECIPES.find((r) => r.id === msg.recipeId);
        if (!recipe || p.realmId < recipe.minRealmId || p.spiritStones < recipe.spiritStoneCost) return;
        for (const ing of recipe.ingredients) {
          if ((p.inventory[ing.itemId] || 0) < ing.qty) return;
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
        this.sendToPlayer(p.id, {
          type: 'toast',
          text: isSupreme
            ? `🌟 ĐAN CỰC PHẨM! Luyện thành công ${qtyOut}x ${ITEMS[recipe.outputItemId].name} (x2 hiệu quả)!`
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
          this.sendToPlayer(p.id, {
            type: 'toast',
            text: 'Công pháp vượt Tầng 10 cần cảnh giới Nguyên Anh I hoặc Thiên Phú [Ngũ Hành Tạp Linh Căn / Hỗn Độn Thần Thể]!',
            tone: 'error',
          });
          return;
        }
        const cost = gf.baseCost * (lv + 1);
        if (lv >= gf.maxLevel || p.spiritStones < cost) return;
        p.spiritStones -= cost;
        p.gongfa[gf.id] = lv + 1;
        this.computeStats(p, now);
        this.sendToPlayer(p.id, { type: 'toast', text: `Lĩnh ngộ ${gf.name} Tầng ${lv + 1}!`, tone: 'gold' });
        break;
      }
      case 'reroll_talents': {
        const locked = Array.isArray(msg.lockedIndices)
          ? Array.from(new Set(msg.lockedIndices.filter((n): n is number => typeof n === 'number' && n >= 0 && n < 3))).slice(0, 2)
          : [];
        const cost = computeTalentRerollCost(locked.length);
        if (p.role !== 'admin' && p.spiritStones < cost) {
          this.sendToPlayer(p.id, {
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
        const topNew = rolled.talents
          .filter((_, idx) => !locked.includes(idx))
          .map((id) => TALENT_MAP[id])
          .find((t) => t.rarity === 'tien' || t.rarity === 'thien' || t.rarity === 'dia');
        if (topNew && (topNew.rarity === 'thien' || topNew.rarity === 'tien')) {
          this.pushChat('system', 'sys', 'Thiên Mệnh', TALENT_RARITIES[topNew.rarity].label.toUpperCase(), TALENT_RARITIES[topNew.rarity].color, `Đạo hữu ${p.name} vừa thức tỉnh ${TALENT_RARITIES[topNew.rarity].label} [${topNew.name}]!`);
        }
        const tAfter = computeTalentSummary(p.talents, { chaosStacks: p.chaosStacks });
        this.sendToPlayer(p.id, {
          type: 'toast',
          text:
            tAfter.activeCombos.length > 0
              ? `✨ Kích hoạt Combo Ẩn [${tAfter.activeCombos[0].name}]! (${rolled.triggeredPity !== 'none' ? 'Nổ Bảo Hiểm!' : 'Tẩy luyện thành công'})`
              : rolled.triggeredPity === 'legendary'
              ? '🌟 Nổ Bảo Hiểm 100 lượt! Nhận Thiên/Tiên Phẩm!'
              : rolled.triggeredPity === 'epic'
              ? '💜 Nổ Bảo Hiểm 50 lượt! Nhận Địa Phẩm (Tím)!'
              : 'Đã tẩy luyện Thiên Phú thành công!',
          tone: 'gold',
        });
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
        if (p.spiritStones < pet.costSpiritStones) return;
        p.spiritStones -= pet.costSpiritStones;
        p.ownedPets.push(pet.id);
        p.petId = pet.id;
        this.computeStats(p, now);
        this.sendToPlayer(p.id, { type: 'toast', text: `Khế ước thành công Linh Thú ${pet.name}!`, tone: 'gold' });
        break;
      }
      case 'equip_pet':
        if (msg.petId === null || p.ownedPets.includes(msg.petId)) {
          p.petId = msg.petId;
          this.computeStats(p, now);
        }
        break;
      case 'claim_quest': {
        const q = QUESTS.find((x) => x.id === p.activeQuestId);
        if (!q || p.questProgress < q.targetCount) return;
        p.spiritStones += q.rewardSpiritStones;
        p.immortalJade += q.rewardJade;
        p.tuVi = Math.min(p.maxTuVi, p.tuVi + q.rewardTuVi);
        const idx = QUESTS.findIndex((x) => x.id === q.id);
        p.activeQuestId = QUESTS[(idx + 1) % QUESTS.length].id;
        p.questProgress = 0;
        this.sendToPlayer(p.id, { type: 'toast', text: `Hoàn thành "${q.title}"!`, tone: 'gold' });
        break;
      }
      case 'activate_tulinh_buff':
        if (p.tuLinhBuffUntil > now || (p.immortalJade < 10 && p.role !== 'admin')) return;
        if (p.role !== 'admin') p.immortalJade -= 10;
        p.tuLinhBuffUntil = now + 180000;
        this.sendToPlayer(p.id, { type: 'toast', text: 'Đã kích hoạt Tụ Linh x1.3 trong 3 phút!', tone: 'gold' });
        break;
      case 'chat': {
        if (p.muted) {
          this.sendToPlayer(p.id, { type: 'toast', text: 'Bạn đang bị Admin cấm chat trên toàn server!', tone: 'error' });
          return;
        }
        const clean = msg.text.trim();
        if (!clean) return;
        const realm = REALMS[p.realmId];
        const ch = msg.channel === 'system' ? 'world' : msg.channel;
        this.pushChat(ch, p.id, p.name, p.role === 'admin' ? 'ADMIN' : realm.shortTag, p.role === 'admin' ? '#ff5c7a' : realm.badgeColor, clean);
        break;
      }
      case 'sect_create': {
        const name = msg.name.trim().slice(0, 24);
        if (name.length < 3 || (p.spiritStones < 1000 && p.role !== 'admin')) return;
        try {
          const sectId = `sect_${crypto.randomUUID().slice(0, 8)}`;
          sql.exec('INSERT INTO sects (id, name, leader_name, level, notice, created_at) VALUES (?, ?, ?, 1, ?, ?)', sectId, name, p.name, `Tông môn mới thành lập bởi ${p.name}!`, now);
          if (p.role !== 'admin') p.spiritStones -= 1000;
          p.sectId = sectId;
          p.sectName = name;
          this.persistPlayer(p);
          this.broadcast({ type: 'sects_update', sects: this.getSects() });
        } catch {
          this.sendToPlayer(p.id, { type: 'toast', text: 'Tên Tông Môn đã tồn tại!', tone: 'error' });
        }
        break;
      }
      case 'sect_join': {
        const rows = sql.exec<{ id: string; name: string }>('SELECT id, name FROM sects WHERE id = ?', msg.sectId).toArray();
        if (rows.length === 0) return;
        p.sectId = rows[0].id;
        p.sectName = rows[0].name;
        this.persistPlayer(p);
        this.broadcast({ type: 'sects_update', sects: this.getSects() });
        break;
      }
      case 'market_list': {
        const item = ITEMS[msg.itemId];
        const qty = Math.floor(Number(msg.qty));
        const pricePerUnit = Math.floor(Number(msg.pricePerUnit));
        if (!item || !Number.isSafeInteger(qty) || !Number.isSafeInteger(pricePerUnit) || qty <= 0 || qty > 99999 || pricePerUnit <= 0 || pricePerUnit > 50_000_000 || (p.inventory[msg.itemId] || 0) < qty) return;
        p.inventory[msg.itemId] -= qty;
        if (p.inventory[msg.itemId] <= 0) delete p.inventory[msg.itemId];
        sql.exec('INSERT INTO market_listings (id, seller_id, seller_name, item_id, qty, price_per_unit, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
          `mkt_${crypto.randomUUID().slice(0, 8)}`, p.id, p.name, msg.itemId, qty, pricePerUnit, now);
        this.persistPlayer(p);
        this.broadcast({ type: 'market_update', market: this.getMarketListings() });
        break;
      }
      case 'market_buy': {
        const rows = sql.exec<any>('SELECT * FROM market_listings WHERE id = ?', msg.listingId).toArray();
        if (rows.length === 0) return;
        const l = rows[0];
        const total = l.qty * l.price_per_unit;
        if (l.seller_id === p.id) {
          sql.exec('DELETE FROM market_listings WHERE id = ?', l.id);
          p.inventory[l.item_id] = (p.inventory[l.item_id] || 0) + l.qty;
          this.broadcast({ type: 'market_update', market: this.getMarketListings() });
          return;
        }
        if (p.spiritStones < total) return;
        p.spiritStones -= total;
        p.inventory[l.item_id] = (p.inventory[l.item_id] || 0) + l.qty;
        sql.exec('DELETE FROM market_listings WHERE id = ?', l.id);
        const seller = this.players.get(l.seller_id);
        if (seller) seller.spiritStones += total;
        else sql.exec('UPDATE characters SET spirit_stones = spirit_stones + ? WHERE account_id = ?', total, l.seller_id);
        this.persistPlayer(p);
        this.broadcast({ type: 'market_update', market: this.getMarketListings() });
        break;
      }
      case 'market_cancel': {
        const rows = sql.exec<any>('SELECT * FROM market_listings WHERE id = ? AND seller_id = ?', msg.listingId, p.id).toArray();
        if (rows.length === 0) return;
        sql.exec('DELETE FROM market_listings WHERE id = ?', rows[0].id);
        p.inventory[rows[0].item_id] = (p.inventory[rows[0].item_id] || 0) + rows[0].qty;
        this.broadcast({ type: 'market_update', market: this.getMarketListings() });
        break;
      }
      case 'ac_violation': {
        if (p.role === 'admin') return;
        const kind = String(msg.kind || '').slice(0, 48);
        // Completely ignore noisy legacy v1 client kinds from unrefreshed cached tabs!
        if (kind === 'devtools_console_open' || kind === 'console_prototype_tamper' || kind === 'devtools_panel_open' || !kind) {
          return;
        }
        const detail = String(msg.detail || '').slice(0, 140);
        const labelMap: Record<string, { label: string; sev: 'low' | 'medium' | 'high' }> = {
          devtools_shortcut: { label: 'Mở Console / DevTools (Xác thực 2 lớp)', sev: 'medium' },
          console_script_inject: { label: 'Can Thiệp Script Console Khi Đang Chơi', sev: 'high' },
          clock_speedhack: { label: 'Nghi Vấn Tăng Tốc Đồng Hồ (Speedhack)', sev: 'high' },
        };
        const mapped = labelMap[kind];
        if (!mapped) return;
        this.recordAntiCheatViolation(p, mapped.label, mapped.sev, detail, now);
        break;
      }
      case 'admin_get_anticheat': {
        if (p.role !== 'admin') return;
        const data = this.getAntiCheatData();
        ws.send(JSON.stringify({ type: 'admin_anticheat_data', logs: data.logs, suspects: data.suspects }));
        break;
      }
      case 'admin_resolve_anticheat': {
        if (p.role !== 'admin') return;
        const row = sql
          .exec<{ id: string; account_id: string; username: string; ip: string; reason: string }>(
            'SELECT id, account_id, username, ip, reason FROM anticheat_logs WHERE id = ?',
            msg.logId
          )
          .toArray()[0];
        if (!row) return;
        const act = msg.action;
        if (act === 'dismiss') {
          sql.exec("UPDATE anticheat_logs SET status = 'dismissed' WHERE id = ?", row.id);
          this.sendToPlayer(p.id, { type: 'toast', text: `✅ Đã bỏ qua yêu cầu Anti-Cheat của @${row.username}.`, tone: 'info' });
        } else if (act === 'kick') {
          sql.exec("UPDATE anticheat_logs SET status = 'kicked' WHERE id = ?", row.id);
          const reason = String(msg.reason || row.reason || 'Cảnh cáo Anti-Cheat').slice(0, 80);
          this.sendToPlayer(row.account_id, { type: 'kicked', reason: `⚠ Admin cảnh cáo (${reason}) — Vui lòng tắt Console/công cụ can thiệp!` });
          for (const tws of this.ctx.getWebSockets(`acc:${row.account_id}`)) {
            try { tws.close(4002, 'AdminAntiCheatKick'); } catch {}
          }
          this.players.delete(row.account_id);
          this.sendToPlayer(p.id, { type: 'toast', text: `👢 Đã Kick cảnh cáo @${row.username}!`, tone: 'gold' });
        } else if (act === 'nerf') {
          sql.exec("UPDATE anticheat_logs SET status = 'nerfed' WHERE id = ?", row.id);
          this.rebalanceSingleAccountSql(row.account_id, 'rebalance');
          this.broadcast({ type: 'leaderboard_update', leaderboard: this.getLeaderboard(), sectLeaderboard: this.getSectLeaderboard() });
          this.sendToPlayer(p.id, { type: 'toast', text: `⚖ Đã Nerf chuẩn hóa chỉ số @${row.username}!`, tone: 'gold' });
        } else if (act === 'ban') {
          if (msg.confirmStep !== 2) {
            this.sendToPlayer(p.id, { type: 'toast', text: '⚠ Cần xác nhận đủ 2 bước trước khi duyệt Ban Vĩnh Viễn!', tone: 'error' });
            return;
          }
          const targetInfo = sql.exec<{ role: string; last_ip: string }>('SELECT role, last_ip FROM accounts WHERE id = ?', row.account_id).toArray()[0];
          if (targetInfo && targetInfo.role !== 'admin') {
            const ip = targetInfo.last_ip || row.ip || '';
            const adminSharesIp = Boolean(ip && sql.exec<{ id: string }>("SELECT id FROM accounts WHERE last_ip = ? AND role = 'admin' LIMIT 1", ip).toArray().length > 0);
            const reason = String(msg.reason || `Anti-Cheat: ${row.reason}`).slice(0, 80);
            sql.exec('UPDATE accounts SET banned = 1, perma_banned = 1, ban_reason = ? WHERE id = ?', reason, row.account_id);
            sql.exec('DELETE FROM sessions WHERE account_id = ?', row.account_id);
            if (ip && !adminSharesIp) {
              sql.exec('INSERT OR REPLACE INTO banned_ips (ip, account_id, reason, created_at) VALUES (?, ?, ?, ?)', ip, row.account_id, reason, now);
            }
            this.sendToPlayer(row.account_id, { type: 'kicked', reason: `☠ Admin đã duyệt BAN VĨNH VIỄN tài khoản & IP: ${reason}` });
            for (const tws of this.ctx.getWebSockets(`acc:${row.account_id}`)) {
              try { tws.close(4003, 'AdminAntiCheatBan'); } catch {}
            }
            this.players.delete(row.account_id);
            this.acState.delete(row.account_id);
            sql.exec("UPDATE anticheat_logs SET status = 'banned' WHERE account_id = ? AND status = 'pending'", row.account_id);
            this.pushChat('system', 'sys', 'Thiên Đạo Anti-Cheat', 'PHÁN QUYẾT', '#ff245b', `🛡 Admin ${p.name} đã duyệt phong ấn VĨNH VIỄN [@${row.username}] (${reason})!`);
            this.sendToPlayer(p.id, { type: 'toast', text: `☠ Đã duyệt Ban Vĩnh Viễn @${row.username}!`, tone: 'gold' });
          }
        }
        ws.send(JSON.stringify({ type: 'admin_accounts', accounts: this.getAdminAccountSummaries(), recoveryRequests: this.getRecoveryRequests() }));
        const acData = this.getAntiCheatData();
        ws.send(JSON.stringify({ type: 'admin_anticheat_data', logs: acData.logs, suspects: acData.suspects }));
        break;
      }
      case 'admin_unban_all_ac': {
        if (p.role !== 'admin') return;
        const cnt = this.unbanAllAntiCheatAccounts();
        this.broadcast({ type: 'leaderboard_update', leaderboard: this.getLeaderboard(), sectLeaderboard: this.getSectLeaderboard() });
        ws.send(JSON.stringify({ type: 'admin_accounts', accounts: this.getAdminAccountSummaries(), recoveryRequests: this.getRecoveryRequests() }));
        const acData = this.getAntiCheatData();
        ws.send(JSON.stringify({ type: 'admin_anticheat_data', logs: acData.logs, suspects: acData.suspects }));
        this.sendToPlayer(p.id, { type: 'toast', text: `🔓 Đã gỡ ban ${cnt} tài khoản bị Anti-Cheat phong ấn & mở sạch IP liên quan!`, tone: 'gold' });
        break;
      }
      case 'admin_nerf_player': {
        if (p.role !== 'admin') return;
        const mode = msg.mode === 'hard_reset' ? 'hard_reset' : 'rebalance';
        if (this.rebalanceSingleAccountSql(msg.targetAccountId, mode)) {
          this.broadcast({ type: 'leaderboard_update', leaderboard: this.getLeaderboard(), sectLeaderboard: this.getSectLeaderboard() });
          ws.send(JSON.stringify({ type: 'admin_accounts', accounts: this.getAdminAccountSummaries(), recoveryRequests: this.getRecoveryRequests() }));
          const acData = this.getAntiCheatData();
          ws.send(JSON.stringify({ type: 'admin_anticheat_data', logs: acData.logs, suspects: acData.suspects }));
          this.sendToPlayer(p.id, {
            type: 'toast',
            text: mode === 'hard_reset' ? '⚖ Đã Hard-Reset chỉ số tài khoản về Luyện Khí I Lv.1!' : '⚖ Đã Nerf & chuẩn hóa chỉ số tài khoản thành công!',
            tone: 'gold',
          });
        }
        break;
      }
      case 'admin_rebalance_all': {
        if (p.role !== 'admin') return;
        const n = this.rebalanceAllNonAdminPlayers();
        this.broadcast({ type: 'leaderboard_update', leaderboard: this.getLeaderboard(), sectLeaderboard: this.getSectLeaderboard() });
        ws.send(JSON.stringify({ type: 'admin_accounts', accounts: this.getAdminAccountSummaries(), recoveryRequests: this.getRecoveryRequests() }));
        const acData = this.getAntiCheatData();
        ws.send(JSON.stringify({ type: 'admin_anticheat_data', logs: acData.logs, suspects: acData.suspects }));
        this.pushChat('system', 'sys', 'Thiên Đạo', 'CÂN BẰNG', '#f5c451', `Admin đã kích hoạt Thiên Đạo Cân Bằng — chuẩn hóa chỉ số toàn bộ ${n} đạo hữu trên server!`);
        this.sendToPlayer(p.id, { type: 'toast', text: `Đã Nerf & chuẩn hóa thành công ${n} tài khoản trên server!`, tone: 'gold' });
        break;
      }
      case 'activate_overdrive': {
        if ((p.overdriveUntil || 0) > now) return;
        if ((p.overdriveCharge || 0) < 100 && !p.godMode) {
          this.sendToPlayer(p.id, { type: 'toast', text: 'Nộ Khí chưa đạt 100%! Hãy tung chiêu hoặc đánh trúng kẻ địch để tích nộ.', tone: 'error' });
          return;
        }
        p.overdriveCharge = 0;
        p.overdriveUntil = now + 10_000;
        this.computeStats(p, now);
        this.pendingVfx.push({
          id: crypto.randomUUID(),
          worldId: p.worldId,
          ownerId: p.worldId === 'trial' ? p.id : p.worldId === 'glitch' || p.worldId === 'ss2' ? (p.glitchInstId || p.id) : undefined,
          kind: 'dotpha',
          x: p.x,
          y: p.y,
          color: '#ff4260',
        });
        this.pendingTexts.push({
          id: crypto.randomUUID(),
          worldId: p.worldId,
          ownerId: p.worldId === 'trial' ? p.id : p.worldId === 'glitch' || p.worldId === 'ss2' ? (p.glitchInstId || p.id) : undefined,
          x: p.x,
          y: p.y - 54,
          text: 'THIÊN NHÂN HỢP NHẤT! +35% CÔNG',
          color: '#ffe27a',
          kind: 'crit',
        });
        this.sendToPlayer(p.id, { type: 'toast', text: 'Đã bùng nổ Thiên Nhân Hợp Nhất! +35% Công Kích & -20% Hồi Chiêu trong 10 giây!', tone: 'gold' });
        break;
      }
      case 'minigame_fish_claim': {
        const fishTable: Record<string, { name: string; stones: number; jade: number }> = {
          chep_linh: { name: 'Cá Chép Linh Khí', stones: 320, jade: 2 },
          thanh_lien: { name: 'Thanh Liên Ngư', stones: 620, jade: 5 },
          van_hai: { name: 'Vân Hải Ngân Ngư', stones: 1100, jade: 9 },
          tu_quang: { name: 'Tử Quang Cẩm Lý', stones: 1850, jade: 16 },
          kim_long: { name: 'Kim Long Ngư', stones: 3400, jade: 28 },
          huyen_bang: { name: 'Huyền Băng Long Ngư', stones: 4600, jade: 38 },
          huyet_anh: { name: 'Huyết Ảnh Cổ Ngư', stones: 7200, jade: 60 },
          ruong_co: { name: 'Rương Cổ Trôi Dạt', stones: 5500, jade: 55 },
        };
        const sp = fishTable[msg.speciesId];
        if (!sp) return;
        const mult = msg.perfect ? 1.35 : 1;
        const stones = Math.round(sp.stones * mult);
        const jade = Math.round(sp.jade * mult);
        p.spiritStones += stones;
        p.immortalJade += jade;
        p.minigameStats.fishCaught += 1;
        if (!p.minigameStats.fishSpecies.includes(msg.speciesId)) {
          p.minigameStats.fishSpecies.push(msg.speciesId);
        }
        this.grantExp(p, msg.perfect ? 180 : 120, now);
        this.persistPlayer(p);
        this.sendToPlayer(p.id, {
          type: 'toast',
          text: `Câu được [${sp.name}]${msg.perfect ? ' (Hoàn Hảo!)' : ''}: +${stones.toLocaleString('en-US')} Đá, +${jade} Tiên Ngọc!`,
          tone: 'gold',
        });
        break;
      }
      case 'minigame_alchemy_claim': {
        const validItems = new Set(['hoi_linh_dan', 'tu_khi_dan', 'truc_co_dan']);
        if (!validItems.has(msg.itemId)) return;
        const hits = Math.max(0, Math.min(3, Math.floor(Number(msg.hits) || 0)));
        const qty = hits === 3 ? 3 : hits === 2 ? 2 : 1;
        const jadeBonus = hits === 3 ? 18 : hits === 2 ? 7 : 2;
        p.inventory[msg.itemId] = (p.inventory[msg.itemId] || 0) + qty;
        p.immortalJade += jadeBonus;
        p.pillsCrafted += qty;
        if (hits === 3) p.minigameStats.perfectPills += 1;
        this.advanceQuest(p, 'craft_pill', qty);
        this.grantExp(p, 90 + hits * 65, now);
        this.persistPlayer(p);
        const grade = hits === 3 ? 'Cực Phẩm' : hits === 2 ? 'Thượng Phẩm' : hits === 1 ? 'Trung Phẩm' : 'Hạ Phẩm';
        this.sendToPlayer(p.id, {
          type: 'toast',
          text: `Luyện Đan ${grade} (${hits}/3): +${qty} ${ITEMS[msg.itemId]?.name || msg.itemId} & +${jadeBonus} Tiên Ngọc!`,
          tone: hits >= 2 ? 'gold' : 'info',
        });
        break;
      }
      case 'minigame_trigram_claim': {
        const floor = Math.max(1, Math.min(15, Math.floor(Number(msg.floor) || 0)));
        const stones = floor * 480 + floor * floor * 90;
        const jade = floor * 4 + (floor >= 5 ? 12 : 0) + (floor >= 9 ? 35 : 0);
        const tuViGain = Math.min(p.maxTuVi, Math.round(p.qiPerSec * 12 * floor));
        p.spiritStones += stones;
        p.immortalJade += jade;
        p.tuVi = Math.min(p.maxTuVi, p.tuVi + tuViGain);
        if (floor > p.minigameStats.bestTrigramFloor) {
          p.minigameStats.bestTrigramFloor = floor;
        }
        this.grantExp(p, floor * 95, now);
        this.persistPlayer(p);
        this.sendToPlayer(p.id, {
          type: 'toast',
          text: `Phá giải Tầng ${floor} Bát Quái Trận: +${stones.toLocaleString('en-US')} Đá, +${jade} Ngọc, +${tuViGain.toLocaleString('en-US')} Tu Vi!`,
          tone: 'gold',
        });
        break;
      }
      case 'minigame_stone_cut': {
        const tierCost: Record<'pham' | 'linh' | 'hondon', number> = { pham: 600, linh: 2500, hondon: 8000 };
        const cost = tierCost[msg.tier];
        if (!cost) return;
        const today = new Date().toISOString().slice(0, 10);
        if (p.minigameStats.stonesCutDate !== today) {
          p.minigameStats.stonesCutDate = today;
          p.minigameStats.stonesCutToday = 0;
        }
        if (p.minigameStats.stonesCutToday >= 10) {
          this.sendToPlayer(p.id, { type: 'toast', text: 'Bạn đã mổ đủ 10 khối Nguyên Thạch hôm nay! Quay lại ngày mai nhé.', tone: 'error' });
          return;
        }
        if (p.spiritStones < cost) {
          this.sendToPlayer(p.id, { type: 'toast', text: `Không đủ ${cost.toLocaleString('en-US')} Linh Thạch!`, tone: 'error' });
          return;
        }
        p.spiritStones -= cost;
        p.minigameStats.stonesCutToday += 1;
        p.minigameStats.totalStonesCut += 1;
        const r = Math.random();
        let outcome: 'empty' | 'stones' | 'material' | 'jackpot' = 'empty';
        let label = 'Đá Rỗng · Hoàn Vốn Nhẹ';
        let rewardStones = Math.round(cost * 0.35);
        let rewardJade = 0;
        let rewardItemId: string | undefined;
        let rewardItemQty: number | undefined;
        if (r < 0.08) {
          outcome = 'jackpot';
          label = 'ĐẠI NỔ LÕI TIÊN NGỌC!!';
          rewardStones = Math.round(cost * 2.6);
          rewardJade = msg.tier === 'hondon' ? 140 : msg.tier === 'linh' ? 55 : 18;
          p.minigameStats.jackpots += 1;
        } else if (r < 0.34) {
          outcome = 'material';
          label = 'LÕI DỊ BẢO HIẾM!';
          rewardStones = Math.round(cost * 0.6);
          rewardJade = msg.tier === 'hondon' ? 35 : msg.tier === 'linh' ? 14 : 4;
          rewardItemId = msg.tier === 'pham' ? 'tu_khi_dan' : 'kim_dan_bao_lo';
          rewardItemQty = msg.tier === 'hondon' ? 3 : 2;
        } else if (r < 0.72) {
          outcome = 'stones';
          label = 'MẠCH LINH THẠCH TINH KHIẾT';
          rewardStones = Math.round(cost * 1.45);
          rewardJade = msg.tier === 'hondon' ? 12 : msg.tier === 'linh' ? 5 : 1;
        }
        p.spiritStones += rewardStones;
        p.immortalJade += rewardJade;
        if (rewardItemId && rewardItemQty) {
          p.inventory[rewardItemId] = (p.inventory[rewardItemId] || 0) + rewardItemQty;
        }
        this.persistPlayer(p);
        this.sendToPlayer(p.id, {
          type: 'minigame_stone_result',
          tier: msg.tier,
          outcome,
          label,
          spiritStones: rewardStones,
          immortalJade: rewardJade,
          itemId: rewardItemId,
          itemQty: rewardItemQty,
        });
        break;
      }
      case 'claim_codex_milestone': {
        const defs: Record<string, { jade: number; stones: number; check: (s: MinigameStats) => boolean }> = {
          fish_5: { jade: 40, stones: 3000, check: (s) => s.fishCaught >= 5 },
          fish_species_5: { jade: 90, stones: 8000, check: (s) => s.fishSpecies.length >= 5 },
          trigram_5: { jade: 70, stones: 6000, check: (s) => s.bestTrigramFloor >= 5 },
          trigram_9: { jade: 180, stones: 18000, check: (s) => s.bestTrigramFloor >= 9 },
          pill_3: { jade: 85, stones: 7500, check: (s) => s.perfectPills >= 3 },
          stone_5: { jade: 75, stones: 6500, check: (s) => s.totalStonesCut >= 5 },
        };
        const m = defs[msg.milestoneId];
        if (!m) return;
        if (p.minigameStats.claimedMilestones.includes(msg.milestoneId)) return;
        if (!m.check(p.minigameStats)) {
          this.sendToPlayer(p.id, { type: 'toast', text: 'Chưa đủ điều kiện nhận mốc thành tựu này!', tone: 'error' });
          return;
        }
        p.minigameStats.claimedMilestones.push(msg.milestoneId);
        p.immortalJade += m.jade;
        p.spiritStones += m.stones;
        this.persistPlayer(p);
        this.sendToPlayer(p.id, { type: 'toast', text: `Đã nhận thưởng Sổ Tay Du Hí: +${m.jade} Tiên Ngọc & +${m.stones.toLocaleString('en-US')} Linh Thạch!`, tone: 'gold' });
        break;
      }
      case 'buy_wandering_offer': {
        if (!this.worldEvent || this.worldEvent.endsAt <= now || this.worldEvent.kind !== 'wandering_merchant') {
          this.sendToPlayer(p.id, { type: 'toast', text: 'Du Thương Huyền Bí đã rời khỏi Sơn Môn!', tone: 'error' });
          return;
        }
        const offers = [
          { cost: 1500, label: 'Gói Đan Dược (3 Tụ Khí Đan + 2 Kim Đan Bảo Lộ)', apply: () => { p.inventory['tu_khi_dan'] = (p.inventory['tu_khi_dan'] || 0) + 3; p.inventory['kim_dan_bao_lo'] = (p.inventory['kim_dan_bao_lo'] || 0) + 2; } },
          { cost: 4000, label: 'Hải Linh Châu x2', apply: () => { p.inventory['hai_linh_chau'] = (p.inventory['hai_linh_chau'] || 0) + 2; } },
          { cost: 6000, label: 'Tiên Ngọc x40', apply: () => { p.immortalJade += 40; } },
        ];
        const off = offers[msg.offerIdx];
        if (!off) return;
        if (p.spiritStones < off.cost) {
          this.sendToPlayer(p.id, { type: 'toast', text: `Không đủ ${off.cost.toLocaleString('en-US')} Linh Thạch!`, tone: 'error' });
          return;
        }
        p.spiritStones -= off.cost;
        off.apply();
        this.persistPlayer(p);
        this.sendToPlayer(p.id, { type: 'toast', text: `Mua thành công [${off.label}] từ Du Thương Huyền Bí!`, tone: 'gold' });
        break;
      }
      case 'dash': {
        if ((p.cooldowns['dash'] || 0) > now && !p.godMode) return;
        p.cooldowns['dash'] = p.godMode ? now + 700 : now + 2600;
        p.dashIframeUntil = now + 420;
        const moveAng =
          typeof msg.angle === 'number' && Number.isFinite(msg.angle)
            ? msg.angle
            : Math.hypot(p.vx, p.vy) > 10
              ? Math.atan2(p.vy, p.vx)
              : p.facing === 'left'
                ? Math.PI
                : p.facing === 'up'
                  ? -Math.PI / 2
                  : p.facing === 'down'
                    ? Math.PI / 2
                    : 0;
        const dist = 185;
        const rawX = p.x + Math.cos(moveAng) * dist;
        const rawY = p.y + Math.sin(moveAng) * dist;
        if (p.worldId === 'glitch') {
          const cl = clampToGlitchArena(rawX, rawY);
          p.x = cl.x;
          p.y = cl.y;
        } else if (p.worldId === 'ss2') {
          const cl = clampToSs2Arena(rawX, rawY);
          p.x = cl.x;
          p.y = cl.y;
        } else if (p.worldId === 'backrooms_l0') {
          const cl = resolveBackroomsMove(p.x, p.y, rawX, rawY);
          p.x = cl.x;
          p.y = cl.y;
        } else if (p.flying || isPointWalkable(rawX, rawY, p.worldId)) {
          p.x = Math.max(60, Math.min(WORLD_WIDTH - 60, rawX));
          p.y = Math.max(60, Math.min(WORLD_HEIGHT - 60, rawY));
        } else {
          const cl = clampToNearestWalkable(rawX, rawY, p.worldId);
          p.x = cl.x;
          p.y = cl.y;
        }
        p.moveSeq += 1;
        p.lastTeleportAt = now;
        const stAc = this.acState.get(p.id);
        if (stAc) {
          stAc.lastMoveX = p.x;
          stAc.lastMoveY = p.y;
          stAc.lastMoveAt = now;
          stAc.lastMoveWorld = p.worldId;
        }
        this.pendingVfx.push({
          id: crypto.randomUUID(),
          worldId: p.worldId,
          ownerId: p.worldId === 'trial' ? p.id : p.worldId === 'glitch' || p.worldId === 'ss2' ? (p.glitchInstId || p.id) : undefined,
          kind: p.skinId === 'special_vuonglam' ? 'vl_ma_tran' : 'hothe',
          casterSkinId: p.skinId,
          x: p.x,
          y: p.y,
          color: p.skinId === 'special_vuonglam' ? '#b80012' : '#72ffe0',
          radius: 90,
        });
        this.sendToPlayer(p.id, { type: 'force_sync', worldId: p.worldId, x: p.x, y: p.y });
        this.broadcastMove(p);
        break;
      }
      // ADMIN COMMANDS
      case 'admin_get_accounts':
        if (p.role === 'admin') {
          ws.send(JSON.stringify({
            type: 'admin_accounts',
            accounts: this.getAdminAccountSummaries(),
            recoveryRequests: this.getRecoveryRequests(),
          }));
        }
        break;
      case 'admin_resolve_recovery': {
        if (p.role !== 'admin') return;
        const reqRows = sql.exec<{ id: string; status: string }>('SELECT id, status FROM recovery_requests WHERE id = ?', msg.requestId).toArray();
        if (reqRows.length === 0) return;
        if (msg.action === 'reject') {
          sql.exec("UPDATE recovery_requests SET status = 'rejected', resolved_at = ? WHERE id = ?", now, msg.requestId);
          this.sendToPlayer(p.id, { type: 'toast', text: 'Đã từ chối yêu cầu khôi phục.', tone: 'info' });
        } else {
          if (!msg.targetAccountId) {
            this.sendToPlayer(p.id, { type: 'toast', text: 'Hãy chọn tài khoản khớp để cấp lại!', tone: 'error' });
            return;
          }
          const accRow = sql.exec<{ id: string; username: string }>('SELECT id, username FROM accounts WHERE id = ?', msg.targetAccountId).toArray()[0];
          if (!accRow) return;
          const resetPass = String(msg.newPassword || '').trim() || `tutien${Math.floor(1000 + Math.random() * 9000)}`;
          if (resetPass.length < 4) {
            this.sendToPlayer(p.id, { type: 'toast', text: 'Mật khẩu mới phải >= 4 ký tự!', tone: 'error' });
            return;
          }
          this.ctx.blockConcurrencyWhile(async () => {
            const h = await hashPassword(resetPass);
            sql.exec('UPDATE accounts SET password_hash = ? WHERE id = ?', h, accRow.id);
            sql.exec(
              "UPDATE recovery_requests SET status = 'approved', matched_account_id = ?, resolved_username = ?, temp_password = ?, resolved_at = ? WHERE id = ?",
              accRow.id,
              accRow.username,
              resetPass,
              now,
              msg.requestId
            );
          }).then(() => {
            this.sendToPlayer(p.id, { type: 'toast', text: `Đã cấp lại @${accRow.username} / MK: ${resetPass}`, tone: 'gold' });
            ws.send(JSON.stringify({
              type: 'admin_accounts',
              accounts: this.getAdminAccountSummaries(),
              recoveryRequests: this.getRecoveryRequests(),
            }));
          });
          return;
        }
        ws.send(JSON.stringify({
          type: 'admin_accounts',
          accounts: this.getAdminAccountSummaries(),
          recoveryRequests: this.getRecoveryRequests(),
        }));
        break;
      }
      case 'admin_toggle_godmode':
        if (p.role !== 'admin') return;
        p.godMode = !p.godMode;
        if (p.godMode) {
          p.hp = p.maxHp;
          p.mp = p.maxMp;
        }
        this.persistPlayer(p);
        this.sendToPlayer(p.id, { type: 'toast', text: p.godMode ? 'ADMIN: Đã bật Kim Thân Bất Tử!' : 'ADMIN: Đã tắt Bất Tử.', tone: 'gold' });
        break;
      case 'admin_toggle_ss2_unlock': {
        if (p.role !== 'admin') return;
        this.ss2GlobalUnlocked = !this.ss2GlobalUnlocked;
        sql.exec(
          "INSERT INTO kv_settings (key, val) VALUES ('ss2_global_unlocked', ?) ON CONFLICT(key) DO UPDATE SET val = excluded.val",
          this.ss2GlobalUnlocked ? '1' : '0'
        );
        const notice = this.ss2GlobalUnlocked
          ? `🌕 Đạo Tổ ${p.name} đã MỞ KHÓA Bí Cảnh Ẩn SS2 [Dị Hợp Thể · Tam Nguyệt] cho toàn server! Ai sở hữu Chìa Khóa SS2 + Danh Hiệu [Kẻ Xóa Sổ Nghịch Lí] đã có thể tiến hành Nghi Thức 3 NPC!`
          : `🔒 Đạo Tổ ${p.name} đã tạm KHÓA Bí Cảnh Ẩn SS2 về chế độ riêng tư Admin.`;
        this.pushChat('system', 'sys', 'Huyết Nguyệt SS2', 'ADMIN', '#ff4d8d', notice);
        this.broadcast({ type: 'toast', text: notice, tone: this.ss2GlobalUnlocked ? 'gold' : 'info' });
        break;
      }
      case 'admin_heal_all':
        if (p.role !== 'admin') return;
        for (const op of this.players.values()) {
          op.hp = op.maxHp;
          op.mp = op.maxMp;
          this.pendingVfx.push({ id: crypto.randomUUID(), kind: 'danhoi', x: op.x, y: op.y });
        }
        this.pushChat('system', 'sys', 'Hệ Thống', 'ADMIN', '#ff5c7a', `Đạo Tổ ${p.name} đã ban ơn hồi phục toàn server!`);
        break;
      case 'admin_broadcast':
        if (p.role !== 'admin' || !msg.text.trim()) return;
        this.pushChat('system', 'sys', p.name, 'THIÊN ĐẠO', '#ff5c7a', msg.text.trim());
        this.broadcast({ type: 'toast', text: `[THIÊN ĐẠO] ${msg.text.trim()}`, tone: 'gold' });
        break;
      case 'admin_send_guide': {
        if (p.role !== 'admin') return;
        const targetLive = this.players.get(msg.targetAccountId);
        if (!targetLive) {
          this.sendToPlayer(p.id, { type: 'toast', text: 'Đạo hữu này hiện đang offline, không thể chèn hướng dẫn trực tiếp!', tone: 'error' });
          return;
        }
        const safeMode = msg.mode === 'custom' || msg.mode === 'step' ? msg.mode : 'full';
        const safeTitle = (msg.title || '').trim().slice(0, 72);
        const safeMessage = (msg.message || '').trim().slice(0, 500);
        if (safeMode === 'custom' && !safeMessage) {
          this.sendToPlayer(p.id, { type: 'toast', text: 'Hãy nhập nội dung hướng dẫn trước khi gửi!', tone: 'error' });
          return;
        }
        this.sendToPlayer(targetLive.id, {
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
        this.sendToPlayer(p.id, {
          type: 'toast',
          text: `📖 Đã chèn hướng dẫn trực tiếp vào màn hình của ${targetLive.name}!`,
          tone: 'gold',
        });
        break;
      }
      case 'admin_gift': {
        if (p.role !== 'admin') return;
        const stones = Math.max(0, Math.round(msg.spiritStones || 0));
        const jade = Math.max(0, Math.round(msg.immortalJade || 0));
        const tuVi = Math.max(0, Math.round(msg.tuVi || 0));
        const qty = Math.max(0, Math.round(msg.qty || 0));
        const item = msg.itemId ? ITEMS[msg.itemId] : undefined;
        const targetLive = this.players.get(msg.targetAccountId);
        if (targetLive) {
          targetLive.spiritStones += stones;
          targetLive.immortalJade += jade;
          targetLive.tuVi = Math.min(targetLive.maxTuVi, targetLive.tuVi + tuVi);
          if (item && qty > 0) targetLive.inventory[item.id] = (targetLive.inventory[item.id] || 0) + qty;
          this.pendingVfx.push({ id: crypto.randomUUID(), kind: 'dotpha', x: targetLive.x, y: targetLive.y });
          this.persistPlayer(targetLive);
          this.sendToPlayer(targetLive.id, { type: 'toast', text: `Nhận quà từ Admin ${p.name}!`, tone: 'gold' });
          this.sendToPlayer(p.id, { type: 'toast', text: `Đã tặng quà cho ${targetLive.name}!`, tone: 'gold' });
        } else {
          const rows = sql.exec<any>('SELECT name, inventory_json FROM characters WHERE account_id = ?', msg.targetAccountId).toArray();
          if (rows.length > 0) {
            const inv = JSON.parse(rows[0].inventory_json || '{}');
            if (item && qty > 0) inv[item.id] = (inv[item.id] || 0) + qty;
            sql.exec('UPDATE characters SET spirit_stones = spirit_stones + ?, immortal_jade = immortal_jade + ?, tu_vi = tu_vi + ?, inventory_json = ? WHERE account_id = ?',
              stones, jade, tuVi, JSON.stringify(inv), msg.targetAccountId);
            this.sendToPlayer(p.id, { type: 'toast', text: `Đã gửi quà (offline) cho ${rows[0].name}!`, tone: 'gold' });
          }
        }
        ws.send(JSON.stringify({ type: 'admin_accounts', accounts: this.getAdminAccountSummaries() }));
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
        this.pushChat('system', 'sys', 'Hệ Thống', 'PHÚC LỢI', '#f5c451', `Admin ${p.name} ban Mưa Quà Toàn Server (+${stones} Đá, +${jade} Ngọc)!`);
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
          this.persistPlayer(targetLive);
          this.sendToPlayer(targetLive.id, { type: 'toast', text: `Admin nâng cảnh giới → ${REALMS[realmId].name}!`, tone: 'gold' });
        } else {
          sql.exec('UPDATE characters SET realm_id = ?, tu_vi = 0 WHERE account_id = ?', realmId, msg.targetAccountId);
        }
        this.broadcast({ type: 'leaderboard_update', leaderboard: this.getLeaderboard() });
        ws.send(JSON.stringify({ type: 'admin_accounts', accounts: this.getAdminAccountSummaries(), recoveryRequests: this.getRecoveryRequests() }));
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
          if (typeof msg.level === 'number' && Number.isFinite(msg.level)) {
            targetLive.level = Math.max(1, Math.min(MAX_LEVEL, Math.floor(msg.level)));
            targetLive.exp = 0;
            targetLive.maxExp = expForLevel(targetLive.level);
            targetLive.statPointsFree = getFreeStatPoints(targetLive.level, targetLive.statPoints);
          }
          if (typeof msg.towerFloor === 'number' && Number.isFinite(msg.towerFloor)) {
            targetLive.towerFloor = Math.max(0, Math.min(200, Math.floor(msg.towerFloor)));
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
          this.sendToPlayer(targetLive.id, { type: 'toast', text: `👑 Admin ${p.name} vừa tuỳ chỉnh chỉ số cho bạn!`, tone: 'gold' });
          this.sendToPlayer(p.id, { type: 'toast', text: `Đã cập nhật chỉ số & thiên phú cho ${targetLive.name}!`, tone: 'gold' });
        } else {
          const rows = sql
            .exec<any>(
              'SELECT name, spirit_stones, immortal_jade, tu_vi, level, tower_floor, weapon_level, pvp_kills, chaos_stacks, talents_json, admin_bonus_json FROM characters WHERE account_id = ?',
              msg.targetAccountId
            )
            .toArray();
          if (rows.length > 0) {
            const cur = rows[0];
            const nStones = typeof msg.spiritStones === 'number' && Number.isFinite(msg.spiritStones) ? Math.max(0, Math.round(msg.spiritStones)) : cur.spirit_stones;
            const nJade = typeof msg.immortalJade === 'number' && Number.isFinite(msg.immortalJade) ? Math.max(0, Math.round(msg.immortalJade)) : cur.immortal_jade;
            const nTuVi = typeof msg.tuVi === 'number' && Number.isFinite(msg.tuVi) ? Math.max(0, Math.round(msg.tuVi)) : cur.tu_vi;
            const nLv = typeof msg.level === 'number' && Number.isFinite(msg.level) ? Math.max(1, Math.min(MAX_LEVEL, Math.floor(msg.level))) : (cur.level || 1);
            const nTower = typeof msg.towerFloor === 'number' && Number.isFinite(msg.towerFloor) ? Math.max(0, Math.min(200, Math.floor(msg.towerFloor))) : (cur.tower_floor || 0);
            const nWepLv = typeof msg.weaponLevel === 'number' && Number.isFinite(msg.weaponLevel) ? Math.max(0, Math.min(15, Math.round(msg.weaponLevel))) : cur.weapon_level || 0;
            const nKills = typeof msg.pvpKills === 'number' && Number.isFinite(msg.pvpKills) ? Math.max(0, Math.round(msg.pvpKills)) : cur.pvp_kills || 0;
            const nChaos = typeof msg.chaosStacks === 'number' && Number.isFinite(msg.chaosStacks) ? Math.max(0, Math.min(99, Math.round(msg.chaosStacks))) : cur.chaos_stacks || 0;
            const nTalentsJson = cleanTalents && cleanTalents.length > 0 ? JSON.stringify(cleanTalents) : cur.talents_json || '[]';
            const nBonusJson = cleanBonus ? JSON.stringify(cleanBonus) : cur.admin_bonus_json || '{}';
            sql.exec(
              'UPDATE characters SET spirit_stones = ?, immortal_jade = ?, tu_vi = ?, level = ?, tower_floor = ?, weapon_level = ?, pvp_kills = ?, chaos_stacks = ?, talents_json = ?, admin_bonus_json = ? WHERE account_id = ?',
              nStones, nJade, nTuVi, nLv, nTower, nWepLv, nKills, nChaos, nTalentsJson, nBonusJson, msg.targetAccountId
            );
            this.sendToPlayer(p.id, { type: 'toast', text: `Đã cập nhật chỉ số (offline) cho ${cur.name}!`, tone: 'gold' });
          }
        }
        this.broadcast({ type: 'leaderboard_update', leaderboard: this.getLeaderboard() });
        ws.send(JSON.stringify({ type: 'admin_accounts', accounts: this.getAdminAccountSummaries(), recoveryRequests: this.getRecoveryRequests() }));
        break;
      }
      case 'admin_teleport':
        if (p.role !== 'admin') return;
        if (msg.targetPlayerId) {
          const tp = this.players.get(msg.targetPlayerId);
          if (tp) {
            if (tp.worldId === 'ss2') {
              this.joinExistingSs2Instance(p, tp.glitchInstId || tp.id, tp, now);
            } else {
              if (p.worldId === 'ss2') this.cleanupOldSs2RoomIfEmpty(p);
              p.worldId = tp.worldId;
              p.glitchInstId = tp.worldId === 'glitch' ? (tp.glitchInstId || tp.id) : undefined;
              p.x = tp.x + 60;
              p.y = tp.y;
              p.moveSeq += 1;
              this.sendToPlayer(p.id, { type: 'force_sync', worldId: p.worldId, x: p.x, y: p.y });
              this.broadcastMove(p);
            }
          }
        } else if (msg.worldId === 'ss2') {
          this.enterSs2World(p, now, true);
        } else if (msg.worldId === 'backrooms_l0') {
          this.enterBackroomsLevel0(p, now);
        } else {
          if (p.worldId === 'ss2' && msg.worldId) this.cleanupOldSs2RoomIfEmpty(p);
          if (msg.worldId) {
            p.worldId = msg.worldId;
            if (msg.worldId !== 'glitch') p.glitchInstId = undefined;
          }
          if (msg.x !== undefined && msg.y !== undefined) {
            p.x = msg.x;
            p.y = msg.y;
          }
          p.moveSeq += 1;
          this.sendToPlayer(p.id, { type: 'force_sync', worldId: p.worldId, x: p.x, y: p.y });
          this.broadcastMove(p);
        }
        break;
      case 'admin_teleport_player': {
        if (p.role !== 'admin') return;
        const tp = this.players.get(msg.targetAccountId);
        if (!tp) {
          this.sendToPlayer(p.id, { type: 'toast', text: 'Người chơi này hiện đang offline!', tone: 'error' });
          return;
        }
        tp.lastTeleportAt = now;
        tp.vx = 0;
        tp.vy = 0;
        if (msg.toSelf && p.worldId === 'ss2') {
          this.joinExistingSs2Instance(tp, p.glitchInstId || p.id, p, now);
          this.sendToPlayer(tp.id, { type: 'toast', text: `🤝 Admin ${p.name} vừa kéo bạn vào chung phòng Boss SS2 [Tam Nguyệt]!`, tone: 'gold' });
          this.sendToPlayer(p.id, { type: 'toast', text: `🤝 Đã kéo ${tp.name} vào chung phòng Boss SS2 (CO-OP)!`, tone: 'gold' });
        } else if (!msg.toSelf && msg.worldId === 'ss2') {
          this.enterSs2World(tp, now, true);
          this.sendToPlayer(p.id, { type: 'toast', text: `Đã đưa ${tp.name} vào phòng Boss SS2!`, tone: 'gold' });
        } else {
          if (tp.worldId === 'ss2') this.cleanupOldSs2RoomIfEmpty(tp);
          if (msg.toSelf) {
            tp.worldId = p.worldId;
            tp.glitchInstId = p.worldId === 'glitch' ? (p.glitchInstId || p.id) : undefined;
            tp.x = p.x + 56;
            tp.y = p.y;
          } else {
            if (msg.worldId) {
              tp.worldId = msg.worldId;
              if (msg.worldId !== 'ss2' && msg.worldId !== 'glitch') tp.glitchInstId = undefined;
            }
            if (msg.x !== undefined && msg.y !== undefined) {
              tp.x = msg.x;
              tp.y = msg.y;
            }
          }
          tp.moveSeq += 1;
          this.sendToPlayer(tp.id, { type: 'force_sync', worldId: tp.worldId, x: tp.x, y: tp.y });
          this.sendToPlayer(tp.id, { type: 'toast', text: `Admin ${p.name} vừa dịch chuyển bạn!`, tone: 'gold' });
          this.broadcastMove(tp);
          this.sendToPlayer(p.id, { type: 'toast', text: `Đã dịch chuyển ${tp.name}!`, tone: 'gold' });
        }
        this.persistPlayer(tp);
        ws.send(JSON.stringify({ type: 'admin_accounts', accounts: this.getAdminAccountSummaries() }));
        break;
      }
      case 'admin_ban': {
        if (p.role !== 'admin' || msg.targetAccountId === p.id) return;
        const targetInfo = sql
          .exec<{ role: string; last_ip: string }>('SELECT role, last_ip FROM accounts WHERE id = ?', msg.targetAccountId)
          .toArray()[0];
        if (!targetInfo) return;
        if (msg.banned && targetInfo.role === 'admin') {
          this.sendToPlayer(p.id, { type: 'toast', text: 'Admin luôn miễn nhiễm với lệnh BAN!', tone: 'error' });
          return;
        }
        const reason = String(msg.reason || 'Vi phạm quy tắc tông môn').trim().slice(0, 80);
        const isPerma = Boolean(msg.banned && msg.perma);
        const adminSharesIp = Boolean(
          isPerma &&
            targetInfo.last_ip &&
            sql.exec<{ id: string }>("SELECT id FROM accounts WHERE last_ip = ? AND role = 'admin' LIMIT 1", targetInfo.last_ip).toArray().length > 0
        );
        sql.exec(
          'UPDATE accounts SET banned = ?, perma_banned = ?, ban_reason = ? WHERE id = ?',
          msg.banned ? 1 : 0,
          isPerma ? 1 : 0,
          msg.banned ? reason : '',
          msg.targetAccountId
        );
        if (msg.banned) {
          sql.exec('DELETE FROM sessions WHERE account_id = ?', msg.targetAccountId);
          this.sendToPlayer(msg.targetAccountId, {
            type: 'kicked',
            reason: isPerma
              ? adminSharesIp
                ? `Tài khoản đã bị Admin phong ấn VĨNH VIỄN: ${reason}`
                : `Tài khoản & IP đã bị Admin phong ấn VĨNH VIỄN: ${reason}`
              : `Tài khoản đã bị Admin phong ấn: ${reason}`,
          });
          for (const tws of this.ctx.getWebSockets(`acc:${msg.targetAccountId}`)) {
            try {
              tws.close(4003, isPerma ? 'PermaBanned' : 'Banned');
            } catch {
              // ignore
            }
          }
          this.players.delete(msg.targetAccountId);
          if (isPerma && targetInfo.last_ip && !adminSharesIp) {
            sql.exec(
              'INSERT OR REPLACE INTO banned_ips (ip, account_id, reason, created_at) VALUES (?, ?, ?, ?)',
              targetInfo.last_ip,
              msg.targetAccountId,
              reason,
              Date.now()
            );
            const sameIpAccs = sql
              .exec<{ id: string }>("SELECT id FROM accounts WHERE last_ip = ? AND role != 'admin'", targetInfo.last_ip)
              .toArray();
            for (const row of sameIpAccs) {
              sql.exec('DELETE FROM sessions WHERE account_id = ?', row.id);
              if (row.id !== msg.targetAccountId) {
                this.sendToPlayer(row.id, { type: 'kicked', reason: `IP đã bị phong ấn vĩnh viễn: ${reason}` });
                for (const tws of this.ctx.getWebSockets(`acc:${row.id}`)) {
                  try {
                    tws.close(4003, 'IP Banned');
                  } catch {
                    // ignore
                  }
                }
                this.players.delete(row.id);
              }
            }
          }
          this.pushChat(
            'system',
            'sys',
            'Hệ Thống',
            isPerma ? 'BAN VĨNH VIỄN' : 'PHONG ẤN',
            '#ff5268',
            isPerma
              ? adminSharesIp
                ? `Admin ${p.name} đã phong ấn VĨNH VIỄN một tài khoản (${reason}).`
                : `Admin ${p.name} đã phong ấn VĨNH VIỄN (ban IP) một tài khoản (${reason}).`
              : `Admin ${p.name} đã phong ấn tài khoản (${reason}).`
          );
          this.sendToPlayer(p.id, {
            type: 'toast',
            text: isPerma
              ? adminSharesIp
                ? 'Đã Ban Vĩnh Viễn riêng tài khoản (không khoá IP vì trùng IP Admin)!'
                : 'Đã Ban Vĩnh Viễn & phong ấn IP!'
              : 'Đã Ban tài khoản thành công!',
            tone: 'gold',
          });
        } else {
          sql.exec('DELETE FROM banned_ips WHERE account_id = ?', msg.targetAccountId);
          if (targetInfo.last_ip) {
            sql.exec('DELETE FROM banned_ips WHERE ip = ?', targetInfo.last_ip);
          }
          sql.exec("DELETE FROM banned_ips WHERE ip IN (SELECT DISTINCT ip FROM anticheat_logs WHERE account_id = ? AND ip != '')", msg.targetAccountId);
          sql.exec("UPDATE anticheat_logs SET status = 'dismissed' WHERE account_id = ? AND status = 'pending'", msg.targetAccountId);
          this.acState.delete(msg.targetAccountId);
          this.sendToPlayer(p.id, { type: 'toast', text: '🔓 Đã gỡ phong ấn tài khoản & mở toàn bộ IP thành công!', tone: 'gold' });
        }
        this.broadcast({ type: 'leaderboard_update', leaderboard: this.getLeaderboard(), sectLeaderboard: this.getSectLeaderboard() });
        ws.send(JSON.stringify({ type: 'admin_accounts', accounts: this.getAdminAccountSummaries(), recoveryRequests: this.getRecoveryRequests() }));
        const acAfterBan = this.getAntiCheatData();
        ws.send(JSON.stringify({ type: 'admin_anticheat_data', logs: acAfterBan.logs, suspects: acAfterBan.suspects }));
        break;
      }
      case 'admin_kick': {
        if (p.role !== 'admin' || msg.targetAccountId === p.id) return;
        const tl = this.players.get(msg.targetAccountId);
        if (!tl) return;
        const reason = String(msg.reason || 'Bị Admin mời ra khỏi Sơn Môn').trim().slice(0, 80);
        this.sendToPlayer(msg.targetAccountId, { type: 'kicked', reason });
        for (const tws of this.ctx.getWebSockets(`acc:${msg.targetAccountId}`)) {
          try {
            tws.close(4001, 'Kicked');
          } catch {
            // ignore
          }
        }
        this.players.delete(msg.targetAccountId);
        this.sendToPlayer(p.id, { type: 'toast', text: `Đã kick ${tl.name}!`, tone: 'gold' });
        ws.send(JSON.stringify({ type: 'admin_accounts', accounts: this.getAdminAccountSummaries() }));
        break;
      }
      case 'admin_mute': {
        if (p.role !== 'admin' || msg.targetAccountId === p.id) return;
        sql.exec('UPDATE accounts SET muted = ? WHERE id = ?', msg.muted ? 1 : 0, msg.targetAccountId);
        const tl = this.players.get(msg.targetAccountId);
        if (tl) {
          tl.muted = msg.muted;
          this.sendToPlayer(tl.id, { type: 'toast', text: msg.muted ? 'Bạn đã bị Admin cấm chat!' : 'Admin đã mở khóa chat cho bạn!', tone: msg.muted ? 'error' : 'gold' });
        }
        this.sendToPlayer(p.id, { type: 'toast', text: msg.muted ? 'Đã cấm chat tài khoản này.' : 'Đã mở chat.', tone: 'gold' });
        ws.send(JSON.stringify({ type: 'admin_accounts', accounts: this.getAdminAccountSummaries() }));
        break;
      }
      case 'admin_grant_pet': {
        if (p.role !== 'admin') return;
        const pet = PETS.find((x) => x.id === msg.petId);
        if (!pet) return;
        const tl = this.players.get(msg.targetAccountId);
        if (tl) {
          if (!tl.ownedPets.includes(pet.id)) tl.ownedPets.push(pet.id);
          tl.petId = pet.id;
          this.computeStats(tl, now);
          this.persistPlayer(tl);
          this.sendToPlayer(tl.id, { type: 'toast', text: `Admin ${p.name} ban tặng Linh Thú ${pet.name}!`, tone: 'gold' });
          this.sendToPlayer(p.id, { type: 'toast', text: `Đã tặng ${pet.name} cho ${tl.name}!`, tone: 'gold' });
        } else {
          const rows = sql.exec<{ owned_pets_json: string }>('SELECT owned_pets_json FROM characters WHERE account_id = ?', msg.targetAccountId).toArray();
          if (rows.length > 0) {
            const pets = JSON.parse(rows[0].owned_pets_json || '[]') as ('crane' | 'fox')[];
            if (!pets.includes(pet.id)) pets.push(pet.id);
            sql.exec('UPDATE characters SET owned_pets_json = ?, pet_id = ? WHERE account_id = ?', JSON.stringify(pets), pet.id, msg.targetAccountId);
            this.sendToPlayer(p.id, { type: 'toast', text: `Đã tặng ${pet.name} (offline)!`, tone: 'gold' });
          }
        }
        break;
      }
      case 'admin_grant_skin': {
        if (p.role !== 'admin') return;
        const skin = SKINS.find((s) => s.id === msg.skinId);
        if (!skin) return;
        const tl = this.players.get(msg.targetAccountId);
        if (tl) {
          const list = new Set<SkinId>(tl.unlockedSkins || []);
          if (msg.grant) {
            list.add(skin.id);
            if (msg.equipNow !== false) {
              tl.skinId = skin.id;
              if (skin.signatureWeaponId) {
                tl.weaponId = skin.signatureWeaponId;
                tl.cooldowns = {};
                tl.comboCount = 0;
              }
            }
          } else {
            list.delete(skin.id);
            if (tl.skinId === skin.id && tl.role !== 'admin') tl.skinId = 'male_thanhvan';
            if (tl.role !== 'admin' && WEAPON_MAP[tl.weaponId]?.requiredSkinId === skin.id) {
              tl.weaponId = 'kiem';
              tl.cooldowns = {};
              tl.comboCount = 0;
            }
          }
          tl.unlockedSkins = Array.from(list);
          this.persistPlayer(tl);
          if (msg.grant) {
            const sigDef = skin.signatureWeaponId ? WEAPON_MAP[skin.signatureWeaponId] : undefined;
            this.pendingVfx.push({ id: crypto.randomUUID(), kind: 'dotpha', x: tl.x, y: tl.y, casterSkinId: skin.id });
            this.sendToPlayer(tl.id, { type: 'toast', text: `👑 Admin ${p.name} đã ban tặng Skin Đặc Biệt: ${skin.label}${sigDef ? ` & Vũ khí ${sigDef.weaponLabel}` : ''}!`, tone: 'gold' });
            this.pushChat('system', 'sys', 'Hệ Thống', 'BAN SKIN', skin.accent, `Đạo Tổ ${p.name} đã ban tặng ngoại hình đặc biệt [${skin.label}]${sigDef ? ` cùng binh khí [${sigDef.weaponLabel}]` : ''} cho ${tl.name}!`);
            this.sendToPlayer(p.id, { type: 'toast', text: `Đã ban skin ${skin.label} cho ${tl.name}!`, tone: 'gold' });
          } else {
            this.sendToPlayer(tl.id, { type: 'toast', text: `Admin đã thu hồi skin ${skin.label} và vũ khí độc quyền liên quan.`, tone: 'info' });
            this.sendToPlayer(p.id, { type: 'toast', text: `Đã thu hồi skin ${skin.label} của ${tl.name}.`, tone: 'info' });
          }
        } else {
          const rows = sql.exec<{ name: string; skin_id: string; weapon_id: string; unlocked_skins_json: string }>(
            'SELECT name, skin_id, weapon_id, unlocked_skins_json FROM characters WHERE account_id = ?',
            msg.targetAccountId
          ).toArray();
          if (rows.length > 0) {
            let arr: SkinId[] = [];
            try { arr = JSON.parse(rows[0].unlocked_skins_json || '[]'); } catch { arr = []; }
            const set = new Set<SkinId>(arr);
            let nextSkinId = rows[0].skin_id;
            let nextWeaponId = rows[0].weapon_id || 'kiem';
            if (msg.grant) {
              set.add(skin.id);
              if (msg.equipNow !== false) {
                nextSkinId = skin.id;
                if (skin.signatureWeaponId) nextWeaponId = skin.signatureWeaponId;
              }
            } else {
              set.delete(skin.id);
              if (nextSkinId === skin.id) nextSkinId = 'male_thanhvan';
              if (WEAPON_MAP[nextWeaponId as keyof typeof WEAPON_MAP]?.requiredSkinId === skin.id) {
                nextWeaponId = 'kiem';
              }
            }
            sql.exec(
              'UPDATE characters SET unlocked_skins_json = ?, skin_id = ?, weapon_id = ? WHERE account_id = ?',
              JSON.stringify(Array.from(set)),
              nextSkinId,
              nextWeaponId,
              msg.targetAccountId
            );
            this.sendToPlayer(p.id, {
              type: 'toast',
              text: msg.grant ? `Đã ban skin ${skin.label} cho ${rows[0].name} (offline)!` : `Đã thu hồi skin ${skin.label} (offline)!`,
              tone: 'gold',
            });
          }
        }
        ws.send(JSON.stringify({ type: 'admin_accounts', accounts: this.getAdminAccountSummaries() }));
        break;
      }
      case 'admin_spawn_event': {
        if (p.role !== 'admin') return;
        if (msg.eventType === 'treasure') {
          for (let i = 0; i < 3; i++) {
            const ox = p.x + (i - 1) * 95;
            const oy = p.y + 45;
            this.entities.push({
              id: `evt_treasure_${Date.now()}_${i}`, worldId: p.worldId, kind: 'treasure', name: 'Thiên Địa Bảo Rương',
              zoneId: getZoneAtPoint(ox, oy, p.worldId).id, x: ox, y: oy, hp: 1, maxHp: 1, respawnAt: 0, hitFlashUntil: 0,
            });
          }
          this.pushChat('system', 'sys', 'Hệ Thống', 'KỲ NGỘ', '#f5c451', `Admin ${p.name} vừa rải Thiên Địa Bảo Rương tại ${getZoneAtPoint(p.x, p.y, p.worldId).name}!`);
          this.broadcast({ type: 'toast', text: 'KỲ NGỘ: Thiên Địa Bảo Rương đã xuất hiện!', tone: 'gold' });
        } else {
          this.entities.push({
            id: `evt_boss_${Date.now()}`, worldId: p.worldId, kind: 'demon_beast', name: 'Thiên Ngoại Yêu Vương',
            zoneId: getZoneAtPoint(p.x, p.y, p.worldId).id, x: p.x + 80, y: p.y + 30, hp: 260000, maxHp: 260000, respawnAt: 0, hitFlashUntil: 0,
          });
          this.pushChat('system', 'sys', 'Hệ Thống', 'BOSS', '#ff5268', `Thiên Ngoại Yêu Vương vừa giáng lâm tại ${getZoneAtPoint(p.x, p.y, p.worldId).name}!`);
          this.broadcast({ type: 'toast', text: 'CẢNH BÁO: Thiên Ngoại Yêu Vương giáng lâm!', tone: 'error' });
        }
        break;
      }
    }

    if (
      msg.type !== 'move' &&
      msg.type !== 'basic_attack' &&
      msg.type !== 'cast_skill' &&
      msg.type !== 'chat' &&
      msg.type !== 'dash' &&
      msg.type !== 'toggle_meditate' &&
      msg.type !== 'toggle_auto' &&
      msg.type !== 'toggle_fly'
    ) {
      this.staticDirtyAccounts.add(p.id);
    }

    if (
      this.pendingVfx.length > 0 ||
      this.pendingTexts.length > 0 ||
      msg.type === 'basic_attack' ||
      msg.type === 'cast_skill' ||
      msg.type === 'draw_ink' ||
      msg.type === 'interact' ||
      msg.type === 'breakthrough' ||
      msg.type === 'enter_glitch_world' ||
      msg.type === 'leave_glitch_world' ||
      msg.type === 'quick_heal' ||
      msg.type === 'buy_shop_potion' ||
      msg.type === 'redeem_ss2_key'
    ) {
      this.flushWorldTick();
    }
  }

  private buildCombatContext(p: OnlinePlayer, now: number): {
    actor: CombatActor;
    enemies: CombatTarget[];
    entities: CombatTarget[];
    allies: CombatTarget[];
    cb: CombatCallbacks;
  } {
    const tActor = computeTalentSummary(p.talents, {
      weaponId: p.weaponId,
      hpRatio: p.hp / Math.max(1, p.maxHp),
      chaosStacks: p.chaosStacks,
    });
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
      cdrPct: tActor.cdrPct,
      bonusCritChance: tActor.critChancePct,
      critStunChance: tActor.critStunChance,
    };
    const enemies: CombatTarget[] = [];
    const allies: CombatTarget[] = [];
    if (p.worldId === 'ss2') {
      const sInst = p.glitchInstId || p.id;
      for (const op of this.players.values()) {
        if (op.id !== p.id && op.worldId === 'ss2' && (op.glitchInstId || op.id) === sInst) {
          // Co-op ally only — zero friendly fire in SS2!
          allies.push({ id: op.id, worldId: op.worldId, x: op.x, y: op.y, godMode: op.godMode, sectId: op.sectId });
        }
      }
    } else if (p.worldId !== 'trial' && p.worldId !== 'backrooms_l0') {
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
        if (p.worldId === 'trial') return (e.kind === 'trial_boss' || e.kind === 'tower_boss') && e.ownerId === p.id;
        if (p.worldId === 'glitch') return e.kind === 'unknown_boss' && e.ownerId === (p.glitchInstId || p.id);
        if (p.worldId === 'ss2') return e.kind === 'tam_nguyet_boss' && e.ownerId === (p.glitchInstId || p.id);
        return e.kind === 'dummy' || e.kind === 'demon_beast' || e.kind === 'world_boss';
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
        this.pendingTexts.push({ id: crypto.randomUUID(), worldId: ally.worldId, x: ally.x, y: ally.y - 36, text: `+${hpD} KH`, color: '#9effd8', kind: 'heal' });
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
          cid: v.cid ?? this.activeClientCastCid,
          worldId: v.worldId ?? p.worldId,
          ownerId: v.ownerId ?? (p.worldId === 'trial' || p.worldId === 'backrooms_l0' ? p.id : p.worldId === 'glitch' || p.worldId === 'ss2' ? (p.glitchInstId || p.id) : undefined),
        }),
      pushText: (t) =>
        this.pendingTexts.push({
          ...t,
          worldId: t.worldId ?? p.worldId,
          ownerId: t.ownerId ?? (p.worldId === 'trial' || p.worldId === 'backrooms_l0' ? p.id : p.worldId === 'glitch' || p.worldId === 'ss2' ? (p.glitchInstId || p.id) : undefined),
        }),
      toast: (text, tone) => this.sendToPlayer(p.id, { type: 'toast', text, tone }),
      onStunTarget: (tid, durMs) => {
        const victim = this.players.get(tid);
        if (!victim || victim.godMode) return;
        const vTal = computeTalentSummary(victim.talents);
        const effDur = vTal.toxinImmunePct > 0 ? Math.round(durMs * 0.5) : durMs;
        victim.stunnedUntil = Math.max(victim.stunnedUntil || 0, now + effDur);
        victim.vx = 0;
        victim.vy = 0;
        this.pendingTexts.push({ id: crypto.randomUUID(), worldId: victim.worldId, x: victim.x, y: victim.y - 52, text: '⏳ NGƯNG ĐỌNG THỜI GIAN!', color: '#ff5268', kind: 'crit' });
      },
    };

    return { actor, enemies, entities, allies, cb };
  }

  private runBasicAttack(p: OnlinePlayer, aimAngle?: number, now = Date.now()) {
    const ctx = this.buildCombatContext(p, now);
    const fired = executeBasicAttack(ctx.actor, ctx.enemies, ctx.entities, ctx.cb, aimAngle, now);
    if (fired) {
      p.comboCount = (p.lastComboAt + 5000 > now ? (p.comboCount || 0) : 0) + 1;
      p.lastComboAt = now;
      if ((p.overdriveUntil || 0) <= now) {
        p.overdriveCharge = Math.min(100, (p.overdriveCharge || 0) + 7);
      }
    }
  }

  private runInkAttack(p: OnlinePlayer, points: { x: number; y: number }[], color: string, now = Date.now()) {
    const ctx = this.buildCombatContext(p, now);
    executeInkStrokeAttack(ctx.actor, points, color, ctx.enemies, ctx.entities, ctx.cb, now);
  }

  private handleCastSkill(p: OnlinePlayer, skillId: string, targetX?: number, targetY?: number, aimAngle?: number, now = Date.now()) {
    if (!p.godMode && (p.jammedSkillUntil || 0) > now && p.jammedSkillSlot === skillId) {
      this.pendingTexts.push({
        id: crypto.randomUUID(),
        worldId: p.worldId,
        x: p.x,
        y: p.y - 48,
        text: '⛔ CHIÊU BỊ /ban_skill KHÓA!',
        color: '#ff2e88',
        kind: 'system',
      });
      this.sendToPlayer(p.id, { type: 'toast', text: '⚠ Kỹ năng này đang bị [Entity: Unknown] khóa bằng /ban_skill!', tone: 'error' });
      return;
    }
    const ctx = this.buildCombatContext(p, now);
    const castOk = executeWeaponSkill(ctx.actor, skillId, ctx.enemies, ctx.entities, ctx.allies, ctx.cb, targetX, targetY, aimAngle, now);
    if (castOk) {
      p.comboCount = (p.lastComboAt + 5000 > now ? (p.comboCount || 0) : 0) + 1;
      p.lastComboAt = now;
      if ((p.overdriveUntil || 0) <= now) {
        p.overdriveCharge = Math.min(100, (p.overdriveCharge || 0) + 14);
      } else if (!p.godMode && p.cooldowns[skillId] && p.cooldowns[skillId] > now) {
        const rem = p.cooldowns[skillId] - now;
        p.cooldowns[skillId] = now + Math.round(rem * 0.8);
      }
    }
    if (!p.godMode && (p.cdHackUntil || 0) > now && p.cooldowns[skillId] && p.cooldowns[skillId] > now) {
      const baseCd = p.cooldowns[skillId] - now;
      p.cooldowns[skillId] = now + Math.round(baseCd * 1.75) + 2500;
    }
  }

  private findNearestHostile(x: number, y: number, worldId: WorldId, maxRange: number, ownerId?: string): WorldEntityState | null {
    const now = Date.now();
    let best: WorldEntityState | null = null;
    let bestD = maxRange * maxRange;
    for (const e of this.entities) {
      if (e.worldId !== worldId || e.respawnAt > now) continue;
      if (worldId === 'trial') {
        if ((e.kind !== 'trial_boss' && e.kind !== 'tower_boss') || e.ownerId !== ownerId) continue;
      } else if (worldId === 'glitch') {
        if (e.kind !== 'unknown_boss' || (ownerId && e.ownerId && e.ownerId !== ownerId)) continue;
      } else if (worldId === 'ss2') {
        if (e.kind !== 'tam_nguyet_boss' || (ownerId && e.ownerId && e.ownerId !== ownerId)) continue;
      } else if (e.kind !== 'dummy' && e.kind !== 'demon_beast' && e.kind !== 'world_boss') {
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
    if (victim.godMode) return;
    if ((victim.dashIframeUntil || 0) > now) {
      this.pendingTexts.push({ id: crypto.randomUUID(), worldId: victim.worldId, x: victim.x, y: victim.y - 44, text: 'NÉ ĐÒN!', color: '#72ffe0', kind: 'system' });
      return;
    }
    const tAtt = computeTalentSummary(attacker.talents);
    const tVic = computeTalentSummary(victim.talents);
    const defReduction = tVic.defPct > 0 ? Math.max(0.08, 0.3 * (1 - tAtt.armorPenPct / 100)) : 0;
    let reduced = Math.round(amount * (1 - defReduction));
    if (victim.shieldUntil > now) reduced = Math.round(reduced * 0.5);
    victim.hp = Math.max(0, victim.hp - reduced);
    this.pendingTexts.push({ id: crypto.randomUUID(), worldId: victim.worldId, x: victim.x, y: victim.y - 36, text: `-${reduced}`, color: isCrit ? '#ffbe55' : '#ff5268', kind: isCrit ? 'crit' : 'dmg' });
    if (victim.hp === 0) {
      victim.hp = victim.maxHp;
      victim.mp = victim.maxMp;
      victim.x = PVP_SPAWN.x;
      victim.y = PVP_SPAWN.y;
      victim.moveSeq += 1;
      if (tVic.reincarnateRetainPct > 0) {
        const bonusReincarnate = Math.max(80, Math.round(victim.maxTuVi * (tVic.reincarnateRetainPct / 100) * 0.2));
        victim.tuVi = Math.min(victim.maxTuVi, victim.tuVi + bonusReincarnate);
        this.sendToPlayer(victim.id, { type: 'toast', text: `♻ Luân Hồi Giả kích hoạt! Bảo toàn Công Pháp & +${bonusReincarnate.toLocaleString('en-US')} Tu Vi chuyển sinh!`, tone: 'gold' });
      }
      this.sendToPlayer(victim.id, { type: 'force_sync', worldId: victim.worldId, x: victim.x, y: victim.y });
      this.broadcastMove(victim);
      attacker.pvpKills += 1;
      attacker.spiritStones += 250;
      const pvpTuVi = Math.max(180, Math.round(attacker.maxTuVi * 0.04));
      attacker.tuVi = Math.min(attacker.maxTuVi, attacker.tuVi + pvpTuVi);
      this.grantExp(attacker, Math.max(120, Math.round(expForLevel(attacker.level || 1) * 0.18)), now);
      this.persistPlayer(attacker);
      this.persistPlayer(victim);
      this.sendToPlayer(victim.id, { type: 'toast', text: `Bạn đã bị ${attacker.name} đánh bại tại Đấu Trường PvP!`, tone: 'error' });
      this.sendToPlayer(attacker.id, { type: 'toast', text: `Đánh bại ${victim.name}! +250 Đá, +${pvpTuVi.toLocaleString('en-US')} Tu Vi`, tone: 'gold' });
      this.pushChat('system', 'sys', 'Đấu Trường', 'PVP', '#ff5268', `${attacker.name} vừa đánh bại ${victim.name}!`);
      this.broadcast({ type: 'leaderboard_update', leaderboard: this.getLeaderboard() });
    }
  }

  private damageEntity(p: OnlinePlayer, ent: WorldEntityState, amount: number, isCrit: boolean, now: number) {
    const hasCounter = (p.counterBuffUntil || 0) > now;
    let finalAmt = hasCounter ? Math.round(amount * 1.45) : amount;
    if (ent.kind === 'trial_boss') {
      const bDef = getRealmBossDef(ent.bossRealmId ?? p.realmId);
      const armor = bDef.armorPct || 0;
      // Perfect Dodge Counter pierces 100% of Boss Armor! Standing still hits full armor wall!
      if (armor > 0 && !hasCounter) {
        finalAmt = Math.max(8, Math.round(finalAmt * (1 - armor)));
      }
    } else if (ent.kind === 'world_boss' && isSeaWorld(ent.worldId)) {
      const sDef = getSeaMapDef(ent.worldId);
      const seaArmor = sDef ? Math.min(0.65, 0.1 + sDef.order * 0.042) : 0.2;
      if (!hasCounter) {
        finalAmt = Math.max(10, Math.round(finalAmt * (1 - seaArmor)));
      }
    } else if (ent.kind === 'unknown_boss') {
      const instId = ent.ownerId || p.glitchInstId || p.id;
      const brain = this.unknownBrains.get(instId);
      if (brain && brain.adaptedUntil > now && !hasCounter) {
        finalAmt = Math.max(10, Math.round(finalAmt * 0.82));
      }
    } else if (ent.kind === 'tam_nguyet_boss') {
      const brain = this.tamNguyetBrains.get(ent.ownerId || p.glitchInstId || p.id);
      if (brain?.pendingDialogueNpc || (brain && brain.brickPauseUntil > now)) {
        return; // Invulnerable during 17+ NPC rescue dialogue or Fake Brick sequence
      }
      finalAmt = brain
        ? capTamNguyetIncomingDamage(finalAmt, ent.maxHp, brain, now)
        : Math.max(25, Math.round(finalAmt * 0.92));
    }
    ent.hp = Math.max(0, ent.hp - finalAmt);
    if (ent.kind === 'tam_nguyet_boss') {
      const instId = ent.ownerId || p.glitchInstId || p.id;
      const brain = this.tamNguyetBrains.get(instId);
      const roomPlayers = this.getSs2RoomPlayers(instId);
      if (brain) {
        const thresholdNpc = checkTamNguyetPhaseThreshold(brain, ent.hp, ent.maxHp);
        if (thresholdNpc) {
          ent.hp = Math.max(1, Math.round(ent.maxHp * (thresholdNpc === 'elder' ? 0.66 : 0.33)));
          brain.pendingDialogueNpc = thresholdNpc;
          brain.dialogueOpenedAt = now;
          for (const rp of roomPlayers) {
            this.sendToPlayer(rp.id, { type: 'ss2_phase_dialogue', npc: thresholdNpc });
          }
        } else if (ent.hp <= 0 && !brain.lastBreathTriggered) {
          // SANS LAST BREATH PHASE: The Hidden Architect seizes Tam Nguyệt's strings!
          brain.lastBreathTriggered = true;
          brain.lastBreath = true;
          brain.phase = 3;
          brain.animState = 'phase3_overdrive';
          brain.animUntil = now + 2600;
          ent.hp = Math.max(1, Math.round(ent.maxHp * 0.16));
          ent.tamNguyetPhase = 3;
          ent.tamNguyetLastBreath = true;
          ent.tamNguyetAnim = 'phase3_overdrive';
          this.pendingVfx.push({
            id: crypto.randomUUID(),
            worldId: 'ss2',
            ownerId: instId,
            kind: 'tam_nguyet_last_breath',
            x: ent.x,
            y: ent.y,
            color: '#ff1454',
            radius: 520,
          });
          this.pendingTexts.push({
            id: crypto.randomUUID(),
            worldId: 'ss2',
            ownerId: instId,
            x: ent.x,
            y: ent.y - 160,
            text: '👁 LAST BREATH · THE ARCHITECT NẮM DÂY RỐI!!',
            color: '#ff1454',
            kind: 'crit',
          });
          for (const rp of roomPlayers) {
            this.sendToPlayer(rp.id, {
              type: 'ss2_last_breath',
              quote: 'Thật đáng tiếc... con rối này vẫn còn giá trị. Để ta trực tiếp cầm lái màn cuối.',
              architectName: '[KẺ BIÊN DỊCH · THE ARCHITECT]',
            });
          }
        } else if (ent.hp <= 0 && !brain.resolvedDialogues.includes('alchemist')) {
          ent.hp = 1;
          brain.pendingDialogueNpc = 'alchemist';
          brain.dialogueOpenedAt = now;
          for (const rp of roomPlayers) {
            this.sendToPlayer(rp.id, { type: 'ss2_phase_dialogue', npc: 'alchemist' });
          }
        }
      }
    }
    ent.hitFlashUntil = now + 220;
    this.lastCombatAt = now;
    this.pendingTexts.push({
      id: crypto.randomUUID(),
      worldId: ent.worldId,
      ownerId: ent.ownerId,
      x: ent.x,
      y: ent.y - 34,
      text: hasCounter ? `-${finalAmt} PHẢN KÍCH!` : `-${finalAmt}`,
      color: hasCounter ? '#72ffe0' : isCrit ? '#ffbe55' : '#ff6b7a',
      kind: isCrit || hasCounter ? 'crit' : 'dmg',
    });
    if (ent.kind === 'world_boss') {
      const prev = this.worldBossDps.get(p.id) || { name: p.name, username: p.username, damage: 0 };
      prev.damage += finalAmt;
      prev.name = p.name;
      this.worldBossDps.set(p.id, prev);
    }
    if (ent.kind === 'unknown_boss') {
      const instId = ent.ownerId || p.glitchInstId || p.id;
      let dpsMap = this.unknownDps.get(instId);
      if (!dpsMap) {
        dpsMap = new Map();
        this.unknownDps.set(instId, dpsMap);
      }
      const prev = dpsMap.get(p.id) || { name: p.name, username: p.username, damage: 0 };
      prev.damage += finalAmt;
      prev.name = p.name;
      dpsMap.set(p.id, prev);
      const brain = this.unknownBrains.get(instId);
      if (ent.hp > 0 && brain) {
        const dmgRes = onUnknownDamaged(brain, ent, p, finalAmt, now, hasCounter);
        this.applyUnknownActions(dmgRes.actions, now, instId);
        ent.unknownPhase = brain.phase;
        ent.unknownAnim = brain.anim;
        ent.mockTier = brain.mockTier;
        ent.adaptedUntil = brain.adaptedUntil;
        if (!this.glitchIntroLocks.has(instId) && !Array.from(this.glitchPendingSplits.values()).some((s) => s.hostInstId === instId)) {
          ent.kickCast = brain.kickCast
            ? {
                targetId: brain.kickCast.targetId,
                targetName: brain.kickCast.targetName,
                commandText: brain.kickCast.commandText,
                cmdKind: brain.kickCast.cmdKind,
                startedAt: brain.kickCast.startedAt,
                executeAt: brain.kickCast.executeAt,
              }
            : null;
        }
      }
    }
    if (ent.hp > 0 && (ent.kind === 'demon_beast' || ent.kind === 'trial_boss' || ent.kind === 'tower_boss' || ent.kind === 'world_boss')) {
      const ai = this.getEntityAi(ent, now);
      ai.aggroTargetId = p.id;
      ai.aggroUntil = now + 14000;
      ent.aggro = true;
      if ((ent.kind === 'trial_boss' || ent.kind === 'tower_boss' || ent.kind === 'world_boss') && !ent.enraged && ent.hp <= ent.maxHp * 0.5) {
        ent.enraged = true;
        this.pendingVfx.push({
          id: crypto.randomUUID(),
          worldId: ent.worldId,
          ownerId: ent.ownerId,
          kind: 'thien_kiep',
          x: ent.x,
          y: ent.y,
          color: '#ff4260',
          radius: 220,
        });
        this.pendingTexts.push({
          id: crypto.randomUUID(),
          worldId: ent.worldId,
          ownerId: ent.ownerId,
          x: ent.x,
          y: ent.y - 72,
          text: '🔥 BOSS CUỒNG NỘ (GIAI ĐOẠN 2)!',
          color: '#ff5277',
          kind: 'system',
        });
        if (ent.kind !== 'world_boss') {
          this.sendToPlayer(p.id, {
            type: 'toast',
            text: `🔥 [${ent.name}] tiến vào CUỒNG NỘ! Hãy né vòng cảnh báo đỏ để Phản Kích (+35% Công)!`,
            tone: 'error',
          });
        }
      }
    }
    if (ent.hp === 0) {
      if (ent.kind === 'unknown_boss') {
        const instId = ent.ownerId || p.glitchInstId || p.id;
        const dropX = ent.x;
        const dropY = ent.y;
        this.entities = this.entities.filter((e) => e.id !== ent.id);
        this.unknownBrains.delete(instId);
        this.unknownLastStepAt.delete(instId);
        this.glitchIntroLocks.delete(instId);
        // Unknown NEVER dies — it executes /disconnect --self, flees into a void rift, and drops a physical SS2 Key!
        this.pendingVfx.push({ id: crypto.randomUUID(), worldId: 'glitch', ownerId: instId, kind: 'unknown_vortex', x: dropX, y: dropY, radius: 280, color: '#ff2e88' });
        this.pendingVfx.push({ id: crypto.randomUUID(), worldId: 'glitch', ownerId: instId, kind: 'unknown_halo', x: dropX, y: dropY, radius: 190, color: '#f5c451' });
        this.pendingTexts.push({
          id: crypto.randomUUID(),
          worldId: 'glitch',
          ownerId: instId,
          x: dropX,
          y: dropY - 72,
          text: zalgoify('> /disconnect --self // SEE_U_IN_SS2', 2),
          color: '#ff48b0',
          kind: 'system',
        });
        this.entities.push({
          id: `ss2_key_drop_${instId}_${now}`,
          worldId: 'glitch',
          ownerId: instId,
          kind: 'ss2_key_drop',
          name: '🔑 Chìa Khóa SS2',
          zoneId: 'glitch-arena',
          x: dropX,
          y: dropY,
          hp: 1,
          maxHp: 1,
          respawnAt: 0,
          hitFlashUntil: 0,
        });
        const mockTier = ent.mockTier || 0;
        const mockRewardMult = mockTier === 3 ? 1.4 : mockTier === 2 ? 1.2 : 1;
        const clearStones = Math.round(UNKNOWN_CLEAR_STONES * mockRewardMult);
        const clearJade = Math.round(UNKNOWN_CLEAR_JADE * mockRewardMult);
        const dpsMap = this.unknownDps.get(instId);
        const participants = dpsMap ? Array.from(dpsMap.keys()) : [];
        if (!participants.includes(p.id)) participants.push(p.id);
        for (const aid of participants) {
          const part = this.players.get(aid);
          if (!part) continue;
          part.spiritStones += clearStones;
          part.immortalJade += clearJade;
          part.beastsKilled += 1;
          part.inventory['yeu_dan'] = (part.inventory['yeu_dan'] || 0) + 18;
          part.inventory['ho_kiep_dan'] = (part.inventory['ho_kiep_dan'] || 0) + 8;
          if (!part.claimedAchievements) part.claimedAchievements = [];
          if (!part.claimedAchievements.includes('unknown_slayer')) part.claimedAchievements.push('unknown_slayer');
          part.titleId = 'paradox_eraser';
          this.grantExp(part, Math.round(320_000 * mockRewardMult), now);
          this.persistPlayer(part);
          this.pendingVfx.push({ id: crypto.randomUUID(), worldId: part.worldId, ownerId: instId, kind: 'dotpha', x: part.x, y: part.y });
          this.sendToPlayer(part.id, {
            type: 'toast',
            text: `👁 [Entity: Unknown] ĐÃ BỎ CHẠY! +${clearStones.toLocaleString('en-US')} Đá, +${clearJade.toLocaleString('en-US')} Ngọc & Danh Hiệu [Kẻ Xóa Sổ Nghịch Lí] — Hãy NHẶT [Chìa Khóa SS2] rơi trên sàn!`,
            tone: 'gold',
          });
        }
        this.broadcast({ type: 'leaderboard_update', leaderboard: this.getLeaderboard() });
        this.unknownDps.delete(instId);
        this.pushChat(
          'system',
          'sys',
          zalgoify('Entity: Unknown', 1),
          'DISCONNECT',
          '#e85cff',
          `👁 ${p.name} vừa bức lui [Entity: Unknown]! Thực thể chạy trốn vào khe nứt và đánh rơi [Chìa Khóa SS2] trên sàn đấu!`
        );
        this.broadcast({ type: 'leaderboard_update', leaderboard: this.getLeaderboard(), sectLeaderboard: this.getSectLeaderboard() });
        return;
      }
      if (ent.kind === 'world_boss') {
        const seaBossDef = getSeaMapDef(ent.worldId);
        if (seaBossDef) {
          const deadBossAi = this.entityAi.get(ent.id);
          if (deadBossAi) {
            ent.aggro = false;
            ent.enraged = false;
            deadBossAi.aggroTargetId = undefined;
            deadBossAi.telegraph = undefined;
            ent.x = deadBossAi.homeX;
            ent.y = deadBossAi.homeY;
          }
          ent.respawnAt = now + 45_000;
          const nearbyParty = Array.from(this.players.values()).filter(
            (pp) => pp.worldId === seaBossDef.id && (pp.id === p.id || Math.hypot(pp.x - ent.x, pp.y - ent.y) <= 1250)
          );
          const winners = nearbyParty.length > 0 ? nearbyParty : [p];
          for (const part of winners) {
            part.spiritStones += seaBossDef.bossStones;
            part.immortalJade += seaBossDef.bossJade;
            part.beastsKilled += 1;
            const tuViGain = Math.max(800, Math.round(part.maxTuVi * 0.14));
            part.tuVi = Math.min(part.maxTuVi, part.tuVi + tuViGain);
            part.inventory[seaBossDef.dropItemId] = (part.inventory[seaBossDef.dropItemId] || 0) + seaBossDef.bossDropQty;
            part.inventory['yeu_dan'] = (part.inventory['yeu_dan'] || 0) + 4;
            part.inventory['ho_kiep_dan'] = (part.inventory['ho_kiep_dan'] || 0) + 1;
            this.grantExp(part, seaBossDef.bossExp, now);
            this.advanceQuest(part, 'kill_beast', 1);
            this.persistPlayer(part);
            this.sendToPlayer(part.id, {
              type: 'toast',
              text: `👑 Trảm Boss Linh Vực [${seaBossDef.bossName}]! +${seaBossDef.bossExp.toLocaleString('en-US')} EXP, +${seaBossDef.bossJade} Ngọc & +${seaBossDef.bossDropQty} ${seaBossDef.dropItemName}!`,
              tone: 'gold',
            });
          }
          this.pendingTexts.push({
            id: crypto.randomUUID(),
            worldId: seaBossDef.id,
            x: ent.x,
            y: ent.y - 72,
            text: `+${seaBossDef.bossDropQty} ${seaBossDef.dropItemName}!`,
            color: '#f472b6',
            kind: 'system',
          });
          this.pushChat(
            'system',
            'sys',
            seaBossDef.name,
            'BOSS LINH VỰC',
            seaBossDef.color,
            `👑 ${p.name} đã hạ gục [${seaBossDef.bossName}] tại ${seaBossDef.name} (+${seaBossDef.bossDropQty} ${seaBossDef.dropItemName})!`
          );
          this.broadcast({ type: 'leaderboard_update', leaderboard: this.getLeaderboard(), sectLeaderboard: this.getSectLeaderboard() });
          return;
        }
        this.entityAi.delete(ent.id);
        this.entities = this.entities.filter((e) => e.id !== ent.id);
        const wbDef = WORLD_BOSS_ROSTER.find((w) => w.name === ent.name) || WORLD_BOSS_ROSTER[0];
        const ranked = Array.from(this.worldBossDps.entries()).sort((a, b) => b[1].damage - a[1].damage);
        ranked.forEach(([accId], idx) => {
          const mult = idx === 0 ? 1.5 : idx <= 2 ? 1.25 : 1.0;
          const part = this.players.get(accId);
          if (part) {
            const st = Math.round(wbDef.rewardStones * mult);
            const jd = Math.round(wbDef.rewardJade * mult);
            const ex = Math.round(wbDef.rewardExp * mult);
            part.spiritStones += st;
            part.immortalJade += jd;
            part.beastsKilled += 1;
            part.inventory['yeu_dan'] = (part.inventory['yeu_dan'] || 0) + (idx === 0 ? 4 : 2);
            part.inventory['ho_kiep_dan'] = (part.inventory['ho_kiep_dan'] || 0) + (idx <= 2 ? 2 : 1);
            this.grantExp(part, ex, now);
            this.persistPlayer(part);
            this.sendToPlayer(part.id, {
              type: 'toast',
              text: `🐉 Hạng #${idx + 1} Boss Thế Giới! +${st.toLocaleString('en-US')} Đá, +${jd} Ngọc, +${ex.toLocaleString('en-US')} EXP & Hộ Kiếp Đan!`,
              tone: 'gold',
            });
          }
        });
        const topNames = ranked.slice(0, 3).map(([, v], i) => `#${i + 1} ${v.name}`).join(' · ');
        this.pushChat('system', 'sys', 'Cổ Thần Gục Ngã', 'WORLD BOSS', '#f5c451', `🏆 Boss Thế Giới [${ent.name}] đã bị tiêu diệt! Top DPS: ${topNames || p.name}!`);
        this.worldBossDps.clear();
        this.broadcast({ type: 'leaderboard_update', leaderboard: this.getLeaderboard(), sectLeaderboard: this.getSectLeaderboard() });
        return;
      }
      if (ent.kind === 'tower_boss') {
        const fl = ent.towerFloor || (p.activeTowerFloor || 1);
        const fDef = getTowerFloorDef(fl);
        p.towerFloor = Math.max(p.towerFloor || 0, fl);
        p.spiritStones += fDef.rewardStones;
        p.immortalJade += fDef.rewardJade;
        p.beastsKilled += 1;
        p.inventory['yeu_dan'] = (p.inventory['yeu_dan'] || 0) + (fDef.isMilestone ? 3 : 1);
        if (fDef.isMilestone) {
          p.inventory['ho_kiep_dan'] = (p.inventory['ho_kiep_dan'] || 0) + 1;
        }
        this.grantExp(p, fDef.rewardExp, now);
        p.hp = Math.min(p.maxHp, p.hp + Math.round(p.maxHp * 0.3));
        p.mp = Math.min(p.maxMp, p.mp + Math.round(p.maxMp * 0.4));
        this.persistPlayer(p);
        this.sendToPlayer(p.id, {
          type: 'toast',
          text: `🗼 Vượt Tầng ${fl} Tháp Trấn Ma! +${fDef.rewardExp.toLocaleString('en-US')} EXP, +${fDef.rewardStones.toLocaleString('en-US')} Đá, +${fDef.rewardJade} Ngọc! Đang triệu hồi Tầng ${fl + 1}...`,
          tone: 'gold',
        });
        if (fDef.isMilestone) {
          this.pushChat('system', 'sys', 'Tháp Trấn Ma', 'LEO THÁP', '#52e8b8', `🗼 ${p.name} vừa chinh phục mốc Tầng ${fl} Tháp Trấn Ma!`);
        }
        this.enterTower(p, now);
        this.broadcast({ type: 'leaderboard_update', leaderboard: this.getLeaderboard(), sectLeaderboard: this.getSectLeaderboard() });
        return;
      }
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
          this.grantExp(p, Math.max(160, Math.round(expForLevel(p.level || 1) * 0.15)), now);
          this.computeStats(p, now);
          p.hp = p.maxHp;
          p.mp = p.maxMp;
          p.breakthroughAnimUntil = now + 1800;
          this.leaveBreakthroughTrial(p, now, 'victory');
          this.pendingVfx.push({
            id: crypto.randomUUID(),
            worldId: 'sect',
            kind: 'thien_kiep',
            x: p.x,
            y: p.y,
            color: realm.isMajorBreakthrough ? '#b876ff' : '#ffd56b',
            radius: 260,
          });
          this.pendingVfx.push({ id: crypto.randomUUID(), worldId: 'sect', kind: 'dotpha', x: p.x, y: p.y });
          this.pendingTexts.push({
            id: crypto.randomUUID(),
            worldId: 'sect',
            x: p.x,
            y: p.y - 48,
            text: `TRẢM BOSS · ĐỘT PHÁ ${nextRealm.name.toUpperCase()}!`,
            color: '#f5c451',
            kind: 'system',
          });
          this.sendToPlayer(p.id, {
            type: 'toast',
            text: `⚔ Trảm thành công [${ent.name}]! Tấn thăng ${nextRealm.name} (+${400 + p.realmId * 180} Linh Thạch)${tBrk.hasAbsorbTribulation ? ` · Hỗn Độn tầng ${p.chaosStacks}!` : '!'}`,
            tone: 'gold',
          });
          this.pushChat(
            'system',
            'sys',
            'Thiên Kiếp',
            'TRẢM BOSS',
            '#f5c451',
            `⚡ ${p.name} đã trảm [${ent.name}] tại Bí Cảnh Boss · Đài Phong Ấn, đột phá thành công lên ${nextRealm.name}!`
          );
          this.broadcast({ type: 'leaderboard_update', leaderboard: this.getLeaderboard() });
          this.persistPlayer(p);
        } else {
          this.leaveBreakthroughTrial(p, now, 'victory');
        }
        return;
      }
      const deadAi = this.entityAi.get(ent.id);
      if (deadAi) {
        ent.aggro = false;
        deadAi.aggroTargetId = undefined;
        deadAi.telegraph = undefined;
        ent.x = deadAi.homeX;
        ent.y = deadAi.homeY;
      }
      if (ent.id.startsWith('evt_')) {
        this.entityAi.delete(ent.id);
        this.entities = this.entities.filter((e) => e.id !== ent.id);
        p.spiritStones += 1500;
        p.immortalJade += 75;
        const evtTuVi = Math.max(500, Math.round(p.maxTuVi * 0.14));
        p.tuVi = Math.min(p.maxTuVi, p.tuVi + evtTuVi);
        this.pushChat('system', 'sys', 'Hệ Thống', 'CHIẾN TÍCH', '#f5c451', `${p.name} đã tiêu diệt ${ent.name}!`);
      } else {
        ent.respawnAt = now + (ent.kind === 'dummy' ? 5000 : 12000);
      }
      const seaKillDef = getSeaMapDef(ent.worldId);
      if (seaKillDef && ent.kind === 'demon_beast') {
        ent.respawnAt = now + 14_000;
        p.killStreak = (p.killStreakUntil || 0) > now ? Math.min(5, (p.killStreak || 0) + 1) : 1;
        p.killStreakUntil = now + 30_000;
        const streakMult = 1 + (p.killStreak - 1) * 0.1;
        const stones = Math.round(seaKillDef.mobStones * streakMult);
        const tuVi = Math.max(180, Math.round(p.maxTuVi * 0.022 * streakMult));
        const killExp = Math.round(seaKillDef.mobExp * streakMult);
        p.spiritStones += stones;
        p.tuVi = Math.min(p.maxTuVi, p.tuVi + tuVi);
        this.grantExp(p, killExp, now);
        const tDrop = computeTalentSummary(p.talents);
        const dropBoost = 1 + tDrop.rareDropPct / 100;
        p.beastsKilled += 1;
        p.inventory['yeu_dan'] = (p.inventory['yeu_dan'] || 0) + 2;
        let bonusNote = `+${killExp.toLocaleString('en-US')} EXP · +2 Yêu Đan`;
        if (Math.random() <= seaKillDef.mobDropChance * dropBoost) {
          p.inventory[seaKillDef.dropItemId] = (p.inventory[seaKillDef.dropItemId] || 0) + 1;
          bonusNote += ` · 💎 +1 ${seaKillDef.dropItemName}`;
        }
        this.advanceQuest(p, 'kill_beast', 1);
        this.sendToPlayer(p.id, { type: 'toast', text: `Hạ ${ent.name}! ${bonusNote}`, tone: 'gold' });
        this.pendingTexts.push({ id: crypto.randomUUID(), worldId: ent.worldId, x: ent.x, y: ent.y - 56, text: `+${tuVi} Tu Vi +${stones} Đá`, color: seaKillDef.color, kind: 'qi' });
        return;
      }
      const isBoss = ent.maxHp >= 100000;
      const isAncientBoss = ent.maxHp >= 500000;
      let streakMult = 1;
      if (ent.kind === 'demon_beast') {
        p.killStreak = (p.killStreakUntil || 0) > now ? Math.min(5, (p.killStreak || 0) + 1) : 1;
        p.killStreakUntil = now + 30000;
        streakMult = 1 + (p.killStreak - 1) * 0.1;
        if (p.killStreak >= 2) {
          this.pendingTexts.push({
            id: crypto.randomUUID(),
            worldId: p.worldId,
            x: p.x,
            y: p.y - 64,
            text: `🔥 LIÊN TRẢM x${p.killStreak} (+${(p.killStreak - 1) * 10}% Thưởng)`,
            color: '#ffe27a',
            kind: 'system',
          });
        }
      }
      const stones = Math.round((ent.kind === 'dummy' ? 45 : isAncientBoss ? 1200 : isBoss ? 520 : 190) * streakMult);
      const tuVi = Math.round(
        (ent.kind === 'dummy'
          ? Math.max(25, Math.min(3500, Math.round(p.maxTuVi * 0.006)))
          : isAncientBoss
          ? Math.max(450, Math.min(95000, Math.round(p.maxTuVi * 0.055)))
          : isBoss
          ? Math.max(240, Math.min(42000, Math.round(p.maxTuVi * 0.035)))
          : Math.max(85, Math.min(14000, Math.round(p.maxTuVi * 0.018)))) * streakMult
      );
      p.spiritStones += stones;
      p.tuVi = Math.min(p.maxTuVi, p.tuVi + tuVi);
      const killExp = Math.round(
        (ent.kind === 'dummy'
          ? Math.min(420, Math.max(18, Math.round(expForLevel(p.level || 1) * 0.008)))
          : isAncientBoss
          ? 11_500
          : isBoss
          ? ent.worldId === 'pvp'
            ? 6_500
            : 3_600
          : ent.maxHp >= 50000
          ? 1_400
          : 650) * streakMult
      );
      this.grantExp(p, killExp, now);
      if (ent.kind === 'demon_beast') {
        const tDrop = computeTalentSummary(p.talents);
        const dropBoost = 1 + tDrop.rareDropPct / 100;
        p.beastsKilled += 1;
        p.inventory['huyen_hoa_thao'] = (p.inventory['huyen_hoa_thao'] || 0) + (isAncientBoss ? 3 : 1);
        const yeuDanDrop = isAncientBoss ? 6 : isBoss ? 3 : 1;
        p.inventory['yeu_dan'] = (p.inventory['yeu_dan'] || 0) + yeuDanDrop;
        let bonusNote = `+${yeuDanDrop} Yêu Đan`;
        if (isBoss) {
          if (Math.random() <= 0.4 * dropBoost) {
            p.inventory['ho_kiep_dan'] = (p.inventory['ho_kiep_dan'] || 0) + 1;
            bonusNote += ' +1 Hộ Kiếp Đan';
          }
          if (Math.random() <= 0.35 * dropBoost) {
            p.inventory['ket_kim_dan'] = (p.inventory['ket_kim_dan'] || 0) + 1;
            bonusNote += ' +1 Kết Kim Đan';
          }
        } else if (Math.random() <= 0.16 * dropBoost) {
          p.inventory['truc_co_dan'] = (p.inventory['truc_co_dan'] || 0) + 1;
          bonusNote += ' +1 Trúc Cơ Đan';
        }
        this.advanceQuest(p, 'kill_beast', 1);
        this.sendToPlayer(p.id, { type: 'toast', text: `Hạ ${ent.name}! Nhận ${bonusNote}`, tone: 'gold' });
      } else {
        this.advanceQuest(p, 'kill_dummy', 1);
      }
      this.pendingTexts.push({ id: crypto.randomUUID(), worldId: ent.worldId, x: ent.x, y: ent.y - 56, text: `+${tuVi} Tu Vi +${stones} Đá`, color: '#58e396', kind: 'qi' });
    }
  }

  private tick() {
    const now = Date.now();
    // Dynamic World Events rotation (every 12 minutes, 3-minute duration)
    if (this.worldEvent && this.worldEvent.endsAt <= now) {
      this.worldEvent = null;
    }
    if (!this.worldEvent && this.players.size > 0 && (this.lastWorldEventAt === 0 || now - this.lastWorldEventAt >= 720_000)) {
      this.lastWorldEventAt = now;
      const rot = this.worldEventRotation % 3;
      this.worldEventRotation += 1;
      const dur = 180_000;
      if (rot === 0) {
        this.worldEvent = {
          id: crypto.randomUUID(),
          kind: 'qi_tide',
          title: 'Linh Triều Đại Bạo Phát',
          desc: 'Toàn bộ Vân Mộng Sơn nhận x3.0 Linh Khí Tu Luyện trong 3 phút!',
          startedAt: now,
          endsAt: now + dur,
        };
      } else if (rot === 1) {
        this.worldEvent = {
          id: crypto.randomUUID(),
          kind: 'meteor_shower',
          title: 'Mưa Sao Băng Linh Bảo',
          desc: 'Toàn bộ Rương Kho Báu quanh Sơn Môn đã đồng loạt hồi sinh!',
          startedAt: now,
          endsAt: now + dur,
        };
        for (const e of this.entities) {
          if (e.worldId === 'sect' && e.kind === 'treasure') e.respawnAt = 0;
        }
      } else {
        this.worldEvent = {
          id: crypto.randomUUID(),
          kind: 'wandering_merchant',
          title: 'Du Thương Huyền Bí Ghé Thăm',
          desc: 'Mở mục Du Hí để mua 3 gói ưu đãi đặc biệt trong 3 phút!',
          startedAt: now,
          endsAt: now + dur,
        };
      }
      this.pushChat('system', 'sys', 'Thiên Tượng', 'SỰ KIỆN', '#ffe27a', `${this.worldEvent.title}: ${this.worldEvent.desc}`);
    }
    for (const ent of this.entities) {
      if (ent.respawnAt > 0 && now >= ent.respawnAt) {
        ent.respawnAt = 0;
        ent.hp = ent.maxHp;
      }
    }
    for (const p of this.players.values()) {
      this.computeStats(p, now);
      const moving = Math.hypot(p.vx, p.vy) > 5;
      if (p.breakthroughAnimUntil > now) p.anim = 'breakthrough';
      else if (p.castAnimUntil > now) p.anim = 'cast';
      else if (p.flying) p.anim = 'ngukiem';
      else if (moving) p.anim = 'walk';
      else if (p.meditating || p.autoCultivate) p.anim = 'meditate';
      else p.anim = 'idle';

      const qiElapsedMs = now - p.lastQiGrantAt;
      if (qiElapsedMs >= 1000) {
        const dtSec = Math.min(60, qiElapsedMs / 1000);
        p.lastQiGrantAt = now;
        const tTick = computeTalentSummary(p.talents, {
          weaponId: p.weaponId,
          hpRatio: p.hp / Math.max(1, p.maxHp),
          chaosStacks: p.chaosStacks,
        });
        const westHealing = p.worldId === 'pvp' && p.x <= 850 && p.y >= 920 && p.y <= 1160;
        if (p.deviationKind === 'tau_hoa' && (p.deviationUntil || 0) > now && !p.godMode && (dtSec >= 2.5 || Math.floor(now / 1000) % 3 === 0)) {
          const burnScale = tTick.toxinImmunePct > 0 ? 0.5 : 1;
          const burn = Math.max(8, Math.round(p.maxHp * 0.04 * burnScale * Math.max(1, dtSec / 3)));
          p.hp = Math.max(Math.round(p.maxHp * 0.15), p.hp - burn);
          this.pendingTexts.push({ id: crypto.randomUUID(), worldId: p.worldId, ownerId: p.worldId === 'trial' ? p.id : undefined, x: p.x, y: p.y - 46, text: `-${burn} Tẩu Hỏa`, color: '#ff385c', kind: 'dmg' });
        } else {
          p.hp = Math.min(p.maxHp, p.hp + Math.max(5, Math.round(p.maxHp * (westHealing ? 0.08 : 0.01) * dtSec)));
        }
        const extraMpPct = tTick.lowHpMpRegen ? 0.04 : 0;
        p.mp = Math.min(p.maxMp, p.mp + Math.max(5, Math.round(p.maxMp * ((westHealing ? 0.1 : 0.03) + extraMpPct) * dtSec)));
        if (tTick.hasGrandEncounter && now - (p.lastGrandEncounterAt || now) >= 120_000) {
          p.lastGrandEncounterAt = now;
          const encStones = 600 + p.realmId * 120;
          const encJade = 25 + p.realmId * 3;
          p.spiritStones += encStones;
          p.immortalJade += encJade;
          p.inventory['kim_dan_bao_lo'] = (p.inventory['kim_dan_bao_lo'] || 0) + 1;
          this.pendingVfx.push({ id: crypto.randomUUID(), worldId: p.worldId, ownerId: p.worldId === 'trial' ? p.id : undefined, kind: 'dotpha', x: p.x, y: p.y });
          this.pendingTexts.push({ id: crypto.randomUUID(), worldId: p.worldId, ownerId: p.worldId === 'trial' ? p.id : undefined, x: p.x, y: p.y - 54, text: '✨ KHÍ VẬN KỲ NGỘ!', color: '#f5c451', kind: 'system' });
          this.sendToPlayer(p.id, {
            type: 'toast',
            text: `🌟 Khí Vận Chi Tử (Chu kỳ 10 năm): Gặp Đại Kỳ Ngộ! +${encStones} Linh Thạch, +${encJade} Tiên Ngọc, +1 Kim Đan Bảo Lộ!`,
            tone: 'gold',
          });
        }
        if (p.meditating || p.autoCultivate) {
          const gained = Math.max(1, Math.round(p.qiPerSec * p.qiMultiplier * dtSec));
          p.tuVi = Math.min(p.maxTuVi, p.tuVi + gained);
          if (p.worldId === 'sect' && getZoneAtPoint(p.x, p.y, 'sect').id === 'dai-dien') this.advanceQuest(p, 'meditate', Math.max(1, Math.round(dtSec)));
          if (dtSec >= 1.5 || Math.floor(now / 1000) % 2 === 0) {
            const curSeaMed = getSeaMapDef(p.worldId);
            const medExpCap = curSeaMed ? Math.round(curSeaMed.mobExp * 0.12) : 260;
            this.grantExp(
              p,
              Math.max(4, Math.min(medExpCap, Math.round(expForLevel(p.level || 1) * 0.0008 * Math.max(1, dtSec / 2)))),
              now
            );
            this.pendingTexts.push({ id: crypto.randomUUID(), worldId: p.worldId, ownerId: p.worldId === 'trial' ? p.id : undefined, x: p.x, y: p.y - 44, text: `+${gained} Linh Khí`, color: '#58e396', kind: 'qi' });
          }
        }
      }
      if (p.autoCultivate && !moving && now - p.lastAutoAttackAt >= 2600) {
        const near = this.findNearestHostile(p.x, p.y, p.worldId, 360, p.id);
        if (near) {
          p.lastAutoAttackAt = now;
          if ((p.cooldowns['s2'] || 0) <= now && p.mp >= 90) this.handleCastSkill(p, 's2', near.x, near.y, undefined, now);
          else this.runBasicAttack(p, Math.atan2(near.y - p.y, near.x - p.x), now);
        }
      }
        if (p.worldId === 'glitch' && (now - p.lastSavedAt >= 10000)) {
          this.saveGlitchSessionSql(p);
        }
        if (now - p.lastSavedAt >= 60000) {
        p.lastSavedAt = now;
        this.persistPlayer(p);
      }
    }

    // Co-op Sect World Boss removed: purge any lingering non-Sea world_boss entity immediately
    if (this.entities.some((e) => e.kind === 'world_boss' && !isSeaWorld(e.worldId))) {
      this.entities = this.entities.filter((e) => e.kind !== 'world_boss' || isSeaWorld(e.worldId));
      this.worldBossDps.clear();
    }

    const activeWorlds = new Set<WorldId>();
    for (const pl of this.players.values()) activeWorlds.add(pl.worldId);

    // Active Monster & Boss AI: aggro, chase, telegraphed AoE slams, dodge-counter rewards, and balanced counter-attacks
    for (const ent of this.entities) {
      if ((ent.kind !== 'demon_beast' && ent.kind !== 'trial_boss' && ent.kind !== 'tower_boss' && ent.kind !== 'world_boss') || ent.respawnAt > now || ent.hp <= 0) continue;
      if (!activeWorlds.has(ent.worldId)) continue;
      const ai = this.getEntityAi(ent, now);
      const isTrialBoss = ent.kind === 'trial_boss' || ent.kind === 'tower_boss';
      const isWorldBoss = ent.kind === 'world_boss' || (!isTrialBoss && ent.maxHp >= 15000);

      // 1. Resolve active red warning telegraph detonation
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
          const dodgedByIframe = (tgt.dashIframeUntil || 0) > now;
          if (dTgt <= tg.radius + 14 && !dodgedByIframe) {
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
                  const seaRespawn = getSeaMapDef(tgt.worldId);
                  tgt.x = seaRespawn ? seaRespawn.spawn.x : 1920;
                  tgt.y = seaRespawn ? seaRespawn.spawn.y : 1270;
                  tgt.vx = 0;
                  tgt.vy = 0;
                  this.sendToPlayer(tgt.id, { type: 'force_sync', x: tgt.x, y: tgt.y, worldId: tgt.worldId });
                  this.sendToPlayer(tgt.id, { type: 'toast', text: `Trúng trọng kích từ ${ent.name}! Đã hồi sinh tại điểm xuất phát.`, tone: 'error' });
                }
              }
            }
          } else if (dTgt <= tg.radius + 270) {
            // Perfect dodge reward!
            tgt.counterBuffUntil = now + 4500;
            tgt.perfectDodges = (tgt.perfectDodges || 0) + 1;
            if ((tgt.overdriveUntil || 0) <= now) {
              tgt.overdriveCharge = Math.min(100, (tgt.overdriveCharge || 0) + 20);
            }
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
              text: `✨ NÉ HOÀN HẢO! +35% PHẢN KÍCH`,
              color: '#72ffe0',
              kind: 'system',
            });
          }
        }
      }

      // 2. Acquire or validate combat target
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
          const vx = ((ai.homeX - ent.x) / dh) * step;
          const vy = ((ai.homeY - ent.y) / dh) * step;
          ent.x += vx;
          ent.y += vy;
          ent.vx = vx * 1.1;
          ent.vy = vy * 1.1;
          ent.facing = vx < 0 ? 'left' : 'right';
          ent.anim = 'move';
        } else {
          ent.vx = 0;
          ent.vy = 0;
          ent.anim = 'idle';
        }
        if (ent.hp < ent.maxHp && dh < 30) {
          ent.hp = Math.min(ent.maxHp, ent.hp + Math.max(10, Math.round(ent.maxHp * 0.08)));
        }
        continue;
      }

      ent.aggro = true;
      this.lastCombatAt = now;
      const dx = tgt.x - ent.x;
      const dy = tgt.y - ent.y;
      const dist = Math.hypot(dx, dy) || 1;
      ent.facing = dx < 0 ? 'left' : 'right';

      // 3. Chase movement (staying inside arena / walkable island & leash)
      if (dist > 88) {
        const step = Math.min(isTrialBoss ? (ent.enraged ? 72 : 56) : isWorldBoss ? 62 : 54, dist - 84);
        const nx = ent.x + (dx / dist) * step;
        const ny = ent.y + (dy / dist) * step;
        if (isTrialBoss) {
          const cx = Math.max(1110, Math.min(2710, nx));
          const cy = Math.max(645, Math.min(1415, ny));
          ent.vx = (cx - ent.x) * 1.1;
          ent.vy = (cy - ent.y) * 1.1;
          ent.x = cx;
          ent.y = cy;
          ent.anim = 'move';
        } else if (Math.hypot(nx - ai.homeX, ny - ai.homeY) <= 360 && isPointWalkable(nx, ny, ent.worldId)) {
          ent.vx = (nx - ent.x) * 1.1;
          ent.vy = (ny - ent.y) * 1.1;
          ent.x = nx;
          ent.y = ny;
          ent.anim = 'move';
        } else {
          ent.vx = 0;
          ent.vy = 0;
          ent.anim = 'idle';
        }
      } else {
        ent.vx = 0;
        ent.vy = 0;
        ent.anim = 'attack';
      }

      // 4. Cast dodgeable red warning telegraph periodically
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

      // 5. Regular retaliation attack (melee OR ranged bolt if player kites!)
      const atkCd = isTrialBoss ? (ent.enraged ? 1800 : 2200) : isWorldBoss ? 2200 : 2400;
      const atkRange = isTrialBoss ? 430 : isWorldBoss ? 340 : 290;
      if (!tgt.godMode && (tgt.dashIframeUntil || 0) <= now && now - ai.lastAttackAt >= atkCd && dist <= atkRange) {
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
            const seaRespawn = getSeaMapDef(tgt.worldId);
            if (tgt.worldId === 'sect' || seaRespawn) {
              tgt.x = seaRespawn ? seaRespawn.spawn.x : 1920;
              tgt.y = seaRespawn ? seaRespawn.spawn.y : 1270;
              tgt.vx = 0;
              tgt.vy = 0;
              this.sendToPlayer(tgt.id, { type: 'force_sync', x: tgt.x, y: tgt.y, worldId: tgt.worldId });
              this.sendToPlayer(tgt.id, { type: 'toast', text: `Thương nặng do ${ent.name}! Đã hồi sinh dưỡng thương.`, tone: 'error' });
            }
          }
        }
      }
    }
    // Dedicated Independent Per-Dimension Engine for Easter Egg Boss [Entity: Unknown]
    // 1. Resolve completed Clone-Split transitions (splits 2 players into private glitch dimensions!)
    for (const [jid, sp] of Array.from(this.glitchPendingSplits.entries())) {
      const jp = this.players.get(jid);
      if (!jp || jp.worldId !== 'glitch') {
        this.glitchPendingSplits.delete(jid);
        continue;
      }
      if (now >= sp.executeAt) {
        this.glitchPendingSplits.delete(jid);
        const hostBoss = this.entities.find((e) => e.worldId === 'glitch' && e.kind === 'unknown_boss' && e.ownerId === sp.hostInstId);
        if (hostBoss) {
          hostBoss.kickCast = null;
          hostBoss.unknownAnim = 'idle';
        }
        // Notify host players that Unknown split its clone & pulled the 2nd player into a separate void!
        for (const hp of this.players.values()) {
          if (hp.worldId === 'glitch' && hp.id !== jp.id && (hp.glitchInstId || hp.id) === sp.hostInstId) {
            this.sendToPlayer(hp.id, {
              type: 'glitch_clone_split',
              commandText: sp.commandText,
              reason: `👁 [Entity: Unknown] đã PHÂN THÂN kéo ${jp.name} sang không gian riêng biệt!`,
            });
          }
        }
        // Move joiner into their OWN private dimension with a dedicated Unknown Clone!
        jp.glitchInstId = jp.id;
        jp.x = GLITCH_SPAWN.x;
        jp.y = GLITCH_SPAWN.y;
        jp.vx = 0;
        jp.vy = 0;
        jp.moveSeq += 1;
        this.spawnUnknownInstance(jp.id, jp, now, true);
        this.saveGlitchSessionSql(jp);
        this.sendToPlayer(jp.id, {
          type: 'glitch_clone_split',
          commandText: sp.commandText,
          reason: `👁 [Entity: Unknown] phát hiện 2 người — đã PHÂN THÂN và kéo bạn vào không gian đối đầu riêng!`,
        });
        this.sendToPlayer(jp.id, { type: 'force_sync', worldId: 'glitch', x: jp.x, y: jp.y });
      }
    }

    // 2. Step every active Glitch dimension independently
    const glitchPlayers = Array.from(this.players.values()).filter((p) => p.worldId === 'glitch');
    const activeInstIds = new Set<string>(glitchPlayers.map((gp) => gp.glitchInstId || gp.id));

    for (const instId of activeInstIds) {
      const instPlayers = glitchPlayers.filter((gp) => (gp.glitchInstId || gp.id) === instId);
      const uEnt = this.entities.find((e) => e.worldId === 'glitch' && e.kind === 'unknown_boss' && e.ownerId === instId && e.hp > 0);
      if (!uEnt || instPlayers.length === 0) continue;

      this.lastCombatAt = now;
      // Hold combat during active `/clone --split` animation so players watch Unknown duplicate & type!
      const activeSplit = Array.from(this.glitchPendingSplits.values()).find((sp) => sp.hostInstId === instId);
      if (activeSplit) {
        uEnt.vx = 0;
        uEnt.vy = 0;
        uEnt.anim = 'unstable';
        uEnt.unknownAnim = 'unstable';
        uEnt.kickCast = {
          targetId: activeSplit.joinerId,
          targetName: this.players.get(activeSplit.joinerId)?.name || 'player',
          commandText: activeSplit.commandText,
          cmdKind: 'clone_split',
          startedAt: activeSplit.startedAt,
          executeAt: activeSplit.executeAt,
        };
        continue;
      }

      // Hold combat during short 1.75s pre-fight ROOT TERMINAL typing animation!
      const introLock = this.glitchIntroLocks.get(instId);
      if (introLock) {
        if (now < introLock.executeAt) {
          uEnt.vx = 0;
          uEnt.vy = 0;
          uEnt.anim = 'unstable';
          uEnt.unknownAnim = 'unstable';
          uEnt.kickCast = {
            targetId: introLock.targetId,
            targetName: introLock.targetName,
            commandText: introLock.commandText,
            cmdKind: 'init_arena',
            startedAt: introLock.startedAt,
            executeAt: introLock.executeAt,
          };
          continue;
        } else {
          this.glitchIntroLocks.delete(instId);
          uEnt.kickCast = null;
        }
      }

      let brain = this.unknownBrains.get(instId);
      if (!brain) {
        brain = createUnknownBrain(now);
        this.unknownBrains.set(instId, brain);
      }
      const lastStep = this.unknownLastStepAt.get(instId) || 0;
      const dtSec = lastStep > 0 ? Math.min(1.5, Math.max(0.08, (now - lastStep) / 1000)) : 0.22;
      this.unknownLastStepAt.set(instId, now);
      const uActions = stepUnknownEngine(
        brain,
        uEnt,
        instPlayers.map((gp) => ({
          id: gp.id,
          name: gp.name,
          username: gp.username,
          weaponId: gp.weaponId,
          combatPower: gp.combatPower,
          x: gp.x,
          y: gp.y,
          vx: gp.vx,
          vy: gp.vy,
          hp: gp.hp,
          maxHp: gp.maxHp,
          godMode: gp.godMode,
          shieldUntil: gp.shieldUntil,
          tribulationBuffUntil: gp.tribulationBuffUntil,
        })),
        now,
        dtSec
      );
      uEnt.vx = brain.vx;
      uEnt.vy = brain.vy;
      uEnt.facing = brain.facing;
      uEnt.anim = brain.anim;
      uEnt.unknownAnim = brain.anim;
      uEnt.unknownFacing = brain.facing;
      uEnt.unknownPhase = brain.phase;
      uEnt.mockTier = brain.mockTier;
      uEnt.adaptedUntil = brain.adaptedUntil;
      uEnt.kickCast = brain.kickCast
        ? {
            targetId: brain.kickCast.targetId,
            targetName: brain.kickCast.targetName,
            commandText: brain.kickCast.commandText,
            cmdKind: brain.kickCast.cmdKind,
            startedAt: brain.kickCast.startedAt,
            executeAt: brain.kickCast.executeAt,
          }
        : null;
      this.applyUnknownActions(uActions, now, instId);
    }

    // 3. Clean up empty glitch dimensions
    this.entities = this.entities.filter((e) => e.worldId !== 'glitch' || (e.ownerId && activeInstIds.has(e.ownerId)));
    for (const instId of Array.from(this.unknownBrains.keys())) {
      if (!activeInstIds.has(instId)) {
        this.unknownBrains.delete(instId);
        this.unknownLastStepAt.delete(instId);
        this.unknownDps.delete(instId);
        this.glitchIntroLocks.delete(instId);
      }
    }

    // 4. Step Independent SS2 Boss AI: [Dị Hợp Thể · Tam Nguyệt] (Supports 1–2 Player Co-op Rooms!)
    const ss2Rooms = new Map<string, OnlinePlayer[]>();
    for (const sp of this.players.values()) {
      if (sp.worldId !== 'ss2') continue;
      const instId = sp.glitchInstId || sp.id;
      let list = ss2Rooms.get(instId);
      if (!list) {
        list = [];
        ss2Rooms.set(instId, list);
      }
      list.push(sp);
    }
    const activeSs2Ids = new Set<string>(ss2Rooms.keys());
    for (const [instId, roomPlayers] of ss2Rooms.entries()) {
      const tEnt = this.entities.find((e) => e.worldId === 'ss2' && e.kind === 'tam_nguyet_boss' && e.ownerId === instId);
      const tBrain = this.tamNguyetBrains.get(instId);
      if (!tEnt || !tBrain) continue;
      const lastT = this.tamNguyetLastStepAt.get(instId) || now - 200;
      const dtSec = Math.min(0.45, Math.max(0.05, (now - lastT) / 1000));
      this.tamNguyetLastStepAt.set(instId, now);
      const bossPos = { x: tEnt.x, y: tEnt.y, vx: tEnt.vx || 0, vy: tEnt.vy || 0, hp: tEnt.hp, maxHp: tEnt.maxHp };
      const tActions = stepTamNguyetAI(
        tBrain,
        bossPos,
        roomPlayers.map((sp) => ({
          id: sp.id,
          name: sp.name,
          username: sp.username,
          combatPower: sp.combatPower,
          x: sp.x,
          y: sp.y,
          vx: sp.vx,
          vy: sp.vy,
          hp: sp.hp,
          maxHp: sp.maxHp,
          mp: sp.mp,
          maxMp: sp.maxMp,
          godMode: sp.godMode,
        })),
        now,
        dtSec
      );
      tEnt.x = bossPos.x;
      tEnt.y = bossPos.y;
      tEnt.vx = bossPos.vx;
      tEnt.vy = bossPos.vy;
      tEnt.tamNguyetAnim = tBrain.animState;
      tEnt.tamNguyetPhase = tBrain.phase;
      tEnt.tamNguyetLastBreath = tBrain.lastBreath;
      tEnt.freedNpcs = [...tBrain.freedNpcs];
      tEnt.tamNguyetLaser =
        tBrain.laserActiveUntil > now
          ? {
              angle: tBrain.laserAngle,
              activeUntil: tBrain.laserActiveUntil,
              reversed: tBrain.laserReversed,
            }
          : null;
      tEnt.tamNguyetSafeZone =
        tBrain.safeZone && tBrain.safeZone.expiresAt > now ? tBrain.safeZone : null;
      tEnt.tamNguyetFakePotions = tBrain.fakePotions.filter((fp) => fp.expiresAt > now);
      tEnt.kernelCmd = tBrain.activeKernelCmd
        ? {
            commandText: tBrain.activeKernelCmd.commandText,
            kind: tBrain.activeKernelCmd.kind,
            startedAt: tBrain.activeKernelCmd.startedAt,
            executeAt: tBrain.activeKernelCmd.executeAt,
          }
        : null;
      this.applyTamNguyetActions(tActions, roomPlayers, instId, now);
    }
    this.entities = this.entities.filter((e) => e.worldId !== 'ss2' || (e.ownerId && activeSs2Ids.has(e.ownerId)));
    for (const sid of Array.from(this.tamNguyetBrains.keys())) {
      if (!activeSs2Ids.has(sid)) {
        this.tamNguyetBrains.delete(sid);
        this.tamNguyetLastStepAt.delete(sid);
      }
    }

    this.flushWorldTick();
  }

  private spawnUnknownInstance(instId: string, ownerPlayer: OnlinePlayer, now: number, isClone: boolean) {
    this.entities = this.entities.filter((e) => !(e.worldId === 'glitch' && e.ownerId === instId));
    const power = ownerPlayer.combatPower || 12000;
    const mockTier = getUnknownMockTier(power);
    const maxHp = getUnknownMaxHpForPlayers(1, power, isClone);
    const brain = createUnknownBrain(now, mockTier);
    this.unknownBrains.set(instId, brain);
    this.unknownDps.delete(instId);
    this.unknownLastStepAt.set(instId, now);
    const handle = ownerPlayer.username || ownerPlayer.name.replace(/\s+/g, '_').toLowerCase();
    const introCmd = getUnknownMockIntroCmd(handle, power, mockTier, isClone);
    const introDur = mockTier >= 2 ? 2200 : 1750;
    this.glitchIntroLocks.set(instId, {
      targetId: ownerPlayer.id,
      targetName: ownerPlayer.name,
      commandText: introCmd,
      startedAt: now,
      executeAt: now + introDur,
    });
    this.entities.push({
      id: `unknown_boss_${instId}`,
      worldId: 'glitch',
      ownerId: instId,
      kind: 'unknown_boss',
      name: isClone ? 'Entity: Unknown [Phân Thân]' : 'Entity: Unknown',
      zoneId: 'glitch-arena',
      x: GLITCH_BOSS_SPAWN.x,
      y: GLITCH_BOSS_SPAWN.y,
      hp: maxHp,
      maxHp,
      respawnAt: 0,
      hitFlashUntil: 0,
      aggro: true,
      unknownAnim: 'unstable',
      unknownFacing: 'left',
      unknownPhase: 1,
      mockTier,
      adaptedUntil: 0,
      kickCast: {
        targetId: ownerPlayer.id,
        targetName: ownerPlayer.name,
        commandText: introCmd,
        cmdKind: 'init_arena',
        startedAt: now,
        executeAt: now + introDur,
      },
    });
    const openingTaunt = getUnknownMockOpeningChat(ownerPlayer.name, power, mockTier);
    if (openingTaunt) {
      this.sendGlitchOnlyChat(instId, zalgoify('Unknown', 1), openingTaunt);
      this.pendingTexts.push({
        id: crypto.randomUUID(),
        worldId: 'glitch',
        ownerId: instId,
        x: GLITCH_BOSS_SPAWN.x,
        y: GLITCH_BOSS_SPAWN.y - 96,
        text: mockTier >= 2 ? zalgoify('LC_AO_THE?? /scale_hp --MOCK', 2) : zalgoify('0x_INTERESTING...', 1),
        color: '#ff48b0',
        kind: 'system',
      });
    }
  }

  private enterGlitchWorld(p: OnlinePlayer, now: number) {
    if (p.worldId === 'trial') this.clearPlayerTrialBoss(p.id);
    p.activeTowerFloor = 0;
    p.lastTeleportAt = now;
    p.worldId = 'glitch';
    p.x = GLITCH_SPAWN.x;
    p.y = GLITCH_SPAWN.y;
    p.vx = 0;
    p.vy = 0;
    p.facing = 'up';
    p.flying = false;
    p.meditating = false;
    p.moveSeq += 1;
    this.lastCombatAt = now;

    // Detect if another player is ALREADY inside the Glitch Realm!
    const host = Array.from(this.players.values()).find((pl) => pl.id !== p.id && pl.worldId === 'glitch');
    if (host) {
      const hostInstId = host.glitchInstId || host.id;
      const hostBoss = this.entities.find((e) => e.worldId === 'glitch' && e.kind === 'unknown_boss' && e.ownerId === hostInstId && e.hp > 0);
      if (hostBoss) {
        // Place joiner briefly in host's dimension (2.8s) so BOTH players watch Unknown type `/clone --split` & physically duplicate!
        p.glitchInstId = hostInstId;
        p.x = GLITCH_SPAWN.x + 85;
        const handle = p.username || p.name.replace(/\s+/g, '_').toLowerCase();
        const cmd = `/clone --split @${handle}`;
        this.glitchPendingSplits.set(p.id, {
          joinerId: p.id,
          hostInstId,
          commandText: cmd,
          startedAt: now,
          executeAt: now + 2800,
        });
        hostBoss.unknownAnim = 'unstable';
        hostBoss.kickCast = {
          targetId: p.id,
          targetName: p.name,
          commandText: cmd,
          cmdKind: 'clone_split',
          startedAt: now,
          executeAt: now + 2800,
        };
        this.pendingVfx.push({ id: crypto.randomUUID(), worldId: 'glitch', ownerId: hostInstId, kind: 'unknown_halo', x: hostBoss.x, y: hostBoss.y, radius: 190, color: '#22d3ee' });
        this.pendingTexts.push({
          id: crypto.randomUUID(),
          worldId: 'glitch',
          ownerId: hostInstId,
          x: hostBoss.x,
          y: hostBoss.y - 96,
          text: zalgoify('⚠ 2 PLAYERS DETECTED :: /clone --split', 2),
          color: '#22d3ee',
          kind: 'system',
        });
        this.sendToPlayer(p.id, {
          type: 'toast',
          text: '👁 Phát hiện 2 người! [Entity: Unknown] đang gõ lệnh PHÂN THÂN & tách không gian riêng...',
          tone: 'error',
        });
        this.sendToPlayer(host.id, {
          type: 'toast',
          text: `👁 ${p.name} vừa bước vào! [Entity: Unknown] đang phân thân để tách 2 không gian!`,
          tone: 'error',
        });
        this.sendToPlayer(p.id, { type: 'force_sync', worldId: 'glitch', x: p.x, y: p.y });
        return;
      }
    }

    // Solo entry: own private Glitch dimension + 1.75s pre-fight ROOT TERMINAL typing opener!
    p.glitchInstId = p.id;
    this.spawnUnknownInstance(p.id, p, now, false);
    this.saveGlitchSessionSql(p);
    this.sendToPlayer(p.id, { type: 'force_sync', worldId: 'glitch', x: p.x, y: p.y });
  }

  private leaveGlitchWorld(p: OnlinePlayer, now: number, reason: 'retreat' | 'defeat' | 'kicked') {
    this.glitchPendingSplits.delete(p.id);
    this.glitchReconnectCache.delete(p.id);
    this.clearGlitchSessionSql(p.id);
    p.glitchInstId = undefined;
    p.lastTeleportAt = now;
    p.worldId = 'sect';
    p.x = 1920;
    p.y = 1270;
    p.vx = 0;
    p.vy = 0;
    p.facing = 'down';
    p.flying = false;
    p.uiCorruptUntil = 0;
    p.fakeErrorUntil = 0;
    p.cdHackUntil = 0;
    p.jammedSkillUntil = 0;
    p.jammedSkillSlot = null;
    p.moveSeq += 1;
    if (reason === 'defeat') {
      p.hp = Math.max(120, Math.round(p.maxHp * 0.45));
      p.mp = Math.round(p.maxMp * 0.6);
      this.sendToPlayer(p.id, {
        type: 'toast',
        text: '💀 Bị [Entity: Unknown] hạ gục...',
        tone: 'error',
      });
    } else if (reason === 'retreat') {
      this.sendToPlayer(p.id, { type: 'toast', text: 'Đã thoát khỏi Vùng Lỗi trở về Vân Mộng Đại Điện.', tone: 'info' });
    }
    this.sendToPlayer(p.id, { type: 'force_sync', worldId: 'sect', x: p.x, y: p.y });
    this.broadcastMove(p);
  }

  private enterBackroomsLevel0(p: OnlinePlayer, now: number) {
    if (p.worldId === 'trial') this.clearPlayerTrialBoss(p.id);
    if (p.worldId === 'ss2') this.cleanupOldSs2RoomIfEmpty(p);
    p.activeTowerFloor = 0;
    p.glitchInstId = undefined;
    p.lastTeleportAt = now;
    p.worldId = 'backrooms_l0';
    p.x = BR_SPAWN.x;
    p.y = BR_SPAWN.y;
    p.vx = 0;
    p.vy = 0;
    p.facing = 'down';
    p.flying = false;
    p.meditating = false;
    p.moveSeq += 1;
    const stAc = this.acState.get(p.id);
    if (stAc) {
      stAc.lastMoveX = p.x;
      stAc.lastMoveY = p.y;
      stAc.lastMoveAt = now;
      stAc.lastMoveWorld = 'backrooms_l0';
    }
    this.backroomsCollected.delete(p.id);
    this.staticDirtyAccounts.add(p.id);
    this.sendToPlayer(p.id, { type: 'force_sync', worldId: 'backrooms_l0', x: p.x, y: p.y });
  }

  private leaveBackroomsLevel0(p: OnlinePlayer, now: number, viaExit: boolean) {
    const distanceChunks = Math.max(1, Math.round(Math.hypot(p.x - BR_SPAWN.x, p.y - BR_SPAWN.y) / BR_CHUNK_PX));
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
    const stAc = this.acState.get(p.id);
    if (stAc) {
      stAc.lastMoveX = p.x;
      stAc.lastMoveY = p.y;
      stAc.lastMoveAt = now;
      stAc.lastMoveWorld = 'sect';
    }

    if (viaExit) {
      const alreadyEscaped = (p.claimedAchievements || []).includes('backrooms_escapee');
      const lastRew = this.backroomsLastRewardAt.get(p.id) || 0;
      const rewardReady = !alreadyEscaped || now - lastRew >= 300_000;
      let stones = 0;
      let jade = 0;
      if (rewardReady) {
        this.backroomsLastRewardAt.set(p.id, now);
        stones = alreadyEscaped ? 45_000 : 350_000;
        jade = alreadyEscaped ? 60 : 450;
        p.spiritStones += stones;
        p.immortalJade += jade;
        p.inventory['hanh_nhan_thuy'] = (p.inventory['hanh_nhan_thuy'] || 0) + (alreadyEscaped ? 1 : 3);
      }
      if (!alreadyEscaped) {
        p.claimedAchievements = [...(p.claimedAchievements || []), 'backrooms_escapee'];
        p.titleId = 'backrooms_escapee';
      }
      this.staticDirtyAccounts.add(p.id);
      this.persistPlayer(p);
      this.sendToPlayer(p.id, {
        type: 'backrooms_escaped',
        spiritStones: stones,
        immortalJade: jade,
        titleName: 'Kẻ Thoát Khỏi Level 0',
        distanceChunks,
      });
    } else {
      this.staticDirtyAccounts.add(p.id);
      this.sendToPlayer(p.id, { type: 'toast', text: 'Đã rời khỏi The Backrooms · Level 0 trở về Sơn Môn.', tone: 'info' });
    }
    this.sendToPlayer(p.id, { type: 'force_sync', worldId: 'sect', x: p.x, y: p.y });
    this.broadcastMove(p);
  }

  private applyUnknownActions(actions: ReturnType<typeof stepUnknownEngine>, now: number, instId?: string) {
    for (const act of actions) {
      if (act.type === 'vfx') {
        this.pendingVfx.push({
          id: crypto.randomUUID(),
          worldId: 'glitch',
          ownerId: instId,
          kind: (act.vfxKind || 'unknown_slash') as any,
          x: act.x || GLITCH_BOSS_SPAWN.x,
          y: act.y || GLITCH_BOSS_SPAWN.y,
          tx: act.tx,
          ty: act.ty,
          radius: act.radius || 110,
          color: act.color || '#c87cff',
          durationMs: act.durationMs,
        });
      } else if (act.type === 'text') {
        this.pendingTexts.push({
          id: crypto.randomUUID(),
          worldId: 'glitch',
          ownerId: instId,
          x: act.x || GLITCH_BOSS_SPAWN.x,
          y: act.y || GLITCH_BOSS_SPAWN.y,
          text: act.label || 'ERR',
          color: act.color || '#e85cff',
          kind: 'system',
        });
      } else if (act.type === 'chat_glitch') {
        if (instId) {
          this.sendGlitchOnlyChat(instId, zalgoify('Unknown', 1), act.label || 'wanna play smth?');
        }
      } else if (act.type === 'dodge_reward' && act.targetId) {
        const tgt = this.players.get(act.targetId);
        if (tgt && tgt.worldId === 'glitch') {
          tgt.counterBuffUntil = now + 4500;
          tgt.perfectDodges = (tgt.perfectDodges || 0) + 1;
          tgt.mp = Math.min(tgt.maxMp, tgt.mp + Math.round(tgt.maxMp * 0.2));
          this.pendingTexts.push({ id: crypto.randomUUID(), worldId: 'glitch', x: tgt.x, y: tgt.y - 54, text: '✨ NÉ LỖI! +35% PHẢN KÍCH', color: '#72ffe0', kind: 'system' });
        }
      } else if (act.type === 'damage_player' && act.targetId && act.damage) {
        const tgt = this.players.get(act.targetId);
        if (!tgt || tgt.worldId !== 'glitch' || tgt.godMode) continue;
        // 1100ms hit i-frame prevents overlapping skills from bursting players down unfairly!
        if ((tgt.glitchHitIFrameUntil || 0) > now) continue;
        tgt.glitchHitIFrameUntil = now + 1100;
        let dmg = act.damage;
        if (tgt.shieldUntil > now) dmg = Math.round(dmg * 0.45);
        if (tgt.tribulationBuffUntil > now) dmg = Math.round(dmg * 0.72);
        dmg = Math.max(25, dmg);
        tgt.hp = Math.max(0, tgt.hp - dmg);
        if (act.stunMs && act.stunMs > 0) tgt.stunnedUntil = Math.max(tgt.stunnedUntil || 0, now + act.stunMs);
        this.pendingTexts.push({
          id: crypto.randomUUID(),
          worldId: 'glitch',
          x: tgt.x,
          y: tgt.y - 44,
          text: act.label || `-${dmg} ERR`,
          color: '#ff3888',
          kind: 'crit',
        });
        if (tgt.hp <= 0) {
          this.leaveGlitchWorld(tgt, now, 'defeat');
        }
      } else if (act.type === 'admin_hack_player' && act.targetId && act.hackKind) {
        const tgt = this.players.get(act.targetId);
        if (!tgt || tgt.worldId !== 'glitch') continue;
        const dur = act.hackDurationMs || 6500;
        const cmdTxt = act.commandText || `/${act.hackKind}`;
        if (act.hackKind === 'corrupt_ui') {
          tgt.uiCorruptUntil = Math.max(tgt.uiCorruptUntil || 0, now + dur);
          this.pendingTexts.push({ id: crypto.randomUUID(), worldId: 'glitch', ownerId: instId, x: tgt.x, y: tgt.y - 56, text: `> ${cmdTxt} [UI TAN CHẢY!]`, color: '#ff2e88', kind: 'crit' });
        } else if (act.hackKind === 'fake_error') {
          tgt.fakeErrorUntil = Math.max(tgt.fakeErrorUntil || 0, now + dur);
          tgt.uiCorruptUntil = Math.max(tgt.uiCorruptUntil || 0, now + Math.round(dur * 0.65));
          this.pendingTexts.push({ id: crypto.randomUUID(), worldId: 'glitch', ownerId: instId, x: tgt.x, y: tgt.y - 56, text: `> ${cmdTxt} [CỬA SỔ LỖI!]`, color: '#ff48b0', kind: 'crit' });
        } else if (act.hackKind === 'cd_lock') {
          tgt.cdHackUntil = Math.max(tgt.cdHackUntil || 0, now + dur);
          for (const slot of ['s1', 's2', 's3', 's4']) {
            tgt.cooldowns[slot] = Math.max(tgt.cooldowns[slot] || now, now) + 2500;
          }
          this.pendingTexts.push({ id: crypto.randomUUID(), worldId: 'glitch', x: tgt.x, y: tgt.y - 56, text: `> ${cmdTxt} [HỒI CHIÊU +2.5s!]`, color: '#c084fc', kind: 'crit' });
        } else if (act.hackKind === 'ban_skill' && act.hackSlot) {
          tgt.jammedSkillSlot = act.hackSlot;
          tgt.jammedSkillUntil = now + dur;
          this.pendingTexts.push({ id: crypto.randomUUID(), worldId: 'glitch', x: tgt.x, y: tgt.y - 56, text: `> ${cmdTxt} [KHÓA CHIÊU!]`, color: '#ff3888', kind: 'crit' });
        } else if (act.hackKind === 'tp_swap') {
          tgt.uiCorruptUntil = Math.max(tgt.uiCorruptUntil || 0, now + 7200);
          this.pendingTexts.push({ id: crypto.randomUUID(), worldId: 'glitch', ownerId: instId, x: tgt.x, y: tgt.y - 56, text: `> ${cmdTxt} [NHIỄU MÀN HÌNH!]`, color: '#e879f9', kind: 'crit' });
        } else if (act.hackKind === 'slow') {
          if (!tgt.godMode) tgt.stunnedUntil = Math.max(tgt.stunnedUntil || 0, now + 550);
          this.pendingTexts.push({ id: crypto.randomUUID(), worldId: 'glitch', x: tgt.x, y: tgt.y - 56, text: `> ${cmdTxt} [TRỌNG LỰC LỖI!]`, color: '#ff52a8', kind: 'crit' });
        } else if (act.hackKind === 'drain_mp') {
          if (!tgt.godMode) tgt.mp = Math.max(0, Math.round(tgt.mp - tgt.maxMp * 0.25));
          this.pendingTexts.push({ id: crypto.randomUUID(), worldId: 'glitch', x: tgt.x, y: tgt.y - 56, text: `> ${cmdTxt} [-25% LINH LỰC!]`, color: '#38bdf8', kind: 'crit' });
        }
      } else if (act.type === 'kick_player' && act.targetId) {
        const tgt = this.players.get(act.targetId);
        if (!tgt || tgt.worldId !== 'glitch') continue;
        const cmd = `/kick @${tgt.username || tgt.name} :: DENIED`;
        this.pendingTexts.push({ id: crypto.randomUUID(), worldId: 'glitch', ownerId: instId, x: tgt.x, y: tgt.y - 56, text: `> ${cmd}`, color: '#ff2e88', kind: 'crit' });
      }
    }
  }

  private getSs2RoomPlayers(instId: string): OnlinePlayer[] {
    const out: OnlinePlayer[] = [];
    for (const pl of this.players.values()) {
      if (pl.worldId === 'ss2' && (pl.glitchInstId || pl.id) === instId) out.push(pl);
    }
    return out;
  }

  private findOpenSs2Room(excludePlayerId: string): { instId: string; host: OnlinePlayer; boss: WorldEntityState; brain: TamNguyetBrain } | null {
    for (const boss of this.entities) {
      if (boss.worldId !== 'ss2' || boss.kind !== 'tam_nguyet_boss' || boss.hp <= 0 || !boss.ownerId) continue;
      const instId = boss.ownerId;
      const brain = this.tamNguyetBrains.get(instId);
      if (!brain || brain.resolvedDialogues.includes('alchemist')) continue;
      const members = this.getSs2RoomPlayers(instId).filter((pl) => pl.id !== excludePlayerId);
      if (members.length === 1) {
        return { instId, host: members[0], boss, brain };
      }
    }
    return null;
  }

  private spawnTamNguyetBoss(
    p: OnlinePlayer,
    now: number,
    instId: string = p.id,
    savedHp?: number,
    savedMaxHp?: number,
    savedPhase: 1 | 2 | 3 = 1,
    savedFreed: TamNguyetNpcId[] = []
  ) {
    this.entities = this.entities.filter((e) => !(e.worldId === 'ss2' && e.ownerId === instId));
    const maxHp = savedMaxHp
      ? Math.max(100_000, savedMaxHp)
      : computeTamNguyetMaxHp(p.combatPower, this.getEffectiveAtk(p));
    const hp = savedHp ? Math.max(1, Math.min(maxHp, savedHp)) : maxHp;
    const brain = createTamNguyetBrain(now, p.combatPower);
    brain.phase = savedPhase;
    if (savedPhase >= 2) brain.phase2EnteredAt = now;
    brain.freedNpcs = [...savedFreed];
    brain.resolvedDialogues = [...savedFreed];
    this.tamNguyetBrains.set(instId, brain);
    this.tamNguyetLastStepAt.set(instId, now);
    this.entities.push({
      id: `tam_nguyet_boss_${instId}`,
      worldId: 'ss2',
      ownerId: instId,
      kind: 'tam_nguyet_boss',
      name: 'Dị Hợp Thể · Tam Nguyệt',
      zoneId: 'ss2-arena',
      x: SS2_BOSS_SPAWN.x,
      y: SS2_BOSS_SPAWN.y,
      vx: 0,
      vy: 0,
      hp,
      maxHp,
      respawnAt: 0,
      hitFlashUntil: 0,
      aggro: true,
      tamNguyetAnim: savedPhase === 3 ? 'phase3_eye' : savedPhase === 2 ? 'phase2_torn' : 'phase1_idle',
      tamNguyetPhase: savedPhase,
      tamNguyetLastBreath: false,
      tamNguyetLaser: null,
      tamNguyetSafeZone: null,
      tamNguyetFakePotions: [],
      freedNpcs: [...savedFreed],
      kernelCmd: null,
    });
  }

  private cleanupOldSs2RoomIfEmpty(leavingPlayer: OnlinePlayer) {
    const oldInst = leavingPlayer.glitchInstId || leavingPlayer.id;
    leavingPlayer.uiCorruptUntil = 0;
    leavingPlayer.fakeErrorUntil = 0;
    leavingPlayer.cdHackUntil = 0;
    leavingPlayer.jammedSkillSlot = null;
    leavingPlayer.jammedSkillUntil = 0;
    leavingPlayer.controlsInvertedUntil = 0;
    leavingPlayer.healLockedUntil = 0;
    const stillHere = this.getSs2RoomPlayers(oldInst).filter((pl) => pl.id !== leavingPlayer.id);
    if (stillHere.length === 0) {
      this.tamNguyetBrains.delete(oldInst);
      this.tamNguyetLastStepAt.delete(oldInst);
      this.entities = this.entities.filter((e) => !(e.worldId === 'ss2' && e.ownerId === oldInst));
    }
  }

  private joinExistingSs2Instance(joiner: OnlinePlayer, instId: string, host: OnlinePlayer, now: number) {
    if (joiner.worldId === 'trial') this.clearPlayerTrialBoss(joiner.id);
    if (joiner.worldId === 'ss2' && (joiner.glitchInstId || joiner.id) !== instId) {
      this.cleanupOldSs2RoomIfEmpty(joiner);
    }
    this.ss2ReconnectCache.delete(joiner.id);
    const pos = clampToSs2Arena(host.x + 64, host.y);
    joiner.worldId = 'ss2';
    joiner.glitchInstId = instId;
    joiner.x = pos.x;
    joiner.y = pos.y;
    joiner.vx = 0;
    joiner.vy = 0;
    joiner.facing = 'up';
    joiner.flying = false;
    joiner.meditating = false;
    joiner.hp = joiner.maxHp;
    joiner.mp = joiner.maxMp;
    joiner.controlsInvertedUntil = 0;
    joiner.healLockedUntil = 0;
    joiner.lastTeleportAt = now;
    joiner.moveSeq += 1;

    let boss = this.entities.find((e) => e.worldId === 'ss2' && e.kind === 'tam_nguyet_boss' && e.ownerId === instId);
    if (!boss) {
      this.spawnTamNguyetBoss(host, now, instId);
      boss = this.entities.find((e) => e.worldId === 'ss2' && e.kind === 'tam_nguyet_boss' && e.ownerId === instId);
    }
    const brain = this.tamNguyetBrains.get(instId);
    if (boss && brain && !brain.coopScaled && this.getSs2RoomPlayers(instId).length >= 2) {
      brain.coopScaled = true;
      const addHp = Math.round(boss.maxHp * 0.45);
      boss.maxHp += addHp;
      boss.hp = Math.min(boss.maxHp, boss.hp + addHp);
    }
    this.sendToPlayer(joiner.id, { type: 'force_sync', worldId: 'ss2', x: joiner.x, y: joiner.y });
    if (brain?.pendingDialogueNpc) {
      this.sendToPlayer(joiner.id, { type: 'ss2_phase_dialogue', npc: brain.pendingDialogueNpc });
    }
    this.broadcastMove(joiner);
    this.flushWorldTick();
    this.scheduleNextAlarm(now, true).catch(() => {});
  }

  private enterSs2World(p: OnlinePlayer, now: number, bypassLock = false) {
    if (!bypassLock && p.role !== 'admin') {
      if (!this.ss2GlobalUnlocked) {
        this.sendToPlayer(p.id, {
          type: 'toast',
          text: '🔒 Bí Cảnh SS2 [Dị Hợp Thể · Tam Nguyệt] hiện đang khóa riêng cho Đạo Tổ Admin — hãy chờ Admin mở khóa toàn server!',
          tone: 'error',
        });
        return;
      }
      if ((p.inventory['chia_khoa_ss2'] || 0) <= 0 || p.titleId !== 'paradox_eraser') {
        this.sendToPlayer(p.id, {
          type: 'toast',
          text: '🔑 Cần giữ [Chìa Khóa SS2] trong túi và đang đeo danh hiệu [Kẻ Xóa Sổ Nghịch Lí] để bước vào Vết Nứt Tam Nguyệt!',
          tone: 'error',
        });
        return;
      }
    }
    this.clearPlayerTrialBoss(p.id);
    this.ss2ReconnectCache.delete(p.id);
    const openRoom = this.findOpenSs2Room(p.id);
    p.worldId = 'ss2';
    p.glitchInstId = openRoom ? openRoom.instId : p.id;
    p.x = openRoom ? SS2_SPAWN.x + 84 : SS2_SPAWN.x;
    p.y = SS2_SPAWN.y;
    p.vx = 0;
    p.vy = 0;
    p.facing = 'up';
    p.flying = false;
    p.meditating = false;
    p.hp = p.maxHp;
    p.mp = p.maxMp;
    p.controlsInvertedUntil = 0;
    p.healLockedUntil = 0;
    p.lastTeleportAt = now;
    p.moveSeq += 1;
    if (openRoom) {
      if (!openRoom.brain.coopScaled) {
        openRoom.brain.coopScaled = true;
        const addHp = Math.round(openRoom.boss.maxHp * 0.45);
        openRoom.boss.maxHp += addHp;
        openRoom.boss.hp = Math.min(openRoom.boss.maxHp, openRoom.boss.hp + addHp);
      }
      this.sendToPlayer(p.id, { type: 'force_sync', worldId: 'ss2', x: p.x, y: p.y });
      this.sendToPlayer(p.id, {
        type: 'toast',
        text: `🤝 Đã vào chung phòng [Huyết Nguyệt Chi Giới] hỗ trợ ${openRoom.host.name} đánh [Tam Nguyệt] (CO-OP 2/2)!`,
        tone: 'gold',
      });
      this.sendToPlayer(openRoom.host.id, {
        type: 'toast',
        text: `🤝 Đạo hữu ${p.name} đã bước vào hợp lực đánh [Tam Nguyệt] cùng bạn (CO-OP 2/2)!`,
        tone: 'gold',
      });
      if (openRoom.brain.pendingDialogueNpc) {
        this.sendToPlayer(p.id, { type: 'ss2_phase_dialogue', npc: openRoom.brain.pendingDialogueNpc });
      }
    } else {
      this.spawnTamNguyetBoss(p, now, p.id);
      this.sendToPlayer(p.id, { type: 'force_sync', worldId: 'ss2', x: p.x, y: p.y });
      this.sendToPlayer(p.id, {
        type: 'toast',
        text: '🌑 Bước vào [Huyết Nguyệt Chi Giới] (1/2) — Một đạo hữu khác có thể vào cùng đánh [Tam Nguyệt]!',
        tone: 'gold',
      });
    }
    this.scheduleNextAlarm(now, true).catch(() => {});
  }

  private leaveSs2World(p: OnlinePlayer, now: number, reason: 'retreat' | 'defeat' | 'victory') {
    const instId = p.glitchInstId || p.id;
    this.ss2ReconnectCache.delete(p.id);
    p.worldId = 'sect';
    p.glitchInstId = undefined;
    p.x = 1920;
    p.y = 1270;
    p.vx = 0;
    p.vy = 0;
    p.facing = 'down';
    p.flying = false;
    p.uiCorruptUntil = 0;
    p.fakeErrorUntil = 0;
    p.cdHackUntil = 0;
    p.jammedSkillSlot = null;
    p.jammedSkillUntil = 0;
    p.controlsInvertedUntil = 0;
    p.healLockedUntil = 0;
    p.hp = p.maxHp;
    p.mp = p.maxMp;
    p.lastTeleportAt = now;
    p.moveSeq += 1;
    const remaining = this.getSs2RoomPlayers(instId);
    if (remaining.length === 0 || reason === 'victory') {
      this.tamNguyetBrains.delete(instId);
      this.tamNguyetLastStepAt.delete(instId);
      this.entities = this.entities.filter((e) => !(e.worldId === 'ss2' && e.ownerId === instId));
    } else if (reason === 'defeat') {
      for (const rp of remaining) {
        this.sendToPlayer(rp.id, {
          type: 'toast',
          text: `⚠ Đồng đội ${p.name} đã bị Tam Nguyệt đánh gục! Hãy tiếp tục trụ vững để hạ gục boss!`,
          tone: 'error',
        });
      }
    }
    this.persistPlayer(p);
    this.sendToPlayer(p.id, { type: 'force_sync', worldId: 'sect', x: p.x, y: p.y });
    if (reason === 'defeat') {
      this.sendToPlayer(p.id, {
        type: 'toast',
        text: '🩸 Bạn bị [Dị Hợp Thể · Tam Nguyệt] nuốt chửng! Chìa Khóa SS2 vẫn được giữ nguyên — hãy mua thêm Bất Tử Thần Thủy rồi quay lại!',
        tone: 'error',
      });
    }
  }

  private handleSs2DialogueChoice(p: OnlinePlayer, npc: TamNguyetNpcId, choiceId: string, now: number) {
    const instId = p.glitchInstId || p.id;
    const brain = this.tamNguyetBrains.get(instId);
    const boss = this.entities.find((e) => e.worldId === 'ss2' && e.kind === 'tam_nguyet_boss' && e.ownerId === instId);
    if (!brain || !boss) return;
    if (brain.pendingDialogueNpc !== npc) return;
    const roomPlayers = this.getSs2RoomPlayers(instId);
    const def = TAM_NGUYET_RESCUE_DIALOGUES[npc];
    const isCorrect = choiceId === def.correctChoiceId;
    brain.pendingDialogueNpc = null;
    if (!brain.resolvedDialogues.includes(npc)) brain.resolvedDialogues.push(npc);
    if (!brain.freedNpcs.includes(npc)) brain.freedNpcs.push(npc);

    if (npc === 'elder') {
      brain.phase = 2;
      brain.phase2EnteredAt = now;
      boss.tamNguyetPhase = 2;
      boss.tamNguyetAnim = 'phase2_torn';
      boss.freedNpcs = [...brain.freedNpcs];
      if (isCorrect) {
        boss.hp = Math.max(1, Math.round(boss.hp - boss.maxHp * 0.06));
        this.pendingVfx.push({ id: crypto.randomUUID(), worldId: 'ss2', ownerId: instId, kind: 'dotpha', x: boss.x + 60, y: boss.y - 40 });
        this.pendingTexts.push({ id: crypto.randomUUID(), worldId: 'ss2', ownerId: instId, x: boss.x, y: boss.y - 110, text: '✨ TRƯỞNG LÃO ĐƯỢC GIẢI THOÁT!!', color: '#f5c451', kind: 'system' });
        for (const rp of roomPlayers) {
          rp.hp = Math.min(rp.maxHp, rp.hp + Math.round(rp.maxHp * 0.25));
          this.sendToPlayer(rp.id, { type: 'toast', text: `[${p.name}] ${def.rescueSuccessText}`, tone: 'gold' });
        }
      } else {
        boss.hp = Math.min(boss.maxHp, Math.round(boss.hp + boss.maxHp * 0.03));
        for (const rp of roomPlayers) {
          if (!rp.godMode) rp.hp = Math.max(1, Math.round(rp.hp - Math.min(6_500_000, rp.maxHp * 0.1)));
          rp.uiCorruptUntil = Math.max(rp.uiCorruptUntil || 0, now + 4500);
          this.sendToPlayer(rp.id, { type: 'toast', text: `[${p.name}] ${def.trapFailText}`, tone: 'error' });
        }
      }
      return;
    }

    if (npc === 'merchant') {
      brain.phase = 3;
      boss.tamNguyetPhase = 3;
      boss.tamNguyetAnim = 'phase3_eye';
      boss.freedNpcs = [...brain.freedNpcs];
      if (isCorrect) {
        boss.hp = Math.max(1, Math.round(boss.hp - boss.maxHp * 0.06));
        this.pendingVfx.push({ id: crypto.randomUUID(), worldId: 'ss2', ownerId: instId, kind: 'dotpha', x: boss.x - 60, y: boss.y - 40 });
        this.pendingTexts.push({ id: crypto.randomUUID(), worldId: 'ss2', ownerId: instId, x: boss.x, y: boss.y - 110, text: '✨ CHƯỞNG QUỸ ĐƯỢC GIẢI THOÁT!!', color: '#38bdf8', kind: 'system' });
        for (const rp of roomPlayers) {
          rp.hp = Math.min(rp.maxHp, rp.hp + Math.round(rp.maxHp * 0.3));
          rp.mp = Math.min(rp.maxMp, rp.mp + Math.round(rp.maxMp * 0.35));
          this.sendToPlayer(rp.id, { type: 'toast', text: `[${p.name}] ${def.rescueSuccessText}`, tone: 'gold' });
        }
      } else {
        boss.hp = Math.min(boss.maxHp, Math.round(boss.hp + boss.maxHp * 0.03));
        for (const rp of roomPlayers) {
          if (!rp.godMode) rp.hp = Math.max(1, Math.round(rp.hp - Math.min(7_000_000, rp.maxHp * 0.12)));
          rp.controlsInvertedUntil = now + 3500;
          this.sendToPlayer(rp.id, { type: 'toast', text: `[${p.name}] ${def.trapFailText}`, tone: 'error' });
        }
      }
      return;
    }

    // Final Phase 3 Liberation (Đan Sư Thanh Huyền) -> VICTORY & SS2 REWARDS FOR ALL CO-OP PLAYERS!
    const winners = roomPlayers.length > 0 ? roomPlayers : [p];
    const winnerNames = winners.map((rp) => rp.name).join(' & ');
    for (const rp of winners) {
      rp.spiritStones += SS2_CLEAR_STONES;
      rp.immortalJade += SS2_CLEAR_JADE;
      rp.beastsKilled += 1;
      rp.inventory['manh_ky_uc_tam_vi'] = (rp.inventory['manh_ky_uc_tam_vi'] || 0) + 1;
      rp.inventory['vat_pham_an_ss2'] = (rp.inventory['vat_pham_an_ss2'] || 0) + 1;
      if (!rp.claimedAchievements) rp.claimedAchievements = [];
      if (!rp.claimedAchievements.includes('tam_nguyet_slayer')) rp.claimedAchievements.push('tam_nguyet_slayer');
      if (!rp.claimedAchievements.includes('witnessed_architect')) rp.claimedAchievements.push('witnessed_architect');
      rp.titleId = 'tam_nguyet_slayer';
      this.grantExp(rp, 950_000, now);
      this.sendToPlayer(rp.id, {
        type: 'toast',
        text: isCorrect ? def.rescueSuccessText : def.trapFailText,
        tone: 'gold',
      });
      this.sendToPlayer(rp.id, {
        type: 'ss2_victory',
        spiritStones: SS2_CLEAR_STONES,
        immortalJade: SS2_CLEAR_JADE,
        titleName: 'Kẻ Phá Xiềng Tam Nguyệt',
        architectWarning: `> [THE_ARCHITECT]: "Ấn tượng đấy, @${rp.username || rp.name}. Ta đã ghi mã linh hồn ngươi vào hàng đợi. Hẹn gặp tại Tầng Mã Gốc (SS3)..."`,
      });
    }
    this.pushChat(
      'system',
      'sys',
      'Huyết Nguyệt SS2',
      'TAM NGUYỆT',
      '#ff245b',
      `🌕 ${winnerNames} đã hợp lực giải cứu cả 3 NPC và đánh bại Boss Ẩn SS2 [Dị Hợp Thể · Tam Nguyệt], nhận danh hiệu [Kẻ Phá Xiềng Tam Nguyệt] + Mảnh Ký Ức (Tam Vị) & Vật Phẩm Ẩn (?)!`
    );
    this.broadcast({ type: 'leaderboard_update', leaderboard: this.getLeaderboard() });
    for (const rp of winners) {
      this.leaveSs2World(rp, now, 'victory');
    }
  }

  private applyTamNguyetActions(actions: TamNguyetAction[], roomPlayers: OnlinePlayer[], instId: string, now: number) {
    for (const act of actions) {
      if (act.type === 'whisper_text') {
        this.pendingTexts.push({
          id: crypto.randomUUID(),
          worldId: 'ss2',
          ownerId: instId,
          x: act.x,
          y: act.y,
          text: act.text,
          color: act.color,
          kind: 'system',
        });
      } else if (act.type === 'vfx_only') {
        this.pendingVfx.push({
          id: crypto.randomUUID(),
          worldId: 'ss2',
          ownerId: instId,
          kind: act.vfxKind,
          x: act.x,
          y: act.y,
          tx: act.tx,
          ty: act.ty,
          radius: act.radius,
          color: act.color,
        });
        if (act.label) {
          this.pendingTexts.push({
            id: crypto.randomUUID(),
            worldId: 'ss2',
            ownerId: instId,
            x: act.x,
            y: act.y - 68,
            text: act.label,
            color: act.color,
            kind: 'system',
          });
        }
      } else if (act.type === 'kernel_cmd_execute') {
        const tgt = roomPlayers.find((rp) => rp.id === act.targetId) || roomPlayers[0];
        if (!tgt || tgt.worldId !== 'ss2') continue;
        this.sendToPlayer(tgt.id, {
          type: 'ss2_kernel_cmd',
          commandText: act.commandText,
          kind: act.kind,
          terminalLines: act.terminalLines,
          durationMs: act.durationMs,
        });
        tgt.uiCorruptUntil = Math.max(tgt.uiCorruptUntil || 0, now + act.durationMs);
        if (act.kind === 'hud_mem_spoof') {
          tgt.fakeErrorUntil = Math.max(tgt.fakeErrorUntil || 0, now + act.durationMs);
        } else if (act.kind === 'skill_tendril_lock') {
          const slots: ('s1' | 's2' | 's3' | 's4')[] = ['s1', 's2', 's3', 's4'];
          tgt.jammedSkillSlot = slots[Math.floor(Math.random() * slots.length)];
          tgt.jammedSkillUntil = now + act.durationMs;
          tgt.cdHackUntil = Math.max(tgt.cdHackUntil || 0, now + act.durationMs);
        } else if (act.kind === 'invert_controls') {
          tgt.controlsInvertedUntil = now + act.durationMs;
        } else if (act.kind === 'market_blood_tax' && act.drainMpPct && !tgt.godMode) {
          tgt.mp = Math.max(0, Math.round(tgt.mp - tgt.maxMp * act.drainMpPct));
        } else if (act.kind === 'sutra_gravity') {
          tgt.cdHackUntil = Math.max(tgt.cdHackUntil || 0, now + act.durationMs);
        }
      } else if (act.type === 'trigger_fake_brick') {
        for (const rp of roomPlayers) {
          if (rp.worldId === 'ss2') {
            this.sendToPlayer(rp.id, {
              type: 'ss2_fake_brick',
              commandText: act.commandText,
            });
          }
        }
      } else if (act.type === 'damage_player') {
        const p = roomPlayers.find((rp) => rp.id === act.targetId);
        if (!p || p.worldId !== 'ss2') continue;
        if (act.pullStrength && !p.godMode) {
          const dx = act.x - p.x;
          const dy = act.y - p.y;
          const d = Math.max(1, Math.hypot(dx, dy));
          const pulled = clampToSs2Arena(p.x + (dx / d) * act.pullStrength, p.y + (dy / d) * act.pullStrength);
          p.x = pulled.x;
          p.y = pulled.y;
          p.moveSeq += 1;
          this.sendToPlayer(p.id, { type: 'force_sync', worldId: 'ss2', x: p.x, y: p.y });
        }
        if (act.lockHealMs && !p.godMode) {
          p.healLockedUntil = Math.max(p.healLockedUntil || 0, now + act.lockHealMs);
        }
        if (p.godMode) continue;
        if ((p.glitchHitIFrameUntil || 0) > now && !act.pullStrength && !act.lockHealMs) continue;
        if (!act.pullStrength && !act.lockHealMs) p.glitchHitIFrameUntil = now + 720;
        let finalDmg = act.damage;
        if (p.shieldUntil > now) finalDmg = Math.round(finalDmg * (act.pierceShield ? 0.78 : 0.55));
        p.hp = Math.max(0, p.hp - finalDmg);
        if (act.lifestealPct) {
          const bossEnt = this.entities.find((e) => e.worldId === 'ss2' && e.kind === 'tam_nguyet_boss' && e.ownerId === instId);
          if (bossEnt && bossEnt.hp > 0) {
            bossEnt.hp = Math.min(bossEnt.maxHp, bossEnt.hp + Math.round(bossEnt.maxHp * act.lifestealPct));
          }
        }
        this.pendingVfx.push({
          id: crypto.randomUUID(),
          worldId: 'ss2',
          ownerId: instId,
          kind: act.vfxKind,
          x: act.x,
          y: act.y,
          tx: act.tx,
          ty: act.ty,
          radius: act.radius,
          color: act.color,
        });
        this.pendingTexts.push({
          id: crypto.randomUUID(),
          worldId: 'ss2',
          ownerId: instId,
          x: p.x,
          y: p.y - 38,
          text: `-${finalDmg} ${act.tag}`,
          color: act.color,
          kind: 'crit',
        });
        if (p.hp <= 0) {
          this.leaveSs2World(p, now, 'defeat');
        }
      }
    }
  }

  private flushWorldTick() {
    if (this.players.size > 0) {
      const vfx = this.pendingVfx.splice(0);
      const floatingTexts = this.pendingTexts.splice(0);
      const sectPlayers = this.getPublicPlayers('sect');
      const pvpPlayers = this.getPublicPlayers('pvp');
      const sectPlayersLite = Array.from(this.players.values())
        .filter((sp) => sp.worldId === 'sect')
        .map((sp) => this.toPublic(sp, true));
      const pvpPlayersLite = Array.from(this.players.values())
        .filter((sp) => sp.worldId === 'pvp')
        .map((sp) => this.toPublic(sp, true));
      const glitchPlayers = this.getPublicPlayers('glitch');
      const sectEnts = this.entities.filter((e) => e.worldId === 'sect');
      const pvpEnts = this.entities.filter((e) => e.worldId === 'pvp');
      const glitchEnts = this.entities.filter((e) => e.worldId === 'glitch');
      for (const p of this.players.values()) {
        const isTrial = p.worldId === 'trial';
        const isGlitch = p.worldId === 'glitch';
        const isSs2 = p.worldId === 'ss2';
        const isBackrooms = p.worldId === 'backrooms_l0';
        const isSea = isSeaWorld(p.worldId);
        const gInst = p.glitchInstId || p.id;
        const needFullStatic = this.staticDirtyAccounts.delete(p.id);
        const pVfx = vfx.filter((v) => {
          if (v.worldId && v.worldId !== p.worldId) return false;
          if ((isTrial || isBackrooms) && v.ownerId && v.ownerId !== p.id) return false;
          if ((isGlitch || isSs2) && v.ownerId && v.ownerId !== gInst) return false;
          const d1 = Math.hypot(v.x - p.x, v.y - p.y);
          const d2 = v.tx !== undefined && v.ty !== undefined ? Math.hypot(v.tx - p.x, v.ty - p.y) : d1;
          return Math.min(d1, d2) <= 1150;
        });
        const pTexts = floatingTexts.filter((t) => {
          if (t.worldId && t.worldId !== p.worldId) return false;
          if ((isTrial || isBackrooms) && t.ownerId && t.ownerId !== p.id) return false;
          if ((isGlitch || isSs2) && t.ownerId && t.ownerId !== gInst) return false;
          return Math.hypot(t.x - p.x, t.y - p.y) <= 1100;
        });
        const sectFilteredEnts = needFullStatic
          ? sectEnts
          : sectEnts.filter(
              (e) =>
                e.kind === 'elder' ||
                e.kind === 'alchemist' ||
                e.kind === 'merchant' ||
                e.kind === 'world_boss' ||
                e.hp < e.maxHp ||
                Math.hypot(e.x - p.x, e.y - p.y) <= 1650
            );
        this.sendToPlayer(p.id, {
          type: 'tick',
          lite: !needFullStatic,
          self: this.toPrivate(p, !needFullStatic),
          players: isTrial || isBackrooms
            ? [this.toPublic(p, !needFullStatic)]
            : isSea
              ? Array.from(this.players.values())
                  .filter((sp) => sp.worldId === p.worldId)
                  .map((sp) => this.toPublic(sp, !needFullStatic))
              : isSs2
                ? Array.from(this.players.values())
                    .filter((sp) => sp.worldId === 'ss2' && (sp.glitchInstId || sp.id) === gInst)
                    .map((sp) => this.toPublic(sp, !needFullStatic))
                : p.worldId === 'pvp'
                  ? (needFullStatic ? pvpPlayers : pvpPlayersLite)
                  : isGlitch
                    ? glitchPlayers.filter((gp) => (this.players.get(gp.id)?.glitchInstId || gp.id) === gInst)
                    : (needFullStatic ? sectPlayers : sectPlayersLite),
          entities: isBackrooms
            ? []
            : isTrial
            ? this.entities.filter((e) => e.worldId === 'trial' && e.ownerId === p.id)
            : isSea
              ? this.entities.filter((e) => e.worldId === p.worldId)
              : isSs2
                ? this.entities.filter((e) => e.worldId === 'ss2' && e.ownerId === gInst)
                : p.worldId === 'pvp'
                  ? pvpEnts
                  : isGlitch
                    ? glitchEnts.filter((e) => !e.ownerId || e.ownerId === gInst)
                    : sectFilteredEnts,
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

const MIME_BY_EXT: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webp': 'image/webp',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
};

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    if (url.pathname.startsWith('/api/') || url.pathname === '/ws') {
      const stub = env.WORLD_DO.getByName('van-mong-main');
      try {
        return await stub.fetch(request);
      } catch (err) {
        return Response.json({ ok: false, error: String(err) }, { status: 503 });
      }
    }
    const res = await env.ASSETS.fetch(request);
    const extIdx = url.pathname.lastIndexOf('.');
    const ext = extIdx >= 0 ? url.pathname.slice(extIdx).toLowerCase() : '.html';
    const expectedMime = MIME_BY_EXT[ext];
    const currentCt = res.headers.get('Content-Type');
    if (expectedMime && (!currentCt || currentCt === 'application/octet-stream')) {
      const headers = new Headers(res.headers);
      headers.set('Content-Type', expectedMime);
      if (ext === '.html' || url.pathname === '/') headers.set('Cache-Control', 'no-cache');
      return new Response(res.body, { status: res.status, statusText: res.statusText, headers });
    }
    return res;
  },
};
