const u = require('../core/utils');
const economy = require('../core/economy');

const MIN_TRANSFER = 10;

module.exports = {
  name: 'pay',
  aliases: ['chuyentien', 'give', 'tang'],
  category: 'Giải trí',
  description: 'Chuyển tiền ảo từ ví của bạn cho người khác',
  usage: 'pay @tag <số tiền|all>  |  reply tin nhắn rồi gõ /pay <số tiền|all>',
  groupOnly: true,
  cooldown: 5,

  async run({ api, event, args, ctx, reply }) {
    const sender = String(event.senderID);
    const targets = u.getTargets(event, args);
    const target = targets[0];

    if (!target) {
      return reply('💸 Tag người nhận hoặc reply tin nhắn của họ rồi gõ: /pay @tên 500');
    }
    if (target === sender) return reply('🤡 Không thể tự chuyển tiền cho chính mình.');
    if (target === String(ctx.botID)) return reply('🤖 Bot không nhận tiền đâu, giữ lấy mà chơi!');

    const wallet = economy.balance(sender);
    const bank = economy.bankBalance(sender);

    // Tìm số tiền (hoặc chữ all/allin) trong args, bỏ qua phần @tag và UID người nhận
    const amountArg = [...args]
      .reverse()
      .find((a) => {
        const low = a.toLowerCase();
        if (low === 'all' || low === 'allin') return true;
        return /^\d+$/.test(a) && a !== target;
      });

    if (!amountArg) {
      return reply('💸 Nhập số tiền muốn chuyển, ví dụ: /pay @tên 500  hoặc  /pay @tên all');
    }

    const amount = ['all', 'allin'].includes(amountArg.toLowerCase()) ? wallet : parseInt(amountArg, 10);
    if (!Number.isFinite(amount) || amount < MIN_TRANSFER) {
      return reply(`💰 Số tiền chuyển tối thiểu là ${u.money(MIN_TRANSFER)}.`);
    }
    if (amount > wallet) {
      return reply(
        `💸 Trong ví bạn chỉ có ${u.money(wallet)}.` +
        (bank > 0 ? `\n🏦 Ngân hàng có ${u.money(bank)}, gõ /bank rut để rút ra rồi chuyển nhé.` : '')
      );
    }

    const senderBal = economy.add(sender, -amount);
    economy.add(target, amount);
    const senderName = await u.getName(api, sender);
    const targetName = await u.getName(api, target);

    return reply({
      body:
        `💸 ${senderName} đã chuyển ${u.money(amount)} cho ${targetName}!\n` +
        `💰 Ví của bạn còn: ${u.money(senderBal)}`,
      mentions: [{ tag: targetName, id: target }],
    });
  },
};
