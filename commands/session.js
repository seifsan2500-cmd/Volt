"use strict";

const os = require("os");

function fmt(sec) {
  sec = Math.max(0, Math.floor(sec));
  return `${Math.floor(sec / 86400)}ي ${Math.floor((sec % 86400) / 3600)}س ${Math.floor((sec % 3600) / 60)}د ${sec % 60}ث`;
}

module.exports = {
  name: "session",
  aliases: ["جلسة"],
  description: "معلومات الجلسة الحالية وأبتايم البوت",
  async execute({ api, event, botId, config, state }) {
    const lines = [
      `⚡ ${config.botName || "VOLT"} — الجلسة`,
      `• الاسم: ${state.sessionName}`,
      `• ID الحساب: ${botId}`,
      `• أبتايم البوت: ${fmt((Date.now() - state.startTime) / 1000)}`,
      `• الرام: ${(process.memoryUsage().rss / 1048576).toFixed(1)} MB / ${(os.totalmem() / 1048576).toFixed(0)} MB`,
    ];
    return api.sendMessage(lines.join("\n"), event.threadID, event.messageID);
  },
};
