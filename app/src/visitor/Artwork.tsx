import type { ReactNode } from 'react';

/** Original vector vignette inspired by the oil works' red brick warehouse and soap tanks. */
export function Mill({ id = 'mill' }: { id?: string }) {
  const ink = '#2b3934';
  const brick = '#d45230';
  const cloud = '#fffae7';
  const ref = (part: string) => `url(#${id}-${part})`;
  return <svg aria-hidden="true" className="mill" viewBox="0 0 420 236" fill={ink}>
    <defs>
      <pattern id={id + '-bricks'} width="14" height="7" patternUnits="userSpaceOnUse">
        <path d="M0 0H14M0 3.5H14M7 3.5V7M2 0V3.5" fill="none" stroke="#68291d" strokeOpacity=".47" strokeWidth=".75"/>
      </pattern>
      <pattern id={id + '-steel'} width="5" height="12" patternUnits="userSpaceOnUse">
        <path d="M1 0V12" stroke="#34463c" strokeWidth="1.35" strokeOpacity=".72"/>
      </pattern>
      <pattern id={id + '-dots'} width="3" height="3" patternUnits="userSpaceOnUse">
        <circle cx=".85" cy=".85" r=".75" fill="#653323" fillOpacity=".43"/>
      </pattern>
      <g id={id + '-window'}>
        <rect width="13" height="21" fill={ink} stroke={cloud} strokeWidth="1.4"/>
        <path d="M0 7H13M0 14H13M6.5 0V21" stroke={cloud} strokeWidth="1"/>
      </g>
      <g id={id + '-tree'}>
        <path fill="#465f49" d="M0 0Q-6-19 4-25Q1-35 13-38Q23-42 28-35Q42-36 42-22Q55-15 46 0Z"/>
        <path fill="#789044" d="M0-7Q-8-20 4-25Q1-35 13-38Q23-42 29-35Q19-31 24-22L13-22L11-14L4-16Z"/>
        <path fill={ref('dots')} d="M0 0Q-6-19 4-25Q1-35 13-38Q23-42 28-35Q42-36 42-22Q55-15 46 0Z"/>
        <path stroke="#263a33" strokeWidth="2.3" d="M21 4L20-18M20-6L10-13M20-10L28-22"/>
      </g>
    </defs>
    <circle cx="279" cy="100" r="82" fill="#f76137"/>
    <circle cx="279" cy="100" r="82" fill={ref('dots')} opacity=".37"/>
    <g fill={cloud}>
      <path d="M112 93q15-10 24-7q14-26 39-15q15-30 30-2q12-4 18 9q30-7 55 15z"/>
      <path d="M301 77q18-9 31-9q5-11 17-6q13-29 31-16q13-4 19 12q17-6 26 19z"/>
      <path d="M53 134q30-16 43-10q13-16 24-11q31-26 43 4q15-2 26 17z"/>
    </g>
    <g fill="none" stroke={ink} strokeLinecap="round" strokeLinejoin="round" strokeWidth="2">
      <path d="M123 51q7-3 12 4q3-9 11-9m-39 21q6-3 10 3q3-7 9-7m45-32q7-3 11 2q3-6 10-6"/>
      <path d="M38 165Q146 159 205 109M60 164Q147 163 205 114M124 147v41M116 147l18-4" strokeWidth="1.3"/>
    </g>
    {/* Tapered chimney with external steel hoops, service ladder and type. */}
    <path d="M207 11h20l7 153h-35z" fill={brick} stroke={ink} strokeWidth="1.6"/>
    <path d="M207 11h20l7 153h-35z" fill={ref('bricks')}/>
    <path d="M222 11h5l7 153h-10z" fill="#662c22" opacity=".5"/>
    <path d="M204 11h26v6h-26zM202 107h29v3h-29zM204 54h25v2h-25z"/>
    <path d="M232 16l6 129m-10-129l6 129" stroke={ink}/>
    <path d="M230 16l6 129" stroke={ink} strokeWidth="4" strokeDasharray="1.2,3"/>
    <text x="216" y="30" fontSize="14" fontWeight="900" fill={cloud} textAnchor="middle">
      {'1952'.split('').map((c,i) => <tspan x="216" dy={i ? (i === 2 ? 19 : 14) : 6} key={c}>{c}</tspan>)}
    </text>
    {/* Tanks */}
    {[312, 351, 390].map((x,i) => <g key={x} transform={`translate(${x} ${96 + i * 4})`}>
      <path fill="#f9ca72" stroke={ink} strokeWidth="1.8" d="M0 0q17-15 35 0v88H0z"/>
      <path fill={ref('steel')} d="M12-4h22v89H12z"/>
      <path d="M0 2h35M0 26h35M0 56h35M2-2v-13h30v13m-24-6h24m-13-7v9M0 0v92" fill="none" stroke={ink} strokeWidth="1.4"/>
    </g>)}
    {/* Red brick shop row */}
    <path d="M95 162l55-29l43 17l66-44l58 35l78 17v68H95z" fill={brick} stroke={ink} strokeWidth="2"/>
    <path d="M95 162l55-29l43 17l66-44l58 35l78 17v68H95z" fill={ref('bricks')}/>
    <path d="M299 133l97 24v66h-97z" fill="#722d20" opacity=".68"/>
    <path d="M88 163l61-33l55 17l-10 8l-44-17l-58 30zM178 154l80-52l54 32l90 24v6l-93-23l-51-31l-77 51z"/>
    <path d="M189 154l69-42l43 25m-197 27l46-24l35 13" fill="none" stroke={cloud} strokeWidth="2"/>
    <path d="M194 153h102m-95 5h98m-195 10h87" stroke={ink} strokeWidth="2"/>
    <text x="255" y="147" fill={cloud} textAnchor="middle" fontSize="24" fontFamily="serif" fontWeight="900" letterSpacing="3">郑州</text>
    {[['a',109,174,4],['b',202,166,5],['c',306,173,4]].map(([key,x,y,count]) =>
      Array.from({ length: +count }, (_, i) => <use key={String(key)+i} href={'#'+id+'-window'} x={+x+i*19} y={+y}/>))}
    <path d="M212 219v-24h39v24m5 0v-24h33v24"/>
    <path d="M214 219v-21h34v21m10 0v-21h28v21" fill="#efaa45"/>
    <path d="M229 219v-22m44 22v-22" stroke={ink} strokeWidth="2"/>
    <use href={'#'+id+'-tree'} transform="translate(43 226) scale(.89)"/>
    <use href={'#'+id+'-tree'} transform="translate(72 223) scale(1.35)"/>
    <use href={'#'+id+'-tree'} transform="translate(138 222) scale(.68)"/>
    <use href={'#'+id+'-tree'} transform="translate(298 220) scale(.9)"/>
    <use href={'#'+id+'-tree'} transform="translate(340 226) scale(1.75)"/>
    <path d="M0 235l68-13l70-1l32-7l250 3v23H0z" fill={ink}/>
    <path d="M70 231l150-8h116zM278 232l94-7h48z" fill="#f9ba62"/>
    <g transform="translate(147 185)">
      <path d="M0 33v-35M0 0h19l5 6l-5 6H0z" fill="#f4b948" stroke={ink} strokeWidth="2"/>
      <path d="M5 6h13M14 3l3 3l-3 3" fill="none" stroke={ink} strokeWidth="1.6"/>
    </g>
  </svg>
}

export function Stamp() {
  return <svg aria-hidden="true" width="32" height="32" viewBox="0 0 36 36" fill="currentColor">
    <path d="M2 32V15L14 9v8l10-5.6l.7-8.4h5.6L32 32zM6 22v5h3v-5zm7 0v5h3v-5zm7 0v5h6v-5z" fillRule="evenodd"/>
    <circle cx="8" cy="6" r="4"/>
  </svg>
}

function BentoIcon({ children }: { children: ReactNode }) {
  return <svg aria-hidden="true" viewBox="0 0 64 54" width="52" height="44" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" stroke="#302c25" fill="none">
    <ellipse cx="32" cy="48" rx="20" ry="3.7" fill="#6d441f" opacity=".14" stroke="none"/>
    {children}
  </svg>
}

export const categoryArt = {
  餐饮: <BentoIcon>
    <path d="M38 25L55 6M42 25L59 12"/>
    <path d="M14 24c-3-12 8-16 14-8c4-5 14-6 16 8" fill="#ffc856"/>
    <path d="M22 25v-5m4 6v-7m4 7v-5" strokeWidth="1.7"/>
    <path d="M22 40v6q10 3 20 0v-6" fill="#fff7e6"/>
    <path d="M8 23q3 21 24 21t24-21z" fill="#e65834"/>
    <path d="M8 23h48v5H8z" fill="#fff7e6"/>
    <path d="M22 33q3 4 7 4" stroke="#fff7e6"/>
  </BentoIcon>,
  茶饮: <BentoIcon>
    <path d="M31 16l5-12h13" strokeWidth="3.1"/>
    <path d="M15 18h34l-5 28q-12 3-24 0z" fill="#80b5a1"/>
    <path d="M16 22h31l-1 8H18z" fill="#f6e8bf" stroke="none"/>
    <path d="M19 14q2-9 13-9t13 9" fill="#fff9ed"/>
    <path d="M14 14h36v6H14z" fill="#ffe0a1"/>
    <path d="M22 25l1 9" stroke="#fff"/>
    <circle fill="#332a20" cx="27" cy="40" r="1.2"/><circle fill="#332a20" cx="38" cy="40" r="1.2"/><circle fill="#332a20" cx="32" cy="36" r="1.2"/>
  </BentoIcon>,
  购物: <BentoIcon>
    <path d="M11 18h33l3 29H8zm33 0h6l6 29h-9z" fill="#fabc42"/>
    <path d="M22 22v-9q0-8 7-8t7 8v9m-13 9q6 9 13 0"/>
    <path d="M41 10l6-6m0 9l9-3"/>
    <path d="M11 43l2-22" stroke="#fef0ca"/>
  </BentoIcon>,
  体验: <BentoIcon>
    <path d="M23 18V7h20v11M13 14v-4h5v4" fill="#ffca53"/>
    <rect x="6" y="14" width="52" height="32" rx="6" fill="#98afd6"/>
    <path d="M7 23h49v17H7z" fill="#fef9e8"/>
    <circle cx="32" cy="30" r="13" fill="#fabe49"/>
    <circle cx="32" cy="30" r="8" fill="#334141"/>
    <path d="M29 29q0-3 3-3" stroke="#fff"/>
    <path d="M48 18h4"/>
  </BentoIcon>,
  优惠: <BentoIcon>
    <g transform="rotate(-14 32 26)">
      <path d="M6 12h51v10q-9 5 0 10v10H6V32q9-5 0-10Z" fill="#f87e5f"/>
      <path d="M41 13v27" strokeDasharray="3,4"/>
      <path d="M20 20l10 14m0-14L20 34M21 28h8m-4 1v7" stroke="#fff9e3" strokeWidth="3"/>
    </g>
  </BentoIcon>
}

/** Stylized shop illustrations are used only when a field photo is unavailable. */
export function Shopfront({ name, color, category }: { name: string, color: string, category: string }) {
  const letters = name.split('·')[0].slice(0, 11);
  const awning = category === '餐饮' || category === '茶饮';
  return <svg className="front" viewBox="0 0 220 160" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
    <rect width="220" height="160" fill="#efa36a"/>
    <rect width="220" height="160" fill={color} opacity=".35"/>
    <rect width="220" height="160" fill="#fff4d9" opacity=".26"/>
    <path fill="#543424" opacity=".12" d="M0 0h220v13H122L63 62H0zm58 160L204 5h16v155Z"/>
    <rect x="38" y="52" width="144" height="96" fill="#653e2c"/>
    {[45, 91, 135].map(x => <g key={x} fill="#ffda8e">
      <rect x={x} y="57" width="39" height="80"/>
      <path d={`M${x} 94h39v37h-39Z`} fill="#df8947"/>
      <path d={`M${x} 80h39M${x+17} 61v73`} stroke="#714630" strokeWidth="3"/>
      <path d={`M${x} 78l20-20h15L${x} 95`} fill="white" opacity=".25"/>
    </g>)}
    <rect x="34" y="23" width="152" height="31" fill={color} stroke="#513825" strokeWidth="2"/>
    <text x="110" y="45" fontFamily="serif" textAnchor="middle" fill="white" fontWeight="900" fontSize={Math.min(18,123 / letters.length)}>{letters}</text>
    {awning ? Array.from({length:10}, (_, i) => <path key={i} d={`M${34+15.2*i} 56h15.2l${(i-4)*2} 18q-8.6 8-17.2 0Z`} fill={i % 2 ? '#fff5d5' : color} />)
    : <path d="M28 55h164v6H28z" fill="#473931"/>}
    <path d="M0 143h220v17H0z" fill="#766249"/>
    <path d="M103 143h36v6h-36zM97 150h48v6H97z" fill="#cfaf82"/>
    {[36,187].map(x => <g key={x}>
      <path d={`M${x-11} 121h22l-4 23h-14z`} fill="#884128"/>
      <path d={`M${x} 123q-24 0-18-26q15 1 18 20q-10-34 3-35q6 17 1 33q10-22 17-13q0 19-21 21`} fill="#415937"/>
    </g>)}
  </svg>
}
