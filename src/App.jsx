import { useEffect, useState } from 'react';
import { useLocalStorage } from './hooks/useLocalStorage';
import ProfileSetup from './screens/ProfileSetup';
import ProfileSelect from './screens/ProfileSelect';
import HomeScreen from './screens/HomeScreen';
import TeamScreen from './screens/TeamScreen';
import ShopScreen from './screens/ShopScreen';
import GiftShop from './screens/GiftShop';
import DraftScreen from './screens/DraftScreen';
import GameIntro from './screens/GameIntro';
import PracticeScreen from './screens/PracticeScreen';
import SeasonalFrame from './screens/SeasonalFrame';
import SettingsScreen from './screens/SettingsScreen';
import StandingsScreen from './screens/StandingsScreen';
import GamesScreen from './screens/GamesScreen';
import { getCalendarLeague } from './game/leagueCalendar';
import { advancePlayoffs, expirePlayoffs, nextPlayoffGame } from './game/playoffs';
import { creditStudyTokens } from './game/studyTokens';
import { getLeague, getLeagueSeason, recordLeagueGame, startNextLeagueSeason } from './game/league';
import { getSeason } from './game/seasons';
import { isSecretName } from './data/players';
import './App.css';
import './seasonal.css';

function App() {
  const [season, setSeason] = useState(() => getSeason());
  useEffect(() => {
    const timer = window.setInterval(() => {
      const next = getSeason();
      setSeason((current) => current?.key === next?.key ? current : next);
    }, 60000);
    return () => window.clearInterval(timer);
  }, []);
  const [profiles, setProfiles] = useLocalStorage('diamond-scholar-profiles', []);
  const [activeProfileId, setActiveProfileId] = useLocalStorage('diamond-scholar-active', null);
  const [screen, setScreen] = useState('auto'); // auto, setup, select, home, team, game

  const activeProfile = profiles.find((p) => p.id === activeProfileId) || null;
  const deadline = activeProfile?.league?.playoffs?.deadline;
  useEffect(() => {
    if (!deadline) return;
    let timer;
    function checkDeadline() {
      clearTimeout(timer);
      const now = Date.now();
      if (now < deadline) {
        timer = setTimeout(checkDeadline, Math.min(86400000, deadline - now));
        return;
      }
      setProfiles(prev => prev.map(p => p.id === activeProfileId && p.league?.playoffs?.deadline === deadline
        ? { ...p, league: expirePlayoffs(p, now), pausedGame: null } : p));
    }
    checkDeadline();
    window.addEventListener('focus', checkDeadline);
    document.addEventListener('visibilitychange', checkDeadline);
    return () => {
      clearTimeout(timer);
      window.removeEventListener('focus', checkDeadline);
      document.removeEventListener('visibilitychange', checkDeadline);
    };
  }, [activeProfileId, deadline, setProfiles]);

  // Auto-detect what screen to show
  const currentScreen = (() => {
    if (screen === 'setup') return 'setup';
    if (screen === 'game' && activeProfile && getLeagueSeason(activeProfile).complete && !nextPlayoffGame(activeProfile)) return 'standings';
    if (screen !== 'auto') return screen;
    if (profiles.length === 0) return 'setup';
    if (!activeProfile) return 'select';
    return 'home';
  })();

  function handleProfileCreated(profile) {
    setProfiles((prev) => [...prev, profile]);
    setActiveProfileId(profile.id);
    setScreen('home');
  }

  function handleSelectProfile(id) {
    setActiveProfileId(id);
    setScreen('home');
  }

  function handleSwitchProfile() {
    setActiveProfileId(null);
    setScreen('select');
  }

  function handleCreateNew() {
    setScreen('setup');
  }

  function handleNavigate(dest) {
    if ((dest === 'games' || dest === 'game') && activeProfile) {
      const league = getCalendarLeague(activeProfile);
      if (league !== activeProfile.league) updateProfile({ league });
    }
    setScreen(dest);
  }

  function updateProfile(updates) {
    setProfiles((prev) =>
      prev.map((p) => (p.id === activeProfileId ? { ...p, ...(typeof updates === 'function' ? updates(p) : updates) } : p))
    );
  }

  function handleNextSeason() {
    if (!getLeague(activeProfile).playoffs?.champion) return;
    updateProfile({ league: startNextLeagueSeason(activeProfile), pausedGame: null });
    setScreen('home');
  }

  // Points a player gets the very first time they ever record a hit, so their
  // first hit jumps them straight to a .200+ average instead of a tiny .010.
  const FIRST_HIT_BONUS = 200;

  // Fold a game's hit points into each player's career total. Points come from
  // hits only (single 10, double 20, triple 30, HR 60), so a player's batting
  // average only ever climbs across every game they've batted in.
  function applyBattingStats(roster, battingStats) {
    const gamePoints = battingStats || {};
    return roster.map((player) => {
      const earned = gamePoints[player.id] || 0;
      if (!earned) return player;
      const hadHitBefore = (player.hitPoints || 0) > 0;
      // One-time +200 the first time this player ever gets a hit.
      const bonus = hadHitBefore ? 0 : FIRST_HIT_BONUS;
      return {
        ...player,
        hitPoints: (player.hitPoints || 0) + earned + bonus,
      };
    });
  }

  // Save-and-exit: keep the batting stats, any Fireballs, AND the coins earned
  // from study breaks so far, but don't count this as a finished game (no
  // win/loss, no games-played bump).
  function handleTokenReward(gameId, totalEarned) {
    setProfiles((prev) => prev.map((profile) => profile.id === activeProfileId
      ? creditStudyTokens(profile, gameId, totalEarned) : profile));
  }

  function handleSaveAndExit(battingStats, fireballs, coinsEarned, tokensEarned, diamondBatUses, tokenRewardId) {
    setProfiles((prev) => prev.map((profile) => {
      if (profile.id !== activeProfileId) return profile;
      return {
        ...creditStudyTokens(profile, tokenRewardId, tokensEarned),
        pausedGame: null,
        coins: profile.coins + (coinsEarned || 0),
        roster: applyBattingStats(profile.roster, battingStats),
        fireballs: fireballs != null ? fireballs : (profile.fireballs || 0),
        diamondBatUses: diamondBatUses ?? profile.diamondBatUses ?? 0,
      };
    }));
    setScreen('team');
  }

  function handleGameEnd(results) {
    const now = Date.now();
    setProfiles((prev) => prev.map((profile) => {
      if (profile.id !== activeProfileId) return profile;
      const league = results.playoff ? advancePlayoffs(profile, results, now) : recordLeagueGame(profile, results);
      if (results.playoff && league.playoffs?.expired) return { ...profile, league, pausedGame: null };
      if (results.playoff ? league === getLeague(profile) : league.round === getLeague(profile).round) return profile;
      return {
        ...creditStudyTokens(profile, results.tokenRewardId, results.tokensEarned),
        pausedGame: null,
        league,
        coins: profile.coins + results.coinsEarned,
        roster: applyBattingStats(profile.roster, results.battingStats),
        fireballs: results.fireballs != null ? results.fireballs : (profile.fireballs || 0),
        diamondBatUses: results.diamondBatUses ?? profile.diamondBatUses ?? 0,
        stats: {
          ...profile.stats,
          gamesPlayed: profile.stats.gamesPlayed + 1,
          gamesWon: profile.stats.gamesWon + (results.won ? 1 : 0),
          totalCoinsEarned: profile.stats.totalCoinsEarned + results.coinsEarned,
          questionsCorrect:
            profile.stats.questionsCorrect +
            results.studyBreakResults.reduce((sum, r) => sum + r.correct, 0),
          questionsTotal:
            profile.stats.questionsTotal +
            results.studyBreakResults.reduce((sum, r) => sum + r.total, 0),
        },
      };
    }));
    setScreen(getLeagueSeason(activeProfile).gamesRemaining <= 1 ? 'standings' : 'home');
  }

  // Keep the batting lineup in sync with the roster: every player on the team
  // bats. New players (drafted, bought, customized) join at the bottom of the
  // order, and sold/replaced players drop out. This runs at read time, so it
  // also heals older profiles where a bought player never made the lineup.
  function healLineup(p) {
    if (!p) return p;
    // Secret-name heal: the FIRST "Babe Oof" (however typed) gets maxed at 10
    // across the board — fixes the player created before the name check was
    // forgiving — and marks the secret as used so it only ever works once.
    // Later Babe Oofs are left exactly as weak as they were made.
    let roster = p.roster;
    if (!p.secretUsed) {
      const idx = roster.findIndex((pl) => isSecretName(pl.name));
      if (idx >= 0) {
        if (roster[idx].batting < 10) {
          roster = roster.map((pl, i) =>
            i === idx ? { ...pl, batting: 10, pitching: 10, fielding: 10, speed: 10 } : pl
          );
        }
        p = { ...p, roster, secretUsed: true };
      }
    }
    // Position heal: all 9 field positions should be covered whenever there
    // are enough players. New players arrive with no position (and pack swaps
    // could vacate one), which left holes on the field with no way to fill
    // them. Clear duplicate/invalid positions, then hand empty positions to
    // unassigned players.
    const POSITIONS = ['P', 'C', '1B', '2B', '3B', 'SS', 'LF', 'CF', 'RF'];
    const seen = new Set();
    let posChanged = false;
    let healedRoster = roster.map((pl) => {
      if (pl.position && POSITIONS.includes(pl.position) && !seen.has(pl.position)) {
        seen.add(pl.position);
        return pl;
      }
      if (pl.position) { posChanged = true; return { ...pl, position: null }; }
      return pl;
    });
    const emptyPositions = POSITIONS.filter((pos) => !seen.has(pos));
    let ei = 0;
    healedRoster = healedRoster.map((pl) => {
      if (!pl.position && ei < emptyPositions.length) {
        posChanged = true;
        return { ...pl, position: emptyPositions[ei++] };
      }
      return pl;
    });
    if (posChanged) {
      roster = healedRoster;
      p = { ...p, roster };
    }

    const rosterIds = roster.map((pl) => pl.id);
    const lineup = (p.lineup || []).filter((id) => rosterIds.includes(id));
    const missing = rosterIds.filter((id) => !lineup.includes(id));
    if (missing.length === 0 && lineup.length === (p.lineup || []).length) return p;
    return { ...p, lineup: [...lineup, ...missing] };
  }

  // Re-read active profile after updates
  const freshProfile = healLineup(profiles.find((p) => p.id === activeProfileId) || activeProfile);

  function renderScreen() {
  switch (currentScreen) {
    case 'setup':
      return <ProfileSetup onComplete={handleProfileCreated} />;
    case 'select':
      return (
        <ProfileSelect
          profiles={profiles}
          onSelect={handleSelectProfile}
          onCreateNew={handleCreateNew}
        />
      );
    case 'home':
      return (
        <HomeScreen
          season={season}
          profile={freshProfile}
          onNavigate={handleNavigate}
          onSwitchProfile={handleSwitchProfile}
        />
      );
    case 'team':
      return <TeamScreen profile={freshProfile} onUpdateProfile={updateProfile} onBack={() => setScreen('home')} />;
    case 'settings':
      return <SettingsScreen profile={freshProfile} onUpdateProfile={updateProfile} onBack={() => setScreen('home')} />;
    case 'standings':
      return <StandingsScreen season={season} profile={freshProfile} onUpdateProfile={updateProfile} onBack={() => setScreen('home')} onPlay={() => handleNavigate('game')} onNextSeason={handleNextSeason} />;
    case 'games':
      return <GamesScreen season={season} profile={freshProfile} onBack={() => setScreen('home')} onPlay={() => handleNavigate('game')} onStandings={() => setScreen('standings')} />;
    case 'gift-shop':
      return <GiftShop profile={freshProfile} onUpdateProfile={updateProfile} onBack={() => setScreen('home')} />;
    case 'shop':
      return <ShopScreen season={season} profile={freshProfile} onUpdateProfile={updateProfile} onBack={() => setScreen('home')} />;
    case 'draft':
      return <DraftScreen profile={freshProfile} onUpdateProfile={updateProfile} onBack={() => setScreen('home')} />;
    case 'batting-practice':
      return <PracticeScreen mode="batting" profile={freshProfile} onUpdateProfile={updateProfile} onBack={() => setScreen('home')} />;
    case 'fielding-practice':
      return <PracticeScreen mode="fielding" profile={freshProfile} onUpdateProfile={updateProfile} onBack={() => setScreen('home')} />;
    case 'running-practice':
      return <PracticeScreen mode="running" profile={freshProfile} onUpdateProfile={updateProfile} onBack={() => setScreen('home')} />;
    case 'game':
      return (
        <GameIntro
          season={season}
          profile={freshProfile}
          onBack={() => setScreen(getLeagueSeason(activeProfile).complete ? 'standings' : 'home')}
          onGameEnd={handleGameEnd}
          onSaveAndExit={handleSaveAndExit}
          onPause={(pausedGame) => {
            updateProfile({ pausedGame });
            setScreen(pausedGame.game.playoff ? 'standings' : 'home');
          }}
          onTokenReward={handleTokenReward}
        />
      );
    default:
      return <HomeScreen season={season} profile={freshProfile} onNavigate={handleNavigate} onSwitchProfile={handleSwitchProfile} />;
  }
  }

  return <SeasonalFrame season={season}>{renderScreen()}</SeasonalFrame>;
}

export default App;
