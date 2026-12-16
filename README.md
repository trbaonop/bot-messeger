# 🤖 Bot nhóm Messenger (Node.js)

Bot chạy trên **tài khoản Facebook cá nhân** (dùng thư viện không chính thức `@dongdev/fca-unofficial`) để hoạt động được trong nhóm chat.

> ⚠️ **Cảnh báo:** Cách này vi phạm điều khoản của Facebook. **Chỉ dùng nick phụ**, đừng dùng nick chính. Nick có thể bị checkpoint/khóa bất cứ lúc nào.

## Tính năng

| Nhóm | Lệnh |
|---|---|
| Hệ thống | `/help [lệnh]`, `/info [@tag]` |
| Tiện ích | `/weather Hà Nội`, `/wiki <từ khóa>`, `/dich [en] <văn bản>`, `/nhac 10p <việc>`, `/check [@tag\|top]` |
| Giải trí (tiền ảo) | `/doanso`, `/taixiu tài 500`, `/noitu [từ]`, `/caudo`, `/money [top]`, `/daily` |
| Tải về | `/tiktok <link>`, `/ytb [mp3] <link>` |
| Quản lý (QTV nhóm) | `/kick @tag`, `/caidat`, `/tucam add/del/list` |
| Tự động | Chào thành viên mới, báo khi có người rời/bị kick, chống spam, lọc từ cấm, đếm tin nhắn |

## Cài đặt

### 1. Cài thư viện
```bash
npm install
```
Muốn dùng lệnh `/ytb` thì cài thêm **yt-dlp**:
```bash
pip install yt-dlp
```

### 2. Lấy appstate (cookie đăng nhập nick bot)
1. Mở trình duyệt (nên dùng cửa sổ/profile riêng), đăng nhập **nick phụ** vào facebook.com.
2. Cài tiện ích **C3C FbState** (hoặc *Cookie-Editor*) rồi xuất cookie dạng JSON.
3. Lưu nội dung vào file `appstate.json` ở thư mục gốc project.
4. **Không đăng xuất** trên trình duyệt đó (đăng xuất sẽ làm cookie hết hạn). Chỉ cần đóng tab.

> 🔒 `appstate.json` = quyền truy cập nick của bạn. Không gửi file này cho ai và không đưa lên GitHub (đã có trong `.gitignore`).

### 3. Sửa `config.json`
- `admins`: UID Facebook **nick chính của bạn** (lấy ở trang cá nhân hoặc gõ `/info` khi reply chính mình).
- `prefix`, `botName`, danh sách từ cấm, giới hạn chống spam, v.v.

### 4. Chạy bot
```bash
npm start
```
Thêm nick bot vào nhóm và **cho nó làm quản trị viên** (cần để kick/chống spam).

### Chạy thử không cần Facebook
```bash
npm test
```
Lệnh này dùng API giả lập để kiểm tra toàn bộ logic.

## Cấu trúc

```
index.js              # Đăng nhập & lắng nghe tin nhắn
config.json           # Cấu hình
src/core/             # Lõi: handler, lưu dữ liệu, chống spam, sự kiện, nhắc lịch...
src/commands/         # Mỗi file là một lệnh (tự động nạp)
data/                 # Dữ liệu JSON (đếm tin, tiền ảo, cài đặt nhóm, lời nhắc)
scripts/test-offline.js
```

## Thêm lệnh mới

Tạo file `src/commands/ten-lenh.js`:
```js
module.exports = {
  name: 'hello',
  aliases: ['hi'],
  category: 'Giải trí',
  description: 'Chào hỏi',
  usage: 'hello',
  permission: 0,     // 0 mọi người, 1 QTV nhóm, 2 admin bot
  cooldown: 3,       // giây
  async run({ api, event, args, reply }) {
    return reply('Xin chào! 👋');
  },
  // (tùy chọn) xử lý mọi tin nhắn không phải lệnh, trả về true nếu đã xử lý
  async onChat({ event, body, reply }) { return false; },
};
```
Khởi động lại bot là lệnh tự được nạp.

## Gắn AI sau này
Tạo `src/commands/ai.js` theo mẫu trên, trong `run()` gọi API Gemini/ChatGPT với `args.join(' ')` rồi `reply(kết quả)`. Muốn bot tự trả lời khi được tag thì dùng `onChat` và kiểm tra `event.mentions[ctx.botID]`.

## Giảm nguy cơ bị khóa nick
- Dùng nick phụ đã "nuôi" một thời gian, có ảnh đại diện, bạn bè.
- Không để bot gửi quá nhiều tin liên tục; không thêm bot vào quá nhiều nhóm.
- Chạy bot trên cùng mạng/IP với nơi bạn lấy cookie.
- Khi bị lỗi đăng nhập: vào nick bằng trình duyệt, giải checkpoint, lấy lại `appstate.json`.

## Lỗi thường gặp
| Lỗi | Cách xử lý |
|---|---|
| `Không tìm thấy appstate.json` | Làm lại bước 2 |
| `Đăng nhập thất bại` | Cookie hết hạn/checkpoint, hãy lấy lại appstate |
| Bot không kick được | Cho nick bot làm quản trị viên nhóm |
| `/ytb` báo chưa cài yt-dlp | `pip install yt-dlp` |
| Thư viện fca lỗi sau khi Facebook cập nhật | `npm update`, hoặc đổi `fcaPackage` trong config sang bản fork khác (vd `ws3-fca`) |
