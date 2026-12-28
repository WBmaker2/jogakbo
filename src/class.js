/* 수업 활동 틀: 세션, 안내 글, 보드 설정을 한 번에 준비합니다. */
var KITS = [
  { name: '생각 열기', about: '수업을 시작하며 떠오르는 생각과 궁금한 점을 모읍니다.', bg: 'g4', list: [['떠오르는 생각', '주제를 들었을 때 가장 먼저 떠오르는 낱말이나 경험을 적어 보세요.'], ['궁금한 점', '오늘 꼭 알고 싶은 것을 물음표로 끝나는 문장으로 적어 보세요.']] },
  { name: '아는 것, 궁금한 것, 배운 것', about: '단원을 시작할 때부터 마칠 때까지 배움의 변화를 봅니다.', bg: 'p2', list: [['이미 아는 것', '이 주제에 대해 지금 알고 있는 것을 적어 보세요.'], ['궁금한 것', '더 알고 싶은 것을 적어 보세요.'], ['새로 배운 것', '공부한 뒤에 새로 알게 된 것을 적어 보세요. 처음 생각과 달라진 점이 있으면 함께 적습니다.']] },
  { name: '모둠 토의', about: '모둠마다 한 칸씩 의견을 모으고 마지막에 함께 정리합니다.', bg: 'g5', list: [1, 2, 3, 4, 5, 6].map(function (n) { return [n + '모둠', '모둠에서 나온 의견과 그렇게 생각한 까닭을 적어 주세요.']; }).concat([['함께 정리하기', '다른 모둠의 의견을 읽고, 우리 반의 생각을 한 문장으로 정리해 보세요.']]) },
  { name: '찬반 토론', about: '두 입장의 근거를 나란히 놓고 견줍니다.', bg: 'g2', list: [['찬성', '찬성하는 까닭과 뒷받침할 자료를 적어 주세요.'], ['반대', '반대하는 까닭과 뒷받침할 자료를 적어 주세요.'], ['생각이 바뀌었어요', '토론한 뒤 생각이 달라졌다면 어떤 말 때문이었는지 적어 보세요.']] },
  { name: '작품 감상', about: '작품 사진을 올리고 서로 칭찬을 남깁니다.', bg: 'g3', rubric: ['표현', '정성', '설명'], list: [['우리 작품', '작품 사진을 올리고, 가장 신경 쓴 부분을 적어 주세요. 친구 작품에는 좋았던 점을 댓글로 남깁니다.'], ['감상 나누기', '가장 기억에 남는 작품과 그 까닭을 적어 보세요.']] },
  { name: '책 이야기', about: '읽은 책의 장면과 생각을 나눕니다.', bg: 'g5', rubric: ['내용 이해', '내 생각', '표현'], list: [['기억에 남는 장면', '어떤 장면이었는지, 왜 기억에 남는지 적어 보세요.'], ['인물에게 한마디', '책 속 인물에게 하고 싶은 말을 적어 보세요.'], ['친구에게 추천', '이 책을 누구에게 권하고 싶은지, 그 까닭은 무엇인지 적어 보세요.']] },
  { name: '실험과 관찰', about: '예상하고, 살펴보고, 알게 된 것을 차례로 적습니다.', bg: 'c5', rubric: ['예상', '관찰', '정리'], list: [['예상하기', '어떤 결과가 나올지, 왜 그렇게 생각하는지 적어 보세요.'], ['관찰한 것', '본 것, 들은 것, 잰 것을 그대로 적고 사진을 붙여 주세요.'], ['알게 된 것', '예상과 견주어 알게 된 것을 적어 보세요.']] },
  { name: '수업 마무리 질문', about: '배운 것과 헷갈리는 것을 확인합니다. 글은 선생님이 확인한 뒤 공개됩니다.', bg: 'c3', moderate: true, list: [['오늘 배운 것', '오늘 배운 것 가운데 가장 중요한 것 하나를 내 말로 적어 보세요.'], ['아직 헷갈리는 것', '잘 모르겠는 부분을 적어 주세요. 다음 시간에 함께 풀어 봅니다.'], ['선생님께', '수업에 대해 하고 싶은 말을 적어 주세요.']] }
];
function kitPicker(apply) {
  var pick = h('select', { onchange: tell }, h('option', { value: '', text: '빈 보드로 시작하기' }), KITS.map(function (k, i) { return h('option', { value: i, text: k.name }); })), info = h('div', { class: 'kit', role: 'status' });
  function tell() {
    var k = KITS[pick.value];
    info.replaceChildren.apply(info, k ? [h('p', { text: k.about }), h('ul', {}, k.list.map(function (s) { return h('li', {}, h('b', { text: s[0] }), ' ' + s[1]); })), h('small', { text: '세션과 안내 글은 만든 뒤에 언제든 고칠 수 있습니다.' })] : []);
    apply(k);
  }
  return { el: h('div', {}, h('label', {}, h('span', { class: 'with' }, '수업 활동 틀', ask('kits')), pick), info), get: function () { return KITS[pick.value]; } };
}

/* 학생 코드: 로그인 대신 숫자 8자리로 누구의 글인지 알아봅니다. */
function myCode() { try { var s = sessionStorage.getItem('jogakbo.' + SPACE + 'me'); if (s) return s; } catch (e) {} return store.get('me') || memory.code || ''; }
function setCode(code, keep) {
  memory.code = code; store.set('me', keep && code ? code : null);
  try { code ? sessionStorage.setItem('jogakbo.' + SPACE + 'me', code) : sessionStorage.removeItem('jogakbo.' + SPACE + 'me'); } catch (e) {}
}
// 개인 QR 로 들어오면 주소에 코드가 남지 않게 바로 지웁니다. # 뒤의 글자는 서버로 가지 않습니다.
function readHash() {
  var m = /^#me=(\d{8})$/.exec(location.hash);
  if (m) { setCode(m[1], false); history.replaceState(null, '', location.pathname + location.search); }
}
function needMe() { return !!state.board && !!state.board.roster && !state.owner && !state.me; }
function joinForm(done) {
  var code = h('input', { inputmode: 'numeric', autocomplete: 'off', maxlength: 11, required: true, class: 'code', placeholder: '숫자 8자리' }), keep = h('input', { type: 'checkbox' }), err = errorLine(), go = h('button', { class: 'btn main', text: '들어가기' });
  return h('form', { class: 'sheet', style: 'padding:0', onsubmit: function (e) {
    e.preventDefault();
    var v = code.value.replace(/\D/g, '');
    if (v.length !== 8) { err.textContent = '코드는 숫자 8자리입니다. 빠진 숫자가 없는지 살펴봐 주세요.'; code.focus(); return; }
    busy(go, err, '확인하는 중', function () { return api('desk', { me: v }).then(function (d) { setCode(v, keep.checked); return done(d); }); });
  } }, h('label', {}, '내 코드', code), h('label', { class: 'check' }, keep, h('span', {}, '이 기기에서 기억하기', h('br'), h('small', { text: '여럿이 함께 쓰는 기기라면 켜지 마세요.' }))), err, h('div', { class: 'acts' }, go));
}
function joinBox(then) {
  dialog('#2F5D8A', function (box, close) {
    box.append(head('내 코드로 들어가기', 'code'), h('p', { text: '이 보드에는 우리 반 학생만 글을 올립니다. 선생님께 받은 코드를 넣어 주세요.' }), joinForm(function () {
      return refresh(true).then(function () {
        if (!state.me) { setCode(''); throw new Error('이 보드의 학생 명단에 없는 코드입니다. 다른 반 코드가 아닌지 확인해 주세요.'); }
        close(); toast(state.me.label + ' 이름으로 들어왔습니다'); if (then) then();
      });
    }), h('div', { class: 'acts' }, h('button', { class: 'btn', text: '닫기', onclick: close })));
  });
}
function leave() { setCode(''); state.me = null; state.my = false; toast('나갔습니다. 다음 사람은 자기 코드로 들어와 주세요.'); if (state.b) { state.cards = []; delete seen[state.b]; open(); } else desk(); }
function meMenu(e) {
  pop(e.currentTarget, [[state.my ? '모든 글 보기' : '내 글만 보기', function () { state.my = !state.my; board(); }], ['우리 반 보드', function () { desk(); }], ['나가기', leave]]);
}
function desk() { clearPaper(); state.b = ''; state.board = null; state.desk = true; history.pushState(null, '', route({ desk: 1 })); open(); }
function openDesk() {
  var me = visit; wallpaper(null); document.title = '우리 반 보드';
  if (!myCode()) return show(h('div', { class: 'gate' }, h('h1', { class: 'brand', text: '조각보' }), h('h2', {}, h('span', { class: 'with' }, '내 코드로 들어가기', ask('code'))), joinForm(function () { open(); })));
  loading('우리 반 보드를 찾는 중입니다.');
  api('desk').then(function (d) {
    if (me !== visit) return;
    var quilt = h('div', { class: 'quilt' }, d.boards.map(function (b) {
      var k = b.look && lookOf(b);
      return h('button', { class: 'bd' + (k === 'photo' || (k && WALLS[k][2]) ? ' deep' : ''), style: k ? (k === 'photo' ? 'background-color:#59656C' : 'background:' + WALLS[k][1]) : null, onclick: function () { go(b.id); } }, h('strong', { text: b.title }), h('span', { class: 'mid' }), h('small', { text: b.access === 'post' ? '글을 올릴 수 있어요' : '볼 수 있어요' }));
    }));
    show(h('header', { class: 'top' }, h('div', { class: 'name' }, h('h1', { text: d.me.label + ', 어서 오세요' }), h('p', { class: 'desc', text: '우리 반 보드입니다. 하나를 골라 들어가세요.' })), h('div', { class: 'acts' }, h('button', { class: 'btn', text: '나가기', onclick: leave }))),
      d.boards.length ? quilt : h('div', { class: 'empty' }, h('h2', { text: '아직 열린 보드가 없습니다' }), h('p', { text: '선생님이 보드를 열면 여기에 보입니다.' })));
    dye(quilt, d.boards);
  }, function (e) { if (me !== visit) return; if (e.code === 'me') { setCode(''); open(); toast(e.message); } else failed(e); });
}

/* 관리자 화면에서는 번호와 이름을 함께 보여 줍니다. 발표와 PDF 에는 별명이나 번호만 나옵니다. */
function person(c) { return state.owner && c.pid && ((state.board || {}).people || []).filter(function (p) { return p.id === c.pid; })[0]; }
function callOf(p) { return p.no + '번' + (p.name || p.nick ? ' ' + (p.name || p.nick) : ''); }
function nameOf(c) { var p = person(c); return p ? callOf(p) : c.name || (c.byOwner || c.owner ? '관리자' : '이름 없음'); }

/* 학생 명단 */
function rosters() {
  dialog('#9DBB97', function (box, close) {
    var area = h('div', { role: 'status' }, h('p', { text: '명단을 불러오는 중입니다.' })), err = errorLine();
    function list(all) {
      area.replaceChildren.apply(area, all.length ? all.map(function (r) {
        return h('div', { class: 'gone' }, h('div', {}, h('strong', { text: r.name }), h('small', { text: r.people.length + '명' })), h('div', { class: 'acts' },
          h('button', { class: 'btn', text: '고치기', 'aria-label': r.name + ' 고치기', onclick: function () { close(); editRoster(r); } }), h('button', { class: 'btn', text: '코드 카드', 'aria-label': r.name + ' 코드 카드 인쇄', onclick: function () { codeCards(r); } }),
          h('button', { class: 'btn', text: '성장 기록', 'aria-label': r.name + ' 성장 기록', onclick: function () { pickFolio(r); } })));
      }) : [h('p', { text: '아직 명단이 없습니다. 명단을 만들면 학생마다 코드가 생기고, 누가 올렸는지 모아 볼 수 있습니다.' })]);
    }
    api('rosters').then(list, function (e) { area.replaceChildren(); err.textContent = e.message; });
    box.append(head('학생 명단', 'roster'), area, err, h('div', { class: 'acts' }, h('button', { class: 'btn main', text: '명단 만들기', onclick: function () { close(); editRoster(); } }), h('button', { class: 'btn', text: '닫기', onclick: close })));
  });
}
function editRoster(r) {
  dialog('#9DBB97', function (box, close) {
    var name = h('input', { value: r ? r.name : '', maxlength: 40, required: true, placeholder: '예: 5학년 1반' }), rows = h('div', { class: 'people' }), err = errorLine(), save = h('button', { class: 'btn main', text: r ? '저장하기' : '명단 만들기' }), many = h('input', { type: 'number', min: 1, max: 60, value: 25, 'aria-label': '학생 수' });
    function add(p) {
      var no = h('input', { name: 'no', value: p.no || '', maxlength: 6, inputmode: 'numeric', 'aria-label': '번호', required: true }), who = h('input', { name: 'name', value: p.name || '', maxlength: 20, 'aria-label': '이름', autocomplete: 'off', placeholder: '이름' }), nick = h('input', { name: 'nick', value: p.nick || '', maxlength: 20, 'aria-label': '별명', autocomplete: 'off', placeholder: '별명' });
      var line = h('div', {}, no, who, nick, h('button', { type: 'button', class: 'more', 'aria-label': (p.no || '') + '번 줄 빼기', onclick: function () { line.remove(); } }, icon('x')));
      line.person = p; rows.append(line); return line;
    }
    function next() { return String([].reduce.call(rows.children, function (n, l) { return Math.max(n, parseInt(l.children[0].value, 10) || 0); }, 0) + 1); }
    function fill(n) { while (rows.children.length < n) add({ no: next() }); }
    // 엑셀이나 한글에서 복사한 이름 한 줄(세로)을 붙이면 아래 칸으로 차례차례 들어갑니다.
    rows.addEventListener('paste', function (e) {
      var text = e.clipboardData.getData('text/plain').trim(), list = text.split(/\r?\n/), key = e.target.name, i = [].indexOf.call(rows.children, e.target.parentNode);
      if (list.length < 2 || !key) return;
      e.preventDefault(); fill(Math.min(60, i + list.length));
      list.forEach(function (t, n) { var l = rows.children[i + n]; if (l) l.querySelector('[name=' + key + ']').value = t.split('\t')[0].trim().slice(0, 20); });
    });
    if (r) r.people.forEach(add);
    box.append(head(r ? '명단 고치기' : '새 명단', 'roster'), h('form', { class: 'sheet', style: 'padding:0', onsubmit: function (e) {
      e.preventDefault();
      if (!rows.children.length) { err.textContent = '학생 수를 적고 "번호 만들기"를 눌러 주세요.'; return; }
      function send() { return api('saveRoster', { roster: { id: r && r.id, name: name.value, people: [].map.call(rows.children, function (l) { return { id: l.person.id, no: l.children[0].value, name: l.children[1].value, nick: l.children[2].value }; }) } }).then(function (n) { seen = {}; close(); toast('저장했습니다'); r ? rosters() : codeCards(n); }); }
      busy(save, err, '저장하는 중', send);
    } }, h('label', {}, '명단 이름', name), h('p', { text: '번호만 있어도 됩니다. 이름은 관리자에게만 보이고, 보드에는 별명이 보입니다. 별명이 없으면 "3번"처럼 번호가 보입니다.' }),
      h('div', { class: 'maker' }, h('span', { text: '학생' }), many, h('span', { text: '명' }), h('button', { type: 'button', class: 'btn', text: '번호 만들기', onclick: function () { fill(Math.min(60, Number(many.value) || 0)); } })), rows,
      h('button', { type: 'button', class: 'btn', text: '학생 한 명 더하기', onclick: function () { if (rows.children.length < 60) add({ no: next() }).children[1].focus(); } }), err,
      h('div', { class: 'acts' }, save, h('button', { type: 'button', class: 'btn', text: '닫기', onclick: close }), r && h('button', { type: 'button', class: 'btn warn', text: '명단 지우기', onclick: function () {
        confirmBox('"' + r.name + '" 명단을 지울까요?', '학생 코드를 더는 쓸 수 없고, 이 명단을 쓰던 보드에는 누구나 글을 올릴 수 있게 됩니다. 이미 올린 글은 남습니다.', '명단 지우기', function () { return api('deleteRoster', { r: r.id }).then(function () { seen = {}; close(); toast('지웠습니다'); }); }); } }))));
  });
}
function qrSvg(text) { var q = qrcode(0, 'M'); q.addData(text); q.make(); return q.createSvgTag({ cellSize: 4, margin: 0, scalable: true }); }
function deskUrl(code) { return location.origin + route({ desk: 1 }) + '#me=' + code; }
function spaced(code) { return code.slice(0, 4) + ' ' + code.slice(4); }
function codeCards(r) {
  dialog('#9DBB97', function (box, close, d) {
    var err = errorLine(), area = h('div', { class: 'codes' }), named = h('input', { type: 'checkbox', checked: true });
    function draw() {
      area.replaceChildren.apply(area, r.people.map(function (p) {
        var btn = h('button', { class: 'link', text: '새 코드', 'aria-label': callOf(p) + ' 새 코드 만들기', onclick: function () {
          confirmBox(callOf(p) + '의 코드를 새로 만들까요?', '지금 코드는 바로 쓸 수 없게 됩니다. 올린 글은 그대로 이어집니다.', '새 코드 만들기', function () { return api('newCode', { r: r.id, p: p.id }).then(function (n) { r = n; draw(); toast('새 코드를 만들었습니다'); }); }); } });
        return h('div', {}, h('span', { text: callOf(p) }), h('code', { text: spaced(p.code) }), btn);
      }));
    }
    draw();
    d.addEventListener('close', clearPaper);
    box.append(head('"' + r.name + '" 코드 카드', 'cards'), h('p', { text: '카드를 인쇄해 잘라서 한 장씩 나눠 주세요. 학생은 QR 코드를 찍거나 숫자를 넣어 들어옵니다. 코드는 비밀번호와 같으니 다른 친구에게 보이지 않게 알려 주세요.' }),
      h('label', { class: 'check' }, named, h('span', { text: '카드에 이름도 넣기' })), err, h('div', { class: 'acts' }, h('button', { class: 'btn main', text: '카드 인쇄하기', onclick: function () {
        clearPaper();
        document.body.append(h('div', { class: 'paper cards' }, r.people.map(function (p) {
          var q = h('div', { class: 'qr1' }); q.innerHTML = qrSvg(deskUrl(p.code));
          return h('section', {}, q, h('div', {}, h('b', { text: named.checked ? callOf(p) : p.no + '번' }), h('p', { text: r.name }), h('strong', { text: spaced(p.code) }), h('p', { text: HOST ? 'QR 코드를 찍어 들어오세요.' : location.host + ' 에서 "학생 코드로 들어가기"' })));
        })));
        window.print();
      } }), h('button', { class: 'btn', text: '닫기', onclick: close })), area);
  });
}

/* 우리 반 현황과 성장 기록 */
function progress() {
  dialog('#A9CFCB', function (box, close) {
    var pick = h('select', { onchange: draw }, h('option', { value: '', text: '보드 전체' }), sessionsOf().map(function (s) { return h('option', { value: s.id, text: s.name }); })), area = h('div', { role: 'status' });
    function draw() {
      var by = {}, none = [], some = [];
      state.cards.forEach(function (c) { if (c.pid && !c.sending && (!pick.value || c.session === pick.value)) (by[c.pid] = by[c.pid] || []).push(c); });
      state.board.people.forEach(function (p) { (by[p.id] ? some : none).push(p); });
      function group(name, list, cls) {
        return list.length ? h('div', {}, h('h3', { text: name + ' ' + list.length + '명' }), h('div', { class: 'crew ' + cls }, list.map(function (p) {
          var n = (by[p.id] || []).length, wait = (by[p.id] || []).filter(function (c) { return !c.note; }).length;
          return h('button', { onclick: function () { folio({ id: state.board.roster }, p); } }, h('b', { text: callOf(p) }), n ? h('small', { text: '글 ' + n + '개' + (wait ? ', 피드백 전 ' + wait + '개' : ', 피드백 마침') }) : null);
        }))) : '';
      }
      area.replaceChildren(group('아직 올리지 않은 학생', none, 'none'), group('올린 학생', some, ''));
      if (!none.length) area.prepend(h('p', { text: '모두 올렸습니다.' }));
    }
    draw();
    box.append(head('우리 반 현황', 'folio'), h('label', {}, '살펴볼 곳', pick), area, h('small', { text: '이름을 누르면 여러 보드에 올린 글을 모아 봅니다. 이 화면은 관리자만 볼 수 있습니다.' }), h('div', { class: 'acts' }, h('button', { class: 'btn main', text: '닫기', onclick: close })));
  });
}
function pickFolio(r) {
  dialog('#A9CFCB', function (box, close) {
    box.append(head('"' + r.name + '" 성장 기록', 'folio'), h('p', { text: '학생을 고르면 여러 보드에 올린 글을 날짜순으로 모읍니다.' }), h('div', { class: 'crew' }, r.people.map(function (p) { return h('button', { onclick: function () { folio(r, p); } }, h('b', { text: callOf(p) })); })), h('div', { class: 'acts' }, h('button', { class: 'btn', text: '닫기', onclick: close })));
  });
}
function folio(r, p) {
  dialog('#A9CFCB', function (box, close, d) {
    var area = h('div', { role: 'status' }, h('p', { text: '글을 모으는 중입니다.' })), err = errorLine(), stop = false, ready = false, note = h('p', { role: 'status' }), cards = [];
    function check(text, on) { var i = h('input', { type: 'checkbox', checked: on, onchange: function () { ready = false; make.textContent = 'PDF 준비하기'; note.textContent = ''; clearPaper(); } }); return { i: i, el: h('label', { class: 'check' }, i, h('span', { text: text })) }; }
    var pics = check('사진 넣기', true), notes = check('선생님 피드백 넣기', true), real = check('이름 넣기', true);
    var make = h('button', { class: 'btn main', text: 'PDF 준비하기', disabled: true, onclick: function () {
      if (ready) return window.print();
      busy(make, err, '준비하는 중', function () {
        var names = [], by = {};
        cards.forEach(function (c) { if (!by['_' + c.board]) { by['_' + c.board] = { name: c.boardTitle, cards: [] }; names.push('_' + c.board); } by['_' + c.board].cards.push(c); });
        return paper({ photos: pics.i.checked, names: false, notes: notes.i.checked, book: { title: (real.i.checked ? callOf(p) : p.nick || p.no + '번') + ' 성장 기록', desc: cards.length ? dateText(cards[0].date) + '부터 ' + dateText(cards[cards.length - 1].date) + '까지' : '' }, cards: cards, parts: names.map(function (k) { return by[k]; }) }, function (t) { note.textContent = t; }, function () { return stop; });
      }).then(function () { if (stop) return clearPaper(); if (document.querySelector('.paper')) { ready = true; make.textContent = '저장 창 열기'; } });
    } });
    api('folio', { r: r.id, p: p.id }).then(function (list) {
      cards = list; make.disabled = !list.length;
      area.replaceChildren.apply(area, list.length ? list.map(function (c) {
        return h('div', { class: 'leaf' }, h('small', { text: [dateText(c.date), c.boardTitle, c.part].filter(Boolean).join(', ') }), h('strong', { text: titleOf(c) }), c.body && c.body !== titleOf(c) ? h('p', { class: 'full', text: c.body }) : null, c.files.length ? h('small', { text: '첨부: ' + c.files.map(function (f) { return nice(f.name); }).join(', ') }) : null, noteView(c.note));
      }) : [h('p', { text: '아직 올린 글이 없습니다.' })]);
    }, function (e) { area.replaceChildren(); err.textContent = e.message; });
    d.addEventListener('close', function () { stop = true; clearPaper(); });
    box.append(head(callOf(p) + ' 성장 기록', 'folio'), area, h('div', {}, pics.el, notes.el, real.el), note, err, h('div', { class: 'acts' }, make, h('button', { class: 'btn', text: '닫기', onclick: close })));
  });
}

/* 선생님 피드백: 글을 쓴 학생과 관리자에게만 보입니다. */
var STAMPS = [['good', '참 잘했어요', '#B83A4B'], ['deep', '생각이 깊어요', '#2F5D8A'], ['grit', '정성이 보여요', '#7D4560'], ['kind', '친구를 도왔어요', '#3F6B4B'], ['again', '조금만 더 해 봐요', '#8A5A16']], LEVELS = ['', '조금 더 노력해요', '잘했어요', '아주 잘했어요'];
function stampOf(id) { var s = STAMPS.filter(function (x) { return x[0] === id; })[0]; return s ? h('span', { class: 'stamp', style: '--s:' + s[2], text: s[1] }) : null; }
function noteView(n) {
  if (!n) return null;
  var marks = Object.keys(n.marks || {});
  return h('div', { class: 'note' }, h('b', { text: '선생님 피드백' }), stampOf(n.stamp), n.text ? h('p', { class: 'full', text: n.text }) : null, marks.length ? h('ul', {}, marks.map(function (k) { return h('li', { text: k + ': ' + (LEVELS[n.marks[k]] || '') }); })) : null);
}
function feedback(c) {
  if (version() < 8) return '';
  if (!state.owner) return c.note ? h('div', {}, noteView(c.note), h('small', { text: '선생님과 나에게만 보입니다.' })) : '';
  if (c.byOwner) return '';
  var n = c.note || {}, stamp = n.stamp || '', err = errorLine(), text = h('textarea', { rows: 2, maxlength: 300, placeholder: '예: 까닭을 자세히 써서 이해하기 쉬웠어요.' }), save = h('button', { class: 'btn', text: '피드백 남기기' });
  text.value = n.text || '';
  var stamps = h('div', { class: 'stamps', role: 'group', 'aria-label': '칭찬 도장' }, STAMPS.map(function (s) {
    return h('button', { type: 'button', class: 'stamp', style: '--s:' + s[2], text: s[1], 'aria-pressed': String(stamp === s[0]), onclick: function (e) { stamp = stamp === s[0] ? '' : s[0]; [].forEach.call(stamps.children, function (b) { b.setAttribute('aria-pressed', String(b === e.currentTarget && !!stamp)); }); } }); }));
  var marks = (state.board.rubric || []).map(function (k) { var s = h('select', {}, h('option', { value: '', text: '고르지 않음' }), [3, 2, 1].map(function (v) { return h('option', { value: v, text: LEVELS[v] }); })); s.value = (n.marks || {})[k] || ''; return { k: k, s: s, el: h('label', {}, k, s) }; });
  return h('details', { class: 'extra give', open: !!c.note }, h('summary', {}, h('span', { text: c.note ? '선생님 피드백 (남겼습니다)' : '선생님 피드백' })), h('form', { class: 'sheet', style: 'padding:4px 0 14px', onsubmit: function (e) {
    e.preventDefault();
    var m = {}; marks.forEach(function (x) { if (x.s.value) m[x.k] = Number(x.s.value); });
    busy(save, err, '남기는 중', function () { return api('setNote', { b: c.board, id: c.id, note: { stamp: stamp, text: text.value, marks: m } }).then(function (r) { swap(r); state.dirty = true; toast(r.note ? '피드백을 남겼습니다' : '피드백을 지웠습니다'); }); });
  } }, stamps, h('label', {}, h('span', { class: 'with' }, '한마디', ask('note')), text), marks.length ? h('div', { class: 'two' }, marks.map(function (x) { return x.el; })) : null, h('small', { text: '이 글을 쓴 학생과 관리자에게만 보입니다. 모두 비우고 저장하면 지워집니다.' }), err, h('div', { class: 'acts' }, save)));
}

/* 사용 방법 */
var HELP = {
  start: ['처음 시작하기', ['첫 화면의 "보드 만들기"를 누르고 이름을 적습니다. 수업 활동 틀을 고르면 세션과 안내 글이 함께 준비됩니다.', '"누가 볼 수 있나요?"에서 "링크로 보고 올리기"를 고릅니다.', '보드 위쪽의 "링크 나누기"로 주소나 QR 코드를 학생에게 보여 줍니다.', '학생이 글을 올리면 몇 초 안에 화면에 나타납니다. "확인한 뒤 공개하기"를 켠 보드라면 "모아서 확인하기"를 눌러 공개합니다.']],
  kits: ['수업 활동 틀', ['새 보드를 만들 때 활동을 고르면 세션, 안내 글, 배경, 공개 설정이 한꺼번에 준비됩니다.', '세션 이름 옆의 점 세 개를 눌러 "이름과 안내 고치기"를 고르면 내 수업에 맞게 바꿀 수 있습니다.', '잘 만든 보드는 "더 보기"의 "보드 복사하기"로 다른 반에서도 다시 씁니다. 글은 복사되지 않습니다.']],
  session: ['세션과 글 정리하기', ['세션은 글을 모으는 세로 칸입니다. 맨 오른쪽 "세션 추가"로 늘립니다.', '관리자는 글을 끌어서 다른 칸으로 옮깁니다. 휴대폰에서는 길게 누른 뒤 끕니다.', '세션 메뉴의 "마감하기"를 누르면 그 칸에는 관리자만 올릴 수 있습니다.']],
  share: ['링크 나누기', ['학생은 구글 로그인 없이 링크나 QR 코드로 들어옵니다.', '"관리자만 보기" 보드는 링크를 받아도 열리지 않습니다. 보드 설정에서 공개 범위를 먼저 바꿔 주세요.', '링크를 아는 사람은 누구나 공개된 글을 볼 수 있으니, 글에 전화번호나 주소를 적지 않게 알려 주세요.']],
  review: ['확인한 뒤 공개하기', ['보드 설정에서 "확인한 뒤 공개하기"를 켜면 학생 글이 바로 공개되지 않습니다.', '보드 위쪽에 "모아서 확인하기"가 나타나면 글을 고르고 한 번에 공개합니다.', '기다리는 글은 관리자와 글을 쓴 사람에게만 보입니다.']],
  roster: ['학생 명단', ['첫 화면의 "더 보기"에서 "학생 명단"을 열고 "명단 만들기"를 누릅니다.', '학생 수를 적고 "번호 만들기"를 누릅니다. 이름이 세로로 적힌 표가 있다면 복사해서 첫 번째 이름 칸에 붙이면 차례대로 들어갑니다.', '저장하면 학생마다 숫자 8자리 코드가 생깁니다. 코드 카드를 인쇄해 나눠 주세요.', '보드 설정의 "학생 명단"에서 이 명단을 고르면, 코드로 들어온 학생만 글을 올릴 수 있습니다.', '이름은 관리자에게만 보입니다. 실제 이름 없이 번호와 별명만으로도 쓸 수 있습니다.']],
  cards: ['코드 카드', ['카드마다 다른 QR 코드가 있습니다. 찍으면 바로 자기 코드로 들어옵니다.', '코드를 잃어버리거나 다른 친구가 알게 되면 "새 코드"를 누릅니다. 올린 글은 그대로 이어집니다.', '함께 쓰는 기기에서는 다 쓴 뒤 위쪽의 자기 이름을 누르고 "나가기"를 누르게 해 주세요.']],
  code: ['내 코드', ['코드는 선생님이 나눠 주신 숫자 8자리입니다.', '코드로 들어오면 어느 기기에서든 내가 쓴 글을 고치고, 선생님이 남긴 피드백을 볼 수 있습니다.', '코드는 비밀번호와 같습니다. 친구에게 알려 주지 마세요.', '다 쓴 뒤에는 위쪽의 내 이름을 누르고 "나가기"를 누릅니다.']],
  folio: ['우리 반 현황과 성장 기록', ['명단을 연결한 보드에서 "더 보기"의 "우리 반 현황"을 누르면 아직 올리지 않은 학생이 먼저 보입니다.', '학생을 누르면 여러 보드에 올린 글이 날짜순으로 모입니다.', '"PDF 준비하기"를 누르고, 저장 창에서 "PDF로 저장"을 고릅니다. 학부모 상담이나 학기 말 정리에 쓸 수 있습니다.', '명단을 연결하기 전에 올린 글은 누가 썼는지 알 수 없어 모이지 않습니다.']],
  note: ['선생님 피드백', ['학생 글을 열고 "선생님 피드백"을 펼칩니다.', '칭찬 도장, 한마디, 평가 기준별 단계를 골라 남깁니다. 필요한 것만 써도 됩니다.', '글을 쓴 학생과 관리자에게만 보입니다. 학생이 자기 코드로 들어오면 카드에 "선생님 피드백" 표시가 나타납니다.', '평가 기준은 보드 설정에서 쉼표로 나누어 5개까지 적습니다.']],
  class: ['한 반이 함께 쓸 때', ['친구가 올린 글은 보통 몇 초 안에 나타납니다. 새로 고칠 필요가 없습니다.', '한꺼번에 많이 올리면 "올리는 중" 표시가 잠시 길어질 수 있습니다. 창을 닫지 말고 기다리게 해 주세요.', '"올리지 못함"이 보이면 그 글을 누르고 "다시 올리기"를 누릅니다. 쓴 내용은 남아 있습니다.', '큰 동영상을 여럿이 함께 열면 느려질 수 있습니다. 유튜브 링크로 올리면 훨씬 빠릅니다.']],
  update: ['저장소 코드 바꾸기', ['받으신 새 코드 파일을 열어 전체를 복사합니다.', '구글 앱스 스크립트에서 조각보 프로젝트를 열고, 있던 코드를 모두 지운 뒤 붙여 넣고 저장합니다.', '오른쪽 위 "배포"에서 "배포 관리"를 누릅니다. "새 배포"가 아닙니다.', '연필 단추를 누르고, 버전 칸에서 꼭 "새 버전"을 고릅니다. 이 단계를 빠뜨리면 바뀌지 않습니다.', '"배포"를 누릅니다. setup은 다시 실행하지 않아도 됩니다.', '조각보 첫 화면을 새로 고쳐 안내가 사라지면 끝입니다.']],
  friend: ['동료 선생님과 나누기', ['첫 화면의 "더 보기"에서 "동료 선생님께 나누기"를 누르고 안내 주소를 보냅니다.', '동료는 안내를 따라 자기 구글 드라이브에 저장소를 만듭니다.', '저장소가 서로 달라서 우리 반 글과 동료 반 글은 섞이지 않고, 서로 볼 수도 없습니다.']],
  post: ['글 올리기', ['세션 이름 아래의 + 를 누릅니다.', '글을 쓰거나 사진, 파일, 링크를 붙이고 "올리기"를 누릅니다. 파일은 한 글에 4개, 모두 합쳐 {cap}MB까지입니다.', '내가 쓴 글은 누르면 고치거나 지울 수 있습니다.', '이름, 전화번호, 주소처럼 나를 알 수 있는 것은 적지 않습니다.']]
};
function helpBody(k) { return h('ol', { class: 'steps' }, HELP[k][1].map(function (t) { return h('li', { text: t.replace('{cap}', cap()) }); })); }
function help(k) { dialog('#EDCB72', function (box, close) { box.append(h('h2', { text: HELP[k][0] }), helpBody(k), h('div', { class: 'acts' }, h('button', { class: 'btn main', text: '닫기', onclick: close }))); }); }
function ask(k) { return h('button', { type: 'button', class: 'q', 'aria-label': HELP[k][0] + ' 사용 방법', title: '사용 방법', text: '?', onclick: function (e) { e.preventDefault(); e.stopPropagation(); help(k); } }); }
function head(text, k) { return h('div', { class: 'with' }, h('h2', { text: text }), ask(k)); }
function guide() {
  var mine = state.board ? state.owner : !!store.get('session'), list = mine ? ['start', 'kits', 'session', 'share', 'review', 'class', 'roster', 'cards', 'folio', 'note', 'friend', 'update'] : (state.board && state.board.roster ? ['post', 'code'] : ['post']);
  if (version() < 8) list = list.filter(function (k) { return !/^(kits|roster|cards|folio|note|code|friend)$/.test(k); });
  dialog('#EDCB72', function (box, close) {
    box.append(h('h2', { text: '사용 방법' }), h('div', {}, list.map(function (k, i) { return h('details', { class: 'extra', open: !i }, h('summary', { text: HELP[k][0] }), helpBody(k)); })), h('div', { class: 'acts' }, h('button', { class: 'btn main', text: '닫기', onclick: close })));
  });
}
// 한 번 닫으면 이 기기에서는 다시 나오지 않는 안내
function tip(key, text, name, run) {
  if (store.get('tip.' + key)) return '';
  var el = h('div', { class: 'notice tip' }, h('span', { text: text }), h('div', { class: 'acts' }, name ? h('button', { class: 'btn', text: name, onclick: run }) : null, h('button', { class: 'btn', text: '알겠습니다', onclick: function () { store.set('tip.' + key, 1); el.remove(); } })));
  return el;
}

/* 동료 선생님용 설치 안내 */
function friend() {
  dialog('#2F5D8A', function (box, close) {
    var url = location.origin + location.pathname + '?start', input = h('input', { value: url, readonly: true, onfocus: function () { input.select(); } });
    box.append(head('동료 선생님께 나누기', 'friend'), h('p', { text: '아래 주소를 보내 주세요. 동료 선생님이 자기 구글 드라이브에 저장소를 만들고 따로 쓰게 됩니다. 우리 반 자료는 보이지 않습니다.' }), h('label', {}, '설치 안내 주소', input),
      h('div', { class: 'acts' }, h('button', { class: 'btn main', text: '주소 복사하기', onclick: function () { copyText(url, input); } }), h('a', { class: 'btn', href: '?start', target: '_blank', rel: 'noopener', text: '안내 미리 보기' }), h('button', { class: 'btn', text: '닫기', onclick: close })));
  });
}
function copyText(text, el) {
  var ok = function () { toast('복사했습니다'); }, old = function () { el.select(); document.execCommand('copy') ? ok() : toast('복사하지 못했습니다. 직접 골라 복사해 주세요.'); };
  navigator.clipboard ? navigator.clipboard.writeText(text).then(ok, old) : old();
}
function startPage() {
  document.title = '조각보 설치 안내'; wallpaper(null);
  var mails = h('input', { type: 'text', placeholder: 'me@gmail.com', autocomplete: 'email', 'aria-label': '관리자 이메일' }), e1 = errorLine(), code = h('textarea', { rows: 6, readonly: true, class: 'mono', 'aria-label': '저장소 코드', hidden: true }), url = h('input', { placeholder: 'https://script.google.com/macros/s/.../exec', 'aria-label': '웹 앱 주소' }), e2 = errorLine(), done = h('div', { role: 'status' });
  var make = h('button', { class: 'btn main', text: '코드 만들고 복사하기', onclick: function () {
    var list = mails.value.toLowerCase().split(/[\s,]+/).filter(Boolean);
    if (!list.length || !list.every(function (m) { return /^[\w.+-]+@[\w-]+(\.[\w-]+)+$/.test(m); })) { e1.textContent = '이메일 주소를 확인해 주세요. 여러 명이면 쉼표로 나눕니다.'; mails.focus(); return; }
    busy(make, e1, '만드는 중', function () { return fetch('storage.txt').then(function (r) { if (!r.ok) throw new Error('코드를 가져오지 못했습니다. 잠시 뒤 다시 눌러 주세요.'); return r.text(); }).then(function (t) { code.value = t.replace('/*ADMINS*/', list.map(function (m) { return "'" + m + "'"; }).join(', ')); code.hidden = false; copyText(code.value, code); }); });
  } });
  var test = h('button', { class: 'btn main', text: '연결 확인하기', onclick: function () {
    var m = /^https:\/\/script\.google\.com\/(?:a\/macros\/[\w.-]+|macros)\/s\/([\w-]{20,200})\/exec$/.exec(url.value.trim());
    done.replaceChildren();
    if (!m) { e2.textContent = /\/dev$/.test(url.value.trim()) ? '시험용 주소입니다. 끝이 /exec 인 웹 앱 주소를 복사해 주세요.' : '"/exec"로 끝나는 웹 앱 주소를 그대로 붙여 넣어 주세요.'; return; }
    busy(test, e2, '확인하는 중', function () { return call('hello', {}, 'https://script.google.com/macros/s/' + m[1] + '/exec', 1).then(function (d) {
      if (!d.ready) throw new Error('저장소가 아직 준비되지 않았습니다. 3단계의 setup 실행을 마친 뒤 다시 눌러 주세요.');
      var my = location.origin + location.pathname + '?s=' + m[1];
      done.replaceChildren(h('div', { class: 'note' }, h('b', { text: '연결되었습니다' }), h('p', { text: '아래 주소가 선생님만의 조각보입니다. 즐겨찾기에 넣어 두고, 지금 바로 구글로 로그인해 주세요. 처음 로그인할 때 이 주소가 저장소에 등록됩니다.' }), h('p', {}, h('a', { href: my, text: my })), h('a', { class: 'btn main', href: my, text: '내 조각보 열기' })));
    }, function (e) { throw new Error(e.said ? e.message : '저장소가 답하지 않습니다. 4단계에서 액세스 권한을 "모든 사용자"로 골랐는지 확인해 주세요. 학교 계정에서 이 항목이 보이지 않으면 개인 지메일로 설치해 주세요.'); }); });
  } });
  function step(name) { return h('li', {}, h('h2', { text: name }), [].slice.call(arguments, 1)); }
  show(h('div', { class: 'guide-page' }, h('h1', { class: 'brand', text: '조각보' }), h('p', { text: '내 구글 드라이브에 저장되는 수업용 보드입니다. 컴퓨터에서 아래 다섯 단계를 차례로 따라 해 주세요. 글과 사진은 선생님의 드라이브에만 저장됩니다.' }), h('ol', { class: 'setup' },
    step('관리자 이메일 적기', h('p', { text: '조각보를 관리할 구글 계정을 적습니다. 여러 명이면 쉼표로 나눕니다. 이 주소는 아래 코드 안에만 들어가고 어디에도 보내지 않습니다.' }), mails, e1, h('div', { class: 'acts' }, make), code),
    step('코드 붙여 넣기', h('p', {}, h('a', { href: 'https://script.new', target: '_blank', rel: 'noopener noreferrer', text: '구글 앱스 스크립트 새로 열기' }), '를 누릅니다. 자료를 보관할 계정인지 오른쪽 위에서 확인하고, 있던 코드를 모두 지운 뒤 복사한 코드를 붙여 넣고 저장합니다.')),
    step('준비 실행하기', h('p', { text: '위쪽 함수 고르는 칸에서 "setup"을 고르고 "실행"을 누릅니다. 권한을 묻는 창에서 내 계정을 고릅니다. "Google에서 확인하지 않은 앱"이라고 나오면 "고급"을 누르고 아래쪽의 이동 링크를 누른 뒤 허용합니다. 내가 붙여 넣은 코드가 내 드라이브를 쓰도록 허락하는 단계입니다.' })),
    step('웹 앱으로 배포하기', h('p', { text: '"배포"에서 "새 배포"를 누르고, 톱니바퀴에서 "웹 앱"을 고릅니다. 실행 사용자는 "나", 액세스 권한은 "모든 사용자"로 고른 뒤 "배포"를 누르고 웹 앱 주소를 복사합니다.' })),
    step('주소 연결하기', h('p', { text: '복사한 주소를 붙여 넣습니다.' }), url, e2, h('div', { class: 'acts' }, test), done)),
    h('p', { text: '로그인할 때 "액세스가 차단됨"이라고 나오면 이 주소를 보내 준 선생님께 알려 주세요.' })));
}
