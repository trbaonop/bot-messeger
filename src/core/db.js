// Lưu dữ liệu đơn giản bằng file JSON trong thư mục data/
const fs = require('fs');
const path = require('path');

const DATA_DIR = process.env.BOT_DATA_DIR || path.join(__dirname, '..', '..', 'data');
fs.mkdirSync(DATA_DIR, { recursive: true });

const cache = {};
const timers = {};
const file = (name) => path.join(DATA_DIR, `${name}.json`);

function load(name, defaults = {}) {
  if (cache[name] === undefined) {
    try {
      cache[name] = JSON.parse(fs.readFileSync(file(name), 'utf8'));
    } catch {
      cache[name] = defaults;
    }
  }
  return cache[name];
}

function writeNow(name) {
  if (cache[name] === undefined) return;
  const tmp = file(name) + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(cache[name], null, 2));
  fs.renameSync(tmp, file(name));
}

// Ghi trễ 2 giây để gộp nhiều thay đổi liên tiếp
function save(name) {
  clearTimeout(timers[name]);
  timers[name] = setTimeout(() => writeNow(name), 2000);
}

function flushAll() {
  for (const name of Object.keys(cache)) {
    clearTimeout(timers[name]);
    writeNow(name);
  }
}

module.exports = { load, save, flushAll, DATA_DIR };
