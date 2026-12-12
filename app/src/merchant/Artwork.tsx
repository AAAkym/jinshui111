export function Logo() {
  return (
    <svg aria-hidden viewBox="0 0 44 44" width="40" height="40">
      <rect x="1" y="1" width="42" height="42" rx="13" fill="#ed4e21" />
      <g fill="#fff8ea">
        <path d="M8 33V21l10-6v6l10-6v6l8-5v17zM30 9h4l1 6-5 3z" />
        <circle cx="13.5" cy="11" r="2.7" />
      </g>
      <path d="M12 25h3v4h-3zm6 0h3v4h-3zm6 0h3v4h-3zm6 0h3v4h-3z" fill="#e6491c" />
    </svg>
  );
}

// The brick sheds, stacks and soap tanks of the 1952 plant at dusk.
export function Skyline() {
  return (
    <svg className="skyline" viewBox="0 0 400 165" preserveAspectRatio="xMidYMax slice" aria-hidden>
      <defs>
        <linearGradient id="sun" x2="0%" y2="100%">
          <stop stopColor="#ffb260" />
          <stop offset="1" stopColor="#eb4823" />
        </linearGradient>
        <linearGradient id="brick">
          <stop stopColor="#773421" />
          <stop offset="1" stopColor="#e57238" />
        </linearGradient>
        <pattern id="panes" width="14" height="21" patternUnits="userSpaceOnUse">
          <path d="M1 1h10v15H1z" fill="#ffb968" />
          <path d="M5 0v18M0 6h14" stroke="#942e1b" />
        </pattern>
        <pattern id="masonry" width="10" height="6" patternUnits="userSpaceOnUse">
          <path d="M0 0h10M0 3h10M4 0v3m5 0v3" stroke="#411d18" strokeWidth=".65" opacity=".6" />
        </pattern>
        <g id="tank">
          <path d="M0 0v53h22V0" fill="#793c2a" />
          <path d="M15 0v50h6V0" fill="#d37445" />
          <ellipse rx="11" ry="3" cx="11" fill="#ffbd7f" />
          <path d="M0 4h22M0 16h22M0 27h22M4 3v49" stroke="#362921" fill="none" />
        </g>
      </defs>
      <circle cx="296" cy="91" r="65" fill="url(#sun)" />
      <circle cx="296" cy="91" r="72" fill="none" stroke="#f19b65" opacity=".26" strokeDasharray="1 4" />
      <path d="M251 54h-62m42 5h23m76 12h59m-76-5h43m-263 28h34" stroke="#f6b978" opacity=".6" />
      <g stroke="#201f20" strokeWidth="1.5" fill="none">
        <path d="M299 44q6 0 8 5 1-3 8-5m-39 18q6 0 8 5 1-3 8-5m27-24q3 0 5 3 1-2 5-3" />
      </g>
      <path
        d="M0 118h34V99h27V87h15v12h9V83h20v24h9v-5h37v8h44V86h18V76h9v18h8V82h17v20h67V86h23V75h12v24h16V80h23v12h12v73H0z"
        fill="#56342c"
      />
      <path d="M0 114h35v-8h49v19h22v-13h11v-9h30v26h207V98h15V69h22v32h9v64H0z" fill="#352729" />
      {[0, 1, 2].map((i) => (
        <use key={i} href="#tank" x={109 + i * 23} y={94 + i * 2} />
      ))}
      <path d="M195 120l5-87h10l6 87z" fill="url(#brick)" />
      <path d="M195 120l5-87h10l6 87z" fill="url(#masonry)" />
      <path d="M198 32h14m-14 4h14m-15 22h16" stroke="#241c1a" strokeWidth="2" />
      <path d="M209 119l2-54h5l4 54" fill="#50322d" />
      <path d="M57 143v-29l20-6v11l21-7v18l85-21 28 16v17" fill="#ac502c" />
      <path d="M160 166v-29l74-22 32 14v37z" fill="#381d19" />
      <path d="M222 165v-55l81-20 48 21v55" fill="url(#brick)" />
      <path d="M222 165v-55l81-20 48 21v55" fill="url(#masonry)" />
      <path d="M218 110l85-21 49 21" fill="none" stroke="#ffbb6c" strokeWidth="3" />
      <path d="M217 113l85-21 49 21" fill="none" stroke="#271b1a" strokeWidth="4" />
      <path d="M226 119h120v22H226z" fill="url(#panes)" />
      <path d="M302 93l50 21v52h-50z" fill="#53251b" opacity=".8" />
      <path d="M132 166v-33l46-15 27 14v34z" fill="#271c1a" />
      <path d="M130 133l49-15 28 15m-67 3v22m15-26v27m14-31v35" stroke="#e5784c" strokeWidth="2" fill="none" />
      <path d="M10 165v-30l22-10v11l28-13v12l28-11v11l33-11v40" fill="#82422b" />
      <path d="M10 136l22-11v11l28-13v12l28-11v11l33-11" stroke="#daa478" fill="none" />
      <path d="M13 148h104v15H13z" fill="url(#panes)" />
      <path d="M-10 85q124 76 282 1 63 27 144-25M73 106q95 53 199-16 43 34 138 0" stroke="#17181a" fill="none" />
      <path d="M272 80v91m-8-83h18" stroke="#191917" strokeWidth="2" />
      <path
        d="M-5 165V97q17-12 24 6 14-8 18 10 22-1 19 19 9-4 15 9 20-12 30 12 31-11 41 6h69q18-27 33-11 6-15 24-8 9-12 24-2 10-14 34-2-3-26 20-20 3-25 22-22 6-21 35-12v86z"
        fill="#181c1b"
      />
    </svg>
  );
}
