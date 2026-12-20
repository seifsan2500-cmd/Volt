"use strict";

module.exports = {
  name: "اوامر",
  aliases: ["أوامر", "commands", "cmds", "اوامر فولت"],
  description: "عرض جميع أوامر Volt",
  allowWithoutPrefix: true,
  async execute({ api, event, state }) {
    const names = [...new Set((state.builtInNames || []).map(String))]
      .filter(Boolean)
      .sort((a, b) => a.localeCompare(b, "ar"));
    const lines = [];
    for (let i = 0; i < names.length; i += 5) {
      lines.push(names.slice(i, i + 5).map(name => "♕ " + name).join(" | "));
    }
    const body = [
      "♕ VOLT — قائمة الأوامر",
      "━━━━━━━━━━━━━━━━━━",
      lines.join("\n"),
      "",
      "عدد الأوامر: " + names.length
    ].join("\n");
    return api.sendMessage(body, event.threadID, event.messageID);
  },
};
