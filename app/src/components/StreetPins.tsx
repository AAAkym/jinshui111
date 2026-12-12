import * as THREE from 'three';
import { shops, type Shop } from '../market/catalog';
import type { MarketFront } from '../scene/marketPlacement';

interface Pin { shop: Shop; x: number; y: number; centre: number; top: number; width: number; text: string }

// Project the actual 3D sign positions. Stagger labels in dense stretches of the same block.
export function locatePins(fronts: Map<string, MarketFront>, camera: THREE.Camera, w: number, h: number) {
  const placed: Pin[] = [];
  for (const [i, shop] of shops.entries()) {
    const anchor = fronts.get(shop.id)!.object.localToWorld(new THREE.Vector3(0, 4.8, 1.95)).project(camera);
    const x = (1 + anchor.x) * w / 2, y = (1 - anchor.y) * h / 2;
    const compact = w < 800 || h < 540;
    const text = compact ? String(i + 1) : shop.name + (shop.wait >= 12 ? ' · ' + shop.wait + '分' : '');
    const width = compact ? 25 : Math.ceil(Array.from(text).reduce((a, c) => a + (c.charCodeAt(0) > 255 ? 12 : 8), 18));
    const centre = Math.max(8 + width / 2, Math.min(w - width / 2 - 8, x));
    const offsets = [-26, 26, -56, 56, -86, 86, -116, 116, -146, 146];
    const dy = offsets.find(offset => {
      const py = y + offset;
      return py > 94 && py < h - 113 && placed.every(p =>
        Math.abs(p.centre - centre) > (p.width + width) / 2 + 3 || Math.abs(p.top - py) > 26);
    });
    placed.push({ shop, x, y, width, text, centre, top: y + (dy ?? -26) });
  }
  return placed;
}

export function StreetPins({ pins, select }: { pins: Pin[]; select: (id: string) => void }) {
  return <div className="pointer-events-none absolute inset-0 z-10" role="group" aria-label="三维地图选店">
    <svg width="100%" height="100%">
      {pins.map(p => <g key={p.shop.id}>
        <line x1={p.x} y1={p.y} x2={p.centre} y2={p.top} stroke="white" strokeWidth="1.4" />
        <circle cx={p.x} cy={p.y} r="4" stroke="white" strokeWidth="2" fill={p.shop.color} />
      </g>)}
    </svg>
    {pins.map(p => <button key={p.shop.id} type="button" aria-label={'查看' + p.shop.name} title={p.shop.name}
      className={'pointer-events-auto absolute h-6 -translate-x-1/2 -translate-y-1/2 cursor-pointer rounded-xl border border-white/60 text-[11px] font-bold text-white shadow-lg hover:z-20 hover:scale-110 hover:bg-amber-300 hover:text-slate-950 ' +
        (p.shop.wait >= 12 ? 'bg-orange-700' : 'bg-slate-950/90')}
      style={{ left: p.centre, top: p.top, width: p.width }} onClick={() => select(p.shop.id)}>
      {p.text}
    </button>)}
  </div>;
}
