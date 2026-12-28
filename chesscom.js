const { gameKey, sharedGame } = require('./public/share.mjs');

const fallback = 'افتح المباراة في Chess.com واختر مشاركة ثم نسخ PGN، والصق النص هنا.';
const maxBytes = 16 * 1024 * 1024;

// PubAPI indexes finished games by player and UTC month. Never fetch a pasted URL.
async function importGame({ link, player, month }, signal, request = fetch) {
  const share = sharedGame(link);
  if (!share || typeof player !== 'string' || !/^[a-z0-9_-]{2,50}$/i.test(player) ||
      typeof month !== 'string' || !/^20\d\d-(?:0[1-9]|1[0-2])$/.test(month)) {
    throw new Error('تحقّق من رابط المباراة واسم المستخدم وشهر انتهاء المباراة.');
  }
  const url = 'https://api.chess.com/pub/player/' + player.toLowerCase() + '/games/' + month.replace('-', '/');
  let games;
  let status;
  try {
    const response = await request(url, { redirect:'error', signal,
      headers:{ 'User-Agent':'OmarChess/1.0 (+https://omarchess.cloud.run)' } });
    status = response.status;
    if (!response.ok) {
      await response.body?.cancel();
      throw new Error();
    }
    let size = 0;
    const parts = [];
    for await (const chunk of response.body) {
      size += chunk.length;
      if (size > maxBytes) throw new Error();
      parts.push(chunk);
    }
    games = JSON.parse(Buffer.concat(parts).toString()).games;
    if (!Array.isArray(games)) throw new Error();
  } catch {
    if (status === 404) throw new Error('لم نجد أرشيفًا لهذا اللاعب والشهر. ' + fallback);
    throw new Error('تعذّر الاتصال بأرشيف Chess.com. ' + fallback);
  }
  const game = games.find(g => gameKey(g.url || '') === share.key ||
    gameKey(g.pgn?.match(/^\[Link "([^"]+)"\]/m)?.[1] || '') === share.key);
  if (!game?.pgn) throw new Error('لم تظهر المباراة في الأرشيف العام. تحقّق من اسم اللاعب والشهر أو جرّب لاحقًا. ' + fallback);
  if (game.rules !== 'chess') throw new Error('المراجعة تدعم الشطرنج التقليدي فقط.');
  return game.pgn;
}

module.exports = { importGame };
