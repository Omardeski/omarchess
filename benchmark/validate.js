// Recompute primary claims from the compact, public CSVs without engines or API keys.
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const load = name => fs.readFileSync(path.join(__dirname,'evidence',name),'utf8');
function records(filename) {
  const [header,...lines] = load(filename).trim().split(/\r?\n/);
  const keys = header.split(',');
  return lines.map(line => {
    const fields = line.split(',');
    assert.equal(keys.length,fields.length);
    return Object.fromEntries(keys.map((k,i)=>[k,fields[i]]));
  });
}

function check(rows,stats) {
  assert.equal(rows.length,stats.n);
  const gain = rows.map(r => Math.abs(r.old-r.target)-Math.abs(r.new-r.target));
  assert.equal(gain.filter(x=>x>1e-8).length,stats.closer);
  assert.equal(gain.filter(x=>x< -1e-8).length,stats.further);
  for (const key of ['old','new']) {
    const errors = rows.map(r => Number(r[key])-Number(r.target));
    const mae = errors.reduce((s,v)=>s+Math.abs(v),0)/errors.length;
    assert.equal(Math.round(mae*1000)/1000,stats[key].mae);
    assert.equal(errors.filter(v=>Math.abs(v)<=5).length,stats[key].within5);
  }
}
const used = new Set();
for (const group of ['dev','test','depth16']) {
  const stats = JSON.parse(load(group+'.json'));
  const rows = records(group+'-accuracy.csv');
  check(rows, stats.accuracy);
  const urls = new Set(rows.map(r=>r.url));
  assert.equal(urls.size, {dev:40,test:60,depth16:5}[group]);
  for (const url of urls) {
    assert.match(url,/^https:\/\/www\.chess\.com\/game\/live\/\d+$/);
    assert.deepEqual(rows.filter(r=>r.url===url).map(r=>r.side),['white','black']);
    assert.equal(used.has(url),group==='depth16');
    used.add(url);
  }
  if (stats.positions) {
    const decisions = records(group+'-positions.csv');
    check(decisions,stats.positions);
    for (const kind of ['middle','worst']) {
      const subset = decisions.filter(r=>r.kind===kind);
      check(subset,stats[kind]);
      assert.deepEqual(new Set(subset.map(r=>r.url)),urls);
    }
    assert.deepEqual(['oldBest','newBest'].map(key=>decisions.filter(r=>r[key]===r.refBest).length),stats.bestMatches);
  }
  console.log(group,urls.size,'games verified');
}
