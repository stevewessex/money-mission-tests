const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const root = __dirname;
const types = {'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.svg':'image/svg+xml','.png':'image/png','.webmanifest':'application/manifest+json'};
// Apply the same _headers file that production uses, so the tests run under the real security headers.
const headerRules = (() => { try { const rules = []; let cur = null; for (const line of fs.readFileSync(path.join(root, '_headers'), 'utf8').split(/\r?\n/)) { if (!line.trim() || line.trim().startsWith('#')) continue; if (!/^\s/.test(line)) { cur = { pattern: line.trim(), headers: [] }; rules.push(cur); } else if (cur) { const i = line.indexOf(':'); cur.headers.push([line.slice(0, i).trim(), line.slice(i + 1).trim()]); } } return rules; } catch (e) { return []; } })();
const patternMatches = (pattern, pathname) => pattern === '/*' || (pattern.endsWith('/*') ? pathname.startsWith(pattern.slice(0, -1)) : pattern === pathname);
http.createServer((req,res)=>{
  const pathname = decodeURIComponent(new URL(req.url,'http://localhost').pathname);
  if (pathname === '/_headers') { res.writeHead(404); return res.end('Not found'); }
  const requested = pathname === '/' ? '/index.html' : pathname;
  const file = path.resolve(root, '.' + requested);
  if (!file.startsWith(root + path.sep)) { res.writeHead(403); return res.end('Forbidden'); }
  fs.readFile(file,(err,data)=>{
    if(err){res.writeHead(404);return res.end('Not found');}
    const out = {'Content-Type':types[path.extname(file)]||'application/octet-stream','Cache-Control':'no-store'}; for (const r of headerRules) if (patternMatches(r.pattern, pathname === '/' ? '/' : pathname) || (pathname === '/' && r.pattern === '/index.html')) for (const [k, v] of r.headers) out[k] = v; res.writeHead(200,out);
    res.end(data);
  });
}).listen(4173,'127.0.0.1');
