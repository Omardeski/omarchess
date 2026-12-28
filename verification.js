const { whiteWinProbability } = require('./classifier');

// Compare scores from the same root, side, depth and move history. A search
// restricted to two moves can measure loss, but cannot prove uniqueness.
async function verifyDecision({ p, before, after, depth, book, search }) {
  if (p.legalMovesBefore < 2 || p.isCheckmate || p.isDraw || p.isStalemate) return null;
  const best = before.lines[0];
  const reply = after.lines[0];
  const played = p.move.lan;
  const sign = p.move.color === 'w' ? 1 : -1;
  const chance = l => 50 + sign * (whiteWinProbability(l.scoreType, l.score) - 50);
  const swing = chance(best) - chance(reply);
  const mate = best.scoreType === 'mate' || reply.scoreType === 'mate';
  const offered = !['k','p'].includes(p.move.piece) && reply.moveUci.slice(2,4) === p.move.to;
  const matched = played === best.moveUci;
  const unstable = matched && (swing >= 5 || (mate && swing > 0));
  const critical = Math.abs(swing) >= 4 || offered || mate ||
    (best.score - reply.score) * sign >= 110;
  if (matched) {
    if (!unstable && !offered && (book || chance(best) < 40 || chance(best) > 92)) return null;
  } else if (!critical) return null;

  const target = Math.min(22, Math.max(depth, before.depth, after.depth) + (critical ? 2 : 1));
  // For a possible unique move or a reversal, consider every legal alternative.
  let full = matched || swing < -4 || (mate && chance(reply) === 100);
  let result = await search(target, full ? [] : [best.moveUci, played]);
  // A reversal in a restricted pair must beat the rest of the field too.
  if (!full && result.lines[0].moveUci === played) {
    full = true;
    result = await search(target, []);
  }
  let playedLine = result.lines.find(l => l.moveUci === played);
  if (!playedLine) {
    const pair = await search(target, [result.lines[0].moveUci, played]);
    playedLine = pair.lines.find(l => l.moveUci === played);
    // Never treat a two-candidate comparison as the best and runner-up.
    return { depth: pair.depth, full: false, lines: pair.lines, playedLine };
  }
  return { depth: result.depth, full, lines: result.lines, playedLine };
}

// Before issuing a costly verdict, reopen the entire position at a higher
// depth. In particular, a two-move shortlist may have missed a third move.
async function auditDecision({ p, preliminary, depth, search }) {
  if (p.legalMovesBefore < 2 || p.isDraw || p.isCheckmate || p.isStalemate ||
      preliminary.wpLoss < 9) return null;
  const target = Math.min(22, Math.max(15, depth + 4));
  if (preliminary.verificationDepth >= target) return null;
  const all = await search(target, []);
  const played = p.move.lan;
  const candidate = all.lines.find(l => l.moveUci === played);
  if (candidate) return { depth: all.depth, full: true, lines: all.lines, playedLine: candidate };
  const pair = await search(target, [all.lines[0].moveUci, played]);
  return { depth: pair.depth, full: false, lines: pair.lines,
    playedLine: pair.lines.find(l => l.moveUci === played) };
}

module.exports = { verifyDecision, auditDecision };
