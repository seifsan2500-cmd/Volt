"use strict";

// صامت تفعيل / صامت ايقاف — in every group the bot runs commands without confirmation replies.
module.exports = {
  name: "صامت",
  aliases: ["silent", "samet"],
  description: "وضع صامت: تنفيذ الأوامر بدون رسائل تأكيد",
  allowWithoutPrefix: true,
  developerOnly: true,
  async execute({ api, event, args, state }) {
    const sub = String(args[0] || "").toLowerCase();
    const on = ["تفعيل", "on", "تشغيل"].includes(sub);
    const off = ["ايقاف", "إيقاف", "off", "تعطيل"].includes(sub);
    const data = state.loadData();
    if (on || off) {
      data.silentMode = on;
      state.saveData(data);
      // the status reply itself is the only message sent while switching
      return api.sendMessage(on ? "🤫 الوضع الصامت مفعّل في كل المجموعات." : "🔊 تم إيقاف الوضع الصامت.", event.threadID, event.messageID);
    }
    return api.sendMessage(`الوضع الصامت: ${data.silentMode ? "مفعّل" : "متوقف"}\nصامت تفعيل — صامت ايقاف`, event.threadID, event.messageID);
  },
};
