// Tải video/ảnh TikTok không logo qua tikwm.com
const fs = require('fs');
const u = require('../core/utils');
const config = require('../../config.json');

const TT_RE = /https?:\/\/(?:[a-z]+\.)?tiktok\.com\/[^\s]+/i;
const abs = (url) => (url?.startsWith('/') ? 'https://www.tikwm.com' + url : url);

async function fetchInfo(url) {
  const j = await u.getJSON('https://www.tikwm.com/api/', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ url, hd: '1' }),
  });
  if (j.code !== 0 || !j.data) throw new Error(j.msg || 'Không lấy được video TikTok');
  return j.data;
}

async function sendTikTok(api, event, url) {
  const max = config.download.maxUploadMB * 1048576;
  const d = await fetchInfo(url);
  const caption =
    `🎬 ${d.title || '(không có mô tả)'}\n👤 ${d.author?.nickname || '?'}\n` +
    `❤️ ${d.digg_count ?? 0} | 💬 ${d.comment_count ?? 0} | 👁 ${d.play_count ?? 0}`;
  const files = [];
  try {
    if (d.images?.length) {
      for (const img of d.images.slice(0, 10)) files.push(await u.downloadFile(abs(img), u.cacheFile('jpg'), max));
    } else {
      const useHD = d.hdplay && (!d.hd_size || d.hd_size <= max);
      files.push(await u.downloadFile(abs(useHD ? d.hdplay : d.play), u.cacheFile('mp4'), max));
    }
    await u.reply(api, event, { body: caption, attachment: files.map((f) => fs.createReadStream(f)) });
  } finally {
    u.safeUnlink(files);
  }
}

module.exports = {
  name: 'tiktok',
  aliases: ['tt', 'tik'],
  category: 'Tải về',
  description: 'Tải video/ảnh TikTok không logo',
  usage: 'tiktok <link>',
  cooldown: 10,

  async run({ api, event, args, reply }) {
    const url = args.find((a) => TT_RE.test(a));
    if (!url) return reply('🎵 Ví dụ: /tiktok https://vt.tiktok.com/xxxx');
    await reply('⏳ Đang tải TikTok...');
    await sendTikTok(api, event, url);
  },

  // Tự tải khi có người gửi link TikTok (bật bằng download.autoTikTok trong config.json)
  async onChat({ api, event, body }) {
    if (!config.download.autoTikTok) return false;
    const m = body.match(TT_RE);
    if (!m) return false;
    await sendTikTok(api, event, m[0]).catch((e) => console.error('Tự tải TikTok lỗi:', e.message));
    return true;
  },
};
