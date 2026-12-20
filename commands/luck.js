"use strict";

const ITEMS = [
  "حظك اليوم: فرصة جميلة تنتظرك، لا تتردد في المحاولة ✨",
  "حظك اليوم: يوم مناسب لترتيب أفكارك والبدء من جديد 🌟",
  "حظك اليوم: ابتسامة صغيرة قد تفتح لك باباً كبيراً 🍀"
];
module.exports = {
  name: "حظ",
  aliases: ["حظي","luck"],
  description: "رسالة حظ",
  adminOnly: false,
  async execute({ api, event }) {
    const item = ITEMS[Math.floor(Math.random() * ITEMS.length)];
    return api.sendMessage("🎭 VOLT | حظ\n━━━━━━━━━━━━━━━━━━\n" + item, event.threadID, undefined, event.messageID);
  }
};
