// Keep the API responses and full game analysis outside the checkout.
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const [dir, server, folder = 'results', depth = '10', from = '0', to = '100'] = process.argv.slice(2);
const players = ['hikaru', 'annacramling', 'chessbrah', 'gothamchess', 'imrosen'];
const archive = path.join(dir, 'sample.json');

function select() {
  if (fs.existsSync(archive)) return JSON.parse(fs.readFileSync(archive));
  const sets = players.map(player => {
    const file = path.join(dir, player+'.json');
    if (!fs.existsSync(file)) {
      execFileSync('curl', ['-fLsS','-A','OmarChess review benchmark (github.com/Omardeski/omarchess)',
        'https://api.chess.com/pub/player/'+player+'/games/2024/01','-o',file]);
    }
    return JSON.parse(fs.readFileSync(file)).games.filter(g =>
      g.rated && g.rules === 'chess' && g.accuracies && g.tcn.length >= 48);
  });
  const seen = new Set();
  const sample = [];
  for (let i=0;i<20;i++) for (const set of sets) {
    let game;
    do { game = set.shift(); } while (seen.has(game.url));
    seen.add(game.url);
    sample.push({url:game.url,pgn:game.pgn,accuracies:game.accuracies,split:i<8?'dev':'test'});
  }
  fs.writeFileSync(archive,JSON.stringify(sample));
  return sample;
}

async function main() {
  fs.mkdirSync(path.join(dir, folder), {recursive:true});
  const games = select();
  for (let i=Number(from);i<Number(to);i++) {
    const file = path.join(dir, folder, i+'.json');
    if (fs.existsSync(file)) continue;
    const r = await fetch(server+'/api/review',{
      method:'POST', headers:{'content-type':'application/json'},
      body:JSON.stringify({pgn:games[i].pgn,depth:Number(depth)}),
      signal:AbortSignal.timeout(600000),
    });
    const result = JSON.parse((await r.text()).trim().split('\n').at(-1));
    if (result.type !== 'complete') throw new Error(result.error || 'Review incomplete');
    fs.writeFileSync(file,JSON.stringify(result));
  }
}
main();
