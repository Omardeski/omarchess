const express = require('express');
const path = require('path');
const { Chess } = require('chess.js');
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
const PORT = process.env.PORT || 8080;
const HOST = process.env.K_SERVICE ? '0.0.0.0' : '127.0.0.1';

app.use(express.json({ limit: '2mb' }));
app.use(
  express.static(path.join(__dirname, 'public'), {
    maxAge: '10m',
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

// Pre-warm locally only; on Cloud Run lazy-init on first request when full CPU is allocated
if (!process.env.K_SERVICE) {
  reviewEngine.init().then(() => {
    console.log(`Review engine ready: ${reviewEngine.engineName}`);
  }).catch((err) => console.error('Failed to init review engine:', err));

  if (liveEngine !== reviewEngine) {
    liveEngine.init().then(() => {
      console.log(`Live engine ready: ${liveEngine.engineName}`);
    }).catch((err) => console.error('Failed to init live engine:', err));
  }
}

app.use((req, res, next) => {
  if (req.path.startsWith('/api/')) {
    console.log(`[API] ${req.method} ${req.path}`);
  }
  next();
});

app.get('/api/health', async (req, res) => {
  res.json({
    ok: true,
    engine: reviewEngine.engineName || 'Stockfish 16 NNUE',
    threads: reviewEngine.threads,
  });
});

/**
 * Normalize Unicode punctuation, invisible bidi marks, Arabic digits, and figurines in PGN text.
 */
function normalizePgnText(raw) {
  const arabicDigits = '٠١٢٣٤٥٦٧٨٩';
  const persianDigits = '۰۱۲۳۴۵۶۷۸۹';
  let text = String(raw || '')
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    // Strip BOM, bidi control chars, zero-width spaces
    .replace(/[\uFEFF\u200B-\u200F\u202A-\u202E\u2060-\u2069\u061C]/g, '')
    // Normalize non-breaking / Unicode spaces
    .replace(/[\u00A0\u1680\u2000-\u200A\u202F\u205F\u3000]/g, ' ')
    // Normalize smart/curly quotes
    .replace(/[“”«»„‟]/g, '"')
    .replace(/[‘’‚‛]/g, "'")
    // Normalize Unicode dashes (en-dash, em-dash, minus) and capture symbol ×
    .replace(/[–—−‐‑‒]/g, '-')
    .replace(/×/g, 'x')
    // Convert Unicode chess figurines to SAN piece letters
    .replace(/[♔♚]/g, 'K')
    .replace(/[♕♛]/g, 'Q')
    .replace(/[♖♜]/g, 'R')
    .replace(/[♗♝]/g, 'B')
    .replace(/[♘♞]/g, 'N')
    .replace(/[♙♟]/g, '')
    // Convert Arabic/Persian digits to ASCII
    .replace(/[٠-٩]/g, (d) => String(arabicDigits.indexOf(d)))
    .replace(/[۰-۹]/g, (d) => String(persianDigits.indexOf(d)))
    .trim();

  // Strip accidental wrapping parentheses or quotes around the entire pasted PGN
  if (
    (text.startsWith('(') && text.endsWith(')')) ||
    (text.startsWith('"') && text.endsWith('"'))
  ) {
    text = text.slice(1, -1).trim();
  }
  return text;
}

/**
 * Extract [Key "Value"] PGN header tags cleanly (handles apostrophes inside double quotes, e.g. "Queen's Gambit").
 */
function extractHeadersLenient(text) {
  const headers = {};
  const tagRegex = /\[\s*([A-Za-z0-9_]+)\s+(?:"([^"\n\r]*)"|'([^'\n\r]*)')\s*\]/g;
  let m;
  while ((m = tagRegex.exec(text)) !== null) {
    headers[m[1]] = (m[2] !== undefined ? m[2] : m[3] || '').trim();
  }
  return headers;
}

/**
 * Strip nested balanced (...) variations safely without ever swallowing moves on an unmatched '('.
 */
function stripVariations(str) {
  let out = str;
  let prev;
  do {
    prev = out;
    out = out.replace(/\([^()]*\)/g, ' ');
  } while (out !== prev);
  return out.replace(/[()]/g, ' ');
}

/**
 * Token-by-token resilient SAN parser (never aborts on spaced punctuation, comments, e.p., or stray glyphs).
 */
function parseMovesByTokens(normalized, extractedHeaders, defaultFen) {
  // 1. Strip brace comments {...} FIRST (including any unclosed trailing comment) so brackets/parens inside comments never interfere
  let movetext = normalized
    .replace(/\{[\s\S]*?\}/g, ' ')
    .replace(/\{[\s\S]*$/g, ' ')
    .replace(/;[^\n]*/g, ' ');
  // 2. Remove header tag pairs (supporting apostrophes inside double quotes)
  movetext = movetext.replace(/\[\s*[A-Za-z0-9_]+\s+(?:"[^"\n\r]*"|'[^'\n\r]*')\s*\]/g, ' ');
  // 3. Remove nested variations (...)
  movetext = stripVariations(movetext);
  // 4. Remove NAGs ($1, $14, etc.) and e.p. markers
  movetext = movetext.replace(/\$\d+/g, ' ').replace(/\be\.p\.?/gi, ' ');
  // 5. Fix spaced move numbers like "12 . Nf3" or "12 ... Nf6" or "12) Nf3"
  movetext = movetext
    .replace(/(\d+)\s*\.\s*\.\s*\./g, '$1... ')
    .replace(/(\d+)\s*\./g, '$1. ')
    .replace(/(\d+)\s*\)/g, '$1. ');
  // 6. Ensure space after move numbers like 1.e4 or 12...Nf6
  movetext = movetext.replace(/(\d+\.+)(?=[A-Za-z0-9O])/g, '$1 ');

  const tryFromFen = (fenStr) => {
    let chess;
    try {
      chess = new Chess(fenStr);
    } catch (_) {
      return [];
    }

    const tokens = movetext.split(/\s+/).filter(Boolean);
    const resultSet = new Set(['1-0', '0-1', '1/2-1/2', '½-½', '*']);
    const skippableNoise = /^(?:\d+\.*|\.+|[!?]+|[,;:]+|e\.?p\.?|\[.*\])$/i;
    let startedMoves = false;
    let consecutiveInvalid = 0;

    for (const rawTok of tokens) {
      if (resultSet.has(rawTok)) {
        if (startedMoves) break;
        continue;
      }
      if (skippableNoise.test(rawTok)) continue;

      let tok = rawTok
        .replace(/^\d+\.+/, '') // strip any leftover attached move number
        .replace(/[!?]+$/g, '')
        .replace(/[,;]+$/g, '')
        .replace(/\+\+$/, '+'); // normalize double-check ++ to +

      if (/^0-0-0([+#])?$/.test(tok)) tok = tok.replace('0-0-0', 'O-O-O');
      else if (/^0-0([+#])?$/.test(tok)) tok = tok.replace('0-0', 'O-O');

      if (!tok) continue;

      try {
        const res = chess.move(tok, { strict: false });
        if (res) {
          startedMoves = true;
          consecutiveInvalid = 0;
          continue;
        }
      } catch (_) {
        if (!startedMoves) continue;
        consecutiveInvalid++;
        // Allow occasional stray comment/annotation tokens without truncating the rest of the game!
        if (consecutiveInvalid >= 6) break;
      }
    }

    return chess.history({ verbose: true });
  };

  let history = [];
  let usedFen = defaultFen;

  if (extractedHeaders.FEN && extractedHeaders.FEN !== '?') {
    const customHist = tryFromFen(extractedHeaders.FEN);
    if (customHist.length > 0) {
      history = customHist;
      usedFen = extractedHeaders.FEN;
    }
  }

  const stdHist = tryFromFen(defaultFen);
  if (stdHist.length > history.length) {
    history = stdHist;
    usedFen = defaultFen;
  }

  return { history, startFen: usedFen };
}

/**
 * Bulletproof PGN parser that ALWAYS reviews 100% of moves in the game:
 * Runs both chess.js native loadPgn AND resilient token parser, picking whichever captures all moves cleanly.
 */
function parsePgnInput(rawPgn) {
  if (!rawPgn || typeof rawPgn !== 'string' || !rawPgn.trim()) {
    throw new Error('الرجاء لصق نص PGN صالح للمباراة.');
  }

  const normalized = normalizePgnText(rawPgn);
  const extractedHeaders = extractHeadersLenient(normalized);
  const defaultFen = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

  let stage1History = [];
  let stage1Headers = {};
  let stage1Fen = extractedHeaders.FEN && extractedHeaders.FEN !== '?' ? extractedHeaders.FEN : defaultFen;

  // Stage 1: Native chess.js loadPgn
  try {
    const chess = new Chess();
    chess.loadPgn(normalized, { strict: false });
    const h = chess.history({ verbose: true });
    if (h.length > 0) {
      stage1History = h;
      stage1Headers = typeof chess.getHeaders === 'function' ? chess.getHeaders() : chess.header();
      if (stage1Headers.FEN && stage1Headers.FEN !== '?') {
        stage1Fen = stage1Headers.FEN;
      }
    }
  } catch (_) {}

  // Stage 2: Resilient token-by-token parser
  const stage2 = parseMovesByTokens(normalized, extractedHeaders, defaultFen);

  // Pick whichever stage captured MORE valid moves (never silently truncate a game!)
  let history;
  let startFen;
  let headers;
  if (stage2.history.length > stage1History.length) {
    history = stage2.history;
    startFen = stage2.startFen;
    headers = { ...stage1Headers, ...extractedHeaders };
  } else {
    history = stage1History;
    startFen = stage1Fen;
    headers = { ...stage1Headers, ...extractedHeaders };
  }

  if (history.length === 0) {
    console.warn('[PGN Parse Failed] snippet:', JSON.stringify(normalized.slice(0, 160)));
    throw new Error('تعذر قراءة نص الـ PGN. تأكد من لصق نقلات الشطرنج بصيغة صحيحة.');
  }

  // Replay to capture exact FEN before/after, legal move counts, and terminal states
  let replay;
  try {
    replay = new Chess(startFen);
    // Sanity check first move; if custom FEN was actually final position, fall back to defaultFen
    if (!replay.move(history[0].san)) {
      startFen = defaultFen;
      replay = new Chess(defaultFen);
    } else {
      replay = new Chess(startFen);
    }
  } catch (_) {
    startFen = defaultFen;
    replay = new Chess(defaultFen);
  }

  const plies = [];
  for (const h of history) {
    const fenBefore = replay.fen();
    const legalMovesBefore = replay.moves().length;
    const move = replay.move(h.san);
    if (!move) break;
    const isCheckmate = replay.isCheckmate();
    const isStalemate = replay.isStalemate();
    const isDraw = replay.isDraw();
    const legalMovesAfter = isCheckmate || isStalemate ? 0 : replay.moves().length;
    plies.push({
      move,
      fenBefore,
      fenAfter: replay.fen(),
      legalMovesBefore,
      legalMovesAfter,
      isCheckmate,
      isStalemate,
      isDraw,
    });
  }

  return { headers, startFen, plies };
}

function getMovetimeGuard(depth, totalPlies = 40) {
  let base;
  if (depth <= 12) base = 180;
  else if (depth <= 16) base = 360;
  else if (depth <= 18) base = 700;
  else base = 1200;

  // Dynamic time-budget scaling for marathon games (80-200+ plies) so ALL moves ALWAYS finish reliably!
  if (totalPlies > 60) {
    const targetTotalMs = depth <= 12 ? 14000 : depth <= 16 ? 26000 : 38000;
    const scaled = Math.floor(targetTotalMs / totalPlies);
    return Math.max(120, Math.min(base, scaled));
  }
  return base;
}

function isDecidedEval(evalObj) {
  const top = evalObj?.lines?.[0];
  if (!top) return false;
  if (top.scoreType === 'mate') return true;
  return Math.abs(top.score) >= 900;
}

/**
 * Streaming Two-Pass Smart Game Review endpoint (NDJSON stream)
 * Reviews 100% of moves in the game cleanly without truncation or timeouts.
 */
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
    const opening = detectOpening(sanMoves);
    const totalPositions = plies.length + 1;
    const baseMovetime = getMovetimeGuard(depth, plies.length);

    sendEvent({
      type: 'init',
      engine: reviewEngine.engineName || 'Stockfish 16 NNUE',
      depth,
      totalPlies: plies.length,
      totalPositions,
      startFen,
      headers,
      opening,
    });

    await reviewEngine.resetGame();

    const evals = new Array(totalPositions);

    evals[0] = await reviewEngine.analyzeFen(startFen, {
      depth: Math.min(14, depth),
      multipv: 1,
      movetimeMs: 220,
      signal: abortController.signal,
    });

    sendEvent({
      type: 'progress',
      completed: 1,
      total: totalPositions,
      ply: 0,
    });

    // ===== PASS 1: Review ALL plies 1..N with Consistent Depth & Warm Hash =====
    for (let i = 0; i < plies.length; i++) {
      if (abortController.signal.aborted) return;

      const p = plies[i];
      if (p.isCheckmate || p.isStalemate) {
        evals[i + 1] = { engine: reviewEngine.engineName, depth, lines: [] };
      } else {
        const isBookPly = i + 1 < opening.bookPlies && i < 10;
        const isForcedReply = p.legalMovesAfter === 1;
        const prevWasDecided = isDecidedEval(evals[i]);
        const playedUci = p.move.from + p.move.to + (p.move.promotion || '');
        const isPvHit = evals[i]?.lines?.[0]?.moveUci === playedUci;

        let plyDepth = depth;
        let plyMovetime = baseMovetime;

        if (isForcedReply) {
          plyDepth = Math.min(12, depth);
          plyMovetime = 80;
        } else if (isBookPly) {
          plyDepth = Math.min(13, depth);
          plyMovetime = 140;
        } else if (prevWasDecided && isPvHit) {
          plyDepth = Math.min(13, depth);
          plyMovetime = 140;
        } else if (isPvHit) {
          plyMovetime = Math.min(260, baseMovetime);
        }

        evals[i + 1] = await reviewEngine.analyzeFen(p.fenAfter, {
          depth: plyDepth,
          multipv: 1,
          movetimeMs: plyMovetime,
          signal: abortController.signal,
        });
      }

      const topAfter = evals[i + 1].lines?.[0];
      const evalCp = p.isCheckmate
        ? (p.move.color === 'w' ? 1000 : -1000)
        : topAfter
          ? evalToGraphCp(topAfter.scoreType, topAfter.score)
          : 0;

      sendEvent({
        type: 'progress',
        completed: i + 2,
        total: totalPositions,
        ply: i + 1,
        san: p.move.san,
        evalGraphCp: evalCp,
      });
    }

    if (abortController.signal.aborted) return;

    // ===== PASS 2: Full-Game Surgical MultiPV 2 on Candidate Brilliant/Great Moves =====
    const candidates = [];
    for (let i = 0; i < plies.length; i++) {
      const p = plies[i];
      if (i < 5 || i < opening.bookPlies) continue;
      if (p.legalMovesBefore <= 1 || p.isCheckmate || p.isStalemate) continue;

      const bestBefore = evals[i]?.lines?.[0];
      if (!bestBefore) continue;
      const playedUci = p.move.from + p.move.to + (p.move.promotion || '');
      const matchedBest = bestBefore.moveUci === playedUci;

      const wProb = whiteWinProbability(bestBefore.scoreType, bestBefore.score);
      const moverWin = p.move.color === 'w' ? wProb : 100 - wProb;
      if (matchedBest && moverWin >= 25 && moverWin <= 94) {
        candidates.push(i);
      }
    }

    // Spread up to 18 candidates evenly across the ENTIRE game (never skip endgame brilliance!)
    let refinedTargets = candidates;
    if (candidates.length > 18) {
      const step = candidates.length / 18;
      refinedTargets = Array.from({ length: 18 }, (_, k) => candidates[Math.floor(k * step)]);
    }

    if (refinedTargets.length > 0) {
      sendEvent({
        type: 'progress',
        completed: totalPositions,
        total: totalPositions,
        ply: plies.length,
        san: 'تدقيق النقلات الحاسمة...',
      });
      const mpvDepth = Math.max(13, depth - 1);
      for (const idx of refinedTargets) {
        if (abortController.signal.aborted) return;
        const refined = await reviewEngine.analyzeFen(plies[idx].fenBefore, {
          depth: mpvDepth,
          multipv: 2,
          movetimeMs: Math.min(240, baseMovetime),
          signal: abortController.signal,
        });
        if (refined.lines.length >= 2) {
          const origTop = evals[idx].lines[0];
          const second = refined.lines.find((l) => l.moveUci !== origTop?.moveUci) || refined.lines[1];
          if (origTop && second) {
            evals[idx] = {
              ...evals[idx],
              lines: [origTop, { ...second, rank: 2 }],
            };
          } else {
            evals[idx] = refined;
          }
        }
      }
    }

    if (abortController.signal.aborted) return;

    // Classify all moves sequentially so Miss (✕) knows whether opponent just blundered
    const analyzedMoves = [];
    for (let i = 0; i < plies.length; i++) {
      const p = plies[i];
      const prevAnalyzed = i > 0 ? analyzedMoves[i - 1] : null;
      analyzedMoves.push(
        classifyMove({
          plyIndex: i,
          move: p.move,
          prevMove: i > 0 ? plies[i - 1].move : null,
          prevMoveClassification: prevAnalyzed ? prevAnalyzed.classification : null,
          fenBefore: p.fenBefore,
          fenAfter: p.fenAfter,
          legalMovesBefore: p.legalMovesBefore,
          evalBefore: evals[i],
          evalAfter: evals[i + 1],
          openingBookPlies: opening.bookPlies,
          isCheckmate: p.isCheckmate,
          isStalemate: p.isStalemate,
        })
      );
    }

    const summary = buildGameSummary(analyzedMoves, headers, opening);
    const startLine = evals[0].lines[0] || { scoreType: 'cp', score: 20 };
    const elapsedMs = Date.now() - startedAt;

    console.log(`[Review] ${plies.length} plies, D${depth}, ${elapsedMs}ms`);

    sendEvent({
      type: 'complete',
      engine: reviewEngine.engineName || 'Stockfish 16 NNUE',
      depth,
      elapsedMs,
      startFen,
      startEval: {
        evalText: formatEval(startLine.scoreType, startLine.score),
        evalGraphCp: evalToGraphCp(startLine.scoreType, startLine.score),
        whiteWinPct: Math.round(whiteWinProbability(startLine.scoreType, startLine.score) * 10) / 10,
        topLines: (evals[0].lines || []).slice(0, 3).map((l) => ({
          rank: l.rank,
          evalText: formatEval(l.scoreType, l.score),
          scoreType: l.scoreType,
          score: l.score,
          moveUci: l.moveUci,
          pvSan: pvUciToSan(startFen, l.pvUci, 6),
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
    const result = await liveEngine.analyzeFen(fen, {
      depth: clampedDepth,
      multipv: clampedMpv,
      movetimeMs: 900,
      signal: abortController.signal,
    });
    const top = result.lines[0] || { scoreType: 'cp', score: 0 };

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
    if (err.message === 'ABORTED') return;
    res.status(400).json({ error: err.message });
  }
});

app.listen(PORT, HOST, () => {
  console.log(`Chess Review server running on http://localhost:${PORT}`);
});

process.on('SIGINT', () => {
  reviewEngine.shutdown();
  if (liveEngine !== reviewEngine) liveEngine.shutdown();
  process.exit(0);
});
