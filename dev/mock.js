// 구글 서비스를 흉내 내어 Code.gs 를 내 컴퓨터에서 실행합니다. 실제 드라이브에는 닿지 않습니다.
const vm = require('vm'), crypto = require('crypto'), zlib = require('zlib');
const build = require('./build');
// 구글 대신 쓰는 연습용 서명 열쇠
const pair = crypto.generateKeyPairSync('rsa', { modulusLength: 2048 }), other = crypto.generateKeyPairSync('rsa', { modulusLength: 2048 });
const ADMINS = ['admin@gmail.com', 'teacher@school-a.example', 'teacher@school-b.example'];
const CLIENT = 'dev-client.apps.googleusercontent.com', b64 = x => Buffer.from(x).toString('base64url');
function token(claims, o = {}) {
  const now = Math.floor(Date.now() / 1000), email = claims.email || '', hd = email.endsWith('@gmail.com') ? {} : { hd: email.split('@')[1] };
  const t = b64(JSON.stringify({ alg: 'RS256', kid: 'dev', ...o.head })) + '.' + b64(JSON.stringify({ iss: 'https://accounts.google.com', aud: CLIENT, iat: now, exp: now + 3600, email_verified: true, nonce: 'jgb.local', ...hd, ...claims }));
  return t + '.' + crypto.sign('sha256', Buffer.from(t), (o.forged ? other : pair).privateKey).toString('base64url');
}
module.exports = function (config = {}) {
  const files = new Map(), props = {}, cache = {}, sheets = new Map(), logs = [];
  // 연습용 구글 AI: 진짜로 요약하지 않고 정해 둔 글을 돌려줍니다.
  const ai = { key: 'practice-key-1234567890', code: 200, calls: [], text: '## 한눈에 보기\n모둠마다 동네의 장소를 조사했습니다.\n\n## 주요 내용\n- 시장에는 가게가 서른 개쯤 있습니다.\n- 도서관에는 책을 정리하는 번호가 있습니다.\n\n## 더 이야기해 볼 점\n- 장소마다 하는 일이 어떻게 다른지 견주어 보면 좋겠습니다.' };
  let n = 0;
  const blob = (bytes, type, name) => ({ getBytes: () => bytes, getDataAsString: () => Buffer.from(bytes).toString('utf8'), type, name });
  const node = (name, b) => {
    const f = { id: 'drivefolder' + ++n, name, trashed: false, getId: () => f.id, getName: () => f.name, setName: v => { f.name = v; return f; }, getUrl: () => 'https://drive.google.com/drive/folders/' + f.id,
      getParents: () => { const p = [files.get(f.parent) || root]; return { hasNext: () => p.length > 0, next: () => p.pop() }; }, setTrashed: v => { f.trashed = v; return f; },
      getBlob: () => b, moveTo: p => { for (let x = p; x; x = files.get(x.parent)) if (x === f) throw new Error('cycle'); f.parent = p.id; return f; },
      createFolder: x => Object.assign(node(x), { parent: f.id }), createFile: x => Object.assign(node(x.name, x), { parent: f.id }) };
    files.set(f.id, f); return f;
  };
  const root = node('내 드라이브');
  const get = id => { if (!files.has(id)) throw new Error('no file ' + id); return files.get(id); };
  const sheet = name => { const rows = []; const s = { rows, setName: v => { name = v; return s; }, getName: () => name, getLastRow: () => rows.length,
    appendRow: r => { if (r.some(c => String(c).length > 50000)) throw new Error('cell too long'); rows.push([...r]); },
    getRange: (r, c, h = 1) => ({ setValues: v => { v.forEach((row, i) => { if (row.some(x => String(x).length > 50000)) throw new Error('cell too long'); row.forEach((x, j) => { rows[r - 1 + i][c - 1 + j] = x; }); }); }, getValues: () => rows.slice(r - 1, r - 1 + h).map(x => [x[c - 1]]), setValue: v => { rows[r - 1][c - 1] = v; } }) }; return s; };
  const web = {};
  const ctx = vm.createContext({ console,
    DriveApp: { createFolder: x => node(x), getFolderById: get, getFileById: get, getRootFolder: () => root },
    SpreadsheetApp: { create: x => { const f = node(x), list = [sheet('시트1')];
      const ss = { getId: () => f.id, getSheets: () => list, insertSheet: v => { const s = sheet(v); list.push(s); return s; }, getSheetByName: v => list.find(s => s.getName() === v) };
      sheets.set(f.id, ss); return ss; }, openById: id => sheets.get(id), flush() {} },
    PropertiesService: { getScriptProperties: () => ({ getProperty: k => props[k] ?? null, setProperty: (k, v) => { props[k] = v; }, getProperties: () => ({ ...props }), deleteProperty: k => { delete props[k]; } }) },
    CacheService: { getScriptCache: () => ({ get: k => cache[k] ?? null, put: (k, v) => { if (String(v).length > 1e5) throw new Error('cache too big'); cache[k] = v; }, getAll: ks => Object.fromEntries(ks.filter(k => k in cache).map(k => [k, cache[k]])), putAll: o => Object.assign(cache, o) }) },
    LockService: { getScriptLock: () => ({ waitLock() {}, tryLock: () => true, releaseLock() {} }) },
    Utilities: { getUuid: () => crypto.randomUUID(), base64Encode: b => Buffer.from(b).toString('base64'), base64Decode: s => Buffer.from(s, 'base64'), gzip: b => blob(zlib.gzipSync(b.getBytes())), ungzip: b => blob(zlib.gunzipSync(b.getBytes())),
      newBlob: (b, t, n) => blob(typeof b === 'string' ? Buffer.from(b) : b, t, n), base64DecodeWebSafe: s => Buffer.from(s, 'base64url'), DigestAlgorithm: { SHA_256: 1 }, Charset: { UTF_8: 1 },
      computeDigest: (_, s) => [...crypto.createHash('sha256').update(s).digest()].map(b => b > 127 ? b - 256 : b), /* 구글처럼 음수 바이트 */ formatDate: d => new Date(+d + 9 * 36e5).toISOString().slice(0, 10) },
    UrlFetchApp: { fetch: (url, o) => {
      if (url === 'https://www.googleapis.com/oauth2/v3/certs') return { getContentText: () => JSON.stringify({ keys: [{ ...pair.publicKey.export({ format: 'jwk' }), kid: 'dev' }] }) };
      if (web[url]) { const w = web[url]; return { getResponseCode: () => w.code || 200, getHeaders: () => ({ 'Content-Type': w.type || 'text/html; charset=utf-8' }), getContentText: () => w.body, getContent: () => [...Buffer.from(w.body, 'base64')], getBlob: () => blob(Buffer.from(w.body, 'base64'), w.type) }; }
      if (!url.startsWith('https://generativelanguage.googleapis.com/v1beta/')) throw new Error('unexpected url');
      ai.calls.push({ url, ...o, body: o.payload && JSON.parse(o.payload) });
      const bad = o.headers['x-goog-api-key'] !== ai.key, code = bad ? 400 : ai.code;
      const text = bad ? '{"error":{"details":[{"reason":"API_KEY_INVALID"}]}}' : JSON.stringify({ status: 'completed', steps: [{ type: 'thought' }, { type: 'model_output', content: [{ type: 'text', text: ai.text }] }] });
      return { getResponseCode: () => code, getContentText: () => text };
    } },
    ContentService: { MimeType: { JSON: 'json' }, createTextOutput: text => ({ text, setMimeType() { return this; } }) }, Logger: { log: x => logs.push(x) } });
  vm.runInContext(build.script({ clientId: CLIENT, admins: ADMINS, ...config }), ctx);
  // 실제 웹사이트처럼 doPost 를 거칩니다.
  const call = (action, data) => JSON.parse(ctx.doPost({ postData: { contents: JSON.stringify({ action, data }) } }).text);
  const login = (email = ADMINS[0]) => call('login', { credential: token({ email }) }).data.session;
  return { ctx, call, login, props, files, sheets, logs, ai, web, cache };
};
Object.assign(module.exports, { token, CLIENT, ADMINS });
