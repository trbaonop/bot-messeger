const u = require('../core/utils');
const counter = require('../core/counter');

const MEDALS = ['🥇', '🥈', '🥉'];

module.exports = {
  name: 'check',
  aliases: ['count', 'demtin'],
  category: 'Tiện ích',
  description: 'Đếm số tin nhắn của bạn / người được tag, hoặc bảng xếp hạng nhóm',
  usage: 'check [@tag | top | all]',
  groupOnly: true,
  cooldown: 5,

  async run({ api, event, args, reply }) {
    const rank = counter.ranking(event.threadID);
    const total = rank.reduce((s, [, n]) => s + n, 0);

    if (['top', 'all'].includes((args[0] || '').toLowerCase())) {
      const info = await u.getThreadInfo(api, event.threadID).catch(() => null);
      const activeIds = info?.participantIDs ? new Set(info.participantIDs.map(String)) : null;
      const activeRank = activeIds ? rank.filter(([uid]) => activeIds.has(String(uid))) : rank;
      if (!activeRank.length) return reply('📭 Chưa có dữ liệu tin nhắn.');
      const limit = args[0].toLowerCase() === 'all' ? 50 : 10;
      const lines = [];
      for (const [i, [uid, n]] of activeRank.slice(0, limit).entries()) {
        lines.push(`${MEDALS[i] || `${i + 1}.`} ${await u.getName(api, uid)}: ${n} tin`);
      }
      return reply(`📊 Bảng xếp hạng tương tác (tổng ${total} tin)\n\n${lines.join('\n')}`);
    }

    const uid = u.getTargets(event, args)[0] || String(event.senderID);
    const i = rank.findIndex(([id]) => id === uid);
    const n = i >= 0 ? rank[i][1] : 0;
    const name = await u.getName(api, uid);
    return reply(
      `📊 ${name}\n• Số tin nhắn: ${n}\n• Hạng: ${i >= 0 ? `${i + 1}/${rank.length}` : 'chưa có'}\n` +
      `• Chiếm: ${total ? ((n / total) * 100).toFixed(1) : 0}% tin nhắn nhóm`
    );
  },
};
