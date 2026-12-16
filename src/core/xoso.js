// Xổ số giờ vàng (00-99): tự quay lúc 20:00 mỗi ngày hoặc QTV quay thủ công
const crypto = require('crypto');
const db = require('./db');
const economy = require('./economy');
const funds = require('./funds');
const u = require('./utils');

const NAME = 'xoso';
const TICKET_PRICE = 50;
const MAX_TICKETS = 5;

function todayKey() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function getGroup(threadID) {
  const all = db.load(NAME);
  all[threadID] ??= { tickets: {}, lastDrawDate: null };
  all[threadID].tickets ??= {};
  return all[threadID];
}

function buyTicket(threadID, uid, numStr) {
  uid = String(uid);
  const g = getGroup(threadID);
  const list = (g.tickets[uid] ??= []);
  if (list.length >= MAX_TICKETS) return { ok: false, reason: 'max' };
  if (list.includes(numStr)) return { ok: false, reason: 'dup' };

  const bal = economy.balance(uid);
  if (bal < TICKET_PRICE) return { ok: false, reason: 'money', bal };

  economy.add(uid, -TICKET_PRICE);
  const fund = funds.add(threadID, TICKET_PRICE);
  list.push(numStr);
  db.save(NAME);
  return { ok: true, numStr, count: list.length, fund, bal: economy.balance(uid) };
}

async function draw(api, threadID) {
  const g = getGroup(threadID);
  const winNum = String(crypto.randomInt(0, 100)).padStart(2, '0');
  const prize = funds.get(threadID);

  const winners = [];
  for (const [uid, nums] of Object.entries(g.tickets)) {
    if (Array.isArray(nums) && nums.includes(winNum)) winners.push(uid);
  }

  g.tickets = {};
  g.lastDrawDate = todayKey();
  db.save(NAME);

  if (winners.length > 0 && prize > 0) {
    const share = Math.floor(prize / winners.length);
    const remainder = prize - share * winners.length;
    funds.set(threadID, remainder);

    const mentions = [];
    const names = [];
    for (const uid of winners) {
      economy.add(uid, share);
      const name = await u.getName(api, uid);
      names.push(name);
      mentions.push({ tag: name, id: uid });
    }

    const body =
      `🎰 XỔ SỐ GIỜ VÀNG — KẾT QUẢ: [ ${winNum} ]\n` +
      `🎉 CHÚC MỪNG ${names.join(', ')} đã trúng giải!\n` +
      `💰 Mỗi người nhận: +${u.money(share)} (tổng hũ ${u.money(prize)})`;
    await u.send(api, { body, mentions }, threadID);
    return { winNum, winners, share, prize };
  }

  const body =
    `🎰 XỔ SỐ GIỜ VÀNG — KẾT QUẢ: [ ${winNum} ]\n` +
    `😢 Hôm nay không có ai trúng số ${winNum}!\n` +
    `💰 Hũ thưởng ${u.money(prize)} tiếp tục được cộng dồn sang kỳ sau.`;
  await u.send(api, body, threadID);
  return { winNum, winners: [], share: 0, prize };
}

let timer = null;
function start(api) {
  if (timer) return;
  timer = setInterval(async () => {
    const now = new Date();
    if (now.getHours() < 20) return;
    const key = todayKey();
    const all = db.load(NAME);
    for (const [threadID, g] of Object.entries(all)) {
      if (!g || g.lastDrawDate === key) continue;
      if (!g.tickets || Object.keys(g.tickets).length === 0) continue;
      try {
        await draw(api, threadID);
      } catch (e) {
        console.error(`Lỗi quay xổ số nhóm ${threadID}:`, e?.message || e);
      }
    }
  }, 30_000);
  timer.unref?.();
}

function stop() {
  clearInterval(timer);
  timer = null;
}

module.exports = { TICKET_PRICE, MAX_TICKETS, getGroup, buyTicket, draw, start, stop };
