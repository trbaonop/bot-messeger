// Dịch thuật qua Google Translate (endpoint công khai, không cần key)
const u = require('../core/utils');

async function translate(text, target) {
  const url = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=auto&dt=t&tl=${encodeURIComponent(target)}&q=${encodeURIComponent(text)}`;
  const j = await u.getJSON(url);
  return { text: (j[0] || []).map((s) => s[0]).join(''), from: j[2] };
}

module.exports = {
  name: 'dich',
  aliases: ['translate', 'trans'],
  category: 'Tiện ích',
  description: 'Dịch văn bản (mặc định sang tiếng Việt; tiếng Việt thì dịch sang tiếng Anh)',
  usage: 'dich [mã ngôn ngữ] <văn bản>  hoặc reply tin nhắn: /dich [en|ja|ko|zh...]',
  cooldown: 3,

  async run({ event, args, reply }) {
    let target = null;
    if (args[0] && /^[a-z]{2}(-[A-Za-z]{2,4})?$/.test(args[0]) && (args.length > 1 || event.messageReply)) {
      target = args.shift();
    }
    const text = args.join(' ') || event.messageReply?.body;
    if (!text) return reply('🌐 Ví dụ: /dich hello world  |  /dich ja xin chào  |  reply một tin nhắn rồi gõ /dich');

    let r = await translate(text, target || 'vi');
    if (!target && r.from === 'vi') r = await translate(text, (target = 'en'));
    return reply(`🌐 [${r.from} → ${target || 'vi'}]\n${r.text}`);
  },
};
