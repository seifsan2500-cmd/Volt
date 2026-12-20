"use strict";

const ITEMS = [
  "أسطورة الصمت 👑",
  "صانع البهجة ✨",
  "ملك الهدوء 🦁",
  "القائد الذهبي ⚡",
  "نجم المجموعة 🌟"
];
module.exports = {
  name: "لقب",
  aliases: ["لقبي","nickname"],
  description: "لقب عشوائي",
  adminOnly: false,
  async execute({ api, event }) {
    const item = ITEMS[Math.floor(Math.random() * ITEMS.length)];
    return api.sendMessage("🎭 VOLT | لقب\n━━━━━━━━━━━━━━━━━━\n" + item, event.threadID, undefined, event.messageID);
  }
};
