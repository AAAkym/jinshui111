import { shops } from './catalog.ts';

type Point = [number, number];
export const gates = [
  { id:'south', name:'南门', x:1420, y:872 },
  { id:'west1', name:'西一门', x:829, y:650 },
  { id:'west2', name:'西二门', x:758, y:516 },
  { id:'west3', name:'西三门', x:768, y:207 },
  { id:'north', name:'北门', x:1218, y:207 },
  { id:'east1', name:'东一门', x:1600, y:488 },
  { id:'east2', name:'东二门', x:1597, y:334 },
];

// Trace the pedestrian corridors on the photographed sign. Shared vertices are
// actual junctions. A path that merely passes over an unrelated segment cannot turn.
const streets: [string, Point[]][] = [
  ['中一路', [[758,516],[820,516],[960,516],[1100,516],[1220,516],[1320,516],[1465,516],[1600,516]]],
  ['西侧步行街', [[768,207],[810,207],[810,262],[820,358],[820,455],[820,516]]],
  ['仰韶路', [[810,207],[1080,207],[1218,207],[1430,207],[1597,207]]],
  ['北侧横街', [[810,262],[960,262],[1080,262]]],
  ['上国北街', [[820,358],[960,358],[1080,358]]],
  ['上国里巷', [[820,455],[960,455]]],
  ['爱情大街', [[960,358],[960,455],[960,516],[960,590]]],
  ['天工广场西侧', [[1080,207],[1080,262],[1080,358],[1100,516]]],
  ['南北主街', [[1218,207],[1218,334],[1218,439],[1220,516],[1220,648],[1220,696],[1220,771]]],
  ['崇山北街', [[1218,334],[1400,334],[1597,334]]],
  ['音乐市集通道', [[1400,334],[1400,439]]],
  ['崇山南街', [[1218,439],[1400,439],[1600,439]]],
  ['东门步道', [[1597,207],[1597,334],[1600,439],[1600,488],[1600,516],[1600,569],[1600,648],[1600,757]]],
  ['风祖北街', [[1220,516],[1235,569],[1320,569],[1465,569],[1600,569]]],
  ['市集通道', [[1320,516],[1320,569],[1320,648]]],
  ['市集东口', [[1465,516],[1465,569]]],
  ['风祖南街', [[1220,648],[1320,648],[1395,648],[1600,648]]],
  ['朱雀市集', [[1220,696],[1300,696],[1395,648]]],
  ['南门步道', [[1395,648],[1407,806],[1420,872]]],
  ['南门东巷', [[1407,806],[1546,770],[1600,757]]],
  ['顺河南街', [[1220,771],[1300,810],[1407,806]]],
  ['停车场北侧', [[829,650],[900,638],[960,590],[1100,590],[1100,696],[1220,696]]],
  ['顺河西巷', [[758,516],[829,650]]],
  ['顺河里巷', [[1100,516],[1100,590]]],
];
export const roads = streets.map(([,points])=>points);
const places = [...gates,...shops];
export function originForQuestion(question:string, fallback:string) {
  const text=question.replace(/\s/g,'').toLowerCase();
  const at=places.find(p=>['从','我在','起点是'].some(prefix=>text.includes(prefix+p.name.replace(/\s/g,'').toLowerCase())));
  return at ?? gates.find(g=>text.includes(g.name)) ?? places.find(p=>p.id===fallback) ?? gates[0];
}
const key = (p:Point)=>p.join(',');
const positions = new Map<string,Point>();
const adj = new Map<string, Map<string,{street:string, length:number}>>();
const distance = (a:Point,b:Point)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
function connect(a:Point,b:Point,street:string) {
  if (key(a)===key(b)) return;
  for(const [p,q] of [[a,b],[b,a]]) {
    positions.set(key(p),p);
    if (!adj.has(key(p))) adj.set(key(p),new Map());
    adj.get(key(p))!.set(key(q),{street,length:distance(p,q)});
  }
}
const segments = streets.flatMap(([street,pts])=>pts.slice(1).map((b,i)=>({a:pts[i],b,street,doors:[] as Point[]})));
for(const {x,y} of shops) {
  const door:Point=[x,y];
  const [nearest] = segments.map(segment=>{
    const {a,b}=segment, dx=b[0]-a[0], dy=b[1]-a[1];
    const t=Math.max(0,Math.min(1, ((x-a[0])*dx+(y-a[1])*dy)/(dx*dx+dy*dy)));
    const p:Point=[a[0]+t*dx,a[1]+t*dy];
    return {segment,p,d:distance(p,door)};
  }).sort((a,b)=>a.d-b.d);
  nearest.segment.doors.push(nearest.p);
  if (nearest.d>0) connect(door,nearest.p,'店前小径');
}
for(const {a,b,street,doors} of segments) {
  const path=[a,...doors.sort((p,q)=>distance(p,a)-distance(q,a)),b];
  path.slice(1).forEach((p,i)=>connect(path[i],p,street));
}

function node(id:string) {
  const place=places.find(p=>p.id===id);
  if (!place) throw new Error('请选择园内起点或终点');
  return key([place.x,place.y]);
}
const metersPerUnit=0.41; // schematic scale from the approximate extent of the core park
export function route(fromId:string,toId:string) {
  const from=node(fromId), to=node(toId);
  const remaining=new Set(adj.keys()), costs=new Map([[from,0]]), prev=new Map<string,string>();
  const cost=(v:string)=>costs.get(v)??Infinity;
  while(remaining.size) {
    let best='';
    for(const v of remaining) if (cost(v)<cost(best)) best=v;
    if (!best || best===to) break;
    remaining.delete(best);
    for(const [next,edge] of adj.get(best)!) {
      const d=cost(best)+edge.length;
      if (d<cost(next)) { costs.set(next,d); prev.set(next,best); }
    }
  }
  if (!costs.has(to)) throw new Error('这段步道暂未连通');
  const path=[to];
  while(path[0]!==from) path.unshift(prev.get(path[0])!);
  const points=[positions.get(from)!], streets:string[]=[];
  for(let i=1;i<path.length;i++) {
    const a=positions.get(path[i-1])!, b=positions.get(path[i])!, last=points[points.length-2];
    const street=adj.get(path[i-1])!.get(path[i])!.street;
    if (last && streets[streets.length-1]===street && Math.abs((a[0]-last[0])*(b[1]-a[1])-(a[1]-last[1])*(b[0]-a[0]))<1e-6) {
      points[points.length-1]=b;
    } else {
      streets.push(street);
      points.push(b);
    }
  }
  const meters=Math.round(cost(to)*metersPerUnit);
  const steps=streets.map((street,i)=>{
    const a=points[i], b=points[i+1];
    const direction=['东','东南','南','西南','西','西北','北','东北'][(8+Math.round(Math.atan2(b[1]-a[1], b[0]-a[0])*4/Math.PI))%8];
    return '沿'+street+'向'+direction+'走约 '+Math.max(1,Math.round(distance(a,b)*metersPerUnit))+' 米';
  });
  return {points,meters,minutes:Math.ceil(meters/68),steps};
}
