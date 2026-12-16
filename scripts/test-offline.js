// Chạy thử bot OFFLINE với API Messenger giả lập (không cần đăng nhập Facebook)
// Dùng: npm test
const os = require('os');
const fs = require('fs');
const path = require('path');

process.env.BOT_DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'botmess-test-'));

const config = require('../config.json');
config.admins = ['1'];
config.rateLimit = { ...config.rateLimit, sendDelayMs: 0 };
config.autoUnsend = { ...config.autoUnsend, enabled: true, seconds: 0.02 };

const { loadCommands } = require('../src/core/loader');
const { createHandler } = require('../src/core/handler');
const reminders = require('../src/core/reminders');

const BOT = '999', GROUP = 'g1';
const users = { 1: 'Admin', 2: 'Lan', 3: 'Minh', 4: 'Spammer', 999: 'Bot' };
const outbox = [];
const unsent = [];
const reactions = [];

const api = {
  sendMessage(msg, threadID, cb) {
    const body = typeof msg === 'string' ? msg : msg.body;
    if (msg && typeof msg === 'object' && msg.attachment) {
      const atts = Array.isArray(msg.attachment) ? msg.attachment : [msg.attachment];
      for (const a of atts) a?.destroy?.();
    }
    outbox.push(body);
    console.log(`   🤖 ${body.replace(/\n/g, '\n      ')}`);
    cb?.(null, { messageID: 'm' + outbox.length });
  },
  unsendMessage(messageID, cb) {
    unsent.push(messageID);
    cb?.(null);
  },
  setMessageReaction(emoji, messageID, threadID, cb) {
    if (!emoji || !messageID || typeof threadID !== 'string') throw new Error('Missing threadID');
    reactions.push({ emoji, messageID, threadID });
    cb?.(null);
  },
  getUserInfo(id, cb) { cb(null, { [id]: { name: users[id] || 'User ' + id } }); },
  getThreadInfo(tid, cb) {
    cb(null, {
      threadName: 'Nhóm Test', participantIDs: Object.keys(users),
      adminIDs: [{ id: '1' }, { id: BOT }], userInfo: Object.entries(users).map(([id, name]) => ({ id, name })),
    });
  },
  removeUserFromGroup(uid, tid, cb) { console.log(`   🔨 [kick ${users[uid]}]`); cb(null); },
  changeAdminStatus(tid, uid, status, cb) {
    console.log(`   👑 [setqtv ${users[uid]} -> ${status}]`);
    cb?.(null);
    return Promise.resolve();
  },
};

const commands = loadCommands();
const handle = createHandler({ api, commands, config, botID: BOT });
let mid = 0;

// Đồng hồ giả: mỗi tin nhắn cách nhau 10 giây (tránh cooldown/chống spam), trừ khi fast = true
let clock = Date.now();
Date.now = () => clock;

async function say(senderID, body, extra = {}, fast = false) {
  clock += fast ? 200 : 10_000;
  console.log(`\n👤 ${users[senderID]}: ${body}`);
  await handle({ type: 'message', threadID: GROUP, senderID, body, messageID: 'u' + ++mid, isGroup: true, mentions: {}, ...extra });
}
async function event(logMessageType, logMessageData, author) {
  console.log(`\n📣 [${logMessageType}]`);
  await handle({ type: 'event', threadID: GROUP, logMessageType, logMessageData, author });
}

const failures = [];
function expect(cond, label) {
  if (!cond) failures.push(label);
}
const last = () => outbox[outbox.length - 1] || '';

(async () => {
  console.log(`📦 Nạp ${commands.list.length} lệnh: ${commands.list.map((c) => c.name).join(', ')}`);

  await say('2', '/help');
  expect(last().includes('taixiu'), 'help liệt kê lệnh');
  await say('2', '/help taixiu');
  await say('2', '/abc');
  expect(last().includes('Không có lệnh'), 'báo lệnh không tồn tại');
  expect(reactions.some((r) => r.emoji === '❓'), 'thả biểu cảm khi gõ sai lệnh');

  await event('log:subscribe', { addedParticipants: [{ userFbId: '3', fullName: 'Minh' }] });
  expect(last().includes('Chào mừng Minh'), 'chào thành viên mới');
  await event('log:unsubscribe', { leftParticipantFbId: '3' }, '3');
  expect(last().includes('rời nhóm') && last().includes('hiện còn 4 thành viên'), 'báo rời nhóm và trừ sĩ số');
  await event('log:unsubscribe', { leftParticipantFbId: '3' }, '1');
  expect(last().includes('mời ra khỏi') && last().includes('hiện còn 4 thành viên'), 'báo bị kick và trừ sĩ số');

  // Chưa có tiền không chơi được tài xỉu
  await say('2', '/taixiu tài 100');
  expect(last().includes('kiếm tiền'), 'chưa có tiền nhắc đi kiếm tiền');

  await say('2', '/daovang');
  expect(last().includes('chưa có khoan'), 'chưa có khoan không đào được');
  await say('2', '/cauca');
  expect(last().includes('chưa có cần câu'), 'chưa có cần không câu được');

  await say('2', '/daily');
  await say('2', '/daily');
  expect(last().includes('đã nhận'), 'daily 1 lần/ngày');

  await say('3', '/lamviec');
  expect(last().includes('Tiền trong người'), 'làm việc kiếm vốn');
  await say('3', '/lamviec');
  expect(last().includes('chờ'), 'làm việc giới hạn 30 phút 1 lần');

  await say('2', '/shop');
  expect(last().includes('Khoan sắt'), 'shop hiển thị trang bị');
  await say('2', '/shop mua khoan');
  expect(last().includes('Khoan sắt'), 'mua khoan cấp 1 thành công');
  await say('2', '/shop mua can');
  expect(last().includes('chỉ có'), 'không đủ tiền mua cần câu');

  await say('2', '/daovang');
  expect(last().includes('Khoan sắt'), 'đào vàng bằng khoan sắt');
  await say('2', '/shop tui');
  await say('2', '/ban');

  // Gửi hết vào ngân hàng -> không chơi tài xỉu được bằng tiền ngân hàng
  await say('2', '/bank gui all');
  expect(last().includes('Đã gửi'), 'gửi tiền vào ngân hàng');
  await say('2', '/taixiu tài 100');
  expect(last().includes('Ngân hàng đang có'), 'tài xỉu không dùng tiền ngân hàng');

  // Cướp người đang cất hết tiền vào ngân hàng -> không cướp được
  await say('3', '/cuop', { messageReply: { senderID: '2' } });
  expect(last().includes('không cướp được'), 'không cướp được tiền trong ngân hàng');

  // Rút tiền ra ví để chơi tài xỉu
  await say('2', '/bank rut 200');
  expect(last().includes('Đã rút'), 'rút tiền từ ngân hàng');
  await say('2', '/taixiu tài 100');
  expect(last().includes('Tiền trong người'), 'tài xỉu dùng tiền trong người');
  await say('2', '/taixiu xỉu 99999999');
  expect(last().includes('Trong người bạn chỉ có'), 'tài xỉu chặn cược quá tiền trong ví');

  // Chuyển tiền cho người khác + đánh allin + xem cầu
  await say('2', '/bank rut all');
  await say('2', '/pay 50', { messageReply: { senderID: '3' } });
  expect(last().includes('đã chuyển 50$ cho Minh'), 'chuyển tiền cho người khác');
  await say('3', '/taixiu xỉu allin');
  expect(last().includes('ALL-IN'), 'tài xỉu đánh allin');
  await say('2', '/taixiu cau');
  expect(last().includes('SOI CẦU TÀI XỈU'), 'xem cầu tài xỉu');

  // Đoán số: tìm nhị phân cho chắc thắng
  await say('2', '/doanso');
  let lo = 1, hi = 100;
  for (let i = 0; i < 10; i++) {
    const g = Math.floor((lo + hi) / 2);
    await say(i % 2 ? '2' : '3', String(g));
    if (last().includes('Lớn hơn')) lo = g + 1;
    else if (last().includes('Nhỏ hơn')) hi = g - 1;
    else break;
  }
  expect(last().includes('Chính xác'), 'đoán số thắng');

  await say('2', '/noitu con mèo');
  await say('3', 'mèo con');
  expect(last().includes('✅'), 'nối từ hợp lệ');
  await say('3', 'con gà');
  expect(last().includes('nhường'), 'nối từ chặn 1 người nối liên tiếp');
  await say('2', 'con mèo');
  expect(last().includes('đã được dùng'), 'nối từ chặn từ lặp');
  await say('2', 'hôm nay vui quá');
  await say('2', '/noitu stop');
  await new Promise((r) => setTimeout(r, 50));
  expect(last().includes('Kết thúc'), 'nối từ kết thúc');

  await say('2', '/caudo');
  await say('2', '/caudo goiy');
  await say('2', '/caudo bo');
  expect(last().includes('Đáp án'), 'câu đố bỏ qua');

  await say('2', '/nhac 10p uống nước');
  expect(last().includes('Đã đặt nhắc'), 'đặt nhắc');
  await say('2', '/nhac 21:30 xem phim');
  await say('2', '/nhac list');
  expect(last().includes('uống nước'), 'liệt kê nhắc');
  await say('2', '/nhac xoa 1');

  await say('2', '/caidat');
  expect(last().includes('Quản trị viên'), 'thành viên thường không được đổi cài đặt');
  await say('1', '/caidat');
  await say('1', '/tucam add ngu');
  await say('3', 'mày ngu thế');
  expect(last().includes('Cảnh cáo 1/3'), 'lọc từ cấm cảnh cáo');
  await say('3', 'Đm');
  await say('3', 'vcl luôn');
  expect(last().includes('mời ra khỏi'), 'lọc từ cấm kick ở lần 3');
  await say('3', 'hôm nay dmm trời đẹp'); // "dmm" không khớp nguyên từ "dm"

  for (let i = 0; i < 7; i++) await say('4', 'spam ' + i, {}, true);
  expect(outbox.some((m) => m.includes('đang spam')), 'chống spam');

  await say('1', '/kick', { messageReply: { senderID: '4' } });
  expect(last().includes('Đã kick'), 'kick bằng reply');
  await say('2', '/kick', { messageReply: { senderID: '4' } });
  expect(last().includes('Quản trị viên'), 'thành viên không được kick');
  expect(reactions.some((r) => r.emoji === '🚫'), 'thả biểu cảm khi thiếu quyền');

  await say('2', '/setqtv', { messageReply: { senderID: '3' } });
  expect(last().includes('Quản trị viên'), 'thành viên thường không được dùng setqtv');
  await say('1', '/setqtv', { messageReply: { senderID: '3' } });
  expect(last().includes('Đã cấp quyền quản trị viên'), 'QTV cấp quyền QTV thành công');
  await say('1', '/setqtv go', { messageReply: { senderID: '3' } });
  expect(last().includes('Đã gỡ quyền quản trị viên'), 'QTV gỡ quyền QTV thành công');

  // Phạt nguội + Xổ số giờ vàng
  await say('2', '/phat 100', { messageReply: { senderID: '3' } });
  expect(last().includes('Quản trị viên'), 'thành viên không được phạt nguội');
  await say('1', '/lamviec'); // Admin kiếm tiền thử mua vé số
  await say('1', '/phat 50 spam', { messageReply: { senderID: '2' } });
  expect(last().includes('PHẠT NGUỘI') && last().includes('hũ quỹ nhóm'), 'phạt nguội sung vào hũ nhóm');

  await say('1', '/xoso 68');
  expect(last().includes('Mua thành công vé số [ 68 ]'), 'mua vé số thành công');
  await say('1', '/xoso');
  expect(last().includes('Hũ thưởng hiện tại'), 'xem thông tin xổ số');
  await say('1', '/xoso quay');
  expect(last().includes('XỔ SỐ GIỜ VÀNG — KẾT QUẢ'), 'quay thưởng xổ số');

  await say('2', '/check');
  await say('2', '/check top');
  expect(last().includes('Bảng xếp hạng'), 'bảng xếp hạng tin nhắn');
  await say('2', '/money top');
  await say('2', '/info');
  await say('2', '/tiktok');
  await say('2', '/ytb');

  // Test gửi lệnh liên tục: lần đầu chạy, lần 2 nhắc 1 lần, lần 3-4 im lặng bỏ qua
  const beforeSpam = outbox.length;
  await say('2', '/help');
  await say('2', '/help', {}, true);
  await say('2', '/help', {}, true);
  await say('2', '/help', {}, true);
  expect(outbox.length === beforeSpam + 2, 'spam lệnh liên tục chỉ nhắc 1 lần rồi im lặng');

  // Chờ autoUnsend (0.02s) chạy
  await new Promise((r) => setTimeout(r, 60));
  expect(unsent.length > 0, 'tự động thu hồi tin nhắn bot');

  reminders.stop();
  require('../src/core/db').flushAll();
  console.log('\n' + '='.repeat(50));
  if (failures.length) {
    console.log(`❌ ${failures.length} kiểm tra thất bại:\n - ${failures.join('\n - ')}`);
    process.exit(1);
  }
  console.log('✅ Tất cả kiểm tra đều đạt.');
  process.exit(0);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
