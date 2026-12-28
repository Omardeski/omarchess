// Rebuild the paired comparison from saved reviews, audits and reference data.
// Each bootstrap sample draws games, keeping both players and positions together.
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const { calcCalibratedAccuracy } = require('../public/summary.mjs');
const [dir, destination, group='test'] = process.argv.slice(2);
const load = file => JSON.parse(fs.readFileSync(path.join(dir,file)));
const sample = load('sample.json');
const dev = group === 'dev';
assert.ok(['dev','test','depth16'].includes(group));
const deep = group === 'depth16';
const rows = [], positions = [];
let plies = 0, audits = 0, changes = 0;
const mean = arr => arr.reduce((a,b)=>a+b,0)/arr.length;
const round = value => Math.round(value * 1000)/1000;

for (const [index,g] of sample.entries()) {
  if (deep ? index < 40 || index >= 45 : g.split !== group) continue;
  const {moves,summary,depth} = load((deep?'depth16/':'results/')+index+'.json');
  assert.equal(depth, deep ? 16 : 10);
  assert.equal(moves.length,summary.totalPlies);
  assert.ok(moves.every((m,i)=>m.ply===i+1 && m.evalText && Number.isFinite(m.accuracy)));
  const live = deep ? load('new16/'+index+'.json') : null;
  const revised = live?.moves ?? structuredClone(moves);
  if (deep) {
    assert.equal(live.depth,16);
    assert.deepEqual(revised.map(m=>m.uci),moves.map(m=>m.uci));
    for (const [i,m] of revised.entries()) {
      assert.ok(m.evalText && Number.isFinite(m.accuracy));
      changes += Number(m.classification !== moves[i].classification);
      audits += Number(m.verificationDepth === 20);
    }
  }
  plies += moves.length;
  if (!deep) {
    for (const diff of load('revised/'+index+'.json')) {
      const m = revised[diff.ply-1];
      assert.equal(m.ply,diff.ply);
      audits++;
      changes += Number(diff.classification !== m.classification);
      Object.assign(m,diff);
    }
    const reference = load('refdata/'+index+'.json');
    assert.equal(reference.length,2);
    for (const ref of reference) {
      const old = moves[ref.ply-1], now = revised[ref.ply-1];
      positions.push({index,url:g.url,ply:ref.ply,kind:ref.kind,uci:old.uci,
        oldLabel:old.classification,newLabel:now.classification,
        oldBest:old.bestMoveUci,newBest:now.bestMoveUci,refBest:ref.best,
        old:old.rawLoss,new:now.rawLoss,target:round(ref.loss),
        referenceBest:ref.bestValue.join(' '),referencePlayed:ref.playedValue.join(' ')});
    }
  }
  for (const side of ['white','black']) {
    const calc = seq => calcCalibratedAccuracy(seq.filter(m=>m.color===side[0]));
    const row = {index,url:g.url,side,plies:moves.length,target:g.accuracies[side],
      old:summary[side].accuracy,calibrationOnly:calc(moves),new:calc(revised)};
    for (const field of ['target','old','calibrationOnly','new']) assert.ok(Number.isFinite(row[field]));
    if (deep) assert.equal(row.new, live.summary[side].accuracy);
    rows.push(row);
  }
}
assert.equal(rows.length,deep?10:dev?80:120);
assert.equal(new Set(rows.map(r=>r.url)).size, rows.length/2);
function metrics(arr,field) {
  const errors = arr.map(r=>r[field]-r.target);
  const mae = mean(errors.map(Math.abs));
  return {mae:round(mae),rmse:round(Math.sqrt(mean(errors.map(x=>x*x)))),
    bias:round(mean(errors)),within5:errors.filter(x=>Math.abs(x)<=5).length};
}
function compare(arr) {
  const old = metrics(arr,'old'), now = metrics(arr,'new');
  const gain = arr.map(r=>Math.abs(r.old-r.target)-Math.abs(r.new-r.target));
  const ids = [...new Set(arr.map(r=>r.index))];
  const byGame = ids.map(id=>mean(gain.filter((_,i)=>arr[i].index===id)));
  let seed=71237;
  const boot = Array.from({length:10000},()=>mean(ids.map(()=>{
    seed=seed*16807%2147483647;
    return byGame[Math.floor(seed/2147483647*ids.length)];
  }))).sort((a,b)=>a-b);
  return {n:arr.length,old,new:now,meanGain:round(mean(gain)),
    ci95:[round(boot[249]),round(boot[9749])],closer:gain.filter(x=>x>1e-8).length,
    further:gain.filter(x=>x< -1e-8).length};
}

function csv(name,items) {
  const lines = [Object.keys(items[0]),...items.map(Object.values)];
  fs.writeFileSync(path.join(destination,group+'-'+name+'.csv'),lines.map(line=>line.join(',')).join('\n')+'\n');
}
fs.mkdirSync(destination,{recursive:true});
const results = {group,plies,audits,changes,accuracy:compare(rows),calibrationOnly:metrics(rows,'calibrationOnly')};
csv('accuracy',rows);
if (!deep) {
  csv('positions',positions);
  results.positions=compare(positions);
  for (const kind of ['middle','worst']) {
    const subset = positions.filter(r=>r.kind===kind);
    results[kind]=compare(subset);
  }
  results.bestMatches = ['oldBest','newBest'].map(key=>positions.filter(r=>r[key]===r.refBest).length);
}
console.log(JSON.stringify(results,null,2));
fs.writeFileSync(path.join(destination,group+'.json'),JSON.stringify(results,null,2)+'\n');
