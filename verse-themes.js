'use strict';

const THEME_NAMES = ['hope', 'peace', 'strength', 'love', 'gratitude', 'courage'];

const THEME_LABELS = {
  hope:      'Hope',
  peace:     'Peace',
  strength:  'Strength',
  love:      'Love',
  gratitude: 'Gratitude',
  courage:   'Courage',
};

// Curated verse references per theme — all verified against verses.json (WEB).
// Books: Psalms, Proverbs, Isaiah, Romans, Philippians, John.
const CURATED = {
  hope: [
    ['Romans', 15, 13], ['Romans', 5, 5],   ['Romans', 8, 28], ['Romans', 8, 18],
    ['Romans', 8, 24],  ['Psalms', 31, 24], ['Psalms', 39, 7], ['Psalms', 42, 11],
    ['Psalms', 62, 5],  ['Psalms', 71, 5],  ['Psalms', 119, 114], ['Psalms', 130, 5],
    ['Psalms', 146, 5], ['Psalms', 27, 13], ['Proverbs', 23, 18], ['Proverbs', 24, 14],
    ['Isaiah', 49, 23], ['Isaiah', 43, 19], ['Isaiah', 65, 24], ['Philippians', 1, 6],
  ],
  strength: [
    ['Philippians', 4, 13], ['Isaiah', 40, 31], ['Isaiah', 40, 29], ['Isaiah', 41, 10],
    ['Isaiah', 12, 2],      ['Isaiah', 33, 2],  ['Psalms', 46, 1],  ['Psalms', 27, 1],
    ['Psalms', 28, 7],      ['Psalms', 18, 2],  ['Psalms', 18, 32], ['Psalms', 73, 26],
    ['Psalms', 84, 5],      ['Psalms', 105, 4], ['Psalms', 138, 3], ['Psalms', 59, 16],
    ['Psalms', 68, 35],     ['Proverbs', 18, 10], ['Proverbs', 31, 25], ['Psalms', 29, 11],
  ],
  peace: [
    ['John', 14, 27],       ['John', 16, 33],   ['John', 20, 19],  ['Philippians', 4, 7],
    ['Philippians', 4, 9],  ['Isaiah', 26, 3],  ['Isaiah', 32, 17], ['Isaiah', 48, 18],
    ['Isaiah', 54, 10],     ['Isaiah', 55, 12], ['Romans', 5, 1],  ['Romans', 8, 6],
    ['Romans', 15, 33],     ['Psalms', 4, 8],   ['Psalms', 23, 2], ['Psalms', 46, 10],
    ['Psalms', 85, 8],      ['Psalms', 119, 165], ['Proverbs', 14, 30], ['Proverbs', 3, 17],
  ],
  gratitude: [
    ['Psalms', 107, 1],  ['Psalms', 136, 1],  ['Psalms', 100, 5], ['Psalms', 117, 2],
    ['Psalms', 103, 8],  ['Psalms', 103, 11], ['Psalms', 103, 13], ['Psalms', 63, 3],
    ['Psalms', 16, 11],  ['Psalms', 94, 19],  ['Psalms', 37, 4],  ['Psalms', 33, 21],
    ['Philippians', 4, 4], ['Philippians', 4, 19], ['Isaiah', 61, 3], ['John', 10, 10],
    ['John', 16, 22],    ['Romans', 8, 32],   ['Psalms', 31, 7],  ['Psalms', 89, 1],
  ],
  love: [
    ['John', 3, 16],    ['John', 13, 34],  ['John', 15, 9],   ['John', 15, 12],
    ['John', 15, 13],   ['Romans', 5, 8],  ['Romans', 8, 35], ['Romans', 8, 37],
    ['Romans', 8, 39],  ['Psalms', 36, 5], ['Psalms', 36, 7], ['Psalms', 86, 15],
    ['Isaiah', 43, 4],  ['Isaiah', 54, 10], ['Isaiah', 63, 9], ['Proverbs', 10, 12],
    ['Proverbs', 17, 17], ['Philippians', 1, 9], ['Psalms', 103, 8], ['Psalms', 117, 2],
  ],
  courage: [
    ['Isaiah', 41, 10], ['Isaiah', 41, 13], ['Isaiah', 43, 1],  ['Isaiah', 43, 2],
    ['Isaiah', 43, 5],  ['Isaiah', 54, 4],  ['Proverbs', 3, 5], ['Proverbs', 3, 6],
    ['Proverbs', 28, 1], ['Proverbs', 29, 25], ['Proverbs', 24, 16], ['Psalms', 23, 4],
    ['Psalms', 27, 14], ['Psalms', 34, 4],  ['Psalms', 55, 22], ['Psalms', 56, 3],
    ['Psalms', 118, 6], ['Psalms', 121, 2], ['Romans', 8, 31], ['John', 14, 1],
  ],
};

// Build theme pools by matching CURATED references against the verse dataset
function buildThemePool(allVerses) {
  const idx = new Map();
  for (const v of allVerses) {
    idx.set(`${v.book}|${v.chapter}|${v.verse}`, v);
  }

  const pool = {};
  let matched = 0;
  let missed = 0;

  for (const [theme, refs] of Object.entries(CURATED)) {
    pool[theme] = [];
    for (const [book, chapter, verse] of refs) {
      const v = idx.get(`${book}|${chapter}|${verse}`);
      if (v) {
        pool[theme].push({ ...v, theme });
        matched++;
      } else {
        missed++;
      }
    }
  }

  console.log(`[verse-themes] ${matched} themed verses loaded across ${THEME_NAMES.length} themes (${missed} refs not in dataset)`);
  return pool;
}

// Today's theme cycles through THEME_NAMES by calendar day
function todayTheme() {
  const dayIndex = Math.floor(Date.now() / 86400000);
  return THEME_NAMES[dayIndex % THEME_NAMES.length];
}

function todayKey() {
  return new Date().toISOString().slice(0, 10);
}

let _dailyCache = { key: null, verse: null };

// Deterministic verse for today — same all day, drawn from today's theme pool
function getDailyVerse(pool) {
  const key = todayKey();
  if (_dailyCache.key === key && _dailyCache.verse) return _dailyCache.verse;

  const theme = todayTheme();
  const candidates = pool[theme] || [];
  if (candidates.length === 0) return null;

  let h = 0;
  for (let i = 0; i < key.length; i++) h = ((h << 5) - h + key.charCodeAt(i)) | 0;
  const idx = Math.abs(h) % candidates.length;
  _dailyCache = { key, verse: candidates[idx] };
  return _dailyCache.verse;
}

// Pick a random verse from today's theme, avoiding a short recent window
const _recentThemed = [];
const RECENT_WINDOW = 10;

function pickThemed(pool) {
  const theme = todayTheme();
  const all = pool[theme] || [];
  const candidates = all.filter(
    (v) => !_recentThemed.includes(`${v.book}|${v.chapter}|${v.verse}`)
  );
  const source = candidates.length > 0 ? candidates : all;
  if (source.length === 0) return null;

  const picked = source[Math.floor(Math.random() * source.length)];
  const vkey = `${picked.book}|${picked.chapter}|${picked.verse}`;
  _recentThemed.push(vkey);
  if (_recentThemed.length > RECENT_WINDOW) _recentThemed.shift();
  return picked;
}

module.exports = { buildThemePool, getDailyVerse, pickThemed, todayTheme, THEME_NAMES, THEME_LABELS };
