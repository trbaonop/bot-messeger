const u = require('../core/utils');

module.exports = {
  name: 'kick',
  aliases: ['kich'],
  category: 'Quản lý',
  description: 'Mời thành viên ra khỏi nhóm (bot phải là quản trị viên)',
  usage: 'kick @tag  |  reply tin nhắn rồi gõ /kick',
  permission: 1,
  groupOnly: true,
  cooldown: 3,

  async run({ api, event, args, ctx, reply }) {
    const targets = u.getTargets(event, args);
    if (!targets.length) return reply('👢 Tag người cần kick hoặc reply tin nhắn của họ rồi gõ /kick');
    if (!(await u.isBotGroupAdmin(api, event.threadID, ctx.botID))) {
      return reply('⚠️ Bot chưa phải quản trị viên nhóm nên không kick được.');
    }

    const done = [], skipped = [];
    for (const uid of targets) {
      const name = await u.getName(api, uid);
      if (uid === ctx.botID || u.isBotAdminUID(ctx.config, uid)) {
        skipped.push(name);
        continue;
      }
      try {
        await u.removeUser(api, uid, event.threadID);
        done.push(name);
      } catch {
        skipped.push(name);
      }
    }
    const lines = [];
    if (done.length) lines.push(`✅ Đã kick: ${done.join(', ')}`);
    if (skipped.length) lines.push(`⏭ Không kick được (admin bot/lỗi): ${skipped.join(', ')}`);
    return reply(lines.join('\n'));
  },
};
