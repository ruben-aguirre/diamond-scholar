import { useState } from 'react';
import { getLeague, getLeagueSeason, PLAYER_TEAM_ID } from '../game/league';
import { advancePlayoffs, getBracket, nextPlayoffGame, rounds, startPlayoffs } from '../game/playoffs';
import LeagueRoster from './LeagueRoster';
import './Playoffs.css';

export default function Playoffs({ profile, standings, onBack, onPlay, onNextSeason, onUpdateProfile }) {
  const [team, setTeam] = useState(null);
  const bracket = getBracket(profile);
  const started = !!getLeague(profile).playoffs;
  const seasonNumber = getLeagueSeason(profile).number;
  const next = nextPlayoffGame(profile);
  const byId = Object.fromEntries(standings.map(t => [t.id, t]));
  const champion = byId[bracket.champion];
  const qualified = bracket.seeds.includes(PLAYER_TEAM_ID);
  const stage = rounds[bracket.stages.length - 1];

  function advance(now) {
    const action = { simulate: true, seasonNumber, leagueRound: bracket.day };
    onUpdateProfile(p => ({ league: started ? advancePlayoffs(p, action, now) : startPlayoffs(p, now) }));
  }

  let title = 'Your bracket is ready!';
  let detail = 'Take as long as you like to start. Then you have one month to finish each game.';
  if (champion) {
    title = champion.id === PLAYER_TEAM_ID ? 'You won the World Series!' : champion.name + ' win the World Series!';
    detail = 'Start a new season with your players and rewards.';
  } else if (next) {
    title = next.stage + ' · Game ' + next.day;
    detail = profile.teamName + ' ' + next.yourWins + ' – ' + next.theirWins + ' ' + next.opponent.name;
  } else if (started) {
    title = stage.name;
    detail = 'Follow the remaining teams. Each tap plays one game in every unfinished series.';
  } else if (!qualified) {
    detail = 'Start when you’re ready to follow the eight playoff teams.';
  }

  return (
    <div className="postseason">
      <header className="screen-header" style={{ backgroundColor: profile.teamColor.primary }}>
        <button className="btn btn-back-arrow" onClick={onBack} aria-label="Back to home">←</button>
        <h1>🏆 Playoffs · Season {seasonNumber}</h1>
      </header>
      <main>
        <section className="series-banner" aria-live="polite">
          <div>
            <strong>{champion ? 'WORLD SERIES CHAMPION' : 'ROAD TO THE WORLD SERIES'}</strong>
            <h2>{title}</h2>
            {bracket.expired ? <p>Your team was eliminated after a month without finishing a playoff game.</p> :
              !qualified ? <p>Your team finished outside the top eight.</p> :
              started && !next && !champion && <p>Your team was knocked out.</p>}
            <p>{detail}</p>
            {bracket.deadline && <p>Finish a game before <b>{new Date(bracket.deadline).toLocaleString([], {dateStyle: 'medium', timeStyle: 'short'})}</b> to stay in.</p>}
          </div>
          {champion ? <button className="btn" onClick={onNextSeason}>Start Next Season</button> :
            next ? <button className="btn" onClick={onPlay}>{profile.pausedGame ? 'Resume' : 'Play'} Game {next.day} ⚾</button> :
            <button className="btn" onClick={() => advance(Date.now())}>{started ? 'Play next games' : 'Start Playoffs'}</button>}
        </section>
        <div className="series-tree">
          {rounds.map((round, i) => (
            <section key={round.name} className={i === bracket.stages.length - 1 ? 'current-stage' : ''}>
              <header><h2>{round.name}</h2><p>Best of {round.wins * 2 - 1} · First to {round.wins} wins</p></header>
              <div className="series-column">
                {Array.from({ length: 4 >> i }, (_, j) => {
                  const series = bracket.stages[i]?.[j];
                  const ids = series?.ids || [0, 1].map(k => bracket.stages[i - 1]?.[j * 2 + k]?.winner);
                  return <div className="series-slot" key={j}><article className={series?.ids.includes(PLAYER_TEAM_ID) && !series.winner ? 'your-series' : ''}>
                    {ids.map((id, k) => id ? (
                      <button key={id} className={series?.winner === id ? 'series-winner' : ''} onClick={() => setTeam(id)}>
                        <span className="seed-number">{bracket.seeds.indexOf(id) + 1}</span>
                        <span>{byId[id].name}{id === PLAYER_TEAM_ID && ' (You)'}{series?.winner === id && ' ✓'}</span>
                        <b>{series?.wins[k] ?? '–'}</b>
                      </button>
                    ) : <div key={k} className="series-open">Winner of {i === 1 ? 'quarterfinal' : 'semifinal'} {j * 2 + k + 1}</div>)}
                    {series?.forfeit && <small>Advanced by forfeit</small>}
                    {!!series?.games.length && <small>Scores · {series.games.map(scores => scores.join('–')).join('  ·  ')}</small>}
                  </article></div>;
                })}
              </div>
            </section>
          ))}
        </div>
        <p className="series-key">Left numbers show seeds. Right numbers show series wins. Tap a team to see its players.</p>
        {team && <LeagueRoster profile={profile} team={byId[team]} onUpdateProfile={onUpdateProfile} onClose={() => setTeam(null)} />}
      </main>
    </div>
  );
}
