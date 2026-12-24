// Local server for working on the page: serves docs/ and tools/, and lets a page save pictures.
//   node tools/serve.js [port] [folder for screenshots]
const http = require('http'), fs = require('fs'), path = require('path'), root = path.join(__dirname, '..'), port = +process.argv[2] || 8741, shots = process.argv[3] || path.join(__dirname, 'shots');
const TYPE = { html: 'text/html; charset=utf-8', js: 'text/javascript; charset=utf-8', css: 'text/css', png: 'image/png', webp: 'image/webp', jpg: 'image/jpeg' };
http.createServer((q, r) => {
  const u = new URL(q.url, 'http://x'), name = decodeURIComponent(u.pathname);
  if (q.method === 'POST' && /^\/(shot|bake)\/[\w.-]+$/.test(name)) { const f = path.join(name.startsWith('/shot') ? shots : path.join(root, 'docs'), path.basename(name)); fs.mkdirSync(path.dirname(f), { recursive: true }); const w = fs.createWriteStream(f); q.pipe(w); w.on('finish', () => r.end('ok')); return; }
  const f = path.normalize(path.join(root, name.endsWith('/') ? name + 'index.html' : name)); if (!f.startsWith(root) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.statusCode = 404; return r.end('not found'); }
  r.setHeader('Content-Type', TYPE[path.extname(f).slice(1)] || 'application/octet-stream'); r.setHeader('Cache-Control', 'no-store'); fs.createReadStream(f).pipe(r);
}).listen(port, '127.0.0.1', () => console.log('http://localhost:' + port));
