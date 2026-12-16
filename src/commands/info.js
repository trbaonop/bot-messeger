const u = require('../core/utils');
const counter = require('../core/counter');
const economy = require('../core/economy');

const startedAt = Date.now();

module.exports = {
  name: 'info',
  aliases: ['uptime', 'thongtin'],
  category: 'Hệ thống',
  description: 'Thông tin bot, nhóm, hoặc thành viên được tag/reply',
  usage: 'info [@tag | reply]',
  cooldown: 5,

  async run({ api, event, args, ctx, reply }) {
    const target = u.getTargets(event, args)[0];

    if (target) {
      const name = await u.getName(api, target);
      const msgs = counter.getThread(event.threadID)[target] || 0;
      return reply(
        `👤 ${name}\n` +
        `• UID: ${target}\n` +
        `• Link: https://facebook.com/${target}\n` +
        `• Tin nhắn trong nhóm: ${msgs}\n` +
        `• Tiền ảo: ${u.money(economy.balance(target))}`
      );
    }

    const mem = process.memoryUsage().rss / 1048576;
    let msg =
      `🤖 ${ctx.config.botName}\n` +
      `• Hoạt động: ${u.formatDuration(Date.now() - startedAt)}\n` +
      `• Số lệnh: ${ctx.commands.list.length} | Tiền tố: ${ctx.config.prefix}\n` +
      `• RAM: ${mem.toFixed(1)} MB | Node ${process.version}`;

    if (event.isGroup) {
      const info = await u.getThreadInfo(api, event.threadID).catch(() => null);
      const total = Object.values(counter.getThread(event.threadID)).reduce((a, b) => a + b, 0);
      if (info) {
        msg +=
          `\n\n👥 Nhóm: ${info.threadName || '(không tên)'}\n` +
          `• ID nhóm: ${event.threadID}\n` +
          `• Thành viên: ${info.participantIDs?.length ?? '?'}\n` +
          `• Quản trị viên: ${info.adminIDs?.length ?? '?'}\n` +
          `• Tin nhắn bot đã đếm: ${total}`;
      }
    }
    return reply(msg);
  },
};
