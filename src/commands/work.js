const u = require('../core/utils');
const economy = require('../core/economy');

const JOBS = [
  'rửa chén thuê',
  'chạy grab giao đồ ăn',
  'phụ quán trà sữa',
  'bưng phở buổi sáng',
  'trông xe trước cổng',
  'dắt chó đi dạo',
  'giao hàng shipper',
  'nhặt ve chai',
];

module.exports = {
  name: 'lamviec',
  aliases: ['work', 'nhanluong', 'kiemvon'],
  category: 'Giải trí',
  description: 'Làm việc kiếm ít tiền vốn mỗi 30 phút (50$ – 150$)',
  usage: 'lamviec',
  cooldown: 5,

  async run({ event, ctx, reply }) {
    const ecoCfg = ctx.config.economy;
    const min = ecoCfg.workMin ?? 50;
    const max = ecoCfg.workMax ?? 150;
    const cdMin = ecoCfg.workCooldownMinutes ?? 30;

    const reward = u.randomInt(min, max);
    const res = economy.claimWork(event.senderID, reward, cdMin);
    if (!res.ok) {
      const m = Math.floor(res.waitMs / 60000);
      const s = Math.ceil((res.waitMs % 60000) / 1000);
      return reply(`⏳ Bạn vừa làm việc xong, chờ ${m ? m + ' phút ' : ''}${s} giây nữa nhé!`);
    }

    return reply(
      `💼 Bạn vừa ${u.pick(JOBS)}!\n` +
      `💵 Làm được: +${u.money(res.reward)}\n` +
      `💰 Tiền trong người: ${u.money(res.money)}`
    );
  },
};
