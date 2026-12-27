# Omar Chess Review (`omarchess.cloud.run`)

Arabic RTL Chess.com-style PGN Game Review web application powered by **Stockfish 16 NNUE** on Node.js + Express.

## Live Site
- https://omarchess.cloud.run (deployed on Google Cloud Run, region `europe-west2`, service `chess-review`)

## Project Structure
- `server.js` — Express server, resilient PGN parser (`parsePgnInput`), streaming NDJSON two-pass review endpoint (`POST /api/review`), live position analysis (`POST /api/analyze`), and health check (`GET /api/health`).
- `engine.js` — Stockfish 16 UCI wrapper with LRU FEN cache, abort synchronization, and Cloud Run 1-vCPU tuning. Uses `STOCKFISH_PATH`, `./bin/stockfish`, or `/usr/games/stockfish`.
- `classifier.js` — Chess.com-style Expected Points Loss (EPL) move classification (`brilliant`, `great`, `best`, `excellent`, `good`, `book`, `inaccuracy`, `mistake`, `miss`, `blunder`), CAPS2-calibrated accuracy, and Arabic coach commentary.
- `openings.js` — ECO opening book with Arabic & English names.
- `public/index.html` — Arabic RTL single-page UI with wooden chessboard, vertical eval bar, Import/Summary/Review tabs, and 5-button navigation dock.
- `public/styles.css` — Luxury Walnut & Maple wood board theme (plus Mahogany and Tournament Green), GPU eval bar, responsive layout.
- `public/app.js` — ES module frontend: diff-patched 64-square board, GPU piece sliding animation, wooden WebAudio sounds, NDJSON stream reader, move list, and interactive board exploration.
- `public/badges.js` — Vector SVG move-classification badges cached as data URIs.
- `public/pieces.js` — Vector SVG Staunton chess pieces cached as data URIs.

## Running Locally
```bash
npm install
# Requires Stockfish installed at /usr/games/stockfish (e.g. sudo apt-get install stockfish) or bin/stockfish
npm start
# Open http://localhost:8080
```
