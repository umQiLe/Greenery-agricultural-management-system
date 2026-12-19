'use strict';
const {DatabaseSync} = require('node:sqlite');
const {randomBytes,createHash,scrypt,timingSafeEqual} = require('node:crypto');
const derive = require('node:util').promisify(scrypt);
const {records,ClientError,check,text} = require('./records.cjs');

const day = 86400000;
const digest = value => createHash('sha256').update(value).digest('hex');
const compute = (value,salt) => derive(value,salt,64,{N:32768,r:8,p:3,maxmem:64*1024*1024});

async function jsonBody(req) {
  check(req.headers['content-type']?.split(';')[0] === 'application/json','Expected JSON.',415);
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    check(size <= 24576,'Message too long.',413);
    chunks.push(chunk);
  }
  let body;
  try { body = JSON.parse(Buffer.concat(chunks).toString('utf8')); }
  catch { throw new ClientError('Malformed input.'); }
  check(body && typeof body === 'object' && !Array.isArray(body));
  return body;
}

function service({database,origin,billing}={}) {
  if (origin && (new URL(origin).origin !== origin || !origin.startsWith('https://'))) {
    throw new Error('Configure an HTTPS origin without a path or trailing slash.');
  }
  const db = new DatabaseSync(database);
  db.exec(`
    PRAGMA foreign_keys=ON;
    PRAGMA busy_timeout=5000;
    PRAGMA journal_mode=WAL;
    CREATE TABLE IF NOT EXISTS users(
      id INTEGER PRIMARY KEY AUTOINCREMENT, handle TEXT UNIQUE NOT NULL,
      name TEXT NOT NULL, salt BLOB NOT NULL, verifier BLOB NOT NULL,
      admin INTEGER NOT NULL DEFAULT 0
    );
    CREATE TABLE IF NOT EXISTS sessions(
      digest TEXT PRIMARY KEY, owner INTEGER REFERENCES users ON DELETE CASCADE, expires INTEGER
    );
    CREATE INDEX IF NOT EXISTS session_expiry ON sessions(expires);
  `);
  const data = records(db);
  const sql = query => db.prepare(query);
  const payments = billing?.(db,origin);
  const name = origin ? '__Host-greenery' : 'greenery_local';
  const cookie = (value,seconds) =>
    name+'='+value+'; Path=/; HttpOnly; SameSite=Lax; Max-Age='+seconds+(origin ? '; Secure' : '');
  const attemptCounts = new Map();
  let inflight = 0;

  function limit(key, max) {
    const now = Date.now();
    let entry = attemptCounts.get(key);
    if (!entry || entry.expires < now) {
      if (attemptCounts.size >= 5000) {
        for (const [k,v] of attemptCounts) if (v.expires < now) attemptCounts.delete(k);
        check(attemptCounts.size < 5000,'Please retry later.',429);
      }
      entry = {count:0,expires:now+60000};
      attemptCounts.set(key,entry);
    }
    check(++entry.count <= max,'Too many requests. Try again in one minute.',429);
  }
  function grantAdmin(handle) {
    const changed = sql('UPDATE users SET admin=1 WHERE handle=?').run(handle.toLowerCase()).changes;
    if (!changed) throw new Error('No matching member.');
  }
  async function signIn(body, create, res, ip) {
    const handle = text(body.handle,32).toLowerCase();
    check(/^[a-z][a-z0-9_]{2,31}$/.test(handle),'Use 3–32 letters, digits or underscores, starting with a letter.');
    check(typeof body.password === 'string' && body.password.trim().length >= 12 && body.password.length <= 128,
      'Use a password between 12 and 128 characters.');
    limit('source:'+ip,30);
    limit('handle:'+handle,8);
    check(inflight < 4,'Please retry shortly.',429);
    const row = sql('SELECT id,salt,verifier FROM users WHERE handle=?').get(handle);
    const salt = create || !row ? randomBytes(16) : row.salt;
    let verifier;
    inflight++;
    try { verifier = await compute(body.password,salt); }
    finally { inflight--; }
    let owner;
    if (create) {
      const result = sql('INSERT OR IGNORE INTO users(handle,name,salt,verifier) VALUES(?,?,?,?)')
        .run(handle,text(body.name,50),salt,verifier);
      check(result.changes,'That username is unavailable.',409);
      owner = result.lastInsertRowid;
    } else {
      check(row && timingSafeEqual(row.verifier,verifier),'Check your username and password.',401);
      owner = row.id;
    }
    const id = randomBytes(32).toString('hex');
    sql('DELETE FROM sessions WHERE expires <= ?').run(Date.now());
    sql('INSERT INTO sessions VALUES(?,?,?)').run(digest(id),owner,Date.now()+7*day);
    res.setHeader('Set-Cookie',cookie(id,7*86400));
    return {ok:true};
  }
  async function route(req,res) {
    const expected = origin || 'http://127.0.0.1:'+req.socket.localPort;
    check(req.headers.host === new URL(expected).host,'Use the configured server address.',403);
    const url = new URL(req.url,expected);
    const path = url.pathname.slice(4);
    const write = req.method === 'POST';
    check(write || req.method === 'GET','Unsupported request.',405);
    if (write) check(req.headers.origin === expected,'Reload from the site before making changes.',403);
    const body = write ? await jsonBody(req) : null;
    const raw = (req.headers.cookie || '').split(';').map(v => v.trim()).find(v => v.startsWith(name+'='));
    const hash = raw ? digest(raw.slice(name.length+1)) : null;
    const user = hash && sql(`SELECT u.id,u.handle,u.name,u.admin FROM sessions s JOIN users u ON s.owner=u.id
      WHERE s.digest=? AND s.expires>?`).get(hash,Date.now());
    if (user) user.admin = Boolean(user.admin);
    if (path === '/state' && !write) {
      return user ? {member:user,...data.state(user.id),billing:!!payments} : {member:null};
    }
    if (write && ['/register','/login'].includes(path)) {
      check(!user,'Sign out before switching accounts.',409);
      return signIn(body,path === '/register',res,req.socket.remoteAddress);
    }
    check(user,'Sign in again to continue.',401);
    check(req.headers['x-greenery-member'] === String(user.id),'Your account changed. Reload this page.',409);
    if (write && path === '/logout') {
      sql('DELETE FROM sessions WHERE digest=?').run(hash);
      res.setHeader('Set-Cookie',cookie('',0));
      return {ok:true};
    }
    if (write) limit('writes:'+user.id,120);
    if (path === '/billing' && payments) return payments(user,body);
    return data.handle(path,url.searchParams,user,body);
  }
  async function handle(req,res) {
    res.setHeader('Cache-Control','no-store');
    res.setHeader('Content-Type','application/json; charset=utf-8');
    res.setHeader('X-Content-Type-Options','nosniff');
    try { res.end(JSON.stringify(await route(req,res))); }
    catch (error) {
      const known = error instanceof ClientError;
      res.statusCode = known ? error.status : 500;
      res.end(JSON.stringify({error:known ? error.message : 'Unable to complete this request. Please retry.'}));
    }
  }
  return {handle,grantAdmin,close:()=>db.close()};
}
module.exports = {service};
