import { DurableObject } from 'cloudflare:workers';
import {
  ALCHEMY_RECIPES,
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
  WEAPONS,
  WORLD_HEIGHT,
  WORLD_WIDTH,
  type WorldId,
  clampToNearestWalkable,
  getZoneAtPoint,
  isPointWalkable,
} from '../../shared/gameData';
import {
  type CombatActor,
  type CombatCallbacks,
  type CombatTarget,
  executeBasicAttack,
  executeInkStrokeAttack,
  executeWeaponSkill,
} from '../../shared/combatLogic';
import type {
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
  SectInfo,
  ServerMessage,
  UserRole,
  VfxEvent,
  WorldEntityState,
} from '../../shared/protocol';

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

export class GameWorldDO extends DurableObject<Env> {
  players = new Map<string, OnlinePlayer>();
  entities: WorldEntityState[] = [];
  inkStrokes: InkStrokeEvent[] = [];
  pendingVfx: VfxEvent[] = [];
  pendingTexts: FloatingTextEvent[] = [];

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
        'mkt_3', 'npc_kiemton', 'Kiếm Tôn', 'truc_co_dan', 2, 320, now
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
      { id: 'dummy_1', worldId: 'sect', kind: 'dummy', name: 'Mộc Nhân Thiết Cốt', zoneId: 'dien-vo-truong', x: 2980, y: 1180, hp: 2200, maxHp: 2200, respawnAt: 0, hitFlashUntil: 0 },
      { id: 'dummy_2', worldId: 'sect', kind: 'dummy', name: 'Mộc Nhân Thiết Cốt', zoneId: 'dien-vo-truong', x: 2980, y: 1360, hp: 2200, maxHp: 2200, respawnAt: 0, hitFlashUntil: 0 },
      { id: 'beast_1', worldId: 'sect', kind: 'demon_beast', name: 'Huyền Thiên Yêu Lang', zoneId: 'dien-vo-truong', x: 3440, y: 1200, hp: 4800, maxHp: 4800, respawnAt: 0, hitFlashUntil: 0 },
      { id: 'beast_2', worldId: 'sect', kind: 'demon_beast', name: 'Huyền Thiên Yêu Lang', zoneId: 'dien-vo-truong', x: 3440, y: 1370, hp: 4800, maxHp: 4800, respawnAt: 0, hitFlashUntil: 0 },
      { id: 'beast_3', worldId: 'sect', kind: 'demon_beast', name: 'Thủy Tinh Yêu Thú', zoneId: 'linh-mach-dong', x: 280, y: 560, hp: 6500, maxHp: 6500, respawnAt: 0, hitFlashUntil: 0 },
      { id: 'pvp_stele', worldId: 'pvp', kind: 'pvp_stele', name: 'Bảng Phong Thần', zoneId: 'pvp-leaderboard', x: 1920, y: 315, hp: 99999, maxHp: 99999, respawnAt: 0, hitFlashUntil: 0 },
      { id: 'pvp_dummy_1', worldId: 'pvp', kind: 'dummy', name: 'Mộc Nhân Đấu Trường', zoneId: 'pvp-center', x: 3250, y: 1120, hp: 4000, maxHp: 4000, respawnAt: 0, hitFlashUntil: 0 },
      { id: 'pvp_dummy_2', worldId: 'pvp', kind: 'dummy', name: 'Mộc Nhân Đấu Trường', zoneId: 'pvp-center', x: 3340, y: 1120, hp: 4000, maxHp: 4000, respawnAt: 0, hitFlashUntil: 0 },
    ];
  }

  private createStarterCharacter(accountId: string, name: string, startAsDemoElder: boolean, skinId: string, weaponId = 'kiem') {
    const now = Date.now();
    const realmId = startAsDemoElder ? 6 : 0;
    const tuVi = startAsDemoElder ? 1968 : 20;
    const hp = startAsDemoElder ? 2480 : 600;
    const mp = startAsDemoElder ? 1180 : 300;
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

    this.ctx.storage.sql.exec(
      `INSERT INTO characters (
        account_id, name, realm_id, tu_vi, hp, mp, spirit_stones, immortal_jade,
        x, y, inventory_json, gongfa_json, owned_pets_json, pet_id,
        active_quest_id, quest_progress, sect_id, double_pill_until, tu_linh_buff_until, skin_id, weapon_id, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      accountId, name, realmId, tuVi, hp, mp, stones, jade, x, y, inv, gongfa, pets, petId,
      'q_collect_herb', qProg, 'sect_van_mong', 0, 0, skinId, weaponId, now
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

    if (url.pathname === '/api/auth/session') {
      const token = url.searchParams.get('token') || '';
      const rows = token
        ? sql.exec<{ account_id: string }>('SELECT account_id FROM sessions WHERE token = ?', token).toArray()
        : [];
      if (rows.length === 0) return Response.json({ valid: false }, { status: 401 });
      return Response.json({ valid: true, accountId: rows[0].account_id });
    }

    if (url.pathname === '/api/auth/logout' && request.method === 'POST') {
      const body = (await request.json().catch(() => ({}))) as any;
      if (body.token) sql.exec('DELETE FROM sessions WHERE token = ?', String(body.token));
      return Response.json({ ok: true });
    }

    if (url.pathname === '/api/auth/register' && request.method === 'POST') {
      const body = (await request.json().catch(() => ({}))) as any;
      const uname = String(body.username || '').trim().toLowerCase();
      const pwd = String(body.password || '');
      const dname = String(body.displayName || body.username || '').trim().slice(0, 18);
      const validSkin = typeof body.skinId === 'string' && body.skinId ? body.skinId : 'male_thanhvan';
      const validWeapon = typeof body.weaponId === 'string' && WEAPONS.some((w) => w.id === body.weaponId) ? body.weaponId : 'kiem';

      if (uname.length < 3 || pwd.length < 4 || dname.length < 2) {
        return Response.json({ error: 'Tài khoản >= 3 ký tự, mật khẩu >= 4 ký tự, đạo hiệu >= 2 ký tự.' }, { status: 400 });
      }
      const existing = sql.exec<{ id: string }>('SELECT id FROM accounts WHERE username = ?', uname).toArray();
      if (existing.length > 0) {
        return Response.json({ error: 'Tên tài khoản đã có đạo hữu sử dụng!' }, { status: 409 });
      }

      const adminCheck = sql.exec<{ c: number }>("SELECT COUNT(*) as c FROM accounts WHERE role = 'admin'").one().c;
      const role = adminCheck === 0 ? 'admin' : 'player';
      const id = crypto.randomUUID();
      const now = Date.now();
      const hash = await hashPassword(pwd);

      sql.exec(
        'INSERT INTO accounts (id, username, password_hash, display_name, role, is_guest, created_at, last_seen_at) VALUES (?, ?, ?, ?, ?, 0, ?, ?)',
        id, uname, hash, dname, role, now, now
      );
      this.createStarterCharacter(id, dname, false, validSkin, validWeapon);

      const token = crypto.randomUUID();
      sql.exec('INSERT INTO sessions (token, account_id, created_at) VALUES (?, ?, ?)', token, id, now);
      return Response.json({ token, accountId: id, displayName: dname, role });
    }

    if (url.pathname === '/api/auth/login' && request.method === 'POST') {
      const body = (await request.json().catch(() => ({}))) as any;
      const uname = String(body.username || '').trim().toLowerCase();
      const pwd = String(body.password || '');
      const rows = sql.exec<{ id: string; password_hash: string; display_name: string; role: string }>(
        'SELECT id, password_hash, display_name, role FROM accounts WHERE username = ?',
        uname
      ).toArray();
      if (rows.length === 0 || !(await verifyPassword(pwd, rows[0].password_hash))) {
        return Response.json({ error: 'Sai tài khoản hoặc mật khẩu!' }, { status: 401 });
      }
      const row = rows[0];
      const token = crypto.randomUUID();
      sql.exec('INSERT INTO sessions (token, account_id, created_at) VALUES (?, ?, ?)', token, row.id, Date.now());
      return Response.json({ token, accountId: row.id, displayName: row.display_name, role: row.role });
    }

    if (url.pathname === '/api/auth/guest' && request.method === 'POST') {
      const body = (await request.json().catch(() => ({}))) as any;
      const suffix = Math.floor(100 + Math.random() * 899);
      const dname = String(body.displayName || '').trim().slice(0, 18) || (body.preset === 'lampham' ? 'Lâm Phàm' : `Đạo Hữu ${suffix}`);
      const validSkin = typeof body.skinId === 'string' && body.skinId ? body.skinId : 'male_thanhvan';
      const validWeapon = typeof body.weaponId === 'string' && WEAPONS.some((w) => w.id === body.weaponId) ? body.weaponId : 'kiem';
      const id = crypto.randomUUID();
      const uname = `guest_${id.slice(0, 10)}`;
      const now = Date.now();
      const hash = await hashPassword(id);

      sql.exec(
        "INSERT INTO accounts (id, username, password_hash, display_name, role, is_guest, created_at, last_seen_at) VALUES (?, ?, ?, ?, 'player', 1, ?, ?)",
        id, uname, hash, dname, now, now
      );
      this.createStarterCharacter(id, dname, body.preset === 'lampham', validSkin, validWeapon);

      const token = crypto.randomUUID();
      sql.exec('INSERT INTO sessions (token, account_id, created_at) VALUES (?, ?, ?)', token, id, now);
      return Response.json({ token, accountId: id, displayName: dname, role: 'player' });
    }

    if (url.pathname === '/ws' && request.headers.get('Upgrade') === 'websocket') {
      const token = url.searchParams.get('token') || '';
      const sess = sql.exec<{ account_id: string }>('SELECT account_id FROM sessions WHERE token = ?', token).toArray();
      if (sess.length === 0) {
        return new Response('Unauthorized', { status: 401 });
      }
      const accountId = sess[0].account_id;
      const pair = new WebSocketPair();
      const [client, server] = Object.values(pair);

      this.ctx.acceptWebSocket(server, [`acc:${accountId}`]);
      server.serializeAttachment({ accountId });

      const offlineReport = this.loadPlayerIntoMemory(accountId);
      const player = this.players.get(accountId);
      if (player) {
        const initMsg: ServerMessage = {
          type: 'init',
          self: this.toPrivate(player),
          players: this.getPublicPlayers(player.worldId),
          entities: this.entities.filter((e) => e.worldId === player.worldId),
          chats: this.getRecentChats(),
          sects: this.getSects(),
          market: this.getMarketListings(),
          leaderboard: this.getLeaderboard(),
          inkStrokes: this.inkStrokes.filter((s) => s.worldId === player.worldId && s.expiresAt > Date.now()),
          offlineReport,
        };
        server.send(JSON.stringify(initMsg));
      }

      await this.ctx.storage.setAlarm(Date.now() + 350);
      return new Response(null, { status: 101, webSocket: client });
    }

    return new Response('Not Found', { status: 404 });
  }

  private loadPlayerIntoMemory(accountId: string): { seconds: number; tuViGained: number } | undefined {
    const sql = this.ctx.storage.sql;
    const rows = sql.exec<any>('SELECT * FROM characters WHERE account_id = ?', accountId).toArray();
    const accs = sql.exec<{ last_seen_at: number; role: string }>('SELECT last_seen_at, role FROM accounts WHERE id = ?', accountId).toArray();
    if (rows.length === 0 || accs.length === 0) return undefined;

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

    const worldId: WorldId = row.world_id === 'pvp' ? 'pvp' : 'sect';
    const role: UserRole = acc.role === 'admin' ? 'admin' : 'player';

    const player: OnlinePlayer = {
      id: accountId,
      name: row.name,
      role,
      skinId: SKINS.some((s) => s.id === row.skin_id) ? row.skin_id : 'male_thanhvan',
      weaponId: WEAPONS.some((w) => w.id === row.weapon_id) ? row.weapon_id : 'kiem',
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
      combatPower: row.combat_power || 18400,
      pvpKills: row.pvp_kills || 0,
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
      inventory: JSON.parse(row.inventory_json || '{}'),
      gongfa: JSON.parse(row.gongfa_json || '{}'),
      ownedPets: JSON.parse(row.owned_pets_json || '[]'),
      activeQuestId: row.active_quest_id || 'q_collect_herb',
      questProgress: row.quest_progress || 0,
      cooldowns: {},
      lastQiGrantAt: now,
      lastAutoAttackAt: now,
      lastSavedAt: now,
      lastTeleportAt: 0,
      castAnimUntil: 0,
      breakthroughAnimUntil: 0,
      comboCount: 0,
    };

    this.computeStats(player, now);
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
      const parsed = JSON.parse(text) as ClientMessage;
      this.handleMessage(accountId, ws, parsed);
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
        if (p) {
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

  async alarm(): Promise<void> {
    const sockets = this.ctx.getWebSockets();
    if (sockets.length === 0) return;
    this.tick();
    await this.ctx.storage.setAlarm(Date.now() + 350);
  }

  private getSectName(sectId: string | null): string | null {
    if (!sectId) return null;
    const rows = this.ctx.storage.sql.exec<{ name: string }>('SELECT name FROM sects WHERE id = ?', sectId).toArray();
    return rows.length ? rows[0].name : null;
  }

  private computeStats(p: OnlinePlayer, now: number) {
    const realm = REALMS[Math.min(REALMS.length - 1, Math.max(0, p.realmId))];
    let qiBonusPct = 0;
    let atkBonusPct = 0;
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

    p.maxHp = Math.round(realm.maxHp * (1 + hpBonusPct / 100));
    p.maxMp = realm.maxMp;
    p.maxTuVi = realm.maxTuVi;
    p.hp = Math.min(p.hp, p.maxHp);
    p.mp = Math.min(p.mp, p.maxMp);

    const effectiveAtk = Math.round(realm.baseAtk * (1 + atkBonusPct / 100));
    p.qiPerSec = Math.round(realm.qiPerSec * (1 + qiBonusPct / 100));
    p.qiMultiplier = Number(mult.toFixed(1));
    p.combatPower = Math.round(p.maxHp * 1.8 + p.maxMp * 1.4 + effectiveAtk * 32 + (p.realmId + 1) * 450 + (p.petId ? 1200 : 0));
  }

  private getEffectiveAtk(p: OnlinePlayer): number {
    const realm = REALMS[Math.min(REALMS.length - 1, Math.max(0, p.realmId))];
    let atkBonusPct = 0;
    for (const gf of GONGFA_LIST) atkBonusPct += (p.gongfa[gf.id] || 0) * gf.atkPctPerLevel;
    if (p.petId) {
      const pet = PETS.find((x) => x.id === p.petId);
      if (pet) atkBonusPct += pet.atkBonusPct;
    }
    return Math.round(realm.baseAtk * (1 + atkBonusPct / 100));
  }

  private persistPlayer(p: OnlinePlayer) {
    this.ctx.storage.sql.exec(
      `UPDATE characters SET
        name = ?, skin_id = ?, weapon_id = ?, world_id = ?, realm_id = ?, tu_vi = ?, hp = ?, mp = ?,
        spirit_stones = ?, immortal_jade = ?, x = ?, y = ?,
        inventory_json = ?, gongfa_json = ?, owned_pets_json = ?, pet_id = ?,
        active_quest_id = ?, quest_progress = ?, sect_id = ?,
        double_pill_until = ?, tu_linh_buff_until = ?, pvp_kills = ?, combat_power = ?, god_mode = ?, updated_at = ?
      WHERE account_id = ?`,
      p.name, p.skinId, p.weaponId, p.worldId, p.realmId, p.tuVi, p.hp, p.mp, p.spiritStones, p.immortalJade,
      p.x, p.y, JSON.stringify(p.inventory), JSON.stringify(p.gongfa), JSON.stringify(p.ownedPets), p.petId,
      p.activeQuestId, p.questProgress, p.sectId, p.doublePillUntil, p.tuLinhBuffUntil, p.pvpKills, p.combatPower, p.godMode ? 1 : 0,
      Date.now(), p.id
    );
  }

  private toPublic(p: OnlinePlayer): PlayerPublicState {
    return {
      id: p.id, name: p.name, role: p.role, skinId: p.skinId, weaponId: p.weaponId, worldId: p.worldId, realmId: p.realmId,
      x: p.x, y: p.y, vx: p.vx, vy: p.vy, facing: p.facing, anim: p.anim, flying: p.flying,
      meditating: p.meditating, autoCultivate: p.autoCultivate, godMode: p.godMode, shieldUntil: p.shieldUntil,
      hp: Math.round(p.hp), maxHp: p.maxHp, mp: Math.round(p.mp), maxMp: p.maxMp,
      combatPower: p.combatPower, pvpKills: p.pvpKills, petId: p.petId, sectName: p.sectName,
    };
  }

  private toPrivate(p: OnlinePlayer): PlayerPrivateState {
    return {
      ...this.toPublic(p),
      tuVi: Math.round(p.tuVi), maxTuVi: p.maxTuVi, spiritStones: p.spiritStones, immortalJade: p.immortalJade,
      qiPerSec: p.qiPerSec, qiMultiplier: p.qiMultiplier, doublePillUntil: p.doublePillUntil, tuLinhBuffUntil: p.tuLinhBuffUntil,
      inventory: p.inventory, gongfa: p.gongfa, ownedPets: p.ownedPets, activeQuestId: p.activeQuestId,
      questProgress: p.questProgress, cooldowns: p.cooldowns,
    };
  }

  private getPublicPlayers(worldId: WorldId): PlayerPublicState[] {
    return Array.from(this.players.values()).filter((p) => p.worldId === worldId).map((p) => this.toPublic(p));
  }

  private getRecentChats(): ChatMessage[] {
    return this.ctx.storage.sql
      .exec<Record<string, any>>('SELECT id, channel, sender_id as senderId, sender_name as senderName, realm_tag as realmTag, realm_color as realmColor, text, timestamp FROM chat_history ORDER BY created_at DESC LIMIT 45')
      .toArray()
      .reverse() as unknown as ChatMessage[];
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
      SELECT c.account_id as id, c.name, c.skin_id as skinId, c.weapon_id as weaponId, c.realm_id as realmId,
             c.combat_power as combatPower, c.pvp_kills as pvpKills, s.name as sectName
      FROM characters c
      JOIN accounts a ON a.id = c.account_id
      LEFT JOIN sects s ON s.id = c.sect_id
      WHERE a.role != 'admin'
      ORDER BY c.pvp_kills DESC, c.realm_id DESC, c.combat_power DESC
      LIMIT 30
    `).toArray();
    return rows.map((r) => ({ ...r, weaponId: WEAPONS.some((w) => w.id === r.weaponId) ? r.weaponId : 'kiem', online: this.players.has(r.id) }));
  }

  private getAdminAccountSummaries(): AdminPlayerSummary[] {
    const rows = this.ctx.storage.sql.exec<any>(`
      SELECT a.id, c.name, a.role, c.realm_id as realmId, c.spirit_stones as spiritStones,
             c.immortal_jade as immortalJade, c.world_id as worldId
      FROM accounts a JOIN characters c ON c.account_id = a.id
      ORDER BY a.created_at ASC LIMIT 100
    `).toArray();
    return rows.map((r) => {
      const live = this.players.get(r.id);
      return {
        id: r.id,
        name: live ? live.name : r.name,
        role: r.role === 'admin' ? 'admin' : 'player',
        realmId: live ? live.realmId : r.realmId,
        spiritStones: live ? live.spiritStones : r.spiritStones,
        immortalJade: live ? live.immortalJade : r.immortalJade,
        online: Boolean(live),
        worldId: live ? live.worldId : r.worldId === 'pvp' ? 'pvp' : 'sect',
      };
    });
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

  private teleportToWorld(p: OnlinePlayer, target: WorldId, now = Date.now()) {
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
      this.sendToPlayer(p.id, { type: 'toast', text: 'Đã truyền tống tới ĐẤU TRƯỜNG PVP!', tone: 'gold' });
    } else {
      p.x = SECT_RETURN_SPAWN.x;
      p.y = SECT_RETURN_SPAWN.y;
      p.facing = 'up';
      this.sendToPlayer(p.id, { type: 'toast', text: 'Đã quay về Cổng Sơn Môn.', tone: 'info' });
    }
    this.persistPlayer(p);
  }

  private handleMessage(accountId: string, ws: WebSocket, msg: ClientMessage) {
    const p = this.players.get(accountId);
    if (!p) return;
    const now = Date.now();
    const sql = this.ctx.storage.sql;

    switch (msg.type) {
      case 'move': {
        let nx = Math.max(40, Math.min(WORLD_WIDTH - 40, msg.x));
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
        if (Math.hypot(p.vx, p.vy) > 5) p.meditating = false;

        if (now - p.lastTeleportAt > 2500) {
          if (p.worldId === 'sect' && Math.hypot(p.x - SECT_TO_PVP_PORTAL.x, p.y - SECT_TO_PVP_PORTAL.y) <= SECT_TO_PVP_PORTAL.radius) {
            this.teleportToWorld(p, 'pvp', now);
          } else if (p.worldId === 'pvp' && Math.hypot(p.x - PVP_TO_SECT_PORTAL.x, p.y - PVP_TO_SECT_PORTAL.y) <= PVP_TO_SECT_PORTAL.radius) {
            this.teleportToWorld(p, 'sect', now);
          }
        }
        break;
      }

      case 'teleport_world':
        this.teleportToWorld(p, msg.target, now);
        break;
      case 'get_leaderboard':
        ws.send(JSON.stringify({ type: 'leaderboard_update', leaderboard: this.getLeaderboard() }));
        break;
      case 'change_skin': {
        const found = SKINS.find((s) => s.id === msg.skinId);
        if (!found) return;
        p.skinId = found.id;
        this.persistPlayer(p);
        this.sendToPlayer(p.id, { type: 'toast', text: `Đã đổi ngoại hình: ${found.label}!`, tone: 'gold' });
        break;
      }
      case 'change_weapon': {
        const foundW = WEAPONS.find((w) => w.id === msg.weaponId);
        if (!foundW) return;
        p.weaponId = foundW.id;
        p.cooldowns = {};
        p.comboCount = 0;
        this.persistPlayer(p);
        this.sendToPlayer(p.id, { type: 'toast', text: `Đã chuyển tu ${foundW.sectName} (${foundW.weaponLabel})!`, tone: 'gold' });
        break;
      }
      case 'toggle_fly':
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
        p.meditating = false;
        this.runBasicAttack(p, msg.aimAngle, now);
        break;
      }
      case 'cast_skill':
        this.handleCastSkill(p, msg.skillId, msg.targetX, msg.targetY, msg.aimAngle, now);
        break;
      case 'draw_ink': {
        if (p.weaponId !== 'hoa' || !Array.isArray(msg.points) || msg.points.length < 2) return;
        const pts = msg.points.slice(0, 80).map((pt) => ({
          x: Math.max(0, Math.min(WORLD_WIDTH, Number(pt.x) || 0)),
          y: Math.max(0, Math.min(WORLD_HEIGHT, Number(pt.y) || 0)),
        }));
        const color = typeof msg.color === 'string' && /^#[0-9a-fA-F]{3,8}$/.test(msg.color) ? msg.color : '#ffe28a';
        const stroke: InkStrokeEvent = {
          id: crypto.randomUUID(),
          playerId: p.id,
          playerName: p.name,
          worldId: p.worldId,
          points: pts,
          color,
          width: 6,
          createdAt: now,
          expiresAt: now + 14000,
        };
        this.inkStrokes = this.inkStrokes.filter((s) => s.expiresAt > now).slice(-55);
        this.inkStrokes.push(stroke);
        for (const op of this.players.values()) {
          if (op.worldId === p.worldId) {
            this.sendToPlayer(op.id, { type: 'ink_stroke', stroke });
          }
        }
        if (msg.attack !== false) {
          this.runInkAttack(p, pts, color, now);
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
          const itemId = ent.name === 'Huyền Hỏa Thảo' ? 'huyen_hoa_thao' : 'linh_thao';
          p.inventory[itemId] = (p.inventory[itemId] || 0) + 1;
          ent.respawnAt = now + 12000;
          this.advanceQuest(p, 'herb', 1);
          this.pendingTexts.push({ id: crypto.randomUUID(), x: ent.x, y: ent.y - 24, text: `+1 ${ITEMS[itemId].name}`, color: '#58e396', kind: 'qi' });
        } else if (ent.kind === 'dummy' || ent.kind === 'demon_beast') {
          this.damageEntity(p, ent, this.getEffectiveAtk(p), false, now);
        }
        break;
      }
      case 'breakthrough': {
        const realm = REALMS[p.realmId];
        if (!realm || p.realmId >= REALMS.length - 1) return;
        if (p.tuVi < realm.maxTuVi && p.role !== 'admin') {
          this.sendToPlayer(p.id, { type: 'toast', text: 'Tu Vi chưa đủ 100%, hãy tiếp tục Tụ Khí!', tone: 'error' });
          return;
        }
        const nextRealm = REALMS[p.realmId + 1];
        const success = p.role === 'admin' || Math.random() <= realm.breakthroughRate;
        this.pendingVfx.push({ id: crypto.randomUUID(), kind: 'dotpha', x: p.x, y: p.y });
        p.breakthroughAnimUntil = now + 1200;
        if (success) {
          p.realmId += 1;
          p.tuVi = 0;
          this.computeStats(p, now);
          p.hp = p.maxHp;
          p.mp = p.maxMp;
          this.pendingTexts.push({ id: crypto.randomUUID(), x: p.x, y: p.y - 45, text: `ĐỘT PHÁ ${nextRealm.name.toUpperCase()}!`, color: '#f5c451', kind: 'system' });
          this.sendToPlayer(p.id, { type: 'toast', text: `Chúc mừng đột phá thành công lên ${nextRealm.name}!`, tone: 'gold' });
          this.pushChat('system', 'sys', 'Hệ Thống', 'Hệ Thống', '#f5c451', `Chúc mừng ${p.name} đột phá ${nextRealm.name}!`);
          this.broadcast({ type: 'leaderboard_update', leaderboard: this.getLeaderboard() });
        } else {
          p.tuVi = Math.round(realm.maxTuVi * 0.72);
          p.hp = Math.max(100, Math.round(p.hp * 0.7));
          this.sendToPlayer(p.id, { type: 'toast', text: 'Đột phá thất bại! Tổn hao 28% Tu Vi.', tone: 'error' });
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
        if (item.effect.buffDoublePillSec) p.doublePillUntil = Math.max(now, p.doublePillUntil) + item.effect.buffDoublePillSec * 1000;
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
        p.inventory[recipe.outputItemId] = (p.inventory[recipe.outputItemId] || 0) + recipe.outputQty;
        this.advanceQuest(p, 'craft_pill', 1);
        this.pendingVfx.push({ id: crypto.randomUUID(), kind: 'danhoi', x: p.x, y: p.y });
        this.sendToPlayer(p.id, { type: 'toast', text: `Luyện thành công ${recipe.outputQty}x ${ITEMS[recipe.outputItemId].name}!`, tone: 'gold' });
        break;
      }
      case 'upgrade_gongfa': {
        const gf = GONGFA_LIST.find((g) => g.id === msg.gongfaId);
        if (!gf) return;
        const lv = p.gongfa[gf.id] || 0;
        const cost = gf.baseCost * (lv + 1);
        if (lv >= gf.maxLevel || p.spiritStones < cost) return;
        p.spiritStones -= cost;
        p.gongfa[gf.id] = lv + 1;
        this.computeStats(p, now);
        this.sendToPlayer(p.id, { type: 'toast', text: `Lĩnh ngộ ${gf.name} Tầng ${lv + 1}!`, tone: 'gold' });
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
        if (!item || msg.qty <= 0 || msg.pricePerUnit <= 0 || (p.inventory[msg.itemId] || 0) < msg.qty) return;
        p.inventory[msg.itemId] -= msg.qty;
        if (p.inventory[msg.itemId] <= 0) delete p.inventory[msg.itemId];
        sql.exec('INSERT INTO market_listings (id, seller_id, seller_name, item_id, qty, price_per_unit, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
          `mkt_${crypto.randomUUID().slice(0, 8)}`, p.id, p.name, msg.itemId, msg.qty, msg.pricePerUnit, now);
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
      // ADMIN COMMANDS
      case 'admin_get_accounts':
        if (p.role === 'admin') ws.send(JSON.stringify({ type: 'admin_accounts', accounts: this.getAdminAccountSummaries() }));
        break;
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
        ws.send(JSON.stringify({ type: 'admin_accounts', accounts: this.getAdminAccountSummaries() }));
        break;
      }
      case 'admin_teleport':
        if (p.role !== 'admin') return;
        if (msg.targetPlayerId) {
          const tp = this.players.get(msg.targetPlayerId);
          if (tp) {
            p.worldId = tp.worldId;
            p.x = tp.x + 60;
            p.y = tp.y;
          }
        } else {
          if (msg.worldId) p.worldId = msg.worldId;
          if (msg.x !== undefined && msg.y !== undefined) {
            p.x = msg.x;
            p.y = msg.y;
          }
        }
        break;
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
    for (const op of this.players.values()) {
      if (op.id !== p.id && op.worldId === p.worldId) {
        const tgt = { id: op.id, worldId: op.worldId, x: op.x, y: op.y, godMode: op.godMode, sectId: op.sectId };
        enemies.push(tgt);
        allies.push(tgt);
      }
    }
    const entities: CombatTarget[] = this.entities
      .filter((e) => e.worldId === p.worldId && (e.kind === 'dummy' || e.kind === 'demon_beast') && e.respawnAt <= now)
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
      pushVfx: (v) => this.pendingVfx.push(v),
      pushText: (t) => this.pendingTexts.push(t),
      toast: (text, tone) => this.sendToPlayer(p.id, { type: 'toast', text, tone }),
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

  private findNearestHostile(x: number, y: number, worldId: WorldId, maxRange: number): WorldEntityState | null {
    const now = Date.now();
    let best: WorldEntityState | null = null;
    let bestD = maxRange * maxRange;
    for (const e of this.entities) {
      if (e.worldId !== worldId || (e.kind !== 'dummy' && e.kind !== 'demon_beast') || e.respawnAt > now) continue;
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
    const reduced = victim.shieldUntil > now ? Math.round(amount * 0.5) : amount;
    victim.hp = Math.max(0, victim.hp - reduced);
    this.pendingTexts.push({ id: crypto.randomUUID(), x: victim.x, y: victim.y - 36, text: `-${reduced}`, color: isCrit ? '#ffbe55' : '#ff5268', kind: isCrit ? 'crit' : 'dmg' });
    if (victim.hp === 0) {
      victim.hp = victim.maxHp;
      victim.mp = victim.maxMp;
      victim.x = PVP_SPAWN.x;
      victim.y = PVP_SPAWN.y;
      attacker.pvpKills += 1;
      attacker.spiritStones += 150;
      attacker.tuVi = Math.min(attacker.maxTuVi, attacker.tuVi + 200);
      this.persistPlayer(attacker);
      this.persistPlayer(victim);
      this.sendToPlayer(victim.id, { type: 'toast', text: `Bạn đã bị ${attacker.name} đánh bại tại Đấu Trường PvP!`, tone: 'error' });
      this.sendToPlayer(attacker.id, { type: 'toast', text: `Đánh bại ${victim.name}! +150 Đá, +200 Tu Vi`, tone: 'gold' });
      this.pushChat('system', 'sys', 'Đấu Trường', 'PVP', '#ff5268', `${attacker.name} vừa đánh bại ${victim.name}!`);
      this.broadcast({ type: 'leaderboard_update', leaderboard: this.getLeaderboard() });
    }
  }

  private damageEntity(p: OnlinePlayer, ent: WorldEntityState, amount: number, isCrit: boolean, now: number) {
    ent.hp = Math.max(0, ent.hp - amount);
    ent.hitFlashUntil = now + 220;
    this.pendingTexts.push({ id: crypto.randomUUID(), x: ent.x, y: ent.y - 34, text: `-${amount}`, color: isCrit ? '#ffbe55' : '#ff6b7a', kind: isCrit ? 'crit' : 'dmg' });
    if (ent.hp === 0) {
      ent.respawnAt = now + (ent.kind === 'dummy' ? 5000 : 12000);
      const stones = ent.kind === 'dummy' ? 45 : 180;
      const tuVi = ent.kind === 'dummy' ? 60 : 210;
      p.spiritStones += stones;
      p.tuVi = Math.min(p.maxTuVi, p.tuVi + tuVi);
      if (ent.kind === 'demon_beast') {
        p.inventory['huyen_hoa_thao'] = (p.inventory['huyen_hoa_thao'] || 0) + 1;
        this.advanceQuest(p, 'kill_beast', 1);
      } else {
        this.advanceQuest(p, 'kill_dummy', 1);
      }
      this.pendingTexts.push({ id: crypto.randomUUID(), x: ent.x, y: ent.y - 56, text: `+${tuVi} Tu Vi +${stones} Đá`, color: '#58e396', kind: 'qi' });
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
      if (p.breakthroughAnimUntil > now) p.anim = 'breakthrough';
      else if (p.castAnimUntil > now) p.anim = 'cast';
      else if (p.flying) p.anim = 'ngukiem';
      else if (moving) p.anim = 'walk';
      else if (p.meditating || p.autoCultivate) p.anim = 'meditate';
      else p.anim = 'idle';

      if (now - p.lastQiGrantAt >= 1000) {
        p.lastQiGrantAt = now;
        const westHealing = p.worldId === 'pvp' && p.x <= 850 && p.y >= 920 && p.y <= 1160;
        p.hp = Math.min(p.maxHp, p.hp + Math.max(5, Math.round(p.maxHp * (westHealing ? 0.08 : 0.01))));
        p.mp = Math.min(p.maxMp, p.mp + Math.max(5, Math.round(p.maxMp * (westHealing ? 0.1 : 0.03))));
        if (p.meditating || p.autoCultivate) {
          const gained = Math.max(1, Math.round(p.qiPerSec * p.qiMultiplier));
          p.tuVi = Math.min(p.maxTuVi, p.tuVi + gained);
          if (p.worldId === 'sect' && getZoneAtPoint(p.x, p.y, 'sect').id === 'dai-dien') this.advanceQuest(p, 'meditate', 1);
          if (Math.floor(now / 1000) % 2 === 0) {
            this.pendingTexts.push({ id: crypto.randomUUID(), x: p.x, y: p.y - 44, text: `+${gained} Linh Khí`, color: '#58e396', kind: 'qi' });
          }
        }
      }
      if (p.autoCultivate && !moving && now - p.lastAutoAttackAt >= 2600) {
        const near = this.findNearestHostile(p.x, p.y, p.worldId, 340);
        if (near) {
          p.lastAutoAttackAt = now;
          if ((p.cooldowns['s2'] || 0) <= now && p.mp >= 90) this.handleCastSkill(p, 's2', near.x, near.y, undefined, now);
          else this.runBasicAttack(p, Math.atan2(near.y - p.y, near.x - p.x), now);
        }
      }
      if (now - p.lastSavedAt >= 10000) {
        p.lastSavedAt = now;
        this.persistPlayer(p);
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
        this.sendToPlayer(p.id, {
          type: 'tick',
          self: this.toPrivate(p),
          players: p.worldId === 'pvp' ? pvpPlayers : sectPlayers,
          entities: p.worldId === 'pvp' ? pvpEnts : sectEnts,
          vfx: vfx.length ? vfx : undefined,
          floatingTexts: floatingTexts.length ? floatingTexts : undefined,
        });
      }
    } else {
      this.pendingVfx.length = 0;
      this.pendingTexts.length = 0;
    }
  }
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    if (url.pathname.startsWith('/api/') || url.pathname === '/ws') {
      const stub = env.WORLD_DO.getByName('van-mong-main');
      return stub.fetch(request);
    }
    return env.ASSETS.fetch(request);
  },
};
