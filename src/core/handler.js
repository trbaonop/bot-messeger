// Bộ xử lý trung tâm: nhận mọi event từ Messenger và điều phối
const u = require('./utils');
const counter = require('./counter');
const moderation = require('./moderation');
const events = require('./events');

const PERMISSION_NAMES = ['Mọi người', 'Quản trị viên nhóm', 'Admin bot'];

function createHandler(ctx) {
  const { api, commands, config, botID } = ctx;
  const cooldowns = new Map();
  const warnedUntil = new Map();
  const inFlight = new Set();

  function pruneOld(now) {
    if (cooldowns.size > 500) {
      for (const [k, t] of cooldowns) if (now - t > 60_000) cooldowns.delete(k);
    }
    if (warnedUntil.size > 500) {
      for (const [k, t] of warnedUntil) if (t < now) warnedUntil.delete(k);
    }
  }

  function warnOnce(key, until, reply, msg) {
    const now = Date.now();
    if ((warnedUntil.get(key) || 0) > now) return;
    warnedUntil.set(key, until);
    return reply(msg);
  }

  return async function handle(event) {
    if (!event) return;

    if (event.type === 'event') return events.handle(event, ctx);
    if (event.type !== 'message' && event.type !== 'message_reply') return;
    if (String(event.senderID) === String(botID)) return;

    event.isGroup ??= String(event.threadID) !== String(event.senderID);
    const body = (event.body || '').trim();
    const reply = (msg) => u.reply(api, event, msg);
    const unsendCfg = config.autoUnsend || {};
    const tempReply = (msg) =>
      unsendCfg.enabled
        ? u.replyAutoUnsend(api, event, msg, Math.min(15, unsendCfg.seconds ?? 25))
        : reply(msg);

    if (event.isGroup) {
      counter.add(event.threadID, event.senderID);
      if (await moderation.check(event, ctx)) return;
    }

    // ----- Lệnh có tiền tố -----
    if (body.startsWith(config.prefix)) {
      const [rawName, ...args] = body.slice(config.prefix.length).trim().split(/\s+/);
      const name = (rawName || '').toLowerCase();
      if (!name) return;

      const uid = String(event.senderID);
      const now = Date.now();
      pruneOld(now);

      if (inFlight.has(uid)) {
        return warnOnce(`busy:${uid}`, now + 5000, tempReply, '⏳ Lệnh trước của bạn đang xử lý, vui lòng chờ...');
      }

      const userCooldownMs = config.rateLimit?.userCooldownMs ?? 1500;
      const userKey = `user:${uid}`;
      const userLast = cooldowns.get(userKey) || 0;
      const userWait = userCooldownMs - (now - userLast);
      if (userWait > 0) {
        return warnOnce(userKey, userLast + userCooldownMs, tempReply, '⏳ Bạn thao tác hơi nhanh, chờ một chút nhé.');
      }

      const cmd = commands.byName.get(name);
      if (!cmd) {
        cooldowns.set(userKey, now);
        u.react(api, event, '❓');
        return tempReply(`❓ Không có lệnh "${name}". Gõ ${config.prefix}help để xem danh sách.`);
      }

      if (cmd.groupOnly && !event.isGroup) {
        u.react(api, event, '🚫');
        return tempReply('⚠️ Lệnh này chỉ dùng trong nhóm.');
      }

      const need = cmd.permission || 0;
      if (need > 0 && (await u.getPermission(api, event, config)) < need) {
        u.react(api, event, '🚫');
        return tempReply(`⛔ Lệnh này cần quyền: ${PERMISSION_NAMES[need]}.`);
      }

      const cmdCooldownMs = (cmd.cooldown ?? 2) * 1000;
      const cmdKey = `${cmd.name}:${uid}`;
      const cmdLast = cooldowns.get(cmdKey) || 0;
      const wait = cmdCooldownMs - (now - cmdLast);
      if (wait > 0) {
        return warnOnce(
          cmdKey,
          cmdLast + cmdCooldownMs,
          tempReply,
          `⏳ Chờ ${Math.ceil(wait / 1000)} giây nữa để dùng lại ${config.prefix}${cmd.name}.`
        );
      }

      const shouldUnsend =
        unsendCfg.enabled && (cmd.autoUnsend || (unsendCfg.commands || []).includes(cmd.name));
      const cmdReply = shouldUnsend
        ? (msg) => u.replyAutoUnsend(api, event, msg, unsendCfg.seconds ?? 25)
        : reply;

      cooldowns.set(userKey, now);
      cooldowns.set(cmdKey, now);
      inFlight.add(uid);
      try {
        await cmd.run({ api, event, args, ctx, reply: cmdReply });
      } catch (e) {
        console.error(`[${cmd.name}]`, e);
        u.react(api, event, '❌');
        await tempReply(`⚠️ Có lỗi khi chạy lệnh: ${e?.message || e?.error || e}`).catch(() => {});
      } finally {
        inFlight.delete(uid);
      }
      return;
    }

    // ----- Tin nhắn thường: cho các lệnh có onChat xử lý (game, tự tải TikTok...) -----
    for (const cmd of commands.list) {
      if (typeof cmd.onChat !== 'function') continue;
      try {
        if (await cmd.onChat({ api, event, body, ctx, reply })) break;
      } catch (e) {
        console.error(`[${cmd.name}:onChat]`, e);
      }
    }
  };
}

module.exports = { createHandler, PERMISSION_NAMES };
