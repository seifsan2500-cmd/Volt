"use strict";

module.exports = {
  name: "info",
  aliases: ["معلومات"],
  description: "عرض معلومات البوت والمحادثة",
  adminOnly: false,
  async execute({ api, event, config, botId, args }) {
    const extra = args.length ? `\nوسائط: ${args.join(" ")}` : "";
    await api.sendMessage(
      `البوت: ${config.botName}\nID البوت: ${botId}\nالمحادثة: ${event.threadID}${extra}`,
      event.threadID,
      undefined,
      event.messageID
    );
  },
};
