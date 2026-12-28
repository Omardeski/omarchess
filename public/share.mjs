// Recognize single-game links only. A PGN can itself contain several Chess.com URLs.
const gameURL = /(?<![\w.\/-])(?:https?:\/\/)?(?:www\.)?chess\.com\/(?:[a-z]{2}\/)?(?:analysis\/)?(?:game\/(live|daily)|(live|daily)\/game)\/(\d{5,20}|[a-f\d]{8}(?:-[a-f\d]{4}){3}-[a-f\d]{12})(?=$|[/?#\s.,!،])/i;

export function gameKey(text) {
  const match = text.match(gameURL);
  return match && ((match[1] || match[2]) + '/' + match[3]).toLowerCase();
}

export function sharedGame(text) {
  if (typeof text !== 'string' || text.length > 2000 || /\[|\d+\s*\.+\s*[a-hKQRBNO0♔-♟]/.test(text)) return null;
  const clean = text.replace(/[\u200b-\u200f\u202a-\u202e\u2066-\u2069]/g, '');
  const key = gameKey(clean);
  if (!key || gameKey(clean.replace(gameURL, ''))) return null;
  const players = clean.match(/([\w-]{2,50})\s+(?:vs\.?|ضد)\s+[\w-]{2,50}/i);
  return { key, player: players?.[1] || '' };
}
