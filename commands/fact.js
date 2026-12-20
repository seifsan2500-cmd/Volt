"use strict";

const ITEMS = [
  "الأخطبوط لديه ثلاثة قلوب.",
  "العسل الطبيعي يمكن أن يبقى صالحاً لفترات طويلة جداً إذا خُزّن بشكل مناسب.",
  "بصمة لسان الإنسان تختلف من شخص لآخر."
];
module.exports = {
  name: "حقيقة",
  aliases: ["حقيقة","fact"],
  description: "حقيقة ممتعة",
  adminOnly: false,
  async execute({ api, event }) {
    const item = ITEMS[Math.floor(Math.random() * ITEMS.length)];
    return api.sendMessage("🎭 VOLT | حقيقة\n━━━━━━━━━━━━━━━━━━\n" + item, event.threadID, undefined, event.messageID);
  }
};
