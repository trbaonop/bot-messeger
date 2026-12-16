const u = require('../core/utils');
const economy = require('../core/economy');

module.exports = {
  name: 'daily',
  aliases: ['diemdanh'],
  category: 'Giải trí',
  description: 'Nhận tiền ảo miễn phí mỗi ngày',
  usage: 'daily',
  cooldown: 3,

  async run({ event, ctx, reply }) {
    const bal = economy.claimDaily(event.senderID);
    if (bal === null) return reply('📅 Hôm nay bạn đã nhận rồi, mai quay lại nhé!');
    return reply(`🎁 Nhận ${u.money(ctx.config.economy.daily)}! Số dư: ${u.money(bal)}`);
  },
};
