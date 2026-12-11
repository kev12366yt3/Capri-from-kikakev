'use strict';

const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { exec } = require('child_process');

const HOST = process.env.HOST || '0.0.0.0';
const PREFERRED_PORT = Number(process.env.PORT || 4173);
let port = PREFERRED_PORT;
const DATA_DIR = process.env.SKYPORT_DATA_DIR || path.join(__dirname, 'data');
const DB_FILE = path.join(DATA_DIR, 'skyport.json');
const OWNER_ACCESS_CODE = process.env.OWNER_ACCESS_CODE || 'mikaisthebestandsoiseli';
const SESSION_COOKIE = 'skyport_session';
const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000;

fs.mkdirSync(DATA_DIR, { recursive: true });

function readDb() {
  try {
    return JSON.parse(fs.readFileSync(DB_FILE, 'utf8'));
  } catch (_) {
    return { users: {}, sessions: {}, ownerActions: [] };
  }
}

function writeDb(db) {
  fs.writeFileSync(DB_FILE, JSON.stringify(db, null, 2));
}

function hashPassword(password, salt) {
  return crypto.scryptSync(password, salt, 64).toString('hex');
}

function randomHex(bytes) {
  return crypto.randomBytes(bytes).toString('hex');
}

function timingSafeEqualText(a, b) {
  const left = Buffer.from(String(a));
  const right = Buffer.from(String(b));
  return left.length === right.length && crypto.timingSafeEqual(left, right);
}

function parseCookies(req) {
  const out = {};
  String(req.headers.cookie || '').split(';').forEach((part) => {
    const index = part.indexOf('=');
    if (index > -1) out[part.slice(0, index).trim()] = decodeURIComponent(part.slice(index + 1).trim());
  });
  return out;
}

function getSession(req, db) {
  const token = parseCookies(req)[SESSION_COOKIE];
  const session = token && db.sessions[token];
  if (!session || session.expiresAt <= Date.now()) {
    if (session) delete db.sessions[token];
    return null;
  }
  return session;
}

function requireUser(req, res, db) {
  const session = getSession(req, db);
  if (!session || !db.users[session.accountId]) {
    json(res, 401, { error: 'Sign in required.' });
    return null;
  }
  return { session, user: db.users[session.accountId] };
}

function requireOwner(req, res, db) {
  const auth = requireUser(req, res, db);
  if (!auth) return null;
  if (!auth.user.owner) {
    json(res, 403, { error: 'Owner access required.' });
    return null;
  }
  return auth;
}

function json(res, status, body) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(JSON.stringify(body));
}

function readJson(req) {
  return new Promise((resolve, reject) => {
    let body = '';
    req.on('data', (chunk) => {
      body += chunk;
      if (body.length > 1_000_000) reject(new Error('Request too large.'));
    });
    req.on('end', () => {
      try {
        resolve(body ? JSON.parse(body) : {});
      } catch (_) {
        reject(new Error('Invalid JSON.'));
      }
    });
  });
}

function sessionCookie(token) {
  return `${SESSION_COOKIE}=${encodeURIComponent(token)}; HttpOnly; SameSite=Strict; Path=/; Max-Age=${Math.floor(SESSION_TTL_MS / 1000)}${process.env.NODE_ENV === 'production' ? '; Secure' : ''}`;
}

function clearSessionCookie() {
  return `${SESSION_COOKIE}=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0`;
}

const mimeTypes = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon'
};

async function handleApi(req, res, db, pathname) {
  if (req.method === 'POST' && pathname === '/api/auth/signup') {
    const data = await readJson(req);
    const name = String(data.username || '').trim();
    const password = String(data.password || '');
    if (!/^[A-Za-z0-9_]{3,16}$/.test(name)) return json(res, 400, { error: 'Username must be 3–16 letters, numbers or underscores.' });
    if (password.length < 6 || password.length > 128) return json(res, 400, { error: 'Password must be 6–128 characters.' });
    const accountId = name.toLowerCase();
    if (db.users[accountId]) return json(res, 409, { error: 'That username is taken.' });
    const salt = randomHex(16);
    db.users[accountId] = { accountId, name, salt, passwordHash: hashPassword(password, salt), owner: false, admin: false, createdAt: Date.now() };
    const token = randomHex(32);
    db.sessions[token] = { accountId, expiresAt: Date.now() + SESSION_TTL_MS };
    writeDb(db);
    res.setHeader('Set-Cookie', sessionCookie(token));
    return json(res, 201, { accountId, name, owner: false, admin: false });
  }

  if (req.method === 'POST' && pathname === '/api/auth/login') {
    const data = await readJson(req);
    const accountId = String(data.username || '').trim().toLowerCase();
    const user = db.users[accountId];
    if (!user || !timingSafeEqualText(user.passwordHash, hashPassword(String(data.password || ''), user.salt))) {
      return json(res, 401, { error: 'Username or password is wrong.' });
    }
    const token = randomHex(32);
    db.sessions[token] = { accountId, expiresAt: Date.now() + SESSION_TTL_MS };
    writeDb(db);
    res.setHeader('Set-Cookie', sessionCookie(token));
    return json(res, 200, { accountId, name: user.name, owner: !!user.owner, admin: !!user.admin });
  }

  if (req.method === 'POST' && pathname === '/api/auth/logout') {
    const token = parseCookies(req)[SESSION_COOKIE];
    if (token) delete db.sessions[token];
    writeDb(db);
    res.setHeader('Set-Cookie', clearSessionCookie());
    return json(res, 200, { ok: true });
  }

  if (req.method === 'GET' && pathname === '/api/session') {
    const session = getSession(req, db);
    const user = session && db.users[session.accountId];
    return json(res, 200, user ? { authenticated: true, accountId: user.accountId, name: user.name, owner: !!user.owner, admin: !!user.admin } : { authenticated: false });
  }

  if (req.method === 'POST' && pathname === '/api/owner/unlock') {
    const auth = requireUser(req, res, db);
    if (!auth) return true;
    if (auth.user.accountId !== 'mika') return json(res, 403, { error: 'Owner access is reserved for the Mika account.' });
    const data = await readJson(req);
    if (!timingSafeEqualText(String(data.code || ''), OWNER_ACCESS_CODE)) return json(res, 401, { error: 'Incorrect owner code' });
    auth.user.owner = true;
    auth.user.admin = true;
    writeDb(db);
    return json(res, 200, { ok: true, owner: true, name: auth.user.name, accountId: auth.user.accountId });
  }

  if (req.method === 'POST' && pathname === '/api/owner/coins/grant') {
    const auth = requireOwner(req, res, db);
    if (!auth) return true;
    const data = await readJson(req);
    const amount = Math.floor(Number(data.amount));
    if (!Number.isSafeInteger(amount) || amount < 1) return json(res, 400, { error: 'Enter a positive whole-number coin grant.' });
    db.ownerActions.push({ type: 'coin_grant', accountId: auth.user.accountId, amount, at: Date.now() });
    writeDb(db);
    return json(res, 200, { ok: true, granted: amount });
  }

  if (req.method === 'POST' && pathname === '/api/owner/coins/delete-own') {
    const auth = requireOwner(req, res, db);
    if (!auth) return true;
    db.ownerActions.push({ type: 'delete_own_coins', accountId: auth.user.accountId, at: Date.now() });
    writeDb(db);
    return json(res, 200, { ok: true, balance: 0 });
  }

  if (req.method === 'POST' && pathname === '/api/owner/moderation') {
    const auth = requireOwner(req, res, db);
    if (!auth) return true;
    const data = await readJson(req);
    const action = String(data.action || '');
    const username = String(data.username || '').trim().toLowerCase();
    if (!['ban', 'unban', 'kick'].includes(action) || !/^[a-z0-9_]{3,16}$/.test(username)) return json(res, 400, { error: 'Invalid moderation action or username.' });
    if (username === auth.user.accountId) return json(res, 400, { error: 'You cannot moderate your own owner account.' });
    db.ownerActions.push({ type: 'moderation', action, username, game: String(data.game || '*').slice(0, 80), reason: String(data.reason || '').slice(0, 120), by: auth.user.accountId, at: Date.now() });
    writeDb(db);
    return json(res, 200, { ok: true });
  }

  if (req.method === 'PUT' && pathname === '/api/owner/skychat-key') {
    const auth = requireOwner(req, res, db);
    if (!auth) return true;
    const data = await readJson(req);
    const key = String(data.key || '').trim();
    if (key.length < 6 || key.length > 80) return json(res, 400, { error: 'SkyChat key must be 6–80 characters.' });
    db.ownerActions.push({ type: 'skychat_key', key, by: auth.user.accountId, at: Date.now() });
    writeDb(db);
    return json(res, 200, { ok: true });
  }

  if ((req.method === 'POST' || req.method === 'DELETE') && /^\/api\/owner\/leaderboards\/[a-z0-9_-]+$/.test(pathname)) {
    const auth = requireOwner(req, res, db);
    if (!auth) return true;
    const gameId = pathname.split('/').pop();
    db.ownerActions.push({ type: 'leaderboard', action: req.method === 'DELETE' ? 'clear' : 'manage', gameId, by: auth.user.accountId, at: Date.now() });
    writeDb(db);
    return json(res, 200, { ok: true });
  }

  if ((req.method === 'PUT' || req.method === 'DELETE') && /^\/api\/owner\/games\/[a-z0-9_-]+$/.test(pathname)) {
    const auth = requireOwner(req, res, db);
    if (!auth) return true;
    const gameId = pathname.split('/').pop();
    db.ownerActions.push({ type: 'game', action: req.method === 'DELETE' ? 'disable' : 'manage', gameId, by: auth.user.accountId, at: Date.now() });
    writeDb(db);
    return json(res, 200, { ok: true });
  }

  return json(res, 404, { error: 'API route not found.' });
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
  const db = readDb();
  if (req.method === 'GET' && url.pathname === '/api/health') {
    json(res, 200, { ok: true, service: 'skyport', ownerAccessAvailable: true });
    return;
  }
  if (url.pathname.startsWith('/api/')) {
    try {
      await handleApi(req, res, db, url.pathname);
    } catch (error) {
      json(res, 400, { error: error.message || 'Request failed.' });
    }
    return;
  }

  let relative = decodeURIComponent(url.pathname === '/' ? '/index.html' : url.pathname);
  relative = relative.replace(/^\/+/, '');
  const filePath = path.resolve(__dirname, relative);
  if (filePath !== __dirname && !filePath.startsWith(__dirname + path.sep)) {
    res.writeHead(403);
    res.end('Forbidden');
    return;
  }
  fs.readFile(filePath, (error, content) => {
    if (error) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Not found');
      return;
    }
    res.writeHead(200, { 'Content-Type': mimeTypes[path.extname(filePath).toLowerCase()] || 'application/octet-stream' });
    res.end(content);
  });
});

function openLocalBrowser(url) {
  if (process.env.OPEN_BROWSER === 'false') return;
  let command;
  if (process.platform === 'darwin') command = `open "${url}"`;
  else if (process.platform === 'win32') command = `start "" "${url}"`;
  else command = `xdg-open "${url}" >/dev/null 2>&1 &`;
  exec(command, () => {});
}

function start(portToTry) {
  server.once('error', (error) => {
    if (error.code === 'EADDRINUSE' && portToTry < PREFERRED_PORT + 20) {
      start(portToTry + 1);
      return;
    }
    console.error(`Could not start Skyport: ${error.message}`);
    process.exit(1);
  });
  server.listen(portToTry, HOST, () => {
    port = portToTry;
    const url = `http://localhost:${port}/#owner-access`;
    console.log(`Skyport is ready. OWNER ACCESS: ${url}`);
    openLocalBrowser(url);
  });
}

start(port);
