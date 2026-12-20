"use strict";

const ITEMS = [
  "لو تقدر تسافر الآن لأي مكان، وين تروح؟",
  "ما المهارة التي تتمنى تتعلمها؟",
  "ما أجمل ذكرى عندك من الطفولة؟"
];
module.exports = {
  name: "سؤال",
  aliases: ["سؤال_اليوم","question"],
  description: "سؤال للنقاش",
  adminOnly: false,
  async execute({ api, event }) {
    const item = ITEMS[Math.floor(Math.random() * ITEMS.length)];
    return api.sendMessage("🎭 VOLT | سؤال\n━━━━━━━━━━━━━━━━━━\n" + item, event.threadID, undefined, event.messageID);
  }
};
