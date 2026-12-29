// Small server for viewing in a desktop browser. Open on this computer only
import http from 'node:http'
import {readFile} from 'node:fs/promises'
import {fileURLToPath} from 'node:url'
import {join,extname,normalize,sep} from 'node:path'
const W=normalize(fileURLToPath(new URL('../web/www/',import.meta.url))),T={'.html':'text/html; charset=utf-8','.js':'text/javascript','.wasm':'application/wasm','.jpg':'image/jpeg','.txt':'text/plain; charset=utf-8'}
const port=+process.env.PORT||8080
http.createServer(async(q,s)=>{try{let p=decodeURIComponent(new URL(q.url,'http://x').pathname);if(p==='/')p='/index.html';const f=normalize(join(W,p));if(!f.startsWith(W.endsWith(sep)?W:W+sep))throw 0;const b=await readFile(f);s.writeHead(200,{'content-type':T[extname(f)]||'application/octet-stream'});s.end(b)}catch{s.writeHead(404);s.end('not found')}}).listen(port,'127.0.0.1',()=>console.log(`http://localhost:${port}`))
