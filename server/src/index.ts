import http from 'node:http';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import cors from 'cors';
import { WebSocketServer } from 'ws';
import { resolveAllowedSkin } from '../../shared/gameData.js';
import type { ClientMessage } from '../../shared/protocol.js';
import { createStarterCharacter, db, hashPassword, verifyPassword } from './db.js';
import { GameWorld } from './world.js';

const PORT = Number(process.env.PORT || 3001);
const app = express();
app.use(cors());
app.use(express.json());

function saveSession(token: string, accountId: string) {
  db.prepare('INSERT OR REPLACE INTO sessions (token, account_id, created_at) VALUES (?, ?, ?)').run(token, accountId, Date.now());
}

function getSessionAccountId(token: string): string | null {
  if (!token) return null;
  const row = db
    .prepare('SELECT s.account_id, a.banned FROM sessions s JOIN accounts a ON a.id = s.account_id WHERE s.token = ?')
    .get(token) as { account_id: string; banned?: number } | undefined;
  if (!row || row.banned) return null;
  return row.account_id;
}

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, onlinePlayers: world.players.size });
});

app.get('/api/auth/session', (req, res) => {
  const token = String(req.query.token || '');
  const accountId = getSessionAccountId(token);
  if (!accountId) {
    res.status(401).json({ valid: false });
    return;
  }
  res.json({ valid: true, accountId });
});

app.post('/api/auth/logout', (req, res) => {
  const token = String((req.body as any)?.token || '');
  if (token) db.prepare('DELETE FROM sessions WHERE token = ?').run(token);
  res.json({ ok: true });
});

app.get('/api/auth/status', (_req, res) => {
  const row = db.prepare("SELECT COUNT(*) as c FROM accounts WHERE role = 'admin'").get() as { c: number };
  res.json({ hasAdmin: row.c > 0 });
});

app.post('/api/auth/register', (req, res) => {
  const { username, password, displayName, skinId, weaponId } = req.body || {};
  const uname = String(username || '').trim().toLowerCase();
  const pwd = String(password || '');
  const dname = String(displayName || username || '').trim().slice(0, 18);
  const validSkin = resolveAllowedSkin(skinId, 'player');
  const validWeapon = typeof weaponId === 'string' && weaponId ? weaponId : 'kiem';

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

  const id = crypto.randomUUID();
  const now = Date.now();
  db.prepare('INSERT INTO accounts (id, username, password_hash, display_name, role, is_guest, created_at, last_seen_at) VALUES (?, ?, ?, ?, ?, 0, ?, ?)').run(
    id,
    uname,
    hashPassword(pwd),
    dname,
    role,
    now,
    now
  );
  createStarterCharacter(id, dname, false, resolvedSkin, validWeapon);

  const token = crypto.randomUUID();
  saveSession(token, id);
  res.json({ token, accountId: id, displayName: dname, role });
});

app.post('/api/auth/login', (req, res) => {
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

  const token = crypto.randomUUID();
  saveSession(token, row.id);
  res.json({ token, accountId: row.id, displayName: row.display_name, role: row.role });
});

app.post('/api/auth/guest', (req, res) => {
  const { displayName, preset, skinId, weaponId } = req.body || {};
  const suffix = Math.floor(100 + Math.random() * 899);
  const dname = String(displayName || '').trim().slice(0, 18) || (preset === 'lampham' ? 'Lâm Phàm' : `Đạo Hữu ${suffix}`);
  const validSkin = resolveAllowedSkin(skinId, 'player');
  const validWeapon = typeof weaponId === 'string' && weaponId ? weaponId : 'kiem';
  const id = crypto.randomUUID();
  const uname = `guest_${id.slice(0, 10)}`;
  const now = Date.now();

  db.prepare('INSERT INTO accounts (id, username, password_hash, display_name, role, is_guest, created_at, last_seen_at) VALUES (?, ?, ?, ?, ?, 1, ?, ?)').run(
    id,
    uname,
    hashPassword(id),
    dname,
    'player',
    now,
    now
  );
  createStarterCharacter(id, dname, preset === 'lampham', validSkin, validWeapon);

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
  const accountId = getSessionAccountId(token);

  if (!accountId) {
    ws.close(4001, 'Unauthorized');
    return;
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
