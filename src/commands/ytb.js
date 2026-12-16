// Tải video YouTube (và hầu hết các trang khác) bằng yt-dlp
const fs = require('fs');
const path = require('path');
const { execFile } = require('child_process');
const u = require('../core/utils');
const config = require('../../config.json');

function runYtdlp(args) {
  return new Promise((resolve, reject) => {
    execFile(config.download.ytdlpPath, args, { timeout: 180_000, maxBuffer: 10 * 1024 * 1024, windowsHide: true },
      (err, stdout, stderr) => (err ? reject(Object.assign(err, { stderr })) : resolve(stdout)));
  });
}

module.exports = {
  name: 'ytb',
  aliases: ['yt', 'youtube', 'down'],
  category: 'Tải về',
  description: 'Tải video/âm thanh từ YouTube, Facebook, Instagram... (cần cài yt-dlp)',
  usage: 'ytb [mp3] <link>',
  cooldown: 15,

  async run({ api, event, args, reply }) {
    const audio = args[0]?.toLowerCase() === 'mp3';
    const url = args.find((a) => /^https?:\/\//i.test(a));
    if (!url) return reply('📺 Ví dụ: /ytb https://youtu.be/xxxx  |  /ytb mp3 https://youtu.be/xxxx');

    const max = config.download.maxUploadMB;
    const base = path.join(u.CACHE_DIR, `yt_${Date.now()}`);
    const format = audio
      ? `ba[ext=m4a][filesize<?${max}M]/ba[filesize<?${max}M]`
      : `b[ext=mp4][filesize<?${max}M]/b[filesize<?${max}M]`;

    await reply(`⏳ Đang tải ${audio ? 'âm thanh' : 'video'}...`);
    let out;
    try {
      out = await runYtdlp([
        '--no-playlist', '--no-warnings', '-f', format, '--max-filesize', `${max}M`,
        '-o', `${base}.%(ext)s`, '--print', 'after_move:%(title)s\t%(filepath)s', url,
      ]);
    } catch (e) {
      if (e.code === 'ENOENT') return reply('❌ Chưa cài yt-dlp. Chạy: pip install yt-dlp  (hoặc winget install yt-dlp) rồi thử lại.');
      return reply(`❌ Tải thất bại: ${(e.stderr || e.message).split('\n').filter(Boolean).pop()}`);
    }

    const line = out.trim().split('\n').filter(Boolean).pop() || '';
    const [title, file] = line.split('\t');
    if (!file || !fs.existsSync(file)) return reply(`❌ Không tải được (có thể file lớn hơn ${max}MB).`);
    try {
      await u.reply(api, event, { body: `${audio ? '🎧' : '🎬'} ${title}`, attachment: fs.createReadStream(file) });
    } finally {
      u.safeUnlink(file);
    }
  },
};
