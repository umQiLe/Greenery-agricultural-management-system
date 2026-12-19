'use strict';

class ClientError extends Error {
  constructor(message, status=400) {
    super(message);
    this.status = status;
  }
}

function check(condition, message='Check the submitted fields.', status=400) {
  if (!condition) throw new ClientError(message, status);
}
function text(value, max, optional=false) {
  check(typeof value === 'string' && value.length <= max && (optional || value.trim()));
  return value.trim();
}
function choice(value, options) {
  check(options.includes(value));
  return value;
}
const products = ['cabbage','ginger','broccoli','carrot','corn'];
const topics = ['Farm suggestions','Farm Hub','Community','Learning','Plans and profile','Other'];
const lessons = new Map([
  ['fundamentals',5], ['pests',3], ['sustainable',3], ['precision',3], ['production',3], ['sensors',3]
]);

function validate(key, data) {
  if (key === 'plan') return choice(data,['Free','Growth','Harvest']);
  if (key === 'market.saved' || key.startsWith('learning.')) {
    check(Array.isArray(data) && new Set(data).size === data.length);
    if (key === 'market.saved') return data.map(id => choice(id, products));
    const count = lessons.get(key.slice('learning.'.length));
    check(count && data.every(i => Number.isInteger(i) && i >= 0 && i < count));
    return data;
  }
  if (key === 'supportDraft' && data === null) return null;
  check(data && typeof data === 'object' && !Array.isArray(data));
  if (key === 'supportDraft') return {topic:choice(data.topic,topics), message:text(data.message,3000)};
  if (key === 'profile') return {
    name:text(data.name,50), bio:text(data.bio,500,true),
    country:choice(data.country,['','Malaysia','Singapore','China','Indonesia','Thailand','Other'])
  };
  check(key === 'farm');
  const temperature = text(data.temperature,16);
  const degrees = Number(temperature);
  check(Number.isFinite(degrees) && degrees >= -60 && degrees <= 60 && Number.isInteger(degrees * 10));
  return {
    town:text(data.town,80), temperature:String(degrees),
    humidity:choice(data.humidity,['Low','Medium','High']),
    soil:choice(data.soil,['Sandy','Loam','Clay','Other']),
    previous:choice(data.previous,['','Okra','Spinach','Radish'])
  };
}

function records(db) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS preferences(
      owner INTEGER REFERENCES users ON DELETE CASCADE, name TEXT, value TEXT NOT NULL,
      revision INTEGER NOT NULL, PRIMARY KEY(owner,name)
    );
    CREATE TABLE IF NOT EXISTS posts(
      id INTEGER PRIMARY KEY AUTOINCREMENT, owner INTEGER REFERENCES users ON DELETE CASCADE,
      topic TEXT NOT NULL, content TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS replies(
      id INTEGER PRIMARY KEY AUTOINCREMENT, owner INTEGER REFERENCES users ON DELETE CASCADE,
      post INTEGER REFERENCES posts ON DELETE CASCADE, message TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS replies_by_post ON replies(post);
    CREATE TABLE IF NOT EXISTS reactions(
      owner INTEGER REFERENCES users ON DELETE CASCADE, post INTEGER REFERENCES posts ON DELETE CASCADE,
      reaction TEXT, PRIMARY KEY(post,owner)
    );
    CREATE TABLE IF NOT EXISTS offers(
      id INTEGER PRIMARY KEY AUTOINCREMENT, owner INTEGER REFERENCES users ON DELETE CASCADE,
      product TEXT, side TEXT, name TEXT, cents INTEGER, location TEXT, contact TEXT, date INTEGER
    );
    CREATE INDEX IF NOT EXISTS offers_by_product ON offers(product,id);
    CREATE TABLE IF NOT EXISTS tickets(
      id INTEGER PRIMARY KEY AUTOINCREMENT, owner INTEGER REFERENCES users ON DELETE CASCADE,
      topic TEXT, message TEXT, created INTEGER, reply TEXT, closed INTEGER DEFAULT 0
    );
  `);
  const sql = query => db.prepare(query);
  function state(owner) {
    const values = {}, versions = {};
    for (const row of sql('SELECT name,value,revision FROM preferences WHERE owner=?').all(owner)) {
      values[row.name] = JSON.parse(row.value);
      versions[row.name] = row.revision;
    }
    return {values,versions};
  }
  function save(owner, body) {
    const key = text(body.key,50);
    const value = validate(key, body.value);
    const version = body.version;
    check(Number.isSafeInteger(version) && version >= 0);
    db.exec('BEGIN IMMEDIATE');
    try {
      const previous = sql('SELECT revision FROM preferences WHERE owner=? AND name=?').get(owner,key);
      check((previous?.revision || 0) === version, 'This record changed elsewhere. Reload before saving again.',409);
      sql(`INSERT INTO preferences(owner,name,value,revision) VALUES(?,?,?,?)
           ON CONFLICT(owner,name) DO UPDATE SET value=excluded.value,revision=excluded.revision`)
        .run(owner,key,JSON.stringify(value),version+1);
      if (key === 'profile') sql('UPDATE users SET name=? WHERE id=?').run(value.name,owner);
      db.exec('COMMIT');
      return {value,version:version+1};
    } catch (error) {
      db.exec('ROLLBACK');
      throw error;
    }
  }

  function handle(path, query, user, body) {
    const owner = user.id;
    const admin = Number(user.admin);
    const id = body?.id;
    const action = body?.action;
    const ok = {ok:true};
    function requireId() {
      check(Number.isSafeInteger(id) && id > 0);
    }
    function changed(result) {
      check(result.changes === 1,'Item unavailable or permission denied.',404);
      return ok;
    }
    if (path === '/preferences' && body) return save(owner,body);
    if (path === '/community') {
      if (!body) {
        const posts = sql(`SELECT p.id, u.name AS username,p.content,p.topic,p.owner=? AS mine,r.reaction
          FROM posts p JOIN users u ON p.owner=u.id LEFT JOIN reactions r ON r.post=p.id AND r.owner=?
          ORDER BY p.id DESC LIMIT 200`).all(owner,owner);
        const lookup = new Map();
        for (const post of posts) {
          post.tags = [post.topic];
          post.mine = Boolean(post.mine);
          post.replies = [];
          lookup.set(post.id,post);
        }
        const replies = sql(`SELECT r.id,r.post,r.message AS text,u.name AS username,r.owner=? AS mine
          FROM replies r JOIN users u ON u.id=r.owner
          WHERE r.post IN (SELECT id FROM posts ORDER BY id DESC LIMIT 200) ORDER BY r.id`).all(owner);
        for (const row of replies) lookup.get(row.post)?.replies.push({...row,mine:Boolean(row.mine)});
        return {posts};
      }
      if (action === 'post') {
        const topic = choice(body.topic,['Question','Growing tips','Promotion','Farm update']);
        sql('INSERT INTO posts(owner,topic,content) VALUES(?,?,?)').run(owner,topic,text(body.content,1000));
        return ok;
      }
      requireId();
      if (action === 'deleteReply') return changed(sql('DELETE FROM replies WHERE id=? AND (owner=? OR ?)').run(id,owner,admin));
      if (action === 'deletePost') return changed(sql('DELETE FROM posts WHERE id=? AND (owner=? OR ?)').run(id,owner,admin));
      check(sql('SELECT id FROM posts WHERE id=?').get(id),'That post is no longer available.',404);
      if (action === 'reply') {
        sql('INSERT INTO replies(owner,post,message) VALUES(?,?,?)').run(owner,id,text(body.text,500));
      } else {
        check(action === 'react');
        choice(body.reaction,['like','dislike',null]);
        if (body.reaction === null) sql('DELETE FROM reactions WHERE owner=? AND post=?').run(owner,id);
        else sql('INSERT OR REPLACE INTO reactions(owner,post,reaction) VALUES(?,?,?)').run(owner,id,body.reaction);
      }
      return ok;
    }
    if (path === '/offers') {
      const product = choice(body ? body.product : query.get('product'),products);
      if (!body) return {offers:sql(`SELECT id,side,name,cents/100.0 AS price,location,contact,date,owner=? AS mine
        FROM offers WHERE product=? ORDER BY id DESC LIMIT 250`).all(owner,product)
        .map(row => ({...row,mine:Boolean(row.mine)}))};
      if (action === 'delete') {
        requireId();
        return changed(sql('DELETE FROM offers WHERE id=? AND product=? AND (owner=? OR ?)').run(id,product,owner,admin));
      }
      check(action === 'add');
      const side = choice(body.side,['buy','sell']);
      const price = body.price;
      check(Number.isFinite(price) && price >= .01 && price <= 99999 && Math.abs(Math.round(price*100)-price*100) < 1e-7);
      const phone = text(body.contact,16);
      check(/^\+?[0-9]{7,15}$/.test(phone),'Enter a valid phone number.');
      const location = side === 'sell' ? text(body.location,100) : '';
      sql('INSERT INTO offers(owner,product,side,name,cents,location,contact,date) VALUES(?,?,?,?,?,?,?,?)')
        .run(owner,product,side,text(body.name,60),Math.round(price*100),location,phone,Date.now());
      return ok;
    }
    if (path === '/tickets') {
      if (!body) return {tickets:sql(`SELECT t.id,u.name AS username,t.topic,t.message,t.created,t.reply,t.closed
        FROM tickets t JOIN users u ON t.owner=u.id WHERE t.owner=? OR ? ORDER BY t.closed,t.id DESC LIMIT 250`)
        .all(owner,admin).map(row => ({...row,closed:Boolean(row.closed)}))};
      if (action === 'create') {
        sql('INSERT INTO tickets(owner,topic,message,created) VALUES(?,?,?,?)')
          .run(owner,choice(body.topic,topics),text(body.message,3000),Date.now());
        return ok;
      }
      check(admin,'Administrator access required.',403);
      requireId();
      check(action === 'reply' && typeof body.closed === 'boolean');
      return changed(sql('UPDATE tickets SET reply=?,closed=? WHERE id=?').run(text(body.reply,3000),Number(body.closed),id));
    }
    throw new ClientError('Unknown action.',404);
  }
  return {state,handle};
}
module.exports = {records, ClientError, check, text};
