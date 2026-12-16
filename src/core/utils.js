const fs = require('fs');
const path = require('path');
const { Readable } = require('stream');
const { pipeline } = require('stream/promises');
const config = require('../../config.json');

const CACHE_DIR = path.join(__dirname, '..', '..', 'cache');
fs.mkdirSync(CACHE_DIR, { recursive: true });

const UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36';

// ---------- Gửi tin nhắn (có hàng đợi giãn cách để tránh spam Facebook) ----------
let sendChain = Promise.resolve();
let queueCount = 0;
let lastSendAt = 0;

function rawSendOnce(api, msg, threadID, replyTo) {
  return new Promise((resolve, reject) => {
    api.sendMessage(msg, threadID, (err, info) => (err ? reject(err) : resolve(info)), replyTo);
  });
}

async function rawSend(api, msg, threadID, replyTo) {
  try {
    return await rawSendOnce(api, msg, threadID, replyTo);
  } catch (err) {
    const text = String(err?.message || err?.error || err || '');
    // Khi MQTT vừa rớt và đang tự kết nối lại (~2s), chờ 2.5s rồi gửi lại 1 lần
    if (/timeout|ack|socket|connect|mqtt/i.test(text)) {
      await new Promise((r) => setTimeout(r, 2500));
      return rawSendOnce(api, msg, threadID, replyTo);
    }
    throw err;
  }
}

function send(api, msg, threadID, replyTo) {
  const delay = config.rateLimit?.sendDelayMs ?? 600;
  const maxQueue = config.rateLimit?.maxQueueSize ?? 50;

  if (delay <= 0) return rawSend(api, msg, threadID, replyTo);
  if (queueCount >= maxQueue) {
    console.warn(`[rateLimit] Hàng đợi gửi tin nhắn đầy (${maxQueue}), bỏ qua tin nhắn tới ${threadID}.`);
    return Promise.resolve(null);
  }

  queueCount++;
  const task = sendChain.then(async () => {
    const wait = delay - (Date.now() - lastSendAt);
    if (wait > 0) await new Promise((r) => setTimeout(r, wait));
    lastSendAt = Date.now();
    return rawSend(api, msg, threadID, replyTo);
  });

  sendChain = task.catch(() => {}).finally(() => {
    queueCount--;
  });
  return task;
}

function reply(api, event, msg) {
  return send(api, msg, event.threadID, event.messageID);
}

function unsend(api, messageID) {
  if (!messageID || typeof api.unsendMessage !== 'function') return Promise.resolve();
  return new Promise((resolve) => {
    try {
      api.unsendMessage(messageID, () => resolve());
    } catch {
      resolve();
    }
  });
}

function react(api, event, emoji = '❌') {
  const messageID = event?.messageID;
  const threadID = event?.threadID;
  if (!messageID || !threadID || typeof api.setMessageReaction !== 'function') return Promise.resolve();
  return new Promise((resolve) => {
    try {
      const res = api.setMessageReaction(emoji, String(messageID), String(threadID), () => resolve(), true);
      if (res && typeof res.catch === 'function') res.catch(() => resolve());
    } catch {
      resolve();
    }
  });
}

async function replyAutoUnsend(api, event, msg, seconds = 25) {
  const info = await reply(api, event, msg);
  if (info?.messageID && seconds > 0) {
    const t = setTimeout(() => unsend(api, info.messageID).catch(() => {}), seconds * 1000);
    t.unref?.();
  }
  return info;
}

// ---------- Thông tin người dùng / nhóm ----------
const nameCache = new Map();
async function getName(api, id) {
  id = String(id);
  if (nameCache.has(id)) return nameCache.get(id);
  try {
    const info = await new Promise((res, rej) => api.getUserInfo(id, (e, r) => (e ? rej(e) : res(r))));
    const name = info?.[id]?.name || 'Người dùng';
    nameCache.set(id, name);
    return name;
  } catch {
    return 'Người dùng';
  }
}

const threadCache = new Map();
const THREAD_TTL = 5 * 60 * 1000;
async function getThreadInfo(api, threadID, force = false) {
  const hit = threadCache.get(threadID);
  if (!force && hit && Date.now() - hit.at < THREAD_TTL) return hit.info;
  const info = await new Promise((res, rej) => api.getThreadInfo(threadID, (e, r) => (e ? rej(e) : res(r))));
  threadCache.set(threadID, { info, at: Date.now() });
  // Lưu sẵn tên thành viên
  for (const u of info?.userInfo || []) if (u?.id && u?.name) nameCache.set(String(u.id), u.name);
  return info;
}
function invalidateThread(threadID) {
  threadCache.delete(threadID);
}

const isBotAdminUID = (config, uid) => config.admins.map(String).includes(String(uid));

// 2 = admin bot, 1 = quản trị viên nhóm, 0 = thành viên
async function getPermission(api, event, config) {
  if (isBotAdminUID(config, event.senderID)) return 2;
  if (!event.isGroup) return 0;
  const info = await getThreadInfo(api, event.threadID).catch(() => null);
  const admins = (info?.adminIDs || []).map((a) => String(a?.id ?? a));
  return admins.includes(String(event.senderID)) ? 1 : 0;
}

async function isBotGroupAdmin(api, threadID, botID) {
  const info = await getThreadInfo(api, threadID, true).catch(() => null);
  return (info?.adminIDs || []).some((a) => String(a?.id ?? a) === String(botID));
}

function removeUser(api, uid, threadID) {
  return new Promise((res, rej) => api.removeUserFromGroup(uid, threadID, (e) => (e ? rej(e) : res())));
}

// Lấy người được tag / được reply / UID ghi trong lệnh
function getTargets(event, args = []) {
  const ids = new Set(Object.keys(event.mentions || {}));
  if (event.messageReply?.senderID) ids.add(String(event.messageReply.senderID));
  for (const a of args) if (/^\d{8,}$/.test(a)) ids.add(a);
  return [...ids];
}

// ---------- Chuỗi / số ----------
function stripVN(s = '') {
  return s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D');
}
function normalize(s = '') {
  return stripVN(s.toLowerCase()).replace(/[^a-z0-9\s]/g, ' ').replace(/\s+/g, ' ').trim();
}
const money = (n) => Number(n).toLocaleString('vi-VN') + '$';
const randomInt = (min, max) => Math.floor(Math.random() * (max - min + 1)) + min;
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];

function formatDuration(ms) {
  const s = Math.floor(ms / 1000);
  const d = Math.floor(s / 86400), h = Math.floor((s % 86400) / 3600), m = Math.floor((s % 3600) / 60);
  return `${d ? d + ' ngày ' : ''}${h ? h + ' giờ ' : ''}${m} phút ${s % 60} giây`;
}

// ---------- Mạng ----------
async function getJSON(url, options = {}) {
  const res = await fetch(url, { ...options, headers: { 'User-Agent': UA, ...(options.headers || {}) } });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

async function downloadFile(url, dest, maxBytes) {
  const res = await fetch(url, { headers: { 'User-Agent': UA } });
  if (!res.ok) throw new Error(`Tải file lỗi HTTP ${res.status}`);
  const len = Number(res.headers.get('content-length')) || 0;
  if (maxBytes && len > maxBytes) throw new Error(`File quá lớn (${(len / 1048576).toFixed(1)}MB)`);
  await pipeline(Readable.fromWeb(res.body), fs.createWriteStream(dest));
  if (maxBytes && fs.statSync(dest).size > maxBytes) {
    fs.unlinkSync(dest);
    throw new Error('File quá lớn để gửi qua Messenger');
  }
  return dest;
}

function cacheFile(ext) {
  return path.join(CACHE_DIR, `${Date.now()}_${Math.random().toString(36).slice(2, 8)}.${ext}`);
}
function safeUnlink(...files) {
  for (const f of files.flat()) fs.promises.unlink(f).catch(() => {});
}

module.exports = {
  UA, CACHE_DIR,
  send, reply, unsend, react, replyAutoUnsend, getName, getThreadInfo, invalidateThread, getPermission, isBotAdminUID, isBotGroupAdmin,
  removeUser, getTargets, stripVN, normalize, money, randomInt, pick, formatDuration,
  getJSON, downloadFile, cacheFile, safeUnlink,
};
