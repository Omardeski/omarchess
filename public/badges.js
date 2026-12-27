// Authentic Chess.com Game Review vector SVG classification badges
// Pre-encoded as GPU-cached data URIs for crisp Retina rendering everywhere (board, Coach, report table, move list)

function badgeSvg(bgTop, bgBot, innerSvg) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 40">
    <defs>
      <linearGradient id="g" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="${bgTop}"/>
        <stop offset="100%" stop-color="${bgBot}"/>
      </linearGradient>
    </defs>
    <circle cx="20" cy="20" r="19" fill="url(#g)"/>
    <circle cx="20" cy="20" r="18.3" fill="none" stroke="rgba(255,255,255,0.22)" stroke-width="1.2"/>
    ${innerSvg}
  </svg>`;
}

export const CHESSCOM_BADGES = {
  // Brilliant (!!) — Signature Chess.com Teal
  brilliant: {
    key: 'brilliant',
    labelAr: 'عبقرية',
    labelEn: 'Brilliant',
    color: '#26c2a3',
    svg: badgeSvg(
      '#2dd4b3',
      '#1aa68a',
      `<g fill="#fff">
        <rect x="11.2" y="8.5" width="5.4" height="15" rx="2.7"/>
        <circle cx="13.9" cy="28.6" r="2.9"/>
        <rect x="23.4" y="8.5" width="5.4" height="15" rx="2.7"/>
        <circle cx="26.1" cy="28.6" r="2.9"/>
      </g>`
    ),
  },

  // Great (!) — Signature Chess.com Steel Blue
  great: {
    key: 'great',
    labelAr: 'رائعة',
    labelEn: 'Great',
    color: '#5c8bb0',
    svg: badgeSvg(
      '#6b9cc4',
      '#4b779b',
      `<g fill="#fff">
        <rect x="17.1" y="8.5" width="5.8" height="15.2" rx="2.9"/>
        <circle cx="20" cy="28.8" r="3.1"/>
      </g>`
    ),
  },

  // Best (★) — Signature Chess.com Emerald Green + Rounded 5-Point Star
  best: {
    key: 'best',
    labelAr: 'الأفضل',
    labelEn: 'Best',
    color: '#81b64c',
    svg: badgeSvg(
      '#93c95b',
      '#6ea23c',
      `<path fill="#fff" d="M20 8.2l3.15 6.85 7.45.88-5.52 5.1 1.48 7.37L20 24.7l-6.56 3.7 1.48-7.37-5.52-5.1 7.45-.88z" stroke="#fff" stroke-width="1.2" stroke-linejoin="round"/>`
    ),
  },

  // Excellent (Thumbs Up) — Signature Chess.com Bright Lime + Crisp Thumbs-Up
  excellent: {
    key: 'excellent',
    labelAr: 'ممتازة',
    labelEn: 'Excellent',
    color: '#96bc4b',
    svg: badgeSvg(
      '#a8cf5c',
      '#7fa638',
      `<g fill="#fff">
        <rect x="10.2" y="18.2" width="4.4" height="10.6" rx="1.5"/>
        <path d="M16.5 18.4l3.5-7.4c.5-1 1.8-1.3 2.7-.7.8.5 1.1 1.5.9 2.4l-.8 3.9h5.3c1.6 0 2.7 1.4 2.4 3l-1.3 6.8c-.3 1.4-1.5 2.4-2.9 2.4h-8.3c-.8 0-1.5-.7-1.5-1.5v-8.9z"/>
      </g>`
    ),
  },

  // Good (✓) — Signature Chess.com Muted Sage Green + Bold Rounded Checkmark
  good: {
    key: 'good',
    labelAr: 'جيدة',
    labelEn: 'Good',
    color: '#95af8a',
    svg: badgeSvg(
      '#a5be9a',
      '#7b9770',
      `<path fill="none" stroke="#fff" stroke-width="4.4" stroke-linecap="round" stroke-linejoin="round" d="M11.5 20.8l5.8 5.8 11.4-12.4"/>`
    ),
  },

  // Book (Open Book) — Signature Chess.com Warm Tan/Brown + Open Book Vector
  book: {
    key: 'book',
    labelAr: 'كتابية',
    labelEn: 'Book',
    color: '#c49a6c',
    svg: badgeSvg(
      '#d5ad81',
      '#a97f53',
      `<path fill="#fff" d="M19.2 14.2c-2.2-1.8-5.6-2.4-8.7-1.8-.6.1-1 .6-1 1.2v13.2c0 .7.7 1.2 1.4 1.1 2.9-.5 6 .1 8.3 1.7V14.2zm1.6 0v15.4c2.3-1.6 5.4-2.2 8.3-1.7.7.1 1.4-.4 1.4-1.1V13.6c0-.6-.4-1.1-1-1.2-3.1-.6-6.5 0-8.7 1.8z"/>`
    ),
  },

  // Inaccuracy (?!) — Signature Chess.com Golden Yellow
  inaccuracy: {
    key: 'inaccuracy',
    labelAr: 'غير دقيقة',
    labelEn: 'Inaccuracy',
    color: '#f7c631',
    svg: badgeSvg(
      '#ffd147',
      '#dfa813',
      `<g fill="#fff">
        <path d="M10.8 14.8c0-3.4 2.7-5.8 6.4-5.8 3.6 0 6.1 2.1 6.1 5.1 0 2.1-1.1 3.5-2.9 4.6-1.2.7-1.6 1.3-1.6 2.6v.8h-3.8v-1.2c0-2.1.8-3.4 2.4-4.3 1.2-.7 1.8-1.3 1.8-2.3 0-1.1-.8-1.9-2.1-1.9-1.4 0-2.3.9-2.4 2.4h-3.9z"/>
        <circle cx="16.9" cy="28.3" r="2.4"/>
        <rect x="25.2" y="9.2" width="4.4" height="14.2" rx="2.2"/>
        <circle cx="27.4" cy="28.3" r="2.4"/>
      </g>`
    ),
  },

  // Mistake (?) — Signature Chess.com Burnt Orange
  mistake: {
    key: 'mistake',
    labelAr: 'خطأ',
    labelEn: 'Mistake',
    color: '#e6912c',
    svg: badgeSvg(
      '#f5a13d',
      '#cc7718',
      `<g fill="#fff">
        <path d="M13.2 15.2c0-3.8 3.1-6.5 7.2-6.5 4.1 0 6.9 2.4 6.9 5.7 0 2.4-1.2 4-3.3 5.2-1.4.8-1.8 1.5-1.8 2.9v.9h-4.3v-1.3c0-2.3.9-3.8 2.7-4.9 1.4-.8 2.1-1.5 2.1-2.6 0-1.2-.9-2.1-2.4-2.1-1.6 0-2.6 1-2.7 2.7h-4.4z"/>
        <circle cx="20" cy="29" r="2.8"/>
      </g>`
    ),
  },

  // Miss (✕) — Signature Chess.com Coral Salmon + Bold Rounded Cross
  miss: {
    key: 'miss',
    labelAr: 'فرصة ضائعة',
    labelEn: 'Miss',
    color: '#ff7769',
    svg: badgeSvg(
      '#ff897d',
      '#df5b4e',
      `<path fill="none" stroke="#fff" stroke-width="4.6" stroke-linecap="round" d="M13 13l14 14M27 13L13 27"/>`
    ),
  },

  // Blunder (??) — Signature Chess.com Crimson Red
  blunder: {
    key: 'blunder',
    labelAr: 'خطأ فادح',
    labelEn: 'Blunder',
    color: '#ca3431',
    svg: badgeSvg(
      '#e44743',
      '#b22421',
      `<g fill="#fff">
        <path d="M7.6 15.1c0-3.2 2.4-5.4 5.7-5.4 3.2 0 5.4 2 5.4 4.8 0 2-.9 3.3-2.5 4.3-1 .6-1.4 1.2-1.4 2.4v.7h-3.4v-1.1c0-1.9.7-3.1 2.1-4 1-.6 1.5-1.1 1.5-2.1 0-1-.7-1.7-1.8-1.7-1.2 0-2 .8-2.1 2.1H7.6z"/>
        <circle cx="13.1" cy="27.8" r="2.2"/>
        <path d="M21.2 15.1c0-3.2 2.4-5.4 5.7-5.4 3.2 0 5.4 2 5.4 4.8 0 2-.9 3.3-2.5 4.3-1 .6-1.4 1.2-1.4 2.4v.7H25v-1.1c0-1.9.7-3.1 2.1-4 1-.6 1.5-1.1 1.5-2.1 0-1-.7-1.7-1.8-1.7-1.2 0-2 .8-2.1 2.1h-3.5z"/>
        <circle cx="26.7" cy="27.8" r="2.2"/>
      </g>`
    ),
  },
};

// Pre-encode every Chess.com badge once into a crisp GPU-cached data URI
export const BADGE_DATA_URIS = Object.fromEntries(
  Object.entries(CHESSCOM_BADGES).map(([k, v]) => [
    k,
    `data:image/svg+xml;charset=utf-8,${encodeURIComponent(v.svg)}`,
  ])
);

export function badgeImgHtml(classification, size = 20, extraClass = '') {
  const key = CHESSCOM_BADGES[classification] ? classification : 'good';
  const meta = CHESSCOM_BADGES[key];
  return `<img src="${BADGE_DATA_URIS[key]}" width="${size}" height="${size}" class="cc-badge-img ${extraClass}" alt="${meta.labelAr}" title="${meta.labelAr} (${meta.labelEn})" draggable="false" />`;
}
