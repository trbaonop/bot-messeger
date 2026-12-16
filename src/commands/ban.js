const { sellAll } = require('./shop');

module.exports = {
  name: 'ban',
  aliases: ['sell'],
  category: 'Giải trí',
  description: 'Bán toàn bộ quặng và cá trong túi lấy tiền vào ví',
  usage: 'ban',
  cooldown: 3,

  async run({ event, reply }) {
    return reply(sellAll(String(event.senderID)));
  },
};
