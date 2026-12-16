const settings = require('../core/settings');

const KEYS = {
  welcome: 'Chào/tiễn thành viên',
  antispam: 'Chống spam',
  tucam: 'Lọc từ cấm',
};
const FIELD = { welcome: 'welcome', antispam: 'antispam', tucam: 'badwords' };
const icon = (b) => (b ? '✅ Bật' : '❌ Tắt');

module.exports = {
  name: 'caidat',
  aliases: ['setting', 'settings'],
  category: 'Quản lý',
  description: 'Bật/tắt chào thành viên, chống spam, lọc từ cấm cho nhóm',
  usage: 'caidat  |  caidat <welcome|antispam|tucam> <on|off>',
  permission: 1,
  groupOnly: true,

  async run({ event, args, reply }) {
    const [key, value] = args.map((a) => a.toLowerCase());
    if (key && FIELD[key] && ['on', 'off'].includes(value)) {
      settings.set(event.threadID, { [FIELD[key]]: value === 'on' });
      return reply(`⚙️ ${KEYS[key]}: ${icon(value === 'on')}`);
    }
    const s = settings.get(event.threadID);
    return reply(
      '⚙️ Cài đặt nhóm\n' +
      Object.entries(KEYS).map(([k, label]) => `• ${label} (${k}): ${icon(s[FIELD[k]])}`).join('\n') +
      `\n• Số từ cấm: ${s.badwordList.length}\n\nVí dụ: /caidat antispam off`
    );
  },
};
