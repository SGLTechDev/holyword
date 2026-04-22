const fs = require('fs');
const path = require('path');
const { app } = require('electron');

let cacheFile = null;
let cache = {};

function init() {
  const dir = app.getPath('userData');
  cacheFile = path.join(dir, 'verse-cache.json');
  if (fs.existsSync(cacheFile)) {
    try { cache = JSON.parse(fs.readFileSync(cacheFile, 'utf8')); } catch { cache = {}; }
  }
}

function get(ref) {
  return cache[ref] || null;
}

function set(ref, data) {
  cache[ref] = data;
  if (!cacheFile) return;
  try { fs.writeFileSync(cacheFile, JSON.stringify(cache, null, 2), 'utf8'); } catch {}
}

function getAnyCached() {
  const keys = Object.keys(cache);
  return keys.length ? cache[keys[Math.floor(Math.random() * keys.length)]] : null;
}

module.exports = { init, get, set, getAnyCached };
