/* eslint-disable @typescript-eslint/no-require-imports -- Standalone CommonJS launcher. */
/* Standalone localhost launcher: does not access Supabase, keys or the network outside localhost. */
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const root = path.join(__dirname, 'public', 'hivemind-lab');
const files = new Map([
  ['index.html','text/html; charset=utf-8'], ['lab.css','text/css; charset=utf-8'],
  ['lab.mjs','text/javascript; charset=utf-8'], ['decision.mjs','text/javascript; charset=utf-8'], ['field.svg','image/svg+xml'],
]);
const port = Number(process.argv[2] || 4173);
if (!Number.isInteger(port) || port < 1024 || port > 65535) { console.error('Use a port between 1024 and 65535.'); process.exit(1); }
for (const name of files.keys()) if (!fs.existsSync(path.join(root,name))) { console.error(`Missing lab file: ${name}`); process.exit(1); }
const server = http.createServer((req,res) => {
  const send = (status, type, body) => { res.writeHead(status, {'Content-Type':type,'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','Content-Security-Policy':"default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' blob: data:; connect-src 'none'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'"}); res.end(req.method==='HEAD'?undefined:body); };
  if (!['GET','HEAD'].includes(req.method)) { send(405,'text/plain; charset=utf-8','Method not allowed.'); return; }
  let pathname; try {pathname=new URL(req.url,'http://127.0.0.1').pathname;}catch{send(400,'text/plain; charset=utf-8','Bad request.');return;}
  if(pathname==='/' || pathname==='/hivemind-lab' || pathname==='/hivemind-lab/') {res.writeHead(302,{Location:'/hivemind-lab/index.html'});res.end();return;}
  if(pathname==='/duo') {send(503,'text/html; charset=utf-8','<!doctype html><meta charset="utf-8"><title>Live duo not configured</title><p>The live duo workspace requires the existing Next.js app and reviewed Supabase migration.</p><a href="/hivemind-lab/index.html">Return to local training</a>');return;}
  const name=pathname.startsWith('/hivemind-lab/')?pathname.slice('/hivemind-lab/'.length):'';
  if(!files.has(name)){send(404,'text/plain; charset=utf-8','Not found.');return;}
  try{send(200,files.get(name),fs.readFileSync(path.join(root,name)));}catch{send(500,'text/plain; charset=utf-8','Unable to read lab file.');}
});
server.on('error',err=>{console.error(err.code==='EADDRINUSE'?'Port is already in use. Run: node start-hivemind-lab.cjs 4174':err.message);process.exitCode=1;});
server.listen(port,'127.0.0.1',()=>console.log(`Hivemind local strategy lab: http://localhost:${port}/hivemind-lab/index.html\nPress Ctrl+C to stop. No Supabase or CAPTCHA needed.`));
