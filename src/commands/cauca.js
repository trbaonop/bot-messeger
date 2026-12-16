const u = require('../core/utils');
const inv = require('../core/inventory');

module.exports = {
  name: 'cauca',
  aliases: ['cau', 'fish'],
  category: 'Giải trí',
  description: 'Câu cá (cần mua cần câu ở /shop, cần càng xịn tỉ lệ ra cá to càng cao)',
  usage: 'cauca',
  cooldown: 30,

  async run({ event, reply }) {
    const uid = String(event.senderID);
    const data = inv.get(uid);
    if (!data.rod) {
      return reply(
        `🎣 Bạn chưa có cần câu!\n` +
        `💡 Gõ /daily để nhận tiền rồi vào /shop mua cần (Cần tre chỉ ${u.money(inv.RODS[1].price)}).`
      );
    }

    const tool = inv.RODS[data.rod];
    const item = inv.rollByLevel(inv.FISHES, data.rod);
    if (item.price === 0) {
      return reply(`🎣 [${tool.name}] Bạn câu dính ${item.name}, xui quá!`);
    }

    const totalInBag = inv.addItem(uid, item.id, 1);
    return reply(
      `🎣 [${tool.name}] Bạn câu được ${item.name} (trị giá ${u.money(item.price)})!\n` +
      `🎒 Đang có trong túi: ${totalInBag} con | Gõ /ban để bán ở cửa hàng.`
    );
  },
};
