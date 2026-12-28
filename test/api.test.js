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
  assert.equal(m.call('file', { id: c.id, n: 0 }).ok, true);
  m.call('saveBoard', { session, board: { ...b, access: 'private' } });
  assert.equal(m.call('file', { id: c.id, n: 0 }).ok, false); assert.deepEqual(m.call('thumbs', { ids: [c.id] }).data, {});
});
test('확인 전 조각과 파일은 관리자와 올린 사람에게만 보인다', () => {
  const { m, session, b, add } = start({ moderate: true });
  const c = add({ title: '비밀', files: [{ name: 'a.png', data: png, thumb: png }] }).data; assert.equal(c.status, 'pending');
  const count = x => m.call('board', { b: b.id, ...x }).data.cards.length;
  assert.deepEqual([count({}), count({ mine: [c.token] }), count({ session })], [0, 1, 1]);
  assert.equal(m.call('file', { id: c.id, n: 0 }).ok, false); assert.deepEqual(m.call('thumbs', { ids: [c.id] }).data, {});
  assert.equal(m.call('file', { id: c.id, n: 0, session }).data.data, png);
  m.call('setStatus', { session, id: c.id, open: true }); assert.equal(count({}), 1);
  m.call('editCard', { id: c.id, mine: [c.token], card: { title: '고침' } }); assert.equal(count({}), 0);
});
test('비밀 값이 밖으로 나가지 않는다', () => {
  const { m, b, add } = start(); const c = add({ title: 'a', files: [{ name: 'a.png', data: png, thumb: png }] }).data;
  const s = JSON.stringify(m.call('board', { b: b.id })); assert.ok(!s.includes(c.token) && !s.includes('drive') && !s.includes('folder'));
});
test('남의 조각은 고치거나 지울 수 없고, 내 것은 지우면 휴지통으로 간다', () => {
  const { m, add } = start(); const c = add({ title: 'a', files: [{ name: 'a.png', data: png, thumb: png }] }).data;
  assert.equal(m.call('deleteCard', { id: c.id }).ok, false); assert.equal(m.call('editCard', { id: c.id, mine: ['x'], card: { title: 'b' } }).ok, false);
  assert.equal(m.call('deleteCard', { id: c.id, mine: [c.token] }).ok, true);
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
  assert.equal(m.call('file', { id: c.id, n: 0 }).ok, false);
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
