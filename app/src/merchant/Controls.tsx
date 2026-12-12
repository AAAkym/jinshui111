import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Check, ChevronRight, Search, Store, X, BadgeCheck, TicketPercent, ScanLine, ArrowRight } from 'lucide-react';
import { shops } from '../market/catalog';
import { forecast, number, signed, type Offer, type Shop, type Draft, type Market } from './forecast';

export function Avatar({ shop }: { shop: Shop }) {
  return shop.photo ? (
    <img className="avatar" alt="" src={shop.photo} />
  ) : (
    <span className="avatar" style={{ background: shop.color }}>
      <Store size={20} />
    </span>
  );
}

export function Sheet({
  title,
  close,
  children,
  locked = false,
}: {
  title: string;
  close: () => void;
  children: ReactNode;
  locked?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const modal = ref.current!;
    modal.showModal();
    return () => modal.close();
  }, []);
  return (
    <dialog
      ref={ref}
      onClick={(e) => {
        if (e.target === ref.current && !locked) close();
      }}
      onCancel={(e) => {
        e.preventDefault();
        if (!locked) close();
      }}
      aria-label={title}
    >
      <section className="sheet">
        <div className="row-between sheet-top">
          <h2>{title}</h2>
          <button className="icon-button" onClick={close} disabled={locked} aria-label="关闭">
            <X size={20} />
          </button>
        </div>
        {children}
      </section>
    </dialog>
  );
}

export function Picker({ shop, choose, close }: { shop: Shop; choose: (shop: Shop) => void; close: () => void }) {
  const [query, search] = useState('');
  const [zone, filter] = useState('');
  const results = shops.filter(
    (s) =>
      (!zone || s.zone === zone) &&
      [s.name, s.zone, s.category, s.number, ...s.tags].join(' ').toLowerCase().includes(query.trim().toLowerCase()),
  );
  return (
    <Sheet title="切换门店" close={close}>
      <label className="search">
        <Search size={17} />
        <input
          type="search"
          placeholder="搜索店名、铺号或品类"
          aria-label="搜索门店"
          value={query}
          onChange={(e) => search(e.target.value)}
        />
      </label>
      <div className="choices">
        {['', ...new Set(shops.map((s) => s.zone))].map((item) => (
          <button key={item} aria-pressed={item === zone} onClick={() => filter(item)}>
            {item || '全部'}
          </button>
        ))}
      </div>
      <div className="shop-list">
        {results.map((s) => (
          <button key={s.id} onClick={() => choose(s)} aria-pressed={shop.id === s.id}>
            <Avatar shop={s} />
            <span>
              <strong>{s.name}</strong>
              <small>
                {s.zone} {s.number === '待核' ? '' : s.number + ' 号'} · {s.category}
              </small>
            </span>
            {shop.id === s.id ? <Check size={18} /> : <ChevronRight size={16} />}
          </button>
        ))}
        {!results.length && <p className="muted">没有匹配的门店，试试其他关键词。</p>}
      </div>
    </Sheet>
  );
}

export function Voucher({ offer }: { offer: Offer }) {
  return (
    <div className="voucher">
      <span className="voucher-icon">
        <TicketPercent size={19} />
      </span>
      <div>
        <strong>{offer.title}</strong>
        <small>
          {offer.kind === 'discount' ? '折扣券' : '满减券'} · 限 {number(offer.limit)} 份
        </small>
      </div>
    </div>
  );
}

export function Pause({
  offer,
  market,
  close,
  onSuccess,
}: {
  offer: Offer;
  market: Market;
  close: () => void;
  onSuccess: () => void;
}) {
  const [error, fail] = useState('');
  const [busy, lock] = useState(false);
  async function pause() {
    lock(true);
    try {
      await market.stop(offer.id);
      onSuccess();
    } catch (err) {
      fail(err instanceof Error ? err.message : '下架失败，请稍后重试');
      lock(false);
    }
  }
  return (
    <Sheet title="确认下架福利？" close={close} locked={busy}>
      <Voucher offer={offer} />
      <p>下架后游客无法再领取，已领取的券仍可核销。经营推演将移除该活动。</p>
      <ErrorLine error={error} online={market.online} />
      <div className="actions">
        <button className="btn" disabled={busy} onClick={close}>
          取消
        </button>
        <button className="btn primary" disabled={busy || !market.online} onClick={pause}>
          {busy ? '下架中…' : '确认下架'}
        </button>
      </div>
    </Sheet>
  );
}

function ErrorLine({ error, online }: { error: string; online: boolean }) {
  return !online || error ? (
    <p className="bad error" role="alert">
      {!online ? '服务未连接，暂时无法操作，请检查演示服务。' : error}
    </p>
  ) : null;
}

export function Rules({ close, shop }: { close: () => void; shop: Shop }) {
  return (
    <Sheet title="推演口径" close={close}>
      <div className="rules">
        <p>
          <b>对比条件</b>同一门店 10:00 至 22:00 的 13
          个整点。灰线代表未发券，橙线代表投放所有上架活动。选中单项福利时，灰线只移除该活动，保留其他福利。按活动总份数做单日情景推演，包含已领完、尚未下架的活动。
        </p>
        <p>
          <b>客流</b>按业态和午晚高峰拟合进店需求。模拟每小时最多接待 {shop.capacity} 人，基准高峰约等位 {shop.wait}{' '}
          分钟。增量需求按预计用券人次的 52% 估计，超过接待能力的部分转为等位压力。
        </p>
        <p>
          <b>等位分流</b>按导览图估算往返步行时间。购物或饮品门店需预留本店等位、6 分钟短逛和 4
          分钟返场余量，再建议承接附近的等位客流。具体等待时间以现场叫号为准。
        </p>
        <p>
          <b>优惠</b>预计用券量受折扣深度、门槛和发行份数影响，合计上限为基准进店量的 67%。按单笔使用一份福利测算。
        </p>
        <p>
          <b>营收</b>每人一单、人均 ¥{shop.price}
          。扣除按人均折算的优惠金额，未扣商品、人工等成本。折扣过大或高峰满载时，预计营收可能下降。
        </p>
        <p>
          <b>数据来源</b>领券与核销来自双端演示记录。客流、等位和营收均为模型估算，未接入真实收银系统。
        </p>
      </div>
    </Sheet>
  );
}

export function Publish({
  shop,
  market,
  active,
  source,
  close,
  onSuccess,
}: {
  shop: Shop;
  market: Market;
  active: Offer[];
  source?: Offer;
  close: () => void;
  onSuccess: (title: string) => void;
}) {
  const [kind, setKind] = useState<Draft['kind']>(source?.kind ?? 'discount');
  const [amount, setAmount] = useState(String(source?.amount ?? 8.8));
  const [threshold, setThreshold] = useState(String(source?.threshold ?? 0));
  const [limit, setLimit] = useState(String(source?.limit ?? 50));
  const [error, fail] = useState('');
  const [busy, lock] = useState(false);
  const discount = kind === 'discount';
  function select(value: Draft['kind']) {
    if (kind === value) return;
    setKind(value);
    setAmount(value === 'minus' ? '5' : '8.8');
    setThreshold(value === 'minus' ? String(Math.max(10, Math.floor(shop.price / 10) * 10)) : '0');
    fail('');
  }
  const draft = { shopId: shop.id, kind, amount: Number(amount), threshold: Number(threshold), limit: Number(limit) };
  const invalid = !/^\d{1,4}$/.test(threshold)
    ? '消费门槛请填写 0 到 9999 的整数'
    : discount && (!/^\d(\.\d)?$/.test(amount) || draft.amount < 1 || draft.amount > 9.9)
      ? '折扣范围 1 到 9.9 折，最多一位小数'
      : !discount && (!/^\d{1,4}$/.test(amount) || draft.amount < 1 || draft.amount >= draft.threshold)
        ? '满减金额请填写小于消费门槛的正整数'
        : !/^\d{1,3}$/.test(limit) || draft.limit < 1
          ? '投放份数请填写 1 到 999 的整数'
          : '';
  const before = forecast(shop, active);
  const after = invalid ? before : forecast(shop, [...active, draft]);
  const revenue = after.turnover - before.turnover;
  async function submit() {
    if (invalid || busy || !market.online) return;
    lock(true);
    try {
      const offer = await market.publish(draft);
      onSuccess(offer.title);
    } catch (e) {
      fail(e instanceof Error ? e.message : '发布失败，请稍后重试');
      lock(false);
    }
  }
  return (
    <Sheet title="发布福利" close={close} locked={busy}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void submit();
        }}
        onChange={() => fail('')}
      >
        <div className="current-shop">
          <Avatar shop={shop} />
          <strong>{shop.name}</strong>
          <small>{shop.zone}</small>
        </div>
        <div className="kind">
          <button type="button" onClick={() => select('discount')} aria-pressed={discount}>
            折扣券
          </button>
          <button type="button" onClick={() => select('minus')} aria-pressed={!discount}>
            满减券
          </button>
        </div>
        <div className="fields">
          <label>
            消费满
            <span>
              <input
                inputMode="numeric"
                value={threshold}
                maxLength={4}
                onChange={(e) => setThreshold(e.target.value)}
              />
              元
            </span>
          </label>
          <label>
            {discount ? '享受折扣' : '立减金额'}
            <span>
              <input
                inputMode={discount ? 'decimal' : 'numeric'}
                value={amount}
                maxLength={4}
                onChange={(e) => setAmount(e.target.value)}
              />
              {discount ? '折' : '元'}
            </span>
          </label>
          <label>
            投放份数
            <span>
              <input inputMode="numeric" value={limit} maxLength={3} onChange={(e) => setLimit(e.target.value)} />份
            </span>
          </label>
        </div>
        {discount && <small>消费门槛填 0 即为无门槛，每位游客限领一份。</small>}
        {!invalid && (
          <div className="estimate">
            <strong>模拟新增效果 · 较当前方案</strong>
            <div>
              <span>
                进店客流<b>{signed(after.total - before.total)} 人</b>
              </span>
              <span>
                预计营收<b className={revenue < 0 ? 'bad' : 'good'}>{signed(revenue)} 元</b>
              </span>
              <span>
                高峰等位
                <b>
                  {before.peakWait} → {after.peakWait} 分
                </b>
              </span>
            </div>
            {revenue < 0 ? (
              <p className="bad">优惠成本高于新增营收，建议减小优惠力度或投放份数。</p>
            ) : (
              after.peakWait > 10 && <p>高峰承接压力较大，建议错峰投放或减少份数。</p>
            )}
          </div>
        )}
        <ErrorLine online={market.online} error={invalid || error} />
        <small>发布后同步至游客端，已订阅的游客可收到提醒。</small>
        <div className="actions">
          <button type="button" className="btn" onClick={close} disabled={busy}>
            取消
          </button>
          <button className="btn primary" disabled={busy || !!invalid || !market.online}>
            {busy ? '发布中…' : '确认发布'}
            <ArrowRight size={16} />
          </button>
        </div>
      </form>
    </Sheet>
  );
}

export function Redeem({ shop, market }: { shop: Shop; market: Market }) {
  const [code, update] = useState('');
  const [error, fail] = useState('');
  const [done, success] = useState('');
  const [busy, lock] = useState(false);
  async function submit() {
    if (busy || !market.online || !/^\d{6}$/.test(code)) return;
    lock(true);
    try {
      await market.redeem(shop.id, code);
      success(code);
      update('');
    } catch (e) {
      fail(e instanceof Error ? e.message : '核销失败，请检查券码后重试');
    } finally {
      lock(false);
    }
  }
  return (
    <section className="panel redeem">
      <span className="voucher-icon">
        <ScanLine size={25} />
      </span>
      <h2>{shop.name}</h2>
      <p className="muted">请顾客在游客端打开券包，出示本店的优惠券。</p>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void submit();
        }}
      >
        <input
          type="text"
          aria-label="6 位核销码"
          inputMode="numeric"
          autoComplete="off"
          placeholder="000000"
          disabled={busy}
          value={code}
          onChange={(e) => {
            fail('');
            success('');
            update(e.target.value.normalize('NFKC').replace(/\D/g, '').slice(0, 6));
          }}
        />
        <ErrorLine error={error} online={market.online} />
        {done && (
          <p className="good success" role="status">
            <BadgeCheck size={18} />
            尾号 {done.slice(-2)} 已核销，优惠券无法重复使用。
          </p>
        )}
        <button type="submit" className="btn primary" disabled={!market.online || busy || code.length !== 6}>
          {busy ? '核销中…' : '确认核销'}
        </button>
      </form>
      <small>仅限 6 位数字券码 · 演示核销，不涉及实际支付</small>
    </section>
  );
}

export function Share({ offer, close }: { offer: Offer; close: () => void }) {
  const url = new URL('/visitor.html', location.href);
  url.searchParams.set('offer', offer.id);
  const [status, setStatus] = useState('');
  const input = useRef<HTMLInputElement>(null);
  const local = ['127.0.0.1', 'localhost', '[::1]'].includes(location.hostname);
  async function copy() {
    try {
      await navigator.clipboard.writeText(url.href);
      setStatus('已复制领券链接');
    } catch {
      input.current?.select();
      setStatus('自动复制不可用，请手动复制已选中的链接。');
    }
  }
  return (
    <Sheet title="分享领券链接" close={close}>
      <Voucher offer={offer} />
      <p>
        {local
          ? '当前地址仅本机可用。若需跨设备分享，请先通过可访问的演示地址进入商家端。'
          : '游客可通过此链接打开门店页面，查看并领取优惠券。'}
      </p>
      <label className="search">
        <input readOnly aria-label="游客领券链接" ref={input} value={url.href} onFocus={(e) => e.target.select()} />
      </label>
      {status && <p role="status">{status}</p>}
      <div className="actions">
        <button className="btn" onClick={close}>
          完成
        </button>
        <button className="btn primary" onClick={copy}>
          复制链接
        </button>
      </div>
    </Sheet>
  );
}
