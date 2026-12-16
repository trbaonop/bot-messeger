// Tra cứu Wikipedia (tiếng Việt mặc định, thêm "en" ở đầu để tra tiếng Anh)
const u = require('../core/utils');

module.exports = {
  name: 'wiki',
  aliases: ['tracuu'],
  category: 'Tiện ích',
  description: 'Tra cứu nhanh trên Wikipedia',
  usage: 'wiki [en] <từ khóa>  (vd: /wiki Hồ Chí Minh)',
  cooldown: 5,

  async run({ args, reply }) {
    let lang = 'vi';
    if (['en', 'vi'].includes(args[0]) && args.length > 1) lang = args.shift();
    const q = args.join(' ');
    if (!q) return reply('🔎 Nhập từ khóa, ví dụ: /wiki Vịnh Hạ Long');

    const base = `https://${lang}.wikipedia.org`;
    const s = await u.getJSON(`${base}/w/api.php?action=query&list=search&srlimit=1&format=json&srsearch=${encodeURIComponent(q)}`);
    const title = s.query?.search?.[0]?.title;
    if (!title) return reply(`❓ Không tìm thấy kết quả cho "${q}".`);

    const p = await u.getJSON(`${base}/api/rest_v1/page/summary/${encodeURIComponent(title.replace(/ /g, '_'))}`);
    let text = p.extract || '(Không có tóm tắt)';
    if (text.length > 1500) text = text.slice(0, 1500) + '…';
    return reply(`📚 ${p.title}\n\n${text}\n\n🔗 ${p.content_urls?.desktop?.page || base}`);
  },
};
