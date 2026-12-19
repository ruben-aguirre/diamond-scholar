import { useState } from 'react';
import LeagueRoster from './LeagueRoster';
import { getLeagueSeason, getNextLeagueGame, getPlayoffOdds, getStandings, PLAYER_TEAM_ID, PLAYOFF_TEAMS } from '../game/league';
import HalloweenDecorations from './HalloweenDecorations';
import ThanksgivingDecorations from './ThanksgivingDecorations';

export default function StandingsScreen({ profile, onBack, onPlay, onNextSeason, season, onUpdateProfile }) {
  const [teamId, setTeamId] = useState(null);
  const standings = getStandings(profile);
  const leagueSeason = getLeagueSeason(profile);
  const playoffRates = getPlayoffOdds(profile);
  const matchup = getNextLeagueGame(profile);
  const rank = standings.findIndex((team) => team.id === PLAYER_TEAM_ID) + 1;
  return (
    <div className="standings-screen">
      <header className="screen-header" style={{ backgroundColor: profile.teamColor.primary }}>
        <button className="btn btn-back-arrow" onClick={onBack} aria-label="Back to home">←</button>
        <h1>🏆 Team Standings</h1>
      </header>
      <main className="standings-card">
        {season?.id === 'halloween' && <HalloweenDecorations />}
        {season?.id === 'thanksgiving' && <ThanksgivingDecorations />}
        <div className="standings-intro">
          <span className="home-section-kicker">DIAMOND SCHOLAR LEAGUE</span>
          <h2>{leagueSeason.complete ? 'Final standings!' : '15 teams. 20 games. One climb to the top!'}</h2>
          <p>Your team is #{rank} of 15. The other 14 teams are computer teams.</p>
          <p>Season {leagueSeason.number} · {leagueSeason.gamesPlayed} of {leagueSeason.totalGames} games finished.</p>
        </div>
        <section className="league-matchup" aria-label={leagueSeason.complete ? 'Season results' : 'Next game'}>
          {leagueSeason.complete ? (
            <>
              <div><strong>🏆 Season champion: {standings[0].name}</strong><p>All 20 games are finished! A new season starts fresh standings. Keep your players and rewards.</p></div>
              <button className="btn btn-primary" onClick={onNextSeason}>Start Next Season</button>
            </>
          ) : (
            <>
              <div><strong>Game {matchup.day} of {matchup.totalGames}: {matchup.opponent.name}</strong><p>Your record updates when you finish a game and return home.</p></div>
              <button className="btn btn-primary" onClick={onPlay}>Play Ball!</button>
            </>
          )}
        </section>
        {season?.id === 'halloween' && <HalloweenDecorations garland />}
        {season?.id === 'thanksgiving' && <ThanksgivingDecorations garland />}
        <p className="roster-hint">Tap a team name to see its players. Offer 1–150 Scholar Coins to sign one!</p>
        {teamId && <LeagueRoster profile={profile} team={standings.find((t) => t.id === teamId)}
          onUpdateProfile={onUpdateProfile} onClose={() => setTeamId(null)} />}
        <table className="standings-table">
          <caption>Finish in the top {PLAYOFF_TEAMS} at season end to make the playoffs. You do not need 13 wins. Ranked by winning percentage, then wins, run difference, and team name.</caption>
          <thead><tr><th scope="col">#</th><th scope="col">Team</th><th scope="col">W</th><th scope="col">L</th><th scope="col">T</th><th scope="col">PCT</th></tr></thead>
          <tbody>
            {standings.map((team, index) => {
              const rateLabel = `${playoffRates[team.id]}%`;
              return (
                <tr key={team.id} className={[team.id === PLAYER_TEAM_ID ? 'your-team-row' : '', index === PLAYOFF_TEAMS - 1 ? 'playoff-cutoff-row' : ''].filter(Boolean).join(' ')}>
                  <td>{index + 1}</td>
                  <th scope="row">
                    <div className="league-team-standing">
                      <button className="league-roster-link" aria-haspopup="dialog" onClick={() => setTeamId(team.id)}>
                        <span className="league-team-dot" style={{ backgroundColor: team.primary }} aria-hidden="true" />{team.name}{team.id === PLAYER_TEAM_ID && <span className="league-you">YOU</span>}
                      </button>
                      <span className="league-playoff-chance" aria-label={`${team.name}: ${rateLabel} playoff rate`}>Playoffs: {rateLabel}</span>
                    </div>
                  </th>
                  <td>{team.wins}</td><td>{team.losses}</td><td>{team.ties}</td>
                  <td>{team.gamesPlayed ? team.percentage.toFixed(3).replace(/^0/, '') : '—'}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
        {season?.id === 'halloween' && <HalloweenDecorations garland />}
        {season?.id === 'thanksgiving' && <ThanksgivingDecorations garland />}
        {standings.some((team) => team.roster?.length) && (
          <section className="league-transfers" aria-label="Player transfers">
            <h2>Players signed by other teams</h2>
            {standings.filter((team) => team.roster?.length).map((team) => (
              <div key={team.id}>
                <h3>{team.name}</h3>
                <ul>{team.roster.map((player) => <li key={player.id}>{player.name} · {player.transferPrice} coins</li>)}</ul>
              </div>
            ))}
          </section>
        )}
        <p className="standings-help">W = wins · L = losses · T = ties · PCT = winning percentage.</p>
        <p className="standings-help">Your playoff rate starts at 0%. Each win adds 5 percentage points and each loss takes away 5. Ties leave it unchanged. The rate stays between 0% and 100%. Losing at 0% keeps it at 0%; winning the next game brings it to 5%. Every team uses this rule. Playoff games are not available yet.</p>
        <p className="standings-help">Your season lasts 20 finished games. Each game advances one league day. Every team plays at most once per day, and one computer team rests. Your team faces all 14 opponents before any rematches. Ties count as half a win.</p>
        <p className="standings-help">Your league starts at 0–0. Earlier games stay in your career record. Saving and leaving a game early does not change standings.</p>
      </main>
    </div>
  );
}
