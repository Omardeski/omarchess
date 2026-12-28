const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync, existsSync } = require('node:fs');
const { Chess, DEFAULT_POSITION } = require('chess.js');
const { parsePgnInput } = require('../pgn');
const { classifyMove } = require('../classifier');
const { StockfishEngine } = require('../engine');
const { spawn } = require('node:child_process');
const { once } = require('node:events');

const samples = [...readFileSync('public/app.js', 'utf8').matchAll(/pgn: `([^`]+)`/g)].map(m => m[1]);
const sans = pgn => parsePgnInput(pgn).plies.map(p => p.move.san);

test('all bundled games and ECO sequences replay legally', () => {
  assert.deepEqual(samples.map(pgn => sans(pgn).length), [87, 33, 82, 102]);
  for (const { moves } of require('../openings').OPENINGS) {
    assert.equal(sans(moves).length, moves.split(' ').length);
  }
});

test('PGN comments, NAGs, RAVs, clock tags, Unicode SAN, digits and castling', () => {
  const pgn = `[White "Omar; A"] [Event "Queen's Gambit"]
% escaped line
١.e4{[%clk 0:03:01] ( [FEN "invalid"]} (1.d4 d5 (1...c6)) ١…e5
2.♘f3$1 ♞c6 ; ( ignored
3.Bc4‼ [%clk 0:00:10] Bc5 4.0–0 ½–½`;
  assert.deepEqual(sans(pgn), ['e4','e5','Nf3','Nc6','Bc4','Bc5','O-O']);
  assert.equal(parsePgnInput(pgn).headers.White, 'Omar; A');
  assert.equal(parsePgnInput(pgn).headers.Result, '1/2-1/2');
  assert.deepEqual(sans('e2e4 a6 e5 d5 exd6 e.p.*'), ['e4','a6','e5','d5','exd6']);
  assert.deepEqual(sans('[FEN "7k/P7/8/8/8/8/8/7K w - - 0 45"] 45.a8=Q+'), ['a8=Q+']);
});

test('rejects damaged main lines, invalid setup and multiple games without partial success', () => {
  for (const text of ['1.e4 e5 2.Nf3 Nc6 3.Qh8 Bc5','e4 { e5','e4 (d4 e5','[FEN "bad"] e4','1.e4 * 1.d4 *']) {
    assert.throws(() => parsePgnInput(text));
  }
});

test('a missing score cannot turn into a perfect move', () => {
  const [p] = parsePgnInput('e4').plies;
  assert.throws(() => classifyMove({ ...p, evalBefore:{lines:[{score:20}]}, evalAfter:{lines:[]} }), /مفقود/);
});

test('a hanging queen in a winning position is penalized, including when another piece moved', () => {
  const [p] = parsePgnInput('[FEN "4k3/8/2p5/3Q4/8/8/P7/4K3 w - - 0 1"] 1.a3').plies;
  const line = (score, moveUci) => ({lines:[{scoreType:'cp',score,moveUci,pvUci:[moveUci]}]});
  const m = classifyMove({...p, plyIndex:0, evalBefore:line(1500,'d5c6'),evalAfter:line(600,'c6d5')});
  assert.equal(m.classification, 'blunder');
  assert.ok(m.accuracy < 40);
});

const installed = existsSync(process.env.STOCKFISH_PATH || 'bin/stockfish') || existsSync('/usr/games/stockfish');
test('cancelled search is isolated and halfmove clock is part of cache identity', {skip:!installed}, async t => {
  const engine = new StockfishEngine();
  t.after(() => engine.shutdown());
  await engine.ready();
  const controller = new AbortController();
  const interrupted = engine.analyzeFen(DEFAULT_POSITION,{depth:30,signal:controller.signal});
  setTimeout(() => controller.abort(), 20);
  await assert.rejects(interrupted);
  const result = await engine.analyzeFen(DEFAULT_POSITION, {depth:10, multipv:2});
  assert.equal(result.lines.length, 2);
  assert.ok(result.lines.every(l => l.depth >= 10));
  assert.ok((await engine.analyzeFen(DEFAULT_POSITION,{depth:10,multipv:2})).cached);
  assert.ok(!(await engine.analyzeFen(DEFAULT_POSITION.replace(' 0 1',' 99 1'),{depth:10,multipv:2})).cached);
});

test('Cloud Run review, black start, mate, queen sacrifice, long main line and resume', {skip:!installed}, async t => {
  const proc = spawn(process.execPath,['server.js'],{env:{...process.env,K_SERVICE:'test',PORT:'0',REVIEW_SEGMENT_MS:'1'}});
  t.after(() => proc.kill());
  const [msg] = await once(proc.stdout,'data');
  const url = String(msg).trim().split(' ').pop().replace('localhost','127.0.0.1');
  const health = await (await fetch(url+'/api/health')).json();
  assert.equal(health.threads,1);
  async function review(pgn, options={}) {
    const r = await fetch(url+'/api/review',{method:'POST',headers:{'content-type':'application/json'},
      body:JSON.stringify({pgn,depth:10,...options})});
    const events = (await r.text()).trim().split('\n').map(line => JSON.parse(line));
    const last = events.at(-1);
    assert.equal(last.type, options.segmented?'segment':'complete',last.error);
    return last;
  }
  const black = await review('[FEN "7k/8/8/8/8/8/4q3/K7 b - - 0 34"] 34...Qe1+');
  assert.equal(black.moves[0].moveNumber,34);
  const mate = await review('f3 e5 g4 Qh4#0-1');
  assert.equal(mate.moves.at(-1).evalText,'0-1');
  assert.equal(mate.moves[2].classification,'blunder');
  const queen = await review('e4 e5 Qh5 Nc6 Qxe5+');
  assert.equal(queen.moves.at(-1).classification,'blunder');
  const opera = await review(samples[1],{depth:12});
  assert.equal(opera.moves[30].classification,'brilliant');
  assert.ok(opera.moves[30].verificationDepth > 12);
  assert.equal(opera.moves[31].forced, true);
  assert.match(opera.moves[30].commentAr, /Nxb8/);
  const chess = new Chess();
  let seed=10;
  while(chess.moveNumber()<105) {
    const list=chess.moves();
    seed=seed*16807%2147483647;
    chess.move(list[seed%list.length]);
  }
  const {moves}=await review(chess.pgn());
  assert.deepEqual(moves.map(m=>m.san), chess.history());
  assert.equal(moves.length,208);
  assert.ok(moves.every((m,i)=>m.ply===i+1 && m.evalText && Number.isFinite(m.accuracy)));
  const resumed = await review(chess.pgn(), {segmented:true,offset:201,previous:moves[200].classification});
  assert.equal(resumed.moves[0].ply,202);
  assert.equal(resumed.moves[0].fenBefore,moves[200].fenAfter);
});

test('restricted root analysis cannot poison unrestricted cache', {skip:!installed}, async t => {
  const engine = new StockfishEngine();
  t.after(() => engine.shutdown());
  const searchMoves = ['a2a3', 'h2h3'];
  const options = {depth:10,multipv:2};
  const pair = await engine.analyzeFen(DEFAULT_POSITION,{...options,searchMoves});
  assert.deepEqual(pair.lines.map(l => l.moveUci).sort(), searchMoves);
  const all = await engine.analyzeFen(DEFAULT_POSITION,options);
  assert.ok(!all.cached);
  assert.ok(!searchMoves.includes(all.lines[0].moveUci));
  const again = await engine.analyzeFen(DEFAULT_POSITION,{...options,searchMoves:searchMoves.toReversed()});
  assert.ok(again.cached);
  assert.deepEqual(again.lines,pair.lines);
});
