const { Chess } = require('chess.js');
const { detectOpening } = require('./openings');

const PIECE_VALUES = {
  p: 1,
  n: 3,
  b: 3,
  r: 5,
  q: 9,
  k: 0,
};

const CLASSIFICATION_META = {
  brilliant: {
    key: 'brilliant',
    symbol: '!!',
    labelAr: 'عبقرية',
    labelEn: 'Brilliant',
    color: '#1baca6',
  },
  great: {
    key: 'great',
    symbol: '!',
    labelAr: 'رائعة',
    labelEn: 'Great',
    color: '#5c8bb0',
  },
  best: {
    key: 'best',
    symbol: '★',
    labelAr: 'الأفضل',
    labelEn: 'Best',
    color: '#96bc4b',
  },
  excellent: {
    key: 'excellent',
    symbol: '✓',
    labelAr: 'ممتازة',
    labelEn: 'Excellent',
    color: '#81b64c',
  },
  good: {
    key: 'good',
    symbol: '✓',
    labelAr: 'جيدة',
    labelEn: 'Good',
    color: '#95af8a',
  },
  book: {
    key: 'book',
    symbol: '📖',
    labelAr: 'كتابية',
    labelEn: 'Book',
    color: '#a88865',
  },
  inaccuracy: {
    key: 'inaccuracy',
    symbol: '?!',
    labelAr: 'غير دقيقة',
    labelEn: 'Inaccuracy',
    color: '#f7c631',
  },
  mistake: {
    key: 'mistake',
    symbol: '?',
    labelAr: 'خطأ',
    labelEn: 'Mistake',
    color: '#e58f2a',
  },
  miss: {
    key: 'miss',
    symbol: '✕',
    labelAr: 'فرصة ضائعة',
    labelEn: 'Miss',
    color: '#ff7769',
  },
  blunder: {
    key: 'blunder',
    symbol: '??',
    labelAr: 'خطأ فادح',
    labelEn: 'Blunder',
    color: '#ca3431',
  },
};

/**
 * Convert score (from White's perspective) to White's Expected Points / Win% in [0, 100].
 * Standard Lichess / Chess.com logistic curve calibrated against millions of games.
 */
function whiteWinProbability(scoreType, score) {
  if (scoreType === 'mate') {
    if (score > 0) return 100;
    if (score < 0) return 0;
    return 50;
  }
  const clamped = Math.max(-2500, Math.min(2500, score));
  const prob = 50 + 50 * (2 / (1 + Math.exp(-0.00368208 * clamped)) - 1);
  return Math.max(0, Math.min(100, prob));
}

function moverWinProbability(scoreType, score, moverColor) {
  const wProb = whiteWinProbability(scoreType, score);
  return moverColor === 'w' ? wProb : 100 - wProb;
}

/**
 * Per-move accuracy (0..100) matching Lichess / Chess.com CAPS exponential decay from Expected Points Loss.
 */
function computeMoveAccuracy(wpLoss) {
  if (wpLoss <= 0.1) return 100;
  const raw = 103.1668 * Math.exp(-0.04354 * wpLoss) - 3.1669;
  return Math.max(0, Math.min(100, raw));
}

function formatEval(scoreType, score) {
  if (scoreType === 'mate') {
    if (score === 0) return '0.0';
    return score > 0 ? `M${score}` : `-M${Math.abs(score)}`;
  }
  const pawns = score / 100;
  if (Math.abs(pawns) < 0.05) return '0.0';
  return (pawns > 0 ? '+' : '') + pawns.toFixed(1);
}

function evalToGraphCp(scoreType, score) {
  if (scoreType === 'mate') {
    return score > 0 ? 1000 : -1000;
  }
  return Math.max(-1000, Math.min(1000, score));
}

function getMaterial(fen) {
  const boardPart = fen.split(' ')[0];
  let w = 0;
  let b = 0;
  for (const ch of boardPart) {
    const lower = ch.toLowerCase();
    if (PIECE_VALUES[lower] !== undefined) {
      if (ch === ch.toUpperCase()) w += PIECE_VALUES[lower];
      else b += PIECE_VALUES[lower];
    }
  }
  return { w, b, diff: w - b };
}

function uciToSan(fen, uci) {
  if (!uci || uci.length < 4) return '';
  try {
    const chess = new Chess(fen);
    const moveObj = { from: uci.slice(0, 2), to: uci.slice(2, 4) };
    if (uci.length >= 5) moveObj.promotion = uci[4];
    const res = chess.move(moveObj);
    return res ? res.san : uci;
  } catch (_) {
    return uci;
  }
}

function pvUciToSan(fen, pvUci, maxMoves = 6) {
  if (!Array.isArray(pvUci) || pvUci.length === 0) return [];
  const chess = new Chess(fen);
  const sans = [];
  for (let i = 0; i < Math.min(pvUci.length, maxMoves); i++) {
    const uci = pvUci[i];
    if (!uci || uci.length < 4) break;
    try {
      const m = chess.move({
        from: uci.slice(0, 2),
        to: uci.slice(2, 4),
        promotion: uci.length >= 5 ? uci[4] : undefined,
      });
      if (!m) break;
      sans.push(m.san);
    } catch (_) {
      break;
    }
  }
  return sans;
}

/**
 * Strict Chess.com-style sacrifice detector:
 * True ONLY if the mover offers a genuine net material sacrifice (>= 2 pawns)
 * of a non-pawn piece (N/B/R/Q) where opponent's best/legal capture wins real material
 * and the mover isn't just making an equal trade or escaping a trapped piece trivially.
 */
function isGenuinePieceSacrifice(fenBefore, fenAfter, move, pvAfterUci) {
  try {
    const pieceVal = PIECE_VALUES[move.piece] || 0;
    if (pieceVal < 3) return false;

    const capturedVal = move.captured ? PIECE_VALUES[move.captured] || 0 : 0;
    // Capturing equal or greater value is a trade/capture, not a sacrifice
    if (capturedVal >= pieceVal) return false;

    const chessAfter = new Chess(fenAfter);
    const legalReplies = chessAfter.moves({ verbose: true });
    const capturesOnDest = legalReplies.filter((r) => r.to === move.to);
    if (capturesOnDest.length === 0) return false;

    // Evaluate whether taking our moved piece leaves us down >= 2 pawns after best immediate recapture
    const candidateCapture =
      pvAfterUci && pvAfterUci[0] && pvAfterUci[0].slice(2, 4) === move.to
        ? capturesOnDest.find(
            (r) => r.from === pvAfterUci[0].slice(0, 2) && r.to === pvAfterUci[0].slice(2, 4)
          ) || capturesOnDest[0]
        : capturesOnDest[0];

    const sim = new Chess(fenAfter);
    const cap = sim.move(candidateCapture);
    if (!cap) return false;

    const matBefore = getMaterial(fenBefore);
    const matAfterCap = getMaterial(sim.fen());
    const mover = move.color;
    const netDiffAfterCap =
      mover === 'w'
        ? (matAfterCap.w - matAfterCap.b) - (matBefore.w - matBefore.b)
        : (matAfterCap.b - matAfterCap.w) - (matBefore.b - matBefore.w);

    if (netDiffAfterCap > -2) return false;

    // Check if an immediate recapture on move.to restores material balance
    const recaps = sim.moves({ verbose: true }).filter((m) => m.to === move.to);
    if (recaps.length === 0) return true;

    // Even with a recapture, if we still end down >= 2 pawns (e.g. exchange sacrifice Rxe6 fxe6 or Q sac)
    const attackerVal = PIECE_VALUES[cap.piece] || 0;
    if (pieceVal - capturedVal - attackerVal >= 2) return true;

    return false;
  } catch (_) {
    return false;
  }
}

/**
 * Check if the move is a trivial obvious recapture (e.g. opponent just took our queen/rook and we take back)
 * Chess.com does NOT award Great (!) for obvious forced recaptures.
 */
function isTrivialRecapture(fenBefore, move, prevMove) {
  if (!move.captured || !prevMove) return false;
  if (move.to !== prevMove.to) return false;
  const capturedVal = PIECE_VALUES[move.captured] || 0;
  const movedVal = PIECE_VALUES[move.piece] || 0;
  // Taking back on the exact square the opponent just captured on, with equal or lower value piece
  return prevMove.captured && capturedVal >= 3 && movedVal <= capturedVal + 1;
}

/**
 * Detect if the player simply hung their moved piece (Queen/Rook/Bishop/Knight) for free
 * (opponent's best reply captures it on move.to for net material loss >= 3 pawns).
 */
function getDirectHangingLoss(fenBefore, fenAfter, move, pvAfterUci) {
  try {
    const pieceVal = PIECE_VALUES[move.piece] || 0;
    if (pieceVal < 3 || !pvAfterUci || pvAfterUci.length === 0) return 0;
    const replyUci = pvAfterUci[0];
    if (!replyUci || replyUci.slice(2, 4) !== move.to) return 0;

    const sim = new Chess(fenAfter);
    const cap = sim.move({
      from: replyUci.slice(0, 2),
      to: replyUci.slice(2, 4),
      promotion: replyUci[4],
    });
    if (!cap) return 0;

    const matBefore = getMaterial(fenBefore);
    const matAfterCap = getMaterial(sim.fen());
    const mover = move.color;
    const netDiff =
      mover === 'w'
        ? (matAfterCap.w - matAfterCap.b) - (matBefore.w - matBefore.b)
        : (matAfterCap.b - matAfterCap.w) - (matBefore.b - matBefore.w);
    if (netDiff >= -2) return 0;

    // Check if mover has an immediate recapture on move.to that wins back the capturing piece
    const recaps = sim.moves({ verbose: true }).filter((m) => m.to === move.to);
    const recapVal = recaps.length > 0 ? PIECE_VALUES[cap.piece] || 0 : 0;
    const netLoss = Math.abs(netDiff) - recapVal;
    return Math.max(0, netLoss);
  } catch (_) {
    return 0;
  }
}

/**
 * Classify a single move using strict Chess.com Expected Points Loss (EPL) thresholds
 * and accurate Great (!), Brilliant (!!), and Miss (✕) criteria.
 */
function classifyMove({
  plyIndex,
  move,
  prevMove = null,
  prevMoveClassification = null,
  fenBefore,
  fenAfter,
  legalMovesBefore = 20,
  evalBefore,
  evalAfter,
  openingBookPlies,
  isCheckmate,
  isStalemate,
}) {
  const mover = move.color;
  const playedUci = move.from + move.to + (move.promotion || '');

  const bestLine = evalBefore.lines[0] || {
    scoreType: 'cp',
    score: 0,
    moveUci: playedUci,
    pvUci: [playedUci],
  };
  const secondLine = evalBefore.lines[1] || null;

  let afterScoreType, afterScore, afterPv;
  if (isCheckmate) {
    afterScoreType = 'mate';
    afterScore = mover === 'w' ? 1 : -1;
    afterPv = [];
  } else if (isStalemate) {
    afterScoreType = 'cp';
    afterScore = 0;
    afterPv = [];
  } else if (evalAfter.lines[0]) {
    afterScoreType = evalAfter.lines[0].scoreType;
    afterScore = evalAfter.lines[0].score;
    afterPv = evalAfter.lines[0].pvUci || [];
  } else {
    afterScoreType = bestLine.scoreType;
    afterScore = bestLine.score;
    afterPv = [];
  }

  const winBefore = moverWinProbability(bestLine.scoreType, bestLine.score, mover);
  const winAfter = isCheckmate
    ? 100
    : moverWinProbability(afterScoreType, afterScore, mover);

  const isTopEngineMove = bestLine.moveUci === playedUci;
  const cpBefore =
    bestLine.scoreType === 'mate'
      ? (bestLine.score > 0 ? 1200 : -1200) * (mover === 'w' ? 1 : -1)
      : bestLine.score * (mover === 'w' ? 1 : -1);
  const cpAfter =
    afterScoreType === 'mate'
      ? (afterScore > 0 ? 1200 : -1200) * (mover === 'w' ? 1 : -1)
      : afterScore * (mover === 'w' ? 1 : -1);
  const cpLoss = isTopEngineMove ? 0 : Math.max(0, cpBefore - cpAfter);

  let wpLoss = isTopEngineMove ? 0 : Math.max(0, winBefore - winAfter);

  const stillCrushing =
    isCheckmate ||
    (afterScoreType === 'mate' && ((mover === 'w' && afterScore > 0) || (mover === 'b' && afterScore < 0))) ||
    cpAfter >= 600;
  const wasAlreadyMated =
    bestLine.scoreType === 'mate' &&
    ((mover === 'w' && bestLine.score < 0) || (mover === 'b' && bestLine.score > 0));

  // Direct hanging-piece guard (e.g. 9... Qxd5 hanging Queen to 10. Nxd5 even if already down material!)
  const hangingLoss =
    !isTopEngineMove && !stillCrushing && !wasAlreadyMated && cpAfter < 150
      ? getDirectHangingLoss(fenBefore, fenAfter, move, afterPv)
      : 0;

  if (hangingLoss >= 5) {
    wpLoss = Math.max(wpLoss, 28);
  } else if (hangingLoss >= 3) {
    wpLoss = Math.max(wpLoss, 16);
  } else if (!isTopEngineMove && !stillCrushing && !wasAlreadyMated && legalMovesBefore > 1 && cpBefore > -700) {
    if (cpLoss >= 450) {
      wpLoss = Math.max(wpLoss, 24);
    } else if (cpLoss >= 230) {
      wpLoss = Math.max(wpLoss, 13);
    } else if (cpLoss >= 120 && cpBefore > -450) {
      wpLoss = Math.max(wpLoss, 6.5);
    }
  }

  const accuracy = computeMoveAccuracy(wpLoss);

  let secondMoveGap = 0;
  let winSecond = null;
  if (secondLine) {
    winSecond = moverWinProbability(secondLine.scoreType, secondLine.score, mover);
    secondMoveGap = Math.max(0, winBefore - winSecond);
  }

  // Forced mate checks (only flag allowedForcedMate as blunder if position wasn't already dead lost)
  const wasForcedMateForMover =
    bestLine.scoreType === 'mate' &&
    ((mover === 'w' && bestLine.score > 0) || (mover === 'b' && bestLine.score < 0));
  const stillForcedMateForMover =
    isCheckmate ||
    (afterScoreType === 'mate' &&
      ((mover === 'w' && afterScore > 0) || (mover === 'b' && afterScore < 0)));
  const allowedForcedMate =
    !wasAlreadyMated &&
    winBefore >= 8 &&
    afterScoreType === 'mate' &&
    ((mover === 'w' && afterScore < 0) || (mover === 'b' && afterScore > 0));

  const sacrifice = isGenuinePieceSacrifice(fenBefore, fenAfter, move, afterPv);
  const trivialRecap = isTrivialRecapture(fenBefore, move, prevMove);

  // ===== Strict Chess.com Expected Points Loss Classification =====
  let classification = 'good';

  if (plyIndex < openingBookPlies && wpLoss <= 3.5) {
    classification = 'book';
  } else if (
    // BRILLIANT (!!): Genuine piece sacrifice that is best/near-best, keeps a good/winning position,
    // and isn't redundant in an already-overwhelming non-mate position.
    sacrifice &&
    (isTopEngineMove || wpLoss <= 1.5) &&
    winAfter >= 50 &&
    !trivialRecap &&
    (stillForcedMateForMover || winBefore < 92 || secondMoveGap >= 8)
  ) {
    classification = 'brilliant';
  } else if (
    // GREAT (!): The ONLY move that wins or saves the position (>= 20% win gap over 2nd-best),
    // not a forced single legal move, not a trivial recapture, not an already-crushing +6 position.
    !isCheckmate &&
    legalMovesBefore > 1 &&
    !trivialRecap &&
    plyIndex >= 6 &&
    (isTopEngineMove || wpLoss <= 0.8) &&
    secondLine !== null &&
    secondMoveGap >= 20 &&
    winBefore <= 92 &&
    winAfter >= 45
  ) {
    classification = 'great';
  } else if (isCheckmate || isTopEngineMove || wpLoss <= 0.5) {
    classification = 'best';
  } else if (wpLoss <= 2.0) {
    classification = 'excellent';
  } else if (wpLoss <= 5.0) {
    classification = 'good';
  } else if (wpLoss <= 10.0 && !allowedForcedMate && !(wasForcedMateForMover && !stillForcedMateForMover)) {
    classification = 'inaccuracy';
  } else if (
    // MISS (✕): Missed a forced checkmate OR failed to punish an opponent's blunder/mistake
    // OR threw away a clear winning edge (>= 68% win) down to roughly equal (>= 42%), NOT losing!
    !allowedForcedMate &&
    ((wasForcedMateForMover && !stillForcedMateForMover && winAfter >= 45) ||
      (winBefore >= 68 &&
        winAfter >= 42 &&
        wpLoss >= 12 &&
        (prevMoveClassification === 'blunder' || prevMoveClassification === 'mistake' || wpLoss >= 16)))
  ) {
    classification = 'miss';
  } else if (wpLoss <= 20.0 && !allowedForcedMate) {
    classification = 'mistake';
  } else {
    classification = 'blunder';
  }

  const bestMoveSan = uciToSan(fenBefore, bestLine.moveUci);
  const bestLineSan = pvUciToSan(fenBefore, bestLine.pvUci, 6);

  const topLinesAfter = (evalAfter.lines || []).slice(0, 3).map((l) => ({
    rank: l.rank,
    evalText: formatEval(l.scoreType, l.score),
    scoreType: l.scoreType,
    score: l.score,
    moveUci: l.moveUci,
    pvSan: pvUciToSan(fenAfter, l.pvUci, 6),
  }));

  const evalBeforeText = formatEval(bestLine.scoreType, bestLine.score);
  const evalAfterText = isCheckmate
    ? (mover === 'w' ? '1-0' : '0-1')
    : formatEval(afterScoreType, afterScore);

  const commentAr = generateCoachComment({
    classification,
    move,
    bestMoveSan,
    bestLineSan,
    isCheckmate,
    isStalemate,
    wasForcedMateForMover,
    allowedForcedMate,
    evalBeforeText,
    evalAfterText,
  });

  return {
    ply: plyIndex + 1,
    moveNumber: Math.floor(plyIndex / 2) + 1,
    color: mover,
    san: move.san,
    uci: playedUci,
    from: move.from,
    to: move.to,
    piece: move.piece,
    captured: move.captured || null,
    fenBefore,
    fenAfter,
    evalScoreType: afterScoreType,
    evalScore: afterScore,
    evalBeforeText,
    evalText: evalAfterText,
    evalGraphCp: isCheckmate ? (mover === 'w' ? 1000 : -1000) : evalToGraphCp(afterScoreType, afterScore),
    whiteWinPct: isCheckmate ? (mover === 'w' ? 100 : 0) : Math.round(whiteWinProbability(afterScoreType, afterScore) * 10) / 10,
    wpLoss: Math.round(wpLoss * 10) / 10,
    cpLoss: Math.round(cpLoss),
    accuracy: Math.round(accuracy * 10) / 10,
    classification,
    badge: CLASSIFICATION_META[classification],
    bestMoveUci: bestLine.moveUci,
    bestMoveSan,
    bestLineSan,
    topLinesAfter,
    commentAr,
  };
}

const ltr = (s) => (s ? `\u2066${s}\u2069` : '');

function generateCoachComment({
  classification,
  move,
  bestMoveSan,
  bestLineSan,
  isCheckmate,
  isStalemate,
  wasForcedMateForMover,
  allowedForcedMate,
  evalBeforeText,
  evalAfterText,
}) {
  const sanLtr = ltr(move.san);
  const bestLtr = ltr(bestMoveSan);
  const evalBeforeLtr = ltr(evalBeforeText);
  const evalAfterLtr = ltr(evalAfterText);

  if (isCheckmate) {
    return `كش مات! النقلة ${sanLtr} تُنهي المباراة بانتصار حاسم.`;
  }
  if (isStalemate) {
    return `تعادل بالخنق (Stalemate)! لم يتبقَّ للخصم أي نقلة قانونية.`;
  }

  const isCastle = move.san === 'O-O' || move.san === 'O-O-O';
  const isCheck = move.san.includes('+');
  const isCapture = Boolean(move.captured);
  const continuation = bestLineSan.length > 1 ? ` (${ltr(bestLineSan.slice(0, 4).join(' '))})` : '';

  switch (classification) {
    case 'book':
      return `نقلة كتابية قياسية ضمن نظرية الافتتاح المعروفة.`;
    case 'brilliant':
      return `نقلة عبقرية!! ${sanLtr} تضحية تكتيكية مذهلة تُربك دفاع الخصم وتمنحك تفوقاً حاسماً.`;
    case 'great':
      return `نقلة رائعة! كانت ${sanLtr} النقلة الوحيدة التي تحفظ الأفضلية أو تقلب الموقف — أي بديل آخر كان سيكلّفك كثيراً.`;
    case 'best':
      if (isCastle) return `أفضل نقلة! التبييت يؤمّن الملك ويُدخل الرخ إلى اللعب في التوقيت المثالي.`;
      if (isCheck) return `أفضل نقلة! كشّ دقيق يُبقي المبادرة والضغط في يدك.`;
      if (isCapture) return `أفضل نقلة! أسرٌ في التوقيت الصحيح يحقق أقصى استفادة من الموقف.`;
      return `أفضل نقلة في الموقف وفقاً لمحرك Stockfish 16 (${evalAfterLtr}).`;
    case 'excellent':
      return `نقلة ممتازة قريبة جداً من اختيار المحرك.${bestMoveSan && bestMoveSan !== move.san ? ` الأفضل هامشياً كان ${bestLtr}.` : ''}`;
    case 'good':
      return `نقلة جيدة ومنطقية، وإن كانت ${bestLtr} أدق قليلاً${continuation}.`;
    case 'inaccuracy':
      return `نقلة غير دقيقة (التقييم تغيّر من ${evalBeforeLtr} إلى ${evalAfterLtr}). النقلة الأفضل كانت ${bestLtr}${continuation}.`;
    case 'mistake':
      return `خطأ يكلّفك جزءاً مهماً من الموقف (${evalBeforeLtr} ← ${evalAfterLtr}). كان من الأفضل لعب ${bestLtr}${continuation}.`;
    case 'miss':
      if (wasForcedMateForMover) {
        return `فرصة ذهبية ضائعة! كان لديك كش مات إجباري عبر النقلة ${bestLtr}${continuation}.`;
      }
      return `فرصة ضائعة! النقلة ${bestLtr} كانت تمنحك أفضليّة حاسمة في هذا الموقف${continuation}.`;
    case 'blunder':
      if (allowedForcedMate) {
        return `خطأ فادح! سمحت هذه النقلة للخصم بفرض كش مات إجباري. النقلة المنقذة كانت ${bestLtr}.`;
      }
      return `خطأ فادح يقلب موازين المباراة (${evalBeforeLtr} ← ${evalAfterLtr}). النقلة الأفضل كانت ${bestLtr}${continuation}.`;
    default:
      return `تقييم الموقف بعد النقلة: ${evalAfterLtr}.`;
  }
}

/**
 * Volatility-Weighted + Harmonic Game Accuracy (Lichess / Chess.com CAPS2 calibrated formula).
 * Prevents inflated scores when a player plays trivial book moves then hangs a queen.
 */
function calcCalibratedAccuracy(sideMoves, allMoves) {
  if (sideMoves.length === 0) return 0;

  // Build win-probability array across the full game to compute local position volatility
  const winSeries = [50, ...allMoves.map((m) => m.whiteWinPct)];
  const windowSize = Math.max(2, Math.min(8, Math.floor(allMoves.length / 10)));

  let weightedSum = 0;
  let weightTotal = 0;
  let harmonicDenom = 0;

  for (const m of sideMoves) {
    const idx = m.ply; // 1..N
    const start = Math.max(0, idx - Math.floor(windowSize / 2));
    const end = Math.min(winSeries.length, start + windowSize);
    const slice = winSeries.slice(start, end);
    const mean = slice.reduce((a, b) => a + b, 0) / slice.length;
    const variance = slice.reduce((a, b) => a + (b - mean) ** 2, 0) / slice.length;
    const stdDev = Math.sqrt(variance);

    // Sharp/tactical moves carry higher weight (clamped to [0.5, 12] like Lichess/CAPS2)
    const weight = Math.max(0.5, Math.min(12, stdDev));
    weightedSum += m.accuracy * weight;
    weightTotal += weight;

    // Harmonic mean penalizes blunders realistically (floor 1 instead of 12)
    harmonicDenom += 1 / Math.max(1, m.accuracy);
  }

  const volatilityMean = weightTotal > 0 ? weightedSum / weightTotal : 0;
  const harmonicMean = sideMoves.length / harmonicDenom;
  const finalAcc = (volatilityMean + harmonicMean) / 2;

  return Math.round(Math.max(0, Math.min(100, finalAcc)) * 10) / 10;
}

function buildGameSummary(analyzedMoves, headers, opening) {
  const emptyCounts = () => ({
    brilliant: 0,
    great: 0,
    best: 0,
    excellent: 0,
    good: 0,
    book: 0,
    inaccuracy: 0,
    mistake: 0,
    miss: 0,
    blunder: 0,
  });

  const stats = {
    w: { counts: emptyCounts(), moves: [] },
    b: { counts: emptyCounts(), moves: [] },
  };

  for (const m of analyzedMoves) {
    stats[m.color].counts[m.classification] = (stats[m.color].counts[m.classification] || 0) + 1;
    stats[m.color].moves.push(m);
  }

  function calcEstimatedRating(accuracy, moves, headerElo) {
    const avgCpLoss =
      moves.length > 0
        ? moves.reduce((s, m) => s + Math.min(350, m.cpLoss), 0) / moves.length
        : 60;
    let est = 250 + Math.pow(Math.max(0, accuracy) / 100, 2.4) * 2600;
    if (avgCpLoss < 15 && accuracy >= 93) est += 120;
    const parsedElo = parseInt(headerElo, 10);
    if (!Number.isNaN(parsedElo) && parsedElo >= 300 && parsedElo <= 3000) {
      est = est * 0.72 + parsedElo * 0.28;
    }
    return Math.round(Math.max(300, Math.min(3000, est)) / 50) * 50;
  }

  function calcPhases(moves) {
    const totalPlies = analyzedMoves.length;
    const openingEnd = Math.min(20, Math.max(opening.bookPlies + 4, 14));
    const endgameStart = Math.max(openingEnd + 6, Math.floor(totalPlies * 0.72));

    const openingMoves = moves.filter((m) => m.ply <= openingEnd);
    const middleMoves = moves.filter((m) => m.ply > openingEnd && m.ply <= endgameStart);
    const endMoves = moves.filter((m) => m.ply > endgameStart);

    const ratePhase = (arr) => {
      if (arr.length === 0) return null;
      const acc = calcCalibratedAccuracy(arr, analyzedMoves);
      if (acc >= 90) return { accuracy: acc, label: 'ممتاز', icon: '★', color: '#81b64c' };
      if (acc >= 80) return { accuracy: acc, label: 'جيد جداً', icon: '✓', color: '#96bc4b' };
      if (acc >= 68) return { accuracy: acc, label: 'متوسط', icon: '?!', color: '#f7c631' };
      if (acc >= 52) return { accuracy: acc, label: 'ضعيف', icon: '?', color: '#e58f2a' };
      return { accuracy: acc, label: 'حرج', icon: '??', color: '#ca3431' };
    };

    return {
      opening: ratePhase(openingMoves),
      middlegame: ratePhase(middleMoves),
      endgame: ratePhase(endMoves),
    };
  }

  const whiteAcc = calcCalibratedAccuracy(stats.w.moves, analyzedMoves);
  const blackAcc = calcCalibratedAccuracy(stats.b.moves, analyzedMoves);

  const keyMoments = analyzedMoves
    .filter((m) => ['brilliant', 'great', 'blunder', 'miss'].includes(m.classification))
    .slice(0, 10)
    .map((m) => ({
      ply: m.ply,
      moveNumber: m.moveNumber,
      color: m.color,
      san: m.san,
      classification: m.classification,
      badge: m.badge,
      evalText: m.evalText,
    }));

  const cleanHeader = (val, fallback) => (val && val !== '?' && val !== '????.??.??' ? val : fallback);

  return {
    white: {
      name: cleanHeader(headers.White, 'الأبيض'),
      elo: cleanHeader(headers.WhiteElo, ''),
      accuracy: whiteAcc,
      estimatedRating: calcEstimatedRating(whiteAcc, stats.w.moves, headers.WhiteElo),
      counts: stats.w.counts,
      phases: calcPhases(stats.w.moves),
    },
    black: {
      name: cleanHeader(headers.Black, 'الأسود'),
      elo: cleanHeader(headers.BlackElo, ''),
      accuracy: blackAcc,
      estimatedRating: calcEstimatedRating(blackAcc, stats.b.moves, headers.BlackElo),
      counts: stats.b.counts,
      phases: calcPhases(stats.b.moves),
    },
    result: headers.Result || '*',
    event: cleanHeader(headers.Event, 'مباراة شطرنج'),
    date: cleanHeader(headers.Date, ''),
    opening,
    keyMoments,
    totalPlies: analyzedMoves.length,
  };
}

module.exports = {
  CLASSIFICATION_META,
  classifyMove,
  buildGameSummary,
  detectOpening,
  formatEval,
  evalToGraphCp,
  whiteWinProbability,
  pvUciToSan,
  uciToSan,
};
