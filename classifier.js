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
 * Logistic estimate of White’s winning chances.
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
 * Per-move accuracy (0..100) using exponential decay from Expected Points Loss.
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

// Follow legal captures on the capture square, including pinned defenders,
// x-rays and promotion. Either player may stop exchanging. A bounded budget
// returns unknown on unusually complex trees rather than asserting a sacrifice.
function exchangeEvidence(fenBefore, fenAfter, move, reply) {
  if (!reply) return null;
  const board = new Chess(fenAfter);
  let capture;
  try {
    capture = board.move({ from: reply.slice(0,2), to: reply.slice(2,4), promotion: reply[4] });
  } catch { return null; }
  if (!capture.captured || PIECE_VALUES[capture.captured] < 3) return null;
  const sign = move.color === 'w' ? 1 : -1;
  const start = getMaterial(fenBefore).diff;
  let budget = 64;
  function exchange() {
    if (--budget < 0) return NaN;
    const own = board.turn() === move.color;
    const score = sign * (getMaterial(board.fen()).diff - start);
    const choices = board.moves({ verbose: true });
    const recaps = choices.filter(m => m.to === capture.to && m.captured);
    if (!recaps.length) return score;
    let value = recaps.length === choices.length ? (own ? -Infinity : Infinity) : score;
    for (const m of recaps) {
      board.move(m);
      const next = exchange();
      board.undo();
      if (!Number.isFinite(next)) return NaN;
      value = own ? Math.max(value, next) : Math.min(value, next);
    }
    return value;
  }
  const loss = -exchange();
  if (!(loss >= 2)) return null;
  return { loss, reply: capture.san, offered: capture.to === move.to };
}

function classifyMove({
  plyIndex, move, prevMove = null, prevMoveClassification = null,
  fenBefore, fenAfter, legalMovesBefore = 20, evalBefore, evalAfter,
  openingBookPlies = 0, isCheckmate, isStalemate, isDraw = false, verification = null,
}) {
  const mover = move.color;
  const sign = mover === 'w' ? 1 : -1;
  const playedUci = move.from + move.to + (move.promotion || '');
  const original = evalBefore.lines[0];
  const after = isCheckmate ? { scoreType: 'mate', score: sign }
    : isDraw || isStalemate ? { scoreType: 'cp', score: 0 } : evalAfter.lines[0];
  if (!original || !after) throw new Error('تقييم الموقف مفقود.');
  const { scoreType: afterScoreType, score: afterScore } = after;
  const bestLine = verification?.lines[0] ?? original;
  const second = verification?.full ? verification.lines[1] : null;
  const played = verification?.playedLine ?? after;
  const chance = line => moverWinProbability(line.scoreType, line.score, mover);
  const cp = line => sign * (line.scoreType === 'mate' ? Math.sign(line.score) * 10000 : line.score);
  const winningMate = line => line.scoreType === 'mate' && cp(line) > 0;
  const losingMate = line => line.scoreType === 'mate' && cp(line) < 0;
  const forced = legalMovesBefore === 1;
  const best = forced || isCheckmate || bestLine.moveUci === playedUci;
  const winBefore = chance(bestLine);
  const winAfter = chance(played);
  const wasForcedMateForMover = winningMate(bestLine);
  const keepsMate = winningMate(played);
  const missedMate = !best && wasForcedMateForMover && !keepsMate;
  const allowedForcedMate = !best && !losingMate(bestLine) && losingMate(played);
  const cpLoss = best || (keepsMate && wasForcedMateForMover) ? 0 :
    Math.min(1200, Math.max(0, cp(bestLine) - cp(played)));
  const rawLoss = best ? 0 : Math.max(0, winBefore - winAfter);
  const gap = second ? Math.max(0, winBefore - chance(second)) : 0;
  const reply = verification?.playedLine?.pvUci?.[1] ?? after.pvUci?.[0];
  const exchange = (!best || verification?.full) && !isCheckmate
    ? exchangeEvidence(fenBefore, fenAfter, move, reply) : null;
  const recapture = Boolean(prevMove?.captured && move.captured && move.to === prevMove.to &&
    PIECE_VALUES[move.captured] >= PIECE_VALUES[prevMove.captured]);
  const hangingLoss = !best && !keepsMate && !losingMate(bestLine) && cpLoss >= 100
    ? exchange?.loss ?? 0 : 0;

  // Separate the measured probability change from pedagogical penalties.
  // A longer forced win is still a win. In already lost positions avoid
  // converting mate scores into arbitrary centipawn swings.
  let wpLoss = rawLoss;
  if (hangingLoss >= 5) wpLoss = Math.max(wpLoss, 28);
  else if (hangingLoss >= 3) wpLoss = Math.max(wpLoss, 16);
  if (allowedForcedMate) wpLoss = Math.max(wpLoss, winBefore >= 10 ? 24 : 6);
  if (missedMate && winAfter < 90) wpLoss = Math.max(wpLoss, 12);
  if (!best && bestLine.scoreType === 'cp' && played.scoreType === 'cp' &&
      cp(played) < 600 && cp(bestLine) > -450) {
    const floor = cpLoss >= 450 ? 24 : cpLoss >= 230 ? 13 : cpLoss >= 120 ? 6 : 0;
    wpLoss = Math.max(wpLoss, floor);
  }

  const unique = best && second && !forced && !recapture && !isCheckmate &&
    winAfter >= 45 && gap >= 20 && chance(second) < 65;
  const sacrifice = best && verification?.full && exchange?.offered && !forced &&
    !recapture && !isCheckmate && !isDraw && !isStalemate &&
    !['p','k'].includes(move.piece) && winAfter >= 50 &&
    (keepsMate || (gap >= 8 && chance(second) < 80));
  const missedOpportunity = (missedMate && winAfter >= 40 && winAfter < 90) ||
    (['blunder','mistake'].includes(prevMoveClassification) &&
      winBefore >= 68 && winAfter >= 40 && winAfter < 65 && rawLoss >= 12);

  let classification;
  if (forced || isCheckmate) classification = 'best';
  else if (hangingLoss >= 5 || (allowedForcedMate && winBefore >= 10)) classification = 'blunder';
  else if (plyIndex < openingBookPlies && wpLoss <= 3.5) classification = 'book';
  else if (sacrifice) classification = 'brilliant';
  else if (unique) classification = 'great';
  else if (best) classification = 'best';
  else if (missedOpportunity) classification = 'miss';
  else if (wpLoss <= 2) classification = 'excellent';
  else if (wpLoss <= 5) classification = 'good';
  else if (wpLoss <= 10) classification = 'inaccuracy';
  else if (wpLoss <= 20) classification = 'mistake';
  else classification = 'blunder';
  const accuracy = computeMoveAccuracy(wpLoss);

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

  const evalBeforeText = formatEval(original.scoreType, original.score);
  const evalAfterText = isCheckmate
    ? (mover === 'w' ? '1-0' : '0-1')
    : formatEval(afterScoreType, afterScore);

  const alternative = second ? uciToSan(fenBefore, second.moveUci) : '';
  const commentAr = forced && !isCheckmate && !isStalemate ? 'هذه هي النقلة القانونية الوحيدة. لا تدخل في حساب دقة اللاعب.'
    : hangingLoss >= 3 && !allowedForcedMate
      ? `بعد ${ltr(move.san)} يستطيع الخصم لعب ${ltr(exchange.reply)}. تبلغ خسارة التبادل نحو ${hangingLoss} نقاط مادية. كان الأفضل ${ltr(bestMoveSan)}.`
    : keepsMate && !best ? `تحافظ النقلة ${ltr(move.san)} على مات إجباري. يفضّل المحرك ${ltr(bestMoveSan)}.`
    : isDraw && !isStalemate ? 'انتهت المباراة بالتعادل.' : generateCoachComment({
    classification, alternative, gap, exchange,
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
    moveNumber: Number(fenBefore.split(' ')[5]),
    whiteBeforePct: whiteWinProbability(original.scoreType, original.score),
    color: mover,
    san: move.san,
    uci: playedUci,
    from: move.from,
    to: move.to,
    piece: move.piece,
    captured: move.captured || null,
    fenBefore,
    fenAfter,
    depth: evalAfter.depth ?? null,
    evalScoreType: afterScoreType,
    evalScore: afterScore,
    evalBeforeText,
    evalText: evalAfterText,
    evalGraphCp: isCheckmate ? (mover === 'w' ? 1000 : -1000) : evalToGraphCp(afterScoreType, afterScore),
    whiteWinPct: isCheckmate ? (mover === 'w' ? 100 : 0) : Math.round(whiteWinProbability(afterScoreType, afterScore) * 10) / 10,
    forced,
    verificationDepth: verification?.depth ?? null,
    alternative: alternative || null,
    alternativeGap: second ? Math.round(gap * 10) / 10 : null,
    rawLoss: Math.round(rawLoss * 10) / 10,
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
  classification, alternative, gap, exchange,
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
    return 'تعادل بالخنق. لا يملك الخصم نقلة قانونية.' +
      (classification === 'miss' || classification === 'blunder' ? ` كان الأفضل ${bestLtr}.` : '');
  }

  const isCastle = move.san.startsWith('O-O');
  const isCheck = move.san.includes('+');
  const isCapture = Boolean(move.captured);
  const continuation = bestLineSan.length > 1 ? ` (${ltr(bestLineSan.slice(0, 4).join(' '))})` : '';

  switch (classification) {
    case 'book':
      return `نقلة كتابية قياسية ضمن نظرية الافتتاح المعروفة.`;
    case 'brilliant':
      return `تضحية عبقرية! بعد ${sanLtr} والرد ${ltr(exchange.reply)} تتنازل عن مادة تعادل ${exchange.loss} بيادق تقريبًا. أفضل استمرار هو ${ltr(bestLineSan.slice(0, 5).join(' '))}.`;
    case 'great':
      return `نقلة رائعة! تتفوّق ${sanLtr} على ثاني أفضل خيار ${ltr(alternative)} بفارق ${Math.round(gap)} نقطة مئوية في التقدير.`;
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
        return `خطأ فادح! سمحت هذه النقلة للخصم بفرض كش مات إجباري. كان الخيار الأفضل ${bestLtr}.`;
      }
      return `خطأ فادح (${evalBeforeLtr} ← ${evalAfterLtr}). النقلة الأفضل كانت ${bestLtr}${continuation}.`;
    default:
      return `تقييم الموقف بعد النقلة: ${evalAfterLtr}.`;
  }
}

const { buildGameSummary } = require('./public/summary.mjs');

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
