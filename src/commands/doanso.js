const u = require('../core/utils');
const economy = require('../core/economy');

const games = new Map(); // threadID -> { number, tries, timer }
const TIMEOUT = 5 * 60 * 1000;

function end(threadID) {
  const g = games.get(threadID);
  if (g) clearTimeout(g.timer);
  games.delete(threadID);
  return g;
}

module.exports = {
  name: 'doanso',
  aliases: ['guess'],
  category: 'Giải trí',
  description: 'Đoán số bí mật từ 1 đến 100, ai đoán đúng được thưởng tiền ảo',
  usage: 'doanso  |  doanso stop',
  cooldown: 3,

  async run({ api, event, args, reply }) {
    const tid = event.threadID;
    if ((args[0] || '').toLowerCase() === 'stop') {
      const g = end(tid);
      return reply(g ? `🛑 Đã dừng. Số bí mật là ${g.number}.` : 'Không có ván nào đang chơi.');
    }
    if (games.has(tid)) return reply('🎯 Đang có ván rồi! Nhắn một số từ 1–100 để đoán.');

    const g = { number: u.randomInt(1, 100), tries: 0 };
    g.timer = setTimeout(() => {
      if (games.get(tid) === g) {
        games.delete(tid);
        u.send(api, `⌛ Hết giờ! Số bí mật là ${g.number}.`, tid).catch(() => {});
      }
    }, TIMEOUT);
    games.set(tid, g);
    return reply('🎯 Mình đã nghĩ ra một số từ 1 đến 100.\nCả nhóm nhắn số để đoán nhé! (5 phút)');
  },

  async onChat({ api, event, body, reply }) {
    const g = games.get(event.threadID);
    if (!g || !/^\d{1,3}$/.test(body)) return false;
    const n = Number(body);
    if (n < 1 || n > 100) return false;
    g.tries++;

    if (n < g.number) await reply(`📈 ${n} — Lớn hơn!`);
    else if (n > g.number) await reply(`📉 ${n} — Nhỏ hơn!`);
    else {
      end(event.threadID);
      const prize = Math.max(100, 1000 - (g.tries - 1) * 50);
      economy.add(event.senderID, prize);
      const name = await u.getName(api, event.senderID);
      await reply({
        body: `🎉 Chính xác! Số bí mật là ${g.number}.\n🏆 ${name} thắng sau ${g.tries} lượt đoán của cả nhóm, nhận ${u.money(prize)}.`,
        mentions: [{ tag: name, id: event.senderID }],
      });
    }
    return true;
  },
};
