# Diamond Scholar — Status

**Current state:** After the 20th regular-season game, Team Standings becomes the eight-team playoff bracket. The bracket waits for Start Playoffs. The one-month inactivity rule applies only after that button is pressed.

**Next move:** Open a Card Shop pack, check the illustrated card and try Keep.

## Baseball cards — 2026-12-19

Bronze, Silver, Gold and Diamond packs show foil wrappers. The top tears off and the player card slides out. The holiday Gold Pack uses the same reveal. The player is saved before the tear starts, so refreshing returns to the same card. Prices, refunds, swaps and team limits are unchanged.

## Pitcher Juice — 2026-12-19

One pitcher can throw 25 fastballs, 30 sliders or 40 slow curves. Mixing types before running out stretches the remaining Juice to 50 total pitches. Fireballs count as fastballs. Pitch speed decreases as Juice drops. At zero, choose a fresh teammate. The change lasts for this game only. Pause keeps the count and Juice. If everyone pitches, the longest-rested teammate becomes available again.

## Playoffs — 2026-12-19

Only the top eight qualify. Everyone else can start and follow the bracket. Quarterfinals are best of three and semifinals are best of five. The World Series is best of seven. Ties go to extra innings. The regular-season records and rates stay fixed. The champion is saved with the previous season when a new season starts.

Ruben specified that only starting the tournament starts the timer. Each completed playoff game gives the player another calendar month. The game checks the saved deadline on return and while open. A month of inactivity forfeits the series to the opponent. After elimination the player can advance the remaining teams one game per series at a time. Pause & save between pitches keeps the current game in the same browser profile without extending the deadline.

Gift Shop remains separate from Card Shop. Spend 50 Scholar Coins to buy 2 tokens or offer 1–150 Scholar Coins directly to a free agent.

## Gift Shop — 2026-12-19

The Gift Shop now has 12 fictional veterans with six years each, covering all nine positions. The same skill rule applies to team and individual offers. Players who accept join the batting order and leave the free agent list for that profile. Selling a signed player sends them to the buying team. Existing rosters stay intact.

## Player ratings by rank — 2026-12-19

Computer starters follow the current standings. The first-place starting nine average 8.5 and eighth place averages 6.75. Every starter in the top eight rates above 6. Ninth place averages 5.5 and fifteenth averages 4. Your players and past transfers keep their skills. The existing offer rule uses the displayed rating.

## Buying players — 2026-12-19

Ruben chose Scholar Coins and asked for decisions based on skill and offer size. The initial tuning uses the average of the four skills times 15, rounded up. A 6.0 player accepts 90 or more. Declines are free. New signings bat last and start on the bench. The 12-player limit still applies.

Each opponent has nine fictional starters plus any players bought from you. A replacement takes a departing starter’s spot. Transfers persist across seasons. Opponent gameplay and simulated scores are unchanged.

## Top eight qualifies without a 13-win requirement — 2026-12-12

• Ruben initially mentioned 13 wins, then clarified that a top-8 finish is sufficient. Asked “If a team finishes in the top eight with fewer than 13 wins, should it still make the playoffs?”, he answered “Yes — top eight is enough.” The existing top-8 cutoff already matches that answer, so only the standings caption needs clarification. No 13-win threshold or wins-needed counter was added. The saved five-point rate remains unchanged, and playoff games remain unimplemented.

• Wording-only code commit `a6746bb` reached `origin/master`; GitHub reports the Vercel deployment succeeded. Lint and production build pass. Live script `/assets/index-DeKMkK3k.js` matches the checked build. Hidden-browser checks at 390 and 1280 pixels confirm the explicit “You do not need 13 wins” caption, the cutoff below eighth place, all 15 rate labels and no overflow or page errors. Game tests were not repeated because no game logic changed.

## Five-point playoff rate — 2026-12-12

• Ruben's follow-up replaces the forecast with a rate saved after each game: wins add 5 percentage points, losses subtract 5 and ties leave it unchanged, with a 0% floor and 100% ceiling. He explicitly chose “5% — that win adds 5 points from 0%” when asked about losing the first game and winning the second. Earlier losses at the floor do not cancel later wins. Twenty straight wins reach 100%. Completed seasons keep their earned rate instead of forcing the top eight to 100%. A new season resets all rates to 0%.

• Each team saves its rate alongside its season record. Older saves lack game-by-game result order, so their first rate uses the bounded net win/loss total as a starting point; each subsequent finished game follows Ruben's saved-rate rule. Records, rewards, rosters, difficulty, schedule and season length are preserved. Top-8 qualification and the current champion behavior remain separate from this win/loss rate. Playoff games remain unimplemented.

• All 86 tests, lint and production build pass. Checks cover loss-then-win at the floor, result order, all computer-team results, resting teams, save/reload, stale/duplicate results, older saves, final-season retention and next-season reset. Updated the historical save fixtures to omit a field those old saves never contained. Hidden-browser checks at 320, 390 and 1280 pixels passed with all labels inside their cells and no page errors. Viewing does not change saves; a loss moved 20% to 15%, a win restored 20%, a tie kept 20%, the earned 60% survived season end and a new season reset all teams. A loss at 0% followed by a win displayed 5%, matching Ruben's explicit answer. Full-game playtest remains with Ruben and his son.

• Code commit `5d4c0b0` reached `origin/master`. Vercel deployment `dpl_DCbdyNqjRyffbZT9tXuzn5wqYt3z` is Ready at https://diamond-scholar.vercel.app. Live script `/assets/index-DbdbExOS.js` and CSS match the checked build. Live hidden-browser checks at 390 and 1280 pixels confirmed all team rates match the saved local profile, including the 5% earned after a loss then win, with no overflow, changed save or page errors. Full-game playtest remains with Ruben and his son.

## Earlier playoff estimates — 2026-12-12 (superseded by the five-point rate above)

• Ruben chose the top 8 teams after being asked how many of the 15 teams should qualify. Each standings row now shows “Playoffs: N%” beside its team name, with a line below eighth place. The estimate describes a top-8 finish; playoff games remain unimplemented and the page explains that limit. Existing season champion behavior is unchanged.

• Forecasts reuse the real remaining schedule, skipped player rest rounds, fixed computer scores and standings tiebreakers. A repeatable 2,000-sample estimate varies future player scores using smoothed current records and tie rates. Score margins are estimates. Ongoing seasons use <1% and >99% near the endpoints to avoid presenting sampled estimates as certainty. Finished seasons use exact qualification results. No forecast values are saved and no records, rewards, rosters or actual match results are changed.

• All 79 tests, lint and production build pass. New checks cover repeatability, unchanged saves, eight total places, final tiebreakers, actual remaining computer scores, skipped rest rounds, current results, older saves and new seasons. Hidden-browser checks passed at 320, 390, 600 and 1280 pixels with all 15 labels inside their cells and no horizontal overflow. Refresh preserves percentages, viewing leaves saved profiles unchanged, a finished game updates estimates, final standings show eight 100% labels and seven 0% labels, and Start Next Season resets the season. No page errors. Visual review also found and fixed a stretched desktop Play Ball button. Full-game playtest remains with Ruben and his son.

• Code commit `3a85c3d` reached `origin/master`. Vercel deployment `dpl_9DfcGytLigcqqXVx2fe4NWcaBuyD` is Ready at https://diamond-scholar.vercel.app; the live JavaScript and CSS filenames match the checked local build. Live hidden-browser checks at 390 and 1280 pixels show all 15 percentages matching the local test profile, no overflow, a correctly fitting Play Ball button, unchanged saved data and no page errors. Scalekit has no configured Vercel connection or matching tool, so the existing Vercel CLI verified publication; GitHub status was checked through Scalekit.

## Four difficulty levels — 2026-11-15

• ✓ Done. Added Easy, Medium, Hard, and Pro radio choices with short descriptions and an immediate saved confirmation in Settings. The home Play Ball button and in-game inning label show the chosen level. New profiles, older saves, and unrecognized values default to Easy, preserving the prior gameplay. Innings still save independently.

• Incoming pitch duration uses multipliers 1.00 / 0.85 / 0.70 / 0.55; swing timing windows use 0.65 / 0.50 / 0.35 / 0.22. Opposing batters' strike-looking and whiff chances use 1.00 / 0.85 / 0.65 / 0.45, and contact strength uses 1.00 / 1.12 / 1.25 / 1.40. All regular pitch types and earned CPU Fireballs use the speed setting. The player's own pitch animation, the previously requested 75% bunt chance, quizzes, rewards, transfers, and practice modes retain their existing rules.

• All 73 tests pass. Five new tests cover defaults and saved choices, fixed in-game difficulty, strictly faster pitches at every level/team strength, tighter timing, tougher opponent results across all three defensive pitch types, and preserved bunt behavior. Lint and build pass. Browser checks verified all four choices, immediate saved labels, Pro and one inning surviving reload, the 390-pixel settings layout without horizontal overflow, and a game launching with the Pro label; no browser errors. Difficulty balance across full games remains for Ruben and his son's playtest.

• ✓ Done. Code commit `2a270fe` reached `origin/master`. Vercel deployment `dpl_DsYxmH9XUxHhs2syM4t4VWCuiHMZ` is Ready at https://diamond-scholar.vercel.app; the live bundle matches the tested build and includes the four difficulty choices and gameplay tuning.

## Player sales to league teams — 2026-11-15

• ✓ Done. Replaced the old fixed 30/50-coin sale with a team selector, keyboard-accessible 0–100 coin slider, visible acceptance odds, and Ask team button. Each offer rolls once; a rejection keeps the player and invites a different team or price. Cancel and Escape make no sale. The offer explains that a yes immediately transfers the player, including an explicit free-transfer notice at zero coins.

• Accepted offers remove the player from the seller's roster and batting order, fill their fielding position from the bench when available, and save their full player record on the selected league team's roster. Coins and lifetime coins earned update together from the latest profile state. Stale/repeated sales, invalid prices/teams, and sales leaving fewer than nine players are blocked. Transfers survive reload, game results, and new seasons. Team Standings lists which teams signed players and their prices. CPU match simulation remains unchanged; transferred-player skills do not alter opponent difficulty in this pass.

• All 68 tests pass, including seven new sales tests covering odds, rejection, acceptance, zero-price transfers, exact payment, duplicate/stale requests, roster protection, and season persistence. Lint and production build pass. Browser checks cover all 14 destinations, keyboard slider endpoints, cancellation, rejection then a revised accepted offer, saved ownership/coins after refresh, nine-player guard, Escape, and the standings transfer list, with no browser errors. My Team rows and the sale dialog fit at 320, 390, 600, and 1280 pixels wide. Full-game playtest remains with Ruben and his son.

• ✓ Done. Code commit `cc80f04` reached `origin/master`. Vercel deployment `dpl_EQXPPLCX856YTunAHgYHeSQD1DPV` is Ready at https://diamond-scholar.vercel.app; the live bundle matches the tested build and includes Ask team, the price slider, and saved transfers.

## Thanksgiving theme — 2026-11-15

• ✓ Done. Thanksgiving runs November 1–30 using the existing local-calendar check. October Halloween and December Christmas remain intact. Added original vector turkeys in baseball caps, uncarved harvest pumpkins, and leaves to home, standings, Games, and matchup intro; the holiday banner and warm palette carry across screens. The home stadium gets a golden tint and the greeting reads “Gobble up some hits.”

• Reused the existing saved holiday gift system for one free Thanksgiving Gold Pack per profile per year. Added November boundary and independent yearly claim coverage. Existing players, standings, coins, tokens, and other holiday claims are preserved.

• Browser checks passed at 390, 760, 980, and 1907 pixels wide. Fixed the Thanksgiving phone layout so the league record sits below Play Ball, the in-game wallet sits below the holiday banner, and the standings Play Ball button fits its card. No new dependencies or gameplay-rule changes. All 61 tests, lint, and production build pass. Full-inning playtest remains with Ruben and his son.

• ✓ Done. Code commits `c9b39ce` and `36d9bc3` reached `origin/master`. Vercel deployment `dpl_9mFPhJbePNKK8jwYBHMy4DqLPN7K` is Ready at https://diamond-scholar.vercel.app. Live JavaScript and CSS match the checked build, including the Thanksgiving greeting, artwork, and final layout fixes.

## Immediate science streak tokens — 2026-10-29

• ✓ Done. Ruben reported five right answers without a token. Regular quizzes computed the award only on See Results, showed a short message that could be hidden by the bonus/game-over screen, and saved the wallet only on game exit/completion. Bonus questions did not count toward tokens at all. Regular and bonus questions now share the same five-correct-answer streak calculation and award on the fifth answer.

• Added a visible token-earned message, wallet total, and 0–4 out of 5 streak meter to both quiz types. Streaks carry across inning quizzes and into the bonus round; wrong answers reset only the unfinished streak. Each earned token updates the saved profile immediately, so refreshing after earning it retains it. The game HUD shows the saved wallet balance and the final screen lists tokens earned.

• Per-game cumulative reward receipts prevent the immediate award from being credited again on quiz completion, Save, or finished-game settlement. Answer/completion guards prevent repeated clicks from duplicating rewards. Save now uses the latest saved profile so it cannot overwrite a newly credited wallet balance. Existing coin and batting-stat settlement remains on Save/game completion.

• Code commit `bb972dd` pushed to `origin/master`. Production deployment `dpl_AePgEgAH6UqGqEbQQEqmWjSxwtzT` is Ready at https://diamond-scholar.vercel.app; the live script contains immediate reward saving, saved-wallet messaging, and the streak meter. All 60 tests, lint, and build pass. Seven new tests cover five/ten right answers, wrong answers, cross-quiz/bonus carry, persistence, duplicate settlement, separate games/profiles, and invalid totals. Rendered component checks verify the award message, saved balance, and carried streak. Full-game visual playtest remains with Ruben and his son.

## Blue player runners — 2026-10-29

• ✓ Done. Ruben's screenshot showed a red player on first base who looked like an opposing fielder. That character is the player's baserunner; it was inheriting the red Archers club color while the batter sprite stayed blue. Player runners now use blue on base and during steals. Opponent runners use red during their batting half.

• Code commit `20b7d49` pushed to `origin/master`. Production deployment `dpl_7ESm4RS4VgEa7ca6bXAg2iQZkSKM` is Ready at https://diamond-scholar.vercel.app. Verified the live script matches the new local production bundle and contains the blue uniform color. Lint and production build pass. No scoring, movement, saved-data, or defender-color changes. Visual playtest remains with Ruben and his son.

## Did You Know contrast fix — 2026-10-29

• ✓ Done. Ruben's screenshot showed near-white fact text and close icon on a white card. The card and close button inherited the Halloween theme's light text color. Both now use fixed dark slate text; the heading uses dark orange, and the fact text is slightly bolder. Close-button hover and keyboard focus are also clearly visible.

• Lint and production build pass. Checked the actual color pairs: fact/white 14.68:1, heading/white 6.21:1, close-button foreground/background 12.79:1, and hovered close button 6.57:1. No gameplay or saved-data changes; existing game tests were not rerun for this CSS-only fix.

• Code commit `a0eef56` pushed to `origin/master`. Production deployment `dpl_9zmYQsdt86TduwVzGzvJSN4XyHBy` is Ready at https://diamond-scholar.vercel.app; verified the live card, close-button, and heading color rules. Scalekit has no Vercel connection, so the existing Vercel CLI was used for release inspection. Visual playtest remains with Ruben and his son.

## Monthly Games calendar — 2026-10-28

- ✓ Done. Added Games to the home menu. Opens a real Sunday–Saturday month grid with month/year heading, previous/next month arrows, Today and Next Game shortcuts, game-number markers, opponents/current ranks on larger screens, and played/next/coming-up states. Phone cells keep the date and game number; selecting a date shows the full matchups below.
- Each of the season's 20 dates shows the same seven fixtures used by gameplay, current standings positions for all 14 playing clubs, and the resting computer club's name/rank. The player's matchup leads the list. Only the next scheduled game can be launched; selecting a later date does not skip or simulate games. Completed seasons link to final standings. Rankings are explicitly current, including when viewing past dates; historical scores are not invented.
- The season calendar anchor is saved on first Games visit or game launch, then stays fixed across refreshes. Existing saves place their next game on the first-visit date and earlier season dates are reconstructed game-day slots, not claimed historical play dates. Each next season clears the date anchor. Calendar slots are one per game day; players can play ahead without real-calendar waiting. Halloween garland reuses the existing artwork.
- Code commit `f8563aa` pushed to `origin/master`. Production deployment `dpl_EsFGiz9HLwbqkVTaWW1ndjWtHGbv` is Ready at https://diamond-scholar.vercel.app; the live script contains the Games calendar, month navigation, and ranked matchup list. All 53 tests, lint, build, and rendered-screen checks pass. Tests cover all 20 scheduled fixtures versus gameplay, no doubleheaders, saved dates, migration, current ranks, next-season dates, weekday alignment, leap day and month/year boundaries. Visual playtest remains with Ruben and his son.

## 20-game seasons — 2026-10-28

- ✓ Done. Ruben shortened the season to 20 player games. Home, Standings, and the five-second matchup now show Game N of 20 and season progress. Wins, losses, and ties each count as one finished game. Leaving early does not count; the existing single-game innings setting remains separate.
- Game 20 leads to final standings and names the champion using the established ranking rules. Further league games are blocked until the player chooses Start Next Season. That action starts another 20-game season, retains players/rewards/career stats, and saves the preceding final standings under `league.previousSeason`. Existing league results are retained; an older save with 20 or more finished games is treated as complete without trimming its records.
- Added season-number checking so a stale result from the preceding season cannot count in the new season. The one-game-per-league-day rule remains in force across season restarts.
- Code commit `4c3f203` pushed to `origin/master`. Production deployment `dpl_59LLbrF4udwZ9oAdvYyR6vp6xzaq` is Ready at https://diamond-scholar.vercel.app; the live script contains the 20-game rule, final standings, champion, and next-season button. All 48 tests, lint, build, and rendered-screen checks pass, including exact game-20 completion, blocking extra games, safe restart, and first/final/completed-screen rendering. Visual playtest remains with Ruben and his son.

## One game per league day — 2026-10-28

- ✓ Done. Ruben's screenshot showed some computer teams with two games after the player's first game. The cause was simulating a skipped player rest round alongside the next played round. Finished games now process only that day's seven fixtures: the player's game plus six computer games, with one computer club resting. No club plays twice in a league day. A league day advances when the player finishes a game; this does not impose a real-calendar waiting period.
- Version-1 leagues are repaired at read time by subtracting only the repeatable computer results from skipped player rest rounds; the next completed game saves version 2. Actual player games, scores, wins, career stats, roster, coins, tokens, and powerups remain intact. Repeated reads do not subtract twice. The standings, home page, and matchup intro now show the upcoming league day.
- The player still faces all 14 opponents before their schedule repeats. Because skipped player rest rounds are omitted, computer clubs now play 13 games for each 14 player games; the UI explains the one-computer-club rest day instead of promising a complete round-robin among all computer clubs.
- Code commit `50cf8fa` pushed to `origin/master`. Production deployment `dpl_2bNojMn6uwFmLzkiRfiPdPHyq76s` is Ready at https://diamond-scholar.vercel.app; the live script contains league-day labels and the one-game-per-day rule. All 46 tests, lint, build, and rendered-screen checks pass. Regression tests cover 60 league days and repairs of actual 1-game and 16-game legacy save snapshots. Visual playtest remains with Ruben and his son.

## Five-second matchup intro — 2026-10-28

- ✓ Done. Both Play Ball entry points now show the player's club and the scheduled computer opponent with team-color badges, win/loss/tie records, and a 5–4–3–2–1 countdown. The game starts automatically after five seconds. Halloween artwork appears during Halloween.
- The intro freezes the opponent and passes that same matchup into gameplay. Gameplay remains unmounted until the countdown finishes. Back to Home cancels both timers; another game gets a fresh five-second intro. Previewing or cancelling does not advance standings or spend rewards.
- Code commit `caec935` pushed to `origin/master`. Production deployment `dpl_2WPC55oVHdxn5rq4ctnTXXst5ovk` is Ready at https://diamond-scholar.vercel.app; the live script contains the matchup countdown and team layout. All 43 tests, lint, and production build pass. New timer tests verify the five-second boundary, a single start, cancellation, and restarting; rendered-screen checks verify both correct teams and no gameplay canvas during the intro. Visual playtest remains with Ruben and his son.

## Standings readability and Halloween decorations — 2026-10-28

- ✓ Done. From Ruben's screenshot: enlarged standings text to 18px and numbers to 20px on larger screens, increased cell padding from 12px to 18px vertically, widened the card to 980px, and gave the number columns more room. Help text and captions are 16px; phone rows retain 16px text and 17px numbers with wrapping team names.
- Reused the existing pumpkin/candy SVG artwork above and below the table, plus decorations in the side gutters on wide screens. An orange border frames the card during Halloween. Decorations follow the existing seasonal calendar, cannot intercept clicks, and are hidden from screen readers.
- Code commit `f8ad634` pushed to `origin/master`. Production deployment `dpl_6fFHbmNQ4JexscQ4zzaCqGi5TtpT` is Ready at https://diamond-scholar.vercel.app; updated live styles and script verified. Lint/build and rendered-screen checks passed; all 15 rows and one YOU marker remain, with Halloween decorations absent outside that season. Visual review remains with Ruben and his son.

## 15-team league — 2026-10-28

- ✓ Done. Added Team Standings to the home menu and a View standings link beside the league record. Shows ranks 1–15, wins, losses, ties, winning percentage, and a highlighted YOU row. Home shows the next opponent; gameplay scoreboards, opponent batter label, and final score use that club's name.
- One player-controlled club plus 14 distinct fictional computer clubs, drawn from the existing club list without duplicating the player's club. The 30-club setup picker remains available. Each saved player has a separate league. Older profiles start the league at 0–0 without changing their career stats, coins, roster, or powerups.
- Every club faces every other club once over 15 rounds, with one club resting each round; the schedule then repeats. Completed games update both clubs and simulate the other computer matchups. A player's rest round is simulated alongside their next completed game. Ties count as half a win for ranking, followed by wins, run difference, and alphabetical order. Saving and exiting early does not advance the league; stale or duplicate results cannot double-count games or rewards.
- Published code commit `ab2f3f7` to `origin/master`. Git-connected production deployment `dpl_CaEYnqPf5ZdPEEbfBwWD4fEiKYAj` is Ready at https://diamond-scholar.vercel.app; the live script contains the new standings screen and matchup text. Scalekit has no Vercel connection; used the existing Vercel CLI for deployment inspection.
- All 40 engine/league/pack/season tests, lint, and production build pass. Rendered Home and Standings checks confirm 15 club rows, one YOU marker, and the home navigation/matchup text. Visual and full-game playtesting remain with Ruben and his son.

## Pitcher on the mound — 2026-10-08

- Second positioning pass from screenshot: moved the pitcher's cleats 10 canvas pixels toward the batter and shortened the leg geometry from 30 to 20 drawing pixels. Kept the 78% overall scale; release point follows the updated hand. Published `dpl_DiWM7aFU9wULh9mMKBbAqkP96M9b`; live build verified, lint/build pass.
- Playtest size correction: pitcher scaled to 78%, about one head shorter, anchored at his cleats. Pitch release coordinates follow the scaled hand. Published `dpl_VfM78gKD6SF9Xw91rzpKhgJY1FFf`; live build verified, lint/build pass.
- Pitcher now draws over the painted stadium as well as the fallback field, with feet on the mound, a small glove on his right hand (viewer left), and a ball in his left hand. Opponent jersey is red; the player's defensive pitcher wears the team color.
- Throwing arm follows through over 260ms. The held ball disappears at pitch release; the airborne ball begins at that exact hand position. It stays out of his hand during contact/results and returns when ready for the next pitch. Applies to batting, defense, and Fireballs.
- Published `dpl_D3jGEcUzMm5e7wDPPupLfCdvmH5R`; live asset verified. All 33 tests, lint, and build pass. Visual playtest remains with Ruben and his son. Changes remain uncommitted locally.

## Diamond Pack payments — 2026-10-08

- Diamond Packs cost 1,050 Scholar Coins or 3 tokens, with separate buttons and balances visible in Card Shop. Each button checks only its own balance. Other packs retain coin-only prices.
- Pending packs save their price and payment type. Don't Keep returns coins or tokens as paid; older pending purchases without a currency field still refund their original coin price.
- Published `dpl_734GEKym4yrNUXKVYWHkVsj8LL3d`; live price/buttons verified. All 29 tests, lint, and build pass. Changes remain uncommitted locally.

## Card choices — 2026-10-08

- Card Shop now offers Keep and Don't Keep for every revealed card. Don't Keep refunds the full pack price and leaves the roster alone. Keep adds the player or asks for a replacement when the team has 12 players.
- Paid cards and their original cost are saved until resolved, so refresh preserves the pending choice. Purchase/choice guards prevent duplicate refunds or duplicate additions. Free holiday cards refund zero and remain claimed for the season.
- Published `dpl_7hPYV2L3iq4HFb4a9fFejTyZcrvy` and verified live scripts. All 24 tests, lint, and build pass. Changes remain uncommitted locally.

## Game length — 2026-10-08

- Added a home-page gear button and Settings screen with 1, 3, or 9 innings. Saves immediately per profile; existing profiles default to 3. Play Ball and both scoreboards show the chosen length, which is fixed when a game starts.
- End-of-game and bonus-round checks use the selected length, so a 9-inning game no longer stops at inning 3. The existing 7-run mercy rule remains and is explained in Settings.
- Published `dpl_2Z32KPA6ggxQCEGXowzpD8juYzBB` to the live Vercel game and verified its script. Eighteen tests, lint, and build pass. Local changes remain uncommitted.

## Holiday update — 2026-10-08

- Halloween night games: home stadium and gameplay background now have a dark sky, stars, moon, bright floodlight banks and beams. Background is cached; the ball, players and scoreboard keep normal brightness. Halloween victories launch a short orange/purple/green fireworks display behind the results, with a still version for reduced motion. Losses/ties and other seasons have no fireworks. Published `dpl_7x12jnERNLAUiTpWMBu5NSopkFyU`; live assets verified, lint/build and rendered-component checks passed. Visual playtest remains with Ruben and his son.
- Follow-up from Ruben's home-screen screenshot: added large SVG jack-o'-lanterns and wrapped candy in the desktop gutters, a pumpkin/candy garland above the stadium that remains visible on phones, and an orange stadium border. Decorative art cannot intercept clicks. Published deployment `dpl_7s79joN9rbKUXMKzeEqBtVY261pB`; live decoration bundle verified, lint/build pass.
- Halloween runs October 1–31 using the player's local calendar: dark gray backgrounds, a dimmer field, pumpkins, candy, and orange/purple lights. Christmas runs December 1–31: white backgrounds, colorful lights, trees, and presents. The calendar is checked every minute while the app is open.
- Each profile can open one free Gold Pack per holiday per year. Home and Card Shop show the gift. Claim history and the unopened card are saved together; refreshing preserves the card and cannot claim another pack. A full team uses the usual replace/keep-team choices. Unfinished gifts can be completed after the season ends.
- Published deployment `dpl_6bRf2VGPmHF2ZbJthpQyWq7z9MYe` to https://diamond-scholar.vercel.app; READY and live scripts/styles verified. Fourteen engine/season tests, lint, and production build pass. Visual playtest remains with Ruben and his son. Changes remain uncommitted locally.

## Playtest changes — 2026-10-08

- Ruben reported bunts never connect. Bunts now have a fixed 75% chance of a single, independent of timing and batting skill.
- Added Diamond Bat: a regular home run fills the counter to two uses. Equip it before the pitch; each swing consumes one use, including misses and fouls. Fair contact becomes a home run, with the existing over-the-fence animation and scoring; foul balls stay foul. Boosted home runs do not refill the bat.
- Unused Diamond Bat uses persist through Save and completed games, like Fireballs. Old profiles start with zero.
- Published to https://diamond-scholar.vercel.app on 2026-10-08 after Ruben reported the bat was missing in the Vercel game. Deployment `dpl_7RcVy3B7M3b9PW7Npy6yN7Xzbhc8` is READY; the live script contains Diamond Bat and the foul-ball exception. Eight engine tests, lint, and production build pass. Changes remain uncommitted locally.

<!-- HANDOFF: refreshed by /handoff -->
_Handoff updated: 2026-09-26_

**Where things live**
1. Game code: `ruben-aguirre/diamond-scholar` repo (branch `master`, public), cloned at `personal-projects/baseball-learning-game/diamond-scholar/`. Almost everything is in `src/screens/GameScreen.jsx` (2,771 lines).
2. Sprite work-in-progress: `personal-projects/baseball-learning-game/working files/`. The live game currently uses `public/sprites/batter/swing-sheet.png` with a safe placeholder fallback.
3. Community help post draft: `personal-projects/baseball-learning-game/clief-notes-help-post.md` — ready to post, not posted yet.

**Since last handoff**
1. Added and enabled all three practice modes. Each starts with one science question, awards 10 coins for a correct answer, runs six short reps, and saves a 0.1–0.3 skill gain for the chosen player.
2. Added a phone-friendly picker with 30 fictional, MLB-city-inspired clubs plus a custom-team option.
3. Verified the new-player and batting-practice flow in the browser at 390 × 844. Coins and the skill increase persisted, with no browser errors.
4. Cleared the existing lint failures in `GameScreen.jsx`; both `npm run lint` and `npm run build` now pass.

**Open decisions / waiting on**
1. Son's playtest result for the now-complete six-pass loop.
2. Whether to build the PRD's larger season/calendar layer after that playtest.
3. Whether to run the help post live in the Clief Notes Skool community.

**Watch out**
1. The private source PRD at `baseball-learning-game/Diamond-Scholar-PRD-v2.1.md` still has the kids' personal details. Do NOT re-copy it over the public repo copy without scrubbing again.
2. `GameScreen.jsx` is still about 3,000 lines. The game works, but future changes there need careful browser checks.
<!-- /HANDOFF -->

---

## Pass progress (order locked in CLAUDE.md)

1. Batter's-box view + DYK fix + study-break manual advance — **DONE** (Apr 2026)
2. Interactive fielding (tap-a-base throw, visible fielders) — **DONE**
3. Interactive pitching (pitch type + location) — **DONE** (pitch types move differently, named on screen, Fireball powerup)
4. Lineup editor + team picker — **DONE**
5. Card Shop (Bronze/Silver/Gold/Diamond packs + open animation) — **DONE**
6. Practice modes (Batting / Fielding / Running) — **DONE**

Beyond the plan: STEAL mechanic with animated catcher throw; Exit → Save/Close dialog; batting average that only goes up (kid-friendly).

## Open friction (why sessions stall)

1. **Field layout keeps getting re-fought.** 2nd base has been repositioned across Jun 4, 9, 22, 26 — the last two commits of the project are both "put 2nd base behind the mound." Cause: the field is hand-drawn with hardcoded pixel coords (`GameScreen.jsx:40-42`), so every nudge is a commit-then-eyeball loop. Fix isn't another tweak — it's a faster way to see changes (dev overlay or draggable bag).
2. **One giant file.** ~2,800 lines in `GameScreen.jsx`; every change risks touching everything. Slows the short-iteration loop.
3. **Visual style undecided.** CLAUDE.md says placeholder vector sprites first, AI art only if vectors still aren't appealing. Sprite briefs exist (PDFs, May); decision still open.
4. **No playtest logged.** Son's playtest is the #1 signal, but there's no record the June pitching/fielding work has been put in front of him. Risk: the base tinkering is adult intuition, which CLAUDE.md warns against.

## Stack (locked)

Vite + React 19 (not Next.js). Repo `8signal/diamond-scholar`, branch `master`, deployed to Vercel. PRD: `../Diamond-Scholar-PRD-v2.1.md`.
