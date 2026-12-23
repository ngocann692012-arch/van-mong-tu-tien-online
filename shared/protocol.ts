import type { SkillSlotId, SkinId, VfxKind, WeaponId, WorldId } from './gameData.js';

export type ChatChannel = 'world' | 'sect' | 'party' | 'system';
export type FacingDir = 'down' | 'up' | 'left' | 'right';
export type UserRole = 'player' | 'admin';

export interface PlayerPublicState {
  id: string;
  name: string;
  role: UserRole;
  skinId: SkinId;
  weaponId: WeaponId;
  worldId: WorldId;
  realmId: number;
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
  combatPower: number;
  pvpKills: number;
  petId: 'crane' | 'fox' | null;
  sectName: string | null;
}

export interface LeaderboardEntry {
  id: string;
  name: string;
  skinId: SkinId;
  weaponId: WeaponId;
  realmId: number;
  combatPower: number;
  pvpKills: number;
  sectName: string | null;
  online: boolean;
}

export interface AdminPlayerSummary {
  id: string;
  name: string;
  role: UserRole;
  realmId: number;
  spiritStones: number;
  immortalJade: number;
  online: boolean;
  worldId: WorldId;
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
  inventory: Record<string, number>;
  gongfa: Record<string, number>;
  ownedPets: ('crane' | 'fox')[];
  activeQuestId: string;
  questProgress: number;
  cooldowns: Record<string, number>; // skillId -> timestamp ready
}

export interface WorldEntityState {
  id: string;
  worldId: WorldId;
  kind: 'elder' | 'alchemist' | 'merchant' | 'dummy' | 'demon_beast' | 'herb' | 'pvp_stele';
  name: string;
  zoneId: string;
  x: number;
  y: number;
  hp: number;
  maxHp: number;
  respawnAt: number;
  hitFlashUntil: number;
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
  x: number;
  y: number;
  text: string;
  color: string;
  kind: 'qi' | 'dmg' | 'crit' | 'heal' | 'system';
}

export interface VfxEvent {
  id: string;
  kind: VfxKind;
  x: number;
  y: number;
  tx?: number;
  ty?: number;
  color?: string;
  radius?: number;
  angle?: number;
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

// Client -> Server WebSocket messages
export type ClientMessage =
  | { type: 'move'; x: number; y: number; vx: number; vy: number; facing: FacingDir }
  | { type: 'change_skin'; skinId: SkinId }
  | { type: 'change_weapon'; weaponId: WeaponId }
  | { type: 'teleport_world'; target: WorldId }
  | { type: 'get_leaderboard' }
  | { type: 'toggle_fly' }
  | { type: 'toggle_meditate' }
  | { type: 'toggle_auto' }
  | { type: 'basic_attack'; aimAngle?: number }
  | { type: 'cast_skill'; skillId: SkillSlotId | 'hothe' | 'loiphap' | 'danhoi' | 'vankiem'; targetX?: number; targetY?: number; aimAngle?: number }
  | { type: 'draw_ink'; points: { x: number; y: number }[]; color: string; attack?: boolean }
  | { type: 'interact'; entityId: string }
  | { type: 'breakthrough' }
  | { type: 'use_item'; itemId: string }
  | { type: 'craft_pill'; recipeId: string }
  | { type: 'upgrade_gongfa'; gongfaId: string }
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
  | { type: 'admin_heal_all' };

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
    }
  | {
      type: 'tick';
      self: PlayerPrivateState;
      players: PlayerPublicState[];
      entities: WorldEntityState[];
      vfx?: VfxEvent[];
      floatingTexts?: FloatingTextEvent[];
    }
  | { type: 'ink_stroke'; stroke: InkStrokeEvent }
  | { type: 'leaderboard_update'; leaderboard: LeaderboardEntry[] }
  | { type: 'admin_accounts'; accounts: AdminPlayerSummary[] }
  | { type: 'chat_msg'; message: ChatMessage }
  | { type: 'sects_update'; sects: SectInfo[] }
  | { type: 'market_update'; market: MarketListing[] }
  | { type: 'toast'; text: string; tone?: 'info' | 'gold' | 'error' };
