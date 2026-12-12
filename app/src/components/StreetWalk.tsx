import { useEffect, useState } from 'react';
import { ArrowLeft, Camera, ChevronLeft, ChevronRight, Focus, Map, MapPinned, Moon, Sun, X } from 'lucide-react';
import { shops, type Shop } from '../market/catalog';
import { route } from '../market/navigation';
import { shopPhotos } from '../scene/marketSigns';
import guide from '../scene/materials/guide.jpg?inline';

const zones = [...new Set(shops.map(s => s.zone))];
const defaultShop = shops.find(s => s.id === 'childhood') ?? shops[0];
const dim = 'border border-white/20 bg-black/45 text-white shadow-lg backdrop-blur-md hover:border-white/50 hover:bg-black/70';
const control = 'pointer-events-auto flex h-10 shrink-0 items-center justify-center gap-1.5 rounded-full px-2 text-xs font-semibold sm:px-3 sm:text-sm ' + dim;

export function streetFromHash() {
  const [, id] = location.hash.split('/');
  if (location.hash.split('/')[0] !== '#street') return null;
  return shops.find(s => s.id === id) ?? defaultShop;
}

// Compare a new walk plus expected queue against staying in the current queue.
// Preserve coffee vs milk tea intent. Both the demand and walking time are model estimates.
function fasterAlternative(shop: Shop) {
  if (shop.wait < 12) return;
  const beverage = shop.tags.find(t => t === '咖啡' || t === '奶茶');
  return shops
    .filter(s => s.category === shop.category && s.wait < shop.wait && (!beverage || s.tags.includes(beverage)))
    .map(s => {
      const walk = route(shop.id, s.id).minutes;
      return { shop: s, walk, saved: shop.wait - walk - s.wait };
    })
    .filter(option => option.saved > 0)
    .sort((a, b) => b.saved - a.saved)[0];
}

type Choice = (shop: Shop | null, aerial?: boolean) => void;
export function StreetEntry({ choose }: { choose: Choice }) {
  return <button type="button" onClick={() => choose(defaultShop)}
    className="mb-2 flex shrink-0 items-center gap-2 rounded-lg border border-orange-400/45 bg-orange-500/10 p-1.5 text-left transition hover:border-orange-400 hover:bg-orange-500/20">
    <img src={shopPhotos[defaultShop.id]} className="h-10 w-16 rounded-md object-cover" alt="" />
    <span className="flex-1"><strong className="block text-sm text-orange-100">四区店铺街景</strong>
      <span className="block text-[10px] text-orange-200/90">导览图 20 家 · 实拍补录 1 家</span></span>
    <ChevronRight size={17} className="text-orange-200" />
  </button>;
}

function FieldMap({ shop, jump }: { shop: Shop; jump: (s: Shop) => void }) {
  const confirmed = shops.filter(s => s.zone !== '实拍补录');
  return <div className="flex w-full flex-col items-center gap-2">
    <svg aria-label="实拍导览牌选店" viewBox="685 150 994 815" className="max-h-[70dvh] w-full max-w-[950px] rounded-xl">
      <image href={guide} width="1706" height="1279" />
      {confirmed.map((s, i) => {
        const active = s.id === shop.id;
        return <g key={s.id} transform={`translate(${s.x} ${s.y})`}
          className="cursor-pointer hover:brightness-125" onClick={() => jump(s)} role="button" tabIndex={0}
          aria-label={s.name} onKeyDown={e => {
            if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); jump(s); }
          }}>
          <title>{s.name}</title>
          <circle r={active ? 21 : 15} fill={active ? '#df4c0a' : '#162630'} stroke="white" strokeWidth="2.5"/>
          <text fill="white" fontSize="15" fontWeight="bold" textAnchor="middle" y="5">{i + 1}</text>
        </g>;
      })}
    </svg>
    <span className="text-center text-xs leading-5 text-white/80">选一个编号查看 3D 店面。编号为本次选店序号，铺位为近似位置。<br/>酷拼工坊来自实拍补录，未确认图上位置。</span>
  </div>;
}

export function StreetWalk({ shop, choose, hour, setHour, aerial }: {
  shop: Shop; aerial: boolean; choose: Choice; hour: number; setHour: (h: number) => void;
}) {
  const [overlay, setOverlay] = useState<'map' | 'photo' | null>(null);
  const photo = shopPhotos[shop.id];
  const index = shops.indexOf(shop);
  const nearby = fasterAlternative(shop);
  const step = (direction: number) => choose(shops[(index + direction + shops.length) % shops.length]);
  useEffect(() => {
    function key(e: KeyboardEvent) {
      if (e.key === 'Escape') { if (overlay) setOverlay(null); else choose(null); }
      if (overlay || e.altKey || e.metaKey || e.ctrlKey) return;
      if (e.key === 'ArrowRight') step(1);
      if (e.key === 'ArrowLeft') step(-1);
    }
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  });
  const night = hour >= 18;
  return <section aria-label="四区街景" className="pointer-events-none absolute inset-0 z-30 flex flex-col justify-between text-white">
    <div className="contents" aria-hidden={!!overlay} inert={!!overlay}>
    <div className="flex flex-wrap items-start justify-between gap-3 bg-gradient-to-b from-black/80 to-transparent px-3 pt-3 pb-9 md:px-7 md:pt-6">
      <button type="button" className={control} onClick={() => choose(null)}><ArrowLeft size={17}/>回到全景</button>
      <div className="pointer-events-auto order-last mx-auto flex w-full max-w-max justify-center gap-0.5 rounded-full border border-white/15 bg-black/65 p-1 backdrop-blur-md lg:order-none lg:w-auto">
        {zones.map(zone => <button key={zone} type="button" aria-pressed={!aerial && shop.zone === zone}
          onClick={() => {
            const options = shops.filter(s => s.zone === zone);
            choose(options.find(s => shopPhotos[s.id]) ?? options[0]);
          }}
          className={'whitespace-nowrap rounded-full px-2 py-2 text-xs font-semibold sm:px-5 sm:text-sm ' +
            (!aerial && shop.zone === zone ? 'bg-amber-300 text-slate-950' : 'hover:bg-white/15')}>
          {zone}
        </button>)}
      </div>
      <div className="flex gap-1.5">
        <button type="button" className={control + ' !bg-amber-300 !text-slate-950'} onClick={() => choose(shop, !aerial)}>
          <MapPinned size={16}/>{aerial ? '回店面' : '俯瞰选店'}
        </button>
        <button type="button" aria-label="导览牌" className={control} onClick={() => setOverlay('map')}><Map size={16}/><span className="hidden sm:inline">导览牌</span></button>
        <button type="button" aria-label={night ? '切换日景' : '切换夜景'} title={night ? '切换日景' : '切换夜景'} className={control} onClick={() => setHour(night ? 14 : 20.5)}>
          {night ? <Sun size={16}/> : <Moon size={16}/>}
        </button>
        {!aerial && <button type="button" aria-label="重置视角" title="重置视角" className={control} onClick={() => choose(shop)}><Focus size={16}/></button>}
      </div>
    </div>

    {aerial ? <div className="bg-gradient-to-t from-black/90 to-transparent px-6 pt-12 pb-5">
      <h2 className="text-xl font-bold text-white">四区店铺街景</h2>
      <p className="mt-1 text-xs text-white/80">橙色为模拟等位 ≥ 12 分钟，可点开看分流建议 · 导览牌 20 家，实拍补录 1 家 · 位置示意</p>
    </div> : <>
    <div className="absolute inset-x-3 top-1/2 flex -translate-y-1/2 justify-between sm:inset-x-7">
      <button type="button" aria-label="上一家店" className={control} onClick={() => step(-1)}><ChevronLeft size={18}/></button>
      <button type="button" aria-label="下一家店" className={control} onClick={() => step(1)}><ChevronRight size={18}/></button>
    </div>

    <div className="bg-gradient-to-t from-black via-black/75 to-transparent px-4 pt-12 pb-4 sm:px-9 sm:pb-7">
      <div className="mb-3 flex items-end justify-between gap-2 sm:mb-5">
        <div aria-live="polite">
          <div className="flex items-center gap-2 text-xs text-amber-200">
            <span className="font-mono tracking-widest">{String(index + 1).padStart(2, '0')} / {shops.length}</span>
            <span className="opacity-60">｜</span>{shop.category}
            <span className={shop.wait >= 12 ? 'text-amber-300' : 'text-emerald-200'}>
              {shop.wait ? '模拟等位 ' + shop.wait + ' 分钟' : '模拟 · 无需等位'}
            </span>
            <span className="hidden text-white/70 md:inline">· {shop.id === 'puzzle' ? '铺位待确认' : photo ? '实拍门头' : '示意门头'} · 位置示意</span>
          </div>
          <div className="mt-1 flex flex-wrap items-center gap-x-5 gap-y-1">
            <h2 className="text-2xl font-bold tracking-wide sm:text-4xl">{shop.name}</h2>
            {nearby && <button type="button"
              onClick={() => choose(nearby.shop)}
              className="pointer-events-auto flex flex-wrap items-center gap-x-2 rounded-xl border border-emerald-200/60 bg-emerald-950/90 px-3 py-2 text-xs text-white shadow-lg hover:bg-emerald-900">
              <span className="font-bold text-emerald-200">换到{nearby.shop.name}</span>
              <span>步行 {nearby.walk} 分 + 等位 {nearby.shop.wait} 分</span>
              <strong className="flex items-center">约省 {nearby.saved} 分钟<ChevronRight size={14}/></strong>
            </button>}
          </div>
          <p className="mt-2 text-xs leading-5 text-white/80 sm:text-sm max-[550px]:hidden">{shop.description}</p>
        </div>
        {photo && <button type="button" onClick={() => setOverlay('photo')}
          className="pointer-events-auto relative shrink-0 overflow-hidden rounded-lg border border-white/60 shadow-xl transition hover:border-amber-300">
          <img className="h-14 w-[92px] object-cover sm:h-20 sm:w-32" src={photo} alt=""/>
          <span className="absolute inset-x-0 bottom-0 flex items-center justify-center gap-1 bg-gradient-to-t from-black to-transparent pt-4 pb-1 text-xs">
            <Camera size={13}/>实拍对照
          </span>
        </button>}
      </div>
      <div className="pointer-events-auto flex flex-wrap items-center gap-1.5 sm:gap-2" role="group" aria-label={shop.zone + '门店'}>
        {shops.filter(s => s.zone === shop.zone).map(s => <button type="button" key={s.id} aria-pressed={s.id === shop.id}
          onClick={() => choose(s)} className={'flex items-center gap-1.5 rounded-lg px-2 py-2 text-xs sm:px-4 sm:py-2.5 sm:text-sm ' +
          (s.id === shop.id ? 'border border-amber-300 bg-amber-300 font-bold text-slate-950' : dim)}>
          {shopPhotos[s.id] && <Camera size={13}/>}{s.name}
        </button>)}
        <span className="ml-auto hidden text-xs text-white/65 xl:block">拖动看店面 · 滚轮缩放 · ← → 切店</span>
      </div>
      <div className="mt-2 text-[11px] text-white/60 md:hidden">{shop.id === 'puzzle' ? '铺位待确认' : '店铺位置示意'} · 拖动看店面，双指缩放</div>
    </div>

    </>}
    </div>

    {overlay && <div className="pointer-events-auto absolute inset-0 z-40 flex flex-col items-center justify-center gap-3 bg-black/90 p-4 backdrop-blur-sm"
      role="dialog" aria-modal="true" aria-label={overlay === 'map' ? '导览牌' : '现场实拍'} onClick={() => setOverlay(null)}>
      <button type="button" autoFocus className={control + ' absolute top-3 right-3'} onClick={() => setOverlay(null)}><X size={17}/>关闭</button>
      {overlay === 'map' ? <FieldMap shop={shop} jump={s => { setOverlay(null); choose(s); }}/> :
        <><img src={photo} alt={shop.name + '现场实拍'} className="max-h-[78dvh] max-w-full rounded-lg object-contain"/>
          <span className="text-sm text-white/80">{shop.name} · 现场实拍</span></>}
    </div>}
  </section>;
}
