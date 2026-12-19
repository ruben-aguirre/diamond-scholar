import { useEffect, useState } from 'react';
import { playerAverage } from '../data/players';
import { MAX_TEAM } from '../game/cardPacks';
import { availableAgents, exchangeTokens, COIN_REWARD, TOKEN_COST } from '../game/giftShop';
import LeagueRoster from './LeagueRoster';
import './GiftShop.css';

export default function GiftShop({ profile, onUpdateProfile, onBack }) {
  const [agent, setAgent] = useState(null);
  const [traded, setTraded] = useState(false);
  const tokens = profile.tokens || 0;
  const full = profile.roster.length >= MAX_TEAM;
  const agents = availableAgents(profile);
  useEffect(() => { window.scrollTo(0, 0); }, []);

  function trade() {
    if (tokens < TOKEN_COST) return;
    onUpdateProfile((p) => p.tokens === tokens ? exchangeTokens(p) : {});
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
          <span>🎟️ {tokens} tokens</span><span>🪙 {profile.coins || 0} Scholar Coins</span>
        </div>
        <section className="gift-trade">
          <div>
            <h2>{TOKEN_COST} tokens → {COIN_REWARD} Scholar Coins</h2>
            <p role="status">{traded ? 'Trade complete! The coins are in your wallet.' :
              tokens < TOKEN_COST ? 'Get five study answers right in a row to earn a token.' : 'Trade tokens whenever you need more coins.'}</p>
          </div>
          <button className="btn" disabled={tokens < TOKEN_COST} onClick={trade}>Trade {TOKEN_COST} tokens</button>
        </section>
        <section>
          <div className="agent-heading"><h2>Free agents</h2><strong>My team · {profile.roster.length}/{MAX_TEAM}</strong></div>
          <p>These players have played for six years. They can choose any team. Offer a player 1–150 Scholar Coins directly.</p>
          {full && <p className="agent-note">Your team is full. Sell a player in My Team to make room.</p>}
          {!agents.length && <p className="agent-note">All six free agents have signed!</p>}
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
