"use strict";

const ALLOWED = new Set(["🇷🇸", "🪽", "💠", "😂", "🇩🇪"]);

module.exports = {
  name: "تفاعل",
  aliases: ["react", "reaction"],
  description: "إضافة تفاعل إلى رسالة بالرد عليها",
  async execute({ api, event, args }) {
    const emoji = String(args[0] || "").trim();
    const targetID = String(event.messageReply?.messageID || "");
    if (!ALLOWED.has(emoji)) {
      return api.sendMessage(
        "اختر تفاعلاً من القائمة: 🇷🇸 🪽 💠 😂 🇩🇪\nاستخدم الأمر بالرد على الرسالة المطلوبة.",
        event.threadID,
        undefined,
        event.messageID
      );
    }
    if (!targetID) {
      return api.sendMessage("يجب أن ترد على الرسالة التي تريد التفاعل معها.", event.threadID, undefined, event.messageID);
    }
    if (typeof api.setMessageReaction !== "function") {
      return api.sendMessage("مكتبة الاتصال الحالية لا تدعم إضافة التفاعلات.", event.threadID, undefined, event.messageID);
    }
    return new Promise((resolve) => {
      let settled = false;
      const done = (error) => {
        if (settled) return;
        settled = true;
        if (error) {
          api.sendMessage("تعذر إضافة التفاعل: " + (error.message || error), event.threadID, undefined, event.messageID);
        }
        resolve();
      };
      try {
        const result = api.setMessageReaction(emoji, targetID, done);
        if (result && typeof result.then === "function") result.then(() => done(), done);
        else if (api.setMessageReaction.length < 3) done();
      } catch (error) {
        done(error);
      }
    });
  }
};
