const u = require('../core/utils');
const economy = require('../core/economy');

module.exports = {
  name: 'money',
  aliases: ['bal', 'tien'],
  category: 'Giải trí',
  description: 'Xem tiền trong người, ngân hàng của bạn / người được tag, hoặc top đại gia',
  usage: 'money [@tag | top]',
  cooldown: 3,

  async run({ api, event, args, reply }) {
    if ((args[0] || '').toLowerCase() === 'top') {
      const top = economy.top(10);
      if (!top.length) return reply('Chưa có ai có tiền 😅');
      const lines = [];
      for (const [i, [uid, total]] of top.entries()) lines.push(`${i + 1}. ${await u.getName(api, uid)}: ${u.money(total)}`);
      return reply(`💎 Top đại gia (ví + ngân hàng)\n\n${lines.join('\n')}`);
    }
    const uid = u.getTargets(event, args)[0] || String(event.senderID);
    const wallet = economy.balance(uid);
    const bank = economy.bankBalance(uid);
    return reply(
      `💰 ${await u.getName(api, uid)}\n` +
      `• Trong người (ví): ${u.money(wallet)}\n` +
      `• Ngân hàng: ${u.money(bank)}\n` +
      `• Tổng: ${u.money(wallet + bank)}`
    );
  },
};
