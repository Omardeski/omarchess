// A decision in an already decided position gets less weight. Calibration
// is a bounded adjustment of error odds, not a fixed deduction. Fade it
// in for short sequences and never score below the worst individual move.
export function calcCalibratedAccuracy(sideMoves) {
  let weightedLoss = 0;
  let total = 0;
  let worst = 100;
  for (const move of sideMoves) {
    if (move.forced) continue;
    const book = move.classification === 'book' ? 0.7 : 1;
    const decided = Math.abs(move.whiteBeforePct - 50) > 44;
    const weight = book * (decided ? 0.4 : 1);
    weightedLoss += weight * (100 - move.accuracy);
    total += weight;
    worst = Math.min(worst, move.accuracy);
  }
  if (!total) return null;
  const loss = weightedLoss / total;
  const factor = 1 + 1.4 * Math.min(1, Math.max(0, total - 1) / 9);
  const score = 100 * (100 - loss) / (100 + (factor - 1) * loss);
  return Math.round(Math.max(worst, score) * 10) / 10;
}

export function buildGameSummary(analyzedMoves, headers, opening) {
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
    if (!m.forced) stats[m.color].moves.push(m);
  }

  function calcEstimatedRating(accuracy, moves, headerElo) {
    if (moves.filter(m => m.classification !== 'book').length < 8) return null;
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
    // Material phase: each side starts with 12 units (Q=4, R=2, minor=1).
    const endgame = analyzedMoves.find(m => {
      const pieces = m.fenBefore.split(' ')[0].toLowerCase();
      const units = { q: 4, r: 2, b: 1, n: 1 };
      return [...pieces].reduce((sum, piece) => sum + (units[piece] || 0), 0) <= 6;
    });
    const endgameStart = endgame ? endgame.ply - 1 : analyzedMoves.length;
    const openingEnd = opening.name === 'FEN' ? 0 :
      Math.min(endgameStart, 20, Math.max(opening.bookPlies + 4, 14));

    const openingMoves = moves.filter((m) => m.ply <= openingEnd);
    const middleMoves = moves.filter((m) => m.ply > openingEnd && m.ply <= endgameStart);
    const endMoves = moves.filter((m) => m.ply > endgameStart);

    const ratePhase = (arr) => {
      if (arr.length === 0) return null;
      const acc = calcCalibratedAccuracy(arr);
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

  const whiteAcc = calcCalibratedAccuracy(stats.w.moves);
  const blackAcc = calcCalibratedAccuracy(stats.b.moves);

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
