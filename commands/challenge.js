"use strict";

const ITEMS = [
  "اكتب اسمك بيدك غير المعتادة!",
  "اذكر 5 أشياء لونها أزرق خلال 10 ثوانٍ.",
  "اكتب جملة كاملة من دون استخدام حرف الألف."
];
module.exports = {
  name: "تحدي",
  aliases: ["تحدي","challenge"],
  description: "تحدٍ لطيف",
  adminOnly: false,
  async execute({ api, event }) {
    const item = ITEMS[Math.floor(Math.random() * ITEMS.length)];
    return api.sendMessage("🎭 VOLT | تحدي\n━━━━━━━━━━━━━━━━━━\n" + item, event.threadID, undefined, event.messageID);
  }
};
