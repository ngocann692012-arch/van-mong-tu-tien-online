import type { BreakthroughChoice, SkillSlotId, SkinId, TalentId, VfxKind, WeaponId, WorldId } from './gameData.js';
import type { EquipSlotId, EquipmentMap, StatBranch, StatPoints } from './expansion.js';

export type ChatChannel = 'world' | 'sect' | 'party' | 'system';
export type FacingDir = 'down' | 'up' | 'left' | 'right';
export type UserRole = 'player' | 'admin';

export interface PlayerPublicState {
  id: string;
  username?: string;
  name: string;
  role: UserRole;
  skinId: SkinId;
  weaponId: WeaponId;
  weaponLevel: number;
  worldId: WorldId;
  realmId: number;
  level: number;
  exp: number;
  maxExp: number;
  towerFloor: number;
  partnerName?: string | null;
  titleId: string;
  bio: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  facing: FacingDir;
  anim: 'idle' | 'walk' | 'meditate' | 'ngukiem' | 'cast' | 'breakthrough';
  flying: boolean;
  meditating: boolean;
  autoCultivate: boolean;
  godMode: boolean;
  shieldUntil: number;
  hp: number;
  maxHp: number;
  mp: number;
  maxMp: number;
  atk: number;
  critChance: number;
  combatPower: number;
  pvpKills: number;
  beastsKilled: number;
  pillsCrafted: number;
  treasuresOpened: number;
  petId: 'crane' | 'fox' | null;
  sectName: string | null;
  gongfa: Record<string, number>;
  deviationKind?: 'none' | 'injured' | 'tau_hoa' | 'bao_the';
  deviationUntil?: number;
  stunnedUntil?: number;
  dashIframeUntil?: number;
  overdriveUntil?: number;
  moveSeq?: number;
}

export interface MinigameStats {
  fishCaught: number;
  fishSpecies: string[];
  bestTrigramFloor: number;
  perfectPills: number;
  stonesCutToday: number;
  stonesCutDate: string;
  totalStonesCut: number;
  jackpots: number;
  claimedMilestones: string[];
}

export interface WorldEventState {
  id: string;
  kind: 'qi_tide' | 'meteor_shower' | 'wandering_merchant';
  title: string;
  desc: string;
  zoneId?: string;
  startedAt: number;
  endsAt: number;
}

export interface LeaderboardEntry {
  id: string;
  username?: string;
  name: string;
  skinId: SkinId;
  weaponId: WeaponId;
  realmId: number;
  level: number;
  titleId: string;
  combatPower: number;
  pvpKills: number;
  beastsKilled: number;
  wealth: number;
  towerFloor: number;
  sectName: string | null;
  online: boolean;
}

export interface SectLeaderboardEntry {
  id: string;
  name: string;
  leaderName: string;
  memberCount: number;
  totalCombatPower: number;
  avgLevel: number;
}

export interface WorldBossBannerState {
  id: string;
  name: string;
  hp: number;
  maxHp: number;
  x: number;
  y: number;
  topDps: { name: string; username?: string; damage: number }[];
}

export interface AdminBonusStats {
  hp?: number;
  mp?: number;
  atk?: number;
  critPct?: number;
  qiPct?: number;
}

export interface AdminPlayerSummary {
  id: string;
  username: string;
  name: string;
  role: UserRole;
  realmId: number;
  level?: number;
  exp?: number;
  towerFloor?: number;
  weaponId: WeaponId;
  weaponLevel?: number;
  skinId: SkinId;
  spiritStones: number;
  immortalJade: number;
  tuVi?: number;
  maxTuVi?: number;
  maxHp?: number;
  maxMp?: number;
  atk?: number;
  critChance?: number;
  combatPower: number;
  pvpKills: number;
  beastsKilled?: number;
  talents?: TalentId[];
  chaosStacks?: number;
  adminBonus?: AdminBonusStats;
  online: boolean;
  worldId: WorldId;
  x: number;
  y: number;
  banned: boolean;
  permaBanned?: boolean;
  lastIp?: string;
  banReason: string;
  muted: boolean;
  unlockedSkins?: SkinId[];
}

export interface RecoveryRequestSummary {
  id: string;
  hintName: string;
  note: string;
  clientIp: string;
  matchedUsername?: string;
  matchedName?: string;
  status: 'pending' | 'approved' | 'rejected';
  resolvedUsername?: string;
  tempPassword?: string;
  createdAt: number;
}

export interface PlayerPrivateState extends PlayerPublicState {
  tuVi: number;
  maxTuVi: number;
  spiritStones: number;
  immortalJade: number;
  qiPerSec: number;
  qiMultiplier: number;
  doublePillUntil: number;
  tuLinhBuffUntil: number;
  tribulationBuffUntil: number;
  unlockedSkins: SkinId[];
  talents: TalentId[];
  pityEpic: number;
  pityLeg: number;
  chaosStacks: number;
  talentSpeedPct?: number;
  adminBonus?: AdminBonusStats;
  inventory: Record<string, number>;
  ownedPets: ('crane' | 'fox')[];
  activeQuestId: string;
  questProgress: number;
  lastCheckinDay: string;
  checkinStreak: number;
  muted: boolean;
  cooldowns: Record<string, number>; // skillId -> timestamp ready
  statPoints?: StatPoints;
  statPointsFree?: number;
  equipment?: EquipmentMap;
  claimedAchievements?: string[];
  perfectDodges?: number;
  partnerId?: string | null;
  partnerRequestFrom?: { id: string; name: string; username?: string } | null;
  activeTowerFloor?: number;
  worldBoss?: WorldBossBannerState | null;
  uiCorruptUntil?: number;
  fakeErrorUntil?: number;
  cdHackUntil?: number;
  jammedSkillSlot?: SkillSlotId | null;
  jammedSkillUntil?: number;
  controlsInvertedUntil?: number;
  healLockedUntil?: number;
  ss2GlobalUnlocked?: boolean;
  overdriveCharge?: number;
  comboCount?: number;
  minigameStats?: MinigameStats;
  worldEvent?: WorldEventState | null;
  backroomsEscaped?: boolean;
}

export interface WorldEntityState {
  id: string;
  worldId: WorldId;
  kind: 'elder' | 'alchemist' | 'merchant' | 'dummy' | 'demon_beast' | 'herb' | 'pvp_stele' | 'treasure' | 'trial_boss' | 'tower_boss' | 'world_boss' | 'unknown_boss' | 'tam_nguyet_boss' | 'ss2_key_drop';
  name: string;
  zoneId: string;
  x: number;
  y: number;
  vx?: number;
  vy?: number;
  facing?: 'left' | 'right';
  anim?: 'idle' | 'move' | 'attack' | 'unstable' | 'flee';
  hp: number;
  maxHp: number;
  respawnAt: number;
  hitFlashUntil: number;
  bossRealmId?: number;
  towerFloor?: number;
  ownerId?: string;
  aggro?: boolean;
  enraged?: boolean;
  unknownAnim?: 'idle' | 'move' | 'attack' | 'unstable' | 'flee';
  unknownFacing?: 'left' | 'right';
  unknownPhase?: 1 | 2 | 3;
  tamNguyetAnim?: 'phase1_idle' | 'phase1_move' | 'phase2_torn' | 'phase2_devour' | 'phase3_eye' | 'phase3_overdrive';
  tamNguyetPhase?: 1 | 2 | 3;
  tamNguyetLastBreath?: boolean;
  tamNguyetLaser?: { angle: number; activeUntil: number; reversed?: boolean } | null;
  tamNguyetSafeZone?: { x: number; y: number; radius: number; expiresAt: number } | null;
  tamNguyetFakePotions?: { id: string; x: number; y: number; expiresAt: number }[];
  freedNpcs?: ('elder' | 'merchant' | 'alchemist')[];
  kernelCmd?: {
    commandText: string;
    kind: string;
    startedAt: number;
    executeAt: number;
  } | null;
  mockTier?: 0 | 1 | 2 | 3;
  adaptedUntil?: number;
  kickCast?: {
    targetId: string;
    targetName: string;
    commandText: string;
    cmdKind?: 'kick' | 'cd_lock' | 'corrupt_ui' | 'fake_error' | 'ban_skill' | 'tp_swap' | 'slow' | 'drain_mp' | 'flee' | 'clone_split' | 'init_arena';
    startedAt: number;
    executeAt: number;
  } | null;
}

export interface ChatMessage {
  id: string;
  channel: ChatChannel;
  senderId: string;
  senderName: string;
  realmTag: string;
  realmColor: string;
  text: string;
  timestamp: string;
}

export interface MarketListing {
  id: string;
  sellerId: string;
  sellerName: string;
  itemId: string;
  qty: number;
  pricePerUnit: number;
  createdAt: number;
}

export interface SectInfo {
  id: string;
  name: string;
  leaderName: string;
  level: number;
  memberCount: number;
  notice: string;
}

export interface FloatingTextEvent {
  id: string;
  worldId?: WorldId;
  ownerId?: string;
  x: number;
  y: number;
  text: string;
  color: string;
  kind: 'qi' | 'dmg' | 'crit' | 'heal' | 'system';
}

export interface VfxEvent {
  id: string;
  cid?: string;
  worldId?: WorldId;
  ownerId?: string;
  kind: VfxKind;
  skillId?: string;
  casterSkinId?: SkinId;
  x: number;
  y: number;
  tx?: number;
  ty?: number;
  color?: string;
  radius?: number;
  angle?: number;
  durationMs?: number;
}

export interface InkStrokeEvent {
  id: string;
  playerId: string;
  playerName: string;
  worldId: WorldId;
  points: { x: number; y: number }[];
  color: string;
  width: number;
  createdAt: number;
  expiresAt: number;
}

export type GuideActionModal =
  | 'tuluyen'
  | 'congphap'
  | 'luyendan'
  | 'linhthu'
  | 'profile'
  | 'breakthrough'
  | 'map'
  | 'nhiemvu'
  | 'hanhtrang'
  | 'daily'
  | 'tongmon'
  | 'minigames';

export interface AntiCheatLogEntry {
  id: string;
  accountId: string;
  username: string;
  name: string;
  ip: string;
  reason: string;
  severity: 'low' | 'medium' | 'high' | 'warn' | 'kick' | 'ban';
  status?: 'pending' | 'dismissed' | 'kicked' | 'nerfed' | 'banned';
  hits?: number;
  detail: string;
  createdAt: number;
}

export interface GuidePayload {
  mode: 'full' | 'step' | 'custom';
  stepIndex?: number;
  title?: string;
  message?: string;
  actionModal?: GuideActionModal;
  actionLabel?: string;
  senderName?: string;
  forcedByAdmin?: boolean;
}

// Client -> Server WebSocket messages
export type ClientMessage =
  | { type: 'move'; x: number; y: number; vx: number; vy: number; facing: FacingDir; seq?: number }
  | { type: 'change_skin'; skinId: SkinId }
  | { type: 'change_weapon'; weaponId: WeaponId }
  | { type: 'update_profile'; name?: string; titleId?: string; bio?: string }
  | { type: 'claim_daily' }
  | { type: 'send_gift_player'; targetAccountId: string; spiritStones?: number; itemId?: string; qty?: number }
  | { type: 'teleport_world'; target: WorldId }
  | { type: 'get_leaderboard' }
  | { type: 'toggle_fly' }
  | { type: 'toggle_meditate' }
  | { type: 'toggle_auto' }
  | { type: 'basic_attack'; aimAngle?: number; cid?: string }
  | { type: 'cast_skill'; skillId: SkillSlotId | 'hothe' | 'loiphap' | 'danhoi' | 'vankiem'; targetX?: number; targetY?: number; aimAngle?: number; cid?: string }
  | { type: 'draw_ink'; points: { x: number; y: number }[]; color: string; attack?: boolean }
  | { type: 'interact'; entityId: string }
  | { type: 'breakthrough'; choice?: BreakthroughChoice; qteScore?: number; dangerContext?: boolean }
  | { type: 'enter_breakthrough_trial' }
  | { type: 'leave_breakthrough_trial' }
  | { type: 'use_item'; itemId: string }
  | { type: 'craft_pill'; recipeId: string }
  | { type: 'upgrade_gongfa'; gongfaId: string }
  | { type: 'upgrade_weapon' }
  | { type: 'reroll_talents'; lockedIndices: number[] }
  | { type: 'buy_pet'; petId: 'crane' | 'fox' }
  | { type: 'equip_pet'; petId: 'crane' | 'fox' | null }
  | { type: 'claim_quest' }
  | { type: 'activate_tulinh_buff' }
  | { type: 'chat'; channel: ChatChannel; text: string }
  | { type: 'sect_create'; name: string }
  | { type: 'sect_join'; sectId: string }
  | { type: 'market_list'; itemId: string; qty: number; pricePerUnit: number }
  | { type: 'market_buy'; listingId: string }
  | { type: 'market_cancel'; listingId: string }
  // Admin privileges
  | { type: 'admin_get_accounts' }
  | { type: 'admin_gift'; targetAccountId: string; itemId?: string; qty?: number; spiritStones?: number; immortalJade?: number; tuVi?: number }
  | { type: 'admin_set_realm'; targetAccountId: string; realmId: number }
  | { type: 'admin_broadcast'; text: string }
  | { type: 'admin_rain_gifts'; spiritStones: number; immortalJade: number; itemId?: string; qty?: number }
  | { type: 'admin_toggle_godmode' }
  | { type: 'admin_teleport'; worldId?: WorldId; x?: number; y?: number; targetPlayerId?: string }
  | { type: 'admin_teleport_player'; targetAccountId: string; worldId?: WorldId; x?: number; y?: number; toSelf?: boolean }
  | { type: 'admin_ban'; targetAccountId: string; banned: boolean; perma?: boolean; reason?: string }
  | { type: 'admin_kick'; targetAccountId: string; reason?: string }
  | { type: 'admin_mute'; targetAccountId: string; muted: boolean }
  | { type: 'admin_grant_pet'; targetAccountId: string; petId: 'crane' | 'fox' }
  | { type: 'admin_grant_skin'; targetAccountId: string; skinId: SkinId; grant: boolean; equipNow?: boolean }
  | { type: 'admin_spawn_event'; eventType: 'treasure' | 'boss' }
  | { type: 'admin_heal_all' }
  | { type: 'admin_resolve_recovery'; requestId: string; action: 'approve' | 'reject'; targetAccountId?: string; newPassword?: string }
  | {
      type: 'admin_set_player_stats';
      targetAccountId: string;
      spiritStones?: number;
      immortalJade?: number;
      tuVi?: number;
      level?: number;
      exp?: number;
      towerFloor?: number;
      weaponLevel?: number;
      pvpKills?: number;
      chaosStacks?: number;
      adminBonus?: AdminBonusStats;
      talents?: TalentId[];
      healFull?: boolean;
    }
  | { type: 'admin_spawn_world_boss' }
  | { type: 'allocate_stat'; branch: StatBranch; amount: number }
  | { type: 'reset_stats' }
  | { type: 'enter_tower' }
  | { type: 'leave_tower' }
  | { type: 'forge_equipment'; slot: EquipSlotId }
  | { type: 'claim_achievement'; achievementId: string }
  | { type: 'partner_invite'; targetAccountId: string }
  | { type: 'partner_respond'; accept: boolean }
  | { type: 'partner_teleport' }
  | { type: 'partner_break' }
  | { type: 'enter_glitch_world' }
  | { type: 'leave_glitch_world' }
  | { type: 'enter_ss2_world' }
  | { type: 'leave_ss2_world' }
  | { type: 'enter_backrooms_l0' }
  | { type: 'leave_backrooms_l0'; exitId?: string }
  | { type: 'backrooms_pickup'; itemId: string }
  | { type: 'ss2_dialogue_choice'; npc: 'elder' | 'merchant' | 'alchemist'; choiceId: string }
  | { type: 'admin_toggle_ss2_unlock' }
  | { type: 'buy_shop_potion'; itemId: string; qty?: number }
  | { type: 'quick_heal'; itemId?: string }
  | { type: 'redeem_ss2_key' }
  | {
      type: 'admin_send_guide';
      targetAccountId: string;
      mode: 'full' | 'step' | 'custom';
      stepIndex?: number;
      title?: string;
      message?: string;
      actionModal?: GuideActionModal;
      actionLabel?: string;
    }
  | { type: 'ac_violation'; kind: string; detail?: string }
  | { type: 'admin_get_anticheat' }
  | { type: 'admin_resolve_anticheat'; logId: string; action: 'dismiss' | 'kick' | 'nerf' | 'ban'; reason?: string; confirmStep?: number }
  | { type: 'admin_unban_all_ac' }
  | { type: 'admin_nerf_player'; targetAccountId: string; mode: 'rebalance' | 'hard_reset' }
  | { type: 'admin_rebalance_all' }
  | { type: 'activate_overdrive' }
  | { type: 'minigame_fish_claim'; speciesId: string; perfect: boolean }
  | { type: 'minigame_alchemy_claim'; itemId: 'hoi_linh_dan' | 'tu_khi_dan' | 'truc_co_dan'; hits: number }
  | { type: 'minigame_trigram_claim'; floor: number }
  | { type: 'minigame_stone_cut'; tier: 'pham' | 'linh' | 'hondon' }
  | { type: 'claim_codex_milestone'; milestoneId: string }
  | { type: 'buy_wandering_offer'; offerIdx: number }
  | { type: 'enter_backrooms_l0' }
  | { type: 'leave_backrooms_l0'; exitId?: string }
  | { type: 'backrooms_pickup'; itemId: string }
  | { type: 'backrooms_hollow_killed' }
  | { type: 'backrooms_player_died' }
  | { type: 'dash'; angle?: number };

// Server -> Client WebSocket messages
export type ServerMessage =
  | {
      type: 'init';
      self: PlayerPrivateState;
      players: PlayerPublicState[];
      entities: WorldEntityState[];
      chats: ChatMessage[];
      sects: SectInfo[];
      market: MarketListing[];
      leaderboard: LeaderboardEntry[];
      inkStrokes?: InkStrokeEvent[];
      offlineReport?: { seconds: number; tuViGained: number };
      acSalt?: string;
      serverTime?: number;
      clientRev?: string;
    }
  | {
      type: 'tick';
      lite?: boolean;
      self: Partial<PlayerPrivateState> & { id: string; worldId: WorldId; x: number; y: number };
      players: (Partial<PlayerPublicState> & { id: string; x: number; y: number })[];
      entities: WorldEntityState[];
      vfx?: VfxEvent[];
      floatingTexts?: FloatingTextEvent[];
    }
  | {
      type: 'player_move';
      id: string;
      worldId: WorldId;
      x: number;
      y: number;
      vx: number;
      vy: number;
      facing: FacingDir;
      flying: boolean;
      anim: PlayerPublicState['anim'];
      seq: number;
    }
  | { type: 'force_sync'; worldId: WorldId; x: number; y: number }
  | { type: 'kicked'; reason: string }
  | { type: 'ink_stroke'; stroke: InkStrokeEvent }
  | { type: 'leaderboard_update'; leaderboard: LeaderboardEntry[]; sectLeaderboard?: SectLeaderboardEntry[] }
  | { type: 'admin_accounts'; accounts: AdminPlayerSummary[]; recoveryRequests?: RecoveryRequestSummary[] }
  | { type: 'admin_anticheat_data'; logs: AntiCheatLogEntry[]; suspects: AdminPlayerSummary[] }
  | { type: 'chat_msg'; message: ChatMessage }
  | { type: 'sects_update'; sects: SectInfo[] }
  | { type: 'market_update'; market: MarketListing[] }
  | { type: 'guide_push'; guide: GuidePayload }
  | { type: 'glitch_kicked'; commandText: string; reason: string }
  | { type: 'glitch_clone_split'; commandText: string; reason: string }
  | { type: 'key_pickup_glitch'; itemName: string; spiritStones: number; immortalJade: number }
  | { type: 'ss2_phase_dialogue'; npc: 'elder' | 'merchant' | 'alchemist' }
  | { type: 'ss2_last_breath'; quote: string; architectName: string }
  | { type: 'ss2_fake_brick'; commandText: string }
  | { type: 'ss2_kernel_cmd'; commandText: string; kind: string; terminalLines: string[]; durationMs: number }
  | { type: 'ss2_victory'; spiritStones: number; immortalJade: number; titleName: string; architectWarning?: string }
  | { type: 'backrooms_escaped'; spiritStones: number; immortalJade: number; titleName: string; distanceChunks: number }
  | { type: 'backrooms_hollow_reward'; spiritStones: number; immortalJade: number; titleName: string }
  | {
      type: 'minigame_stone_result';
      tier: 'pham' | 'linh' | 'hondon';
      outcome: 'empty' | 'stones' | 'material' | 'jackpot';
      label: string;
      spiritStones: number;
      immortalJade: number;
      itemId?: string;
      itemQty?: number;
    }
  | { type: 'toast'; text: string; tone?: 'info' | 'gold' | 'error' };
