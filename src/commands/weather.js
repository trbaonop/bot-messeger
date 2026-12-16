// Thời tiết dùng Open-Meteo: miễn phí, không cần API key
const u = require('../core/utils');

const CODES = {
  0: '☀️ Trời quang', 1: '🌤 Ít mây', 2: '⛅ Có mây', 3: '☁️ Nhiều mây',
  45: '🌫 Sương mù', 48: '🌫 Sương mù đóng băng',
  51: '🌦 Mưa phùn nhẹ', 53: '🌦 Mưa phùn', 55: '🌦 Mưa phùn dày',
  56: '🌧 Mưa phùn băng', 57: '🌧 Mưa phùn băng',
  61: '🌧 Mưa nhẹ', 63: '🌧 Mưa vừa', 65: '🌧 Mưa to',
  66: '🌧 Mưa băng', 67: '🌧 Mưa băng to',
  71: '🌨 Tuyết nhẹ', 73: '🌨 Tuyết', 75: '❄️ Tuyết dày', 77: '🌨 Hạt tuyết',
  80: '🌦 Mưa rào nhẹ', 81: '🌧 Mưa rào', 82: '⛈ Mưa rào rất to',
  85: '🌨 Mưa tuyết', 86: '🌨 Mưa tuyết to',
  95: '⛈ Dông', 96: '⛈ Dông kèm mưa đá', 99: '⛈ Dông kèm mưa đá to',
};

async function geocode(name) {
  for (const q of [name, u.stripVN(name)]) {
    const url = `https://geocoding-api.open-meteo.com/v1/search?count=1&language=vi&name=${encodeURIComponent(q)}`;
    const j = await u.getJSON(url);
    if (j.results?.length) return j.results[0];
  }
  return null;
}

module.exports = {
  name: 'weather',
  aliases: ['thoitiet'],
  category: 'Tiện ích',
  description: 'Xem thời tiết hiện tại của một địa điểm',
  usage: 'weather <địa điểm>  (vd: /weather Hà Nội)',
  cooldown: 5,

  async run({ args, reply }) {
    const place = args.join(' ');
    if (!place) return reply('📍 Nhập địa điểm, ví dụ: /weather Hà Nội');

    const loc = await geocode(place);
    if (!loc) return reply(`❓ Không tìm thấy địa điểm "${place}".`);

    const url =
      `https://api.open-meteo.com/v1/forecast?latitude=${loc.latitude}&longitude=${loc.longitude}` +
      `&current=temperature_2m,relative_humidity_2m,apparent_temperature,weather_code,wind_speed_10m` +
      `&daily=temperature_2m_max,temperature_2m_min,precipitation_probability_max&forecast_days=1&timezone=auto`;
    const w = await u.getJSON(url);
    const c = w.current, d = w.daily;

    return reply(
      `🌍 ${[loc.name, loc.admin1, loc.country].filter(Boolean).join(', ')}\n` +
      `${CODES[c.weather_code] || 'Không rõ'}\n` +
      `🌡 Nhiệt độ: ${c.temperature_2m}°C (cảm giác ${c.apparent_temperature}°C)\n` +
      `📊 Hôm nay: ${d.temperature_2m_min[0]}°C – ${d.temperature_2m_max[0]}°C\n` +
      `💧 Độ ẩm: ${c.relative_humidity_2m}% | ☔ Khả năng mưa: ${d.precipitation_probability_max[0] ?? '?'}%\n` +
      `💨 Gió: ${c.wind_speed_10m} km/h`
    );
  },
};
