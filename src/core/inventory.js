// Quản lý trang bị (khoan, cần câu) và túi đồ (quặng, cá) của từng người
const db = require('./db');
const NAME = 'inventory';

const PICKAXES = [
  null,
  { level: 1, name: 'Khoan sắt', price: 300 },
  { level: 2, name: 'Khoan thép', price: 1200 },
  { level: 3, name: 'Khoan titan', price: 3500 },
  { level: 4, name: 'Khoan laser', price: 8000 },
];

const RODS = [
  null,
  { level: 1, name: 'Cần tre', price: 250 },
  { level: 2, name: 'Cần carbon', price: 1000 },
  { level: 3, name: 'Cần titan', price: 3000 },
  { level: 4, name: 'Cần máy siêu cấp', price: 7500 },
];

// weights: trọng số theo cấp [cấp 1, cấp 2, cấp 3, cấp 4]
const ORES = [
  { id: 'da',       name: '🪨 Đất đá',     price: 0,    weights: [28, 18, 10, 4] },
  { id: 'dong',     name: '🥉 Quặng đồng', price: 120,  weights: [40, 32, 22, 14] },
  { id: 'bac',      name: '🥈 Quặng bạc',  price: 260,  weights: [22, 30, 30, 24] },
  { id: 'vang',     name: '🥇 Vàng ròng',  price: 550,  weights: [8,  15, 26, 34] },
  { id: 'kimcuong', name: '💎 Kim cương',  price: 1200, weights: [2,  5,  12, 24] },
];

const FISHES = [
  { id: 'rac',    name: '🥾 Dép rách',        price: 0,    weights: [28, 18, 10, 4] },
  { id: 'caro',   name: '🐟 Cá rô đồng',      price: 100,  weights: [40, 30, 20, 12] },
  { id: 'cachep', name: '🐠 Cá chép vàng',    price: 240,  weights: [22, 28, 28, 22] },
  { id: 'cangu',  name: '🐡 Cá ngừ đại dương',price: 500,  weights: [8,  16, 24, 30] },
  { id: 'camap',  name: '🦈 Cá mập',          price: 1100, weights: [2,  6,  13, 22] },
  { id: 'cavoi',  name: '🐋 Cá voi xanh',     price: 2200, weights: [0,  2,  5,  10] },
];

const ALL_ITEMS = Object.fromEntries([...ORES, ...FISHES].filter((x) => x.price > 0).map((x) => [x.id, x]));

function get(uid) {
  uid = String(uid);
  const all = db.load(NAME);
  if (!all[uid]) {
    all[uid] = { pickaxe: 0, rod: 0, bag: {} };
    db.save(NAME);
  }
  all[uid].bag ??= {};
  return all[uid];
}

function setTool(uid, type, level) {
  const inv = get(uid);
  inv[type] = level;
  db.save(NAME);
  return inv;
}

function addItem(uid, itemId, qty = 1) {
  const inv = get(uid);
  inv.bag[itemId] = (inv.bag[itemId] || 0) + qty;
  db.save(NAME);
  return inv.bag[itemId];
}

function clearSellable(uid) {
  const inv = get(uid);
  let total = 0;
  const sold = [];
  for (const [id, count] of Object.entries(inv.bag)) {
    const item = ALL_ITEMS[id];
    if (!item || count <= 0) continue;
    total += item.price * count;
    sold.push({ item, count, money: item.price * count });
    delete inv.bag[id];
  }
  if (sold.length) db.save(NAME);
  return { total, sold };
}

function sellItem(uid, itemId, qty) {
  const inv = get(uid);
  const item = ALL_ITEMS[itemId];
  const have = inv.bag[itemId] || 0;
  if (!item || have <= 0) return null;
  const count = qty ? Math.min(have, qty) : have;
  inv.bag[itemId] -= count;
  if (inv.bag[itemId] <= 0) delete inv.bag[itemId];
  db.save(NAME);
  return { item, count, money: item.price * count };
}

function rollByLevel(pool, level) {
  const idx = Math.max(0, Math.min(3, level - 1));
  const total = pool.reduce((s, x) => s + (x.weights[idx] || 0), 0);
  let r = Math.random() * total;
  for (const item of pool) {
    const w = item.weights[idx] || 0;
    if (w > 0 && (r -= w) <= 0) return item;
  }
  return pool[0];
}

module.exports = {
  PICKAXES, RODS, ORES, FISHES, ALL_ITEMS,
  get, setTool, addItem, clearSellable, sellItem, rollByLevel,
};
