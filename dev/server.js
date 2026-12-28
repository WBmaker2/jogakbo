// 내 컴퓨터에서만 도는 연습용 서버입니다. 구글 로그인은 흉내만 내고, 끄면 자료가 사라집니다.
const http = require('http'), build = require('./build'), mock = require('./mock');
const BASE = '/';
const PORT = process.env.PORT || 4599, m = mock(); m.ctx.setup();
// 링크 미리보기 연습용 주소
m.web['https://example.com/book'] = { body: '<title>수학 수업 이야기 | 연습 서점</title><meta property="og:image" content="/cover.png">' };
m.web['https://example.com/cover.png'] = { type: 'image/png', body: require('fs').readFileSync(__dirname + '/../src/icon-512.png').toString('base64') };
const types = { html: 'text/html', js: 'text/javascript', css: 'text/css', svg: 'image/svg+xml', json: 'application/json', webmanifest: 'application/manifest+json', png: 'image/png', mjs: 'text/javascript', bcmap: 'application/octet-stream' };
const who = [...mock.ADMINS, 'stranger@gmail.com'];
const fake = `window.google={accounts:{id:{initialize:o=>{window.__cb=o.callback;window.__nonce=o.nonce},disableAutoSelect(){},renderButton(el){for(const e of ${JSON.stringify(who)}){const b=document.createElement('button');b.className='btn';b.style.cssText='display:block;margin-bottom:8px';b.textContent='연습 로그인: '+e;b.onclick=async()=>__cb({credential:await(await fetch('/dev-token?nonce='+encodeURIComponent(__nonce)+'&email='+encodeURIComponent(e))).text()});el.append(b)}}}}}`;
http.createServer((q, s) => {
  const u = new URL(q.url, 'http://x'), send = (body, ext, code = 200) => { s.writeHead(code, { 'content-type': (types[ext] || 'text/plain') + '; charset=utf-8' }); s.end(body); };
  const site = build.site({ scriptUrl: '/rpc', clientId: mock.CLIENT });
  if (q.method === 'POST' && u.pathname === '/rpc') { const c = []; q.on('data', x => c.push(x)); return q.on('end', () => send(m.ctx.doPost({ postData: { contents: Buffer.concat(c).toString() } }).text, 'json')); }
  if (u.pathname === '/dev-gsi.js') return send(fake, 'js');
  if (u.pathname === '/dev-token') return send(mock.token({ email: u.searchParams.get('email'), nonce: u.searchParams.get('nonce') || 'jgb.local' }), 'html');
  const f = u.pathname === BASE ? 'index.html' : u.pathname.startsWith(BASE) ? u.pathname.slice(BASE.length) : '';
  if (!Object.hasOwn(site, f)) return send('없는 주소입니다', 'html', 404);
  send(f === 'app.js' ? site[f].replace('https://accounts.google.com/gsi/client', '/dev-gsi.js') : site[f], f.split('.').pop());
}).listen(PORT, '127.0.0.1', () => console.log('http://localhost:' + PORT + BASE));
