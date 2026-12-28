const express = require('express');
const path = require('path');
const { Chess } = require('chess.js');
const { verifyDecision, auditDecision } = require('./verification');
const { parsePgnInput } = require('./pgn');
const { importGame } = require('./chesscom');
const { StockfishEngine } = require('./engine');
const {
  classifyMove,
  buildGameSummary,
  detectOpening,
  formatEval,
  evalToGraphCp,
  whiteWinProbability,
  pvUciToSan,
} = require('./classifier');

const app = express();
const segmentMs = Number(process.env.REVIEW_SEGMENT_MS) || 45000;
const PORT = process.env.PORT || 8080;
const HOST = process.env.K_SERVICE ? '0.0.0.0' : '127.0.0.1';

app.use(express.json({ limit: '2mb' }));
app.use(
  express.static(path.join(__dirname, 'public'), {
    maxAge: 0,
    etag: true,
  })
);
app.get('/vendor/chess.js', (req, res) => {
  res.type('application/javascript');
  res.setHeader('Cache-Control', 'public, max-age=86400');
  res.sendFile(path.join(__dirname, 'node_modules/chess.js/dist/esm/chess.js'));
});

// Single shared Stockfish engine on Cloud Run (low RAM + fast cold start); dual engines locally
const reviewEngine = new StockfishEngine({ hashMb: process.env.K_SERVICE ? 48 : 128 });
const liveEngine = process.env.K_SERVICE
  ? reviewEngine
  : new StockfishEngine({ threads: 2, hashMb: 64 });

app.use((req, res, next) => {
  if (req.path.startsWith('/api/')) {
    console.log(`[API] ${req.method} ${req.path}`);
  }
  next();
});

app.get('/api/health', async (req, res) => {
  try {
    const engine = await reviewEngine.ready();
    res.json({ ok: true, engine, threads: reviewEngine.threads });
  } catch {
    res.status(503).json({ ok: false, error: 'تعذّر تشغيل Stockfish على الخادم.' });
  }
});

// Retain reversible moves so Stockfish can see repetitions. A pawn move
// or capture makes every older position unreachable.
function positionAt(parsed, index) {
  let start = index;
  while (start && parsed.plies[start-1].fenAfter.split(' ')[4] !== '0') start--;
  const base = start ? parsed.plies[start-1].fenAfter : parsed.startFen;
  return start === index ? base : base + ' moves ' +
    parsed.plies.slice(start, index).map(p => p.move.lan).join(' ');
}

let importing = false;
app.post('/api/import', async (req, res) => {
  if (importing) return res.status(429).json({ error: 'أرشيف المباريات مشغول. أعد المحاولة بعد لحظات.' });
  importing = true;
  const controller = new AbortController();
  res.on('close', () => controller.abort());
  try {
    const signal = AbortSignal.any([controller.signal, AbortSignal.timeout(12000)]);
    const pgn = await importGame(req.body || {}, signal);
    res.json({ pgn });
  } catch (err) {
    if (!controller.signal.aborted) res.status(400).json({ error: err.message });
  } finally {
    importing = false;
  }
});

app.post('/api/review', async (req, res) => {
  const { pgn, depth: requestedDepth = 16 } = req.body || {};
  const depth = Math.max(10, Math.min(22, parseInt(requestedDepth, 10) || 16));
  const startedAt = Date.now();

  let parsed;
  try {
    parsed = parsePgnInput(pgn);
  } catch (err) {
    return res.status(400).json({ error: err.message });
  }

  res.setHeader('Content-Type', 'application/x-ndjson; charset=utf-8');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders?.();

  const abortController = new AbortController();
  res.on('close', () => {
    if (!res.writableEnded) {
      abortController.abort();
    }
  });

  const sendEvent = (obj) => {
    if (!abortController.signal.aborted && !res.writableEnded) {
      res.write(JSON.stringify(obj) + '\n');
    }
  };

  try {
    const { headers, startFen, plies } = parsed;
    const sanMoves = plies.map((p) => p.move.san);
    const opening = startFen === new Chess().fen() ? detectOpening(sanMoves)
      : { eco: '', name: 'FEN', nameAr: 'وضعية مخصصة', bookPlies: 0 };
    const totalPositions = plies.length + 1;
    const offset = req.body.segmented ? req.body.offset ?? 0 : 0;
    if (!Number.isInteger(offset) || offset < 0 || offset >= plies.length) {
      throw new Error('موضع استئناف غير صالح.');
    }
    const signal = abortController.signal;
    async function evaluate(index, multipv = 1) {
      const fen = index ? plies[index-1].fenAfter : startFen;
      const history = positionAt(parsed, index);
      const search = target => reviewEngine.analyzeFen(fen, {
        depth: target, signal, multipv, history,
      });
      const result = await search(depth);
      const played = plies[index]?.move;
      // Verify a forcing check beyond a shallow horizon before using the
      // position on either side of the accuracy calculation.
      if (multipv === 1 && result.depth < 16 && played?.san.includes('+') &&
          result.lines[0].moveUci !== played.lan) {
        return search(Math.min(16, depth + 4));
      }
      return result;
    }
    sendEvent({ type: 'init', depth, totalPlies: plies.length, totalPositions,
      startFen, headers, opening });
    let before = await evaluate(offset);
    const initial = before;
    const analyzedMoves = [];
    sendEvent({ type: 'progress', completed: offset + 1, total: totalPositions, ply: offset });

    for (let i = offset; i < plies.length; i++) {
      if (signal.aborted) return;
      const p = plies[i];
      const after = p.isCheckmate || p.isDraw || p.isStalemate
        ? { lines: [] } : await evaluate(i + 1);
      const search = (target, searchMoves) => reviewEngine.analyzeFen(p.fenBefore, {
        history: positionAt(parsed, i), depth: target, multipv: 2, searchMoves, signal,
      });
      const verification = await verifyDecision({
        p, before, after, depth, book: i < opening.bookPlies, search,
      });
      const context = {
        ...p, plyIndex: i, prevMove: plies[i-1]?.move,
        prevMoveClassification: analyzedMoves.at(-1)?.classification ?? (offset ? req.body.previous : null),
        evalBefore: before, evalAfter: after, openingBookPlies: opening.bookPlies,
      };
      const preliminary = classifyMove({ ...context, verification });
      const audit = await auditDecision({ p, preliminary, depth, search });
      const move = audit ? classifyMove({ ...context, verification: audit }) : preliminary;
      analyzedMoves.push(move);
      before = after;
      sendEvent({ type: 'progress', completed: i + 2, total: totalPositions, ply: i + 1,
        san: move.san, evalGraphCp: move.evalGraphCp });
      // A browser can continue on another Cloud Run instance without sticky sessions.
      if (req.body.segmented && Date.now() - startedAt >= segmentMs) break;
    }
    const summary = req.body.segmented ? undefined : buildGameSummary(analyzedMoves, headers, opening);
    const startLine = initial.lines[0];
    const elapsedMs = Date.now() - startedAt;

    console.log(`[Review] ${plies.length} plies, D${depth}, ${elapsedMs}ms`);

    sendEvent({
      type: req.body.segmented ? 'segment' : 'complete',
      offset,
      engine: reviewEngine.engineName || 'Stockfish 16 NNUE',
      depth,
      elapsedMs,
      startFen,
      startEval: {
        depth: initial.depth,
        evalText: formatEval(startLine.scoreType, startLine.score),
        evalGraphCp: evalToGraphCp(startLine.scoreType, startLine.score),
        whiteWinPct: Math.round(whiteWinProbability(startLine.scoreType, startLine.score) * 10) / 10,
        topLines: (initial.lines || []).slice(0, 3).map((l) => ({
          rank: l.rank,
          evalText: formatEval(l.scoreType, l.score),
          scoreType: l.scoreType,
          score: l.score,
          moveUci: l.moveUci,
          pvSan: pvUciToSan(plies[offset].fenBefore, l.pvUci, 6),
        })),
      },
      summary,
      moves: analyzedMoves,
    });

    res.end();
  } catch (err) {
    if (err.message === 'ABORTED' || abortController.signal.aborted) {
      if (!res.writableEnded) res.end();
      return;
    }
    console.error('Review error:', err);
    sendEvent({ type: 'error', error: err.message || 'حدث خطأ أثناء التحليل.' });
    res.end();
  }
});

/**
 * Live position evaluation endpoint for interactive board exploration & on-demand MultiPV 3 lines
 */
app.post('/api/analyze', async (req, res) => {
  const { fen, depth = 16, multipv = 3 } = req.body || {};
  if (!fen) return res.status(400).json({ error: 'FEN is required' });

  const abortController = new AbortController();
  res.on('close', () => {
    if (!res.writableEnded) abortController.abort();
  });

  try {
    const chess = new Chess(fen);
    if (chess.isCheckmate()) {
      const winner = chess.turn() === 'w' ? 'b' : 'w';
      return res.json({
        engine: liveEngine.engineName,
        depth,
        evalText: winner === 'w' ? '1-0' : '0-1',
        whiteWinPct: winner === 'w' ? 100 : 0,
        lines: [],
        terminal: 'checkmate',
      });
    }
    if (chess.isDraw()) {
      return res.json({
        engine: liveEngine.engineName,
        depth,
        evalText: '0.0',
        whiteWinPct: 50,
        lines: [],
        terminal: 'draw',
      });
    }

    const clampedDepth = Math.max(10, Math.min(20, parseInt(depth, 10) || 16));
    const clampedMpv = Math.max(1, Math.min(3, parseInt(multipv, 10) || 3));
    const result = await liveEngine.analyzeFen(chess.fen(), {
      depth: clampedDepth,
      multipv: Math.min(clampedMpv, chess.moves().length),
      signal: abortController.signal,
    });
    const top = result.lines[0];

    res.json({
      engine: result.engine,
      depth: result.depth,
      evalText: formatEval(top.scoreType, top.score),
      evalGraphCp: evalToGraphCp(top.scoreType, top.score),
      whiteWinPct: Math.round(whiteWinProbability(top.scoreType, top.score) * 10) / 10,
      lines: result.lines.map((l) => ({
        rank: l.rank,
        evalText: formatEval(l.scoreType, l.score),
        scoreType: l.scoreType,
        score: l.score,
        moveUci: l.moveUci,
        pvSan: pvUciToSan(fen, l.pvUci, 6),
      })),
    });
  } catch (err) {
    if (abortController.signal.aborted) return;
    res.status(400).json({ error: err.message });
  }
});

const server = app.listen(PORT, HOST, () => {
  console.log(`Chess Review server running on http://localhost:${server.address().port}`);
});

for (const event of ['SIGINT', 'SIGTERM']) process.on(event, () => {
  reviewEngine.shutdown();
  if (liveEngine !== reviewEngine) liveEngine.shutdown();
  process.exit(0);
});
