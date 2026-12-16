// Cài đặt riêng cho từng nhóm (bật/tắt chào mừng, chống spam, từ cấm)
const db = require('./db');
const config = require('../../config.json');

const NAME = 'threads';

function get(threadID) {
  const s = db.load(NAME)[threadID] || {};
  return {
    welcome: s.welcome ?? config.welcome.enabled,
    antispam: s.antispam ?? config.antiSpam.defaultOn,
    badwords: s.badwords ?? config.badWords.defaultOn,
    badwordList: s.badwordList ?? [...config.badWords.list],
  };
}

function set(threadID, patch) {
  const all = db.load(NAME);
  all[threadID] = { ...(all[threadID] || {}), ...patch };
  db.save(NAME);
  return get(threadID);
}

module.exports = { get, set };
