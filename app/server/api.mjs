import { randomUUID } from 'node:crypto';
import { openLedger, Problem } from './ledger.mjs';
import { answerQuestion } from './guide.mjs';

function json(res, status, value) {
  res.writeHead(status,{'Content-Type':'application/json; charset=utf-8'});
  res.end(JSON.stringify(value));
}
async function parse(req) {
  if(!req.headers['content-type']?.startsWith('application/json'))throw new Problem('需要 JSON 请求');
  const chunks=[];
  let bytes=0;
  for await(const chunk of req) {
    bytes+=chunk.length;
    if(bytes>20000)throw new Problem('请求过长');
    chunks.push(chunk);
  }
  try {
    const obj=JSON.parse(Buffer.concat(chunks).toString());
    if(obj && typeof obj==='object' && !Array.isArray(obj))return obj;
  } catch {}
  throw new Problem('无法读取请求');
}
export function createApi(dir) {
  const ledger=openLedger(dir);
  const clients=new Set();
  return async function api(req,res,next) {
    const path=req.url.split('?')[0];
    if(!path.startsWith('/api/'))return next();
    res.setHeader('Cache-Control','no-store');
    const action=path.slice(5);
    const cookie=req.headers.cookie?.match(/(?:^|; *)park_wallet=([\da-f-]{36})(?:;|$)/)?.[1];
    const owner=cookie??randomUUID();
    if(!cookie)res.setHeader('Set-Cookie','park_wallet='+owner+'; Path=/api; HttpOnly; SameSite=Strict; Max-Age=2592000');
    try {
      if(req.method==='GET' && action==='state')return json(res,200,ledger.state(owner));
      if(req.method==='GET' && action==='events') {
        res.writeHead(200,{'Content-Type':'text/event-stream','X-Accel-Buffering':'no','Cache-Control':'no-cache, no-transform'});
        const send=()=>res.write('data: '+JSON.stringify(ledger.state(owner))+'\n\n');
        send();
        clients.add(send);
        const heartbeat=setInterval(()=>res.write(': ping\n\n'),15000);
        res.on('close',()=>{clearInterval(heartbeat);clients.delete(send);});
        return;
      }
      if(req.method!=='POST')return json(res,404,{error:'没有此接口'});
      const body=await parse(req);
      if(action==='ask')return json(res,200,await answerQuestion(body,ledger.state(owner)));
      if(action==='subscribe'||action==='unsubscribe') {
        ledger.subscription(body,action==='unsubscribe');
        return json(res,200,{ok:true});
      }
      const result=ledger.act(action,body,owner);
      for(const send of clients)send();
      json(res,200,result);
      if(action==='publish')void ledger.notify(result);
    } catch(e) {
      if(e instanceof Problem)return json(res,400,{error:e.message});
      console.error('园区服务异常',e.message);
      if(!res.headersSent)json(res,500,{error:'服务未能完成操作，请稍后重试'});
    }
  };
}
