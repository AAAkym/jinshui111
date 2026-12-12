import { dataDir } from './location.mjs';
import { createServer } from 'node:http';
import { createReadStream, existsSync, statSync } from 'node:fs';
import { extname, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createApi } from './api.mjs';

const app=fileURLToPath(new URL('../',import.meta.url));
const root=resolve(app,'dist');
if(!existsSync(resolve(root,'visitor.html')))throw new Error('请先运行 npm run build');
const api=createApi(dataDir('demo'));
const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml',
  '.jpg':'image/jpeg','.png':'image/png','.webmanifest':'application/manifest+json'};
const server=createServer((req,res)=>api(req,res,()=>{
  const path=req.url.split('?')[0];
  const file=resolve(root,'.'+(path==='/'?'/index.html':/^\/(merchant|visitor)$/.test(path)?path+'.html':path));
  if(!file.startsWith(root+sep) || !statSync(file,{throwIfNoEntry:false})?.isFile()) {
    res.writeHead(404);res.end('Not found');return;
  }
  res.writeHead(200,{'Content-Type':mime[extname(file)]||'application/octet-stream','Cache-Control':'no-cache'});
  createReadStream(file).on('error',()=>res.destroy()).pipe(res);
}));
server.listen(Number(process.env.PORT||17528),process.env.HOST||'127.0.0.1',()=>{
  const {address,port}=server.address();
  console.log('郑州记忆 · 1952 服务已就绪', 'http://'+address+':'+port);
});
