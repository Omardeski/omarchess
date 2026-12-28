const { test } = require('node:test');
const assert = require('node:assert/strict');
const { parsePgnInput } = require('../pgn');
const { sharedGame } = require('../public/share.mjs');
const { importGame } = require('../chesscom');
const url = 'https://www.chess.com/game/live/97872578329';
const link = 'Check out this #chess game: Omar vs. Ali - ' + url;
const pgn = '[Event "Live Chess"]\n[Site "Chess.com"]\n[Link "' + url + '"]\n\n1. e4 {[%clk 0:03:00]} 1... e5 2. Nf3 Nc6 *';
const query = { link, month:'2024-01', player:'Omar' };

test('mobile and desktop clipboard formats preserve every move', () => {
  for (const text of [pgn, JSON.stringify(pgn), pgn.replaceAll('\n','\\n'), link+'\n'+pgn,
    '١۔ e4 3:00 e5 02:59.8\n٢. ♘ f3 ♞ c6', '1.e4e5 2.Nf3Nc6', '1.e4 e5 2.Nf3 Nc6\n'+url,
    '1.e2e4 e7e5 2.g1f3 b8c6']) {
    assert.deepEqual(parsePgnInput(text).plies.map(p => p.move.san), ['e4','e5','Nf3','Nc6']);
  }
  assert.equal(sharedGame(pgn), null);
  assert.throws(() => parsePgnInput('1.e4e5 2.Nf3Qa1'));
  assert.throws(() => parsePgnInput('[Site "Chess.com"] 0-1'), /دون نقلات/);
});

test('share import selects the exact game from a fixed public archive', async () => {
  assert.deepEqual(sharedGame(link), { key:'live/97872578329', player:'Omar' });
  assert.equal(sharedGame(url+' '+url), null);
  assert.equal(sharedGame('https://www.chess.com/analysis/game/live/97872578329?tab=review').key,'live/97872578329');
  assert.equal(sharedGame('https://www.chess.com/daily/game/98765432').key,'daily/98765432');
  const request = async (target, opts) => {
    assert.equal(target, 'https://api.chess.com/pub/player/omar/games/2024/01');
    assert.equal(opts.redirect, 'error');
    return Response.json({games:[{url:url+'9',pgn:'d4'}, {url,pgn,rules:'chess'}]});
  };
  assert.equal(await importGame(query, undefined, request), pgn);
  await assert.rejects(importGame({...query,link:url+'1'}, undefined, request), /الأرشيف/);
  await assert.rejects(importGame({...query,player:'../'}, undefined, request), /تحقّق/);
  await assert.rejects(importGame(query, undefined, async () => new Response('',{status:403})), /PGN/);
});
