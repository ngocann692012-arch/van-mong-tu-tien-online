import http from 'node:http';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import cors from 'cors';
import { WebSocketServer } from 'ws';
import { resolveAllowedSkin, resolveAllowedWeapon } from '../../shared/gameData.js';
import type { ClientMessage } from '../../shared/protocol.js';
import { createStarterCharacter, db, hashPassword, verifyPassword } from './db.js';
import { GameWorld } from './world.js';

const PORT = Number(process.env.PORT || 3001);
const app = express();
app.use(cors());
app.use(express.json());

function extractIp(req: express.Request): string {
  const cf = req.headers['cf-connecting-ip'];
  const xff = req.headers['x-forwarded-for'];
  const raw =
    (typeof cf === 'string' && cf) ||
    (typeof xff === 'string' && xff.split(',')[0]) ||
    req.socket?.remoteAddress ||
    req.ip ||
    '';
  return String(raw).trim().replace(/^::ffff:/, '');
}

function getBannedIpRecord(ip: string): { ip: string; reason: string } | undefined {
  if (!ip) return undefined;
  return db.prepare('SELECT ip, reason FROM banned_ips WHERE ip = ?').get(ip) as { ip: string; reason: string } | undefined;
}

function saveSession(token: string, accountId: string) {
  db.prepare('INSERT OR REPLACE INTO sessions (token, account_id, created_at) VALUES (?, ?, ?)').run(token, accountId, Date.now());
}

function getSessionAccountId(token: string, clientIp = ''): string | null {
  if (!token) return null;
  const row = db
    .prepare('SELECT s.account_id, a.banned, a.role FROM sessions s JOIN accounts a ON a.id = s.account_id WHERE s.token = ?')
    .get(token) as { account_id: string; banned?: number; role?: string } | undefined;
  if (!row || row.banned) return null;
  if (row.role !== 'admin' && getBannedIpRecord(clientIp)) return null;
  return row.account_id;
}

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, onlinePlayers: world.players.size });
});

app.get('/api/auth/session', (req, res) => {
  const token = String(req.query.token || '');
  const clientIp = extractIp(req);
  const accountId = getSessionAccountId(token, clientIp);
  if (!accountId) {
    res.status(401).json({ valid: false });
    return;
  }
  if (clientIp) {
    db.prepare('UPDATE accounts SET last_ip = ? WHERE id = ?').run(clientIp, accountId);
  }
  res.json({ valid: true, accountId });
});

app.post('/api/auth/logout', (req, res) => {
  const token = String((req.body as any)?.token || '');
  if (token) db.prepare('DELETE FROM sessions WHERE token = ?').run(token);
  res.json({ ok: true });
});

app.post('/api/auth/forgot', (req, res) => {
  const clientIp = extractIp(req);
  const { hintName, note } = req.body || {};
  const cleanHint = String(hintName || '').trim().slice(0, 32);
  const cleanNote = String(note || '').trim().slice(0, 120);
  if (cleanHint.length < 2) {
    res.status(400).json({ error: 'Vui lòng nhập tên nhân vật / gợi ý >= 2 ký tự để Admin đối chiếu.' });
    return;
  }
  const byName = db
    .prepare(
      "SELECT a.id FROM accounts a JOIN characters c ON c.account_id = a.id WHERE a.is_guest = 0 AND (lower(c.name) LIKE lower(?) OR lower(a.username) LIKE lower(?)) ORDER BY a.last_seen_at DESC LIMIT 1"
    )
    .get(`%${cleanHint}%`, `%${cleanHint}%`) as { id: string } | undefined;
  const byIp = clientIp
    ? (db.prepare('SELECT id FROM accounts WHERE last_ip = ? AND is_guest = 0 ORDER BY last_seen_at DESC LIMIT 1').get(clientIp) as { id: string } | undefined)
    : undefined;
  const reqId = crypto.randomUUID();
  db.prepare(
    "INSERT INTO recovery_requests (id, hint_name, note, matched_account_id, client_ip, status, created_at) VALUES (?, ?, ?, ?, ?, 'pending', ?)"
  ).run(reqId, cleanHint, cleanNote, byName?.id || byIp?.id || null, clientIp, Date.now());
  for (const adm of world.players.values()) {
    if (adm.role === 'admin' && adm.ws.readyState === 1) {
      adm.ws.send(JSON.stringify({ type: 'toast', text: `🔑 Có yêu cầu Quên TK/MK mới từ "${cleanHint}" — hãy kiểm tra Admin Panel!`, tone: 'gold' }));
    }
  }
  res.json({ requestId: reqId, status: 'pending' });
});

app.get('/api/auth/forgot-status', (req, res) => {
  const reqId = String(req.query.requestId || '');
  if (!reqId) {
    res.status(400).json({ error: 'Missing requestId' });
    return;
  }
  const row = db
    .prepare('SELECT status, resolved_username, temp_password FROM recovery_requests WHERE id = ?')
    .get(reqId) as { status: string; resolved_username: string; temp_password: string } | undefined;
  if (!row) {
    res.status(404).json({ error: 'Không tìm thấy yêu cầu!' });
    return;
  }
  res.json({
    status: row.status,
    resolvedUsername: row.status === 'approved' ? row.resolved_username : undefined,
    tempPassword: row.status === 'approved' ? row.temp_password : undefined,
  });
});

app.get('/api/auth/status', (_req, res) => {
  const row = db.prepare("SELECT COUNT(*) as c FROM accounts WHERE role = 'admin'").get() as { c: number };
  res.json({ hasAdmin: row.c > 0 });
});

app.post('/api/auth/register', (req, res) => {
  const clientIp = extractIp(req);
  const ipBan = getBannedIpRecord(clientIp);
  if (ipBan) {
    res.status(403).json({ error: `IP của bạn đã bị Ban Vĩnh Viễn (${ipBan.reason || 'Khóa IP'}) — không thể tạo tài khoản mới!` });
    return;
  }
  const { username, password, displayName, skinId, weaponId } = req.body || {};
  const uname = String(username || '').trim().toLowerCase();
  const pwd = String(password || '');
  const dname = String(displayName || username || '').trim().slice(0, 18);

  if (uname.length < 3 || pwd.length < 4 || dname.length < 2) {
    res.status(400).json({ error: 'Tài khoản >= 3 ký tự, mật khẩu >= 4 ký tự, đạo hiệu >= 2 ký tự.' });
    return;
  }

  const existing = db.prepare('SELECT id FROM accounts WHERE username = ?').get(uname);
  if (existing) {
    res.status(409).json({ error: 'Tên tài khoản đã có đạo hữu sử dụng!' });
    return;
  }

  // First registered non-guest account becomes ADMIN automatically!
  const adminCheck = db.prepare("SELECT COUNT(*) as c FROM accounts WHERE role = 'admin'").get() as { c: number };
  const role = adminCheck.c === 0 ? 'admin' : 'player';
  const resolvedSkin = resolveAllowedSkin(skinId, role);
  const validWeapon = resolveAllowedWeapon(weaponId, role);

  const id = crypto.randomUUID();
  const now = Date.now();
  db.prepare('INSERT INTO accounts (id, username, password_hash, display_name, role, is_guest, last_ip, created_at, last_seen_at) VALUES (?, ?, ?, ?, ?, 0, ?, ?, ?)').run(
    id,
    uname,
    hashPassword(pwd),
    dname,
    role,
    clientIp,
    now,
    now
  );
  createStarterCharacter(id, dname, false, resolvedSkin, validWeapon);

  const token = crypto.randomUUID();
  saveSession(token, id);
  res.json({ token, accountId: id, displayName: dname, role });
});

app.post('/api/auth/login', (req, res) => {
  const clientIp = extractIp(req);
  const ipBan = getBannedIpRecord(clientIp);
  const { username, password } = req.body || {};
  const uname = String(username || '').trim().toLowerCase();
  const pwd = String(password || '');

  const row = db.prepare('SELECT * FROM accounts WHERE username = ?').get(uname) as any;
  if (!row || !verifyPassword(pwd, row.password_hash)) {
    res.status(401).json({ error: 'Sai tài khoản hoặc mật khẩu!' });
    return;
  }
  if (row.banned) {
    res.status(403).json({ error: `Tài khoản đã bị Admin phong ấn: ${row.ban_reason || 'Vi phạm quy tắc'}` });
    return;
  }
  if (ipBan && row.role !== 'admin') {
    res.status(403).json({ error: `IP của bạn đã bị Ban Vĩnh Viễn (${ipBan.reason || 'Khóa IP'}) cho đến khi được mở ban!` });
    return;
  }
  if (clientIp) {
    db.prepare('UPDATE accounts SET last_ip = ? WHERE id = ?').run(clientIp, row.id);
  }

  const token = crypto.randomUUID();
  saveSession(token, row.id);
  res.json({ token, accountId: row.id, displayName: row.display_name, role: row.role });
});

app.post('/api/auth/guest', (req, res) => {
  const clientIp = extractIp(req);
  const ipBan = getBannedIpRecord(clientIp);
  if (ipBan) {
    res.status(403).json({ error: `IP của bạn đã bị Ban Vĩnh Viễn (${ipBan.reason || 'Khóa IP'}) — không thể tạo tài khoản mới!` });
    return;
  }
  const { displayName, preset, skinId, weaponId } = req.body || {};
  const suffix = Math.floor(100 + Math.random() * 899);
  const dname = String(displayName || '').trim().slice(0, 18) || (preset === 'lampham' ? 'Lâm Phàm' : `Đạo Hữu ${suffix}`);
  const guestSkin = resolveAllowedSkin(skinId, 'player');
  const validWeapon = resolveAllowedWeapon(weaponId, 'player');
  const id = crypto.randomUUID();
  const uname = `guest_${id.slice(0, 10)}`;
  const now = Date.now();

  db.prepare('INSERT INTO accounts (id, username, password_hash, display_name, role, is_guest, last_ip, created_at, last_seen_at) VALUES (?, ?, ?, ?, ?, 1, ?, ?, ?)').run(
    id,
    uname,
    hashPassword(id),
    dname,
    'player',
    clientIp,
    now,
    now
  );
  createStarterCharacter(id, dname, preset === 'lampham', guestSkin, validWeapon);

  const token = crypto.randomUUID();
  saveSession(token, id);
  res.json({ token, accountId: id, displayName: dname, guestUsername: uname });
});

// Serve built client in production if present
const clientDist = path.resolve(process.cwd(), '..', 'client', 'dist');
if (fs.existsSync(clientDist)) {
  app.use(express.static(clientDist));
}

const server = http.createServer(app);
const wss = new WebSocketServer({ server, path: '/ws' });
const world = new GameWorld();
world.start();

wss.on('connection', (ws, req) => {
  const url = new URL(req.url || '/', `http://localhost:${PORT}`);
  const token = url.searchParams.get('token') || '';
  const cf = req.headers['cf-connecting-ip'];
  const xff = req.headers['x-forwarded-for'];
  const wsIp = String((typeof cf === 'string' && cf) || (typeof xff === 'string' && xff.split(',')[0]) || req.socket?.remoteAddress || '')
    .trim()
    .replace(/^::ffff:/, '');
  const accountId = getSessionAccountId(token, wsIp);

  if (!accountId) {
    ws.close(4001, 'Unauthorized');
    return;
  }
  if (wsIp) {
    db.prepare('UPDATE accounts SET last_ip = ? WHERE id = ?').run(wsIp, accountId);
  }

  world.addPlayer(accountId, ws);

  ws.on('message', (raw) => {
    try {
      const msg = JSON.parse(raw.toString()) as ClientMessage;
      world.handleMessage(accountId, msg);
    } catch {
      // ignore malformed messages
    }
  });

  ws.on('close', () => {
    world.removePlayer(accountId);
  });
});

server.listen(PORT, () => {
  console.log(`Vân Mộng Tu Tiên Online Server listening on http://localhost:${PORT}`);
});
