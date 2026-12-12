import { useEffect, useState } from 'react';

export type OfferDraft = {
  shopId: string; kind: 'discount' | 'minus'; amount: number; threshold: number; limit: number;
};
export type Offer = OfferDraft & {
  id: string; title: string; active: boolean; createdAt: number; claimed: number; redeemed: number;
};
export type Ticket = { id:string; offerId:string; code:string; createdAt:number; redeemed:boolean };
type Ledger = { offers:Offer[]; tickets:Ticket[]; revision:number; publicKey:string };
type Message = {role:'user'|'assistant';content:string};

async function request<T>(action:string, body?:unknown):Promise<T> {
  let response:Response;
  try {
    response=await fetch('/api/'+action, body===undefined ? {cache:'no-store'} : {
      method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body),
      signal:AbortSignal.timeout(20000)
    });
  } catch {throw new Error('服务暂时无法连接，请稍后重试');}
  const result=await response.json().catch(()=>({error:'服务暂时不可用'}));
  if(!response.ok || result.error) throw new Error(result.error || '操作失败，请重试');
  return result;
}
export function ask(question:string,origin:string,history:Message[]) {
  return request<{answer:string;shopIds:string[];source:'ai'|'local'}>('ask',{
    question,origin,history:history.slice(-6).map(({role,content})=>({role,content}))
  });
}
async function worker() {
  if (!window.isSecureContext || !('Notification' in window) || !navigator.serviceWorker || !('PushManager' in window))
    throw new Error('系统通知需要 HTTPS 或本机 localhost 及支持推送的浏览器。在线时仍有站内提醒。');
  await navigator.serviceWorker.register('/market-sw.js');
  return navigator.serviceWorker.ready;
}
export function useMarket() {
  const [ledger,setLedger]=useState<Ledger>({offers:[],tickets:[],revision:-1,publicKey:''});
  const [pending,setPending]=useState<string[]>([]);
  const [online,setOnline]=useState(false);
  const [subscribed,setSubscribed]=useState(false);
  const visitor=location.pathname.startsWith('/visitor');
  useEffect(()=>{
    let closed=false, timer:number, stream:EventSource|undefined;
    let seen:Set<string>|undefined;
    const lastKey='park:last-offer';
    const receive=(data:Ledger)=>{
      if(closed)return;
      if (visitor && !seen) {
        // Backfill recent releases after a tab was closed, even without Web Push.
        try {
          const last=localStorage.getItem(lastKey);
          const position=data.offers.findIndex(o=>o.id===last);
          if (position>=0) seen=new Set(data.offers.slice(position).map(o=>o.id));
        } catch { /* A private tab can still receive all live events. */ }
      }
      const fresh=data.offers.filter(o=>seen && !seen.has(o.id) && o.active && o.claimed<o.limit);
      seen=new Set(data.offers.map(o=>o.id));
      if(visitor) {
        try { if(data.offers.length) localStorage.setItem(lastKey,data.offers[0].id); } catch { /* storage disabled */ }
        setPending(queue=>[...fresh.map(o=>o.id),...queue].filter(id=>
          !data.tickets.some(t=>t.offerId===id) && data.offers.some(o=>o.id===id&&o.active&&o.claimed<o.limit)));
      }
      setLedger(data);
      setOnline(true);
    };
    // Establish the wallet cookie before opening the stream. Each reconnect
    // obtains a complete snapshot, so missing an event cannot lose an offer.
    async function connect() {
      try {
        const initial=await request<Ledger>('state');
        if(closed)return;
        receive(initial);
        stream=new EventSource('/api/events');
        stream.onmessage=event=>receive(JSON.parse(event.data));
        stream.onerror=()=>{
          setOnline(false);
          stream?.close();
          if(!closed)timer=window.setTimeout(connect,1500);
        };
      } catch {
        if(!closed){ setOnline(false); timer=window.setTimeout(connect,2500); }
      }
    }
    void connect();
    if(visitor && 'Notification' in window && Notification.permission==='granted') {
      void worker().then(r=>r.pushManager.getSubscription()).then(async sub=>{
        if(!sub||closed)return;
        await request('subscribe',sub);
        if(!closed)setSubscribed(true);
      }).catch(()=>{});
    }
    return ()=>{closed=true;clearTimeout(timer);stream?.close();};
  },[visitor]);
  async function subscribe() {
    if (!online) throw new Error('请在连接恢复后再订阅');
    if (!('Notification' in window) || !window.isSecureContext) {await worker();return;}
    if (await Notification.requestPermission()!=='granted') throw new Error('未获得系统通知权限，仍可在页面接收新福利。');
    try {
      const reg=await worker();
      const bytes=Uint8Array.from(atob(ledger.publicKey.replace(/-/g,'+').replace(/_/g,'/')), c=>c.charCodeAt(0));
      const sub=await reg.pushManager.getSubscription() ?? await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:bytes});
      await request('subscribe',sub);
      setSubscribed(true);
    } catch {throw new Error('未能连接浏览器推送服务，请检查网络与系统通知权限。站内提醒仍可使用。');}
  }
  async function unsubscribe() {
    const sub=await (await worker()).pushManager.getSubscription();
    if(sub) {
      await request('unsubscribe',{endpoint:sub.endpoint});
      await sub.unsubscribe();
    }
    setSubscribed(false);
  }
  return { ...ledger, online, subscribe, unsubscribe, subscribed,
    latest:ledger.offers.find(o=>o.id===pending[0])??null, dismiss:()=>setPending(q=>q.slice(1)),
    publish:(draft:OfferDraft)=>request<Offer>('publish',draft),
    claim:(offerId:string)=>request<Ticket>('claim',{offerId}),
    stop:(offerId:string)=>request<void>('stop',{offerId}),
    redeem:(shopId:string,code:string)=>request<void>('redeem',{shopId,code})
  };
}
