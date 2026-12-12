import { createContext, useContext, useEffect, useRef, type ReactNode } from 'react';
import { ChevronRight, MapPin, X } from 'lucide-react';
import { shops, type Shop } from '../market/catalog';
import { gates } from '../market/navigation';
import { Shopfront } from './Artwork';

export const places = [...gates, ...shops];
export const byId = (id: string) => shops.find(s => s.id === id)!;
export const label = (id: string) => places.find(p => p.id === id)?.name;
export const zones = [...new Set(shops.map(s => s.zone))];

export function Cover({ shop }: { shop: Shop }) {
  return shop.photo ? <img alt={shop.name + '实拍店面'} src={shop.photo}/> : <Shopfront {...shop}/>;
}

export function Wait({ shop }: { shop: Shop }) {
  return <span className={'wait ' + (shop.wait > 14 ? 'busy' : shop.wait > 5 ? 'medium' : '')}>
    <i/>{shop.wait ? `等位 ${shop.wait} 分钟` : '无需等位'}
  </span>
}

export const NewsContext = createContext<ReactNode>(null);

export function Sheet({ name, close, children }: { name: string, close: () => void, children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const elem = ref.current!;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    elem.showModal();
    return () => { elem.close(); document.body.style.overflow = prev; };
  }, []);
  return <dialog ref={ref} className="sheet" aria-label={name} onCancel={e => { e.preventDefault(); close(); }}
    onClick={e => { if (e.target === e.currentTarget) close(); }}>
    <div className="sheet-inner">
      <button aria-label="关闭" className="close round" onClick={close}><X size={20}/></button>
      {useContext(NewsContext)}
      {children}
    </div>
  </dialog>
}

export function PlacePicker({ id, end, select, close }: {id: string, end: boolean, select: (id:string) => void, close: () => void}) {
  const name = end ? '选择目的地' : '选择出发点';
  return <Sheet name={name} close={close}>
    <section className="picker">
      <h2>{name}</h2>
      <p className="muted">按导览牌示意定位，请手动选择{end ? '要去' : '所在'}的位置。</p>
      {['园区出入口', ...zones].map((zone, i) => <section key={zone}>
        <h3>{zone}</h3>
        {(i === 0 ? gates : shops.filter(s => s.zone === zone)).map(place =>
          <button key={place.id} aria-pressed={id===place.id} className="pick" onClick={() => select(place.id)}>
            <MapPin size={15}/>{place.name}<ChevronRight size={16}/>
          </button>)}
      </section>)}
    </section>
  </Sheet>
}
