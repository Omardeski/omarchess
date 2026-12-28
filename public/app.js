import { buildGameSummary } from '/summary.mjs';
import { Chess } from '/vendor/chess.js';
import { PIECE_DATA_URIS, PIECE_UNICODE } from '/pieces.js';
import { BADGE_DATA_URIS, CHESSCOM_BADGES, badgeImgHtml } from '/badges.js';

// ===== Curated Sample Famous Games =====
const SAMPLE_GAMES = [
  {
    title: 'كاسباروف ضد توبالوف (1999) — الخالدة',
    desc: 'أشهر تضحية رخ عبقرية في تاريخ الشطرنج (!!)',
    tag: 'تضحيات عبقرية',
    pgn: `[Event "Hoogovens Group A"]
[Site "Wijk aan Zee NED"]
[Date "1999.01.20"]
[White "Garry Kasparov"]
[Black "Veselin Topalov"]
[WhiteElo "2812"]
[BlackElo "2700"]
[Result "1-0"]

1. e4 d6 2. d4 Nf6 3. Nc3 g6 4. Be3 Bg7 5. Qd2 c6 6. f3 b5 7. Nge2 Nbd7 8. Bh6 Bxh6 9. Qxh6 Bb7 10. a3 e5 11. O-O-O Qe7 12. Kb1 a6 13. Nc1 O-O-O 14. Nb3 exd4 15. Rxd4 c5 16. Rd1 Nb6 17. g3 Kb8 18. Na5 Ba8 19. Bh3 d5 20. Qf4+ Ka7 21. Rhe1 d4 22. Nd5 Nbxd5 23. exd5 Qd6 24. Rxd4 cxd4 25. Re7+ Kb6 26. Qxd4+ Kxa5 27. b4+ Ka4 28. Qc3 Qxd5 29. Ra7 Bb7 30. Rxb7 Qc4 31. Qxf6 Kxa3 32. Qxa6+ Kxb4 33. c3+ Kxc3 34. Qa1+ Kd2 35. Qb2+ Kd1 36. Bf1 Rd2 37. Rd7 Rxd7 38. Bxc4 bxc4 39. Qxh8 Rd3 40. Qa8 c3 41. Qa4+ Ke1 42. f4 f5 43. Kc1 Rd2 44. Qa7 1-0`,
  },
  {
    title: 'بول مورفي — مباراة الأوبرا (1858)',
    desc: 'مباراة سريعة (17 نقلة) وتضحية رخ عبقرية',
    tag: 'سريعة 17 نقلة',
    pgn: `[Event "Paris Opera"]
[Site "Paris FRA"]
[Date "1858.10.21"]
[White "Paul Morphy"]
[Black "Duke Karl / Count Isouard"]
[Result "1-0"]

1. e4 e5 2. Nf3 d6 3. d4 Bg4 4. dxe5 Bxf3 5. Qxf3 dxe5 6. Bc4 Nf6 7. Qb3 Qe7 8. Nc3 c6 9. Bg5 b5 10. Nxb5 cxb5 11. Bxb5+ Nbd7 12. O-O-O Rd8 13. Rxd7 Rxd7 14. Rd1 Qe6 15. Bxd7+ Nxd7 16. Qb8+ Nxb8 17. Rd8# 1-0`,
  },
  {
    title: 'بوبي فيشر — مباراة القرن (1956)',
    desc: 'فيشر بعمر 13 عاماً يضحي بالوزير ضد دونالد بايرن',
    tag: 'مباراة القرن',
    pgn: `[Event "Third Rosenwald Trophy"]
[Site "New York, NY USA"]
[Date "1956.10.17"]
[White "Donald Byrne"]
[Black "Robert James Fischer"]
[Result "0-1"]

1. Nf3 Nf6 2. c4 g6 3. Nc3 Bg7 4. d4 O-O 5. Bf4 d5 6. Qb3 dxc4 7. Qxc4 c6 8. e4 Nbd7 9. Rd1 Nb6 10. Qc5 Bg4 11. Bg5 Na4 12. Qa3 Nxc3 13. bxc3 Nxe4 14. Bxe7 Qb6 15. Bc4 Nxc3 16. Bc5 Rfe8+ 17. Kf1 Be6 18. Bxb6 Bxc4+ 19. Kg1 Ne2+ 20. Kf1 Nxd4+ 21. Kg1 Ne2+ 22. Kf1 Nc3+ 23. Kg1 axb6 24. Qb4 Ra4 25. Qxb6 Nxd1 26. h3 Rxa2 27. Kh2 Nxf2 28. Re1 Rxe1 29. Qd8+ Bf8 30. Nxe1 Bd5 31. Nf3 Ne4 32. Qb8 b5 33. h4 h5 34. Ne5 Kg7 35. Kg1 Bc5+ 36. Kf1 Ng3+ 37. Ke1 Bb4+ 38. Kd1 Bb3+ 39. Kc1 Ne2+ 40. Kb1 Nc3+ 41. Kc1 Rc2# 0-1`,
  },
  {
    title: 'مباراة تكتيكية بتقلبات وأخطاء حادة',
    desc: 'لتجربة جميع التصنيفات والأخطاء الفادحة',
    tag: 'تقلبات حادة',
    pgn: `[Event "Online Rapid"]
[Date "2026.12.20"]
[White "Player_A"]
[Black "Player_B"]
[WhiteElo "1450"]
[BlackElo "1430"]
[Result "1-0"]

1. e4 e5 2. Nf3 Nc6 3. Bc4 Bc5 4. c3 Nf6 5. d4 exd4 6. cxd4 Bb4+ 7. Nc3 Nxe4 8. O-O Nxc3 9. bxc3 Bxc3 10. Qb3 Bxa1 11. Bxf7+ Kf8 12. Bg5 Ne7 13. Ne5 d5 14. Qf3 Bf5 15. Be6 Ke8 16. Bf7+ Kf8 17. Qxf5 Nxf5 18. Bxd8 Rxd8 19. Rxa1 Nxd4 20. Rd1 c5 21. Bh5 g6 22. Bg4 Kg7 23. Rb1 b6 24. f4 Rhf8 25. g3 h5 26. Bd1 h4 27. Kg2 hxg3 28. hxg3 Nf5 29. Bc2 Ne3+ 30. Kf3 Nxc2 31. Rc1 Nd4+ 32. Ke3 Rde8 33. Kd3 g5 34. Rf1 gxf4 35. gxf4 Rxf4 36. Rxf4 Rxe5 37. Rg4+ Kf6 38. Rg8 Nc6 39. Rc8 Re6 40. Rc7 Re7 41. Rxc6+ Re6 42. Rc7 Re7 43. Rc6+ Kf5 44. Rd6 Ke5 45. Rd8 c4+ 46. Kc3 b5 47. Kb4 a6 48. Kc5 d4 49. Rxd4 Rc7+ 50. Kb6 Kxd4 51. Kxc7 c3 1-0`,
  },
];

const CLASSIFICATION_KEYS = [
  'brilliant',
  'great',
  'best',
  'excellent',
  'good',
  'book',
  'inaccuracy',
  'mistake',
  'miss',
  'blunder',
];

const BOARD_THEMES = [
  { cls: '', label: 'جوز فاخر' },
  { cls: 'theme-mahogany', label: 'ماهوجني' },
  { cls: 'theme-green', label: 'أخضر كلاسيك' },
];

const START_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
const FILE_LETTERS = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];

const SOUND_ON_SVG = `<svg class="btn-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14"/></svg>`;
const SOUND_OFF_SVG = `<svg class="btn-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><line x1="23" y1="9" x2="17" y2="15"/><line x1="17" y1="9" x2="23" y2="15"/></svg>`;

// ===== Application State =====
const state = {
  reviewData: null,
  currentPly: 0,
  selectedDepth: 16,
  flipped: false,
  soundEnabled: true,
  themeIdx: 0,
  isPlaying: false,
  playTimer: null,

  selectedSquare: null,
  legalTargets: [],
  exploreMode: false,
  exploreChess: null,
  exploreEval: null,
  exploreLastMove: null,
  pendingPromotion: null,

  retryMode: false,
  retryTargetMove: null,

  hoverArrowUci: null,
  lastArrowSvg: '',

  categoryCursor: {},

  reviewAbort: null,
  analyzeAbort: null,
  analyzeDebounce: null,
  liveEvalCache: new Map(),

  boardCells: [],
  squareToCellIdx: new Map(),
  moveCellMap: new Map(),
  activeMoveCell: null,
  lastMaterialFen: '',
  lastGraphHoverPly: -1,
  graphDrawn: false,
  activeSlideCleanup: null,
};

// ===== DOM Elements =====
const els = {
  engineNameText: document.getElementById('engineNameText'),
  themeBtn: document.getElementById('themeBtn'),
  soundBtn: document.getElementById('soundBtn'),

  topAvatar: document.getElementById('topAvatar'),
  topPlayerName: document.getElementById('topPlayerName'),
  topPlayerElo: document.getElementById('topPlayerElo'),
  topCaptured: document.getElementById('topCaptured'),
  topAccChip: document.getElementById('topAccChip'),

  bottomAvatar: document.getElementById('bottomAvatar'),
  bottomPlayerName: document.getElementById('bottomPlayerName'),
  bottomPlayerElo: document.getElementById('bottomPlayerElo'),
  bottomCaptured: document.getElementById('bottomCaptured'),
  bottomAccChip: document.getElementById('bottomAccChip'),

  modeBanner: document.getElementById('modeBanner'),
  modeBannerText: document.getElementById('modeBannerText'),
  exitModeBtn: document.getElementById('exitModeBtn'),

  evalBarWrap: document.getElementById('evalBarWrap'),
  evalFillLight: document.getElementById('evalFillLight'),
  evalLabelTop: document.getElementById('evalLabelTop'),
  evalLabelBottom: document.getElementById('evalLabelBottom'),

  chessboard: document.getElementById('chessboard'),
  slideLayer: document.getElementById('slideLayer'),
  arrowLayer: document.getElementById('arrowLayer'),
  promoOverlay: document.getElementById('promoOverlay'),
  promoBox: document.getElementById('promoBox'),

  btnFirst: document.getElementById('btnFirst'),
  btnPrev: document.getElementById('btnPrev'),
  btnNext: document.getElementById('btnNext'),
  btnLast: document.getElementById('btnLast'),
  btnFlip: document.getElementById('btnFlip'),

  tabBtns: document.querySelectorAll('.tab-btn'),
  tabBtnImport: document.getElementById('tabBtnImport'),
  tabBtnSummary: document.getElementById('tabBtnSummary'),
  tabBtnReview: document.getElementById('tabBtnReview'),
  paneImport: document.getElementById('paneImport'),
  paneSummary: document.getElementById('paneSummary'),
  paneReview: document.getElementById('paneReview'),

  pgnInput: document.getElementById('pgnInput'),
  pgnFileInput: document.getElementById('pgnFileInput'),
  depthGrid: document.getElementById('depthGrid'),
  errorBox: document.getElementById('errorBox'),
  analyzeBtn: document.getElementById('analyzeBtn'),
  progressBox: document.getElementById('progressBox'),
  progressTitle: document.getElementById('progressTitle'),
  progressPct: document.getElementById('progressPct'),
  progressFill: document.getElementById('progressFill'),
  progressMoveInfo: document.getElementById('progressMoveInfo'),
  progressCount: document.getElementById('progressCount'),
  samplesList: document.getElementById('samplesList'),

  evalGraph: document.getElementById('evalGraph'),
  evalGraphCursor: document.getElementById('evalGraphCursor'),
  graphHoverInfo: document.getElementById('graphHoverInfo'),
  sumWhiteName: document.getElementById('sumWhiteName'),
  sumWhiteAcc: document.getElementById('sumWhiteAcc'),
  sumWhiteEst: document.getElementById('sumWhiteEst'),
  sumBlackName: document.getElementById('sumBlackName'),
  sumBlackAcc: document.getElementById('sumBlackAcc'),
  sumBlackEst: document.getElementById('sumBlackEst'),
  classTable: document.getElementById('classTable'),
  phasesCard: document.getElementById('phasesCard'),
  momentsSection: document.getElementById('momentsSection'),
  momentsWrap: document.getElementById('momentsWrap'),
  startReviewBtn: document.getElementById('startReviewBtn'),

  coachBadgeImg: document.getElementById('coachBadgeImg'),
  coachTitle: document.getElementById('coachTitle'),
  coachAccPill: document.getElementById('coachAccPill'),
  coachEval: document.getElementById('coachEval'),
  coachSub: document.getElementById('coachSub'),
  coachComment: document.getElementById('coachComment'),
  coachActions: document.getElementById('coachActions'),
  openingBar: document.getElementById('openingBar'),
  openingEco: document.getElementById('openingEco'),
  openingNameAr: document.getElementById('openingNameAr'),
  openingNameEn: document.getElementById('openingNameEn'),
  linesHeaderTitle: document.getElementById('linesHeaderTitle'),
  linesDepthBadge: document.getElementById('linesDepthBadge'),
  engineLinesBody: document.getElementById('engineLinesBody'),
  movesList: document.getElementById('movesList'),
};

// ===== Realistic Warm Wooden Chess Acoustics =====
let audioCtx = null;
function playWoodTok(offsetSec = 0, freq = 170, volume = 0.22, duration = 0.055) {
  if (!audioCtx) return;
  const t = audioCtx.currentTime + offsetSec;
  const osc = audioCtx.createOscillator();
  const filter = audioCtx.createBiquadFilter();
  const gain = audioCtx.createGain();

  osc.type = 'sine';
  osc.frequency.setValueAtTime(freq * 1.45, t);
  osc.frequency.exponentialRampToValueAtTime(freq * 0.55, t + duration);

  filter.type = 'lowpass';
  filter.frequency.setValueAtTime(680, t);

  gain.gain.setValueAtTime(0.001, t);
  gain.gain.linearRampToValueAtTime(volume, t + 0.004);
  gain.gain.exponentialRampToValueAtTime(0.0008, t + duration);

  osc.connect(filter);
  filter.connect(gain);
  gain.connect(audioCtx.destination);
  osc.start(t);
  osc.stop(t + duration + 0.01);
}

function playSound(type = 'move') {
  if (!state.soundEnabled) return;
  try {
    if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    if (audioCtx.state === 'suspended') audioCtx.resume();

    if (type === 'move') {
      playWoodTok(0, 175, 0.22, 0.052);
    } else if (type === 'capture') {
      playWoodTok(0, 215, 0.28, 0.068);
      playWoodTok(0.014, 130, 0.16, 0.05);
    } else if (type === 'castle') {
      playWoodTok(0, 175, 0.22, 0.05);
      playWoodTok(0.075, 195, 0.2, 0.05);
    } else if (type === 'check') {
      playWoodTok(0, 200, 0.22, 0.055);
      const t = audioCtx.currentTime + 0.015;
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(587, t);
      gain.gain.setValueAtTime(0.1, t);
      gain.gain.exponentialRampToValueAtTime(0.0008, t + 0.14);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start(t);
      osc.stop(t + 0.15);
    } else if (type === 'brilliant') {
      playWoodTok(0, 185, 0.2, 0.05);
      [523.25, 659.25, 783.99].forEach((f, idx) => {
        const t = audioCtx.currentTime + idx * 0.065;
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(f, t);
        gain.gain.setValueAtTime(0.11, t);
        gain.gain.exponentialRampToValueAtTime(0.0008, t + 0.22);
        osc.connect(gain);
        gain.connect(audioCtx.destination);
        osc.start(t);
        osc.stop(t + 0.23);
      });
    } else if (type === 'blunder') {
      playWoodTok(0, 145, 0.24, 0.07);
      playWoodTok(0.06, 110, 0.2, 0.09);
    }
  } catch (_) {}
}

// ===== Helpers =====
function getActiveFen() {
  if (state.exploreMode && state.exploreChess) {
    return state.exploreChess.fen();
  }
  if (state.retryMode && state.retryTargetMove) {
    return state.retryTargetMove.fenBefore;
  }
  if (!state.reviewData) return START_FEN;
  if (state.currentPly === 0) return state.reviewData.startFen;
  return state.reviewData.moves[state.currentPly - 1].fenAfter;
}

function getCurrentMoveObj() {
  if (!state.reviewData || state.currentPly === 0) return null;
  return state.reviewData.moves[state.currentPly - 1];
}

// ===== Persistent 64-Square DOM Pool (With Authentic Chess.com SVG Badge <img>) =====
function initBoardDom() {
  const frag = document.createDocumentFragment();
  state.boardCells = [];

  for (let i = 0; i < 64; i++) {
    const rIdx = Math.floor(i / 8);
    const fIdx = i % 8;

    const sqEl = document.createElement('div');
    sqEl.className = 'square';

    const rankEl = document.createElement('span');
    rankEl.className = 'coord-rank mono';
    if (fIdx !== 0) rankEl.style.display = 'none';
    sqEl.appendChild(rankEl);

    const fileEl = document.createElement('span');
    fileEl.className = 'coord-file mono';
    if (rIdx !== 7) fileEl.style.display = 'none';
    sqEl.appendChild(fileEl);

    const imgEl = document.createElement('img');
    imgEl.className = 'piece-img';
    imgEl.draggable = false;
    imgEl.decoding = 'async';
    imgEl.alt = '';
    sqEl.appendChild(imgEl);

    const hintEl = document.createElement('div');
    hintEl.className = 'legal-hint';
    sqEl.appendChild(hintEl);

    const badgeEl = document.createElement('img');
    badgeEl.className = 'move-badge-sq';
    badgeEl.draggable = false;
    badgeEl.alt = '';
    sqEl.appendChild(badgeEl);

    state.boardCells.push({
      el: sqEl,
      rankEl,
      fileEl,
      imgEl,
      hintEl,
      badgeEl,
      prevPieceKey: '',
      prevSqName: '',
      prevHint: '',
      prevBadgeKey: '',
      prevIsLight: null,
    });

    frag.appendChild(sqEl);
  }

  els.chessboard.appendChild(frag);

  els.chessboard.addEventListener('click', (e) => {
    const sqEl = e.target.closest('.square');
    if (sqEl && sqEl.dataset.square) {
      onSquareClick(sqEl.dataset.square);
    }
  });
}

// ===== Silky 60fps GPU Piece Sliding Animation =====
function squareToGridPos(sq) {
  const fileIdx = sq.charCodeAt(0) - 97;
  const rankIdx = 8 - parseInt(sq[1], 10);
  const col = state.flipped ? 7 - fileIdx : fileIdx;
  const row = state.flipped ? 7 - rankIdx : rankIdx;
  return { col, row };
}

function clearSlideAnimation() {
  if (state.activeSlideCleanup) {
    state.activeSlideCleanup();
    state.activeSlideCleanup = null;
  }
}

function animatePieceSlides(slides) {
  clearSlideAnimation();
  if (!slides?.length || matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  const hiddenImgEls = [];
  const floatingEls = [];

  for (const s of slides) {
    const srcUri = PIECE_DATA_URIS[s.pieceKey];
    if (!srcUri) continue;

    const destIdx = state.squareToCellIdx.get(s.to);
    if (destIdx !== undefined) {
      const img = state.boardCells[destIdx].imgEl;
      img.classList.add('anim-hidden');
      hiddenImgEls.push(img);
    }

    const fromPos = squareToGridPos(s.from);
    const toPos = squareToGridPos(s.to);

    const wrap = document.createElement('div');
    wrap.className = 'sliding-piece';
    wrap.style.transform = `translate3d(${fromPos.col * 100}%, ${fromPos.row * 100}%, 0)`;

    const img = document.createElement('img');
    img.src = srcUri;
    img.alt = '';
    wrap.appendChild(img);

    els.slideLayer.appendChild(wrap);
    floatingEls.push({ wrap, toPos });
  }

  if (floatingEls.length === 0) return;

  const animations = floatingEls.map(({ wrap, toPos }) => wrap.animate([
    { transform: wrap.style.transform },
    { transform: `translate3d(${toPos.col * 100}%, ${toPos.row * 100}%, 0)` }
  ], { duration: 165, easing: 'cubic-bezier(.22,1,.36,1)', fill: 'forwards' }));

  let done = false;
  const cleanup = () => {
    if (done) return;
    done = true;
    for (const animation of animations) animation.cancel();
    for (const img of hiddenImgEls) img.classList.remove('anim-hidden');
    for (const f of floatingEls) f.wrap.remove();
    if (state.activeSlideCleanup === cleanup) state.activeSlideCleanup = null;
  };

  Promise.all(animations.map(a => a.finished)).then(cleanup, cleanup);
  state.activeSlideCleanup = cleanup;
}

function buildSlidesForMove(move, reverse = false) {
  if (!move) return [];
  const slides = [];
  const moverColor = move.color;
  const pieceLetter = (move.piece || 'p').toUpperCase();
  const movedKey = moverColor + pieceLetter;

  if (!reverse) {
    slides.push({ from: move.from, to: move.to, pieceKey: movedKey });
    if (move.san === 'O-O' || move.san === 'O-O+' || move.san === 'O-O#') {
      const rank = moverColor === 'w' ? '1' : '8';
      slides.push({ from: `h${rank}`, to: `f${rank}`, pieceKey: `${moverColor}R` });
    } else if (move.san === 'O-O-O' || move.san === 'O-O-O+' || move.san === 'O-O-O#') {
      const rank = moverColor === 'w' ? '1' : '8';
      slides.push({ from: `a${rank}`, to: `d${rank}`, pieceKey: `${moverColor}R` });
    }
  } else {
    slides.push({ from: move.to, to: move.from, pieceKey: movedKey });
    if (move.san === 'O-O' || move.san === 'O-O+' || move.san === 'O-O#') {
      const rank = moverColor === 'w' ? '1' : '8';
      slides.push({ from: `f${rank}`, to: `h${rank}`, pieceKey: `${moverColor}R` });
    } else if (move.san === 'O-O-O' || move.san === 'O-O-O+' || move.san === 'O-O-O#') {
      const rank = moverColor === 'w' ? '1' : '8';
      slides.push({ from: `d${rank}`, to: `a${rank}`, pieceKey: `${moverColor}R` });
    }
  }
  return slides;
}

// ===== Diff-Patched 60fps Board Renderer =====
function renderBoard(slideMoves = null) {
  clearSlideAnimation();

  const fen = getActiveFen();
  const chess = new Chess(fen);
  const board = chess.board();
  const inCheck = chess.inCheck();
  const turn = chess.turn();

  const currentMove = !state.exploreMode && !state.retryMode ? getCurrentMoveObj() : null;
  const lastFrom = state.exploreMode ? state.exploreLastMove?.from : currentMove?.from;
  const lastTo = state.exploreMode ? state.exploreLastMove?.to : currentMove?.to;

  const legalSet = state.legalTargets.length > 0 ? new Set(state.legalTargets.map((m) => m.to)) : null;

  state.squareToCellIdx.clear();

  for (let i = 0; i < 64; i++) {
    const rIdx = Math.floor(i / 8);
    const fIdx = i % 8;
    const r = state.flipped ? 7 - rIdx : rIdx;
    const f = state.flipped ? 7 - fIdx : fIdx;
    const sqName = FILE_LETTERS[f] + (8 - r);
    const isLight = (r + f) % 2 === 0;
    const cell = state.boardCells[i];

    state.squareToCellIdx.set(sqName, i);

    if (cell.prevSqName !== sqName) {
      cell.el.dataset.square = sqName;
      cell.prevSqName = sqName;
      if (fIdx === 0) cell.rankEl.textContent = String(8 - r);
      if (rIdx === 7) cell.fileEl.textContent = FILE_LETTERS[f];
    }

    if (cell.prevIsLight !== isLight) {
      cell.el.classList.toggle('light', isLight);
      cell.el.classList.toggle('dark', !isLight);
      cell.prevIsLight = isLight;
    }

    cell.el.classList.toggle('last-move', sqName === lastFrom || sqName === lastTo);
    cell.el.classList.toggle('selected', state.selectedSquare === sqName);

    const piece = board[r][f];
    const isCheckKing = Boolean(piece && piece.type === 'k' && piece.color === turn && inCheck);
    cell.el.classList.toggle('in-check', isCheckKing);

    const pieceKey = piece ? piece.color + piece.type.toUpperCase() : '';
    if (cell.prevPieceKey !== pieceKey) {
      cell.prevPieceKey = pieceKey;
      if (pieceKey) {
        cell.imgEl.src = PIECE_DATA_URIS[pieceKey];
        cell.imgEl.classList.add('visible');
      } else {
        cell.imgEl.classList.remove('visible');
      }
    }

    const nextHint = legalSet && legalSet.has(sqName) ? (piece ? 'ring' : 'dot') : '';
    if (cell.prevHint !== nextHint) {
      cell.prevHint = nextHint;
      cell.hintEl.className = nextHint ? `legal-hint ${nextHint}` : 'legal-hint';
    }

    const showBadge = Boolean(currentMove && currentMove.to === sqName && currentMove.classification);
    const badgeKey = showBadge ? currentMove.classification : '';
    if (cell.prevBadgeKey !== badgeKey) {
      cell.prevBadgeKey = badgeKey;
      if (showBadge && BADGE_DATA_URIS[badgeKey]) {
        const meta = CHESSCOM_BADGES[badgeKey];
        cell.badgeEl.src = BADGE_DATA_URIS[badgeKey];
        cell.badgeEl.title = `${meta.labelAr} (${meta.labelEn})`;
        cell.badgeEl.classList.add('visible');
      } else {
        cell.badgeEl.classList.remove('visible');
      }
    }
  }

  if (slideMoves && slideMoves.length > 0) {
    animatePieceSlides(slideMoves);
  }

  renderArrows();
  renderMaterialAndPlayers(fen);
}

// ===== SVG Arrow Overlay =====
function squareToCenter(sq) {
  const { col, row } = squareToGridPos(sq);
  return { x: col * 100 + 50, y: row * 100 + 50 };
}

function drawArrowSvg(uci, color = 'rgba(129, 182, 76, 0.85)', width = 17) {
  if (!uci || uci.length < 4) return '';
  const from = squareToCenter(uci.slice(0, 2));
  const to = squareToCenter(uci.slice(2, 4));
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const len = Math.hypot(dx, dy);
  if (len < 1) return '';

  const ux = dx / len;
  const uy = dy / len;
  const startOffset = 22;
  const headLen = 34;
  const headHalfW = 24;

  const sx = from.x + ux * startOffset;
  const sy = from.y + uy * startOffset;
  const ex = to.x - ux * headLen;
  const ey = to.y - uy * headLen;

  const px = -uy;
  const py = ux;

  const p1x = ex + px * headHalfW;
  const p1y = ey + py * headHalfW;
  const p2x = ex - px * headHalfW;
  const p2y = ey - py * headHalfW;

  return `<line x1="${sx}" y1="${sy}" x2="${ex}" y2="${ey}" stroke="${color}" stroke-width="${width}" stroke-linecap="round"/><polygon points="${to.x},${to.y} ${p1x},${p1y} ${p2x},${p2y}" fill="${color}"/>`;
}

function renderArrows() {
  let svgHtml = '';

  if (state.hoverArrowUci) {
    svgHtml = drawArrowSvg(state.hoverArrowUci, 'rgba(92, 168, 230, 0.88)', 16);
  } else if (state.exploreMode && state.exploreEval?.lines?.[0]?.moveUci) {
    svgHtml = drawArrowSvg(state.exploreEval.lines[0].moveUci, 'rgba(129, 182, 76, 0.84)', 16);
  } else if (!state.exploreMode && !state.retryMode && state.reviewData) {
    const m = getCurrentMoveObj();
    if (m) {
      if (['inaccuracy', 'mistake', 'miss', 'blunder'].includes(m.classification) && m.bestMoveUci) {
        svgHtml = drawArrowSvg(m.bestMoveUci, 'rgba(129, 182, 76, 0.88)', 17);
      }
    }
  }

  if (state.lastArrowSvg !== svgHtml) {
    state.lastArrowSvg = svgHtml;
    els.arrowLayer.innerHTML = svgHtml;
  }
}

// ===== Captured Pieces & Material Advantage =====
function accuracyLabel(value) {
  return Number.isFinite(value) ? `${value.toFixed(1)}%` : '—';
}

function renderMaterialAndPlayers(fen) {
  const matKey = `${fen.split(' ')[0]}|${state.flipped}|${state.reviewData ? state.reviewData.summary.white.accuracy : ''}`;
  if (state.lastMaterialFen === matKey) return;
  state.lastMaterialFen = matKey;

  const start = state.reviewData?.startFen || START_FEN;
  const initial = start.split(' ')[0];
  const count = ch => initial.split(ch).length - 1;
  const values = { p: 1, n: 3, b: 3, r: 5, q: 9 };
  const current = { w: { p: 0, n: 0, b: 0, r: 0, q: 0 }, b: { p: 0, n: 0, b: 0, r: 0, q: 0 } };

  const boardStr = fen.split(' ')[0];
  for (const ch of boardStr) {
    const low = ch.toLowerCase();
    if (values[low]) {
      if (ch === ch.toUpperCase()) current.w[low]++;
      else current.b[low]++;
    }
  }

  let wMat = 0;
  let bMat = 0;
  const wCaptured = [];
  const bCaptured = [];

  for (const type of ['q', 'r', 'b', 'n', 'p']) {
    wMat += current.w[type] * values[type];
    bMat += current.b[type] * values[type];
    for (let i = 0; i < Math.max(0, count(type) - current.b[type]); i++) wCaptured.push(PIECE_UNICODE[type]);
    for (let i = 0; i < Math.max(0, count(type.toUpperCase()) - current.w[type]); i++) bCaptured.push(PIECE_UNICODE[type]);
  }

  const summary = state.reviewData?.summary;
  const whiteInfo = {
    color: 'white',
    avatar: '♔',
    name: summary?.white?.name || 'الأبيض',
    elo: summary?.white?.elo ? `(${summary.white.elo})` : '',
    acc: summary ? accuracyLabel(summary.white.accuracy) : '',
    captured: wCaptured,
    adv: wMat - bMat,
  };
  const blackInfo = {
    color: 'black',
    avatar: '♚',
    name: summary?.black?.name || 'الأسود',
    elo: summary?.black?.elo ? `(${summary.black.elo})` : '',
    acc: summary ? accuracyLabel(summary.black.accuracy) : '',
    captured: bCaptured,
    adv: bMat - wMat,
  };

  const top = state.flipped ? whiteInfo : blackInfo;
  const bottom = state.flipped ? blackInfo : whiteInfo;

  applyPlayerBar(top, els.topAvatar, els.topPlayerName, els.topPlayerElo, els.topCaptured, els.topAccChip);
  applyPlayerBar(bottom, els.bottomAvatar, els.bottomPlayerName, els.bottomPlayerElo, els.bottomCaptured, els.bottomAccChip);
}

function applyPlayerBar(info, avatarEl, nameEl, eloEl, capEl, accEl) {
  avatarEl.className = `player-avatar ${info.color}`;
  avatarEl.textContent = info.avatar;
  nameEl.textContent = info.name;
  eloEl.textContent = info.elo;

  capEl.innerHTML =
    info.captured.join('') +
    (info.adv > 0 ? ` <span class="material-adv mono" dir="ltr">+${info.adv}</span>` : '');

  if (info.acc) {
    accEl.textContent = info.acc;
    accEl.className = `player-acc-chip ${info.color}-chip mono visible`;
  } else {
    accEl.classList.remove('visible');
  }
}

// ===== Pro-Grade GPU Eval Bar (scaleY, Smart Compact Labels, Win% Tooltip) =====
function renderEvalBar(whiteWinPct, evalText) {
  const ratio = Math.max(0, Math.min(1, whiteWinPct / 100));
  els.evalFillLight.style.transform = `scaleY(${ratio.toFixed(4)})`;
  els.evalBarWrap.classList.toggle('flipped', state.flipped);

  const compact = evalText;
  for (const label of [els.evalLabelTop, els.evalLabelBottom]) {
    label.style.fontSize = compact.length > 5 ? '9px' : compact.length > 4 ? '10px' : '12px';
  }
  const whiteAdvantage = whiteWinPct >= 50;

  if (!state.flipped) {
    els.evalLabelTop.textContent = whiteAdvantage ? '' : compact;
    els.evalLabelBottom.textContent = whiteAdvantage ? compact : '';
    els.evalLabelTop.style.color = '#f4efe6';
    els.evalLabelBottom.style.color = '#241e19';
  } else {
    els.evalLabelTop.textContent = whiteAdvantage ? compact : '';
    els.evalLabelBottom.textContent = whiteAdvantage ? '' : compact;
    els.evalLabelTop.style.color = '#241e19';
    els.evalLabelBottom.style.color = '#f4efe6';
  }

  const wPct = Math.round(whiteWinPct);
  els.evalBarWrap.title = `تقييم المحرك: ${evalText} • فرصة الأبيض ${wPct}% / الأسود ${100 - wPct}%`;
}

// ===== Interactive Board Clicking =====
function onSquareClick(sq) {
  const fen = getActiveFen();
  const chess = new Chess(fen);

  if (state.selectedSquare) {
    const matchingMoves = state.legalTargets.filter((m) => m.to === sq);
    if (matchingMoves.length > 0) {
      if (matchingMoves.some((m) => m.promotion)) {
        openPromotionModal(state.selectedSquare, sq, chess.turn());
        return;
      }
      executeInteractiveMove(state.selectedSquare, sq);
      return;
    }
  }

  const piece = chess.get(sq);
  if (piece && piece.color === chess.turn()) {
    state.selectedSquare = sq;
    state.legalTargets = chess.moves({ square: sq, verbose: true });
  } else {
    state.selectedSquare = null;
    state.legalTargets = [];
  }
  renderBoard();
}

function openPromotionModal(from, to, color) {
  state.pendingPromotion = { from, to, color };
  els.promoBox.innerHTML = '';
  for (const p of ['q', 'r', 'b', 'n']) {
    const btn = document.createElement('button');
    btn.className = 'promo-choice';
    const img = document.createElement('img');
    img.src = PIECE_DATA_URIS[color + p.toUpperCase()];
    img.style.width = '100%';
    img.style.height = '100%';
    btn.appendChild(img);
    btn.addEventListener('click', () => {
      els.promoOverlay.classList.remove('visible');
      const { from: f, to: t } = state.pendingPromotion;
      state.pendingPromotion = null;
      executeInteractiveMove(f, t, p);
    });
    els.promoBox.appendChild(btn);
  }
  els.promoOverlay.classList.add('visible');
}

function executeInteractiveMove(from, to, promotion) {
  const fen = getActiveFen();
  const chess = new Chess(fen);
  const move = chess.move({ from, to, promotion });
  if (!move) return;

  state.selectedSquare = null;
  state.legalTargets = [];

  const isCastle = move.san.startsWith('O-O');
  playSound(move.san.includes('+') || move.san.includes('#') ? 'check' : isCastle ? 'castle' : move.captured ? 'capture' : 'move');
  const slides = buildSlidesForMove(move, false);

  if (state.retryMode && state.retryTargetMove) {
    const playedUci = move.from + move.to + (move.promotion || '');
    const bestUci = state.retryTargetMove.bestMoveUci;
    const origUci = state.retryTargetMove.uci;

    if (playedUci === bestUci) {
      playSound('brilliant');
      state.retryMode = false;
      state.exploreMode = true;
      state.exploreChess = chess;
      state.exploreLastMove = move;
      state.exploreEval = null;
      showModeBanner(`أحسنت! وجدت أفضل نقلة (⁦${move.san}⁩)`, 'retry-success');
      renderBoard(slides);
      scheduleLiveFenAnalysis(chess.fen(), 3);
    } else if (playedUci === origUci) {
      playSound('blunder');
      showModeBanner(`نفس النقلة الخاطئة (⁦${move.san}⁩) — جرّب نقلة أقوى`, 'retry');
      renderBoard();
    } else {
      state.retryMode = false;
      state.exploreMode = true;
      state.exploreChess = chess;
      state.exploreLastMove = move;
      state.exploreEval = null;
      showModeBanner(`جرّبت ⁦${move.san}⁩ (الأفضل كانت ${state.retryTargetMove.bestMoveSan})`, 'explore');
      renderBoard(slides);
      scheduleLiveFenAnalysis(chess.fen(), 3);
    }
    return;
  }

  stopAutoPlay();
  state.exploreMode = true;
  state.exploreChess = chess;
  state.exploreLastMove = move;
  state.exploreEval = null;
  showModeBanner(`وضع الاستكشاف (⁦${move.san}⁩)`, 'explore');
  renderBoard(slides);
  scheduleLiveFenAnalysis(chess.fen(), 3);
}

// ===== Decoupled, Debounced, Abortable & Client-Cached Live Stockfish Analysis =====
function cancelPendingLiveAnalysis() {
  if (state.analyzeDebounce) {
    clearTimeout(state.analyzeDebounce);
    state.analyzeDebounce = null;
  }
  if (state.analyzeAbort) {
    state.analyzeAbort.abort();
    state.analyzeAbort = null;
  }
}

function scheduleLiveFenAnalysis(fen, multipv = 3, immediate = false) {
  cancelPendingLiveAnalysis();

  const cacheKey = `${fen}|d${state.selectedDepth}|m${multipv}`;
  const cached = state.liveEvalCache.get(cacheKey);
  if (cached) {
    applyLiveEvalResult(cached, fen);
    return;
  }

  els.engineLinesBody.replaceChildren();
  els.linesDepthBadge.textContent = '';
  els.linesHeaderTitle.textContent = 'جارٍ التحليل...';
  const delay = immediate ? 0 : 180;

  state.analyzeDebounce = setTimeout(async () => {
    const controller = new AbortController();
    state.analyzeAbort = controller;
    try {
      const res = await fetch('/api/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ fen, depth: Math.min(16, state.selectedDepth), multipv }),
        signal: controller.signal,
      });
      if (!res.ok) throw new Error('تعذر تحليل الوضعية');
      const data = await res.json();
      if (controller.signal.aborted) return;

      state.liveEvalCache.set(cacheKey, data);
      if (state.liveEvalCache.size > 200) {
        const oldest = state.liveEvalCache.keys().next().value;
        state.liveEvalCache.delete(oldest);
      }

      applyLiveEvalResult(data, fen);
    } catch (err) {
      if (!controller.signal.aborted) els.linesHeaderTitle.textContent = 'تعذّر تحليل الوضعية';
    } finally {
      if (state.analyzeAbort === controller) state.analyzeAbort = null;
    }
  }, delay);
}

function applyLiveEvalResult(data, fen) {
  if (getActiveFen() !== fen) return;
  if (state.exploreMode) {
    state.exploreEval = data;
    renderEvalBar(data.whiteWinPct ?? 50, data.evalText ?? '0.0');
    renderArrows();
  }
  renderEngineLines(
    data.lines || [],
    data.depth || 16,
    state.exploreMode ? 'تحليل حي — Stockfish 16' : 'خطوط Stockfish 16'
  );
}

function showModeBanner(text, variant = 'explore') {
  els.modeBannerText.textContent = text;
  els.modeBanner.className = `mode-banner ${variant} visible`;
}

function exitInteractiveModes() {
  cancelPendingLiveAnalysis();
  state.exploreMode = false;
  state.exploreChess = null;
  state.exploreEval = null;
  state.exploreLastMove = null;
  state.retryMode = false;
  state.retryTargetMove = null;
  state.selectedSquare = null;
  state.legalTargets = [];
  els.modeBanner.classList.remove('visible');
  syncViewToPly(false, null);
}

// ===== Navigate to Ply =====
function goToPly(ply, withSound = true) {
  if (!state.reviewData) return;
  const maxPly = state.reviewData.moves.length;
  const clamped = Math.max(0, Math.min(maxPly, ply));
  const prevPly = state.currentPly;
  const exploring = state.exploreMode || state.retryMode;
  els.promoOverlay.classList.remove('visible');

  cancelPendingLiveAnalysis();
  state.exploreMode = false;
  state.exploreChess = null;
  state.exploreEval = null;
  state.retryMode = false;
  state.retryTargetMove = null;
  state.selectedSquare = null;
  state.legalTargets = [];
  state.hoverArrowUci = null;
  els.modeBanner.classList.remove('visible');

  const changed = !exploring && clamped !== prevPly;
  let slideMoves = null;
  if (changed && clamped === prevPly + 1) {
    slideMoves = buildSlidesForMove(state.reviewData.moves[clamped - 1], false);
  } else if (changed && clamped === prevPly - 1) {
    slideMoves = buildSlidesForMove(state.reviewData.moves[prevPly - 1], true);
  }

  state.currentPly = clamped;
  syncViewToPly(withSound && changed, slideMoves);
}

function syncViewToPly(withSound, slideMoves = null) {
  renderBoard(slideMoves);
  updateNavButtons();

  if (!state.reviewData) {
    renderEvalBar(50, '0.0');
    return;
  }

  const m = getCurrentMoveObj();
  if (!m) {
    const startEval = state.reviewData.startEval;
    renderEvalBar(startEval.whiteWinPct, startEval.evalText);
    renderCoachStart();
    renderEngineLines(startEval.topLines || [], startEval.depth);
  } else {
    renderEvalBar(m.whiteWinPct, m.evalText);
    renderCoachForMove(m);
    renderEngineLines(m.topLinesAfter || [], m.depth);

    if (withSound) {
      const isCastle = m.san.startsWith('O-O');
      if (m.classification === 'brilliant') playSound('brilliant');
      else if (m.classification === 'blunder') playSound('blunder');
      else if (m.san.includes('+') || m.san.includes('#')) playSound('check');
      else if (isCastle) playSound('castle');
      else if (m.captured) playSound('capture');
      else playSound('move');
    }
  }

  highlightActiveMoveInList();
  updateGraphCursor();
}

function updateNavButtons() {
  const maxPly = state.reviewData ? state.reviewData.moves.length : 0;
  els.btnFirst.disabled = !state.reviewData || state.currentPly === 0;
  els.btnPrev.disabled = !state.reviewData || state.currentPly === 0;
  els.btnNext.disabled = !state.reviewData || state.currentPly >= maxPly;
  els.btnLast.disabled = !state.reviewData || state.currentPly >= maxPly;
}

// ===== Coach Card (Authentic Chess.com Badge + Minimal Actions) =====
function renderCoachStart() {
  const s = state.reviewData.summary;
  const sec = state.reviewData.elapsedMs ? ` • ${(state.reviewData.elapsedMs / 1000).toFixed(1)}ث` : '';
  els.coachBadgeImg.src = BADGE_DATA_URIS.best;
  els.coachBadgeImg.alt = 'بداية المباراة';
  els.coachTitle.textContent = `${s.white.name} ضد ${s.black.name}`;
  els.coachAccPill.style.display = 'none';
  els.coachEval.textContent = state.reviewData.startEval?.evalText || '+0.2';
  els.coachSub.textContent = `${s.totalPlies} نقلة • دقة الأبيض ${accuracyLabel(s.white.accuracy)} • دقة الأسود ${accuracyLabel(s.black.accuracy)}${sec}`;
  els.coachComment.textContent = `تم تحليل المباراة بالكامل بمحرك Stockfish 16 بعمق ${state.reviewData.depth}. اضغط «التالية» لاستعراض كل نقلة مع دقتها وتصنيفها.`;
  els.coachActions.innerHTML = '';
}

function renderCoachForMove(m) {
  const who = m.color === 'w' ? 'الأبيض' : 'الأسود';
  const badgeKey = CHESSCOM_BADGES[m.classification] ? m.classification : 'good';
  els.coachBadgeImg.src = BADGE_DATA_URIS[badgeKey];
  els.coachBadgeImg.alt = m.badge.labelAr;

  const moveLabel = `${m.moveNumber}${m.color === 'w' ? '.' : '...'} ${m.san}`;
  els.coachTitle.innerHTML = `<span class="mono" dir="ltr">${moveLabel}</span> <span>${m.badge.labelAr}</span>`;

  els.coachAccPill.style.display = 'inline-flex';
  els.coachAccPill.innerHTML = `<span>دقة</span> <span class="mono" dir="ltr">${m.accuracy}%</span>`;
  if (m.accuracy >= 88) {
    els.coachAccPill.style.background = 'rgba(129, 182, 76, 0.18)';
    els.coachAccPill.style.color = '#c2f08e';
    els.coachAccPill.style.borderColor = 'rgba(129, 182, 76, 0.4)';
  } else if (m.accuracy >= 65) {
    els.coachAccPill.style.background = 'rgba(247, 198, 49, 0.16)';
    els.coachAccPill.style.color = '#fde18a';
    els.coachAccPill.style.borderColor = 'rgba(247, 198, 49, 0.4)';
  } else {
    els.coachAccPill.style.background = 'rgba(202, 52, 49, 0.2)';
    els.coachAccPill.style.color = '#ffa6a3';
    els.coachAccPill.style.borderColor = 'rgba(202, 52, 49, 0.45)';
  }

  els.coachEval.textContent = m.evalText;
  const bestPart =
    m.bestMoveSan && m.bestMoveSan !== m.san
      ? ` • الأفضل: <span class="mono" dir="ltr">${m.bestMoveSan}</span>`
      : '';
  const evalShift =
    m.evalBeforeText && m.evalBeforeText !== m.evalText
      ? ` • <span class="mono" dir="ltr">${m.evalBeforeText} → ${m.evalText}</span>`
      : '';
  const totalPlies = state.reviewData?.moves?.length || 0;
  els.coachSub.innerHTML = `نقلة ${who} <span class="mono" dir="ltr">(${m.ply}/${totalPlies})</span>${evalShift}${bestPart}`;
  if (m.verificationDepth) {
    els.coachSub.append(` • تدقيق ⁦D${m.verificationDepth}⁩`);
  }
  els.coachComment.textContent = m.commentAr.replace(/[a-zA-Z0-9][a-zA-Z0-9.+#=!?-]*/g, '\u2066$&\u2069');
  els.coachComment.scrollTop = 0;
  els.coachComment.parentElement.scrollTop = 0;

  els.coachActions.innerHTML = '';

  const isSuboptimal = ['mistake', 'miss', 'blunder'].includes(m.classification);
  if (isSuboptimal && m.bestMoveUci) {
    const showBestBtn = document.createElement('button');
    showBestBtn.className = 'coach-btn primary';
    showBestBtn.innerHTML = `<svg class="btn-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><line x1="7" y1="17" x2="17" y2="7"/><polyline points="7 7 17 7 17 17"/></svg><span>عرض أفضل نقلة</span><span class="mono" dir="ltr">(${m.bestMoveSan})</span>`;
    showBestBtn.addEventListener('click', () => previewBestLine(m));
    els.coachActions.appendChild(showBestBtn);
  }
}

function previewBestLine(m) {
  stopAutoPlay();
  const chess = new Chess(m.fenBefore);
  const move = chess.move({
    from: m.bestMoveUci.slice(0, 2),
    to: m.bestMoveUci.slice(2, 4),
    promotion: m.bestMoveUci[4],
  });
  if (!move) return;

  state.exploreMode = true;
  state.exploreChess = chess;
  state.exploreLastMove = move;
  state.exploreEval = null;
  playSound(move.captured ? 'capture' : 'move');
  showModeBanner(
    `أفضل نقلة بديلة: ⁦${move.san}⁩ (${(m.bestLineSan || []).slice(0, 4).join(' ')})`,
    'explore'
  );
  renderBoard(buildSlidesForMove(move, false));
  scheduleLiveFenAnalysis(chess.fen(), 3, true);
}

function renderEngineLines(lines, depth, title = 'خطوط Stockfish 16') {
  els.linesHeaderTitle.textContent = title;
  els.linesDepthBadge.textContent = lines?.length ? `D${depth}` : '';

  if (!lines || lines.length === 0) {
    els.engineLinesBody.innerHTML = `<div style="padding:10px; text-align:center; font-size:12px; color:var(--text-muted);">موقف منتهي</div>`;
    return;
  }

  const frag = document.createDocumentFragment();
  for (const line of lines) {
    const row = document.createElement('div');
    row.className = 'engine-line-row';
    const isPos = line.score >= 0;
    row.innerHTML = `
      <span class="line-eval mono ${isPos ? 'pos' : 'neg'}" dir="ltr">${line.evalText}</span>
      <span class="line-pv mono" dir="ltr">${(line.pvSan || []).join(' ')}</span>
    `;
    row.addEventListener('mouseenter', () => {
      if (state.hoverArrowUci !== line.moveUci) {
        state.hoverArrowUci = line.moveUci;
        renderArrows();
      }
    });
    row.addEventListener('mouseleave', () => {
      if (state.hoverArrowUci !== null) {
        state.hoverArrowUci = null;
        renderArrows();
      }
    });
    row.addEventListener('click', () => {
      if (line.moveUci && line.moveUci.length >= 4) {
        document.getElementById('analysisSheet').close();
        executeInteractiveMove(line.moveUci.slice(0, 2), line.moveUci.slice(2, 4), line.moveUci[4]);
      }
    });
    frag.appendChild(row);
  }
  els.engineLinesBody.innerHTML = '';
  els.engineLinesBody.appendChild(frag);
}

// ===== O(1) Move List (Side-by-Side Per-Move Accuracy + Exact Chess.com Badge) =====
function renderMoveList() {
  if (!state.reviewData) return;
  const moves = state.reviewData.moves;
  state.moveCellMap.clear();
  state.activeMoveCell = null;

  const frag = document.createDocumentFragment();
  for (let i = 0; i < moves.length;) {
    const number = moves[i].moveNumber;
    const w = moves[i].color === 'w' ? moves[i++] : null;
    const b = moves[i]?.color === 'b' ? moves[i++] : null;

    const pair = document.createElement('div');
    pair.className = 'move-pair';

    const num = document.createElement('div');
    num.className = 'move-num mono';
    num.textContent = `${number}.`;
    pair.appendChild(num);

    pair.appendChild(w ? createMoveCell(w) : document.createElement('div'));
    pair.appendChild(b ? createMoveCell(b) : document.createElement('div'));
    frag.appendChild(pair);
  }
  els.movesList.innerHTML = '';
  els.movesList.appendChild(frag);
}

function createMoveCell(m) {
  const cell = document.createElement('button');
  cell.type = 'button';
  cell.title = m.badge.labelAr;
  cell.className = 'move-cell mono';
  cell.dataset.ply = String(m.ply);
  cell.innerHTML = `
    <span>${m.san}</span>
    <span class="move-cell-meta">
      <span class="move-acc-mini">${m.accuracy}%</span>
      ${badgeImgHtml(m.classification, 18)}
    </span>
  `;
  state.moveCellMap.set(m.ply, cell);
  return cell;
}

function highlightActiveMoveInList() {
  if (state.activeMoveCell) {
    state.activeMoveCell.classList.remove('active');
    state.activeMoveCell.removeAttribute('aria-current');
    state.activeMoveCell = null;
  }
  const nextCell = state.moveCellMap.get(state.currentPly);
  if (!nextCell) els.movesList.scrollTo(0, 0);
  if (nextCell) {
    nextCell.classList.add('active');
    nextCell.setAttribute("aria-current", "step");
    state.activeMoveCell = nextCell;
    const box = els.movesList;
    if (box.clientHeight > 0) {
      const boxRect = box.getBoundingClientRect();
      const cellRect = nextCell.getBoundingClientRect();
      if (box.scrollWidth > box.clientWidth && getComputedStyle(box).display === 'flex') {
        box.scrollLeft += cellRect.left - boxRect.left + (cellRect.width - box.clientWidth) / 2;
        return;
      }
      const relTop = cellRect.top - boxRect.top + box.scrollTop;
      const relBottom = relTop + cellRect.height;
      if (relTop < box.scrollTop) {
        box.scrollTop = Math.max(0, relTop - 8);
      } else if (relBottom > box.scrollTop + box.clientHeight) {
        box.scrollTop = relBottom - box.clientHeight + 8;
      }
    }
  }
}

// ===== Summary Report (All 10 Exact Chess.com Badges!) =====
function renderSummary() {
  const { summary } = state.reviewData;

  els.sumWhiteName.textContent = summary.white.name;
  els.sumWhiteAcc.textContent = accuracyLabel(summary.white.accuracy);
  els.sumWhiteEst.textContent = summary.white.estimatedRating ?? '—';

  els.sumBlackName.textContent = summary.black.name;
  els.sumBlackAcc.textContent = accuracyLabel(summary.black.accuracy);
  els.sumBlackEst.textContent = summary.black.estimatedRating ?? '—';

  if (summary.opening) {
    els.openingBar.style.display = 'flex';
    els.openingEco.textContent = summary.opening.eco;
    els.openingNameAr.textContent = summary.opening.nameAr;
    els.openingNameEn.textContent = summary.opening.name;
  }

  const tableFrag = document.createDocumentFragment();
  for (const key of CLASSIFICATION_KEYS) {
    const cat = CHESSCOM_BADGES[key];
    const wCount = summary.white.counts[key] || 0;
    const bCount = summary.black.counts[key] || 0;

    const row = document.createElement('div');
    row.className = 'class-row';
    row.title = `اضغط للتنقل بين نقلات: ${cat.labelAr}`;
    row.innerHTML = `
      <div class="class-count mono ${wCount === 0 ? 'zero' : ''}" style="${wCount > 0 ? `color:${cat.color}` : ''}">${wCount}</div>
      <div class="class-center">
        ${badgeImgHtml(key, 22)}
        <span>${cat.labelAr}</span>
      </div>
      <div class="class-count mono ${bCount === 0 ? 'zero' : ''}" style="${bCount > 0 ? `color:${cat.color}` : ''}">${bCount}</div>
    `;
    row.addEventListener('click', () => jumpToCategory(key));
    tableFrag.appendChild(row);
  }
  els.classTable.innerHTML = '';
  els.classTable.appendChild(tableFrag);

  const phaseDefs = [
    { key: 'opening', label: 'الافتتاح' },
    { key: 'middlegame', label: 'وسط الدور' },
    { key: 'endgame', label: 'النهاية' },
  ];
  const phaseBadgeKey = (ph) => {
    if (!ph) return null;
    if (ph.accuracy >= 90) return 'best';
    if (ph.accuracy >= 80) return 'excellent';
    if (ph.accuracy >= 68) return 'inaccuracy';
    if (ph.accuracy >= 52) return 'mistake';
    return 'blunder';
  };
  const phaseFrag = document.createDocumentFragment();
  for (const ph of phaseDefs) {
    const wp = summary.white.phases[ph.key];
    const bp = summary.black.phases[ph.key];
    const row = document.createElement('div');
    row.className = 'phase-row';
    row.innerHTML = `
      <div class="phase-val right">
        ${wp ? `${badgeImgHtml(phaseBadgeKey(wp), 19)}<span>${wp.label}</span>` : '<span style="color:var(--text-muted)">—</span>'}
      </div>
      <div class="phase-label">${ph.label}</div>
      <div class="phase-val left">
        ${bp ? `<span>${bp.label}</span>${badgeImgHtml(phaseBadgeKey(bp), 19)}` : '<span style="color:var(--text-muted)">—</span>'}
      </div>
    `;
    phaseFrag.appendChild(row);
  }
  els.phasesCard.innerHTML = '';
  els.phasesCard.appendChild(phaseFrag);

  if (summary.keyMoments && summary.keyMoments.length > 0) {
    els.momentsSection.style.display = 'block';
    const mFrag = document.createDocumentFragment();
    for (const km of summary.keyMoments) {
      const btn = document.createElement('button');
      btn.className = 'moment-chip';
      btn.innerHTML = `
        ${badgeImgHtml(km.classification, 19)}
        <span class="mono" dir="ltr">${km.moveNumber}${km.color === 'w' ? '.' : '...'} ${km.san}</span>
      `;
      btn.addEventListener('click', () => {
        switchTab('review');
        goToPly(km.ply, true);
      });
      mFrag.appendChild(btn);
    }
    els.momentsWrap.innerHTML = '';
    els.momentsWrap.appendChild(mFrag);
  } else {
    els.momentsSection.style.display = 'none';
  }

  state.graphDrawn = false;
  drawEvalGraphStatic();
  updateGraphCursor();
}

function jumpToCategory(key) {
  if (!state.reviewData) return;
  const matching = state.reviewData.moves.filter((m) => m.classification === key);
  if (matching.length === 0) return;
  const idx = (state.categoryCursor[key] || 0) % matching.length;
  state.categoryCursor[key] = idx + 1;
  switchTab('review');
  goToPly(matching[idx].ply, true);
}

function drawEvalGraphStatic() {
  const canvas = els.evalGraph;
  if (!canvas || !state.reviewData) return;
  const w = canvas.clientWidth || 380;
  const h = canvas.clientHeight || 102;
  if (w === 0) return;

  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = w * dpr;
  canvas.height = h * dpr;
  const ctx = canvas.getContext('2d');
  ctx.scale(dpr, dpr);

  const moves = state.reviewData.moves;
  const points = [
    { ply: 0, cp: state.reviewData.startEval?.evalGraphCp ?? 20, move: null },
    ...moves.map((m) => ({ ply: m.ply, cp: m.evalGraphCp, move: m })),
  ];

  ctx.fillStyle = '#2d2824';
  ctx.fillRect(0, 0, w, h);

  const midY = h / 2;
  const cpToY = (cp) => midY - Math.tanh(cp / 450) * (h * 0.46);
  const stepX = points.length > 1 ? w / (points.length - 1) : w;

  ctx.beginPath();
  ctx.moveTo(0, h);
  for (let i = 0; i < points.length; i++) {
    ctx.lineTo(i * stepX, cpToY(points[i].cp));
  }
  ctx.lineTo(w, h);
  ctx.closePath();
  ctx.fillStyle = '#efe9df';
  ctx.fill();

  ctx.strokeStyle = 'rgba(129, 182, 76, 0.5)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(0, midY);
  ctx.lineTo(w, midY);
  ctx.stroke();

  for (let i = 1; i < points.length; i++) {
    const m = points[i].move;
    if (m && ['brilliant', 'great', 'blunder', 'miss'].includes(m.classification)) {
      ctx.beginPath();
      ctx.arc(i * stepX, cpToY(points[i].cp), 3.6, 0, Math.PI * 2);
      ctx.fillStyle = CHESSCOM_BADGES[m.classification]?.color || m.badge.color;
      ctx.fill();
      ctx.strokeStyle = '#1b1714';
      ctx.lineWidth = 1;
      ctx.stroke();
    }
  }

  state.graphDrawn = true;
}

function updateGraphCursor() {
  if (!state.reviewData || !els.evalGraphCursor) return;
  const total = state.reviewData.moves.length;
  const w = els.evalGraph.clientWidth || 380;
  const x = total > 0 ? (state.currentPly / total) * w : 0;
  els.evalGraphCursor.style.transform = `translateX(${x.toFixed(1)}px)`;
}

els.evalGraph.addEventListener('click', (e) => {
  if (!state.reviewData) return;
  const rect = els.evalGraph.getBoundingClientRect();
  const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
  const ply = Math.round(ratio * state.reviewData.moves.length);
  goToPly(ply, true);
});

els.evalGraph.addEventListener('mousemove', (e) => {
  if (!state.reviewData) return;
  const rect = els.evalGraph.getBoundingClientRect();
  const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
  const ply = Math.round(ratio * state.reviewData.moves.length);
  if (ply === state.lastGraphHoverPly) return;
  state.lastGraphHoverPly = ply;
  if (ply === 0) {
    els.graphHoverInfo.textContent = 'البداية';
  } else {
    const m = state.reviewData.moves[ply - 1];
    els.graphHoverInfo.textContent = `${m.moveNumber}${m.color === 'w' ? '.' : '...'} ${m.san} (${m.evalText})`;
  }
});

// ===== Streaming Stockfish Game Review =====
let pendingProgress = null;
let progressRafId = null;

function flushProgressUi() {
  progressRafId = null;
  if (!pendingProgress) return;
  const evt = pendingProgress;
  pendingProgress = null;
  const pct = Math.floor((evt.completed / evt.total) * 100);
  els.progressFill.style.width = `${pct}%`;
  els.progressPct.textContent = `${pct}%`;
  els.progressCount.textContent = `${evt.completed} / ${evt.total}`;
  if (evt.san) {
    els.progressMoveInfo.textContent = `تحليل النقلة ⁦${evt.ply} · ${evt.san}⁩`;
  }
}

async function startAnalysis(pgnText) {
  const pgn = (pgnText ?? els.pgnInput.value).trim();
  hideError();

  if (!pgn) {
    showError('الرجاء لصق نص PGN للمباراة أو اختيار إحدى المباريات الجاهزة.');
    return;
  }

  if (state.reviewAbort) {
    state.reviewAbort.abort();
    state.reviewAbort = null;
  }
  cancelPendingLiveAnalysis();
  stopAutoPlay();

  const controller = new AbortController();
  state.reviewAbort = controller;

  els.analyzeBtn.disabled = true;
  els.progressBox.classList.add('visible');
  els.progressFill.style.width = '0%';
  els.progressPct.textContent = '0%';
  els.progressTitle.textContent = `تحليل Stockfish 16 (عمق ${state.selectedDepth})...`;
  els.progressMoveInfo.textContent = 'قراءة الـ PGN وتجهيز المحرك...';
  els.progressCount.textContent = '';

  try {
    const depth = state.selectedDepth;
    const moves = [];
    const started = performance.now();
    let first, meta, failures = 0;
    do {
      let segment;
      try {
        const response = await fetch('/api/review', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ pgn, depth, segmented: true, offset: moves.length,
            previous: moves.at(-1)?.classification }),
          signal: controller.signal,
        });
        if (!response.ok) {
          const data = await response.json().catch(() => ({}));
          if (response.status < 500) failures = 2;
          throw new Error(data.error || 'تعذّر الاتصال بالخادم.');
        }
        let buffer = '';
        function receive(line) {
          if (!line.trim()) return;
          const event = JSON.parse(line);
          if (event.type === 'init') {
            if (meta && meta.totalPlies !== event.totalPlies) throw new Error('تغيّر عدد النقلات.');
            meta = event;
          } else if (event.type === 'progress') handleStreamEvent(event);
          else if (event.type === 'error') throw new Error(event.error);
          else if (event.type === 'segment') segment = event;
        }
        const reader = response.body.getReader();
        const decoder = new TextDecoder();
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          const lines = (buffer + decoder.decode(value, { stream: true })).split('\n');
          buffer = lines.pop();
          for (const line of lines) receive(line);
        }
        receive(buffer + decoder.decode());
        if (!meta || segment?.offset !== moves.length || !segment.moves.length ||
            moves.length + segment.moves.length > meta.totalPlies ||
            segment.moves.some((m,i) => m.ply !== moves.length+i+1 || !m.evalText ||
              !Number.isFinite(m.accuracy) || m.fenBefore !==
              (segment.moves[i-1]?.fenAfter ?? moves.at(-1)?.fenAfter ?? meta.startFen))) {
          throw new Error('انقطع البث قبل اكتمال جميع النقلات.');
        }
      } catch (err) {
        if (controller.signal.aborted || ++failures > 2) throw err;
        await new Promise(resolve => setTimeout(resolve, failures * 500));
        continue;
      }
      first ??= segment;
      failures = 0;
      moves.push(...segment.moves);
    } while (!first || moves.length < meta.totalPlies);
    if (controller.signal.aborted) return;
    handleStreamEvent({ ...first, type: 'complete', moves,
      elapsedMs: performance.now() - started,
      summary: buildGameSummary(moves, meta.headers, meta.opening) });
  } catch (err) {
    if (!controller.signal.aborted && state.reviewAbort === controller) {
      showError(err.message || 'حدث خطأ أثناء الاتصال بمحرك Stockfish.');
    }
  } finally {
    if (state.reviewAbort === controller) {
      state.reviewAbort = null;
      els.analyzeBtn.disabled = false;
      els.progressBox.classList.remove('visible');
    }
  }
}

function handleStreamEvent(evt) {
  if (evt.type === 'progress') {
    pendingProgress = evt;
    if (!progressRafId) {
      progressRafId = requestAnimationFrame(flushProgressUi);
    }
  } else if (evt.type === 'error') {
    showError(evt.error);
  } else if (evt.type === 'complete') {
    els.engineNameText.textContent = evt.engine;
    state.reviewData = evt;
    state.currentPly = 0;
    state.categoryCursor = {};
    state.lastMaterialFen = '';
    els.tabBtnSummary.disabled = false;
    els.tabBtnReview.disabled = false;
    stopAutoPlay();
    renderSummary();
    renderMoveList();
    switchTab('summary');
    goToPly(0, false);
    playSound('brilliant');
  }
}

function showError(msg) {
  els.errorBox.textContent = msg;
  els.errorBox.classList.add('visible');
}

function hideError() {
  els.errorBox.classList.remove('visible');
}

// ===== Tabs, Auto-Play (Spacebar) & Keyboard Shortcuts =====
function switchTab(name) {
  document.body.classList.toggle('reviewing', name === 'review');
  if (name === 'review') document.body.scrollTop = 0;
  els.tabBtns.forEach((b) => b.classList.toggle('active', b.dataset.tab === name));
  els.paneImport.classList.toggle('active', name === 'import');
  els.paneSummary.classList.toggle('active', name === 'summary');
  els.paneReview.classList.toggle('active', name === 'review');
  if (name === 'summary') {
    requestAnimationFrame(() => {
      if (!state.graphDrawn) drawEvalGraphStatic();
      updateGraphCursor();
    });
  } else if (name === 'review') {
    requestAnimationFrame(() => {
      highlightActiveMoveInList();
    });
  }
}

function toggleAutoPlay() {
  if (!state.reviewData) return;
  if (state.isPlaying) {
    stopAutoPlay();
  } else {
    if (state.currentPly >= state.reviewData.moves.length) {
      goToPly(0, false);
    }
    state.isPlaying = true;
    state.playTimer = setInterval(() => {
      if (!state.reviewData || state.currentPly >= state.reviewData.moves.length) {
        stopAutoPlay();
        return;
      }
      goToPly(state.currentPly + 1, true);
    }, 900);
  }
}

function stopAutoPlay() {
  state.isPlaying = false;
  if (state.playTimer) {
    clearInterval(state.playTimer);
    state.playTimer = null;
  }
}

// ===== Event Wiring =====
function initUI() {
  const sheet = document.getElementById('analysisSheet');
  sheet.addEventListener('close', () => {
    state.hoverArrowUci = null;
    renderArrows();
  });
  document.getElementById('showLines').addEventListener('click', () => {
    stopAutoPlay();
    document.getElementById("sheetMeta").replaceChildren(...Array.from(els.coachSub.childNodes, node => node.cloneNode(true)));
    document.getElementById('fullComment').textContent = els.coachComment.textContent;
    sheet.showModal();
    sheet.scrollTop = 0;
  });
  sheet.addEventListener('click', event => {
    if (event.target === sheet && event.clientY < sheet.getBoundingClientRect().top) sheet.close();
  });
  new ResizeObserver(() => {
    if (els.paneReview.classList.contains('active')) highlightActiveMoveInList();
  }).observe(els.movesList);
  initBoardDom();
  els.coachBadgeImg.src = BADGE_DATA_URIS.best;

  els.movesList.addEventListener('click', (e) => {
    const cell = e.target.closest('.move-cell');
    if (cell && cell.dataset.ply) {
      stopAutoPlay();
      goToPly(parseInt(cell.dataset.ply, 10), true);
    }
  });

  const sFrag = document.createDocumentFragment();
  for (const s of SAMPLE_GAMES) {
    const card = document.createElement('div');
    card.className = 'sample-card';
    card.innerHTML = `
      <div>
        <div class="sample-title">${s.title}</div>
        <div class="sample-desc">${s.desc}</div>
      </div>
      <span class="sample-tag">${s.tag}</span>
    `;
    card.addEventListener('click', () => {
      els.pgnInput.value = s.pgn;
      startAnalysis(s.pgn);
    });
    sFrag.appendChild(card);
  }
  els.samplesList.appendChild(sFrag);

  els.depthGrid.querySelectorAll('.depth-option').forEach((opt) => {
    opt.addEventListener('click', () => {
      els.depthGrid.querySelectorAll('.depth-option').forEach((o) => o.classList.remove('selected'));
      opt.classList.add('selected');
      state.selectedDepth = parseInt(opt.dataset.depth, 10);
    });
  });

  els.tabBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      if (!btn.disabled) switchTab(btn.dataset.tab);
    });
  });

  els.analyzeBtn.addEventListener('click', () => startAnalysis());
  els.startReviewBtn.addEventListener('click', () => {
    switchTab('review');
    if (state.currentPly === 0 && state.reviewData?.moves?.length > 0) {
      goToPly(1, true);
    }
  });
  els.exitModeBtn.addEventListener('click', exitInteractiveModes);

  els.pgnFileInput.addEventListener('change', (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      els.pgnInput.value = String(reader.result || '');
    };
    reader.readAsText(file);
  });

  els.btnFirst.addEventListener('click', () => { stopAutoPlay(); goToPly(0, false); });
  els.btnPrev.addEventListener('click', () => { stopAutoPlay(); goToPly(state.currentPly - 1, true); });
  els.btnNext.addEventListener('click', () => {
    stopAutoPlay();
    if (state.reviewData && els.paneSummary.classList.contains('active')) {
      switchTab('review');
    }
    goToPly(state.currentPly + 1, true);
  });
  els.btnLast.addEventListener('click', () => {
    stopAutoPlay();
    if (state.reviewData && els.paneSummary.classList.contains('active')) {
      switchTab('review');
    }
    goToPly(state.reviewData?.moves.length || 0, true);
  });

  els.btnFlip.addEventListener('click', () => {
    state.flipped = !state.flipped;
    state.lastArrowSvg = '';
    renderBoard();
    const m = getCurrentMoveObj();
    if (state.exploreMode && state.exploreEval) {
      renderEvalBar(state.exploreEval.whiteWinPct, state.exploreEval.evalText);
    } else if (m) {
      renderEvalBar(m.whiteWinPct, m.evalText);
    } else {
      renderEvalBar(state.reviewData?.startEval?.whiteWinPct ?? 50, state.reviewData?.startEval?.evalText ?? '0.0');
    }
  });

  els.themeBtn.addEventListener('click', () => {
    BOARD_THEMES.forEach((t) => { if (t.cls) document.body.classList.remove(t.cls); });
    state.themeIdx = (state.themeIdx + 1) % BOARD_THEMES.length;
    const theme = BOARD_THEMES[state.themeIdx];
    if (theme.cls) document.body.classList.add(theme.cls);
    els.themeBtn.title = `خامة الرقعة: ${theme.label}`;
  });

  els.soundBtn.addEventListener('click', () => {
    state.soundEnabled = !state.soundEnabled;
    els.soundBtn.classList.toggle('active', state.soundEnabled);
    els.soundBtn.innerHTML = state.soundEnabled ? SOUND_ON_SVG : SOUND_OFF_SVG;
  });

  document.addEventListener('keydown', (e) => {
    if (sheet.open || e.ctrlKey || e.altKey || e.metaKey || e.target.matches('input, textarea, select, [contenteditable]')) return;
    if (els.promoOverlay.classList.contains('visible')) {
      if (e.key === 'Escape') els.promoOverlay.classList.remove('visible');
      return;
    }
    if (e.key === ' ' && e.target.closest('button')) return;
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      stopAutoPlay();
      if (state.reviewData && els.paneSummary.classList.contains('active')) {
        switchTab('review');
      }
      goToPly(state.currentPly + 1, true);
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      stopAutoPlay();
      goToPly(state.currentPly - 1, true);
    } else if (e.key === 'ArrowUp' || e.key === 'Home') {
      e.preventDefault();
      stopAutoPlay();
      goToPly(0, false);
    } else if (e.key === 'ArrowDown' || e.key === 'End') {
      e.preventDefault();
      stopAutoPlay();
      if (state.reviewData && els.paneSummary.classList.contains('active')) {
        switchTab('review');
      }
      goToPly(state.reviewData?.moves.length || 0, true);
    } else if (e.key === 'f' || e.key === 'F') {
      els.btnFlip.click();
    } else if (e.key === ' ') {
      if (state.reviewData) {
        e.preventDefault();
        toggleAutoPlay();
      }
    }
  });

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && state.isPlaying) {
      stopAutoPlay();
    }
  });

  let resizeTimer = null;
  window.addEventListener('resize', () => {
    if (!state.reviewData) return;
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => {
      highlightActiveMoveInList();
      state.graphDrawn = false;
      if (els.paneSummary.classList.contains('active')) {
        drawEvalGraphStatic();
        updateGraphCursor();
      }
    }, 150);
  });

  fetch('/api/health')
    .then((r) => r.json())
    .then((d) => {
      if (!d.ok) els.engineNameText.textContent = d.error;
      if (d.engine) {
        els.engineNameText.textContent = d.engine;
      }
    })
    .catch(() => {});

  renderBoard();
  updateNavButtons();
}

initUI();
