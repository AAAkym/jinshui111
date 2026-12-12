import { useState, useEffect, useMemo } from 'react';
import { createRoot } from 'react-dom/client';
import {
  ChevronDown,
  ChevronRight,
  ArrowRight,
  ChartNoAxesCombined,
  ScanLine,
  Wallet,
  Users,
  Timer,
  Ticket,
  Plus,
  ReceiptText,
  BadgeCheck,
  MapPin,
  ArrowUpRight,
  CircleHelp,
  Send,
  Share2,
  X,
} from 'lucide-react';
import { shops } from '../market/catalog';
import { useMarket } from '../market/client';
import { route } from '../market/navigation';
import { type Shop, type Offer, type Forecast, forecast, number, signed, time } from './forecast';
import { Chart, Spark } from './Chart';
import { Skyline, Logo } from './Artwork';
import { Avatar, Voucher, Picker, Pause, Publish, Redeem, Rules, Share } from './Controls';
import './merchant.css';

const tabs = [
  { label: '经营概览', icon: ChartNoAxesCombined },
  { label: '福利活动', icon: Ticket },
  { label: '到店核销', icon: ScanLine },
];
type Modal =
  | { kind: 'shop' | 'rules' }
  | { kind: 'publish'; source?: Offer }
  | { kind: 'pause' | 'share'; offer: Offer };

function Ledger({
  offers,
  compact = false,
  showAll,
  pause,
  copy,
  share,
}: {
  offers: Offer[];
  compact?: boolean;
  showAll: () => void;
  pause: (o: Offer) => void;
  copy: (source?: Offer) => void;
  share: (o: Offer) => void;
}) {
  const [filter, setFilter] = useState(0);
  const rows = compact
    ? offers.slice(0, 3)
    : offers.filter((item) => filter === 0 || (filter === 1 ? item.active : !item.active));
  return (
    <section className="panel ledger">
      <div className="row-between ledger-top">
        <h2>
          {compact ? '近期福利' : '活动明细'}
          <span className="count">{rows.length}</span>
        </h2>
        {compact ? (
          <button className="subtle" onClick={showAll}>
            全部活动 <ChevronRight size={15} />
          </button>
        ) : (
          <div className="switch">
            {['全部', '上架中', '已下架'].map((item, i) => (
              <button key={item} aria-pressed={filter === i} onClick={() => setFilter(i)}>
                {item}
              </button>
            ))}
          </div>
        )}
      </div>
      {rows.length ? (
        <>
          <div className="record labels">
            <span>活动名称</span>
            <span>状态</span>
            <span>已领 / 投放</span>
            <span>已核销</span>
            <span>发布时间</span>
            <span>操作</span>
          </div>
          {rows.map((offer) => {
            const created = new Date(offer.createdAt);
            const exhausted = offer.claimed >= offer.limit;
            return (
              <div className="record" key={offer.id} data-offer={offer.id}>
                <Voucher offer={offer} />
                <span className={'status ' + (offer.active && !exhausted ? 'on' : '')}>
                  {!offer.active ? '已下架' : exhausted ? '已领完' : '上架中'}
                </span>
                <span className="claimed">
                  <span className="mobile">已领 </span>
                  {offer.claimed} <span className="muted">/ {offer.limit}</span>
                </span>
                <span className="redeemed">
                  <span className="mobile">核销 </span>
                  {offer.redeemed}
                </span>
                <span className="muted created">
                  {created.toLocaleDateString('zh-CN', { month: '2-digit', day: '2-digit' })}{' '}
                  {created.toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit', hour12: false })}
                </span>
                <span className="operations">
                  {offer.active && !exhausted && (
                    <button onClick={() => share(offer)} title="分享领券链接" aria-label="分享领券链接">
                      <Share2 size={15} />
                    </button>
                  )}
                  <button onClick={() => copy(offer)}>再发</button>
                  {offer.active && <button onClick={() => pause(offer)}>下架</button>}
                </span>
              </div>
            );
          })}
        </>
      ) : (
        <div className="empty">
          <Ticket size={30} />
          <p>{filter ? '还没有这类活动' : '还没有发布福利'}</p>
          <button className="btn" onClick={() => copy()}>
            <Plus size={16} />
            新建活动
          </button>
        </div>
      )}
    </section>
  );
}

function Stats({ model, offers, shop }: { model: Forecast; offers: Offer[]; shop: Shop }) {
  const claimed = offers.reduce((sum, o) => sum + o.claimed, 0);
  const redeemed = offers.reduce((sum, o) => sum + o.redeemed, 0);
  const rate = claimed ? Math.round((redeemed / claimed) * 100) : 0;
  const diff = model.peakWait - shop.wait;
  return (
    <div className="stats">
      <article className="panel">
        <h3>
          <Wallet size={16} />
          预计日营收
        </h3>
        <strong>
          <span>¥</span>
          {number(model.turnover)}
        </strong>
        <p>
          较未发券 <b className={model.deltaRevenue < 0 ? 'bad' : 'good'}>{signed(model.deltaRevenue)} 元</b>
        </p>
        <Spark series={model.revenue} />
      </article>
      <article className="panel">
        <h3>
          <Users size={16} />
          进店客流
        </h3>
        <strong>
          {number(model.total)}
          <small>人</small>
        </strong>
        <p>
          较未发券 <b className="good">{signed(model.deltaVisits)} 人</b>
        </p>
        <Spark series={model.visits} />
      </article>
      <article className="panel">
        <h3>
          <Timer size={16} />
          高峰等位
        </h3>
        <strong>
          {model.peakWait}
          <small>分钟</small>
        </strong>
        <p>
          较未发券 <b className={diff > 0 ? 'bad' : ''}>{signed(diff)} 分钟</b>
        </p>
        <Spark series={model.queue} />
      </article>
      <article className="panel">
        <h3>
          <ReceiptText size={16} />
          领券 / 核销
        </h3>
        <strong className={claimed >= 1000 ? 'large-count' : ''}>
          {claimed}
          <span className="slash">/</span>
          {redeemed}
        </strong>
        <p>
          累计核销率 <b>{claimed ? rate + '%' : '—'}</b>
        </p>
        <div className="donut" style={{ background: 'conic-gradient(var(--accent) ' + rate + '%, #f2eee8 0)' }}>
          <span>
            <Ticket size={18} />
          </span>
        </div>
      </article>
    </div>
  );
}

function Suggestion({
  model,
  shop,
  active,
  publish,
  manage,
}: {
  model: Forecast;
  shop: Shop;
  active: number;
  publish: () => void;
  manage: () => void;
}) {
  // Use the visitor walking graph. Only short visits with a return margin
  // qualify for a suggested waiting-time detour.
  const source = useMemo(() => {
    if (!['购物', '茶饮'].includes(shop.category) || model.peakWait >= 10) return;
    return shops
      .filter((s) => s.id !== shop.id && s.wait >= 15 && ['餐饮', '茶饮'].includes(s.category))
      .map((s) => ({ shop: s, trip: route(s.id, shop.id).minutes * 2 }))
      .filter(({ shop: s, trip }) => s.wait >= trip + model.peakWait + 10)
      .sort((a, b) => a.trip - b.trip || b.shop.wait - a.shop.wait)[0];
  }, [shop, model.peakWait]);
  const busy = model.peakWait >= 15;
  const slow = model.deltaRevenue < 0;
  return (
    <aside className="insight">
      <Skyline />
      <div className="eyebrow">
        <Send size={15} />
        分流建议
      </div>
      <h2>{slow ? '收窄折扣，减少让利' : busy ? '错开晚高峰' : source ? '等位时顺路逛店' : '把客流引到午后'}</h2>
      <p>
        {slow ? (
          '按现有活动推演，优惠让利超过了新增营收。可下架大额券，再试算小面额活动。'
        ) : busy ? (
          <>
            预计 {time(model.peakHour)} 等位 {model.peakWait} 分钟，建议高峰前{active ? '下架活动' : '暂缓发券'}
            ，优先接待已领券顾客。
          </>
        ) : source ? (
          <>
            {source.shop.name} 模拟等位 <b>{source.shop.wait} 分钟</b>，往返本店约 {source.trip}{' '}
            分钟。推荐到店优惠时，提醒顾客留意叫号。
          </>
        ) : (
          <>
            {time(model.quietHour)} 预计还能接待 <b>{model.spare} 人</b>。可向等位中的游客发放小额券，吸引他们顺路到店。
          </>
        )}
      </p>
      {slow || (busy && active) ? (
        <button onClick={manage}>
          调整活动 <ArrowUpRight size={16} />
        </button>
      ) : (
        <button onClick={publish}>
          试算新福利 <ArrowRight size={15} />
        </button>
      )}
    </aside>
  );
}

function initialShop() {
  const id = new URLSearchParams(location.search).get('shop');
  return shops.find((s) => s.id === id) ?? shops.find((s) => s.name.includes('猫的天空')) ?? shops[0];
}

function MerchantApp() {
  const market = useMarket();
  const [shop, setShop] = useState(initialShop);
  const [tab, setTab] = useState(0);
  const [modal, show] = useState<Modal | null>(null);
  const [notice, message] = useState('');
  const close = () => show(null);
  const offers = market.offers.filter((o) => o.shopId === shop.id).sort((a, b) => b.createdAt - a.createdAt);
  const active = offers.filter((o) => o.active);
  const model = forecast(shop, active);
  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => message(''), 4800);
    return () => clearTimeout(timer);
  }, [notice]);
  function navigate(target: number) {
    setTab(target);
    window.scrollTo({ top: 0, behavior: 'instant' });
  }
  function choose(item: Shop) {
    setShop(item);
    close();
    message('');
    const url = new URL(location.href);
    url.searchParams.set('shop', item.id);
    if (location.protocol !== 'file:') history.replaceState(null, '', url);
  }
  const publish = (source?: Offer) => show({ kind: 'publish', source });
  const all = () => navigate(1);
  return (
    <>
      <header className="bar">
        <div className="wrap">
          <div className="brand">
            <Logo />
            <div>
              <strong>郑州记忆</strong>
              <small>ZHENGZHOU · 1952</small>
            </div>
            <span>商家工作台</span>
            <em>商家端</em>
          </div>
          <nav>
            {tabs.map(({ label, icon: Icon }, i) => (
              <button key={label} aria-current={i === tab ? 'page' : undefined} onClick={() => navigate(i)}>
                <Icon size={18} />
                {label}
              </button>
            ))}
          </nav>
          <button className="pick" aria-label={'切换门店，当前 ' + shop.name} onClick={() => show({ kind: 'shop' })}>
            <Avatar shop={shop} />
            <strong>{shop.name}</strong>
            <ChevronDown size={16} />
          </button>
        </div>
      </header>
      <main className="wrap">
        {!market.online && (
          <p className="offline" role="status">
            未连接演示服务，活动与核销数据暂时无法同步。
          </p>
        )}
        <div className="mast">
          <div>
            <div className="title">
              <h1>{tabs[tab].label}</h1>
              {tab === 0 && (
                <button className="simulation" onClick={() => show({ kind: 'rules' })}>
                  经营模拟 <CircleHelp size={12} />
                </button>
              )}
            </div>
            <div className="subtitle">
              <MapPin size={14} />
              {shop.zone} {shop.number === '待核' ? '· 位置待核' : '· 导览牌 ' + shop.number + ' 号'} <i /> {shop.category} <i />{' '}
              {tab === 0 ? '10:00 – 22:00' : shop.name}
            </div>
          </div>
          <div className="actions">
            {tab !== 2 && (
              <button className="btn secondary" onClick={() => navigate(2)}>
                <ScanLine size={18} />
                核销券码
              </button>
            )}
            {tab !== 2 && (
              <button className="btn primary" onClick={() => publish()}>
                <Plus size={18} />
                发布福利
              </button>
            )}
          </div>
        </div>
        <div key={shop.id + '-' + tab} className="view">
          {tab === 0 && (
            <>
              <Stats model={model} offers={offers} shop={shop} />
              <div className="middle">
                <Chart
                  key={active.map((o) => o.id).join(',')}
                  model={model}
                  shop={shop}
                  active={active}
                  onHelp={() => show({ kind: 'rules' })}
                />
                <Suggestion model={model} shop={shop} active={active.length} publish={() => publish()} manage={all} />
              </div>
            </>
          )}
          {tab === 1 && (
            <div className="summary panel">
              <div>
                <small>上架活动</small>
                <b>{active.length}</b>
              </div>
              <div>
                <small>可领取</small>
                <b>{number(active.reduce((n, o) => n + o.limit - o.claimed, 0))}</b>
              </div>
              <div>
                <small>待核销</small>
                <b>{offers.reduce((n, o) => n + o.claimed - o.redeemed, 0)}</b>
              </div>
              <div>
                <small>已核销</small>
                <b>{offers.reduce((n, o) => n + o.redeemed, 0)}</b>
              </div>
            </div>
          )}
          {tab === 2 && <Redeem shop={shop} market={market} />}
          <Ledger
            offers={offers}
            compact={tab !== 1}
            showAll={all}
            pause={(offer) => show({ kind: 'pause', offer })}
            copy={publish}
            share={(offer) => show({ kind: 'share', offer })}
          />
        </div>
        <footer>客流和营收为模拟推演，领券与核销来自双端演示记录。</footer>
      </main>
      {modal?.kind === 'shop' && <Picker shop={shop} choose={choose} close={close} />}
      {modal?.kind === 'rules' && <Rules shop={shop} close={close} />}
      {modal?.kind === 'publish' && (
        <Publish
          market={market}
          shop={shop}
          active={active}
          source={modal.source}
          close={close}
          onSuccess={(title) => {
            close();
            navigate(0);
            message(title + ' 已发布，已同步至游客端');
          }}
        />
      )}
      {modal?.kind === 'share' && <Share offer={modal.offer} close={close} />}
      {modal?.kind === 'pause' && (
        <Pause
          market={market}
          offer={modal.offer}
          close={close}
          onSuccess={() => {
            close();
            message('福利已下架，已领的券仍可核销');
          }}
        />
      )}
      {notice && (
        <div className="toast" role="status">
          <BadgeCheck size={19} />
          {notice}
          <button className="icon-button" aria-label="关闭通知" onClick={() => message('')}>
            <X size={15} />
          </button>
        </div>
      )}
    </>
  );
}

createRoot(document.getElementById('root')!).render(<MerchantApp />);
