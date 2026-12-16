const u = require('../core/utils');
const economy = require('../core/economy');
const funds = require('../core/funds');

module.exports = {
  name: 'phat',
  aliases: ['phatnguoi', 'fine'],
  category: 'Quản lý',
  description: 'Phạt nguội bằng tiền ảo (trừ ví + ngân hàng, sung vào quỹ/hũ xổ số nhóm)',
  usage: 'phat @tag <số tiền> [lý do]  |  reply tin nhắn rồi gõ /phat <số tiền> [lý do]',
  permission: 1,
  groupOnly: true,
  cooldown: 3,

  async run({ api, event, args, ctx, reply }) {
    const target = u.getTargets(event, args)[0];
    if (!target) {
      return reply('💸 Tag người vi phạm hoặc reply tin nhắn của họ rồi gõ: /phat @tên 200 [lý do]');
    }
    if (String(target) === String(ctx.botID)) return reply('🤖 Không thể phạt bot!');

    // Tìm số tiền phạt trong args (bỏ qua UID người bị tag)
    let amount = null;
    const reasonParts = [];
    for (const a of args) {
      if (amount === null && /^\d+$/.test(a) && a !== String(target)) {
        amount = parseInt(a, 10);
      } else if (!a.startsWith('@') && a !== String(target)) {
        reasonParts.push(a);
      }
    }

    if (!Number.isFinite(amount) || amount <= 0) {
      return reply('💸 Nhập số tiền phạt hợp lệ, ví dụ: /phat @tên 200 spam');
    }

    const targetName = await u.getName(api, target);
    const res = economy.deductFine(target, amount);
    if (res.totalDeducted <= 0) {
      return reply(`💸 ${targetName} đã sạch túi cả ví lẫn ngân hàng, không còn tiền để phạt!`);
    }

    const fundTotal = funds.add(event.threadID, res.totalDeducted);
    const reason = reasonParts.join(' ').trim();

    return reply({
      body:
        `⚖️ PHẠT NGUỘI: ${targetName} bị trừ ${u.money(res.totalDeducted)}` +
        (res.fromBank > 0 ? ` (ví ${u.money(res.fromWallet)} + ngân hàng ${u.money(res.fromBank)})` : '') +
        (reason ? `\n📝 Lý do: ${reason}` : '') +
        `\n🎰 Đã sung vào hũ quỹ nhóm (Hiện có: ${u.money(fundTotal)})`,
      mentions: [{ tag: targetName, id: target }],
    });
  },
};
