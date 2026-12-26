// Shared progression & 6-feature expansion data:
// 1. Level 1 -> 100 & Exponential Slow-Grind EXP curve
// 2. 4-Branch Stat Points (Tiềm Năng)
// 3. Endless Demon Tower (Tháp Trấn Ma 1 -> 100+)
// 4. 4-Slot Equipment Forge (Pháp Bảo & Rèn Trang Bị)
// 5. Co-op World Boss Roster (Cổ Thần Boss Toàn Server)
// 6. Achievements & Level Milestones (Thành Tựu & Mốc Level)
// 7. Dao Partner / Bond constants (Kết Đạo Lữ)

export const MAX_LEVEL = 250;
export const PARTNER_BUFF_RADIUS = 520;
export const PARTNER_EXP_BONUS_PCT = 20;
export const PARTNER_QI_BONUS_PCT = 20;

export function expForLevel(level: number): number {
  const lv = Math.max(1, Math.min(MAX_LEVEL, Math.floor(level)));
  // Smooth rewarding start (Lv1-20), real multi-hour midgame (Lv20-90), true multi-day Sea World endgame (Lv90-250)!
  // Lv1~340, Lv15~16k, Lv30~92k, Lv60~1.1M, Lv100~14M, Lv150~155M, Lv200~1.35B, Lv250~9.5B
  return Math.round(
    280 +
      Math.pow(lv, 2.35) * 48 +
      (lv > 15 ? Math.pow(1.072, lv - 15) * 6500 : 0) +
      (lv > 65 ? Math.pow(1.055, lv - 65) * 180000 : 0)
  );
}

export function normalizeLegacyLevel(rawLevel: number): number {
  const lv = Math.max(1, Math.floor(rawLevel || 1));
  if (lv <= MAX_LEVEL) return lv;
  return Math.max(1, Math.min(MAX_LEVEL, Math.round((lv / 2400) * MAX_LEVEL)));
}

export function applyExpGain(
  curLevel: number,
  curExp: number,
  gain: number
): { level: number; exp: number; levelsGained: number } {
  let lv = normalizeLegacyLevel(curLevel);
  let exp = Math.max(0, Math.floor(curExp || 0)) + Math.max(0, Math.floor(gain || 0));
  let gained = 0;
  while (lv < MAX_LEVEL) {
    const need = expForLevel(lv);
    if (exp >= need) {
      exp -= need;
      lv += 1;
      gained += 1;
    } else {
      break;
    }
  }
  if (lv >= MAX_LEVEL) {
    exp = 0;
  }
  return { level: lv, exp, levelsGained: gained };
}

export function computeLevelBonus(level: number): { hp: number; mp: number; atk: number } {
  const lv = normalizeLegacyLevel(level);
  const n = lv - 1;
  return {
    hp: Math.round(n * 380 + Math.pow(n, 2.05) * 28),
    mp: Math.round(n * 160 + Math.pow(n, 1.95) * 12),
    atk: Math.round(n * 38 + Math.pow(n, 1.95) * 3.8),
  };
}

// ==================== 4-BRANCH STAT POINTS ====================
export type StatBranch = 'vit' | 'str' | 'agi' | 'spi';

export interface StatPoints {
  vit: number; // Thể Phách: HP & Phòng Thủ
  str: number; // Kiếm Ý: Công Kích & Bạo Kích
  agi: number; // Thân Pháp: Tốc Chạy & Giảm Hồi Chiêu
  spi: number; // Linh Hải: Linh Lực & Tốc Độ Tụ Khí
}

export const STAT_BRANCHES: {
  id: StatBranch;
  name: string;
  icon: string;
  color: string;
  desc: string;
}[] = [
  { id: 'vit', name: 'Thể Phách', icon: '🛡', color: '#58e396', desc: '+85 HP & +0.12% Giảm Sát Thương mỗi điểm' },
  { id: 'str', name: 'Kiếm Ý', icon: '⚔', color: '#ff6b7a', desc: '+16 Công Kích & +0.08% Bạo Kích mỗi điểm' },
  { id: 'agi', name: 'Thân Pháp', icon: '💨', color: '#63f2ff', desc: '+0.12% Tốc Chạy & +0.08% Giảm Hồi Chiêu mỗi điểm' },
  { id: 'spi', name: 'Linh Hải', icon: '🔮', color: '#c48bff', desc: '+48 Linh Lực & +0.35% Tốc Độ Tụ Khí mỗi điểm' },
];

export function getTotalStatPoints(level: number): number {
  return Math.max(0, (normalizeLegacyLevel(level) - 1) * 10);
}

export function getFreeStatPoints(level: number, allocated?: Partial<StatPoints>): number {
  const spent = (allocated?.vit || 0) + (allocated?.str || 0) + (allocated?.agi || 0) + (allocated?.spi || 0);
  return Math.max(0, getTotalStatPoints(level) - spent);
}

export function computeAllocatedStatBonus(stats?: Partial<StatPoints>) {
  const vit = Math.max(0, stats?.vit || 0);
  const str = Math.max(0, stats?.str || 0);
  const agi = Math.max(0, stats?.agi || 0);
  const spi = Math.max(0, stats?.spi || 0);
  return {
    hp: vit * 85,
    defPct: Math.min(38, vit * 0.12),
    atk: str * 16,
    critPct: Math.min(30, str * 0.08),
    speedPct: Math.min(32, agi * 0.12),
    cdrPct: Math.min(26, agi * 0.08),
    mp: spi * 48,
    qiPct: Math.min(220, spi * 0.35),
  };
}

// ==================== 4-SLOT EQUIPMENT FORGE ====================
export type EquipSlotId = 'weapon_gear' | 'robe' | 'jade_pendant' | 'ring';
export type EquipRarityId = 'pham' | 'linh' | 'huyen' | 'dia' | 'thien' | 'tien';

export interface EquippedItem {
  slot: EquipSlotId;
  name: string;
  rarity: EquipRarityId;
  tier: number; // 1..20
  atk: number;
  hp: number;
  mp: number;
  critPct: number;
  qiPct: number;
}

export type EquipmentMap = Partial<Record<EquipSlotId, EquippedItem>>;

export const EQUIP_SLOTS: { id: EquipSlotId; label: string; icon: string; mainStat: string }[] = [
  { id: 'weapon_gear', label: 'Pháp Khí', icon: '⚔', mainStat: 'Công Kích & Bạo Kích' },
  { id: 'robe', label: 'Đạo Bào', icon: '🥋', mainStat: 'Khí Huyết & Phòng Thủ' },
  { id: 'jade_pendant', label: 'Ngọc Bội', icon: '🧿', mainStat: 'Linh Lực & Tụ Khí' },
  { id: 'ring', label: 'Linh Nhẫn', icon: '💍', mainStat: 'Toàn Diện & Bạo Kích' },
];

export const EQUIP_RARITIES: Record<EquipRarityId, { label: string; color: string; mult: number; weight: number }> = {
  pham: { label: 'Phàm Phẩm', color: '#d4dceb', mult: 1.0, weight: 38 },
  linh: { label: 'Linh Phẩm', color: '#58e396', mult: 1.45, weight: 28 },
  huyen: { label: 'Huyền Phẩm', color: '#52a8eb', mult: 2.05, weight: 18 },
  dia: { label: 'Địa Phẩm', color: '#c48bff', mult: 2.9, weight: 10 },
  thien: { label: 'Thiên Phẩm', color: '#f5c451', mult: 4.1, weight: 4.6 },
  tien: { label: 'Tiên Phẩm', color: '#ff5268', mult: 5.8, weight: 1.4 },
};

const EQUIP_PREFIXES: Record<EquipRarityId, string[]> = {
  pham: ['Thanh Đồng', 'Huyền Thiết', 'Sơn Thạch'],
  linh: ['Thanh Ngọc', 'Linh Tuyền', 'Bạch Hạc'],
  huyen: ['Huyền Băng', 'Tử Điện', 'Tinh Vẫn'],
  dia: ['Cửu U', 'Thái Ất', 'Huyền Hoàng'],
  thien: ['Thương Khung', 'Chu Tước', 'Thanh Long'],
  tien: ['Hồng Mông', 'Hỗn Độn', 'Thái Cổ Tiên'],
};

const EQUIP_NOUNS: Record<EquipSlotId, string> = {
  weapon_gear: 'Trảm Linh Ấn',
  robe: 'Hộ Đạo Bào',
  jade_pendant: 'Tụ Linh Bội',
  ring: 'Càn Khôn Giới',
};

export function getForgeCost(currentTier: number): { spiritStones: number; yeuDan: number } {
  const nextTier = Math.max(1, Math.min(20, (currentTier || 0) + 1));
  return {
    spiritStones: Math.round(450 * Math.pow(1.42, nextTier - 1)),
    yeuDan: Math.min(18, Math.max(1, Math.floor((nextTier + 1) / 2))),
  };
}

export function forgeEquipmentItem(slot: EquipSlotId, targetTier: number, luckPct = 0): EquippedItem {
  const tier = Math.max(1, Math.min(20, targetTier));
  const order: EquipRarityId[] = ['pham', 'linh', 'huyen', 'dia', 'thien', 'tien'];
  const boost = 1 + Math.max(0, luckPct) / 100;
  const weights = order.map((r, idx) => (idx >= 3 ? EQUIP_RARITIES[r].weight * boost * (1 + tier * 0.08) : EQUIP_RARITIES[r].weight));
  const totalW = weights.reduce((a, b) => a + b, 0);
  let roll = Math.random() * totalW;
  let rarity: EquipRarityId = 'pham';
  for (let i = 0; i < order.length; i++) {
    roll -= weights[i];
    if (roll <= 0) {
      rarity = order[i];
      break;
    }
  }
  const rMult = EQUIP_RARITIES[rarity].mult;
  const tScale = Math.pow(1.32, tier - 1);
  const prefixes = EQUIP_PREFIXES[rarity];
  const name = `${prefixes[Math.floor(Math.random() * prefixes.length)]} ${EQUIP_NOUNS[slot]} +${tier}`;
  const jitter = () => 0.9 + Math.random() * 0.22;

  let atk = 0, hp = 0, mp = 0, critPct = 0, qiPct = 0;
  if (slot === 'weapon_gear') {
    atk = Math.round(28 * tScale * rMult * jitter());
    critPct = Math.round((1.2 + tier * 0.25) * Math.sqrt(rMult) * 10) / 10;
    hp = Math.round(90 * tScale * rMult * jitter());
  } else if (slot === 'robe') {
    hp = Math.round(340 * tScale * rMult * jitter());
    mp = Math.round(110 * tScale * rMult * jitter());
    atk = Math.round(8 * tScale * rMult * jitter());
  } else if (slot === 'jade_pendant') {
    mp = Math.round(220 * tScale * rMult * jitter());
    qiPct = Math.round((4 + tier * 1.4) * Math.sqrt(rMult));
    hp = Math.round(140 * tScale * rMult * jitter());
  } else {
    atk = Math.round(18 * tScale * rMult * jitter());
    hp = Math.round(180 * tScale * rMult * jitter());
    critPct = Math.round((1.5 + tier * 0.3) * Math.sqrt(rMult) * 10) / 10;
    qiPct = Math.round((2 + tier * 0.9) * Math.sqrt(rMult));
  }
  return { slot, name, rarity, tier, atk, hp, mp, critPct, qiPct };
}

export function computeEquipmentBonus(equip?: EquipmentMap) {
  let atk = 0, hp = 0, mp = 0, critPct = 0, qiPct = 0;
  if (!equip) return { atk, hp, mp, critPct, qiPct };
  for (const item of Object.values(equip)) {
    if (!item) continue;
    atk += item.atk || 0;
    hp += item.hp || 0;
    mp += item.mp || 0;
    critPct += item.critPct || 0;
    qiPct += item.qiPct || 0;
  }
  return { atk, hp, mp, critPct: Math.min(35, critPct), qiPct: Math.min(200, qiPct) };
}

// ==================== ENDLESS DEMON TOWER (1 -> 100+) ====================
export interface TowerFloorDef {
  floor: number;
  bossName: string;
  spriteRow: number;
  hp: number;
  atk: number;
  rewardExp: number;
  rewardStones: number;
  rewardJade: number;
  isMilestone: boolean;
}

const TOWER_TITLES = [
  'Trấn Tháp Yêu Khôi',
  'Huyết Lang Ma Tướng',
  'Hàn Băng Quỷ Đế',
  'Xích Viêm Tu La',
  'U Minh Huyết Long',
  'Cửu Thiên Lôi Sứ',
  'Thái Cổ Ma Hoàng',
  'Hỗn Độn Thần Khôi',
];

export function getTowerFloorDef(floor: number): TowerFloorDef {
  const fl = Math.max(1, Math.min(200, Math.floor(floor || 1)));
  const isMilestone = fl % 5 === 0;
  const title = TOWER_TITLES[(fl - 1) % TOWER_TITLES.length];
  return {
    floor: fl,
    bossName: `Tầng ${fl} · ${title}`,
    spriteRow: (fl - 1) % 24,
    hp: Math.round(1800 * Math.pow(1.26, fl - 1) * (isMilestone ? 1.45 : 1)),
    atk: Math.round(75 * Math.pow(1.2, fl - 1) * (isMilestone ? 1.2 : 1)),
    rewardExp: Math.round((480 + fl * 260 + Math.pow(fl, 2.05) * 28) * (isMilestone ? 1.8 : 1)),
    rewardStones: Math.round((320 + fl * 165) * (isMilestone ? 2.2 : 1)),
    rewardJade: isMilestone ? 20 + fl * 2 : 3 + Math.floor(fl / 4),
    isMilestone,
  };
}

// ==================== CO-OP WORLD BOSS ====================
export interface WorldBossDef {
  id: string;
  name: string;
  title: string;
  spriteRow: number;
  x: number;
  y: number;
  baseHp: number;
  rewardStones: number;
  rewardJade: number;
  rewardExp: number;
  color: string;
}

export const WORLD_BOSS_ROSTER: WorldBossDef[] = [
  {
    id: 'wb_cuu_thien_long',
    name: 'Cửu Thiên Hắc Long Hoàng',
    title: 'Cổ Thần Thế Giới',
    spriteRow: 21,
    x: 3260,
    y: 1210,
    baseHp: 350000,
    rewardStones: 3500,
    rewardJade: 120,
    rewardExp: 18000,
    color: '#c48bff',
  },
  {
    id: 'wb_thai_duong_phuong',
    name: 'Thái Dương Chu Tước Thần',
    title: 'Thánh Hỏa Cổ Thần',
    spriteRow: 13,
    x: 3260,
    y: 1210,
    baseHp: 480000,
    rewardStones: 4500,
    rewardJade: 160,
    rewardExp: 26000,
    color: '#ff7d54',
  },
  {
    id: 'wb_loi_dinh_de',
    name: 'Lôi Đình Kiếp Đế',
    title: 'Thiên Phạt Cổ Thần',
    spriteRow: 22,
    x: 3260,
    y: 1210,
    baseHp: 650000,
    rewardStones: 6000,
    rewardJade: 210,
    rewardExp: 38000,
    color: '#62c4ff',
  },
];

// ==================== ACHIEVEMENTS & LEVEL MILESTONES ====================
export interface AchievementDef {
  id: string;
  name: string;
  icon: string;
  desc: string;
  category: 'level' | 'combat' | 'progress';
  rewardStones: number;
  rewardJade: number;
  rewardItemId?: string;
  rewardItemQty?: number;
  check: (p: {
    level: number;
    realmId: number;
    beastsKilled: number;
    pvpKills: number;
    towerFloor: number;
    perfectDodges: number;
    equipCount: number;
  }) => boolean;
}

export const ACHIEVEMENTS: AchievementDef[] = [
  { id: 'lv_10', name: 'Sơ Nhập Đạo Đồ', icon: '🌱', desc: 'Đạt Cấp Độ 10', category: 'level', rewardStones: 1200, rewardJade: 30, check: (p) => p.level >= 10 },
  { id: 'lv_25', name: 'Đạo Tâm Kiên Định', icon: '⚡', desc: 'Đạt Cấp Độ 25', category: 'level', rewardStones: 4500, rewardJade: 90, rewardItemId: 'ho_kiep_dan', rewardItemQty: 1, check: (p) => p.level >= 25 },
  { id: 'lv_45', name: 'Linh Hải Hạo Hãn', icon: '🔥', desc: 'Đạt Cấp Độ 45', category: 'level', rewardStones: 12000, rewardJade: 220, rewardItemId: 'ket_kim_dan', rewardItemQty: 1, check: (p) => p.level >= 45 },
  { id: 'lv_65', name: 'Uy Chấn Nhất Phương', icon: '🐉', desc: 'Đạt Cấp Độ 65', category: 'level', rewardStones: 28000, rewardJade: 450, rewardItemId: 'hoa_anh_dan', rewardItemQty: 1, check: (p) => p.level >= 65 },
  { id: 'lv_80', name: 'Phi Thăng Tiên Giới', icon: '🌟', desc: 'Đạt Cấp Độ 80', category: 'level', rewardStones: 65000, rewardJade: 950, rewardItemId: 'than_dao_ngoc', rewardItemQty: 2, check: (p) => p.level >= 80 },
  { id: 'lv_90', name: 'Kim Tiên Bất Hủ', icon: '👑', desc: 'Đạt Cấp Độ 90', category: 'level', rewardStones: 150000, rewardJade: 2200, rewardItemId: 'than_dao_ngoc', rewardItemQty: 4, check: (p) => p.level >= 90 },
  { id: 'lv_100', name: 'Hồng Mông Chí Tôn', icon: '🌌', desc: 'Chạm Đỉnh Max Level 100!', category: 'level', rewardStones: 500000, rewardJade: 8000, rewardItemId: 'than_dao_ngoc', rewardItemQty: 10, check: (p) => p.level >= 100 },
  { id: 'dodge_10', name: 'Thân Pháp Quỷ Mị', icon: '💨', desc: 'Kích hoạt Né Hoàn Hảo 10 lần', category: 'combat', rewardStones: 2800, rewardJade: 75, check: (p) => p.perfectDodges >= 10 },
  { id: 'beast_30', name: 'Hàng Yêu Trừ Ma', icon: '🐺', desc: 'Tiêu diệt 30 Yêu Thú / Boss', category: 'combat', rewardStones: 4000, rewardJade: 100, rewardItemId: 'ho_kiep_dan', rewardItemQty: 2, check: (p) => p.beastsKilled >= 30 },
  { id: 'pvp_5', name: 'Luận Kiếm Vô Song', icon: '⚔', desc: 'Hạ gục 5 đối thủ tại Đấu Trường PvP', category: 'combat', rewardStones: 5000, rewardJade: 150, check: (p) => p.pvpKills >= 5 },
  { id: 'tower_5', name: 'Chinh Phục Trấn Ma Tháp', icon: '🗼', desc: 'Vượt Tầng 5 Tháp Trấn Ma', category: 'progress', rewardStones: 4500, rewardJade: 120, check: (p) => p.towerFloor >= 5 },
  { id: 'tower_20', name: 'Tháp Chủ Bất Bại', icon: '🏯', desc: 'Vượt Tầng 20 Tháp Trấn Ma', category: 'progress', rewardStones: 22000, rewardJade: 450, check: (p) => p.towerFloor >= 20 },
  { id: 'forge_4', name: 'Thần Công Đúc Khí', icon: '⚒', desc: 'Trang bị đủ 4 ô Pháp Bảo', category: 'progress', rewardStones: 3500, rewardJade: 90, check: (p) => p.equipCount >= 4 },
  { id: 'realm_immortal', name: 'Đăng Tiên Nhập Thánh', icon: '✨', desc: 'Đột phá tới Cảnh Giới Chân Tiên (tầng 24+)', category: 'progress', rewardStones: 30000, rewardJade: 600, check: (p) => p.realmId >= 23 },
];
