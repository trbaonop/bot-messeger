const fs = require('fs');
const path = require('path');
const config = require('./config.json');
const db = require('./src/core/db');
const reminders = require('./src/core/reminders');
const xoso = require('./src/core/xoso');
const { loadCommands } = require('./src/core/loader');
const { createHandler } = require('./src/core/handler');

const APPSTATE = path.join(__dirname, 'appstate.json');

function readAppState() {
  if (!fs.existsSync(APPSTATE)) {
    console.error('❌ Không tìm thấy appstate.json. Xem README.md mục "Lấy appstate" để tạo file này.');
    process.exit(1);
  }
  try {
    return JSON.parse(fs.readFileSync(APPSTATE, 'utf8'));
  } catch {
    console.error('❌ appstate.json không phải JSON hợp lệ.');
    process.exit(1);
  }
}

// Hỗ trợ cả kiểu callback lẫn Promise của các bản fca khác nhau
function login(options) {
  const fca = require(config.fcaPackage);
  const fn = typeof fca === 'function' ? fca : fca.login || fca.default;
  if (typeof fn !== 'function') throw new Error(`Không tìm thấy hàm login trong "${config.fcaPackage}"`);
  return new Promise((resolve, reject) => {
    const r = fn(options, (err, api) => (err ? reject(err) : resolve(api)));
    if (r && typeof r.then === 'function') r.then(resolve, reject);
  });
}

async function main() {
  const commands = loadCommands();
  console.log(`📦 Đã nạp ${commands.list.length} lệnh.`);

  const api = await login({ appState: readAppState() });
  api.setOptions({ listenEvents: true, selfListen: false });

  // Lưu lại cookie mới để lần sau đăng nhập ổn định hơn
  try {
    fs.writeFileSync(APPSTATE, JSON.stringify(api.getAppState(), null, 2));
  } catch {}

  const botID = String(api.getCurrentUserID());
  console.log(`✅ Đăng nhập thành công. UID bot: ${botID}`);

  const handle = createHandler({ api, commands, config, botID });
  reminders.start(api);
  xoso.start(api);

  api.listenMqtt((err, event) => {
    if (err) return console.error('❌ Lỗi lắng nghe tin nhắn:', err?.error || err);
    if (event?.type === 'message' || event?.type === 'message_reply') {
      console.log(`📩 [${event.threadID}] ${event.senderID}: ${event.body || '(đính kèm)'}`);
    }
    handle(event).catch((e) => console.error('Lỗi xử lý event:', e));
  });
}

function shutdown() {
  db.flushAll();
  process.exit(0);
}
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
process.on('unhandledRejection', (e) => console.error('unhandledRejection:', e));

main().catch((e) => {
  console.error('❌ Đăng nhập thất bại:', e?.error || e);
  console.error('👉 appstate có thể đã hết hạn hoặc nick bị checkpoint. Lấy lại appstate rồi chạy lại.');
  process.exit(1);
});
