// Nhắc lịch: lưu vào file nên bot khởi động lại vẫn không mất
const db = require('./db');
const { send, getName } = require('./utils');

const NAME = 'reminders';
const data = () => db.load(NAME, { nextId: 1, list: [] });

function add(r) {
  const d = data();
  const item = { id: d.nextId++, ...r };
  d.list.push(item);
  db.save(NAME);
  return item;
}

function list(threadID) {
  return data().list.filter((r) => r.threadID === threadID).sort((a, b) => a.time - b.time);
}

function remove(threadID, id) {
  const d = data();
  const i = d.list.findIndex((r) => r.threadID === threadID && r.id === id);
  if (i < 0) return false;
  d.list.splice(i, 1);
  db.save(NAME);
  return true;
}

let timer = null;
function start(api) {
  if (timer) return;
  timer = setInterval(async () => {
    const d = data();
    const now = Date.now();
    const due = d.list.filter((r) => r.time <= now);
    if (!due.length) return;
    d.list = d.list.filter((r) => r.time > now);
    db.save(NAME);
    for (const r of due) {
      try {
        const name = await getName(api, r.userID);
        await send(api, { body: `⏰ Nhắc nhở cho ${name}:\n${r.text}`, mentions: [{ tag: name, id: r.userID }] }, r.threadID);
      } catch (e) {
        console.error('Lỗi gửi nhắc nhở:', e?.message || e);
      }
    }
  }, 10_000);
}

function stop() {
  clearInterval(timer);
  timer = null;
}

module.exports = { add, list, remove, start, stop };
