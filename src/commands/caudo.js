const u = require('../core/utils');
const economy = require('../core/economy');

// Thêm câu đố tùy ý: q = câu hỏi, a = các đáp án chấp nhận, hint = gợi ý
const RIDDLES = [
  { q: 'Con gì đầu dê mình ốc?', a: ['con dốc', 'dốc'], hint: 'Ghép chữ "dê" và "ốc"' },
  { q: 'Cái gì càng kéo càng ngắn?', a: ['điếu thuốc', 'thuốc lá', 'thuốc'], hint: 'Người nghiện hay dùng' },
  { q: 'Cái gì có cổ nhưng không có miệng?', a: ['cái áo', 'áo'], hint: 'Bạn đang mặc nó' },
  { q: 'Cái gì luôn đi tới mà không bao giờ tới?', a: ['ngày mai'], hint: 'Liên quan đến thời gian' },
  { q: 'Cái gì có răng mà không cắn?', a: ['cái lược', 'lược'], hint: 'Dùng cho tóc' },
  { q: 'Một đàn chim đậu trên cành, người thợ săn bắn cái "rằm". Hỏi chết mấy con?', a: ['15', 'mười lăm'], hint: 'Rằm là ngày bao nhiêu âm lịch?' },
  { q: 'Cái gì của bạn nhưng người khác dùng nhiều hơn bạn?', a: ['tên', 'cái tên', 'tên của mình'], hint: 'Người ta gọi bạn bằng nó' },
  { q: 'Cái gì càng lau càng ướt?', a: ['khăn', 'cái khăn', 'khăn lau'], hint: 'Dùng sau khi tắm' },
  { q: 'Tháng nào trong năm có 28 ngày?', a: ['tất cả', 'tháng nào cũng có', 'cả 12 tháng', '12 tháng'], hint: 'Đừng nghĩ chỉ có tháng 2' },
  { q: 'Cái gì bị phá vỡ ngay khi bạn gọi tên nó?', a: ['im lặng', 'sự im lặng'], hint: 'Suỵt...' },
  { q: 'Cái gì có chân mà không biết đi?', a: ['cái bàn', 'bàn', 'cái ghế', 'ghế', 'giường'], hint: 'Đồ nội thất' },
  { q: 'Bệnh gì bác sĩ cũng bó tay?', a: ['gãy tay'], hint: 'Bó bột' },
  { q: 'Con gì đập thì sống, không đập thì chết?', a: ['tim', 'con tim', 'trái tim'], hint: 'Nằm trong lồng ngực' },
  { q: 'Cái gì mang được cả khúc gỗ lớn nhưng không mang nổi một hòn sỏi?', a: ['sông', 'dòng sông', 'nước', 'biển'], hint: 'Gỗ nổi, sỏi chìm' },
  { q: 'Cái gì đen khi mua, đỏ khi dùng và xám khi vứt đi?', a: ['than', 'cục than', 'than củi'], hint: 'Dùng để nướng' },
];

const TIME = 90 * 1000;
const PRIZE = 300;
const games = new Map(); // threadID -> { riddle, timer }

const matches = (text, answers) => {
  const t = ` ${u.normalize(text)} `;
  return answers.some((a) => t.includes(` ${u.normalize(a)} `));
};

module.exports = {
  name: 'caudo',
  aliases: ['riddle', 'do'],
  category: 'Giải trí',
  description: 'Câu đố mẹo, trả lời đúng trong 90 giây được thưởng tiền ảo',
  usage: 'caudo  |  caudo goiy  |  caudo bo',
  cooldown: 3,

  async run({ api, event, args, reply }) {
    const tid = event.threadID;
    const sub = u.stripVN((args[0] || '').toLowerCase());
    const g = games.get(tid);

    if (sub === 'goiy' || sub === 'hint') return reply(g ? `💡 Gợi ý: ${g.riddle.hint}` : 'Chưa có câu đố nào.');
    if (sub === 'bo' || sub === 'skip') {
      if (!g) return reply('Chưa có câu đố nào.');
      clearTimeout(g.timer);
      games.delete(tid);
      return reply(`🏳️ Đáp án: ${g.riddle.a[0]}`);
    }
    if (g) return reply(`❓ ${g.riddle.q}\n(Gõ /caudo goiy để xem gợi ý)`);

    const riddle = u.pick(RIDDLES);
    const game = { riddle };
    game.timer = setTimeout(() => {
      if (games.get(tid) === game) {
        games.delete(tid);
        u.send(api, `⌛ Hết giờ! Đáp án là: ${riddle.a[0]}`, tid).catch(() => {});
      }
    }, TIME);
    games.set(tid, game);
    return reply(`🧩 Câu đố:\n${riddle.q}\n\n⏱ 90 giây | Thưởng ${u.money(PRIZE)} | /caudo goiy để xem gợi ý`);
  },

  async onChat({ api, event, body, reply }) {
    const g = games.get(event.threadID);
    if (!g || !matches(body, g.riddle.a)) return false;
    clearTimeout(g.timer);
    games.delete(event.threadID);
    economy.add(event.senderID, PRIZE);
    const name = await u.getName(api, event.senderID);
    await reply({ body: `🎉 ${name} trả lời đúng: ${g.riddle.a[0]}! +${u.money(PRIZE)}`, mentions: [{ tag: name, id: event.senderID }] });
    return true;
  },
};
