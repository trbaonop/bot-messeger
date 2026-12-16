// Sự kiện nhóm: thành viên vào / rời, đổi quản trị viên
const settings = require('./settings');
const counter = require('./counter');
const u = require('./utils');

async function handle(event, ctx) {
  const { api, config, botID } = ctx;
  const { threadID, logMessageType: type, logMessageData: data = {} } = event;

  if (type === 'log:thread-admins') return u.invalidateThread(threadID);

  if (type === 'log:subscribe') {
    u.invalidateThread(threadID);
    const added = data.addedParticipants || [];

    if (added.some((p) => String(p.userFbId) === String(botID))) {
      return u.send(api, `👋 Xin chào cả nhóm! Mình là ${config.botName}.\nGõ ${config.prefix}help để xem danh sách lệnh.\n💡 Hãy cho mình làm quản trị viên để dùng được kick/chống spam nhé.`, threadID);
    }
    if (!settings.get(threadID).welcome || !added.length) return;

    const info = await u.getThreadInfo(api, threadID, true).catch(() => null);
    const names = added.map((p) => p.fullName || 'bạn mới');
    const mentions = added.map((p, i) => ({ tag: names[i], id: p.userFbId }));
    const members = new Set((info?.participantIDs || []).map(String));
    for (const p of added) members.add(String(p.userFbId));
    const total = info?.participantIDs ? members.size : null;
    return u.send(api, {
      body:
        `🎉 Chào mừng ${names.join(', ')} đến với ${info?.threadName || 'nhóm'}!\n` +
        (total ? `👥 Nhóm hiện có ${total} thành viên.\n` : '') +
        `Gõ ${config.prefix}help để xem bot làm được gì nhé.`,
      mentions,
    }, threadID);
  }

  if (type === 'log:unsubscribe') {
    u.invalidateThread(threadID);
    const left = String(data.leftParticipantFbId || '');
    if (left) counter.remove(threadID, left);
    if (!left || left === String(botID) || !settings.get(threadID).welcome) return;

    const info = await u.getThreadInfo(api, threadID, true).catch(() => null);
    let total = null;
    if (info?.participantIDs) {
      const members = new Set(info.participantIDs.map(String));
      members.delete(left);
      total = members.size;
    }

    const name = await u.getName(api, left);
    const kicked = event.author && String(event.author) !== left;
    const actionText = kicked
      ? `👢 ${name} đã bị quản trị viên mời ra khỏi nhóm.`
      : `👋 ${name} đã rời nhóm. Tạm biệt và hẹn gặp lại!`;
    return u.send(api, total !== null ? `${actionText}\n👥 Nhóm hiện còn ${total} thành viên.` : actionText, threadID);
  }
}

module.exports = { handle };
