// config.json 을 읽어 웹사이트(site/)와 저장소 코드(script/Code.gs)를 만듭니다.
const fs = require('fs'), path = require('path'), at = (...p) => path.join(__dirname, '..', ...p), read = f => fs.readFileSync(at('src', f), 'utf8');
const load = () => {
  if (!fs.existsSync(at('config.json'))) throw new Error('config.example.json 을 config.json 으로 복사하고 값을 채워 주세요');
  return JSON.parse(fs.readFileSync(at('config.json'), 'utf8'));
};
// 로그인 표를 이 저장소 것만 받도록, 배포 주소의 번호를 코드에 적어 둡니다.
const idOf = u => (/\/s\/([\w-]+)\/exec$/.exec(u || '') || [])[1] || '';
function script(c) {
  if (!/^[\w.-]*$/.test(c.clientId)) throw new Error('clientId 형식이 맞지 않습니다');
  const admins = c.admins.map(a => a.trim().toLowerCase());
  if (!admins.length || !admins.every(a => /^[\w.+-]+@[\w.-]+$/.test(a))) throw new Error('admins 의 이메일을 확인해 주세요');
  return read('Code.gs').replace('/*CLIENT_ID*/', c.clientId).replace('/*HOME*/', idOf(c.scriptUrl)).replace('/*ADMINS*/', admins.map(a => `'${a}'`).join(', '));
}
function site(c) {
  if (c.scriptUrl && !/^(https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec|\/rpc)$/.test(c.scriptUrl)) throw new Error('scriptUrl 은 https://script.google.com/macros/s/.../exec 형식이어야 합니다');
  const out = { 'config.js': 'var CONFIG = ' + JSON.stringify({ scriptUrl: c.scriptUrl, clientId: c.clientId }) + ';\n' };
  for (const f of ['index.html', 'style.css', 'qrcode.js', 'icon.svg', 'app.webmanifest']) out[f] = read(f);
  // 요약 지시문은 저장소 코드의 것을 그대로 씁니다.
  const guide = new Function(/var AI_GUIDE_ = [\s\S]*?;\n/.exec(read('Code.gs'))[0] + 'return AI_GUIDE_')();
  out['app.js'] = read('app.js').replace('/*CLASS*/', () => read('class.js')).replace("'/*AI_GUIDE*/'", () => JSON.stringify(guide));
  // 동료 선생님이 자기 이메일을 넣어 쓰는 저장소 코드. 관리자 주소는 비어 있습니다.
  out['storage.txt'] = read('Code.gs').replace('/*CLIENT_ID*/', c.clientId).replace('/*HOME*/', '');
  for (const f of ['icon-180.png', 'icon-192.png', 'icon-512.png']) out[f] = fs.readFileSync(at('src', f));
  // PDF 첫 쪽을 그리는 공개 라이브러리(pdf.js)
  for (const f of fs.readdirSync(at('src/vendor'), { recursive: true })) if (fs.statSync(at('src/vendor', f)).isFile() && !path.basename(f).startsWith('.')) out['vendor/' + f.split(path.sep).join('/')] = fs.readFileSync(at('src/vendor', f));
  return out;
}
module.exports = { load, script, site };
if (require.main === module) {
  const c = load(), files = site(c);
  for (const d of ['site', 'script']) fs.mkdirSync(at(d), { recursive: true });
  for (const f in files) { fs.mkdirSync(path.dirname(at('site', f)), { recursive: true }); fs.writeFileSync(at('site', f), files[f]); }
  fs.writeFileSync(at('script/Code.gs'), script(c));
  console.log('site/ 와 script/Code.gs 를 만들었습니다.' + (c.scriptUrl && c.clientId ? '' : ' (config.json 의 scriptUrl, clientId 는 아직 비어 있습니다)'));
}
