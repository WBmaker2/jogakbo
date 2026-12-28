const { test } = require('node:test'), assert = require('node:assert'), mock = require('../dev/mock');
const start = (board = {}) => {
  const m = mock(); m.ctx.setup(); const session = m.login();
  const b = m.call('saveBoard', { session, board: { title: '보드', access: 'post', ...board } }).data;
  return { m, session, b, add: (card, extra = {}) => m.call('addCard', { b: b.id, card, ...extra }) };
};
const png = Buffer.from('png').toString('base64');

test('준비 전에는 안내를 돌려준다', () => assert.match(mock().call('boards', {}).error, /setup/));
test('setup 을 다시 실행해도 폴더가 하나이고, 아무것도 돌려주지 않는다', () => {
  const m = mock(); assert.equal(m.ctx.setup(), undefined); const n = m.files.size; m.ctx.setup(); assert.equal(m.files.size, n);
});
test('공개 함수는 세 개뿐이다', () => {
  const m = mock(); assert.deepEqual(Object.keys(m.ctx).filter(k => typeof m.ctx[k] === 'function' && !k.endsWith('_')).sort(), ['doGet', 'doPost', 'setup']);
});
test('관리자 기능은 로그인이 있어야 한다', () => {
  const { m, b } = start();
  for (const a of ['logout', 'boards', 'saveBoard', 'deleteBoard', 'search', 'setStatus']) for (const session of [undefined, '', 'x', true, 's' + '0'.repeat(64)])
    assert.equal(m.call(a, { session, b: b.id }).ok, false, a);
});
test('물려받은 이름은 요청으로 쓸 수 없다', () => assert.equal(start().m.call('constructor', {}).ok, false));
test('나만 보기와 보기 전용을 지킨다', () => {
  const p = start({ access: 'private' }); assert.equal(p.m.call('board', { b: p.b.id }).ok, false); assert.equal(p.add({ title: 'a' }).ok, false);
  assert.equal(p.m.call('board', { b: p.b.id, session: p.session }).ok, true);
  const v = start({ access: 'view' }); assert.equal(v.m.call('board', { b: v.b.id }).ok, true); assert.equal(v.add({ title: 'a' }).ok, false);
});
test('나만 보기로 바꾸면 이미 올라온 파일도 막힌다', () => {
  const { m, session, b, add } = start(); const c = add({ files: [{ name: 'a.png', data: png, thumb: png }] }).data;
  assert.equal(m.call('file', { b: b.id, id: c.id, n: 0 }).ok, true);
  m.call('saveBoard', { session, board: { ...b, access: 'private' } });
  assert.equal(m.call('file', { b: b.id, id: c.id, n: 0 }).ok, false); assert.equal(m.call('thumbs', { b: b.id, ids: [c.id] }).ok, false);
});
test('확인 전 조각과 파일은 관리자와 올린 사람에게만 보인다', () => {
  const { m, session, b, add } = start({ moderate: true });
  const c = add({ title: '비밀', files: [{ name: 'a.png', data: png, thumb: png }] }).data; assert.equal(c.status, 'pending');
  const count = x => m.call('board', { b: b.id, ...x }).data.cards.length;
  assert.deepEqual([count({}), count({ mine: [c.token] }), count({ session })], [0, 1, 1]);
  assert.equal(m.call('file', { b: b.id, id: c.id, n: 0 }).ok, false); assert.deepEqual(m.call('thumbs', { b: b.id, ids: [c.id] }).data, {});
  assert.equal(m.call('file', { b: b.id, id: c.id, n: 0, session }).data.data, png);
  m.call('setStatus', { session, b: b.id, id: c.id, open: true }); assert.equal(count({}), 1);
  m.call('editCard', { b: b.id, id: c.id, mine: [c.token], card: { title: '고침' } }); assert.equal(count({}), 0);
});
test('비밀 값이 밖으로 나가지 않는다', () => {
  const { m, b, add } = start(); const c = add({ title: 'a', files: [{ name: 'a.png', data: png, thumb: png }] }).data;
  const s = JSON.stringify(m.call('board', { b: b.id })); assert.ok(!s.includes(c.token) && !s.includes('drive') && !s.includes('folder'));
});
test('남의 조각은 고치거나 지울 수 없고, 내 것은 지우면 휴지통으로 간다', () => {
  const { m, b, add } = start(); const c = add({ title: 'a', files: [{ name: 'a.png', data: png, thumb: png }] }).data;
  assert.equal(m.call('deleteCard', { b: b.id, id: c.id }).ok, false); assert.equal(m.call('editCard', { b: b.id, id: c.id, mine: ['x'], card: { title: 'b' } }).ok, false);
  assert.equal(m.call('deleteCard', { b: b.id, id: c.id, mine: [c.token] }).ok, true);
  assert.equal([...m.files.values()].filter(f => f.trashed).length, 2);
});
test('위험한 파일과 링크, 빈 조각을 거절한다', () => {
  const { add } = start();
  for (const name of ['a.html', 'a.svg', 'a.js', 'a']) assert.equal(add({ files: [{ name, data: png }] }).ok, false, name);
  assert.equal(add({ link: 'javascript:alert(1)' }).ok, false); assert.equal(add({}).ok, false);
  assert.equal(add({ files: [{ name: 'a.png', data: 'A'.repeat(15e6) }] }).ok, false);
});
test('가장 긴 글도 저장되고 수식은 글자로 남는다', () => {
  const { m, session, add } = start(); assert.equal(add({ title: '=1+1', body: '"\n'.repeat(3000), tags: ['#가', '가', '나 다'] }).data.title, '=1+1');
  const c = m.call('search', { session, q: '#나다' }).data[0]; assert.deepEqual(c.tags, ['가', '나다']); assert.equal(c.boardTitle, '보드');
});
test('보드를 지우면 조각도 검색되지 않는다', () => {
  const { m, session, b, add } = start(); const c = add({ title: '찾기' }).data; m.call('deleteBoard', { session, b: b.id });
  assert.equal(m.call('search', { session, q: '찾기' }).data.length, 0); assert.equal(m.call('board', { b: b.id }).ok, false);
  assert.equal(m.call('file', { b: b.id, id: c.id, n: 0 }).ok, false);
});

const { token, ADMINS } = mock;
const tryLogin = (claims, o) => { const m = mock(); m.ctx.setup(); return m.call('login', { credential: token(claims, o) }); };
test('공동 관리자 세 명 모두 로그인하고 같은 보드를 관리한다', () => {
  const m = mock(); m.ctx.setup(); const s = ADMINS.map(e => m.login(e)); assert.equal(new Set(s).size, 3);
  m.call('saveBoard', { session: s[0], board: { title: '함께' } });
  for (const x of s) assert.equal(m.call('boards', { session: x }).data[0].title, '함께');
});
test('관리자가 아닌 계정은 막는다', () => {
  for (const email of ['other@gmail.com', 'admin@gmail.com.evil.kr', 'xadmin@gmail.com', '']) assert.equal(tryLogin({ email }).ok, false, email);
});
test('위조되거나 맞지 않는 구글 토큰은 막는다', () => {
  const email = ADMINS[0], old = Math.floor(Date.now() / 1000) - 10; assert.equal(tryLogin({ email }).ok, true);
  assert.equal(tryLogin({ email }, { forged: true }).ok, false); assert.equal(tryLogin({ email }, { head: { alg: 'none' } }).ok, false); assert.equal(tryLogin({ email }, { head: { kid: 'x' } }).ok, false);
  for (const c of [{ aud: 'x' }, { iss: 'https://evil' }, { exp: old }, { exp: undefined }, { email_verified: false }]) assert.equal(tryLogin({ email, ...c }).ok, false, JSON.stringify(c));
  const m = mock(); m.ctx.setup(); const p = token({ email: 'other@gmail.com' }).split('.');
  p[1] = Buffer.from(JSON.stringify({ ...JSON.parse(Buffer.from(p[1], 'base64url')), email })).toString('base64url');
  for (const c of [p.join('.'), p[0] + '.' + p[1] + '.', 'a.b.c', '', null]) assert.equal(m.call('login', { credential: c }).ok, false);
});
test('학교 주소는 학교가 관리하는 계정일 때만 믿는다', () => {
  assert.equal(tryLogin({ email: ADMINS[1], hd: undefined }).ok, false); assert.equal(tryLogin({ email: ADMINS[1], hd: 'evil.kr' }).ok, false);
});
test('로그아웃하거나 기한이 지나면 관리할 수 없고, 로그인 표 원문은 저장하지 않는다', () => {
  const m = mock(); m.ctx.setup(); const a = m.login(), b = m.login(); assert.ok(!JSON.stringify(m.props).includes(a));
  m.call('logout', { session: a }); assert.equal(m.call('boards', { session: a }).code, 'login'); assert.equal(m.call('boards', { session: b }).ok, true);
  for (const k in m.props) if (k.startsWith('S_')) m.props[k] = JSON.stringify({ ...JSON.parse(m.props[k]), exp: 1 });
  assert.equal(m.call('boards', { session: b }).code, 'login');
});

test('보드마다 폴더와 시트가 따로 생기고 글과 파일이 섞이지 않는다', () => {
  const { m, session, b, add } = start(); const b2 = m.call('saveBoard', { session, board: { title: '둘째', access: 'post' } }).data;
  const c = add({ title: '=1+1', files: [{ name: 'a.png', data: png, thumb: png }] }).data; m.call('addCard', { b: b2.id, card: { title: '다른 글' } });
  const all = [...m.files.values()], root = all.find(f => f.name === '조각보'), kids = p => all.filter(f => f.parent === p.id), dir = n => kids(root).find(f => f.name === n);
  assert.deepEqual(kids(root).map(f => f.name).sort(), ['둘째', '보드', '보드 목록']);
  assert.deepEqual(kids(dir('보드')).map(f => f.name).sort(), ['미리보기', '보드 내용', '첨부 파일']);
  assert.deepEqual(kids(kids(dir('보드')).find(f => f.name === '첨부 파일')).map(f => f.name), ['a.png']);
  assert.deepEqual(kids(kids(dir('둘째')).find(f => f.name === '첨부 파일')), []);
  const rows = m.sheets.get(kids(dir('보드')).find(f => f.name === '보드 내용').id).getSheets()[0].rows; assert.equal(rows.length, 2); assert.equal(rows[1][4], "'=1+1");
  assert.equal(m.call('board', { b: b2.id }).data.cards.length, 1); assert.equal(m.call('file', { b: b2.id, id: c.id, n: 0 }).ok, false);
  assert.deepEqual(m.call('boards', { session }).data.map(x => x.count), [1, 1]); assert.ok(!JSON.stringify(m.call('boards', { session })).includes('drivefolder'));
  m.call('saveBoard', { session, board: { ...b, title: '새 이름' } }); assert.ok(dir('새 이름'));
  m.call('deleteCard', { session, b: b.id, id: c.id }); assert.equal(m.call('boards', { session }).data.find(x => x.id === b.id).count, 0);
});
test('저장 위치는 관리자만 옮기고, 옮긴 뒤에도 그대로 쓸 수 있다', () => {
  const { m, session, b, add } = start(); add({ title: '글' }); const root = [...m.files.values()].find(f => f.name === '조각보');
  const target = m.ctx.DriveApp.createFolder('학교 자료'), link = 'https://drive.google.com/drive/u/0/folders/' + target.id + '?usp=sharing';
  assert.equal(m.call('moveStorage', { link }).ok, false); assert.equal(m.call('storage', {}).ok, false);
  assert.equal(m.call('moveStorage', { session, link }).data.parent, '학교 자료'); assert.equal(root.parent, target.id);
  for (const bad of ['https://example.com', 'https://drive.google.com/drive/folders/nonexistent123', 'https://drive.google.com/drive/folders/' + root.id]) assert.equal(m.call('moveStorage', { session, link: bad }).ok, false, bad);
  assert.equal(root.parent, target.id); add({ title: '또' }); assert.equal(m.call('board', { b: b.id }).data.cards.length, 2);
  assert.equal(m.call('moveStorage', { session, link: '' }).data.parent, '내 드라이브');
});

test('세션을 만들고 이름과 순서를 바꾸며, 지워도 글은 남는다', () => {
  const { m, session, b, add } = start(), S = (a, d) => m.call(a, { session, b: b.id, ...d }), names = r => r.data.sessions.map(s => s.name);
  assert.deepEqual(b.sessions, []); S('addSession', { name: '가' }); S('addSession', { name: '나' }); const list = S('addSession', { name: '다' }).data.sessions;
  const c = add({ title: '글', session: list[1].id }).data; assert.equal(c.session, list[1].id); assert.equal(add({ title: '글', session: 'n없음' }).data.session, '');
  assert.deepEqual(names(S('moveSession', { id: list[2].id })), ['가', '다', '나']); assert.deepEqual(names(S('moveSession', { id: list[0].id })), ['가', '다', '나']);
  assert.deepEqual(names(S('moveSession', { id: list[0].id, right: true })), ['다', '가', '나']); assert.deepEqual(names(S('renameSession', { id: list[1].id, name: '라' })), ['다', '가', '라']);
  assert.deepEqual(names(S('saveBoard', { board: { ...b, title: '새 이름' } })), ['다', '가', '라']);
  S('editCard', { id: c.id, card: { title: '예전 화면' } }); assert.equal(S('board').data.cards[0].session, list[1].id);
  S('editCard', { id: c.id, card: { title: '옮김', session: list[0].id } }); assert.equal(S('board').data.cards[0].session, list[0].id);
  assert.deepEqual(names(S('deleteSession', { id: list[0].id })), ['다', '라']); assert.equal(S('board').data.cards.length, 2);
  for (const a of ['addSession', 'renameSession', 'moveSession', 'deleteSession']) assert.equal(m.call(a, { b: b.id, id: list[2].id, name: 'x' }).code, 'login', a);
  assert.equal(S('addSession', { name: ' ' }).ok, false); assert.equal(S('deleteSession', { id: 'x' }).ok, false);
});
test('세션이 생기기 전에 만든 보드와 글도 그대로 열린다', () => {
  const { m, session, b, add } = start(); add({ title: '옛 글' });
  for (const ss of m.sheets.values()) for (const r of ss.getSheets()[0].rows) { const x = JSON.parse(r[1]); delete x.sessions; delete x.session; r[1] = JSON.stringify(x); }
  const d = m.call('board', { b: b.id }).data; assert.deepEqual(d.board.sessions, []); assert.equal(d.cards[0].title, '옛 글'); assert.equal(d.cards[0].session, '');
  assert.equal(m.call('addSession', { session, b: b.id, name: '새' }).data.sessions.length, 1); assert.equal(m.call('board', { b: b.id }).data.cards.length, 1);
});

test('AI 키는 확인된 것만 저장되고 화면으로 돌아오지 않는다', () => {
  const { m, session, b } = start(), S = (a, d) => m.call(a, { session, b: b.id, ...d });
  for (const a of ['ai', 'saveAiKey', 'summary', 'summarize']) assert.equal(m.call(a, { b: b.id, key: m.ai.key }).code, 'login', a);
  assert.equal(S('ai').data.ready, false); assert.equal(S('saveAiKey', { key: 'x y' }).ok, false); assert.match(S('saveAiKey', { key: 'wrong-key-1234567890123' }).error, /API 키/); assert.equal(m.props.AI_KEY, undefined);
  const r = S('saveAiKey', { key: ' ' + m.ai.key + ' ' }); assert.equal(r.data.ready, true); assert.equal(r.data.tail, m.ai.key.slice(-4));
  for (const a of ['ai', 'summary', 'board', 'boards']) assert.ok(!JSON.stringify(S(a)).includes(m.ai.key), a);
  assert.ok(m.ai.calls.every(c => !c.url.includes(m.ai.key))); assert.equal(S('saveAiKey', { key: '' }).data.ready, false); assert.equal(m.props.AI_KEY, undefined);
});
test('요약에는 공개된 글만 보내고 이름, 링크, 첨부는 보내지 않는다', () => {
  const { m, session, b, add } = start({ moderate: true }), S = (a, d) => m.call(a, { session, b: b.id, ...d });
  assert.match(S('summarize').error, /AI 설정/); S('saveAiKey', { key: m.ai.key }); assert.match(S('summarize').error, /요약할 글/);
  const n = S('addSession', { name: '첫 모둠' }).data.sessions[0].id;
  add({ title: '열린글', body: '본문', name: '홍길동', link: 'https://secret.example', session: n, files: [{ name: '파일이름.png', data: png }] }, { session });
  add({ title: '다른글' }, { session }); add({ title: '기다리는글' }); const gone = add({ title: '지운글' }, { session }).data; S('deleteCard', { id: gone.id });
  const r = S('summarize'); assert.equal(r.data.last.used, 2); const q = m.ai.calls.at(-1).body; assert.equal(q.model, 'gemini-3.5-flash-lite'); assert.equal(q.store, false);
  for (const x of ['열린글', '본문', '첫 모둠', '다른글']) assert.ok(q.input.includes(x), x);
  for (const x of ['홍길동', 'secret.example', '파일이름', '기다리는글', '지운글']) assert.ok(!q.input.includes(x), x);
  assert.equal(S('summary').data.last.text, r.data.last.text); assert.ok(!JSON.stringify(m.call('board', { b: b.id })).includes('한눈에'));
  S('summarize', { only: n }); assert.ok(!m.ai.calls.at(-1).body.input.includes('다른글')); assert.equal(S('summarize', { only: 'n없음' }).ok, false);
  S('saveBoard', { board: { ...b, title: '바꿈' } }); assert.equal(S('summary').data.last.part, '첫 모둠');
});
test('구글 AI가 거절하면 이유를 알려 주고 앞선 요약을 지킨다', () => {
  const { m, session, b, add } = start(), S = (a, d) => m.call(a, { session, b: b.id, ...d }); add({ title: '글' }); S('saveAiKey', { key: m.ai.key }); S('summarize');
  for (const [c, r] of [[429, /한도/], [403, /API 키/], [404, /모델/], [500, /500/]]) { m.ai.code = c; assert.match(S('summarize').error, r); }
  m.ai.code = 200; m.ai.text = ''; assert.match(S('summarize').error, /빈 답/); assert.match(S('summary').data.last.text, /한눈에/);
});
test('글이 아주 많으면 넣은 만큼만 세어 알려 준다', () => {
  const { m, session, b, add } = start(); for (let i = 0; i < 30; i++) add({ title: 't' + i, body: '가'.repeat(4000) }); m.call('saveAiKey', { session, key: m.ai.key });
  const l = m.call('summarize', { session, b: b.id }).data.last; assert.equal(l.total, 30); assert.ok(l.used > 20 && l.used < 30);
});

const W = n => String(n).repeat(32), full = (o = {}) => { const x = start({ react: true, comments: true, ...o }); x.S = (a, d) => x.m.call(a, { session: x.session, b: x.b.id, ...d }); x.V = (n, a, d) => x.m.call(a, { who: W(n), b: x.b.id, ...d }); x.cards = d => x.m.call('board', { b: x.b.id, ...d }).data.cards; return x; };
test('다시 보낸 글은 두 번 올라가지 않는다', () => {
  const { add, cards } = full(); const a = add({ title: '글', key: 'k1' }).data, b = add({ title: '글', key: 'k1' }).data; assert.equal(a.id, b.id); assert.equal(a.token, b.token); assert.equal(cards().length, 1);
  add({ title: '글', key: 'k2' }); add({ title: '글' }); add({ title: '글' }); assert.equal(cards().length, 4); assert.ok(!JSON.stringify(cards()).includes('k1'));
});
test('글을 다른 세션과 순서로 옮긴다', () => {
  const { S, V, add, cards } = full(), n = S('addSession', { name: '가' }).data.sessions[0].id, ids = ['a', 'b', 'c'].map(t => add({ title: t, session: n }).data.id), loose = add({ title: 'd' }).data.id;
  const order = s => cards().filter(c => c.session === s).sort((x, y) => x.pos - y.pos).map(c => c.title).join('');
  assert.equal(V(1, 'moveCard', { id: ids[0], to: '' }).code, 'login');
  S('moveCard', { id: ids[2], to: n, before: ids[0] }); assert.equal(order(n), 'cab'); S('moveCard', { id: loose, to: n, before: ids[1] }); assert.equal(order(n), 'cadb');
  S('moveCard', { id: ids[2], to: n, before: '' }); assert.equal(order(n), 'adbc'); S('moveCard', { id: ids[0], to: '' }); assert.equal(order(''), 'a'); assert.equal(order(n), 'dbc');
  for (let i = 0; i < 120; i++) S('moveCard', { id: i % 2 ? ids[1] : ids[2], to: n, before: i % 2 ? ids[2] : ids[1] }); assert.match(order(n), /^dbc$/);
  add({ title: 'z', session: n }); assert.match(order(n), /z$/); assert.equal(S('moveCard', { id: 'x', to: n }).ok, false);
});
test('지운 글을 파일과 함께 되살리고, 사라진 파일은 빼고 되살린다', () => {
  const { m, S, V, add, cards } = full(), c = add({ title: '글', files: [{ name: 'a.png', data: png, thumb: png }, { name: 'b.png', data: png }] }).data;
  S('deleteCard', { id: c.id }); assert.equal(cards().length, 0); assert.equal(V(1, 'trash').code, 'login'); assert.equal(V(1, 'restoreCard', { id: c.id }).code, 'login');
  assert.equal(S('trash').data[0].title, '글'); assert.ok(S('trash').data[0].deletedAt); let r = S('restoreCard', { id: c.id }).data; assert.equal(r.lost, 0); assert.equal([...m.files.values()].filter(f => f.trashed).length, 0);
  assert.equal(cards()[0].files.length, 2); assert.equal(S('trash').data.length, 0); assert.equal(S('restoreCard', { id: c.id }).ok, false); assert.equal(S('boards').data[0].count, 1);
  S('deleteCard', { id: c.id }); m.files.delete([...m.files.values()].find(f => f.name === 'b.png').id); r = S('restoreCard', { id: c.id }).data; assert.equal(r.lost, 1); assert.deepEqual(cards()[0].files.map(f => f.name), ['a.png']);
});
test('공감은 한 사람이 한 번만 하고, 꺼 두면 받지 않는다', () => {
  const { S, V, add, cards, b } = full(), id = add({ title: '글' }).data.id;
  V(1, 'react', { id, on: true }); V(1, 'react', { id, on: true }); assert.equal(V(2, 'react', { id, on: true }).data.likes, 2); assert.equal(cards({ who: W(1) })[0].liked, true); assert.equal(cards({ who: W(3) })[0].liked, false);
  assert.equal(V(1, 'react', { id, on: false }).data.likes, 1); assert.equal(V('', 'react', { id, on: true }).ok, false);
  S('saveBoard', { board: { ...b, react: false } }); assert.equal(V(1, 'react', { id, on: true }).ok, false); S('saveBoard', { board: { id: b.id, title: '이름만' } }); assert.equal(S('board').data.board.comments, true);
});
test('댓글도 확인한 뒤 공개되고, 내 것과 관리자만 지운다', () => {
  const { S, V, add, cards, b } = full({ moderate: true }), id = S('addCard', { card: { title: '글' } }).data.id;
  const m = V(1, 'addComment', { id, name: '민', text: ' 좋아요 ' }).data.comments[0]; assert.equal(m.text, '좋아요'); assert.equal(m.status, 'pending'); assert.equal(cards({ who: W(2) })[0].comments.length, 0); assert.equal(cards({ who: W(1) })[0].comments.length, 1);
  assert.equal(S('boards').data[0].pending, 1); assert.equal(V(1, 'openComment', { id, comment: m.id }).code, 'login'); S('openComment', { id, comment: m.id }); assert.equal(cards({ who: W(2) })[0].comments.length, 1); assert.equal(S('boards').data[0].pending, 0);
  assert.equal(V(2, 'deleteComment', { id, comment: m.id }).ok, false); assert.equal(V(1, 'deleteComment', { id, comment: m.id }).data.comments.length, 0);
  assert.equal(V(1, 'addComment', { id, text: ' ' }).ok, false); assert.equal(add({ title: '숨은' }).ok, true); const hid = S('board').data.cards[1].id; assert.equal(V(1, 'addComment', { id: hid, text: 'x' }).ok, false); assert.equal(V(1, 'react', { id: hid, on: true }).ok, false);
  S('saveBoard', { board: { ...b, access: 'view' } }); assert.equal(V(1, 'addComment', { id, text: 'x' }).ok, false); assert.equal(V(1, 'react', { id, on: true }).ok, true);
  const s = JSON.stringify(cards({ who: W(1) })); assert.ok(!s.includes(W(1)) && !s.includes('"by"'));
});
test('댓글과 공감이 가득 차도 저장된다', () => {
  const { S, V, add } = full(), id = add({ title: '글', body: '"'.repeat(4000) }).data.id; for (let i = 0; i < 60; i++) assert.equal(S('addComment', { who: W(1), id, name: '이'.repeat(20), text: '"'.repeat(200) }).ok, true);
  assert.equal(S('addComment', { who: W(1), id, text: 'x' }).ok, false); for (let i = 0; i < 60; i++) assert.equal(V(1, 'react', { who: i.toString(16).padStart(32, '0'), id, on: true }).ok, true);
});
test('잠근 세션에는 관리자만 올리고 고칠 수 있다', () => {
  const { S, V, add } = full(), n = S('addSession', { name: '가' }).data.sessions[0].id, c = add({ title: '글', session: n }).data, o = add({ title: '밖' }).data;
  assert.equal(V(1, 'lockSession', { id: n, locked: true }).code, 'login'); assert.equal(S('lockSession', { id: n, locked: true }).data.sessions[0].locked, true);
  assert.match(add({ title: '늦음', session: n }).error, /마감/); assert.equal(V(1, 'editCard', { id: c.id, mine: [c.token], card: { title: 'x' } }).ok, false); assert.equal(V(1, 'deleteCard', { id: c.id, mine: [c.token] }).ok, false);
  assert.equal(V(1, 'editCard', { id: o.id, mine: [o.token], card: { title: 'x', session: n } }).ok, false); assert.equal(S('addCard', { card: { title: '관리자', session: n } }).ok, true);
  S('lockSession', { id: n, locked: false }); assert.equal(add({ title: '다시', session: n }).ok, true);
});

const img = name => ({ name, data: png, thumb: png }), trashed = m => [...m.files.values()].filter(f => f.trashed).map(f => f.name).sort();
test('올린 뒤 파일을 빼고 더하며, 뺀 파일은 휴지통으로 간다', () => {
  const { m, V, S, add, cards } = full({ moderate: true }), c = add({ title: '글', files: [img('a.png'), img('b.png')] }).data, ed = (card, o = {}) => V(1, 'editCard', { id: c.id, mine: [c.token], card: { title: '글', ...card }, ...o });
  assert.equal(ed({}).data.files.length, 2); assert.deepEqual(trashed(m), []);
  const r = ed({ had: 2, keep: [1], files: [img('c.png')] }).data; assert.deepEqual(r.files.map(f => f.name), ['b.png', 'c.png']); assert.equal(r.status, 'pending'); assert.deepEqual(trashed(m), ['a.png', '미리보기_a.png.jpg']);
  assert.equal(ed({ had: 3, keep: [0] }).ok, false); assert.equal(ed({ had: 2, keep: [0, 1], files: [1, 2, 3].map(i => img(i + '.png')) }).ok, false); assert.equal(ed({ had: 2, keep: [], title: '' }).ok, false); assert.equal(ed({ had: 2, keep: [0], files: [img('x.html')] }).ok, false);
  assert.equal(ed({ had: 2, keep: [] }, { mine: [] }).ok, false); assert.equal(S('board').data.cards[0].files.length, 2); assert.equal(trashed(m).length, 2);
  assert.equal(ed({ had: 2, keep: [] }).data.files.length, 0); assert.equal(cards({ mine: [c.token] })[0].files.length, 0);
});
test('기다리는 글과 댓글을 한 번에 공개한다', () => {
  const { S, V, add, cards } = full({ moderate: true }), ids = [1, 2, 3].map(i => add({ title: '글' + i }).data.id), o = S('addCard', { card: { title: '관리자' } }).data.id, k = V(1, 'addComment', { id: o, text: '댓글' }).data.comments[0].id;
  assert.equal(V(1, 'openMany', { cards: ids }).code, 'login'); assert.equal(S('openMany', { cards: [ids[0], ids[2], 'x'], comments: [k] }).data, 3);
  assert.deepEqual(cards().map(c => c.title), ['글1', '글3', '관리자']); assert.equal(cards()[2].comments.length, 1); assert.equal(S('boards').data[0].pending, 1); assert.equal(S('openMany', {}).data, 0);
});
test('보드를 복사하면 설정과 세션만 옮겨진다', () => {
  const { S, V, add, m, session } = full({ moderate: true, desc: '소개' }); S('addSession', { name: '가' }); const s = S('addSession', { name: '나' }).data.sessions; S('lockSession', { id: s[0].id, locked: true }); add({ title: '글' });
  assert.equal(V(1, 'copyBoard', { title: 'x' }).code, 'login'); const n = S('copyBoard', { title: '2반' }).data; assert.equal(n.title, '2반'); assert.equal(n.desc, '소개'); assert.equal(n.moderate, true); assert.equal(n.comments, true); assert.equal(n.access, 'post');
  assert.deepEqual(n.sessions.map(x => x.name), ['가', '나']); assert.ok(!n.sessions[0].locked && n.sessions[0].id !== s[0].id); assert.equal(m.call('board', { session, b: n.id }).data.cards.length, 0); assert.equal(S('copyBoard', { title: ' ' }).ok, false);
});
test('첫 화면에 최근 공개 사진을 보이고 보드를 고정한다', () => {
  const { S, V, add, m, session, b } = full({ moderate: true }), other = m.call('saveBoard', { session, board: { title: '둘째' } }).data, B = () => S('boards').data, C = () => S('covers', { ids: [b.id, other.id] }).data;
  const c = add({ title: '글', files: [img('a.png')] }).data; assert.deepEqual(C(), {}); assert.equal(V(1, 'covers', { ids: [b.id] }).code, 'login'); assert.equal(V(1, 'pinBoard', { on: true }).code, 'login');
  S('setStatus', { id: c.id, open: true }); assert.deepEqual(Object.keys(C()), [b.id]); assert.equal(B().find(x => x.id === b.id).cover, true); assert.ok(!JSON.stringify(B()).includes('drivefolder') && !JSON.stringify(S('board')).includes('drivefolder'));
  S('pinBoard', { on: true }); assert.equal(B()[0].id, b.id); assert.equal(B()[0].pinned, true); S('pinBoard', { on: false }); assert.equal(B().some(x => x.pinned), false); S('deleteCard', { id: c.id }); assert.deepEqual(C(), {});
});
test('녹음한 목소리를 올린다', () => { const { add } = full(); for (const [n, t] of [['목소리.m4a', 'audio/mp4'], ['목소리.weba', 'audio/webm']]) assert.equal(add({ files: [{ name: n, data: png }] }).data.files[0].type, t); });
test('보드 배경과 조각 색을 고른다', () => {
  const { S, V, add, m, session, b } = full(), id = b.id, png2 = Buffer.from('second').toString('base64');
  assert.equal(S('board').data.board.look, null); assert.equal(V(1, 'setLook', { look: { bg: 'g1' } }).code, 'login');
  for (const bg of ['', 'x1', 'g1;red', 'photo']) assert.equal(S('setLook', { look: { bg } }).ok, false);
  assert.deepEqual(S('setLook', { look: { bg: 'g3' } }).data.look, { bg: 'g3', photo: '' });
  const one = S('setLook', { look: { bg: 'photo' }, photo: png }).data.look; assert.equal(one.bg, 'photo'); assert.equal(one.photo.length, 12); assert.ok(!JSON.stringify(V(1, 'board')).includes('drivefolder'));
  assert.equal(V(1, 'background').data, 'data:image/jpeg;base64,' + png);
  const two = S('setLook', { look: { bg: 'photo' }, photo: png2 }).data.look; assert.notEqual(two.photo, one.photo); assert.ok(V(1, 'background').data.endsWith(png2));
  assert.equal(S('setLook', { look: { bg: 'c1' } }).data.look.photo, two.photo); assert.equal(S('setLook', { look: { bg: 'photo' } }).data.look.photo, two.photo);
  const n = S('copyBoard', { title: '복사' }).data; assert.equal(n.look.bg, 'photo'); S('setLook', { look: { bg: 'photo' }, photo: png }); assert.ok(m.call('background', { session, b: n.id }).data.endsWith(png2));
  S('saveBoard', { board: { id, title: '새 이름', access: 'private' } }); assert.equal(S('board').data.board.look.bg, 'photo'); assert.equal(V(1, 'background').ok, false); S('saveBoard', { board: { id, title: '새 이름', access: 'post' } });
  const c = add({ title: '글', color: 'rose' }).data; assert.equal(c.color, 'rose'); assert.equal(add({ title: '글', color: 'red;x' }).data.color, '');
  assert.equal(S('editCard', { id: c.id, card: { title: '글2' } }).data.color, 'rose'); assert.equal(S('editCard', { id: c.id, card: { title: '글2', color: '' } }).data.color, '');
});
test('링크의 제목과 대표 사진, PDF 첫 쪽을 카드에 보인다', () => {
  const { S, V, add, m, session, b } = full(), P = 'https://shop.example.com/book?id=1', T = id => S('thumbs', { ids: [id] }).data[id], one = Buffer.from('one').toString('base64');
  m.web[P] = { body: `<html><head><title>딴 제목</title><meta content='수학 &amp; 놀이 &#39;가&#39;' property="og:title"><meta property="og:image" content="/a.png"></head>` };
  m.web['https://shop.example.com/a.png'] = { type: 'image/png', body: png };
  assert.deepEqual(V(1, 'linkInfo', { url: P }).data, { title: "수학 & 놀이 '가'", image: 'data:image/png;base64,' + png });
  assert.equal(V(1, 'linkInfo', { url: P, titleOnly: true }).data.image, '');
  m.web['https://x.example.com/f'] = { type: 'application/pdf', body: png }; m.web['https://x.example.com/gone'] = { code: 404, body: '<title>없음</title>' };
  for (const url of ['https://x.example.com/f', 'https://x.example.com/gone', 'https://down.example.com/', 'file:///etc', 'http://localhost', '']) assert.deepEqual(S('linkInfo', { url }).data, { title: '', image: '' });
  const c = add({ link: P, preview: { title: '책', pic: one, thumb: 'drivefolder' } }).data; assert.deepEqual(c.preview, { title: '책', pic: true }); assert.ok(T(c.id).endsWith(one));
  assert.equal(add({ title: '글', preview: { title: '책' } }).data.preview, null);
  const E = card => S('editCard', { id: c.id, card }).data.preview; assert.deepEqual(E({ link: P, title: '고침' }), { title: '책', pic: true });
  assert.deepEqual(E({ link: P, preview: { title: '새', pic: png } }), { title: '새', pic: true }); assert.ok(T(c.id).endsWith(png));
  S('deleteCard', { id: c.id }); assert.equal(S('restoreCard', { id: c.id }).data.card.preview.pic, true); assert.ok(T(c.id).endsWith(png));
  assert.equal(E({ link: 'https://other.example.com/' }), null);
  const d = add({ files: [{ name: 'a.pdf', data: png, thumb: one }] }).data; assert.equal(d.files[0].thumb, true); assert.ok(T(d.id).endsWith(one));
  S('saveBoard', { board: { id: b.id, title: '보기', access: 'view' } }); assert.equal(V(1, 'linkInfo', { url: P }).ok, false);
});
