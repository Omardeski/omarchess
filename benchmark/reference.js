// Usage: STOCKFISH_PATH=/path/to/stockfish-17.1 node benchmark/reference.js results ref
// Run independently of the production engine. Select the middle decision
// and the largest reported loss per game before looking at reference scores.
const fs = require('node:fs');
const path = require('node:path');
const { StockfishEngine } = require('../engine');
const { whiteWinProbability } = require('../classifier');
const [input, output] = process.argv.slice(2);
const engine = new StockfishEngine();
const delay = ms => new Promise(resolve => setTimeout(resolve, ms));

async function main() {
  fs.mkdirSync(output, { recursive: true });
  const name = await engine.ready();
  if (!name.includes('17.1')) throw new Error('Stockfish 17.1 required');
  for (let i=0;i<100;i++) {
    const file = path.join(input, i+'.json');
    const dest = path.join(output, i+'.json');
    if (fs.existsSync(dest)) continue;
    while (!fs.existsSync(file)) await delay(1000);
    const { moves } = JSON.parse(fs.readFileSync(file));
    const decisions = moves.filter(m => !m.forced && m.topLinesAfter.length && m.ply > 8);
    const mid = decisions[Math.floor(decisions.length/2)];
    const worst = decisions.filter(m => m !== mid).sort((a,b) => b.wpLoss - a.wpLoss)[0];
    const rows = [];
    for (const m of [mid,worst].filter(Boolean)) {
      let first = m.ply-1;
      while(first && moves[first].fenBefore.split(' ')[4] !== '0') first--;
      const history = moves[first].fenBefore + (first === m.ply-1 ? '' :
        ' moves '+moves.slice(first,m.ply-1).map(x=>x.uci).join(' '));
      const evaluate = async (searchMoves=[]) => (await engine.analyzeFen(m.fenBefore,
        { depth:18, history, searchMoves })).lines[0];
      const best = await evaluate();
      const played = best.moveUci === m.uci ? best : await evaluate([m.uci]);
      const chance = l => whiteWinProbability(l.scoreType,l.score);
      const loss = Math.max(0,(m.color==='w'?1:-1)*(chance(best)-chance(played)));
      rows.push({ i, ply:m.ply, kind:m===mid?'middle':'worst', best:best.moveUci,
        bestValue:[best.scoreType,best.score],playedValue:[played.scoreType,played.score],
        loss, oldLoss:m.rawLoss, oldBest:m.bestMoveUci });
    }
    fs.writeFileSync(dest,JSON.stringify(rows));
    console.log(i);
  }
}
main().finally(()=>engine.shutdown());
