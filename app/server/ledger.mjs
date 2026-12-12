import { randomInt, randomUUID } from 'node:crypto';
import { mkdirSync, readFileSync, renameSync, writeFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import push from 'web-push';
import { shops } from '../src/market/catalog.ts';

export class Problem extends Error {}
const integer=(n,min,max)=>Number.isInteger(n)&&n>=min&&n<=max;
function offer({shopId,kind,amount,threshold,limit}) {
  if(!shops.some(s=>s.id===shopId)) throw new Problem('请选择当前园区的门店');
  if(!integer(threshold,0,9999) || !integer(limit,1,999))throw new Problem('请检查消费门槛与份数');
  if(kind==='discount' ? !(typeof amount==='number' && integer(amount*10,10,99))
    : kind!=='minus'||!integer(amount,1,threshold-1)) throw new Problem('请检查折扣或满减金额');
  const title=(threshold?'满 '+threshold+' 元':'无门槛')+(kind==='discount'?' 享 '+amount+' 折':' 减 '+amount+' 元');
  return {id:randomUUID(),shopId,kind,amount,threshold,limit,title,createdAt:Date.now(),active:true,claimed:0,redeemed:0};
}
function seeded() {
  const samples=[['book',8.8,0,120],['childhood',5,30,60],['noodle',3,20,35],['azaz',8.5,0,45],
    ['aura',10,49,20],['photo',6,35,30],['shuyi',2,15,40]];
  return {revision:0,keys:push.generateVAPIDKeys(),subscriptions:[],tickets:[],
    offers:samples.map(([shopId,amount,threshold,limit])=>offer({shopId,amount,threshold,limit,kind:threshold?'minus':'discount'}))};
}
const publicTicket=({owner,...ticket})=>ticket;
export function openLedger(dir) {
  mkdirSync(dir,{recursive:true,mode:0o700});
  const file=join(dir,'ledger.json');
  let db=existsSync(file)?JSON.parse(readFileSync(file,'utf8')):seeded();
  function save(next) {
    writeFileSync(file+'.tmp',JSON.stringify(next),{mode:0o600});
    renameSync(file+'.tmp',file);
    db=next;
  }
  if(!existsSync(file))save(db);
  function state(owner) {
    return {offers:db.offers,revision:db.revision,publicKey:db.keys.publicKey,
      tickets:db.tickets.filter(t=>t.owner===owner).map(publicTicket)};
  }
  // Each operation checks, updates, and commits synchronously in a single process.
  function act(action,body,owner) {
    const next=structuredClone(db);
    const find=id=>next.offers.find(o=>o.id===id);
    let result={ok:true};
    if(action==='publish') {
      result=offer(body);
      next.offers.unshift(result);
    } else if(action==='stop') {
      const o=find(body.offerId);
      if(!o)throw new Problem('活动不存在');
      o.active=false;
    } else if(action==='claim') {
      const o=find(body.offerId);
      const held=next.tickets.find(t=>t.owner===owner&&t.offerId===body.offerId);
      if(held)return publicTicket(held);
      if(!o?.active)throw new Problem('活动已下架');
      if(o.claimed>=o.limit)throw new Problem('这张券已被领完了');
      let code;
      do {code=String(randomInt(100000,1000000));} while(next.tickets.some(t=>t.code===code));
      const ticket={id:randomUUID(),offerId:o.id,owner,createdAt:Date.now(),redeemed:false,code};
      next.tickets.unshift(ticket); o.claimed++;
      result=publicTicket(ticket);
    } else if(action==='redeem') {
      const t=next.tickets.find(t=>t.code===body.code);
      const o=t&&find(t.offerId);
      if(!o||o.shopId!==body.shopId)throw new Problem('券码无效或不属于当前门店');
      if(t.redeemed)throw new Problem('此券已核销');
      t.redeemed=true; t.redeemedAt=Date.now(); o.redeemed++;
    } else throw new Problem('未知操作');
    next.revision++;
    save(next);
    return result;
  }
  function subscription({endpoint,keys},remove) {
    if(!remove) {
      if(typeof endpoint!=='string' || endpoint.length>2500 || !URL.canParse(endpoint))throw new Problem('请使用浏览器推送服务');
      const url=new URL(endpoint);
      if(url.protocol!=='https:'||url.port||url.username||url.password||
        !/^(fcm\.googleapis\.com|updates\.push\.services\.mozilla\.com|([\w-]+\.)*push\.apple\.com|([\w-]+\.)*notify\.windows\.com)$/.test(url.hostname) ||
        !/^[a-zA-Z0-9_-]{87}=?$/.test(keys?.p256dh??'') || !/^[a-zA-Z0-9_-]{22}={0,2}$/.test(keys?.auth??''))
        throw new Problem('此浏览器的推送服务暂未支持');
    }
    const subscriptions=db.subscriptions.filter(s=>s.endpoint!==endpoint);
    if(!remove)subscriptions.push({endpoint,keys:{p256dh:keys.p256dh,auth:keys.auth}});
    save({...db,subscriptions});
  }
  async function notify(o) {
    const shop=shops.find(s=>s.id===o.shopId).name;
    const payload=JSON.stringify({id:o.id,shop,title:o.title});
    const vapidDetails={...db.keys,subject:process.env.VAPID_SUBJECT||'mailto:demo@example.org'};
    await Promise.allSettled(db.subscriptions.map(async sub=>{
      try {
        await push.sendNotification(sub,payload,{vapidDetails,TTL:900,urgency:'high',timeout:8000});
      } catch(err) {
        if([404,410].includes(err.statusCode))subscription(sub,true);
        else console.warn('浏览器推送暂未送达',err.statusCode??'网络不可用');
      }
    }));
  }
  return {state,act,subscription,notify};
}
