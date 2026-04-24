'use strict';

const THEME_NAMES = ['hope', 'peace', 'strength', 'love', 'faith', 'courage'];

const THEME_LABELS = {
  hope:     'Hope',
  peace:    'Peace',
  strength: 'Strength',
  love:     'Love',
  faith:    'Faith',
  courage:  'Courage',
};

function buildThemePool(allVerses) {
  const pool = {};
  for (const theme of THEME_NAMES) pool[theme] = [];
  for (const v of allVerses) {
    const t = (v.theme || '').toLowerCase();
    if (pool[t]) pool[t].push(v);
  }
  const total = Object.values(pool).reduce((n, arr) => n + arr.length, 0);
  console.log(`[verse-themes] ${total} themed verses loaded across ${THEME_NAMES.length} themes`);
  return pool;
}

function todayTheme() {
  const dayIndex = Math.floor(Date.now() / 86400000);
  return THEME_NAMES[dayIndex % THEME_NAMES.length];
}

function todayKey() {
  return new Date().toISOString().slice(0, 10);
}

let _dailyCache = { key: null, verse: null };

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
