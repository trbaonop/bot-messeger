// Đếm số tin nhắn của từng người trong từng nhóm
const db = require('./db');
const NAME = 'counts';

function add(threadID, userID) {
  const all = db.load(NAME);
  const t = (all[threadID] ??= {});
  t[userID] = (t[userID] || 0) + 1;
  db.save(NAME);
}

function remove(threadID, userID) {
  const t = db.load(NAME)[threadID];
  if (t && userID in t) {
    delete t[userID];
    db.save(NAME);
  }
}

function getThread(threadID) {
  return db.load(NAME)[threadID] || {};
}

function ranking(threadID) {
  return Object.entries(getThread(threadID)).sort((a, b) => b[1] - a[1]);
}

module.exports = { add, remove, getThread, ranking };
