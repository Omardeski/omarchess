/**
 * Volatility-Weighted + Harmonic Game Accuracy.
 * Prevents inflated scores when a player plays trivial book moves then hangs a queen.
 */
function calcCalibratedAccuracy(sideMoves, allMoves) {
  if (sideMoves.length === 0) return null;

  // Build win-probability array across the full game to compute local position volatility
  const winSeries = [allMoves[0].whiteBeforePct, ...allMoves.map((m) => m.whiteWinPct)];
  const windowSize = Math.max(2, Math.min(8, Math.floor(allMoves.length / 10)));

  let weightedSum = 0;
  let weightTotal = 0;
  let harmonicDenom = 0;
  let decisionWeight = 0;

  for (const m of sideMoves) {
    const idx = m.ply; // 1..N
    const start = Math.max(0, idx - Math.floor(windowSize / 2));
    const end = Math.min(winSeries.length, start + windowSize);
    const slice = winSeries.slice(start, end);
    const mean = slice.reduce((a, b) => a + b, 0) / slice.length;
    const variance = slice.reduce((a, b) => a + (b - mean) ** 2, 0) / slice.length;
    const stdDev = Math.sqrt(variance);

    // Sharp/tactical moves carry higher weight (clamped to [0.5, 12])
    const importance = m.classification === 'book' ? 0.35 : 1;
    const weight = importance * Math.max(0.5, Math.min(12, stdDev));
    weightedSum += m.accuracy * weight;
    weightTotal += weight;

    // Harmonic mean penalizes blunders realistically (floor 1 instead of 12)
    harmonicDenom += importance / Math.max(1, m.accuracy);
    decisionWeight += importance;
  }

  const volatilityMean = weightTotal > 0 ? weightedSum / weightTotal : 0;
  const harmonicMean = decisionWeight / harmonicDenom;
  const finalAcc = (volatilityMean + harmonicMean) / 2;

  return Math.round(Math.max(0, Math.min(100, finalAcc)) * 10) / 10;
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
