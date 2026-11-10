// A small local-only server. Run: node serve.cjs
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const {execFile} = require('node:child_process');
const root = __dirname;
const types={'.html':'text/html; charset=utf-8','.css':'text/css','.js':'text/javascript','.mjs':'text/javascript','.svg':'image/svg+xml','.pdf':'application/pdf','.bcmap':'application/octet-stream','.pfb':'application/octet-stream','.ttf':'font/ttf','.md':'text/plain; charset=utf-8'};
const server=http.createServer((req,res)=>{
  let pathname;try{pathname=decodeURIComponent(new URL(req.url,'http://localhost').pathname);}catch{res.writeHead(400);res.end();return;}
  if(pathname==='/')pathname='/index.html';
  const file=path.resolve(root,'.'+pathname),rel=path.relative(root,file);
  if(rel.startsWith('..')||path.isAbsolute(rel)||rel.split(path.sep).some(p=>p.startsWith('.'))||rel.startsWith('tests')||rel.startsWith('test-results')){res.writeHead(403);res.end('Forbidden');return;}
  fs.readFile(file,(err,data)=>{if(err){res.writeHead(404);res.end('Not found');return;}res.writeHead(200,{'Content-Type':types[path.extname(file)]||'application/octet-stream','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});res.end(data);});
});
const port=Number(process.env.PORT)||8000;
server.on('error',e=>{console.error(e.code==='EADDRINUSE'?`Port ${port} is already in use. If Mario's Budget is running, open http://localhost:${port}. Otherwise run PORT=8001 node serve.cjs.`:e.message);process.exitCode=1;});
server.listen(port,'127.0.0.1',()=>{const url=`http://localhost:${port}`;console.log(`Mario's Budget is ready: ${url}\nKeep this window open. Press Control+C to stop.`);if(process.argv.includes('--open')){const command=process.platform==='darwin'?'open':process.platform==='win32'?'cmd':'xdg-open';execFile(command,process.platform==='win32'?['/c','start','',url]:[url],()=>{});}});
