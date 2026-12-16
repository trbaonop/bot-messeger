const u = require('../core/utils');
const inv = require('../core/inventory');

module.exports = {
  name: 'daovang',
  aliases: ['dao', 'mine'],
  category: 'Giải trí',
  description: 'Đào quặng (cần mua khoan ở /shop, khoan càng xịn tỉ lệ ra vàng/kim cương càng cao)',
  usage: 'daovang',
  cooldown: 30,

  async run({ event, reply }) {
    const uid = String(event.senderID);
    const data = inv.get(uid);
    if (!data.pickaxe) {
      return reply(
        `⛏ Bạn chưa có khoan để đào vàng!\n` +
        `💡 Gõ /daily để nhận tiền rồi vào /shop mua khoan (Khoan sắt chỉ ${u.money(inv.PICKAXES[1].price)}).`
      );
    }

    const tool = inv.PICKAXES[data.pickaxe];
    const item = inv.rollByLevel(inv.ORES, data.pickaxe);
    if (item.price === 0) {
      return reply(`⛏ [${tool.name}] Bạn đào trúng ${item.name}, chẳng được gì cả!`);
    }

    const totalInBag = inv.addItem(uid, item.id, 1);
    return reply(
      `⛏ [${tool.name}] Bạn đào được ${item.name} (trị giá ${u.money(item.price)})!\n` +
      `🎒 Đang có trong túi: ${totalInBag} cái | Gõ /ban để bán ở cửa hàng.`
    );
  },
};
