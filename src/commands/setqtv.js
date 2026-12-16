const u = require('../core/utils');

function setAdminStatus(api, threadID, uid, isAdmin) {
  if (typeof api.changeAdminStatus !== 'function') {
    return Promise.reject(new Error('Thư viện hiện tại không hỗ trợ đổi quyền quản trị viên.'));
  }
  return new Promise((resolve, reject) => {
    let settled = false;
    const done = (err) => {
      if (settled) return;
      settled = true;
      err ? reject(err) : resolve();
    };
    const res = api.changeAdminStatus(String(threadID), String(uid), Boolean(isAdmin), done);
    if (res && typeof res.then === 'function') res.then(() => done(), done);
  });
}

module.exports = {
  name: 'setqtv',
  aliases: ['qtv', 'setadmin', 'admin'],
  category: 'Quản lý',
  description: 'Cấp hoặc gỡ quyền quản trị viên nhóm (chỉ QTV dùng, bot phải là QTV)',
  usage: 'setqtv @tag  |  setqtv go @tag  |  reply tin nhắn rồi gõ /setqtv [go]',
  permission: 1,
  groupOnly: true,
  cooldown: 3,

  async run({ api, event, args, ctx, reply }) {
    const first = u.stripVN((args[0] || '').toLowerCase());
    const remove = ['go', 'huy', 'xoa', 'off', 'false', 'del'].includes(first);
    const targets = u.getTargets(event, args);

    if (!targets.length) {
      return reply('👑 Tag người cần cấp QTV hoặc reply tin nhắn của họ rồi gõ /setqtv\n(Muốn gỡ QTV: /setqtv go @tag)');
    }
    if (!(await u.isBotGroupAdmin(api, event.threadID, ctx.botID))) {
      return reply('⚠️ Bot chưa phải quản trị viên nhóm nên không thể cấp/gỡ QTV.');
    }

    const done = [], skipped = [];
    for (const uid of targets) {
      const name = await u.getName(api, uid);
      if (remove && String(uid) === String(ctx.botID)) {
        skipped.push(name);
        continue;
      }
      try {
        await setAdminStatus(api, event.threadID, uid, !remove);
        done.push(name);
      } catch {
        skipped.push(name);
      }
    }

    u.invalidateThread(event.threadID);

    const lines = [];
    if (done.length) {
      lines.push(remove ? `📉 Đã gỡ quyền quản trị viên: ${done.join(', ')}` : `👑 Đã cấp quyền quản trị viên: ${done.join(', ')}`);
    }
    if (skipped.length) lines.push(`⏭ Không thực hiện được: ${skipped.join(', ')}`);
    return reply(lines.join('\n'));
  },
};
