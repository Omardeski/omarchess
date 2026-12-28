const { test } = require('node:test');
const assert = require('node:assert/strict');
const { classifyMove, buildGameSummary } = require('../classifier');
const { parsePgnInput } = require('../pgn');
const { verifyDecision } = require('../verification');

const line = (score, moveUci, scoreType = 'cp', ...tail) =>
  ({ scoreType, score, moveUci, pvUci: [moveUci, ...tail] });
const position = pgn => parsePgnInput(pgn).plies.at(-1);
const decision = (pgn, first, reply, extra = {}) => classifyMove({
  ...position(pgn), plyIndex: 0, evalBefore: { lines: [first] },
  evalAfter: { lines: [reply] }, ...extra,
});
const verify = (first, second, full = true) => ({
  verification: { depth: 18, full, lines: [first, second], playedLine: first },
});

test('only unrestricted analysis with a decisive gap earns great', () => {
  const best = line(25, 'e2e4'), reply = line(25,'e7e5');
  const score = (alt, full) => decision('e4', best, reply,
    verify(best, line(alt, 'd2d4'), full)).classification;
  assert.equal(score(-300,true),'great');
  assert.equal(score(-300,false),'best');
  assert.equal(score(20,true),'best');
});

test('a routine recapture and a defended queen trade cannot earn brilliant', () => {
  const pgn = 'e4 d5 exd5 Qxd5 Nc3 Qe5+ Qe2';
  const best = line(50,'d1e2','cp','e5e2');
  const m = decision(pgn,best,line(50,'e5e2'),verify(best,line(-130,'g1e2')));
  assert.notEqual(m.classification,'brilliant');
  const recap = line(25,'d1f3');
  const r = decision('e4 d5 Nf3 Bg4 d3 Bxf3 Qxf3',recap,line(25,'e7e5'),{
    ...verify(recap,line(-400,'g2f3')),prevMove:{to:'f3',captured:'n'} });
  assert.equal(r.classification,'best');
});

test('a longer forced win is preserved, a lost win is a miss, losing is a blunder', () => {
  const best = line(2,'d2d4','mate');
  const m = decision('e4',best,line(5,'e7e5','mate'));
  assert.equal(m.accuracy,100);
  assert.equal(m.cpLoss,0);
  assert.equal(decision('e4',best,line(0,'e7e5')).classification,'miss');
  assert.equal(decision('e4',best,line(-2,'e7e5','mate')).classification,'blunder');
  assert.equal(decision('e4 e5',line(-2,'c7c5','mate'),line(0,'g1f3')).classification,'miss');
});

test('a missed punishment requires the preceding mistake, with symmetric scores', () => {
  for (const [pgn,sign,uci,reply] of [['e4',1,'d2d4','e7e5'],['e4 e5',-1,'c7c5','g1f3']]) {
    const play = previous => decision(pgn,line(450*sign,uci),line(0,reply),
      { prevMoveClassification:previous });
    assert.equal(play('mistake').classification,'miss');
    assert.equal(play('best').classification,'blunder');
  }
});

test('forced replies count in the list but never inflate aggregate accuracy', () => {
  const p = decision('e4',line(0,'d2d4'),line(-140,'e7e5'));
  const forced = decision('e4',line(10,'e2e4'),line(-400,'e7e5'),{legalMovesBefore:1,plyIndex:1});
  const s = buildGameSummary([p,forced],{},{bookPlies:0});
  assert.equal(s.white.accuracy,p.accuracy);
  assert.equal(s.white.counts.best,1);
  assert.equal(s.black.accuracy,null);
  assert.equal(s.white.estimatedRating,null);
});

test('a reversed pair must be checked against the entire field', async () => {
  const calls = [];
  const result = await verifyDecision({
    p:position('e4'),depth:16,
    before:{depth:16,lines:[line(20,'d2d4')]},
    after:{depth:16,lines:[line(-250,'e7e5')]},
    search:async (depth, roots) => {
      calls.push(roots);
      return {depth,lines:[line(30,'e2e4'),line(25,'d2d4')]};
    },
  });
  assert.deepEqual(calls,[['d2d4','e2e4'],[]]);
  assert.equal(result.depth,18);
  assert.equal(result.full,true);
});

test('a severe preliminary verdict is checked with all legal moves first', async () => {
  const { auditDecision } = require('../verification');
  const calls = [];
  const args = {
    p: position('e4'), preliminary: { wpLoss: 12, verificationDepth: 18 }, depth: 16,
    search: async (depth, roots) => {
      calls.push([depth, roots]);
      return { depth, lines: [line(60,'d2d4'),line(0,roots.length?'e2e4':'c2c4')] };
    },
  };
  const result = await auditDecision(args);
  assert.deepEqual(calls, [[20,[]],[20,['d2d4','e2e4']]]);
  assert.equal(result.full, false);
  assert.equal(result.playedLine.moveUci,'e2e4');
  assert.equal(await auditDecision({...args, preliminary:{wpLoss:8.9}}),null);
  assert.equal(await auditDecision({...args, p:{...args.p,isDraw:true}}),null);
  assert.equal(await auditDecision({...args, preliminary:{wpLoss:50,verificationDepth:20}}),null);
  assert.equal(calls.length,2);
});

test('game calibration is bounded, symmetric, monotone and robust to a single zero', () => {
  const { calcCalibratedAccuracy: score } = require('../public/summary.mjs');
  const m = accuracy => ({accuracy,whiteBeforePct:50});
  const perfect = Array.from({length:30}, () => m(100));
  assert.equal(score(perfect),100);
  assert.equal(score([m(0)]),0);
  assert.equal(score([m(43)]),43);
  assert.equal(score([{...m(100),forced:true}]),null);
  assert.ok(score([...perfect,m(0)]) > 85);
  assert.ok(score([...perfect,m(0)]) < score([...perfect,m(25)]));
  const decided = pct => score([...perfect,{...m(20),whiteBeforePct:pct}]);
  assert.equal(decided(98),decided(2));
  assert.ok(decided(98)>decided(50));
});
