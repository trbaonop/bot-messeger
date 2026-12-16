const u = require('../core/utils');
const economy = require('../core/economy');
const inv = require('../core/inventory');

function formatTools(list, currentLv, label) {
  return list
    .slice(1)
    .map((t) => {
      const tag = t.level === currentLv ? ' ✅ (đang dùng)' : t.level < currentLv ? ' (đã qua)' : '';
      return `  ${t.level}. ${t.name} — ${u.money(t.price)}${tag}`;
    })
    .join('\n')
    .replace(/^/, `${label}:\n`);
}

function showBag(uid) {
  const data = inv.get(uid);
  const pickName = data.pickaxe ? `${inv.PICKAXES[data.pickaxe].name} (cấp ${data.pickaxe})` : 'Chưa có';
  const rodName = data.rod ? `${inv.RODS[data.rod].name} (cấp ${data.rod})` : 'Chưa có';

  const items = Object.entries(data.bag).filter(([id, c]) => inv.ALL_ITEMS[id] && c > 0);
  let total = 0;
  const lines = items.map(([id, c]) => {
    const it = inv.ALL_ITEMS[id];
    const sum = it.price * c;
    total += sum;
    return `• ${it.name} x${c} (${u.money(sum)})`;
  });

  return (
    `🎒 Túi đồ của bạn\n` +
    `• ⛏ Khoan: ${pickName}\n` +
    `• 🎣 Cần câu: ${rodName}\n\n` +
    (lines.length
      ? `📦 Quặng & Cá:\n${lines.join('\n')}\n\n💵 Tổng giá trị bán: ${u.money(total)}\n💡 Gõ /shop ban để bán hết lấy tiền!`
      : '📦 Túi quặng & cá đang trống. Hãy dùng /daovang hoặc /cauca!')
  );
}

function sellAll(uid) {
  const { total, sold } = inv.clearSellable(uid);
  if (!sold.length) return '📦 Túi đồ không có quặng hay cá nào để bán!';
  const newBal = economy.add(uid, total);
  const lines = sold.map((s) => `• ${s.item.name} x${s.count} → +${u.money(s.money)}`);
  return (
    `🏪 Đã bán toàn bộ đồ trong túi!\n` +
    `${lines.join('\n')}\n\n` +
    `💵 Tổng thu: +${u.money(total)}\n💰 Ví hiện có: ${u.money(newBal)}`
  );
}

module.exports = {
  name: 'shop',
  aliases: ['cuahang'],
  category: 'Giải trí',
  description: 'Cửa hàng mua khoan, cần câu và bán quặng/cá kiếm tiền',
  usage: 'shop  |  shop mua <khoan|can> [cấp]  |  shop tui  |  shop ban [tên_vật_phẩm]',
  cooldown: 3,

  async run({ event, args, reply }) {
    const uid = String(event.senderID);
    const sub = u.stripVN((args[0] || '').toLowerCase());
    const data = inv.get(uid);

    if (!sub || sub === 'xem') {
      const wallet = economy.balance(uid);
      return reply(
        `🏪 CỬA HÀNG TRANG BỊ (Ví: ${u.money(wallet)})\n\n` +
        `${formatTools(inv.PICKAXES, data.pickaxe, '⛏ KHOAN ĐÀO VÀNG')}\n\n` +
        `${formatTools(inv.RODS, data.rod, '🎣 CẦN CÂU CÁ')}\n\n` +
        `💡 Mua: /shop mua khoan [cấp]  hoặc  /shop mua can [cấp]\n` +
        `💡 Xem túi: /shop tui  |  Bán đồ: /shop ban`
      );
    }

    if (['tui', 'bag', 'kho'].includes(sub)) {
      return reply(showBag(uid));
    }

    if (['ban', 'sell'].includes(sub)) {
      const target = u.stripVN((args[1] || '').toLowerCase());
      if (!target || target === 'all') return reply(sellAll(uid));

      const qty = args[2] ? parseInt(args[2], 10) : 0;
      const item = Object.values(inv.ALL_ITEMS).find(
        (x) => x.id === target || u.stripVN(x.name.toLowerCase()).includes(target)
      );
      if (!item) return reply('❓ Không tìm thấy loại quặng/cá đó. Gõ /shop tui để xem hoặc /shop ban để bán hết.');
      const res = inv.sellItem(uid, item.id, Number.isFinite(qty) && qty > 0 ? qty : 0);
      if (!res) return reply(`📦 Bạn không có ${item.name} trong túi.`);
      const newBal = economy.add(uid, res.money);
      return reply(`🏪 Đã bán ${res.item.name} x${res.count} lấy +${u.money(res.money)}!\n💰 Ví hiện có: ${u.money(newBal)}`);
    }

    if (['mua', 'buy'].includes(sub)) {
      const kindArg = u.stripVN((args[1] || '').toLowerCase());
      let type, list, label;
      if (['khoan', 'pickaxe', 'cuoc'].includes(kindArg)) {
        type = 'pickaxe'; list = inv.PICKAXES; label = 'khoan';
      } else if (['can', 'cancau', 'rod'].includes(kindArg)) {
        type = 'rod'; list = inv.RODS; label = 'cần câu';
      } else {
        return reply('🛒 Dùng: /shop mua khoan [1-4]  hoặc  /shop mua can [1-4]');
      }

      const cur = data[type];
      const lv = args[2] ? parseInt(args[2], 10) : cur + 1;
      if (!Number.isFinite(lv) || lv < 1 || lv >= list.length) {
        return reply(cur >= list.length - 1 ? `🏆 Bạn đã sở hữu ${label} cấp tối đa rồi!` : `⚠️ Cấp ${label} hợp lệ từ 1 đến ${list.length - 1}.`);
      }
      if (lv <= cur) return reply(`✅ Bạn đang dùng ${list[cur].name} (cấp ${cur}) rồi, hãy mua cấp cao hơn!`);

      const item = list[lv];
      const wallet = economy.balance(uid);
      if (wallet < item.price) {
        return reply(`💸 ${item.name} giá ${u.money(item.price)}, trong ví bạn chỉ có ${u.money(wallet)}.`);
      }

      economy.add(uid, -item.price);
      inv.setTool(uid, type, lv);
      return reply(
        `🎉 Mua thành công ${item.name} (cấp ${lv}) với giá ${u.money(item.price)}!\n` +
        `💰 Ví còn: ${u.money(economy.balance(uid))}\n` +
        `💡 Bây giờ bạn có thể dùng /${type === 'pickaxe' ? 'daovang' : 'cauca'} để kiếm đồ xịn hơn!`
      );
    }

    return reply('🏪 Dùng: /shop | /shop mua <khoan|can> [cấp] | /shop tui | /shop ban');
  },
  sellAll,
};
