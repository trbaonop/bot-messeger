// Tài xỉu bằng TIỀN ẢO (chỉ dùng tiền trong người/ví, công thức quay đổi theo ngày + tâm lý lòng tham)
const fs = require('fs');
const crypto = require('crypto');
const u = require('../core/utils');
const db = require('../core/db');
const economy = require('../core/economy');
const funds = require('../core/funds');
const { createDiceImage } = require('../core/diceImage');

const FACES = ['', '⚀', '⚁', '⚂', '⚃', '⚄', '⚅'];
const MIN_BET = 10;
const MAX_HISTORY = 20;
const ALLIN_KEYS = new Set(['all', 'allin', 'tat', 'full']);

// Phân loại sẵn 216 tổ hợp 3 xúc xắc để đảm bảo phân bố tự nhiên theo từng nhóm kết quả
const POOLS = { tai: [], xiu: [], nearTai: [], nearXiu: [], triple: [] };
for (let a = 1; a <= 6; a++) {
  for (let b = 1; b <= 6; b++) {
    for (let c = 1; c <= 6; c++) {
      const sum = a + b + c;
      if (a === b && b === c) POOLS.triple.push([a, b, c]);
      else if (sum >= 11) {
        POOLS.tai.push([a, b, c]);
        if (sum === 11) POOLS.nearTai.push([a, b, c]);
      } else {
        POOLS.xiu.push([a, b, c]);
        if (sum === 10) POOLS.nearXiu.push([a, b, c]);
      }
    }
  }
}

function todayKey() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function getDailyEngine() {
  const all = db.load('taixiu');
  const key = todayKey();
  if (!all._daily || all._daily.dateKey !== key) {
    const secret = crypto.randomBytes(32).toString('hex');
    const mode = crypto.randomInt(0, 4);
    const perm = [1, 2, 3, 4, 5, 6];
    for (let i = perm.length - 1; i > 0; i--) {
      const j = crypto.randomInt(0, i + 1);
      [perm[i], perm[j]] = [perm[j], perm[i]];
    }
    // Ngưỡng tâm lý lòng tham tự thay đổi mỗi ngày
    const greed = {
      baitWinRate: (57 + crypto.randomInt(0, 8)) / 100,    // 57% - 64% khi mồi / cược nhỏ
      punishWinRate: (28 + crypto.randomInt(0, 11)) / 100, // 28% - 38% khi all-in / cược to / tham
      bigBetRatio: (45 + crypto.randomInt(0, 21)) / 100,   // 45% - 65% ví trở lên tính là cược to
      nearMissRate: (45 + crypto.randomInt(0, 21)) / 100,  // 45% - 65% thua sát 1 nút (10đ / 11đ)
    };
    all._daily = { dateKey: key, secret, mode, perm, greed, rounds: 0 };
    db.save('taixiu');
  }
  return all._daily;
}

function getPlayerState(uid) {
  const all = db.load('taixiu');
  all._players ??= {};
  all._players[uid] ??= { streak: 0, lastBet: 0, totalPlays: 0 };
  return all._players[uid];
}

function rollEntropy(daily, threadID, uid, lastEntry) {
  const nonce = crypto.randomBytes(16).toString('hex');
  const payload = `${daily.dateKey}|${threadID}|${daily.rounds}|${uid}|${Date.now()}|${nonce}|${lastEntry?.sum ?? 0}`;
  const hmac = crypto.createHmac('sha256', daily.secret).update(payload).digest();
  const sha512 = crypto.createHash('sha512').update(hmac).update(daily.secret).digest();

  let d = [0, 1, 2].map((i) => (hmac[i * 4] % 6) + 1);
  switch (daily.mode) {
    case 0:
      d = d.map((val, i) => ((val ^ sha512[i * 7] ^ sha512[31 + i]) % 6) + 1);
      break;
    case 1: {
      const prevShift = (lastEntry?.sum || 7) + crypto.randomInt(1, 7);
      d = d.map((val, i) => ((val + prevShift + sha512[i * 5]) % 6) + 1);
      break;
    }
    case 2:
      d = d.map((val, i) => daily.perm[(val + (hmac[16 + i] % 6)) % 6]);
      break;
    default:
      d = d.map((val, i) => ((val + crypto.randomInt(0, 6) + (hmac[20 + i] & 0x0f)) % 6) + 1);
      break;
  }
  return { dice: d, hmac };
}

function pickFromPool(pool, hmac) {
  const idx = ((hmac.readUInt32BE(0) ^ crypto.randomInt(0, pool.length)) >>> 0) % pool.length;
  return pool[idx];
}

function rollGreedDice({ threadID, uid, choice, bet, bal, isAllIn, lastEntry }) {
  const daily = getDailyEngine();
  daily.rounds = (daily.rounds || 0) + 1;

  const ps = getPlayerState(uid);
  const ratio = bal > 0 ? bet / bal : 1;
  const { baitWinRate, punishWinRate, bigBetRatio, nearMissRate } = daily.greed;

  // Đánh giá mức độ "tham" của ván cược
  const isGreedy =
    (isAllIn && bal >= 100) ||
    ratio >= bigBetRatio ||
    ps.streak >= 3 ||
    (ps.streak < 0 && ps.lastBet > 0 && bet >= ps.lastBet * 1.8);

  const isBait = !isGreedy && (ps.totalPlays < 3 || ratio <= 0.2 || ps.streak <= -2);

  let targetWinProb = 0.486;
  if (isGreedy) targetWinProb = punishWinRate;
  else if (isBait) targetWinProb = baitWinRate;

  const { hmac } = rollEntropy(daily, threadID, uid, lastEntry);
  const roll01 = crypto.randomInt(0, 10000) / 10000;
  const shouldWin = roll01 < targetWinProb;

  let dice;
  if (shouldWin) {
    dice = pickFromPool(POOLS[choice], hmac);
  } else {
    const loseSide = choice === 'tai' ? 'xiu' : 'tai';
    // Nếu đánh to/all-in mà thua -> thỉnh thoảng ra bộ ba hoặc thua sát 1 nút (10đ / 11đ) để kích thích gỡ
    if (isGreedy && crypto.randomInt(0, 100) < 6) {
      dice = pickFromPool(POOLS.triple, hmac);
    } else if (isGreedy && crypto.randomInt(0, 100) / 100 < nearMissRate) {
      dice = pickFromPool(choice === 'tai' ? POOLS.nearXiu : POOLS.nearTai, hmac);
    } else {
      dice = pickFromPool(POOLS[loseSide], hmac);
    }
  }

  ps.totalPlays += 1;
  ps.lastBet = bet;
  ps.streak = shouldWin ? (ps.streak > 0 ? ps.streak + 1 : 1) : (ps.streak < 0 ? ps.streak - 1 : -1);
  db.save('taixiu');

  return { dice, round: daily.rounds };
}

function getHistory(threadID) {
  const all = db.load('taixiu');
  all[threadID] ??= [];
  return all[threadID];
}

function pushHistory(threadID, entry) {
  const list = getHistory(threadID);
  list.push(entry);
  if (list.length > MAX_HISTORY) list.splice(0, list.length - MAX_HISTORY);
  db.save('taixiu');
}

function formatHistory(threadID) {
  const list = getHistory(threadID);
  if (!list.length) return '📊 Nhóm chưa có ván tài xỉu nào để soi cầu.';

  const icons = list.map((x) => (x.result === 'tai' ? '⚪' : x.result === 'xiu' ? '⚫' : '🔺'));
  const taiCount = list.filter((x) => x.result === 'tai').length;
  const xiuCount = list.filter((x) => x.result === 'xiu').length;
  const recent = list
    .slice(-8)
    .reverse()
    .map((x, i) => {
      const name = x.result === 'tai' ? '⚪ TÀI' : x.result === 'xiu' ? '⚫ XỈU' : '🔺 BỘ BA';
      return `${i + 1}. ${name} (${x.sum}đ: ${x.dice.join('-')})`;
    })
    .join('\n');

  return (
    `📊 SOI CẦU TÀI XỈU (${list.length} ván gần nhất)\n` +
    `${icons.join('')}\n` +
    `⚪ Tài: ${taiCount} | ⚫ Xỉu: ${xiuCount} | 🔺 Bộ ba: ${list.length - taiCount - xiuCount}\n\n` +
    `🕒 Gần nhất:\n${recent}\n\n` +
    `🔐 Thuật toán quay tự đổi công thức mỗi ngày.`
  );
}

module.exports = {
  name: 'taixiu',
  aliases: ['tx'],
  category: 'Giải trí',
  description: 'Tài xỉu tiền ảo (hỗ trợ allin, xem cầu và công thức đổi theo ngày)',
  usage: 'taixiu <tài|xỉu> <số tiền|allin>  |  taixiu cau',
  cooldown: 5,

  async run({ event, args, reply }) {
    const sub = u.stripVN((args[0] || '').toLowerCase());
    if (['cau', 'soi', 'history', 'ls'].includes(sub)) {
      return reply(formatHistory(event.threadID));
    }
    if (!['tai', 'xiu'].includes(sub)) {
      return reply('🎲 Cách chơi:\n• /taixiu tài 500\n• /taixiu xỉu allin\n• /taixiu cau (xem cầu)');
    }

    const uid = String(event.senderID);
    const bal = economy.balance(uid);
    const bank = economy.bankBalance(uid);

    if (bal < MIN_BET) {
      return reply(
        `💸 Trong người bạn chỉ có ${u.money(bal)} (tối thiểu ${u.money(MIN_BET)}).\n` +
        (bank >= MIN_BET
          ? `🏦 Ngân hàng đang có ${u.money(bank)}, gõ /bank rut <số tiền> để rút ra chơi nhé!`
          : `⛏ Hãy kiếm tiền bằng /daovang, /cauca, /cuop hoặc /daily trước nhé!`)
      );
    }

    const betArg = u.stripVN((args[1] || '').toLowerCase());
    const isAllIn = ALLIN_KEYS.has(betArg);
    const bet = isAllIn ? bal : parseInt(args[1], 10);
    if (!Number.isFinite(bet) || bet < MIN_BET) return reply(`💰 Tiền cược tối thiểu là ${u.money(MIN_BET)}.`);
    if (bet > bal) {
      return reply(
        `💸 Trong người bạn chỉ có ${u.money(bal)}.` +
        (bank > 0 ? `\n🏦 Ngân hàng có ${u.money(bank)}, dùng /bank rut để rút thêm.` : '')
      );
    }

    const history = getHistory(event.threadID);
    const { dice, round } = rollGreedDice({
      threadID: event.threadID,
      uid,
      choice: sub,
      bet,
      bal,
      isAllIn,
      lastEntry: history[history.length - 1],
    });
    const sum = dice.reduce((a, b) => a + b, 0);
    const triple = dice[0] === dice[1] && dice[1] === dice[2];
    const result = triple ? 'bộ ba' : sum >= 11 ? 'tai' : 'xiu';
    const win = !triple && result === sub;
    const newBal = economy.add(uid, win ? bet : -bet);
    if (!win && event.isGroup) {
      const tax = Math.max(1, Math.round(bet * 0.05));
      funds.add(event.threadID, tax);
    }

    pushHistory(event.threadID, { result: triple ? 'boba' : result, sum, dice });

    const label = { tai: 'TÀI', xiu: 'XỈU', 'bộ ba': 'BỘ BA (nhà cái ăn)' };
    const body =
      `🎲 Phiên #${round} | ${dice.map((d) => FACES[d]).join(' ')}  = ${sum} → ${label[result]}\n` +
      `Bạn chọn ${label[sub]}${isAllIn ? ' (ALL-IN 🔥)' : ''}: ${win ? `🎉 THẮNG +${u.money(bet)}` : `😢 THUA -${u.money(bet)}`}\n` +
      `💰 Tiền trong người: ${u.money(newBal)}`;

    const imgPath = u.cacheFile('png');
    try {
      createDiceImage(dice, imgPath, triple ? 'boba' : result);
      return await reply({ body, attachment: fs.createReadStream(imgPath) });
    } catch {
      return reply(body);
    } finally {
      setTimeout(() => u.safeUnlink(imgPath), 10_000).unref?.();
    }
  },
};
