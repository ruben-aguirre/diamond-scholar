import { useEffect, useRef, useState } from 'react';
import { playerAverage } from '../data/players';
import { MAX_TEAM } from '../game/cardPacks';
import { PLAYER_TEAM_ID } from '../game/league';
import { makeOffer, teamPlayers } from '../game/playerPurchases';
import { offerAgent } from '../game/giftShop';

function Skills({ player }) {
  return <small>Bat {player.batting} · Pitch {player.pitching} · Field {player.fielding} · Speed {player.speed}</small>;
}

export default function LeagueRoster({ profile, team, agent = null, onUpdateProfile, onClose }) {
  const dialog = useRef(null);
  const sent = useRef(false);
  const [player, select] = useState(agent);
  const [price, setPrice] = useState('');
  const [answer, setAnswer] = useState(null);
  const own = team?.id === PLAYER_TEAM_ID;
  const full = profile.roster.length >= MAX_TEAM;
  const amount = Number(price);
  const valid = Number.isInteger(amount) && amount >= 1 && amount <= 150;
  const balance = profile.coins || 0;
  const accepted = answer === 'accepted';

  useEffect(() => { dialog.current.showModal(); }, []);
  useEffect(() => {
    dialog.current.scrollTop = 0;
    dialog.current.querySelector('h2').focus();
  }, [player, accepted]);

  function changePrice(value) {
    setPrice(value);
    setAnswer(null);
    sent.current = false;
  }

  function submit(event) {
    event.preventDefault();
    if (sent.current || !valid || amount > balance) return;
    sent.current = true;
    const offer = (p) => agent ? offerAgent(p, agent.id, amount) : makeOffer(p, team.id, player.id, amount);
    const result = offer(profile);
    if (result.status === 'accepted') onUpdateProfile((p) => offer(p).updates || {});
    setAnswer(result.status);
  }

  return (
    <dialog className="player-sale-dialog league-roster" ref={dialog} onCancel={onClose} aria-labelledby="club-name">
      <header>
        <h2 id="club-name" tabIndex={-1}>{agent ? 'Free agent offer' : team.name}</h2>
        <button type="button" aria-label={agent ? 'Close offer' : 'Close roster'} onClick={onClose}>×</button>
      </header>
      <div className="club-wallet">{balance} Scholar Coins · Your team {profile.roster.length}/{MAX_TEAM}</div>
      {!player ? <>
        <p>{own ? 'Your players' : full ? 'Your team is full. Sell a player in My Team to make room.' : 'Pick a player to make an offer.'} Ratings are out of 10.</p>
        <ul>{teamPlayers(profile, team).map((p) => {
          const details = <><strong>{p.name}</strong> · {p.position || 'Bench'}<b>{playerAverage(p).toFixed(1)}</b><Skills player={p} /></>;
          return <li key={p.id}>{own || full ? <div>{details}</div> :
            <button type="button" onClick={() => select(p)}>{details}</button>}</li>;
        })}</ul>
      </> : <>
        {accepted ? <p className="sale-answer" role="status">They said yes! <strong>{player.name}</strong> joined your batting order for {amount} Scholar Coins.</p> :
          <form onSubmit={submit}>
            <h3>{player.name} · {playerAverage(player).toFixed(1)}/10</h3>
            <Skills player={player} />
            <p>Stronger players need bigger offers. You only pay if {agent ? agent.name : 'the team'} says yes.</p>
            <label htmlFor="club-bid">Your offer in Scholar Coins (1–150)</label>
            <input id="club-bid" type="number" inputMode="numeric" min="1" max="150" step="1" required
              value={price} onChange={(e) => changePrice(e.target.value)} placeholder="1–150" />
            <input aria-label="Adjust offer" type="range" min="1" max="150" value={valid ? amount : 1}
              onChange={(e) => changePrice(e.target.value)} />
            <div role="status">
              {price && !valid ? <p>Enter a whole number from 1 to 150.</p> :
                amount > balance || !balance ? <p>You need more Scholar Coins.</p> :
                answer === 'declined' ? <p className="sale-answer">They said no. Try a higher offer! You kept all your coins.</p> :
                answer === 'invalid' ? <p>That offer is unavailable. No coins spent.</p> :
                valid && <p>If they say yes, you’ll have {balance - amount} coins left.</p>}
            </div>
            <button className="btn btn-primary" disabled={!valid || amount > balance || !!answer}>Make offer</button>
          </form>}
        {agent ? <button className="btn" onClick={onClose}>Back to Gift Shop</button> :
          <button className="btn" onClick={() => { select(null); changePrice(''); }}>Back to roster</button>}
      </>}
    </dialog>
  );
}
