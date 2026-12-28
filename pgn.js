const { Chess, DEFAULT_POSITION } = require('chess.js');

/**
 * Normalize Unicode punctuation, invisible bidi marks, Arabic digits, and figurines in PGN text.
 */
function normalizePgnText(raw) {
  const arabicDigits = '٠١٢٣٤٥٦٧٨٩';
  const persianDigits = '۰۱۲۳۴۵۶۷۸۹';
  let source = String(raw || '').trim();
  // A copied JSON string may contain escaped quotes and literal line breaks.
  if (source.startsWith('"') && source.endsWith('"')) {
    try { source = JSON.parse(source); } catch { /* plain quoted PGN */ }
  }
  let text = source
    .replace(/^\x60{3}(?:pgn)?([\s\S]*)\x60{3}$/i, '$1')
    .replace(/\\(?:r\\)?n(?=\s*(?:\[|\d+\.|\\n))/g, '\n')
    .replace(/[\u2028\u2029]/g, '\n')
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    // Strip BOM, bidi control chars, zero-width spaces
    .replace(/[\uFEFF\u200B-\u200F\u202A-\u202E\u2060-\u2069\u061C]/g, '')
    // Normalize non-breaking / Unicode spaces
    .replace(/[\u00A0\u1680\u2000-\u200A\u202F\u205F\u3000]/g, ' ')
    // Normalize smart/curly quotes
    .replace(/[“”«»„‟]/g, '"')
    .replace(/[‘’‚‛]/g, "'")
    // Normalize Unicode dashes (en-dash, em-dash, minus) and capture symbol ×
    .replace(/[–—−‐‑‒]/g, '-')
    .replace(/×/g, 'x')
    // Convert Unicode chess figurines to SAN piece letters
    .replace(/[♔♚]/g, 'K')
    .replace(/[♕♛]/g, 'Q')
    .replace(/[♖♜]/g, 'R')
    .replace(/[♗♝]/g, 'B')
    .replace(/[♘♞]/g, 'N')
    .replace(/[♙♟]/g, '')
    // Convert Arabic/Persian digits to ASCII
    .replace(/[٠-٩]/g, (d) => String(arabicDigits.indexOf(d)))
    .replace(/[۰-۹]/g, (d) => String(persianDigits.indexOf(d)))
    .replace(/[．۔]/g, '.').replace(/،/g, ' ')
    .replace(/…/g, '...').replace(/[\uFE0E\uFE0F]/g, '')
    .trim();

  // Strip accidental wrapping parentheses or quotes around the entire pasted PGN
  if (
    (/^\(\s*(?:\[|1\.)/.test(text) && text.endsWith(')') && !text.slice(1,-1).includes(')')) ||
    (text.startsWith('"') && text.endsWith('"'))
  ) {
    text = text.slice(1, -1).trim();
  }
  // Strip only recognizable share captions and stand-alone game links.
  return text
    .replace(/^(?:Check out this (?:#?chess )?game|شاهد هذه المباراة|تحقق من مباراة)[^\n\[]*?chess\.com[^\s\[]*[ \t]*(?=\n|\[Event)/i, '')
    .replace(/^[ \t]*(?:PGN\s*:?|https?:\/\/(?:www\.)?chess\.com\/(?:analysis\/)?(?:game\/(?:live|daily)|(?:live|daily)\/game)\/[^\s]+)[ \t]*$/gim, '')
    .trim();
}

// Scan in source order. Parentheses and apparent tags in comments have no meaning.
function parsePgnInput(raw) {
  if (typeof raw !== 'string') throw new Error('أدخل مباراة بصيغة PGN.');
  const text = normalizePgnText(raw);
  const headers = Object.create(null);
  const tokens = [];
  const tag = /\[\s*(\w+)\s+(?:"((?:\\.|[^"\\])*)"|'([^']*)')\s*\]/y;
  let level = 0;
  let word = '';
  function flush() {
    if (word && !level) {
      // The termination marker is self-delimiting, e.g. Qh4#0-1 or e4*.
      const end = word.match(/(?:1-0|0-1|1\/2-1\/2|½-½|\*)$/);
      if (end && end.index) {
        tokens.push(word.slice(0, end.index), end[0]);
      } else tokens.push(word);
    }
    word = '';
  }
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (ch === ';' || (ch === '%' && (!i || text[i-1] === '\n'))) {
      flush();
      i = text.indexOf('\n', i);
      if (i < 0) break;
    } else if (ch === '{') {
      flush();
      i = text.indexOf('}', i);
      if (i < 0) throw new Error('تعليق PGN غير مغلق.');
    } else if (ch === '[') {
      flush();
      tag.lastIndex = i;
      const match = tag.exec(text);
      if (match) {
        if (!level) {
          if (tokens.length) throw new Error('أدخل مباراة واحدة في كل مراجعة.');
          headers[match[1]] = (match[2] ?? match[3]).replace(/\\(["\\])/g, '$1').trim();
        }
        i = tag.lastIndex - 1;
      } else {
        i = text.indexOf(']', i);
        if (i < 0) throw new Error('وسم PGN غير مغلق.');
      }
    } else if (ch === '(') {
      flush();
      level++;
    } else if (ch === ')') {
      if (!level && /^\d+$/.test(word)) { word = ''; continue; }
      flush();
      if (--level < 0) throw new Error('قوس زائد في PGN.');
    } else if (ch === '$' && /\d/.test(text[i+1])) {
      flush();
      while (/\d/.test(text[i+1])) i++;
    } else if (/\s/.test(ch)) flush();
    else word += ch;
  }
  flush();
  if (level) throw new Error('تفريع PGN غير مغلق.');

  let chess;
  try {
    chess = new Chess(headers.FEN && headers.FEN !== '?' ? headers.FEN : DEFAULT_POSITION);
  } catch {
    throw new Error('وضعية البداية FEN غير صالحة.');
  }
  const startFen = chess.fen();
  if (headers.SetUp === '1' && (!headers.FEN || headers.FEN === '?')) {
    throw new Error('وسم SetUp يتطلب وضعية FEN.');
  }
  const plies = [];
  let result;
  const san = /(?:[KQRBN]?[a-h1-8]?x?[a-h][1-8](?:=[QRBN])?|O-O(?:-O)?)[+#]?/.source;
  const joined = new RegExp('^(' + san + ')(' + san + ')$');
  // Clipboard move lists can put each piece icon and its destination in separate cells.
  for (let i = 0; i < tokens.length; i++) {
    let rawToken = tokens[i];
    if (/^(?:\d+\.+)?[KQRBN]$/.test(rawToken) && /^[a-h1-8]?x?[a-h][1-8][+#?!]*$/.test(tokens[i+1])) {
      rawToken += tokens[++i];
    }
    if (/^(?:\d+:)?\d{1,2}:[0-5]\d(?:[.,]\d+)?$/.test(rawToken)) continue;
    const token = rawToken.replace(/^\d*\.+/, '')
      .replace(/[!?‼⁇⁈⁉±∓∞⩲⩱⌓□↑→⇆,]+/g, '')
      .replace(/(?:\+\-|\-\+|\+=|=\+|=)$/, '')
      .replace(/^([0o]-[0o](?:-[0o])?)/i, s => s.toUpperCase().replaceAll('0','O'))
      .replace(/\+\+$/, '+')
      .replace(/([1-8])e\.p\.?$/i, '$1');
    if (!token || /^(?:\d+|[+#]|e\.?p\.?)$/i.test(token)) continue;
    if (result) throw new Error('يوجد نص بعد النتيجة. أدخل مباراة واحدة فقط.');
    if (/^(?:1-0|0-1|1\/2-1\/2|½-½|\*)$/.test(token)) {
      result = token === '½-½' ? '1/2-1/2' : token;
      continue;
    }
    const fenBefore = chess.fen();
    const legalMovesBefore = chess.moves().length;
    let move;
    try {
      if (token === '--') throw new Error();
      move = chess.move(token);
    } catch {
      // Try a joined white/black SAN pair only after legal coordinate notation
      // (e.g. e2e4) has had precedence. Both halves must replay successfully.
      const pair = token.match(joined);
      if (pair) {
        try {
          move = chess.move(pair[1]);
          tokens[i] = pair[2];
          i--;
        } catch { /* report the original token below */ }
      }
      if (!move) {
        const label = chess.moveNumber() + (chess.turn() === 'w' ? '.' : '...');
        throw new Error(`تعذّرت قراءة النقلة ⁦${label} ${rawToken.slice(0,60)}⁩. راجع نص المباراة.`);
      }
    }
    plies.push({ move, fenBefore, fenAfter: chess.fen(), legalMovesBefore,
      isCheckmate: chess.isCheckmate(), isStalemate: chess.isStalemate() });
  }
  if (!plies.length && headers.Site && result) throw new Error('سجل المباراة يحتوي على نتيجة فقط دون نقلات.');
  if (!plies.length) throw new Error('لم أجد نقلات صالحة في نص المباراة.');
  const last = plies.at(-1);
  // A claimable draw does not stop play unless the game actually ends there.
  last.isDraw = !last.isCheckmate && chess.isDraw() && !['1-0','0-1'].includes(result || headers.Result);
  if (last.isCheckmate) headers.Result = last.move.color === 'w' ? '1-0' : '0-1';
  else if (last.isDraw) headers.Result = '1/2-1/2';
  else if (result) headers.Result = result;
  return { headers, startFen, plies };
}

module.exports = { parsePgnInput };
