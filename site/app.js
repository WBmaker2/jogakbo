(function () {
'use strict';
var app = document.getElementById('app'), memory = {};
var store = {
  get: function (k) { try { return JSON.parse(localStorage.getItem('jogakbo.' + k)); } catch (e) { return memory[k] || null; } },
  set: function (k, v) { memory[k] = v; try { v == null ? localStorage.removeItem('jogakbo.' + k) : localStorage.setItem('jogakbo.' + k, JSON.stringify(v)); } catch (e) {} }
};
var COLORS = [['#2F5D8A', '#fff'], ['#EDCB72'], ['#A9CFCB'], ['#7D4560', '#fff'], ['#F8F9F4'], ['#9DBB97'], ['#E9B0B4']];
var state = { b: boardId(), board: null, cards: [], owner: false, view: 'quilt', tag: '', q: '', waiting: false, month: null, fresh: '' };
var thumbs = {}, asked = {}, visit = 0;

function h(tag, props) {
  var el = document.createElement(tag), k;
  for (k in props || {}) {
    var v = props[k];
    if (v == null || v === false) continue;
    if (k === 'text') el.textContent = v;
    else if (k.slice(0, 2) === 'on') el.addEventListener(k.slice(2), v);
    else if (k === 'value') el.value = v;
    else if (k === 'checked') el.checked = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  for (var i = 2; i < arguments.length; i++) [].concat(arguments[i]).forEach(function (c) { if (c != null && c !== false) el.append(c); });
  return el;
}
function api(action, data) {
  data = Object.assign({ session: store.get('session') || '', mine: Object.values(store.get('mine') || {}) }, data);
  // text/plain 으로 보내야 앱스 스크립트가 받을 수 있습니다(사전 확인 요청을 지원하지 않음).
  return fetch(CONFIG.scriptUrl, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ action: action, data: data }) })
    .then(function (r) { if (!r.ok) throw 0; return r.json(); })
    .catch(function () { throw new Error('저장소에 연결하지 못했습니다. 인터넷 연결을 확인하고 다시 시도해 주세요.'); })
    .then(function (r) {
      if (r.ok) return r.data;
      var e = new Error(r.error === '알 수 없는 요청입니다.' ? '저장소 코드가 예전 것입니다. 앱스 스크립트에 새 코드를 붙여 넣고 새 버전으로 배포해 주세요.' : r.error); e.code = r.code; throw e;
    });
}
function toast(msg) {
  document.querySelectorAll('.toast').forEach(function (t) { t.remove(); });
  var t = h('div', { class: 'toast', role: 'status', text: msg });
  (document.querySelector('dialog[open]') || document.body).append(t);
  setTimeout(function () { t.remove(); }, 3500);
}
function show() { app.replaceChildren.apply(app, arguments); }
function today() { var d = new Date(); return iso(d.getFullYear(), d.getMonth(), d.getDate()); }
function iso(y, m, d) { return y + '-' + String(m + 1).padStart(2, '0') + '-' + String(d).padStart(2, '0'); }
function dateText(s) { var p = s.split('-'); return Number(p[0]) + '년 ' + Number(p[1]) + '월 ' + Number(p[2]) + '일'; }
function shareUrl(id) { return location.origin + location.pathname + '?b=' + id; }
function boardId() { var b = new URLSearchParams(location.search).get('b') || ''; return /^b[0-9a-f]{32}$/.test(b) ? b : ''; }
function dialog(color, build) {
  var from = document.activeElement, d = h('dialog', { style: '--c:' + color }), box = h('div', { class: 'sheet' });
  d.append(box); document.body.append(d);
  d.addEventListener('close', function () { d.remove(); if (from && from.isConnected) from.focus(); });
  build(box, function () { d.close(); }, d);
  d.showModal();
  return d;
}
// 저장하는 동안 버튼을 잠그고, 실패하면 이유를 보여 줍니다.
function busy(btn, err, label, work) {
  var old = btn.textContent;
  btn.disabled = true; btn.textContent = label; err.textContent = '';
  return work().catch(function (e) { err.textContent = e.message; }).finally(function () { btn.disabled = false; btn.textContent = old; });
}
function errorLine() { return h('p', { class: 'err', role: 'alert' }); }
function confirmBox(title, msg, yes, work) {
  dialog('#8E2F3C', function (box, close) {
    var err = errorLine(), go = h('button', { class: 'btn warn', text: yes, onclick: function () { busy(go, err, '지우는 중', function () { return work().then(close); }); } });
    box.append(h('h2', { text: title }), h('p', { text: msg }), err, h('div', { class: 'acts' }, go, h('button', { class: 'btn', text: '그대로 두기', onclick: close })));
  });
}

/* 이동 */
function go(b, replace) {
  clearPaper();
  state.b = b; state.board = null; state.cards = []; state.tag = state.q = ''; state.waiting = false; state.month = null;
  if (!replace) history.pushState(null, '', location.pathname + (b ? '?b=' + b : ''));
  open();
}
function open() {
  visit++;
  if (state.b) return openBoard();
  document.title = '조각보'; store.get('session') ? openHome() : gate();
}
function loading(text) { show(h('p', { role: 'status', text: text })); }
function failed(e) {
  show(h('div', { class: 'empty' }, h('h2', { text: '열지 못했습니다' }), h('p', { text: e.message }),
    h('button', { class: 'btn', text: '다시 열기', onclick: open }), ' ',
    h('button', { class: 'btn', text: '관리자 로그인', onclick: function () { gate(); } })));
}
function gate() {
  var err = errorLine(), slot = h('div', { class: 'google' }), note = h('p', { role: 'status', text: '구글 로그인을 불러오는 중입니다.' });
  show(h('div', { class: 'gate' }, h('h1', { text: '조각보' }), h('p', { text: '글과 사진을 천 조각처럼 이어 붙이는 보드입니다. 보드 링크를 받으셨다면 로그인 없이 그 링크로 바로 들어오세요.' }),
    h('h2', { text: '관리자 로그인' }), note, slot, err));
  if (!CONFIG.clientId || !CONFIG.scriptUrl) { note.textContent = '아직 설정이 끝나지 않았습니다. README의 설치 순서를 따라 주세요.'; return; }
  googleReady().then(function () {
    if (!slot.isConnected) return;
    google.accounts.id.initialize({ client_id: CONFIG.clientId, auto_select: false, callback: function (r) {
      note.textContent = '관리자인지 확인하는 중입니다.'; err.textContent = '';
      api('login', { credential: r.credential }).then(function (d) { store.set('session', d.session); store.set('email', d.email); open(); }, function (e) { note.textContent = ''; err.textContent = e.message; });
    } });
    google.accounts.id.renderButton(slot, { theme: 'outline', size: 'large', text: 'signin_with', locale: 'ko', width: 280 });
    note.textContent = '';
  }, function (e) { note.textContent = ''; err.textContent = e.message; });
}
var gsi;
function googleReady() {
  return gsi || (gsi = new Promise(function (ok, no) {
    document.head.append(h('script', { src: 'https://accounts.google.com/gsi/client', onload: ok, onerror: function () { gsi = null; no(new Error('구글 로그인을 불러오지 못했습니다. 광고 차단 기능을 끄고 새로 고쳐 주세요.')); } }));
  }));
}
function forget() { store.set('session', null); store.set('email', null); }
function logout() {
  api('logout').catch(function () {});
  forget();
  if (window.google) google.accounts.id.disableAutoSelect();
  open();
}

/* 첫 화면: 보드 목록과 전체 검색 */
function openHome() {
  var me = visit;
  loading('보드를 펼치는 중입니다.');
  api('boards').then(function (list) { if (me === visit) home(list); }, function (e) {
    if (me !== visit) return;
    if (e.code === 'login') { forget(); gate(); } else failed(e);
  });
}
function home(list) {
  var area = h('div'), timer, asks = 0;
  var search = h('input', { type: 'search', placeholder: '모든 보드에서 찾기 (#태그도 됩니다)', 'aria-label': '모든 보드에서 찾기', oninput: function () { clearTimeout(timer); timer = setTimeout(find, 350); } });
  function boards() {
    if (!list.length) return area.replaceChildren(h('div', { class: 'empty' }, h('h2', { text: '아직 보드가 없습니다' }), h('p', { text: '첫 보드를 만들고 사진이나 글 한 조각을 붙여 보세요.' }), h('button', { class: 'btn main', text: '보드 만들기', onclick: function () { editBoard(); } })));
    quilt(area, list.map(function (b, i) {
      var c = COLORS[((list.length - i) * 3) % 7];
      return { weight: 1, make: function () { return h('button', { class: 'patch', style: paint(c), onclick: function () { go(b.id); } },
        b.pending ? h('span', { class: 'badge', text: '확인 기다림 ' + b.pending }) : null, h('strong', { text: b.title }), b.desc ? h('span', { class: 'txt', text: b.desc }) : null,
        h('span', { class: 'by', text: '조각 ' + b.count + '개, ' + ACCESS[b.access] })); } };
    }));
  }
  function find() {
    var q = search.value.trim(), n = ++asks;
    if (!q) return boards();
    api('search', { q: q }).then(function (cards) {
      if (n !== asks) return;
      area.replaceChildren(cards.length ? h('div', { class: 'flow' }, cards.map(function (c) { return row(c, 2, c.boardTitle); })) : h('p', { text: '"' + q + '" 이(가) 들어간 조각이 없습니다. 더 짧은 말로 찾아보세요.' }));
      askThumbs(cards);
    }, function (e) { if (n === asks) area.replaceChildren(h('p', { class: 'err', text: e.message })); });
  }
  show(h('header', { class: 'top' }, h('div', { class: 'name' }, h('h1', { text: '조각보' }), h('p', { class: 'desc', text: (store.get('email') || '') + ' 계정으로 관리하는 중입니다.' })),
    h('div', { class: 'acts' }, h('button', { class: 'btn main', text: '보드 만들기', onclick: function () { editBoard(); } }),
      h('button', { class: 'btn', text: '저장 위치', onclick: storage }), h('button', { class: 'btn', text: 'AI 설정', onclick: aiSetup }), h('button', { class: 'btn', text: '로그아웃', onclick: logout }))),
    h('div', { class: 'tools' }, search), area);
  boards();
}
function storage() {
  dialog('#9DBB97', function (box, close) {
    var where = h('p', { role: 'status', text: '저장 위치를 확인하는 중입니다.' }), link = h('input', { type: 'text', placeholder: 'https://drive.google.com/drive/folders/...', maxlength: 300, required: true }), err = errorLine(), save = h('button', { class: 'btn main', text: '옮기기' });
    function tell(s) { where.replaceChildren('지금은 ' + (s.parent ? '"' + s.parent + '" 안의 ' : '') + '"' + s.name + '" 폴더에 저장합니다. ', h('a', { href: s.url, target: '_blank', rel: 'noopener noreferrer', text: '드라이브에서 열기' })); }
    api('storage').then(tell, function (e) { where.textContent = ''; err.textContent = e.message; });
    box.append(h('h2', { text: '저장 위치' }), where, h('p', { text: '보드를 만들 때마다 이 안에 보드 이름으로 폴더가 생기고, 글과 첨부 파일이 그 폴더에 따로 모입니다.' }),
      h('form', { class: 'sheet', style: 'padding:0', onsubmit: function (e) {
        e.preventDefault();
        busy(save, err, '옮기는 중', function () { return api('moveStorage', { link: link.value }).then(function (s) { tell(s); link.value = ''; toast('옮겼습니다'); }); });
      } }, h('label', {}, '옮길 폴더 주소', link, h('small', { text: '드라이브에서 원하는 폴더를 열고 주소를 붙여 넣어 주세요. 이미 만든 보드도 함께 옮겨집니다.' })),
        err, h('div', { class: 'acts' }, save, h('button', { type: 'button', class: 'btn', text: '닫기', onclick: close }))));
  });
}
var ACCESS = { private: '관리자만 보기', view: '링크로 보기', post: '링크로 보고 올리기' };
function editBoard(b) {
  dialog('#2F5D8A', function (box, close) {
    var title = h('input', { value: b ? b.title : '', maxlength: 80, required: true }), desc = h('textarea', { rows: 2, maxlength: 300 }), err = errorLine();
    desc.value = b ? b.desc : '';
    var access = h('fieldset', {}, h('legend', { text: '누가 볼 수 있나요?' }), Object.keys(ACCESS).map(function (k) {
      return h('label', { class: 'check' }, h('input', { type: 'radio', name: 'access', value: k, checked: k === (b ? b.access : 'private') }), ACCESS[k]); }));
    var mod = h('input', { type: 'checkbox', checked: b ? b.moderate : true }), save = h('button', { class: 'btn main', text: b ? '저장하기' : '보드 만들기' });
    box.append(h('h2', { text: b ? '보드 설정' : '새 보드' }), h('form', { class: 'sheet', style: 'padding:0', onsubmit: function (e) {
      e.preventDefault();
      busy(save, err, '저장하는 중', function () {
        return api('saveBoard', { board: { id: b && b.id, title: title.value, desc: desc.value, access: access.querySelector(':checked').value, moderate: mod.checked } })
          .then(function (n) { close(); if (b) { state.board = n; board(); toast('저장했습니다'); } else go(n.id); });
      });
    } }, h('label', {}, '보드 이름', title), h('label', {}, '소개', desc), access,
      h('label', { class: 'check' }, mod, h('span', {}, '확인한 뒤 공개하기', h('br'), h('small', { text: '다른 사람이 올린 조각은 관리자가 공개할 때까지 관리자와 올린 사람에게만 보입니다.' }))),
      err, h('div', { class: 'acts' }, save, h('button', { type: 'button', class: 'btn', text: '닫기', onclick: close }),
        b && h('button', { type: 'button', class: 'btn warn', text: '보드 지우기', onclick: function () {
          confirmBox('"' + b.title + '" 보드를 지울까요?', '모든 조각이 화면에서 사라집니다. 올린 파일은 드라이브 휴지통에서 30일 동안 되살릴 수 있습니다.', '보드 지우기', function () { return api('deleteBoard', { b: b.id }).then(function () { close(); go(''); }); });
        } }))));
  });
}

/* 보드 */
function openBoard() {
  var me = visit;
  loading('조각을 펼치는 중입니다.');
  api('board', { b: state.b }).then(function (d) { if (me === visit) { take(d); board(); } }, function (e) { if (me === visit) failed(e); });
}
function take(d) {
  if (!state.board) state.view = store.get('view.' + d.board.id) || (d.board.sessions && d.board.sessions.length ? 'cols' : 'quilt');
  state.board = d.board; state.owner = d.owner; state.cards = d.cards; // 오래된 순서
  d.cards.forEach(function (c, i) { c.n = i; });
}
function refresh() {
  var me = visit;
  return api('board', { b: state.b }).then(function (d) {
    if (me !== visit) return;
    var before = JSON.stringify([state.board, state.cards]);
    take(d);
    if (JSON.stringify([state.board, state.cards]) !== before) board();
  });
}
setInterval(function () {
  if (state.b && state.board && !document.hidden && !document.querySelector('dialog[open]') && document.activeElement.type !== 'search') refresh().catch(function () {});
}, 25000);

function board() {
  var b = state.board, wait = state.cards.filter(function (c) { return c.status === 'pending'; }).length, area = h('div'), tags = {};
  if (!wait) state.waiting = false;
  state.cards.forEach(function (c) { c.tags.forEach(function (t) { tags['_' + t] = (tags['_' + t] || 0) + 1; }); });
  var names = Object.keys(tags).sort(function (x, y) { return tags[y] - tags[x]; }).slice(0, 20).map(function (t) { return t.slice(1); });
  if (names.indexOf(state.tag) < 0) state.tag = '';
  document.title = b.title;
  var kept = spots();
  show(state.owner ? h('button', { class: 'link', text: '모든 보드 보기', onclick: function () { go(''); } }) : '',
    h('header', { class: 'top' }, h('div', { class: 'name' }, h('h1', { text: b.title }), b.desc ? h('p', { class: 'desc', text: b.desc }) : null),
      h('div', { class: 'acts' }, state.owner || b.access === 'post' ? h('button', { class: 'btn main', text: '조각 올리기', onclick: function () { editCard(); } }) : null,
        state.owner ? [h('button', { class: 'btn', text: '링크 나누기', onclick: share }), h('button', { class: 'btn', text: 'AI 요약', onclick: summary }), h('button', { class: 'btn', text: 'PDF로 저장', onclick: exportPdf }), h('button', { class: 'btn', text: '보드 설정', onclick: function () { editBoard(state.board); } })] : null)),
    wait && state.owner ? h('div', { class: 'notice' }, h('span', { text: '확인을 기다리는 조각이 ' + wait + '개 있습니다.' }), h('button', { class: 'btn', text: state.waiting ? '모두 보기' : '모아서 보기', onclick: function () { state.waiting = !state.waiting; board(); } })) : '',
    h('div', { class: 'tools' }, h('div', { class: 'views', role: 'group', 'aria-label': '보는 방법' }, [['quilt', '조각'], ['cols', '세션'], ['flow', '흐름'], ['cal', '달력']].map(function (v) {
      return h('button', { text: v[1], 'aria-pressed': String(state.view === v[0]), onclick: function () { state.view = v[0]; store.set('view.' + b.id, v[0]); board(); } }); })),
      h('input', { type: 'search', value: state.q, placeholder: '이 보드에서 찾기', 'aria-label': '이 보드에서 찾기', oninput: function (e) { state.q = e.target.value; draw(area); } })),
    names.length ? h('div', { class: 'tags', role: 'group', 'aria-label': '태그로 고르기' }, names.map(function (t) {
      return h('button', { class: 'tag', text: '#' + t, 'aria-pressed': String(state.tag === t), onclick: function () { state.tag = state.tag === t ? '' : t; board(); } }); })) : '',
    area);
  draw(area);
  if (state.view === 'cols') putBack(kept);
}
function picked() {
  var q = state.q.trim().toLowerCase();
  return state.cards.filter(function (c) {
    return (!state.tag || c.tags.indexOf(state.tag) >= 0) && (!state.waiting || c.status === 'pending') &&
      (!q || [c.title, c.body, c.name, c.link].concat(c.tags.map(function (t) { return '#' + t; })).join('\n').toLowerCase().indexOf(q) >= 0);
  });
}
function draw(area) {
  var cards = picked();
  if (state.view === 'cols') columns(area, cards);
  else if (state.view === 'cal' && state.cards.length) calendar(area, cards);
  else if (!cards.length) area.replaceChildren(state.cards.length ? h('p', { text: '조건에 맞는 조각이 없습니다. 찾는 말이나 태그를 바꿔 보세요.' }) :
    h('div', { class: 'empty' }, h('h2', { text: '첫 조각을 기다립니다' }), h('p', { text: state.owner || state.board.access === 'post' ? '글, 사진, 영상, 링크 무엇이든 붙일 수 있습니다.' : '아직 올라온 조각이 없습니다.' })));
  else if (state.view === 'flow') flow(area, cards);
  else quilt(area, cards.slice().reverse().map(function (c) {
    return { weight: 1 + Math.min(1.3, c.body.length / 160) + (hasPic(c) ? 1 : 0), make: function () { return patch(c); } }; }));
  askThumbs(cards);
}
function color(n) { return COLORS[(n * 3) % 7]; }
function paint(c) { return '--c:' + c[0] + (c[1] ? ';--t:' + c[1] : ''); }
function hasPic(c) { return !!youtube(c.link) || c.files.some(function (f) { return f.thumb; }); }
function titleOf(c) { return c.title || c.body.split('\n')[0].slice(0, 60) || (c.files[0] && c.files[0].name) || c.link || '조각'; }
function byline(c) { return [c.name || (c.byOwner ? '관리자' : '이름 없음')].concat(c.tags.map(function (t) { return '#' + t; })).join(' '); }
function extras(c) { var n = c.files.length; return n > 1 || (n && !hasPic(c)) ? '첨부 ' + n + '개' : ''; }
function pic(c) {
  var y = youtube(c.link), el = h('span', { class: 'pic', 'data-pic': c.id }), src = thumbs[c.id] || (y && 'https://i.ytimg.com/vi/' + y + '/hqdefault.jpg');
  if (src) el.style.backgroundImage = 'url("' + src + '")';
  return el;
}
function patch(c) {
  var fresh = state.fresh === c.id;
  if (fresh) state.fresh = '';
  return h('button', { class: 'patch' + (c.status === 'pending' ? ' wait' : '') + (fresh ? ' new' : ''), style: paint(color(c.n)), onclick: function () { openCard(c); } },
    hasPic(c) ? pic(c) : null, c.status === 'pending' ? h('span', { class: 'badge', text: '확인 기다림' }) : null,
    h('strong', { text: titleOf(c) }), c.title && c.body ? h('span', { class: 'txt', text: c.body }) : null,
    h('span', { class: 'by', text: [byline(c), extras(c)].filter(Boolean).join(', ') }));
}
// 오래된 조각부터 묶기 때문에 새 조각이 와도 이미 이어 붙인 묶음은 모양이 바뀌지 않습니다.
function quilt(area, items) {
  var box = h('div', { class: 'quilt' }), els = items.map(function (i) { return i.make(); });
  area.replaceChildren(box); box.append.apply(box, els);
  function lay() {
    var W = box.clientWidth, per = W >= 1000 ? 7 : W >= 620 ? 5 : 3, y = 0, end = items.length % per || per, start = 0;
    if (!W) return;
    while (start < items.length) {
      var ids = [], sum = 0;
      for (var i = start; i < end; i++) { ids.push(i); sum += items[i].weight; }
      var H = Math.round(Math.max(ids.length === 1 ? 220 : 260, sum * (W < 620 ? 44000 : 40000) / W));
      split(ids, 0, y, W, H);
      y += H; start = end; end += per;
    }
    box.style.height = y + 'px';
  }
  function split(ids, x, y, w, hgt) {
    if (ids.length === 1) { var s = els[ids[0]].style; s.left = x + 'px'; s.top = y + 'px'; s.width = w + 'px'; s.height = hgt + 'px'; return; }
    var total = 0, run = 0, best = 1, gap = Infinity;
    ids.forEach(function (i) { total += items[i].weight; });
    for (var k = 1; k < ids.length; k++) { run += items[ids[k - 1]].weight; if (Math.abs(run / total - .46) < gap) { gap = Math.abs(run / total - .46); best = k; } }
    var a = ids.slice(0, best), b = ids.slice(best), r = 0;
    a.forEach(function (i) { r += items[i].weight; });
    r = Math.min(.68, Math.max(.32, r / total));
    if (w >= 300 && (w > hgt * 1.05 || hgt < 280)) { var c = Math.round(w * r); split(a, x, y, c, hgt); split(b, x + c, y, w - c, hgt); }
    else { var d = Math.round(hgt * r); split(a, x, y, w, d); split(b, x, y + d, w, hgt - d); }
  }
  lay();
  if (area.watch) area.watch.disconnect();
  var last = box.clientWidth;
  area.watch = new ResizeObserver(function () { if (box.isConnected && box.clientWidth !== last) { last = box.clientWidth; lay(); } });
  area.watch.observe(box);
}
function row(c, n, where) {
  return h('button', { class: 'row', style: paint(color(n)), onclick: function () { openCard(c, where); } }, h('span', { class: 'body' },
    c.status === 'pending' ? h('span', { class: 'badge', text: '확인 기다림' }) : null, h('strong', { text: titleOf(c) }),
    c.title && c.body ? h('span', { class: 'txt', text: c.body }) : null, h('span', { class: 'by', text: [where, byline(c), extras(c)].filter(Boolean).join(', ') })), hasPic(c) ? pic(c) : null);
}
function newest(a, b) { return a.date === b.date ? (a.at < b.at ? 1 : -1) : (a.date < b.date ? 1 : -1); }
function flow(area, cards) {
  var box = h('div', { class: 'flow' }), day = '';
  cards.slice().sort(newest).forEach(function (c) { if (c.date !== day) box.append(h('h2', { text: dateText(day = c.date) })); box.append(row(c, c.n)); });
  area.replaceChildren(box);
}
function calendar(area, cards) {
  var m = state.month || (cards.length ? cards.slice().sort(newest)[0].date : today()).slice(0, 7), y = +m.slice(0, 4), mo = +m.slice(5) - 1, by = {};
  cards.forEach(function (c) { (by[c.date] = by[c.date] || []).push(c); });
  function move(n) { return function () { var d = new Date(y, mo + n, 1); state.month = iso(d.getFullYear(), d.getMonth(), 1).slice(0, 7); draw(area); }; }
  var grid = h('div', { class: 'cal' }, '일월화수목금토'.split('').map(function (d) { return h('div', { class: 'dow', text: d }); }));
  for (var i = new Date(y, mo, 1).getDay(); i > 0; i--) grid.append(h('div'));
  for (var d = 1, n = new Date(y, mo + 1, 0).getDate(); d <= n; d++) {
    var key = iso(y, mo, d);
    grid.append(h('div', { class: key === today() ? 'today' : '' }, h('span', { text: d }), (by[key] || []).map(function (c) {
      return h('button', { class: 'chip', style: paint(color(c.n)), text: titleOf(c), 'aria-label': dateText(c.date) + ' ' + titleOf(c), onclick: function () { openCard(c); } }); })));
  }
  area.replaceChildren(h('div', { class: 'calhead' }, h('button', { class: 'btn', text: '이전 달', onclick: move(-1) }), h('h2', { text: y + '년 ' + (mo + 1) + '월' }), h('button', { class: 'btn', text: '다음 달', onclick: move(1) })), grid);
}
/* 세션: 천을 폭폭이 걸어 두듯 세로 칸을 가로로 잇습니다. */
function sessionsOf() { return (state.board && state.board.sessions) || []; }
function sessionName(id) { return (sessionsOf().filter(function (s) { return s.id === id; })[0] || {}).name || ''; }
function spots() {
  var c = document.querySelector('.cols'), out = { b: state.b, x: c ? c.scrollLeft : 0, y: {} };
  if (c) c.querySelectorAll('.pile').forEach(function (p) { out.y[p.dataset.s] = p.scrollTop; });
  return out;
}
function putBack(k) {
  var c = document.querySelector('.cols'), jump = state.jump;
  if (!c || k.b !== state.b) return;
  c.scrollLeft = k.x;
  c.querySelectorAll('.pile').forEach(function (p) { p.scrollTop = k.y[p.dataset.s] || 0; });
  state.jump = null;
  if (jump == null) return;
  // 방금 올린 글이나 새로 만든 세션이 보이는 곳으로 옮깁니다.
  var p = [].filter.call(c.querySelectorAll('.pile'), function (x) { return x.dataset.s === jump; })[0];
  if (jump === 'end') c.scrollLeft = c.scrollWidth;
  else if (p) { p.scrollTop = p.scrollHeight; var s = p.parentNode; if (s.offsetLeft < c.scrollLeft || s.offsetLeft + s.offsetWidth > c.scrollLeft + c.clientWidth) c.scrollLeft = s.offsetLeft - 12; }
}
function columns(area, cards) {
  if (!state.board.sessions) {
    area.replaceChildren(h('div', { class: 'empty' }, h('h2', { text: '저장소 업데이트가 필요합니다' }), h('p', { text: state.owner ? '앱스 스크립트에 새 저장소 코드를 붙여 넣고 새 버전으로 배포하면 세션을 쓸 수 있습니다.' : '관리자가 준비하는 중입니다. 다른 보기로 볼 수 있습니다.' })));
    return;
  }
  var list = sessionsOf(), can = state.owner || state.board.access === 'post', by = { '': [] };
  list.forEach(function (s) { by[s.id] = []; });
  cards.forEach(function (c) { (by[c.session] || by['']).push(c); });
  if (!list.length) {
    area.replaceChildren(h('div', { class: 'empty' }, h('h2', { text: '아직 세션이 없습니다' }), h('p', { text: '모둠, 날짜, 주제처럼 나누고 싶은 이름으로 세션을 만들면 글을 칸마다 따로 쌓을 수 있습니다.' }),
      state.owner ? h('button', { class: 'btn main', text: '세션 추가', onclick: function () { nameSession(); } }) : null));
    return;
  }
  var box = h('div', { class: 'cols', tabindex: '0', role: 'region', 'aria-label': '세션, 좌우로 넘겨 볼 수 있습니다' });
  if (by[''].length) box.append(column({ id: '', name: '정하지 않음' }, by[''], ['#CBD5D1'], false));
  list.forEach(function (s, i) { box.append(column(s, by[s.id], COLORS[(i * 3) % 7], can, i, list.length)); });
  if (state.owner) box.append(h('button', { class: 'addcol', onclick: function () { nameSession(); } }, h('span', { 'aria-hidden': 'true', text: '+' }), '세션 추가'));
  function slide(n) { return function () { box.scrollBy({ left: n * Math.max(280, box.clientWidth * .8), behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' }); }; }
  var prev = h('button', { class: 'btn', text: '이전 세션', onclick: slide(-1) }), next = h('button', { class: 'btn', text: '다음 세션', onclick: slide(1) }), nav = h('div', { class: 'slide' }, h('span', { text: '세션 ' + list.length + '개' }), prev, next);
  function ends() { nav.hidden = box.scrollWidth <= box.clientWidth + 2; prev.disabled = box.scrollLeft < 4; next.disabled = box.scrollLeft + box.clientWidth > box.scrollWidth - 4; }
  box.addEventListener('scroll', ends, { passive: true });
  area.replaceChildren(nav, box);
  if (area.watch) area.watch.disconnect();
  area.watch = new ResizeObserver(ends); area.watch.observe(box);
}
function column(s, cards, c, can, i, n) {
  return h('section', { class: 'col', style: paint(c), 'aria-label': s.name },
    h('header', {}, h('h2', { text: s.name }), h('span', { class: 'n', text: cards.length + '개' }), s.id && state.owner ? h('button', { class: 'more', 'aria-label': s.name + ' 세션 설정', text: '설정', onclick: function () { editSession(s, i, n); } }) : null),
    h('div', { class: 'pile', 'data-s': s.id }, cards.map(function (c) {
      var fresh = state.fresh === c.id;
      if (fresh) state.fresh = '';
      return h('button', { class: 'piece' + (c.status === 'pending' ? ' wait' : '') + (fresh ? ' new' : ''), onclick: function () { openCard(c); } }, hasPic(c) ? pic(c) : null,
        c.status === 'pending' ? h('span', { class: 'badge', text: '확인 기다림' }) : null, h('strong', { text: titleOf(c) }), c.title && c.body ? h('span', { class: 'txt', text: c.body }) : null,
        h('span', { class: 'by', text: [byline(c), extras(c)].filter(Boolean).join(', ') }));
    })),
    can ? h('button', { class: 'plus', 'aria-label': s.name + '에 조각 올리기', onclick: function () { editCard(null, null, s.id); } }, h('span', { 'aria-hidden': 'true', text: '+' })) : null);
}
function sessionDone(jump, msg) { return function (b) { state.board = b; if (jump) state.jump = jump; board(); toast(msg); }; }
function nameSession(s) {
  dialog('#2F5D8A', function (box, close) {
    var name = h('input', { value: s ? s.name : '', maxlength: 40, required: true, placeholder: '예: 1모둠' }), err = errorLine(), save = h('button', { class: 'btn main', text: s ? '저장하기' : '세션 추가' });
    box.append(h('h2', { text: s ? '세션 이름 바꾸기' : '새 세션' }), h('form', { class: 'sheet', style: 'padding:0', onsubmit: function (e) {
      e.preventDefault();
      busy(save, err, '저장하는 중', function () { return api(s ? 'renameSession' : 'addSession', { b: state.b, id: s && s.id, name: name.value }).then(function (b) { close(); sessionDone(s ? '' : 'end', s ? '저장했습니다' : '세션을 추가했습니다')(b); }); });
    } }, h('label', {}, '세션 이름', name), err, h('div', { class: 'acts' }, save, h('button', { type: 'button', class: 'btn', text: '닫기', onclick: close }))));
  });
}
function editSession(s, i, n) {
  dialog('#2F5D8A', function (box, close) {
    var err = errorLine();
    function move(right) { return function (e) { var btn = e.currentTarget; busy(btn, err, '옮기는 중', function () { return api('moveSession', { b: state.b, id: s.id, right: right }).then(function (b) { close(); sessionDone('', '옮겼습니다')(b); }); }); }; }
    box.append(h('h2', { text: s.name }), err, h('div', { class: 'acts' },
      h('button', { class: 'btn', text: '이름 바꾸기', onclick: function () { close(); nameSession(s); } }),
      i > 0 ? h('button', { class: 'btn', text: '왼쪽으로', onclick: move(false) }) : null, i < n - 1 ? h('button', { class: 'btn', text: '오른쪽으로', onclick: move(true) }) : null,
      h('button', { class: 'btn warn', text: '세션 지우기', onclick: function () {
        confirmBox('"' + s.name + '" 세션을 지울까요?', '세션 칸만 사라집니다. 안에 있던 조각은 지워지지 않고 "정하지 않음" 칸으로 옮겨집니다.', '세션 지우기', function () { return api('deleteSession', { b: state.b, id: s.id }).then(function (b) { close(); sessionDone('', '지웠습니다')(b); }); }); } }),
      h('button', { class: 'btn', text: '닫기', onclick: close })));
  });
}
function askThumbs(cards) {
  var groups = {};
  cards.forEach(function (c) {
    if (asked[c.id] || !c.files.some(function (f) { return f.thumb; })) return;
    asked[c.id] = true;
    (groups[c.board] = groups[c.board] || []).push(c.id);
  });
  Object.keys(groups).forEach(function (b) { for (var i = 0; i < groups[b].length; i += 8) load(b, groups[b].slice(i, i + 8)); });
  function load(b, part) {
    api('thumbs', { b: b, ids: part }).then(function (got) {
      Object.assign(thumbs, got);
      document.querySelectorAll('[data-pic]').forEach(function (el) { var s = got[el.dataset.pic]; if (s) el.style.backgroundImage = 'url("' + s + '")'; });
    }, function () { part.forEach(function (id) { delete asked[id]; }); });
  }
}

/* 조각 보기 */
function youtube(link) {
  try {
    var u = new URL(link), host = u.hostname.replace(/^(www|m)\./, ''), id = host === 'youtu.be' ? u.pathname.slice(1) : host === 'youtube.com' ? (u.searchParams.get('v') || (u.pathname.match(/^\/(?:shorts|embed|live)\/([^\/]+)/) || [])[1]) : '';
    return /^[\w-]{11}$/.test(id || '') ? id : '';
  } catch (e) { return ''; }
}
function fileBlob(c, n) {
  return api('file', { b: c.board, id: c.id, n: n }).then(function (f) {
    var s = atob(f.data), a = new Uint8Array(s.length);
    for (var i = 0; i < s.length; i++) a[i] = s.charCodeAt(i);
    return { url: URL.createObjectURL(new Blob([a], { type: f.type })), name: f.name };
  });
}
function openCard(c, where) {
  var urls = [];
  dialog(color(c.n || 0)[0], function (box, close, d) {
    var err = errorLine(), y = youtube(c.link), media = h('div', { class: 'media' });
    if (y) media.append(h('iframe', { src: 'https://www.youtube-nocookie.com/embed/' + y, title: '유튜브 영상', allow: 'fullscreen; encrypted-media; picture-in-picture', referrerpolicy: 'strict-origin-when-cross-origin' }));
    c.files.forEach(function (f, n) {
      var kind = f.type.split('/')[0], slot = h('div'), size = f.size > 1e6 ? (f.size / 1048576).toFixed(1) + 'MB' : Math.ceil(f.size / 1024) + 'KB';
      function load(then) { return fileBlob(c, n).then(function (r) { urls.push(r.url); then(r); }); }
      media.append(slot);
      if (kind === 'image') {
        slot.append(thumbs[c.id] && !n ? h('img', { src: thumbs[c.id], alt: '' }) : h('p', { text: '사진을 가져오는 중입니다.' }));
        load(function (r) { slot.replaceChildren(h('img', { src: r.url, alt: f.name })); }).catch(function (e) { slot.replaceChildren(h('p', { class: 'err', text: e.message })); });
      } else {
        var play = kind === 'video' || kind === 'audio', btn = h('button', { class: 'btn', text: f.name + (play ? ' 재생하기 (' : ' 내려받기 (') + size + ')', onclick: function () {
          busy(btn, err, '가져오는 중', function () { return load(function (r) {
            if (play) slot.replaceChildren(h(kind, { src: r.url, controls: true, autoplay: true, playsinline: true }));
            else { var a = h('a', { href: r.url, download: r.name }); d.append(a); a.click(); a.remove(); }
          }); });
        } });
        slot.append(btn);
      }
    });
    function changed(msg) { return function () { close(); if (where) { open(); toast(msg); return; } return refresh().then(function () { toast(msg); }); }; }
    var can = state.owner || where || (c.mine && state.board.access === 'post'), own = state.owner || where, pub;
    box.append(h('h2', { text: titleOf(c) }), h('small', { text: [where || sessionName(c.session), c.name || (c.byOwner ? '관리자' : '이름 없음'), dateText(c.date)].filter(Boolean).join(', ') }));
    if (c.status === 'pending' && !own) box.append(h('p', { class: 'notice', text: '관리자가 확인하면 모두에게 보입니다.' }));
    if (media.children.length) box.append(media);
    if (c.body) box.append(h('p', { class: 'full', text: c.body }));
    if (c.link) box.append(h('a', { href: c.link, target: '_blank', rel: 'noopener noreferrer', text: c.link }));
    if (c.tags.length) box.append(h('p', { text: c.tags.map(function (t) { return '#' + t; }).join(' ') }));
    box.append(err, h('div', { class: 'acts' },
      own ? (pub = h('button', { class: 'btn' + (c.status === 'pending' ? ' main' : ''), text: c.status === 'pending' ? '공개하기' : '공개 멈추기', onclick: function () {
        busy(pub, err, '바꾸는 중', function () { return api('setStatus', { b: c.board, id: c.id, open: c.status === 'pending' }).then(changed(c.status === 'pending' ? '공개했습니다' : '공개를 멈췄습니다')); }); } })) : null,
      can ? h('button', { class: 'btn', text: '고치기', onclick: function () { close(); editCard(c, where); } }) : null,
      can ? h('button', { class: 'btn warn', text: '지우기', onclick: function () {
        confirmBox('이 조각을 지울까요?', '화면에서 사라집니다. 올린 파일은 관리자의 드라이브 휴지통으로 옮겨집니다.', '조각 지우기', function () { return api('deleteCard', { b: c.board, id: c.id }).then(changed('지웠습니다')); }); } }) : null,
      h('button', { class: 'btn', text: '닫기', onclick: close })));
    d.addEventListener('close', function () { urls.forEach(function (u) { URL.revokeObjectURL(u); }); });
  });
}

/* 조각 올리기 */
function editCard(c, where, into) {
  dialog('#EDCB72', function (box, close) {
    var title = h('input', { value: c ? c.title : '', maxlength: 80 }), body = h('textarea', { rows: 5, maxlength: 4000 }), link = h('input', { type: 'url', value: c ? c.link : '', placeholder: 'https://', maxlength: 1000 }),
      tags = h('input', { value: c ? c.tags.join(' ') : '', placeholder: '봄 과학 현장학습' }), date = h('input', { type: 'date', value: c ? c.date : today(), required: true }),
      name = h('input', { value: c ? c.name : store.get('name') || '', maxlength: 20, autocomplete: 'nickname' }), files = h('input', { type: 'file', multiple: true, accept: 'image/*,video/mp4,video/webm,.mov,audio/*,.pdf,.txt,.zip,.hwp,.hwpx,.docx,.pptx,.xlsx' }), err = errorLine();
    body.value = c ? c.body : '';
    // 첫 화면의 검색 결과에서 열면 그 보드의 세션을 모르므로 세션은 건드리지 않습니다.
    var pick = !where && sessionsOf().length ? h('select', {}, h('option', { value: '', text: '정하지 않음' }), sessionsOf().map(function (s) { return h('option', { value: s.id, text: s.name }); })) : null;
    if (pick) { pick.value = c ? c.session : into || ''; if (!pick.value) pick.value = ''; }
    var save = h('button', { class: 'btn main', text: c ? '저장하기' : '조각 올리기' });
    box.append(h('h2', { text: c ? '조각 고치기' : '새 조각' }), h('form', { class: 'sheet', style: 'padding:0', onsubmit: function (e) {
      e.preventDefault();
      busy(save, err, c ? '저장하는 중' : '올리는 중', function () {
        var card = { title: title.value, body: body.value, link: link.value.trim(), tags: tags.value.split(/[\s,]+/), date: date.value, name: name.value };
        if (pick) card.session = pick.value;
        if (c) return api('editCard', { b: c.board, id: c.id, card: card }).then(function () { close(); if (where) open(); else return refresh().then(function () { toast('저장했습니다'); }); });
        store.set('name', name.value.trim());
        if (files.files.length > 4) return Promise.reject(new Error('파일은 한 조각에 4개까지 올릴 수 있습니다.'));
        return Promise.all([].map.call(files.files, readFile)).then(function (list) { card.files = list; return api('addCard', { b: state.b, card: card }); }).then(function (n) {
          var mine = store.get('mine') || {}; mine[n.id] = n.token; store.set('mine', mine);
          state.fresh = n.id; if (state.view === 'cols') state.jump = n.session || ''; close();
          return refresh().then(function () { toast(n.status === 'pending' ? '올렸습니다. 관리자가 확인하면 모두에게 보입니다.' : '올렸습니다'); });
        });
      });
    } }, pick ? h('label', {}, '세션', pick) : null, h('label', {}, '제목', title), h('label', {}, '내용', body),
      c ? null : h('label', {}, '사진, 영상, 파일', files, h('small', { text: '4개까지, 하나에 10MB까지 올릴 수 있습니다. 긴 영상은 아래에 유튜브 링크를 넣어 주세요.' })),
      h('label', {}, '링크', link), h('div', { class: 'two' }, h('label', {}, '태그', tags), h('label', {}, '날짜', date)), h('label', {}, '이름', name),
      err, h('div', { class: 'acts' }, save, h('button', { type: 'button', class: 'btn', text: '닫기', onclick: close }))));
  });
}
function shrink(source, w, hgt, max, q) {
  var r = Math.min(1, max / Math.max(w, hgt)), cv = h('canvas', { width: Math.max(1, Math.round(w * r)), height: Math.max(1, Math.round(hgt * r)) }), x = cv.getContext('2d');
  x.fillStyle = '#fff'; x.fillRect(0, 0, cv.width, cv.height); x.drawImage(source, 0, 0, cv.width, cv.height);
  return cv.toDataURL('image/jpeg', q).split(',')[1];
}
function raw(f) { return new Promise(function (ok, no) { var r = new FileReader(); r.onload = function () { ok(r.result.split(',')[1] || ''); }; r.onerror = function () { no(new Error('"' + f.name + '" 을(를) 읽지 못했습니다.')); }; r.readAsDataURL(f); }); }
function limit(f) { if (f.size > 10485760) throw new Error('"' + f.name + '" 이(가) 10MB를 넘습니다. 긴 영상은 유튜브 링크로 올려 주세요.'); }
// 사진은 줄여서 올립니다. 다시 그리면서 촬영 위치 같은 숨은 정보도 지워집니다.
async function readFile(f) {
  if (/^image\//.test(f.type) || /\.hei[cf]$/i.test(f.name)) {
    var img;
    try { img = await createImageBitmap(f); } catch (e) { throw new Error('"' + f.name + '" 은(는) 이 브라우저가 읽지 못하는 사진입니다. JPG나 PNG로 바꿔 올려 주세요.'); }
    var thumb = shrink(img, img.width, img.height, 480, .72);
    if (f.type === 'image/gif') { limit(f); return { name: f.name, data: await raw(f), thumb: thumb }; }
    return { name: f.name.replace(/\.[^.]*$/, '') + '.jpg', data: shrink(img, img.width, img.height, 1800, .86), thumb: thumb };
  }
  limit(f);
  return { name: f.name, data: await raw(f), thumb: /^video\//.test(f.type) ? await videoThumb(f) : '' };
}
function videoThumb(f) {
  return new Promise(function (ok) {
    var v = document.createElement('video'), url = URL.createObjectURL(f), timer = setTimeout(function () { done(''); }, 5000);
    function done(x) { clearTimeout(timer); URL.revokeObjectURL(url); ok(x); }
    v.muted = true; v.playsInline = true; v.preload = 'auto';
    v.onloadeddata = function () { v.currentTime = Math.min(1, (v.duration || 0) / 2); };
    v.onseeked = function () { try { done(shrink(v, v.videoWidth, v.videoHeight, 480, .72)); } catch (e) { done(''); } };
    v.onerror = function () { done(''); };
    v.src = url;
  });
}

/* AI 요약 */
function aiSetup() {
  dialog('#EDCB72', function (box, close) {
    var now = h('p', { role: 'status', text: '설정을 확인하는 중입니다.' }), key = h('input', { type: 'password', autocomplete: 'off', spellcheck: 'false', maxlength: 300, required: true }), err = errorLine();
    var save = h('button', { class: 'btn main', text: '확인하고 저장하기' }), drop = h('button', { type: 'button', class: 'btn warn', text: '키 지우기', hidden: true, onclick: function () {
      confirmBox('API 키를 지울까요?', '조각보에서만 지워집니다. 이미 만든 요약은 남습니다.', '키 지우기', function () { return api('saveAiKey', { key: '' }).then(function (s) { tell(s); toast('지웠습니다'); }); }); } });
    function tell(s) { now.textContent = s.ready ? '키가 저장되어 있습니다(끝 네 글자 ' + s.tail + '). ' + s.model + ' 모델로 요약합니다.' : '아직 키가 없습니다. 키를 넣으면 보드에서 AI 요약을 쓸 수 있습니다.'; drop.hidden = !s.ready; }
    api('ai').then(tell, function (e) { now.textContent = ''; err.textContent = e.message; });
    box.append(h('h2', { text: 'AI 설정' }), now, h('form', { class: 'sheet', style: 'padding:0', onsubmit: function (e) {
      e.preventDefault();
      busy(save, err, '키를 확인하는 중', function () { return api('saveAiKey', { key: key.value }).then(function (s) { key.value = ''; tell(s); toast('저장했습니다'); }); });
    } }, h('label', {}, 'Google API 키', key, h('small', {}, h('a', { href: 'https://aistudio.google.com/apikey', target: '_blank', rel: 'noopener noreferrer', text: 'Google AI Studio에서 키 만들기' }))),
      h('p', { text: '키는 저장소를 설치한 구글 계정의 앱스 스크립트에 보관하고, 이 화면에 다시 보여 주지 않습니다. 관리자 모두가 이 키로 요약하며 요금도 이 키로 나옵니다.' }),
      h('p', { text: '무료로 쓰면 보낸 글을 구글이 제품 개선에 쓰고 사람이 읽을 수도 있습니다. 개인정보가 있는 보드라면 결제를 연결한 키를 써 주세요.' }),
      err, h('div', { class: 'acts' }, save, drop, h('button', { type: 'button', class: 'btn', text: '닫기', onclick: close }))));
  });
}
function rich(text) {
  var out = h('div', { class: 'rich' }), ul;
  text.split('\n').forEach(function (l) {
    l = l.trim().replace(/\*\*/g, '');
    if (/^[-*] /.test(l)) { if (!ul) out.append(ul = h('ul')); ul.append(h('li', { text: l.slice(2) })); return; }
    ul = null;
    if (l) out.append(/^#+ /.test(l) ? h('h3', { text: l.replace(/^#+ /, '') }) : h('p', { text: l }));
  });
  return out;
}
function summaryNote(s) { return (s.part ? '"' + s.part + '" 세션, ' : '') + '글 ' + s.used + '개를 ' + new Date(s.at).toLocaleString('ko-KR', { dateStyle: 'medium', timeStyle: 'short' }) + '에 요약했습니다.' + (s.used < s.total ? ' 글이 많아 ' + (s.total - s.used) + '개는 넣지 못했습니다.' : ''); }
function summary() {
  dialog('#EDCB72', function (box, close) {
    var b = state.b, list = sessionsOf(), area = h('div', { role: 'status' }, h('p', { text: '요약을 확인하는 중입니다.' })), err = errorLine(), last;
    var pick = h('select', {}, h('option', { value: '', text: '보드 전체' }), list.map(function (s) { return h('option', { value: s.id, text: s.name }); }));
    var make = h('button', { class: 'btn main', text: '요약하기', onclick: function () { busy(make, err, '요약하는 중', function () { return api('summarize', { b: b, only: pick.value }).then(tell); }); } });
    var copy = h('button', { class: 'btn', text: '복사하기', hidden: true, onclick: function () { navigator.clipboard.writeText(last.text.replace(/^#+ /gm, '')).then(function () { toast('복사했습니다'); }, function () { toast('복사하지 못했습니다. 글을 직접 골라 복사해 주세요.'); }); } });
    function tell(r) {
      last = r.last; copy.hidden = !last; make.disabled = !r.ready;
      area.replaceChildren(last ? h('div', {}, rich(last.text), h('small', { text: summaryNote(last) + ' AI가 쓴 글이라 틀릴 수 있습니다.' })) :
        h('p', { text: r.ready ? '공개된 글을 모아 요약합니다. 올린 사람 이름, 첨부 파일, 링크는 보내지 않습니다. 본문에 적힌 이름은 함께 보내지니 먼저 살펴봐 주세요.' : '첫 화면의 "AI 설정"에서 API 키를 넣으면 쓸 수 있습니다.' }));
    }
    api('summary', { b: b }).then(tell, function (e) { area.replaceChildren(); make.disabled = true; err.textContent = e.message; });
    box.append(h('h2', { text: 'AI 요약' }), area, list.length ? h('label', {}, '요약할 곳', pick) : '', err, h('div', { class: 'acts' }, make, copy, h('button', { class: 'btn', text: '닫기', onclick: close })));
  });
}

/* PDF로 저장: 종이에 맞춘 화면을 만들어 브라우저의 인쇄 기능으로 저장합니다. */
var paperUrls = [];
function clearPaper() { paperUrls.forEach(function (u) { URL.revokeObjectURL(u); }); paperUrls = []; document.querySelectorAll('.paper').forEach(function (p) { p.remove(); }); }
function exportPdf() {
  dialog('#A9CFCB', function (box, close, d) {
    var err = errorLine(), stop = false, ready = false, list = sessionsOf(), saved = null;
    function check(text, on) { var i = h('input', { type: 'checkbox', checked: on, onchange: reset }); return { i: i, el: h('label', { class: 'check' }, i, h('span', { text: text })) }; }
    var photos = check('사진 넣기', true), names = check('올린 사람 이름 넣기', true), wait = check('확인을 기다리는 조각도 넣기', false), ai = check('AI 요약 넣기', false);
    var pick = h('select', { onchange: reset }, h('option', { value: '', text: '보드 전체' }), list.map(function (s) { return h('option', { value: s.id, text: s.name }); }));
    var note = h('p', { role: 'status', text: '' }), make = h('button', { class: 'btn main', text: 'PDF 준비하기', onclick: function () {
      if (ready) return window.print();
      var opts = [photos, names, wait, ai].map(function (x) { return x.i; }).concat(pick);
      opts.forEach(function (x) { x.disabled = true; });
      busy(make, err, '준비하는 중', function () { return paper({ photos: photos.i.checked, names: names.i.checked, wait: wait.i.checked, ai: ai.i.checked && saved, only: pick.value }, function (t) { note.textContent = t; }, function () { return stop; }); })
        .then(function () { opts.forEach(function (x) { x.disabled = false; }); if (stop) return clearPaper(); if (document.querySelector('.paper')) { ready = true; make.textContent = '저장 창 열기'; } });
    } });
    function reset() { ready = false; make.textContent = 'PDF 준비하기'; note.textContent = ''; clearPaper(); }
    ai.el.hidden = true;
    api('summary', { b: state.b }).then(function (r) { saved = r.last; ai.el.hidden = !saved; }, function () {});
    d.addEventListener('close', function () { stop = true; });
    box.append(h('h2', { text: 'PDF로 저장' }), h('p', { text: '준비가 끝나면 저장 창을 열고, 프린터를 고르는 곳에서 "PDF로 저장"을 골라 주세요.' }), list.length ? h('label', {}, '저장할 곳', pick) : '',
      h('div', {}, photos.el, names.el, wait.el, ai.el), note, err, h('div', { class: 'acts' }, make, h('button', { class: 'btn', text: '닫기', onclick: close })));
  });
}
function paper(o, tell, stopped) {
  clearPaper();
  var b = state.board, list = sessionsOf(), jobs = [], done = 0, missed = 0;
  var cards = state.cards.filter(function (c) { return (o.wait || c.status !== 'pending') && (!o.only || c.session === o.only); });
  if (!cards.length) return Promise.reject(new Error('저장할 조각이 없습니다.'));
  function one(c) {
    var pics = h('div', { class: 'pics' }), rest = [];
    c.files.forEach(function (f, n) {
      if (!/^image\//.test(f.type)) { rest.push(f.name); return; }
      if (o.photos) jobs.push(function () { return fileBlob(c, n).then(function (r) { paperUrls.push(r.url); var i = h('img', { src: r.url, alt: f.name }); return i.decode().then(function () { pics.append(i); }); }); });
      else rest.push(f.name);
    });
    return h('article', {}, h('h3', { text: titleOf(c) }), c.body && (c.title || c.body.trim() !== titleOf(c)) ? h('p', { class: 'full', text: c.body }) : null, pics,
      c.link ? h('p', { class: 'meta', text: c.link }) : null, rest.length ? h('p', { class: 'meta', text: '첨부: ' + rest.join(', ') }) : null,
      h('p', { class: 'meta', text: [o.names ? c.name || (c.byOwner ? '관리자' : '이름 없음') : '', dateText(c.date), c.tags.map(function (t) { return '#' + t; }).join(' '), c.status === 'pending' ? '확인 기다림' : ''].filter(Boolean).join(', ') }));
  }
  var parts = list.length ? list.concat({ id: '', name: '정하지 않음' }).map(function (s) {
    return { name: s.name, cards: cards.filter(function (c) { return s.id ? c.session === s.id : !sessionName(c.session); }) }; }).filter(function (p) { return p.cards.length; }) : [{ name: '', cards: cards }];
  var root = h('div', { class: 'paper' }, h('header', {}, h('h1', { text: b.title }), b.desc ? h('p', { class: 'full', text: b.desc }) : null, h('p', { class: 'meta', text: dateText(today()) + ' 저장, 조각 ' + cards.length + '개' })),
    o.ai ? h('section', { class: 'ai' }, h('h2', { text: 'AI 요약' }), rich(o.ai.text), h('p', { class: 'meta', text: summaryNote(o.ai) + ' AI가 쓴 글이라 틀릴 수 있습니다.' })) : null,
    parts.map(function (p) { return h('section', {}, p.name ? h('h2', { text: p.name }) : null, p.cards.map(one)); }));
  var total = jobs.length;
  function next() {
    var job = jobs.shift();
    if (!job || stopped()) return Promise.resolve();
    return job().catch(function () { missed++; }).then(function () { done++; tell('사진을 가져오는 중입니다(' + done + '/' + total + ').'); return next(); });
  }
  if (total) tell('사진을 가져오는 중입니다(0/' + total + ').');
  return Promise.all([next(), next(), next()]).then(function () {
    if (stopped()) return;
    document.body.append(root);
    tell(missed ? '사진 ' + missed + '장을 가져오지 못했습니다. 그대로 저장하면 그 사진은 빠집니다.' : '준비가 끝났습니다.');
  });
}

/* 링크 나누기 */
function share() {
  dialog('#7D4560', function (box, close) {
    var url = shareUrl(state.b), qr = qrcode(0, 'M'), pic = h('div', { class: 'qr', role: 'img', 'aria-label': '보드 주소 QR 코드' }), input = h('input', { value: url, readonly: true, onfocus: function () { input.select(); } }), priv = state.board.access === 'private';
    qr.addData(url); qr.make(); pic.innerHTML = qr.createSvgTag({ cellSize: 6, margin: 12, scalable: true });
    box.append(h('h2', { text: '링크 나누기' }), h('p', { text: priv ? '지금은 "관리자만 보기"라서 링크를 받아도 열 수 없습니다. 보드 설정에서 공개 범위를 먼저 바꿔 주세요.' : '이 링크를 가진 사람은 로그인 없이 ' + (state.board.access === 'post' ? '보고 올릴' : '볼') + ' 수 있습니다.' }), pic, h('label', {}, '보드 주소', input),
      h('div', { class: 'acts' }, h('button', { class: 'btn main', text: '주소 복사하기', onclick: function () {
        var ok = function () { toast('복사했습니다'); }, old = function () { input.select(); document.execCommand('copy') ? ok() : toast('복사하지 못했습니다. 주소를 길게 눌러 복사해 주세요.'); };
        navigator.clipboard ? navigator.clipboard.writeText(url).then(ok, old) : old();
      } }), h('button', { class: 'btn', text: '닫기', onclick: close })));
  });
}

addEventListener('popstate', function () { document.querySelectorAll('dialog').forEach(function (d) { d.close(); }); go(boardId(), true); });
open();
})();
