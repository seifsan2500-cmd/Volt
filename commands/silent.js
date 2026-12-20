"use strict";

module.exports = {
  name: "صامت",
  aliases: ["silent", "samet"],
  description: "وضع صامت لأوامر الكنيات",
  developerOnly: true,
  allowWithoutPrefix: true,
  async execute({ api, event, args, state, config }) {
    const senderID = String(event.senderID || "");
    const access = typeof state?.getAccess === "function" ? state.getAccess(senderID) : {};
    const configuredDeveloper = (Array.isArray(config?.developers) ? config.developers : []).map(String).includes(senderID);
    if (access.isDeveloper !== true && !configuredDeveloper) {
      return api.sendMessage("هذا الأمر للمطوّر فقط.", event.threadID, event.messageID);
    }

    const sub = String(args[0] || "").trim().toLowerCase();
    const on = ["تفعيل", "on", "تشغيل"].includes(sub);
    const off = ["ايقاف", "إيقاف", "off", "تعطيل"].includes(sub);
    const data = state.loadData() || {};
    if (on || off) {
      data.silentMode = on;
      state.saveData(data);
      return api.sendMessage(on ? "🤫 الوضع الصامت لأوامر الكنيات مفعّل." : "🔊 تم إيقاف الوضع الصامت.", event.threadID, event.messageID);
    }
    return api.sendMessage(
      "الوضع الصامت: " + (data.silentMode ? "مفعّل" : "متوقف") +
      "\nاستخدم: صامت تفعيل أو صامت ايقاف",
      event.threadID,
      event.messageID
    );
  },
};
