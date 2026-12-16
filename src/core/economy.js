// Tiền ảo dùng cho mini game (không có giá trị thật)
// Mỗi người có: money (tiền trong người/ví - dùng chơi tài xỉu & có thể bị cướp) và bank (tiền ngân hàng - an toàn)
const db = require('./db');
const config = require('../../config.json');
const NAME = 'money';

function get(uid) {
  uid = String(uid);
  const all = db.load(NAME);
  if (!all[uid]) {
    all[uid] = { money: config.economy.startMoney, bank: 0, lastDailyDay: null };
    db.save(NAME);
  } else if (typeof all[uid].bank !== 'number') {
    all[uid].bank = 0;
    db.save(NAME);
  }
  return all[uid];
}

const balance = (uid) => get(uid).money;
const bankBalance = (uid) => get(uid).bank;
const totalBalance = (uid) => {
  const u = get(uid);
  return u.money + u.bank;
};

function add(uid, amount) {
  const u = get(uid);
  u.money = Math.max(0, Math.round(u.money + amount));
  db.save(NAME);
  return u.money;
}

function addBank(uid, amount) {
  const u = get(uid);
  u.bank = Math.max(0, Math.round(u.bank + amount));
  db.save(NAME);
  return u.bank;
}

// Trừ tiền phạt: ưu tiên trừ ví trước, thiếu thì trừ tiếp ngân hàng
function deductFine(uid, amount) {
  const u = get(uid);
  const target = Math.max(0, Math.round(amount));
  const fromWallet = Math.min(u.money, target);
  u.money -= fromWallet;
  const remain = target - fromWallet;
  const fromBank = Math.min(u.bank, remain);
  u.bank -= fromBank;
  const totalDeducted = fromWallet + fromBank;
  if (totalDeducted > 0) db.save(NAME);
  return { totalDeducted, fromWallet, fromBank, money: u.money, bank: u.bank };
}

function deposit(uid, amount) {
  const u = get(uid);
  const n = Math.round(amount);
  if (!Number.isFinite(n) || n <= 0 || n > u.money) return null;
  u.money -= n;
  u.bank += n;
  db.save(NAME);
  return { money: u.money, bank: u.bank, amount: n };
}

function withdraw(uid, amount) {
  const u = get(uid);
  const n = Math.round(amount);
  if (!Number.isFinite(n) || n <= 0 || n > u.bank) return null;
  u.bank -= n;
  u.money += n;
  db.save(NAME);
  return { money: u.money, bank: u.bank, amount: n };
}

// Trả về số dư ví mới, hoặc null nếu hôm nay đã nhận
function claimDaily(uid) {
  const u = get(uid);
  const today = new Date().toDateString();
  if (u.lastDailyDay === today) return null;
  u.lastDailyDay = today;
  u.money += config.economy.daily;
  db.save(NAME);
  return u.money;
}

// Làm việc kiếm vốn ít mỗi 30 phút (lưu vào file để restart bot không bị reset thời gian chờ)
function claimWork(uid, reward, cooldownMinutes = 30) {
  const u = get(uid);
  const now = Date.now();
  const waitMs = cooldownMinutes * 60 * 1000 - (now - (u.lastWorkAt || 0));
  if (waitMs > 0) return { ok: false, waitMs };
  u.lastWorkAt = now;
  u.money += reward;
  db.save(NAME);
  return { ok: true, reward, money: u.money };
}

function top(limit = 10) {
  return Object.entries(db.load(NAME))
    .map(([uid, u]) => [uid, (u.money || 0) + (u.bank || 0), u.money || 0, u.bank || 0])
    .sort((a, b) => b[1] - a[1])
    .slice(0, limit);
}

module.exports = { get, balance, bankBalance, totalBalance, add, addBank, deductFine, deposit, withdraw, claimDaily, claimWork, top };
