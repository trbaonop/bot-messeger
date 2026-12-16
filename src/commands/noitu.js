// Nối từ tiếng Việt: từ ghép 2 tiếng, tiếng đầu phải trùng tiếng cuối của từ trước
const u = require('../core/utils');
const economy = require('../core/economy');

const SEEDS = ['con mèo', 'bầu trời', 'học sinh', 'mặt trời', 'cây xanh', 'hoa hồng', 'bóng đá', 'quê hương', 'bánh mì', 'sông núi'];
const TURN_TIME = 60 * 1000;
const games = new Map(); // threadID -> { last, used, lastPlayer, scores, timer }

const isWord = (w) => /^\p{L}+$/u.test(w);

function finish(api, threadID, reason) {
  const g = games.get(threadID);
  if (!g) return;
  clearTimeout(g.timer);
  games.delete(threadID);
  (async () => {
    let msg = `🏁 Kết thúc nối từ (${reason}). Tổng ${g.used.size - 1} lượt.\n`;
    if (g.lastPlayer) {
      const name = await u.getName(api, g.lastPlayer);
      economy.add(g.lastPlayer, 500);
      msg += `🏆 ${name} là người nối cuối cùng, nhận ${u.money(500)}!\n`;
    }
    const top = Object.entries(g.scores).sort((a, b) => b[1] - a[1]).slice(0, 5);
    for (const [uid, n] of top) msg += `• ${await u.getName(api, uid)}: ${n} từ\n`;
    await u.send(api, msg.trim(), threadID);
  })().catch(() => {});
}

function armTimer(api, threadID, g) {
  clearTimeout(g.timer);
  g.timer = setTimeout(() => finish(api, threadID, 'hết 60 giây không ai nối được'), TURN_TIME);
}

module.exports = {
  name: 'noitu',
  aliases: ['nt'],
  category: 'Giải trí',
  description: 'Chơi nối từ cả nhóm, 60 giây mỗi lượt, người nối cuối cùng thắng',
  usage: 'noitu [từ bắt đầu]  |  noitu stop',
  cooldown: 3,

  async run({ api, event, args, reply }) {
    const tid = event.threadID;
    if ((args[0] || '').toLowerCase() === 'stop') {
      if (!games.has(tid)) return reply('Không có ván nối từ nào.');
      return finish(api, tid, 'dừng thủ công');
    }
    if (games.has(tid)) return reply(`🔤 Đang chơi! Từ hiện tại: "${games.get(tid).last}"`);

    const start = args.length ? args.join(' ').toLowerCase() : u.pick(SEEDS);
    const words = start.split(/\s+/);
    if (words.length !== 2 || !words.every(isWord)) return reply('⚠️ Từ bắt đầu phải gồm đúng 2 tiếng, ví dụ: /noitu con mèo');

    const g = { last: start, used: new Set([start]), lastPlayer: null, scores: {} };
    games.set(tid, g);
    armTimer(api, tid, g);
    return reply(`🔤 Bắt đầu nối từ!\nTừ đầu tiên: "${start}"\n👉 Nhắn từ 2 tiếng bắt đầu bằng "${words[1]}". Mỗi lượt 60 giây.`);
  },

  async onChat({ api, event, body, reply }) {
    const g = games.get(event.threadID);
    if (!g) return false;
    const text = body.toLowerCase().replace(/\s+/g, ' ').trim();
    const words = text.split(' ');
    const need = g.last.split(' ')[1];
    // Chỉ xét tin nhắn có dạng "need xxx", tin nhắn khác coi như chat bình thường
    if (words.length !== 2 || words[0] !== need || !words.every(isWord)) return false;

    if (g.used.has(text)) {
      await reply(`❌ "${text}" đã được dùng rồi!`);
      return true;
    }
    if (g.lastPlayer === String(event.senderID)) {
      await reply('⏸ Bạn vừa nối rồi, nhường người khác nhé!');
      return true;
    }
    g.used.add(text);
    g.last = text;
    g.lastPlayer = String(event.senderID);
    g.scores[g.lastPlayer] = (g.scores[g.lastPlayer] || 0) + 1;
    armTimer(api, event.threadID, g);
    await reply(`✅ ${text} → tiếp theo: "${words[1]} ..."`);
    return true;
  },
};
