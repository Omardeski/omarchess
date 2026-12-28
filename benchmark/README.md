# Paired game review benchmark

The baseline is commit `65b6e3d`. The revised algorithm adds an unrestricted
audit of costly decisions and changes game-level aggregation. The server
does not query Chess.com or the benchmark data during review.

## Results

Mean absolute error in percentage points. Lower is better.

| Comparison | Previous | Revised | Paired reduction, 95% bootstrap interval |
|---|---:|---:|---:|
| [Chess.com accuracy, 60 held-out games, 120 scores](evidence/test-accuracy.csv) | 5.772 | 3.261 | 2.511 [1.462, 3.586] |
| [Deeper reference, 120 decisions](evidence/test-positions.csv) | 2.562 | 1.919 | 0.643 [0.201, 1.084] |
| Largest baseline losses, 60 decisions | 4.006 | 2.526 | 1.480 [0.768, 2.251] |
| Middle decisions, 60 decisions | 1.119 | 1.312 | −0.193 [−0.645, 0.057] |
| [Default depth 16, five overlapping games](evidence/depth16-accuracy.csv) | 6.832 | 2.188 | 4.644 [−0.572, 12.168] |

For the held-out sample, 83 player scores moved closer to the published
score and 37 moved farther away. Scores within five points rose from 62 to
92. Calibration alone had an error of 3.186 points. Thus the additional
tactical audit slightly increased the gap to Chess.com compared with
calibration alone, while improving the aggregate move-loss estimate against
Stockfish 17.1. Exact first-choice agreement rose from 84 to 88 of 120.
The middle stratum and five-game integration check are inconclusive. The
additional engine work can take longer. These tests do not establish
superiority over Chess.com. See [all metrics](evidence/test.json).

## Sample and controls

The [public Chess.com archive](https://www.chess.com/news/view/published-data-api)
provides game-level accuracy for each color. For example, see
[Hikaru, January 2024](https://api.chess.com/pub/player/hikaru/games/2024/01).
In archive order we took 20 distinct rated standard games per account
(hikaru, annacramling, chessbrah, gothamchess, imrosen) with published
accuracies and at least 48 characters of TCN. Selection used no accuracy
threshold. The first eight games per account informed calibration. The
remaining twelve per account were held out. Both colors stay in the same
split. See the CSV files for exact game URLs and reference values.

1. **Game accuracy** measures the absolute gap from the platform in percentage
   points. Agreement does not imply chess superiority. Public archives do not
   supply individual move badges for these games.
2. **Move loss** measures disagreement with a separate Stockfish 17.1 search
   at depth 18. For each game, consider decisions after ply eight with a
   continuation and more than one legal move. Use the middle decision, then
   the largest baseline penalized loss among the rest. This deliberately
   overrepresents critical moves. Selecting extreme baseline losses can favor
   the new model through regression to the mean. Inspect both strata.
   Reference loss uses a full search and a second search restricted to the
   played move if different, using the same logistic conversion as the app.
   Compare pre-penalty probability losses. The two engine versions share a
   family, so this is a consistency check with a deeper engine, not a proof
   of perfect play. Matching the exact best move is secondary because moves
   with nearly equal evaluations can exchange rank.
3. **Depth 10** uses the API minimum for the large sample. We keep the initial
   searches identical and replay the new audit in its own process, then
   recompute accuracy. This isolates the intervention from changes to the
   engine hash table. The calibration-only column applies just the new
   aggregation to old moves. This paired replay is not a timing benchmark.
4. **Depth 16** runs both actual servers on the first held-out game per
   account. This small check covers integration at the default UI depth.
   It overlaps the main test and is reported separately.
5. **Uncertainty** uses 10,000 paired bootstrap draws by game with replacement,
   seed 71237. Positive gain means lower absolute error. The 95% interval
   does not account for repeated players. The sample is concentrated among
   strong online players and reviewed games and may not represent beginners.

## Reproduce

Use Node 24, curl and locally installed Stockfish 16 and 17.1. Keep raw
games and intermediate results outside the repository. Set absolute paths
for DATA, BASE, SF16 and SF17. Use a fresh directory for an independent run.
The scripts preserve completed output files for resumption. Review snapshots
and engine search results can vary across dates, platforms and hash state.

```sh
git worktree add --detach "$BASE" 65b6e3d
(cd "$BASE" && npm ci && K_SERVICE=bench PORT=3132 STOCKFISH_PATH="$SF16" node server.js)
# In another terminal, from the revised checkout:
npm ci
node benchmark/collect.js "$DATA" http://127.0.0.1:3132
STOCKFISH_PATH="$SF16" node benchmark/replay.js "$DATA/results" "$DATA/revised" "$DATA/sample.json"
STOCKFISH_PATH="$SF17" node benchmark/reference.js "$DATA/results" "$DATA/refdata"
node benchmark/report.js "$DATA" "$DATA/report" dev
node benchmark/report.js "$DATA" "$DATA/report" test
```

For the default-depth check, restart the baseline server with an empty cache,
and launch the revised server on port 3143 with the same environment settings.

```sh
node benchmark/collect.js "$DATA" http://127.0.0.1:3132 depth16 16 40 45
node benchmark/collect.js "$DATA" http://127.0.0.1:3143 new16 16 40 41
# Restart the revised server to match the separate first-game smoke test.
node benchmark/collect.js "$DATA" http://127.0.0.1:3143 new16 16 41 45
node benchmark/report.js "$DATA" "$DATA/report" depth16
```

## Inspect saved measurements without an engine

Run `node benchmark/validate.js` to verify the game counts, split overlap,
mean absolute errors, counts within five points, and best-move matches
directly from the committed CSVs. There are no player-specific coefficients
in the application. The benchmark scripts are excluded from Cloud Run builds.
