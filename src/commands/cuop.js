const u = require('../core/utils');
const economy = require('../core/economy');

const MIN_TARGET_WALLET = 50;

module.exports = {
  name: 'cuop',
  aliases: ['rob'],
  category: 'Giải trí',
  description: 'Cướp tiền trong người (ví) của thành viên khác (tiền ngân hàng không bị cướp)',
  usage: 'cuop @tag  |  reply tin nhắn rồi gõ /cuop',
  groupOnly: true,
  cooldown: 60,

  async run({ api, event, args, ctx, reply }) {
    const robber = String(event.senderID);
    const target = u.getTargets(event, args)[0];
    if (!target) return reply('🥷 Tag người cần cướp hoặc reply tin nhắn của họ rồi gõ /cuop');
    if (target === robber) return reply('🤡 Tự cướp chính mình làm gì vậy?');
    if (target === String(ctx.botID)) return reply('🤖 Bot không có ví để cướp đâu!');

    const targetWallet = economy.balance(target);
    const targetName = await u.getName(api, target);
    if (targetWallet < MIN_TARGET_WALLET) {
      return reply(`💸 Ví của ${targetName} chỉ có ${u.money(targetWallet)} (chắc gửi hết vào ngân hàng rồi), không cướp được!`);
    }

    const robberName = await u.getName(api, robber);
    const success = Math.random() < 0.45;

    if (success) {
      const pct = u.randomInt(20, 45) / 100;
      const stolen = Math.min(1500, Math.max(20, Math.round(targetWallet * pct)));
      economy.add(target, -stolen);
      const newBal = economy.add(robber, stolen);
      return reply({
        body: `🥷 ${robberName} đã cướp thành công ${u.money(stolen)} từ ví của ${targetName}!\n💰 Ví của bạn: ${u.money(newBal)}`,
        mentions: [{ tag: targetName, id: target }],
      });
    }

    const robberWallet = economy.balance(robber);
    const fine = Math.min(robberWallet, u.randomInt(100, 300));
    if (fine > 0) {
      economy.add(robber, -fine);
      economy.add(target, fine);
    }
    return reply({
      body:
        fine > 0
          ? `🚓 ${robberName} đi cướp ${targetName} nhưng bị bắt, phải đền ${u.money(fine)}!`
          : `🚓 ${robberName} đi cướp ${targetName} thất bại nhưng trong ví không có đồng nào để đền!`,
      mentions: [{ tag: targetName, id: target }],
    });
  },
};
