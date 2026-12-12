import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDownUp, Camera, Check, ChevronDown, ChevronLeft, Coffee, Crosshair,
  Footprints, Maximize, Minus, Navigation, Plus, ShoppingBag, Utensils, X,
} from 'lucide-react';
import { shops } from '../market/catalog';
import { gates, route } from '../market/navigation';
import { MapBase } from '../market/MapBase';
import { Cover, label, places, PlacePicker } from './ui';

type Point = [number, number];
type MapProps = {
  from: string;
  to: string;
  change: (from: string, to: string) => void;
  open: (shopId: string) => void;
};

const icons = { '餐饮': Utensils, '茶饮': Coffee, '购物': ShoppingBag, '体验': Camera };
const d = (a: Point, b: Point) => Math.hypot(a[0]-b[0],a[1]-b[1]);
const mid = (a: Point, b: Point): Point => [(a[0]+b[0])/2, (a[1]+b[1])/2];
const place = (id: string) => places.find(p => p.id === id)!;
const pos = (id: string): Point => [place(id).x, place(id).y];
const focus = (points: Point[], width: number, height: number) => {
  const xs = points.map(p => p[0]), ys = points.map(p => p[1]);
  const minX = Math.min(...xs), maxX = Math.max(...xs), minY = Math.min(...ys), maxY = Math.max(...ys);
  return {
    x: (minX+maxX)/2, y: (minY+maxY)/2,
    k: Math.min(1.7, (width - 110)/Math.max(50, maxX-minX), (height - 110)/Math.max(50, maxY-minY))
  };
};

function MapPanel({from, to, change, points, step, filter, setFilter}: Omit<MapProps, 'open'> & {
  points: Point[], step: number, filter:string, setFilter:(filter:string) => void
}) {
  const frame = useRef<HTMLDivElement>(null);
  const [{ w, h }, resize] = useState({ w: 380, h: 390 });
  const [pan, setPan] = useState({ x: 1200, y: 565, k: 0.36 });
  const fingers = useRef(new Map<number, Point>());

  const compact = !to && h < 405;
  const min = Math.min((w-16) / 1000, (h-(compact ? 86 : 54)) / 870);
  const pinSize = compact ? 20 : 26;
  const fitRoute = () => {
    const selected = points.length ? points : [pos(from), ...(to ? [pos(to)] : [])];
    const segment = step >= 0 ? selected.slice(Math.min(step,selected.length-1),step+2) : selected;
    if (!to) setPan({x: 1200, y: 550, k: min});
    else setPan(focus(segment,w,h));
  };
  useEffect(() => {
    const ob = new ResizeObserver(([entry]) => {
      const {width, height} = entry.contentRect;
      if (width > 120 && height > 120) resize({w: width, h: height});
    });
    ob.observe(frame.current!);
    return () => ob.disconnect();
  }, []);
  useEffect(fitRoute,[from,to,step,w,h]);
  function move(dx: number, dy: number, factor: number, cx=w/2, cy=h/2) {
    setPan(old => {
      const k = Math.min(3, Math.max(min*.88, old.k*factor));
      return {
        k, x: Math.max(700,Math.min(1700,old.x + (cx-w/2)*(1/old.k-1/k)-dx/k)),
        y: Math.max(130,Math.min(1000,old.y + (cy-h/2)*(1/old.k-1/k)-dy/k)),
      };
    });
  }
  useEffect(() => {
    const div = frame.current!;
    const wheel = (e: WheelEvent) => {
      e.preventDefault();
      const rect = div.getBoundingClientRect();
      move(0,0,Math.exp(-e.deltaY*.002), e.clientX-rect.left,e.clientY-rect.top);
    };
    div.addEventListener('wheel',wheel,{passive:false});
    return () => div.removeEventListener('wheel',wheel);
  },[w,h]);

  const {x,y,k} = pan;
  const pointStyle = ([px,py]: Point) => ({ left: w/2+(px-x)*k,top:h/2+(py-y)*k });
  const poly = points.map(point => point.join(',')).join(' ');
  const line = points.slice(step,step+2).map(point => point.join(',')).join(' ');
  const visible = shops.filter(s => (!filter || s.category === filter) && s.id!==from);
  // Keep nearby shop doors independently tappable at the small overview scale.
  // Offset the pin, never the actual route coordinates.
  const pins = useMemo(() => {
    const occupied = [pos(from),...gates.map(g => pos(g.id))];
    return visible.map(s => {
      const door = pos(s.id);
      let pin = door;
      for (let i=0; i<97; i++) {
        const r = Math.ceil(i/12)*7/k;
        const target:Point = [s.x+Math.cos(i*Math.PI/6)*r,s.y+Math.sin(i*Math.PI/6)*r];
        if (occupied.every(p => d(p,target)*k>=pinSize+2)) { pin = target; break; }
      }
      occupied.push(pin);
      return {s,door,pin};
    });
  },[k,filter,from,pinSize]);
  const gateStyle = (id:string) => {
    const [px,py] = pos(id);
    const offset = id==='west1' || id==='south' ? -18 : compact ? 9 : 21;
    const marker = pointStyle([px, py-offset/k]);
    if (k <= min * 1.1) marker.left = Math.min(w - 22, Math.max(22, marker.left));
    return marker;
  };
  return <div className={'map-pane'+(compact ? ' compact-map' : '')}>
    <div className="map-frame" ref={frame}
      onPointerDown={e => {
        if ((e.target as HTMLElement).closest('button')) return;
        e.currentTarget.setPointerCapture(e.pointerId);
        fingers.current.set(e.pointerId,[e.clientX,e.clientY]);
      }}
      onLostPointerCapture={e => fingers.current.delete(e.pointerId)}
      onPointerMove={e => {
        const pointers = fingers.current;
        if (!pointers.has(e.pointerId)) return;
        const [a,b] = [...pointers.values()];
        pointers.set(e.pointerId,[e.clientX,e.clientY]);
        const [c,dst] = [...pointers.values()];
        if (b && dst) {
          const before = mid(a,b), after = mid(c,dst);
          const rect = e.currentTarget.getBoundingClientRect();
          move(after[0]-before[0], after[1]-before[1], d(c,dst)/Math.max(1,d(a,b)), before[0]-rect.left, before[1]-rect.top);
        } else move(c[0]-a[0], c[1]-a[1], 1);
      }}>
      <svg className={'paper-map'+(k<0.52?' small-map':'')} width={1000*k} height={870*k} viewBox="700 130 1000 870" style={pointStyle([700,130])} aria-label="园区二维示意图">
        <MapBase/>
        {!to && pins.map(({s,door,pin}) => <line key={s.id} x1={door[0]} y1={door[1]} x2={pin[0]} y2={pin[1]} stroke="#624e37" strokeWidth={1.4/k}/>)}
        {poly && <g fill="none" strokeLinecap="round" strokeLinejoin="round">
          <polyline stroke="white" strokeWidth={9/k} points={poly}/>
          <polyline stroke={step<0 ? '#e35327' : '#cf915d'} strokeWidth={5.25/k} points={poly}/>
          {step>=0 && <polyline stroke="#e74411" strokeWidth={6/k} points={line}/>}
          <polyline stroke="white" strokeOpacity=".8" strokeDasharray={`${1/k} ${9/k}`} strokeWidth={2/k} points={poly}/>
        </g>}
      </svg>
      {!to && pins.map(({s,pin}) => {
        const Icon = icons[s.category as keyof typeof icons] ?? ShoppingBag;
        return <button key={s.id} className="place-pin" data-type={s.category} title={s.name} aria-label={'去'+s.name}
          style={pointStyle(pin)} onClick={() => change(from,s.id)}>
          <Icon size={compact ? 11 : 14}/>{k>1.15 && <span>{s.name}</span>}
        </button>;
      })}
      {!to && gates.filter(g => g.id!==from).map(g =>
        <button key={g.id} style={gateStyle(g.id)} onClick={() => change(from,g.id)} className="gate-label">{g.name}</button>)}
      {(to !== from) && <span className="here" style={pointStyle(pos(from))}><b>起</b><span>{label(from)}</span></span>}
      {to && <span className="here dest" style={pointStyle(pos(to))}><b>终</b><span>{label(to)}</span></span>}
      {step>=0 && points[step] && <i style={pointStyle(points[step])} className="walker"/>}
    </div>
    <div className="map-buttons">
      <button aria-label="放大" onClick={() => move(0,0,1.46)}><Plus size={18}/></button>
      <button aria-label="缩小" onClick={() => move(0,0,1/1.46)}><Minus size={18}/></button>
      <button aria-label="查看全图" onClick={() => setPan({x:1200,y:550,k:min})}><Maximize size={16}/></button>
      <button aria-label="回到路线" onClick={fitRoute}><Crosshair size={17}/></button>
    </div>
    {!to && <div className="map-filter">{Object.entries(icons).map(([key,Icon]) =>
      <button key={key} data-type={key} aria-pressed={filter===key} onClick={() => setFilter(filter === key ? '' : key)}><Icon size={13}/>{key}</button>
    )}</div>}
    <div className="scale" aria-hidden="true"><span style={{width:(k < 0.75 ? 50 : k < 2 ? 20 : 5)*k/.41}}/>{k < 0.75 ? 50 : k < 2 ? 20 : 5} 米</div>
    <div className="north">N<Navigation fill="currentColor" size={16}/></div>
  </div>
}

export function Walk({ from, to, change, open }: MapProps) {
  const plan = useMemo(() => to ? route(from,to) : null, [from,to]);
  const [filter, setFilter] = useState('');
  const nearby = useMemo(() => shops.filter(s=>s.id!==from && (!filter || s.category===filter)).map(s=>({s,plan:route(from,s.id)})).sort((a,b)=>a.plan.meters-b.plan.meters),[from,filter]);
  const [step, setStep] = useState(-1);
  const [choosing, setChoosing] = useState<null | 'from' | 'to'>(null);
  const shop = shops.find(s => s.id === to);
  const go = (a:string,b:string) => { setStep(-1); setChoosing(null); change(a,b); };
  const arrived = plan && (step>=plan.steps.length || !plan.steps.length);
  return <main className="walk">
    <div className="itinerary">
      <button onClick={() => setChoosing('from')}><b>从</b><span>{label(from)}</span><ChevronDown size={14}/></button>
      <button aria-label="交换起终点" disabled={!to} onClick={() => go(to,from)}><ArrowDownUp style={{transform:'rotate(90deg)'}} size={17}/></button>
      <button onClick={() => setChoosing('to')}><b>到</b><span>{to ? label(to) : '选择目的地'}</span><ChevronDown size={14}/></button>
    </div>
    <MapPanel from={from} to={to} change={go} points={plan?.points ?? []} step={step} filter={filter} setFilter={setFilter}/>
    <section className="trip" key={to}>
      {plan ? <>
        <div className="trip-header">
          <h2><Footprints size={21}/>{arrived ? '已到达' : `步行约 ${plan.minutes} 分钟`} <small>{plan.meters} 米</small></h2>
          <button className="round" aria-label="结束导航" onClick={() => go(from,'')}><X size={20}/></button>
        </div>
        {(to==='puzzle' || from==='puzzle') && <p className="caption">酷拼工坊位置待核，路线仅作示意</p>}
        {step<0 && !arrived ? <ol className="steps">{plan.steps.map((msg,i) =>
          <li key={i}><button onClick={() => setStep(i)}><span>{i+1}</span>{msg}</button></li>)}</ol>
          : <p className="leg">{arrived ? label(to) : <><b>{step+1}/{plan.steps.length}</b>{plan.steps[step]}</>}</p>}
        <div className="row-actions">
          {step>=0 && <button className="plain" onClick={() => setStep(step-1)}><ChevronLeft size={16}/>{step === 0 ? '概览':'上一步'}</button>}
          {shop && (step<0 || arrived) && <button className="plain" onClick={() => open(to)}>看店铺</button>}
          {arrived
            ? <button className="solid" onClick={() => go(to,'')}><Check size={17}/>设为新起点</button>
            : <button className="solid" onClick={() => setStep(step+1)}><Navigation size={16}/>{step<0 ? '分步导航' : step + 1 === plan.steps.length ? '确认到达':'下一步'}</button>}
        </div>
      </> : <>
        <h3>从{label(from)}出发，先逛附近{filter}</h3>
        <div key={filter} className="quick">
          {nearby.map(({s,plan}) => <button key={s.id} onClick={() => go(from,s.id)}>
            <span><Cover shop={s}/></span>
            <span><b>{s.name}</b><small>步行 {plan.minutes} 分钟 · {plan.meters} 米</small></span>
          </button>)}
        </div>
      </>}
      <p className="caption">按现场导览牌绘制 · 手动定位与步行估算，请以现场为准</p>
    </section>
    {choosing && <PlacePicker end={choosing === 'to'} id={choosing==='from' ? from : to}
      close={() => setChoosing(null)} select={id => choosing==='from' ? go(id,to) : go(from,id)}/>}
  </main>
}
