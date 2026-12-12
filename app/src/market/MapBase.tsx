import { memo } from 'react';
import { roads } from './navigation';

// Hand traced from the field guide. Labels and small facades are illustrative;
// the walking strokes use the exact same lines as the route solver.
const precincts = [
  ['上国区', '#e9baa4', 'M765 210Q775 201 835 201H1168L1198 248V502H783L758 375Z', 861,402],
  ['崇山区', '#d4dca3', 'M1217 215L1571 218Q1592 220 1593 251V499H1231Z',1496,384],
  ['顺河区', '#efc4ad', 'M784 528H1205L1222 705L1348 802L1192 908L1010 886L914 795Z',1052,699],
  ['风祖区', '#a0cfbd', 'M1239 527H1596L1608 754L1481 808L1350 826L1240 712Z',1465,723],
] as const;

// Roof footprints in guide pixels, packed in north-to-south rows.
const buildings = [
  [790,219,113,31],[909,218,115,30],[1030,219,118,26],[1100,262,57,69],
  [794,275,68,44],[869,277,81,49],[970,278,68,49],[1047,275,32,52],
  [803,364,62,34],[897,364,51,23],[980,374,76,58],[1071,366,67,61],
  [825,465,120,30],[995,453,127,37],[1152,447,44,39],
  [1244,224,46,94],[1306,235,65,79],[1399,228,75,73],[1494,237,61,78],
  [1255,362,60,53],[1324,359,81,55],[1436,355,95,48],[1542,356,40,58],
  [1268,460,94,34],[1386,451,64,40],[1471,451,86,41],
  [837,548,105,56],[973,553,98,32],[1089,548,61,70],[1162,552,33,81],
  [1101,635,80,36],[939,695,51,60],[1007,740,122,76],[1158,719,49,61],
  [1253,548,99,29],[1370,545,58,31],[1447,546,111,39],
  [1268,596,66,42],[1372,596,41,36],[1423,593,58,38],[1498,597,81,38],
  [1304,663,103,44],[1447,672,84,42],[1541,663,40,55],[1352,732,44,49],
];

const trees = [
  [747,312,8],[750,339,6],[772,456,11],[863,340,7],[1183,266,12],[1180,296,7],
  [1374,217,12],[1351,219,7],[1456,328,7],[1566,384,9],[1410,419,6],[1167,390,7],
  [837,633,11],[857,654,9],[891,709,7],[926,744,13],[969,795,11],[996,821,9],
  [1076,862,11],[1099,866,8],[1117,860,11],[1141,855,8],[1149,758,7],[1204,780,7],
  [1177,851,8],[1207,831,11],[1224,815,6],[1291,777,8],[1310,766,10],
  [1597,694,6],[1596,716,9],[1613,552,7],[1557,482,8],[1271,610,8],[1300,650,10],
];

function Tank({x,y}: {x:number;y:number}) {
  return <g transform={`translate(${x} ${y})`}>
    <path d="M-11-20h22V0q-11 10-22 0z" fill="#b57843" stroke="#7d5229" strokeWidth="1.5"/>
    <path d="M-7-17V0m4-16V1" stroke="#f6ca73" strokeWidth="2"/>
    <ellipse cx="0" cy="-20" rx="11" ry="5" fill="#ffd98e" stroke="#7d5229" strokeWidth="1.6"/>
  </g>
}

export const MapBase = memo(function MapBase() {
  return <g fontFamily="sans-serif" textAnchor="middle" strokeLinejoin="round" fill="#785b40">
    <defs>
      <pattern id="guide-stones" width="13" height="13" patternUnits="userSpaceOnUse">
        <path fill="none" stroke="#b4aa8e" strokeOpacity=".17" strokeWidth="1" d="M0 0h13v13"/>
      </pattern>
    </defs>
    <path fill="#efeadd" d="M420-100H1970V1250H420z"/>
    <path fill="url(#guide-stones)" d="M420-100H1970V1250H420z"/>
    <g fill="none" stroke="#fffcf4" strokeWidth="35">
      <path d="M701 147L732 472L887 817L976 995M725 176H1645V784L1128 1004M976 995L1650 788"/>
    </g>
    {precincts.map(([name,color,shape]) => <path d={shape} fill={color} fillOpacity=".49" stroke={color} strokeWidth="2.4" key={name}/>)}
    {buildings.map(([x,y,w,h],i) => <g transform={`translate(${x} ${y})`} key={x+'-'+y}>
      <rect x="4" y="6" width={w} height={h} rx="5" fill="#774321" opacity=".13"/>
      <rect width={w} height={h} rx="4" fill="#c99370" stroke="#b57854" strokeWidth="1.2"/>
      <path d={`M1 1H${w-1}V${h*.48}H1Z`} fill={i%3===0 ? '#f3c69c' : '#e4b893'}/>
      <path d={`M2 ${h*.49}h${w-4}`} stroke="#ffefcf" strokeWidth="1.8" opacity=".8"/>
      <path d={`M4 ${h-4}h${w-8}`} stroke="#805b44" strokeWidth="4" strokeDasharray="6 4" opacity=".5"/>
    </g>)}
    {trees.map(([x,y,r]) => <g key={x+'-'+y}>
      <circle cx={x+3} cy={y+4} r={r} fill="#334d22" opacity=".14"/>
      <circle cx={x} cy={y} r={r} fill="#759159"/>
      <circle cx={x-2} cy={y-3} r={r*.77} fill="#9fb66c"/>
    </g>)}
    <g fill="none" strokeLinecap="round">
      {([['#c8b998',23],['#fffdf3',20],['#d9c8a6',1.3]] as const).map(([color,sw],i) =>
        <g key={color} stroke={color} strokeWidth={sw} strokeDasharray={i===2 ? '7 6' : undefined}>
          {roads.map((pts,j) => <polyline key={j} points={pts.map(p=>p.join(',')).join(' ')}/>)}
        </g>)}
    </g>
    {/* Landmarks along the central promenade and northern market. */}
    {[0,1,2,3].map(i => <Tank x={1012+i*23} y={486} key={i}/>)}
    <g transform="translate(1158 454)">
      <path d="M-12 26V7q22-39 44 0v19Z" fill="#d99767" stroke="#a76b4b" strokeWidth="2"/>
      <path d="M-12 7h44M-9 4q19-30 38 0M-2 4q12-19 24 0" fill="none" stroke="#a76b4b" strokeWidth="2"/>
      <path d="M-10 25q20-32 40 0Z" fill="#8c593f"/>
    </g>
    <g transform="translate(1284 395)">
      <path d="M-28-13H28v27h-56Z" fill="#b45237"/>
      <text y="8" fill="white" fontSize="21" fontWeight="900">郑州</text>
    </g>
    <g transform="translate(1122 357)">
      <path d="M-10 51L-5-33H5L10 51Z" fill="#bf5939" stroke="#925138" strokeWidth="1.5"/>
      <path d="M-6-30H6M-6-21H6M-8 17H8" stroke="#fae2b6" strokeWidth="5"/>
    </g>
    <g transform="translate(1324 736) rotate(-23)">
      <rect x="-42" y="0" width="86" height="26" fill="#9b4c39"/>
      {Array.from({length:8},(_,i)=><path key={i} d={`M${-42+i*11} 0h11l4-17h-11z`} fill={i%2===0?'#c45a3a':'#fff7d5'}/>)}
      <text y="18" fontSize="15" fontWeight="750" fill="#fff8df">朱雀市集</text>
    </g>
    <g className="street-labels" fill="#756747" fontSize="15" fontWeight="650" stroke="#fff8e8" strokeWidth="5" paintOrder="stroke">
      <text x="1050" y="510">储皂罐</text>
      <text x="1169" y="499">穹庐</text>
      <text x="1082" y="197">仰 韶 路</text>
      <text x="824" y="722" transform="rotate(66 824 722)" letterSpacing="6">京沙快速路</text>
      <text x="1420" y="893" transform="rotate(-18 1420 893)" letterSpacing="9">黄河路</text>
      <text x="1110" y="520" letterSpacing="5">中一路</text>
      <text x="1320" y="338" letterSpacing="3">崇山北街</text>
      <text x="1440" y="653" letterSpacing="3">风祖南街</text>
    </g>
    {precincts.map(([name,,,x,y],i) =>
      <text x={x} y={y} key={name} fontSize="31" fontWeight="850" letterSpacing="1"
        fill={['#813d2b','#545425','#804037','#195749'][i]} stroke="#fff6e7" strokeWidth="8" paintOrder="stroke">{name}</text>)}
  </g>;
});
