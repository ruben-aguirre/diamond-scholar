import { useEffect, useState } from 'react';
import { playerAverage } from '../data/players';
import { MAX_TEAM } from '../game/cardPacks';
import { availableAgents, buyTokens, COIN_COST, TOKEN_REWARD } from '../game/giftShop';
import LeagueRoster from './LeagueRoster';
import './GiftShop.css';

export default function GiftShop({ profile, onUpdateProfile, onBack }) {
  const [agent, setAgent] = useState(null);
  const [traded, setTraded] = useState(false);
  const tokens = profile.tokens || 0;
  const coins = profile.coins || 0;
  const full = profile.roster.length >= MAX_TEAM;
  const agents = availableAgents(profile);
  useEffect(() => { window.scrollTo(0, 0); }, []);

  function trade() {
    if (coins < COIN_COST) return;
    onUpdateProfile((p) => p.coins === coins ? buyTokens(p) : {});
    setTraded(true);
  }

  return (
    <div className="gift-shop">
      <header className="screen-header" style={{ backgroundColor: profile.teamColor.primary }}>
        <button className="btn btn-back-arrow" onClick={onBack} aria-label="Back to home">←</button>
        <h1>🎁 Gift Shop</h1>
      </header>
      <main>
        <div className="gift-wallet" aria-live="polite">
          <span>🎟️ {tokens} tokens</span><span>🪙 {coins} Scholar Coins</span>
        </div>
        <section className="gift-trade">
          <div>
            <h2>{COIN_COST} Scholar Coins → {TOKEN_REWARD} tokens</h2>
            <p role="status">{traded ? `You got ${TOKEN_REWARD} tokens!` :
              coins < COIN_COST ? `You need ${COIN_COST - coins} more Scholar ${coins === COIN_COST - 1 ? 'Coin' : 'Coins'}.` : 'Use tokens for player upgrades or Diamond Packs.'}</p>
          </div>
          <button className="btn" disabled={coins < COIN_COST} onClick={trade}>Buy {TOKEN_REWARD} tokens</button>
        </section>
        <section>
          <div className="agent-heading"><h2>Free agents</h2><strong>My team · {profile.roster.length}/{MAX_TEAM}</strong></div>
          <p>These players have played for six years. They can choose any team. Offer a player 1–150 Scholar Coins directly.</p>
          {full && <p className="agent-note">Your team is full. Sell a player in My Team to make room.</p>}
          {!agents.length && <p className="agent-note">All free agents have signed!</p>}
          <div className="agent-grid">
            {agents.map((p) => (
              <article key={p.id}>
                <div className="agent-heading"><h3>{p.name}</h3><b>{playerAverage(p).toFixed(1)}/10</b></div>
                <small>{p.position} · {p.yearsPlayed} years played</small>
                <dl>{['batting', 'pitching', 'fielding', 'speed'].map((skill) => (
                  <div key={skill}><dt>{skill}</dt><dd>{p[skill]}</dd></div>
                ))}</dl>
                <button className="btn" disabled={full} onClick={() => { setAgent(p); setTraded(false); }}>Offer to {p.name}</button>
              </article>
            ))}
          </div>
        </section>
        {agent && <LeagueRoster agent={agent} profile={profile} onUpdateProfile={onUpdateProfile} onClose={() => setAgent(null)} />}
      </main>
    </div>
  );
}
