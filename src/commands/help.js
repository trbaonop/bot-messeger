const { PERMISSION_NAMES } = require('../core/handler');

module.exports = {
  name: 'help',
  aliases: ['menu', 'h'],
  category: 'Hệ thống',
  description: 'Xem danh sách lệnh hoặc chi tiết một lệnh',
  usage: 'help [tên lệnh]',
  cooldown: 3,

  async run({ args, ctx, reply }) {
    const { commands, config } = ctx;
    const p = config.prefix;

    if (args[0]) {
      const c = commands.byName.get(args[0].toLowerCase().replace(p, ''));
      if (!c) return reply(`❓ Không tìm thấy lệnh "${args[0]}".`);
      return reply(
        `📖 Lệnh ${p}${c.name}\n` +
        `• Mô tả: ${c.description}\n` +
        `• Cách dùng: ${p}${c.usage || c.name}\n` +
        (c.aliases?.length ? `• Tên khác: ${c.aliases.map((a) => p + a).join(', ')}\n` : '') +
        `• Quyền: ${PERMISSION_NAMES[c.permission || 0]}\n` +
        `• Thời gian chờ: ${c.cooldown ?? 2}s`
      );
    }

    const groups = {};
    for (const c of commands.list) (groups[c.category || 'Khác'] ??= []).push(p + c.name);
    let msg = `🤖 ${config.botName} — ${commands.list.length} lệnh\n`;
    for (const [g, names] of Object.entries(groups)) msg += `\n【 ${g} 】\n${names.join('  ')}\n`;
    msg += `\n💡 Gõ ${p}help <lệnh> để xem chi tiết, ví dụ: ${p}help taixiu`;
    return reply(msg);
  },
};
