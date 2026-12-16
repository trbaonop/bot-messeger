// Tự động nạp mọi file lệnh trong src/commands
const fs = require('fs');
const path = require('path');

function loadCommands() {
  const dir = path.join(__dirname, '..', 'commands');
  const byName = new Map();
  const list = [];
  for (const file of fs.readdirSync(dir).filter((f) => f.endsWith('.js'))) {
    try {
      const cmd = require(path.join(dir, file));
      if (!cmd.name || typeof cmd.run !== 'function') {
        console.warn(`[loader] Bỏ qua ${file}: thiếu name hoặc run()`);
        continue;
      }
      list.push(cmd);
      for (const n of [cmd.name, ...(cmd.aliases || [])]) {
        const key = n.toLowerCase();
        if (byName.has(key)) console.warn(`[loader] Trùng tên lệnh "${key}" (${file})`);
        byName.set(key, cmd);
      }
    } catch (e) {
      console.error(`[loader] Lỗi nạp ${file}:`, e);
    }
  }
  return { byName, list };
}

module.exports = { loadCommands };
