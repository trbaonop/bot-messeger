// Quỹ nhóm / Hũ xổ số chung cho từng nhóm (nhận tiền từ phạt nguội, vé số, trích % tài xỉu)
const db = require('./db');
const NAME = 'funds';

function get(threadID) {
  const all = db.load(NAME);
  return all[threadID] || 0;
}

function add(threadID, amount) {
  const all = db.load(NAME);
  all[threadID] = Math.max(0, Math.round((all[threadID] || 0) + amount));
  db.save(NAME);
  return all[threadID];
}

function set(threadID, amount) {
  const all = db.load(NAME);
  all[threadID] = Math.max(0, Math.round(amount));
  db.save(NAME);
  return all[threadID];
}

module.exports = { get, add, set };
