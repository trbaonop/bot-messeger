const u = require('../core/utils');
const reminders = require('../core/reminders');

const UNITS = { s: 1, giay: 1, p: 60, m: 60, phut: 60, h: 3600, gio: 3600, d: 86400, ngay: 86400 };

// Trả về timestamp (ms) hoặc null
function parseTime(input) {
  const t = u.stripVN(input.toLowerCase());
  let m = t.match(/^(\d+)(s|giay|p|m|phut|h|gio|d|ngay)$/);
  if (m) return Date.now() + Number(m[1]) * UNITS[m[2]] * 1000;
  m = t.match(/^(\d{1,2})[:h](\d{2})$/);
  if (m && +m[1] < 24 && +m[2] < 60) {
    const d = new Date();
    d.setHours(+m[1], +m[2], 0, 0);
    if (d.getTime() <= Date.now()) d.setDate(d.getDate() + 1);
    return d.getTime();
  }
  return null;
}

const fmt = (ts) => new Date(ts).toLocaleString('vi-VN', { hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit' });

module.exports = {
  name: 'nhac',
  aliases: ['remind', 'hen'],
  category: 'Tiện ích',
  description: 'Hẹn giờ nhắc việc trong nhóm',
  usage: 'nhac <10p|30s|2h|1d|20:30> <nội dung>  |  nhac list  |  nhac xoa <id>',
  cooldown: 3,

  async run({ event, args, reply }) {
    const sub = (args[0] || '').toLowerCase();

    if (sub === 'list') {
      const list = reminders.list(event.threadID);
      if (!list.length) return reply('📭 Nhóm chưa có lời nhắc nào.');
      return reply('⏰ Danh sách nhắc:\n' + list.map((r) => `#${r.id} • ${fmt(r.time)} • ${r.text}`).join('\n'));
    }

    if (sub === 'xoa' || sub === 'xóa' || sub === 'del') {
      const id = Number(args[1]);
      return reply(reminders.remove(event.threadID, id) ? `🗑 Đã xóa nhắc #${id}.` : '❓ Không tìm thấy lời nhắc đó.');
    }

    const time = args[0] && parseTime(args[0]);
    const text = args.slice(1).join(' ');
    if (!time || !text) return reply('⏰ Ví dụ:\n/nhac 10p uống nước\n/nhac 2h họp nhóm\n/nhac 20:30 xem bóng đá\n/nhac list | /nhac xoa 3');

    const r = reminders.add({ threadID: event.threadID, userID: String(event.senderID), time, text });
    return reply(`✅ Đã đặt nhắc #${r.id} lúc ${fmt(time)}:\n${text}`);
  },
};
