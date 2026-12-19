import { playerAverage } from '../data/players';
import './BaseballCards.css';

function PackEmblem() {
  return (
    <svg viewBox="0 0 200 160" className="pack-emblem">
      <path d="M100 9 183 64 100 154 17 64Z" fill="#102846" stroke="currentColor" strokeWidth="4"/>
      <path d="M100 21 169 66 100 141 31 66Z" fill="none" stroke="currentColor" strokeWidth="2"/>
      {[1, -1].map(side => (
        <g key={side} transform={`translate(100 0) scale(${side} 1)`}>
          <path d="M-68 148l-10 -12 6 -5 3 2 80 -77 55 -49q10 -5 17 3t-1 16L19 74 -61 141l-1 3Z" fill="currentColor" stroke="#102846" strokeWidth="5" strokeLinejoin="round"/>
          <path d="M32 51 74 15" stroke="#fff" strokeWidth="4" strokeLinecap="round"/>
        </g>
      ))}
      <circle cx="100" cy="76" r="52" fill="#b9d2e3" stroke="#102846" strokeWidth="5"/>
      <circle cx="97" cy="71" r="47" fill="#fffcf1"/>
      <g transform="rotate(-25 100 76)" fill="none" stroke="#cf283e" strokeWidth="3">
        {[1,-1].map(side => <g key={side} transform={`translate(100 0) scale(${side} 1)`}>
          <path d="M30 36Q-4 76 30 116"/>
          <path d="M30 36Q-4 76 30 116" strokeWidth="12" strokeDasharray="3 6"/>
        </g>)}
      </g>
    </svg>
  );
}

export function FoilPack({ tier }) {
  return (
    <div className={`foil-pack foil-${tier}`} aria-hidden="true">
      <div className="foil-wrapper">
        <div className="foil-seal" />
        <div className="foil-logo">DIAMOND <i>★</i> SCHOLAR</div>
        <PackEmblem />
        <div className="foil-title">{tier}</div>
        <div className="foil-caption">BASEBALL</div>
        <div className="foil-count">★ 1 PLAYER CARD ★</div>
        <div className="foil-seal" />
      </div>
    </div>
  );
}

// Keep the same face for a player on every opening, including a saved reveal.
function PlayerPortrait({ name }) {
  const seed = [...name].reduce((n, letter) => (n * 31 + letter.charCodeAt(0)) >>> 0, 0);
  const skin = ['#edac70', '#a95330', '#cb7745', '#ffd19b', '#8c4931'][seed % 5];
  const jersey = ['#1559a7', '#c32a43', '#116753', '#54329a', '#17437b'][(seed >>> 4) % 5];
  const ink = '#101f38';
  const hair = ['#462a27', '#201f29', '#753721'][(seed >>> 8) % 3];
  return (
    <svg viewBox="0 0 240 210" aria-hidden="true" className="card-portrait">
      <g transform={seed % 2 ? 'translate(240 0) scale(-1 1)' : undefined} stroke={ink} strokeWidth="3.5" strokeLinejoin="round" strokeLinecap="round">
        <path d="M90 135L30 145Q8 149 -4 206L226 228Q216 174 188 161L145 141Z" fill={jersey}/>
        <path d="M59 149L112 182L174 153Q203 159 200 224H43Z" fill="#fffaf0"/>
        <path d="M49 161L22 212M183 165L207 216" fill="none" stroke={jersey} strokeWidth="7"/>
        <path d="M83 107L79 143L120 178L153 147L144 104Z" fill={skin}/>
        <path d="M83 112L151 125L147 149L108 156L81 138Z" fill="#421d29" opacity=".36" stroke="none"/>
        <path d="M76 140L121 178L155 144L165 151L130 186V220H114V186L66 147Z" fill={jersey}/>
        <path d="M66 64Q65 29 119 29Q164 28 169 65L168 92L176 107L166 113L160 132Q156 146 134 149L107 142L81 120Q59 125 56 98Q55 86 68 86Z" fill={skin}/>
        <path d="M69 86L85 98L90 77Q131 83 170 66L168 59L69 60Z" fill="#46222a" opacity=".27" stroke="none"/>
        <path d="M64 86L57 55L95 49L91 80L83 87L83 104L76 100Q76 87 64 86Z" fill={hair}/>
        <path d="M64 97Q71 95 71 106M129 103L125 110L135 112" fill="none" strokeWidth="2.5"/>
        {seed % 3 === 0 && <path d="M82 105Q107 137 121 129Q141 143 164 120Q161 151 135 152Q96 148 82 115Z" fill={hair}/>}
        <path d="M98 86Q108 82 120 88M144 87L158 82" strokeWidth="5" fill="none"/>
        <path d="M100 94Q111 89 120 96Q109 104 100 94M144 96Q153 89 160 92Q155 101 144 96" fill="white" strokeWidth="1.8"/>
        <circle cx="113" cy="95" r="2.5"/><circle cx="154" cy="94" r="2.5"/>
        <path d="M101 107L114 109M149 108L160 105" strokeWidth="4"/>
        <path d="M114 122Q131 126 151 117Q137 137 114 122Z" fill="white" strokeWidth="2"/>
        <path d="M55 76Q45 12 102 9Q158 2 174 57L132 65L75 80Z" fill={jersey}/>
        <path d="M63 68Q58 23 101 16Q79 32 84 65Z" fill="#fff" stroke="none" opacity=".17"/>
        <path d="M92 69Q86 28 118 11" fill="none" strokeWidth="2" opacity=".6"/>
        <path d="M78 78Q132 45 207 53Q218 56 200 64Q181 76 78 78Z" fill={ink}/>
        <path d="M79 73Q148 43 208 54" stroke="currentColor" fill="none" strokeWidth="5"/>
        <path d="M132 19L138 31L151 31L141 40L144 52L132 46L121 52L124 39L114 31L127 31Z" stroke="none" fill="#fff9df"/>
        <path d="M-8 212L24 174Q35 166 51 173L68 188L61 217Z" fill={jersey}/>
        <path d="M52 197L11 72Q6 56 20 52Q35 48 38 65L65 194Z" fill="#dd974d"/>
        <path d="M18 64L38 130" stroke="#ffdd95" strokeWidth="5"/>
        <path d="M48 167L59 164M50 175L61 172" stroke="#fff4db" strokeWidth="5"/>
        <path d="M35 220L32 192L48 174Q56 167 63 175L78 195L74 220Z" fill="#f4f6ff"/>
        <path d="M45 187L58 203M53 180L67 196" stroke={jersey} strokeWidth="4"/>
      </g>
    </svg>
  );
}

export function BaseballCard({ reveal, opening }) {
  const { tier, player } = reveal;
  return (
    <div className={`card-stage foil-${tier} ${opening ? 'tearing' : ''}`}>
      <article className="baseball-card" aria-hidden={opening}>
        <div className="card-photo">
          <PlayerPortrait name={player.name} />
          <div className="card-rating"><b>{playerAverage(player).toFixed(1)}</b>OVR</div>
          <span className="card-tier">{tier}</span>
        </div>
        <h2>{player.name}</h2>
        <dl>{[['BAT', player.batting], ['PIT', player.pitching], ['FLD', player.fielding], ['SPD', player.speed]].map(([label, value]) =>
          <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
        <footer>★ DIAMOND SCHOLAR ★</footer>
      </article>
      {opening && <>
        <div className="tear-bottom"><FoilPack tier={tier} /></div>
        <div className="tear-top"><FoilPack tier={tier} /></div>
      </>}
    </div>
  );
}
