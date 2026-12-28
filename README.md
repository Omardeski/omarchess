# Omar Chess Review

Arabic RTL game review with Express, chess.js and server-side Stockfish.

## Run

Use Node.js 24. Install Stockfish 16 NNUE as an executable in `./bin/stockfish` or at
`/usr/games/stockfish`. An explicit `STOCKFISH_PATH` overrides discovery. The
executable and dependencies are excluded from Git. Supply the binary separately
when deploying from a clean clone. Check its version through `GET /api/health`.

```sh
npm ci
npm test
npm start
```

The integration tests need Stockfish and are skipped if it is absent. The local
server uses port 8080 by default. Cloud Run sets PORT and K_SERVICE. It runs
`node server.js`, listens on all interfaces, and shares one single-threaded UCI
process between review and exploration.

## Review

- POST JSON with `pgn` and `depth` (10–22, default 16) to `/api/review`.
  The NDJSON response contains init, progress, and complete or error events.
  One standard game per request, up to 2 MB of JSON. Only the main line is scored.
  Invalid moves, unclosed comments or variations and extra games are reported.
- The browser uses `segmented: true` with a zero-based `offset` and the prior move's
  classification in `previous`. After finishing a move past the time target
  (REVIEW_SEGMENT_MS, default 45000), the server returns a segment. The browser
  validates consecutive plies and FEN continuity, retries interrupted segments
  twice and builds the report only after receiving every move. Reloading loses
  in-memory progress. Allow time for individual searches and queueing in the
  Cloud Run request timeout.
- Search targets the selected depth, with extra verification of shallow checks
  and selected two-line searches. A search timeout (90 seconds per command)
  or missing score triggers a fresh process and one retry. Terminal positions
  have a result instead of a continuation.
- POST `fen`, `depth` and `multipv` to `/api/analyze` for interactive analysis.

## Scoring

`classifier.js` estimates the mover's winning chances with a logistic curve.
It applies material and mate penalties and an exponential accuracy curve.
The best engine move and forced replies incur no loss. A large gap to the
second choice can qualify a move as great. A sound material sacrifice can
qualify as brilliant. The opening book in `openings.js` is finite.
`public/summary.mjs` averages volatility-weighted and harmonic accuracy.
These are project-specific estimates. Ratings, accuracy and classifications
can differ from Chess.com and depend on search depth.

### Tactical verification

`verification.js` rechecks critical decisions with two variations at the
same root and depth. The target is one extra ply for routine comparisons
and two for tactical ones, capped at depth 22. A restricted search compares
the move played with the original recommendation. If the ranking reverses,
an unrestricted search checks all legal moves. Restricted searches have
separate cache entries and cannot establish uniqueness.

- Great requires an unrestricted gap of at least 20 percentage points and
  a second choice below 65%. Forced moves and routine recaptures are excluded.
- Brilliant requires evidence of an accepted sacrifice in the engine line.
  Legal recaptures on the same square are searched up to 64 nodes. Unclear
  exchanges and declined sacrifices receive no sacrifice bonus.
- The report separates the raw loss estimate from the loss used for scoring.
  The board shows the position evaluation. Verification depth in the coach
  card refers to the decision at the preceding position.
- Forced replies remain in the move list but do not enter aggregate accuracy.
  Book moves carry 35% of normal weight. A dash means there were no decisions
  to score or fewer than eight non-book decisions for the rating estimate.
- Endgame starts when remaining material on both sides totals at most six
  phase units (queen 4, rook 2, minor piece 1).

These thresholds are heuristics. The extra searches increase CPU time,
particularly in tactical games. No client-side engine is required.
