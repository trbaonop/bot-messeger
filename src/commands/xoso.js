const u = require('../core/utils');
const funds = require('../core/funds');
const xoso = require('../core/xoso');

module.exports = {
  name: 'xoso',
  aliases: ['xs', 'loto'],
  category: 'Giải trí',
  description: 'Xổ số giờ vàng 20:00 hằng ngày (mua số 00-99 để ăn toàn bộ hũ quỹ nhóm)',
  usage: 'xoso  |  xoso <00-99>  |  xoso quay (QTV)',
  groupOnly: true,
  cooldown: 3,

  async run({ api, event, args, ctx, reply }) {
    const tid = event.threadID;
    const uid = String(event.senderID);
    const sub = u.stripVN((args[0] || '').toLowerCase());

    if (sub === 'quay' || sub === 'draw') {
      if ((await u.getPermission(api, event, ctx.config)) < 1) {
        return reply('⛔ Chỉ quản trị viên nhóm mới được quay thưởng sớm.');
      }
      await xoso.draw(api, tid);
      return;
    }

    if (!sub || sub === 'xem') {
      const g = xoso.getGroup(tid);
      const myNums = g.tickets[uid] || [];
      const totalTickets = Object.values(g.tickets).reduce((s, a) => s + a.length, 0);
      return reply(
        `🎰 XỔ SỐ GIỜ VÀNG (quay lúc 20:00 mỗi ngày)\n` +
        `• 💰 Hũ thưởng hiện tại: ${u.money(funds.get(tid))}\n` +
        `• 🎫 Giá vé: ${u.money(xoso.TICKET_PRICE)} (tối đa ${xoso.MAX_TICKETS} số/ngày)\n` +
        `• 👥 Tổng vé đã mua hôm nay: ${totalTickets}\n` +
        `• 🔢 Số của bạn: ${myNums.length ? myNums.join(', ') : 'chưa mua'}\n\n` +
        `💡 Mua vé: /xoso <số 00-99>  (vd: /xoso 68)`
      );
    }

    const numArg = sub === 'mua' ? args[1] : args[0];
    if (!/^\d{1,2}$/.test(numArg || '')) {
      return reply('🎰 Chọn một số từ 00 đến 99, ví dụ: /xoso 68');
    }
    const numStr = String(parseInt(numArg, 10)).padStart(2, '0');
    const res = xoso.buyTicket(tid, uid, numStr);

    if (!res.ok) {
      if (res.reason === 'max') return reply(`🎫 Bạn đã mua đủ tối đa ${xoso.MAX_TICKETS} số cho kỳ này rồi!`);
      if (res.reason === 'dup') return reply(`🎫 Bạn đã mua số ${numStr} rồi, hãy chọn số khác!`);
      return reply(`💸 Vé giá ${u.money(xoso.TICKET_PRICE)}, trong ví bạn chỉ có ${u.money(res.bal)}.`);
    }

    return reply(
      `🎫 Mua thành công vé số [ ${res.numStr} ] (${res.count}/${xoso.MAX_TICKETS} vé)\n` +
      `• 💰 Hũ thưởng nhóm tăng lên: ${u.money(res.fund)}\n` +
      `• 💵 Ví còn: ${u.money(res.bal)}\n` +
      `⏰ Tự quay lúc 20:00 (hoặc QTV gõ /xoso quay)`
    );
  },
};
