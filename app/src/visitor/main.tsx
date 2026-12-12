import { useEffect, useMemo, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import {
  ArrowRight, ArrowUp, Bell, BellRing, Check, ChevronDown, ChevronRight, Compass,
  Footprints, Map as MapIcon, MapPin, Navigation, Search, Sparkles, Ticket as TicketIcon,
  TicketCheck, WalletCards, X,
} from 'lucide-react';
import { shops, type Shop } from '../market/catalog';
import { ask, useMarket } from '../market/client';
import { gates, route, originForQuestion } from '../market/navigation';
import { categoryArt, Mill, Stamp } from './Artwork';
import { byId, Cover, label, NewsContext, PlacePicker, Sheet, Wait, zones } from './ui';
import { Walk } from './Walk';
import './visitor.css';

type Market = ReturnType<typeof useMarket>;
type Offer = Market['offers'][number];
type Ticket = Market['tickets'][number];
type Message = {
  role: 'user' | 'assistant';
  content: string;
  source?: 'ai' | 'local';
  shopIds?: string[];
  origin?: string;
};
const pages = [
  { name: '逛园区', icon: Compass },
  { name: '步行地图', icon: MapIcon },
  { name: 'AI 向导', icon: Sparkles },
  { name: '我的券包', icon: WalletCards },
];
const normalize = (text: string) => text.toLowerCase().replace(/[\s·•、-]/g, '');
const available = (o: Offer) => o.active && o.claimed < o.limit;
const status = (o: Offer, ticket?: Ticket) =>
  ticket?.redeemed ? '已核销' : ticket ? '出示券码' : !o.active ? '已下架' : available(o) ? '领券' : '已领完';
const examples = ['人均 50 元能吃什么？','想喝咖啡，哪家不用久等？','哪里有适合带回去的伴手礼？','现在有哪些优惠？'];

function Visitor() {
  const {offers, tickets, online, claim, latest, dismiss, subscribe, subscribed, unsubscribe} = useMarket();
  const [page, setPage] = useState(0);
  const [walletMode, setWalletMode] = useState<'mine' | 'all' | 'used'>('mine');
  const [from, setFrom] = useState(gates[0].id);
  const [to, setTo] = useState('');
  const [chosen, setChosen] = useState('');
  const [chooseStart, setChooseStart] = useState(false);
  const [display, setDisplay] = useState<Ticket | null>(null);
  const [pendingId, setPending] = useState('');
  const [error, setError] = useState('');
  const [keyword, setKeyword] = useState('');
  const [category, setCategory] = useState('');
  const [zone, setZone] = useState('');
  const [rank, setRank] = useState('推荐');
  const [messages, setMessages] = useState<Message[]>([]);
  const [draft, setDraft] = useState('');
  const [asking, setAsking] = useState(false);
  const [newOffer, setNewOffer] = useState(() => new URLSearchParams(location.search).get('offer'));
  const [highlight, setHighlight] = useState('');
  const focused = useRef<HTMLElement>(null);
  const endRef = useRef<HTMLDivElement>(null);
  const cardRef = useRef<HTMLElement>(null);
  const shop = shops.find(s => s.id === chosen);
  const vouchers = useMemo(() => [...offers].sort((a,b) => b.createdAt - a.createdAt),[offers]);
  const held = (o: Offer) => tickets.find(t => t.offerId === o.id);
  const canUse = (o: Offer) => held(o) ? !held(o)?.redeemed : available(o);
  const current = (id: string) => vouchers.filter(o => o.shopId === id && canUse(o));
  const routes = useMemo(() => new Map(shops.map(s => [s.id, route(from,s.id)])), [from]);
  const distance = (s: Shop) => routes.get(s.id)!;
  const total = (s: Shop) => s.wait + distance(s).minutes;
  // Only compare a visitor's total walk + wait when the two shops have similar uses.
  function alternative(target: Shop, pool: Shop[]) {
    return pool.filter(s => s.category === target.category && s.wait < target.wait
      && total(s) < total(target) && (s.tags.some(t => target.tags.includes(t) && !['外带','逛街','礼物','亲子','零食'].includes(t)) || s.category === '餐饮'))
      .sort((a,b) => total(a)-total(b))[0];
  }
  const other = shop && alternative(shop,shops);
  const matches = shops.filter(s => (!category || category === s.category) && (!zone || zone === s.zone)
    && normalize([s.name,s.zone,s.category,s.description,...s.tags].join(' ')).includes(normalize(keyword)));
  const score = (s: Shop) => (s.photo ? 24 : 0) + (current(s.id).length ? 18 : 0) - total(s)*.6 + (s.category === '餐饮' ? 8 : 0);
  matches.sort((a,b) => rank==='离我近' ? distance(a).meters-distance(b).meters :
    rank==='少排队' ? a.wait-b.wait || distance(a).meters-distance(b).meters : score(b)-score(a));
  const crowded = (rank==='少排队' || category==='餐饮' || category==='茶饮') &&
    [...matches].sort((a,b) => total(b)-total(a)).find(s=>s.wait>=12 && alternative(s,matches));
  const quieter = crowded && alternative(crowded,matches);
  const displayTicket = tickets.find(t => t.id === display?.id) ?? display;
  const displayOffer = displayTicket && vouchers.find(o => o.id === displayTicket.offerId);
  const unused = tickets.filter(t => !t.redeemed).length;
  const wallet = vouchers.filter(o => walletMode === 'all' ? available(o) && !held(o)
    : held(o) && held(o)?.redeemed === (walletMode === 'used'));
  function clearSheet() { setHighlight(''); setChosen(''); setDisplay(null); setChooseStart(false); setError(''); }
  function openShop(id: string) { clearSheet(); setChosen(id); }
  function openOffer(o: Offer) {
    openShop(o.shopId);
    setHighlight(o.id);
    if (latest?.id === o.id) dismiss();
  }
  useEffect(() => {
    if (highlight) focused.current?.scrollIntoView({block:'center'});
  },[highlight]);
  function go(index: number) {
    clearSheet(); setPage(index);
    if (index===3) setWalletMode('mine');
    window.scrollTo(0,0);
  }
  function navigate(id:string) { setTo(id); go(1); }
  function getOffers() { go(3); setWalletMode('all'); }
  useEffect(() => {
    const item = offers.find(o => o.id === newOffer);
    if (!item) {
      if (newOffer && online) {
        setNewOffer(null);
        setError('未找到这张券，请前往领券中心查看可领优惠。');
      }
      return;
    }
    openOffer(item);
    setNewOffer(null);
    const u = new URL(location.href);
    u.searchParams.delete('offer');
    history.replaceState(null,'',u.href);
  },[newOffer,offers,online]);
  async function collect(item: Offer) {
    if (pendingId) return;
    setError('');
    const existing = held(item);
    if (existing) { setDisplay(existing); return; }
    if (!online) { setError('正在重新连接，连接后可领取。'); return; }
    setPending(item.id);
    try {
      const ticket = await claim(item.id);
      setDisplay(ticket);
    } catch (e) { setError(e instanceof Error ? e.message : '领取失败，请重试'); }
    finally { setPending(''); }
  }
  async function notify() {
    setError('');
    setPending('notification');
    try { await (subscribed ? unsubscribe() : subscribe()); }
    catch (e) { setError(e instanceof Error ? e.message : '当前浏览器不支持通知'); }
    finally { setPending(''); }
  }
  async function send(question:string) {
    question=question.trim();
    if (!question || asking) return;
    // Keep directions on each reply tied to the same starting place as the answer.
    const origin = originForQuestion(question,from).id;
    setFrom(origin);
    setDraft('');
    setAsking(true);
    setMessages(m => [...m,{role:'user',content:question}]);
    try {
      const result = await ask(question,origin,messages.slice(-8).map(({role,content}) => ({role,content})));
      setMessages(m => [...m,{role:'assistant',content:result.answer,source:result.source,shopIds:result.shopIds,origin}]);
    } catch {
      setMessages(m => [...m,{role:'assistant',content:'暂时没能查到，请稍后再试。也可以在「逛园区」直接搜索店名或品类。'}]);
    } finally { setAsking(false); }
  }
  useEffect(() => {
    if (page===2 && messages.length) endRef.current?.scrollIntoView({block:'end'});
  },[page,messages]);

  const errorNote = error && <p role="alert" className="error">{error}</p>;
  const ticketRow = (o: Offer) => {
    const s = byId(o.shopId);
    const ticket = held(o);
    const targeted = !!shop && o.id===highlight;
    return <article ref={targeted ? focused : undefined} className={'coupon' + (ticket?.redeemed ? ' used' : '') + (targeted ? ' highlight' : '')} key={o.id}>
      <button className="coupon-body" onClick={() => !shop && openShop(s.id)} disabled={!!shop}>
        <b>{o.title}</b>
        <span>{shop ? '仅限本店使用' : s.name}</span>
        <small>{ticket ? ticket.redeemed ? '已使用 · 仅作记录' : '已领取 · 到店出示券码' : !o.active ? '该活动已结束' : `还可领 ${o.limit - o.claimed} 张 · 每人限 1 张`}</small>
      </button>
      <button className="coupon-button" disabled={!!pendingId || !canUse(o)} onClick={() => collect(o)}>
        {pendingId===o.id ? '领取中…' : status(o,ticket)}
      </button>
    </article>;
  };
  const shopResult = (s: Shop) => {
    const o = current(s.id)[0];
    return <article className="shop-card" key={s.id}>
      <button className="shop-summary" onClick={() => openShop(s.id)}>
        <span className="thumb"><Cover shop={s}/><small>{s.zone}</small></span>
        <span className="card-text">
          <b>{s.name}</b>
          <span className="card-meta">{s.category}<i/>人均 ¥{s.price}<i/>{distance(s).meters} m</span>
          <Wait shop={s}/>
        </span>
      </button>
      <div className="card-line">
        {o ? <button className="mini-offer" onClick={() => collect(o)} disabled={!!pendingId}>
          <TicketIcon size={14}/><span>{o.title}</span> <b>{held(o)? '用券':'领券'}</b>
        </button> : <button className="tagline" onClick={() => openShop(s.id)}>{s.tags.slice(0,2).join(' · ')}</button>}
        <button className="direction" aria-label={'导航到'+s.name} onClick={() => navigate(s.id)}><Navigation size={14}/>导航</button>
      </div>
    </article>;
  };
  const benefits = (online ? '园区演示' : '正在重连') + ' · 等位、人均和优惠均为模拟';
  const news = latest && <aside className="flash" role="status">
    <button onClick={() => openOffer(latest)}>
      <BellRing size={19}/><span>新福利 · {byId(latest.shopId).name}<strong>{latest.title}</strong></span><ChevronRight size={17}/>
    </button>
    <button aria-label="关闭新优惠" onClick={dismiss}><X size={17}/></button>
  </aside>;
  return <NewsContext.Provider value={news}><div className={'visitor page-'+page}>
    <header className="masthead">
      <div className="mast-inner">
        <button className="brand" aria-label="郑州记忆首页" onClick={() => go(0)}><Stamp/><strong>郑州记忆</strong><em>1952</em></button>
        <nav className="tabs">{pages.map(({name,icon:Icon},i) =>
          <button key={name} aria-label={name} aria-current={i===page ? 'page' : undefined} onClick={() => go(i)}>
            <Icon size={22} strokeWidth={page===i ? 2.45 : 1.85}/>{name}
            {i===3 && unused>0 && <small aria-hidden="true" data-count={unused}/>}
          </button>)}</nav>
        <button className="start" aria-label={'出发点 '+label(from)} onClick={() => {setError('');setChooseStart(true);}}>
          <MapPin size={15}/><span>{label(from)}</span><ChevronDown size={14}/>
        </button>
      </div>
    </header>

    {news}
    {!display && !shop && errorNote}
    {page===0 && <main className="explore">
      <section className="poster">
        <Mill/>
        <div className="hero-type"><div className="slogan">逛吃油化厂</div>
          <button onClick={() => go(1)}>四个街区，随心逛 <ArrowRight size={15}/></button>
        </div>
        <form className="finder" role="search" onSubmit={e => {
          e.preventDefault(); (document.activeElement as HTMLElement)?.blur(); cardRef.current?.scrollIntoView({block:'start'});
        }}>
          <Search size={19}/><input aria-label="搜索店名或品类" type="search" placeholder="搜美食、咖啡、店名…" value={keyword} onChange={e => setKeyword(e.target.value)}/>
          {keyword && <button type="button" className="round" aria-label="清空搜索" onClick={() => setKeyword('')}><X size={15}/></button>}
          <button type="submit" className="search-button">搜索</button>
        </form>
      </section>
      <section className="categories" aria-label="快速分类">
        {Object.entries(categoryArt).map(([k,icon],idx) =>
          <button key={k} aria-pressed={category===k} onClick={() => {
            if (k==='优惠') { getOffers(); return; }
            setCategory(category===k ? '' : k); setKeyword('');
          }}>{icon}<span>{['吃美食','喝一杯','逛好店','玩体验','领优惠'][idx]}</span></button>)}
      </section>
      <section className="results" ref={cardRef}>
        <div className="section-title"><h2>{keyword || zone || category ? `找到 ${matches.length} 家` : '现在去哪儿'}</h2>
          <div className="ranks">{['推荐','少排队','离我近'].map(k => <button key={k} aria-pressed={rank===k} onClick={() => setRank(k)}>{k}</button>)}
            <label>{zone || '全区'}<ChevronDown size={12}/>
              <select value={zone} aria-label="筛选街区" onChange={e => setZone(e.target.value)}><option value="">全部街区</option>{zones.map(z => <option key={z}>{z}</option>)}</select>
            </label>
          </div>
        </div>
        <p className="caption">{benefits}</p>
        {crowded && quieter && <button className="alternative compare" onClick={() => openShop(quieter.id)}>
          <Footprints size={21}/><span>
            <b>{quieter.name}，步行加等位约 {total(quieter)} 分钟</b>
            <small>从{label(from)}出发，比去{crowded.name}约省 {total(crowded)-total(quieter)} 分钟</small>
          </span><ChevronRight size={16}/>
        </button>}
        {matches.length ? <div className="results-grid">{matches.map(shopResult)}</div>
          : <section className="empty"><Search/><h3>没有符合条件的店铺</h3>
            <button className="plain" onClick={() => {setCategory('');setZone('');setKeyword('');}}>清除筛选</button></section>}
      </section>
    </main>}

    {page===1 && <Walk key={from} from={from} to={to} change={(a,b) => {setFrom(a);setTo(b);}} open={openShop}/>}
    {page===2 && <main className="chat">
      <section className="history">
        <div className="welcome">
          <Mill id="assistant"/>
          <div><Sparkles size={27}/><h2>我是小油，<br/>你的逛吃向导</h2><p>从{label(from)}出发，想怎么逛？</p></div>
        </div>
        {!messages.length && <div className="questions">
          {examples.map(q => <button key={q} onClick={() => send(q)}>{q}<ArrowRight size={15}/></button>)}
        </div>}
        {messages.map((m,i) => <article key={i} className={'message '+m.role}>
          <div className="bubble">{m.content}</div>
          {m.source && <small>{m.source==='ai' ? 'AI 生成' : '本地向导'} · 模拟数据，仅供参考</small>}
          {m.shopIds?.map(byId).filter(Boolean).map(s => <div key={s.id} className="ai-shop">
            <button onClick={() => {setFrom(m.origin ?? from);openShop(s.id);}}><span><Cover shop={s}/></span><b>{s.name}</b><ChevronRight size={15}/></button>
            <button className="direction" onClick={() => {setFrom(m.origin ?? from);navigate(s.id);}}><Navigation size={14}/>导航</button>
          </div>)}
        </article>)}
        {asking && <p role="status" className="thinking">正在查找店铺和路线…</p>}
        <div ref={endRef}/>
      </section>
      <form className="compose" onSubmit={e => {e.preventDefault();send(draft);}}>
        <input aria-label="向小油提问" placeholder="问问店铺、路线和优惠…" value={draft} maxLength={320} onChange={e => setDraft(e.target.value)}/>
        <button disabled={asking || !draft.trim()} aria-label="发送"><ArrowUp size={20}/></button>
      </form>
    </main>}
    {page===3 && <main className="wallet">
      <section className="wallet-header">
        <div><h1>我的券包</h1><p>到店出示券码，由商家核销</p></div>
        <button disabled={!!pendingId} onClick={notify}>
          {subscribed ? <BellRing size={16}/> : <Bell size={16}/>}{subscribed ? '取消订阅' : '订阅新券'}
        </button>
      </section>
      <div className="push-note" role="status">{subscribed ? '已订阅新券。关闭页面后可接收浏览器通知。' : online ? '在线时自动提醒。订阅后可在后台接收新券，需浏览器支持并授权。' : '正在重连，恢复后自动更新券包。'}</div>
      <section className="wallet-tabs">
        {(['mine','all','used'] as const).map((mode,i) => <button key={mode} aria-pressed={walletMode===mode}
          onClick={() => setWalletMode(mode)}>{[`待使用 ${unused}`, '领券中心', '已核销'][i]}</button>)}
      </section>
      {!wallet.length ? <section className="empty"><TicketCheck size={38}/><h3>{walletMode==='mine' ? '暂无待使用的券' : walletMode==='all' ? '暂时没有新券了' : '暂无核销记录'}</h3>
        {walletMode==='mine' ? <button className="solid" onClick={getOffers}>去领券</button> : <button className="plain" onClick={() => go(0)}>逛逛园区</button>}
      </section> : <section className="coupon-grid">{wallet.map(ticketRow)}</section>}
      <p className="caption">{benefits}</p>
    </main>}

    {chooseStart && <PlacePicker end={false} id={from} close={clearSheet} select={id => { setFrom(id);clearSheet(); }}/>}
    {displayTicket && displayOffer ? <Sheet name="出示券码" close={clearSheet}>
      <section className="show-code">
        <TicketCheck size={42}/>
        <h2>{displayOffer.title}</h2>
        <button onClick={() => openShop(displayOffer.shopId)}>{byId(displayOffer.shopId).name}<ChevronRight size={14}/></button>
        <div className="receipt">
          <span>{displayTicket.redeemed ? '商家已核销' : '请向店员出示核销码'}</span>
          <strong>{displayTicket.redeemed ? <><Check size={24}/>已使用</> : displayTicket.code}</strong>
          <small>演示券 · 仅可核销一次，不参与真实结算</small>
        </div>
        <div className="row-actions">
          <button className="plain" onClick={() => go(3)}>我的券包</button>
          <button className="solid" onClick={() => navigate(displayOffer.shopId)}><Navigation size={16}/>去店里</button>
        </div>
      </section>
    </Sheet> : shop && <Sheet key={shop.id} name={shop.name} close={clearSheet}>
      <div className="photo"><Cover shop={shop}/><small>{shop.photo ? '现场实拍' : '店面示意'}</small></div>
      <section className="detail">
        <div className="detail-line"><h2>{shop.name}</h2><Wait shop={shop}/></div>
        <div className="card-meta">{shop.zone}{shop.number !== '待核' && ' · 导览牌 '+shop.number+' 号'}<i/>{shop.category}<i/>人均 ¥{shop.price}<i/>{distance(shop).meters} 米</div>
        <p>{shop.description}</p>
        {errorNote}
        {vouchers.filter(o => o.shopId===shop.id && (canUse(o) || o.id===highlight)).map(ticketRow)}
        {other && <button className="alternative" onClick={() => openShop(other.id)}>
          <Footprints size={20}/><span><b>换到{other.name}，约省 {total(shop)-total(other)} 分钟</b>
          <small>同类店 · 从{label(from)}出发，合计步行和等位时间</small></span><ChevronRight size={18}/>
        </button>}
        <p className="caption">{benefits}</p>
        <button className="solid wide" onClick={() => navigate(shop.id)}><Navigation size={17}/>步行导航 · 约 {distance(shop).minutes} 分钟</button>
      </section>
    </Sheet>}
  </div></NewsContext.Provider>;
}

createRoot(document.getElementById('root')!).render(<Visitor/>);
