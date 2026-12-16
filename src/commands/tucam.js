const settings = require('../core/settings');
const config = require('../../config.json');

module.exports = {
  name: 'tucam',
  aliases: ['badword'],
  category: 'Quản lý',
  description: 'Quản lý danh sách từ cấm của nhóm',
  usage: 'tucam list | tucam add <từ> | tucam del <từ> | tucam reset | tucam on/off',
  permission: 1,
  groupOnly: true,

  async run({ event, args, reply }) {
    const tid = event.threadID;
    const sub = (args[0] || 'list').toLowerCase();
    const word = args.slice(1).join(' ').toLowerCase().trim();
    const s = settings.get(tid);

    switch (sub) {
      case 'on':
      case 'off':
        settings.set(tid, { badwords: sub === 'on' });
        return reply(`🛡 Lọc từ cấm: ${sub === 'on' ? '✅ Bật' : '❌ Tắt'}`);
      case 'add':
        if (!word) return reply('Ví dụ: /tucam add ngu');
        if (s.badwordList.includes(word)) return reply('Từ này đã có trong danh sách.');
        settings.set(tid, { badwordList: [...s.badwordList, word] });
        return reply(`➕ Đã thêm từ cấm: "${word}"`);
      case 'del':
      case 'xoa':
        if (!s.badwordList.includes(word)) return reply('Không có từ này trong danh sách.');
        settings.set(tid, { badwordList: s.badwordList.filter((w) => w !== word) });
        return reply(`➖ Đã xóa từ cấm: "${word}"`);
      case 'reset':
        settings.set(tid, { badwordList: [...config.badWords.list] });
        return reply('♻️ Đã khôi phục danh sách từ cấm mặc định.');
      default:
        return reply(
          `🛡 Lọc từ cấm: ${s.badwords ? '✅ Bật' : '❌ Tắt'}\n` +
          `📝 ${s.badwordList.length} từ: ${s.badwordList.join(', ') || '(trống)'}`
        );
    }
  },
};
