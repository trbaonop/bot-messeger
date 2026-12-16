const u = require('../core/utils');
const economy = require('../core/economy');

module.exports = {
  name: 'bank',
  aliases: ['nganhang'],
  category: 'Giải trí',
  description: 'Ngân hàng cất tiền an toàn (tiền trong ngân hàng không bị cướp và không dùng đánh tài xỉu)',
  usage: 'bank  |  bank gui <số tiền|all>  |  bank rut <số tiền|all>',
  cooldown: 3,

  async run({ event, args, reply }) {
    const uid = String(event.senderID);
    const sub = u.stripVN((args[0] || '').toLowerCase());
    const wallet = economy.balance(uid);
    const bank = economy.bankBalance(uid);

    if (!sub || sub === 'xem') {
      return reply(
        `🏦 Ngân hàng của bạn\n` +
        `• Tiền trong người (ví): ${u.money(wallet)}\n` +
        `• Tiền trong ngân hàng: ${u.money(bank)}\n` +
        `• Tổng tài sản: ${u.money(wallet + bank)}\n\n` +
        `💡 /bank gui <số|all> để cất tiền\n💡 /bank rut <số|all> để rút tiền chơi tài xỉu`
      );
    }

    if (['gui', 'nap', 'deposit'].includes(sub)) {
      const amount = (args[1] || '').toLowerCase() === 'all' ? wallet : parseInt(args[1], 10);
      if (!Number.isFinite(amount) || amount <= 0) return reply('🏦 Nhập số tiền muốn gửi, ví dụ: /bank gui 500 hoặc /bank gui all');
      const res = economy.deposit(uid, amount);
      if (!res) return reply(`💸 Trong người bạn chỉ có ${u.money(wallet)}, không đủ để gửi ${u.money(amount)}.`);
      return reply(
        `✅ Đã gửi ${u.money(res.amount)} vào ngân hàng!\n` +
        `• Ví: ${u.money(res.money)} | 🏦 Ngân hàng: ${u.money(res.bank)}`
      );
    }

    if (['rut', 'withdraw'].includes(sub)) {
      const amount = (args[1] || '').toLowerCase() === 'all' ? bank : parseInt(args[1], 10);
      if (!Number.isFinite(amount) || amount <= 0) return reply('🏦 Nhập số tiền muốn rút, ví dụ: /bank rut 500 hoặc /bank rut all');
      const res = economy.withdraw(uid, amount);
      if (!res) return reply(`🏦 Ngân hàng bạn chỉ có ${u.money(bank)}, không đủ để rút ${u.money(amount)}.`);
      return reply(
        `✅ Đã rút ${u.money(res.amount)} ra ví!\n` +
        `• Ví: ${u.money(res.money)} | 🏦 Ngân hàng: ${u.money(res.bank)}`
      );
    }

    return reply('🏦 Dùng: /bank | /bank gui <số|all> | /bank rut <số|all>');
  },
};
