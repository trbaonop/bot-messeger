// Chống spam + lọc từ cấm. Trả về true nếu tin nhắn đã bị xử lý (dừng các bước sau).
const db = require('./db');
const settings = require('./settings');
const u = require('./utils');

const spamTimes = new Map(); // "thread:user" -> [thời điểm]

function addWarning(threadID, userID, kind) {
  const all = db.load('warns');
  const t = (all[threadID] ??= {});
  const w = (t[userID] ??= { spam: 0, bad: 0 });
  w[kind] += 1;
  db.save('warns');
  return w[kind];
}

function resetWarning(threadID, userID, kind) {
  const w = db.load('warns')[threadID]?.[userID];
  if (w) {
    w[kind] = 0;
    db.save('warns');
  }
}

async function punish(event, ctx, kind, reason, rule) {
  const { api, botID } = ctx;
  const { threadID, senderID } = event;
  const count = addWarning(threadID, senderID, kind);
  const name = await u.getName(api, senderID);
  const mentions = [{ tag: name, id: senderID }];

  if (rule.kick && count >= rule.maxWarnings) {
    resetWarning(threadID, senderID, kind);
    if (await u.isBotGroupAdmin(api, threadID, botID)) {
      await u.send(api, { body: `🚫 ${name} đã ${reason} quá ${rule.maxWarnings} lần và bị mời ra khỏi nhóm.`, mentions }, threadID);
      await u.removeUser(api, senderID, threadID).catch((e) => console.error('Kick lỗi:', e));
    } else {
      await u.send(api, { body: `🚫 ${name} đã ${reason} quá ${rule.maxWarnings} lần. (Bot cần quyền quản trị viên để kick.)`, mentions }, threadID);
    }
    return true;
  }

  await u.send(api, { body: `⚠️ ${name} ${reason}! Cảnh cáo ${count}/${rule.maxWarnings}.`, mentions }, threadID, event.messageID);
  return true;
}

function findBadWord(body, list) {
  const text = ` ${u.normalize(body)} `;
  return list.find((w) => {
    const n = u.normalize(w);
    return n && text.includes(` ${n} `);
  });
}

async function check(event, ctx) {
  const { api, config } = ctx;
  const s = settings.get(event.threadID);
  if (!s.antispam && !s.badwords) return false;

  // Không xử lý admin bot và quản trị viên nhóm
  if ((await u.getPermission(api, event, config)) > 0) return false;

  const body = event.body || '';

  if (s.badwords && body && findBadWord(body, s.badwordList)) {
    return punish(event, ctx, 'bad', 'dùng từ ngữ không phù hợp', config.badWords);
  }

  if (s.antispam) {
    const key = `${event.threadID}:${event.senderID}`;
    const now = Date.now();
    const windowMs = config.antiSpam.windowSeconds * 1000;
    const times = (spamTimes.get(key) || []).filter((t) => now - t < windowMs);
    times.push(now);
    spamTimes.set(key, times);
    if (times.length > config.antiSpam.maxMessages) {
      spamTimes.set(key, []);
      return punish(event, ctx, 'spam', 'đang spam tin nhắn', config.antiSpam);
    }
  }
  return false;
}

module.exports = { check, findBadWord };
