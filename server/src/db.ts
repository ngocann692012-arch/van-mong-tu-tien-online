import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';

const DATA_DIR = path.resolve(process.cwd(), 'data');
fs.mkdirSync(DATA_DIR, { recursive: true });

export const db = new DatabaseSync(path.join(DATA_DIR, 'vanmong.db'));
db.exec('PRAGMA journal_mode = WAL;');

db.exec(`
  CREATE TABLE IF NOT EXISTS accounts (
    id TEXT PRIMARY KEY,
    username TEXT UNIQUE NOT NULL,
    password_hash TEXT NOT NULL,
    display_name TEXT NOT NULL,
    role TEXT NOT NULL DEFAULT 'player',
    is_guest INTEGER NOT NULL DEFAULT 0,
    banned INTEGER NOT NULL DEFAULT 0,
    perma_banned INTEGER NOT NULL DEFAULT 0,
    last_ip TEXT NOT NULL DEFAULT '',
    ban_reason TEXT NOT NULL DEFAULT '',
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
    realm_id INTEGER NOT NULL DEFAULT 6,
    tu_vi REAL NOT NULL DEFAULT 1968,
    hp REAL NOT NULL DEFAULT 2480,
    mp REAL NOT NULL DEFAULT 1180,
    spirit_stones INTEGER NOT NULL DEFAULT 18480,
    immortal_jade INTEGER NOT NULL DEFAULT 340,
    x REAL NOT NULL DEFAULT 1920,
    y REAL NOT NULL DEFAULT 1270,
    inventory_json TEXT NOT NULL DEFAULT '{"linh_thao":12,"tu_khi_dan":2,"hoi_linh_dan":3}',
    gongfa_json TEXT NOT NULL DEFAULT '{"thanh_van_quyet":2,"ngu_loi_kiem_phap":1,"bat_diet_kim_than":1}',
    owned_pets_json TEXT NOT NULL DEFAULT '["crane"]',
    pet_id TEXT DEFAULT 'crane',
    active_quest_id TEXT NOT NULL DEFAULT 'q_collect_herb',
    quest_progress INTEGER NOT NULL DEFAULT 8,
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
    notice TEXT NOT NULL DEFAULT 'Tối nay 21h tập trung giữ Trận Pháp Tông Môn.',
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
`);

// Safe migrations for existing DBs
for (const sql of [
  `ALTER TABLE accounts ADD COLUMN role TEXT NOT NULL DEFAULT 'player';`,
  `ALTER TABLE accounts ADD COLUMN is_guest INTEGER NOT NULL DEFAULT 0;`,
  `ALTER TABLE accounts ADD COLUMN banned INTEGER NOT NULL DEFAULT 0;`,
  `ALTER TABLE accounts ADD COLUMN perma_banned INTEGER NOT NULL DEFAULT 0;`,
  `ALTER TABLE accounts ADD COLUMN last_ip TEXT NOT NULL DEFAULT '';`,
  `ALTER TABLE accounts ADD COLUMN ban_reason TEXT NOT NULL DEFAULT '';`,
  `ALTER TABLE accounts ADD COLUMN muted INTEGER NOT NULL DEFAULT 0;`,
  `ALTER TABLE characters ADD COLUMN skin_id TEXT NOT NULL DEFAULT 'male_thanhvan';`,
  `ALTER TABLE characters ADD COLUMN weapon_id TEXT NOT NULL DEFAULT 'kiem';`,
  `ALTER TABLE characters ADD COLUMN world_id TEXT NOT NULL DEFAULT 'sect';`,
  `ALTER TABLE characters ADD COLUMN pvp_kills INTEGER NOT NULL DEFAULT 0;`,
  `ALTER TABLE characters ADD COLUMN combat_power INTEGER NOT NULL DEFAULT 0;`,
  `ALTER TABLE characters ADD COLUMN god_mode INTEGER NOT NULL DEFAULT 0;`,
  `ALTER TABLE characters ADD COLUMN title_id TEXT NOT NULL DEFAULT 'tan_tu';`,
  `ALTER TABLE characters ADD COLUMN bio TEXT NOT NULL DEFAULT 'Nhất niệm thành tiên, vạn kiếp bất diệt.';`,
  `ALTER TABLE characters ADD COLUMN last_checkin_day TEXT NOT NULL DEFAULT '';`,
  `ALTER TABLE characters ADD COLUMN checkin_streak INTEGER NOT NULL DEFAULT 0;`,
  `ALTER TABLE characters ADD COLUMN beasts_killed INTEGER NOT NULL DEFAULT 0;`,
  `ALTER TABLE characters ADD COLUMN pills_crafted INTEGER NOT NULL DEFAULT 0;`,
  `ALTER TABLE characters ADD COLUMN treasures_opened INTEGER NOT NULL DEFAULT 0;`,
  `ALTER TABLE characters ADD COLUMN weapon_level INTEGER NOT NULL DEFAULT 0;`,
  `ALTER TABLE characters ADD COLUMN tribulation_buff_until INTEGER NOT NULL DEFAULT 0;`,
  `ALTER TABLE characters ADD COLUMN unlocked_skins_json TEXT NOT NULL DEFAULT '[]';`,
  `ALTER TABLE characters ADD COLUMN talents_json TEXT NOT NULL DEFAULT '[]';`,
  `ALTER TABLE characters ADD COLUMN pity_epic INTEGER NOT NULL DEFAULT 0;`,
  `ALTER TABLE characters ADD COLUMN pity_leg INTEGER NOT NULL DEFAULT 0;`,
  `ALTER TABLE characters ADD COLUMN chaos_stacks INTEGER NOT NULL DEFAULT 0;`,
  `ALTER TABLE characters ADD COLUMN admin_bonus_json TEXT NOT NULL DEFAULT '{}';`,
  `ALTER TABLE characters ADD COLUMN level INTEGER NOT NULL DEFAULT 1;`,
  `ALTER TABLE characters ADD COLUMN exp REAL NOT NULL DEFAULT 0;`,
  `ALTER TABLE characters ADD COLUMN tower_floor INTEGER NOT NULL DEFAULT 0;`,
  `ALTER TABLE characters ADD COLUMN stat_points_json TEXT NOT NULL DEFAULT '{}';`,
  `ALTER TABLE characters ADD COLUMN equipment_json TEXT NOT NULL DEFAULT '{}';`,
  `ALTER TABLE characters ADD COLUMN achievements_json TEXT NOT NULL DEFAULT '[]';`,
  `ALTER TABLE characters ADD COLUMN perfect_dodges INTEGER NOT NULL DEFAULT 0;`,
  `ALTER TABLE characters ADD COLUMN partner_id TEXT DEFAULT NULL;`,
]) {
  try {
    db.exec(sql);
  } catch {
    // column already exists
  }
}

// Seed default sect, sample market listings & initial atmospheric world chat if empty
const sectCount = (db.prepare('SELECT COUNT(*) as c FROM sects').get() as { c: number }).c;
if (sectCount === 0) {
  db.prepare(`INSERT INTO sects (id, name, leader_name, level, notice, created_at) VALUES (?, ?, ?, ?, ?, ?)`).run(
    'sect_van_mong',
    'Vân Mộng Tông',
    'Huyền Cơ Chân Nhân',
    5,
    'Chào mừng đệ tử mới gia nhập Vân Mộng Sơn! Đứng tại Bát Quái Trận Đại Điện để nhận Tụ Khí x1.8.',
    Date.now()
  );
  db.prepare(`INSERT INTO sects (id, name, leader_name, level, notice, created_at) VALUES (?, ?, ?, ?, ?, ?)`).run(
    'sect_thanh_van',
    'Thanh Vân Kiếm Các',
    'Kiếm Tôn',
    4,
    'Tuyển đạo hữu đi Bí Cảnh Huyền Thiên mỗi tối.',
    Date.now()
  );
}

const marketCount = (db.prepare('SELECT COUNT(*) as c FROM market_listings').get() as { c: number }).c;
if (marketCount === 0) {
  const now = Date.now();
  const ins = db.prepare(
    `INSERT INTO market_listings (id, seller_id, seller_name, item_id, qty, price_per_unit, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)`
  );
  ins.run('mkt_1', 'npc_macvu', 'Mặc Vũ', 'linh_thao', 25, 18, now);
  ins.run('mkt_2', 'npc_bachlien', 'Bạch Liên', 'hoi_linh_dan', 5, 55, now);
  ins.run('mkt_3', 'npc_kiemton', 'Kiếm Tôn', 'truc_co_dan', 3, 280, now);
  ins.run('mkt_4', 'npc_huyenco', 'Huyền Cơ', 'ho_kiep_dan', 2, 420, now);
  ins.run('mkt_5', 'npc_diepthu', 'Diệp Thu', 'ket_kim_dan', 2, 720, now);
}

const chatCount = (db.prepare('SELECT COUNT(*) as c FROM chat_history').get() as { c: number }).c;
if (chatCount === 0) {
  const now = Date.now();
  const ins = db.prepare(
    `INSERT INTO chat_history (id, channel, sender_id, sender_name, realm_tag, realm_color, text, timestamp, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
  );
  ins.run('c_1', 'world', 'npc_1', 'Kiếm Tôn', 'Nguyên Anh', '#b876ff', 'Có ai đi bí cảnh Huyền Thiên không? Thiếu 1 DPS.', '20:18', now - 180000);
  ins.run('c_2', 'world', 'npc_2', 'Bạch Liên', 'Kim Đan', '#4da8da', 'Cho mình xin 1 slot nhé, vừa luyện xong Đan Hồi.', '20:19', now - 120000);
  ins.run('c_3', 'sect', 'npc_3', 'Huyền Cơ', 'Tông Môn', '#3ec79a', 'Tối nay 21h tập trung giữ Trận Pháp Tông Môn.', '20:20', now - 90000);
  ins.run('c_4', 'system', 'sys', 'Hệ Thống', 'Hệ Thống', '#f5c451', 'Chào mừng đạo hữu bước vào Vân Mộng Sơn Online!', '20:21', now - 60000);
  ins.run('c_5', 'world', 'npc_4', 'Mặc Vũ', 'Trúc Cơ', '#8aa0b8', 'Bán Linh Thảo giá hữu nghị tại Phường Thị Chợ Đen.', '20:21', now - 30000);
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${hash}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  const [salt, hash] = stored.split(':');
  if (!salt || !hash) return false;
  const check = crypto.scryptSync(password, salt, 64).toString('hex');
  return crypto.timingSafeEqual(Buffer.from(hash, 'hex'), Buffer.from(check, 'hex'));
}

export function createStarterCharacter(
  accountId: string,
  name: string,
  startAsDemoElder = false,
  skinId = 'male_thanhvan',
  weaponId = 'kiem'
) {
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

  db.prepare(`
    INSERT INTO characters (
      account_id, name, realm_id, tu_vi, hp, mp, spirit_stones, immortal_jade,
      x, y, inventory_json, gongfa_json, owned_pets_json, pet_id,
      active_quest_id, quest_progress, sect_id, double_pill_until, tu_linh_buff_until, skin_id, weapon_id, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    accountId,
    name,
    realmId,
    tuVi,
    hp,
    mp,
    stones,
    jade,
    x,
    y,
    inv,
    gongfa,
    pets,
    petId,
    'q_collect_herb',
    qProg,
    'sect_van_mong',
    0,
    0,
    skinId,
    weaponId,
    now
  );
}
