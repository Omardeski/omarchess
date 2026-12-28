// Replay only the additional verification pass, keeping the baseline search
// results fixed. No Chess.com accuracy or reference values enter the search.
const fs = require('node:fs');
const path = require('node:path');
const { StockfishEngine } = require('../engine');
const { classifyMove } = require('../classifier');
const { parsePgnInput } = require('../pgn');
const { auditDecision } = require('../verification');
const [input, output, archive] = process.argv.slice(2);
const engine = new StockfishEngine({hashMb:48});
const games = JSON.parse(fs.readFileSync(archive));
async function main() {
  fs.mkdirSync(output, {recursive:true});
  for (let i=0;i<games.length;i++) {
    const file = path.join(input,i+'.json');
    const dest = path.join(output,i+'.json');
    if (fs.existsSync(dest)) continue;
    while (!fs.existsSync(file)) await new Promise(r=>setTimeout(r,1000));
    const { moves, depth, summary } = JSON.parse(fs.readFileSync(file));
    const { plies } = parsePgnInput(games[i].pgn);
    const changed = [];
    for (let j=0;j<moves.length;j++) {
      const m = moves[j], p = plies[j];
      if (p.move.lan !== m.uci) throw new Error('Replay mismatch');
      const search = (target, searchMoves) => {
        let first = j;
        while (first && moves[first].fenBefore.split(' ')[4] !== '0') first--;
        const history = moves[first].fenBefore + (first === j ? '' :
          ' moves '+moves.slice(first,j).map(x=>x.uci).join(' '));
        return engine.analyzeFen(m.fenBefore,{history,depth:target,multipv:2,searchMoves});
      };
      const verification = await auditDecision({p, preliminary:m, depth, search});
      if (!verification) continue;
      const original = j ? moves[j-1].topLinesAfter[0] : null;
      const revised = classifyMove({...p,plyIndex:j,prevMove:plies[j-1]?.move,
        prevMoveClassification:moves[j-1]?.classification, openingBookPlies:summary.opening.bookPlies,
        evalBefore:{lines:[original || verification.lines[0]]},
        evalAfter:{lines:m.topLinesAfter,depth:m.depth},verification});
      changed.push({ply:m.ply, rawLoss:revised.rawLoss, wpLoss:revised.wpLoss,
        classification:revised.classification, bestMoveUci:revised.bestMoveUci,
        accuracy:revised.accuracy, cpLoss:revised.cpLoss, verificationDepth:verification.depth});
      Object.assign(m,revised);
    }
    fs.writeFileSync(dest, JSON.stringify(changed));
    console.log(i,changed.length);
  }
}
main().finally(()=>engine.shutdown());
