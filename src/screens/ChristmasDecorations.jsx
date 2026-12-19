// Each side is one non-interactive scene. The Gold Pack lives outside it.
function Tree({ x, y, size, color }) {
  return (
    <g className="snowy-tree" transform={`translate(${x} ${y}) scale(${size})`}>
      <rect x="-9" y="-40" width="18" height="40" rx="4" fill="#91452a" />
      {[1, 0.78, 0.56].map((scale, i) => (
        <g key={i} transform={`translate(0 ${-24 - i * 48}) scale(${scale})`}>
          <path d="M0 -130 Q-23 -69 -60 -12 Q-68 0 -49 2 Q0 14 49 2 Q68 0 60 -12 Q23 -69 0 -130" fill={color} stroke="#075547" strokeWidth="4" />
          <path d="M0 -125 Q24 -65 60 -10 Q60 5 0 6Z" fill="#003e4b" opacity=".18" />
          <path d="M-60 -12 Q-40 -5 -31 -13 Q-13 2 3 -9 Q23 1 35 -12 Q50 -5 60 -12 Q70 4 49 5 Q0 18 -49 5 Q-70 4 -60 -12" fill="#faffff" stroke="#c3e6f4" strokeWidth="2" />
          <path d="M-40 -39 Q0 -9 40 -39" stroke="#ffda60" fill="none" strokeWidth="3" />
          {[-32, 0, 32].map((cx, k) => (
            <circle key={cx} cx={cx} cy={cx ? -32 : -22} r="7" fill={['#ff4556', '#fff5aa', '#79dfff'][(i+k)%3]} stroke="#fffcdf" strokeWidth="2" />
          ))}
        </g>
      ))}
      <path d="M0 -216 L6 -203 21 -201 10 -190 13 -175 0 -182 -13 -175 -10 -190 -21 -201 -6 -203Z" fill="#ffda47" stroke="#ef981a" strokeWidth="3" strokeLinejoin="round" />
    </g>
  );
}

function Present({ x, y, size, paper, ribbon }) {
  return (
    <g className="wrapped-present" transform={`translate(${x} ${y}) scale(${size})`}>
      <rect x="-30" y="-46" width="60" height="46" rx="5" fill={paper} />
      <path d="M-30 -37H30V-29H-30ZM18 -35H30V-5Q30 0 25 0H18Z" fill="#37052f" opacity=".18" />
      <rect x="-34" y="-51" width="68" height="15" rx="4" fill={paper} />
      <path d="M0 -50 C-45 -53 -19 -86 0 -50 C19 -86 45 -53 0 -50" fill="none" stroke={ribbon} strokeWidth="7" />
      <path d="M-6 -52H6V0H-6Z" fill={ribbon} />
    </g>
  );
}

function Grove() {
  return (
    <svg viewBox="0 0 400 430" focusable="false">
      <ellipse cx="200" cy="358" rx="197" ry="39" fill="#e4f3fb" />
      <ellipse cx="200" cy="350" rx="184" ry="32" fill="#f8fdff" />
      <Tree x={109} y={320} size={1.13} color="#179a79" />
      <Tree x={291} y={320} size={1.13} color="#179a79" />
      <Tree x={200} y={352} size={1.57} color="#09805c" />
      <Tree x={63} y={365} size={0.84} color="#1aaa70" />
      <Tree x={337} y={365} size={0.84} color="#1aaa70" />
      <ellipse cx="200" cy="395" rx="132" ry="17" fill="#cee5f2" />
      <Present x={126} y={389} size={1.07} paper="#1279bc" ribbon="#fce8ab" />
      <Present x={272} y={392} size={1.14} paper="#ffba2d" ribbon="#ce2442" />
      <Present x={197} y={409} size={1.36} paper="#d92341" ribbon="#ffdc62" />
    </svg>
  );
}

export default function ChristmasDecorations() {
  return <div className="christmas-groves" aria-hidden="true"><Grove /><Grove /></div>;
}
