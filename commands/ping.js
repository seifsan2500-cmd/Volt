"use strict";

module.exports = {
  name: "ping",
  aliases: ["p", "بنج"],
  description: "فحص سرعة استجابة البوت",
  adminOnly: false,
  async execute({ api, event }) {
    const start = Date.now();
    await api.sendMessage(
      `⚡ Volt شغال (${Date.now() - start}ms)`,
      event.threadID,
      undefined,
      event.messageID
    );
  },
};
