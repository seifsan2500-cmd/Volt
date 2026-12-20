"use strict";

const ITEMS = [
  "لا تؤجل عمل اليوم إلى الغد، فقد يأتي الغد ومعه أعمال أخرى.",
  "الكلمة الطيبة لا تكلف شيئاً، لكنها قد تغيّر يوماً كاملاً.",
  "من عرف قيمة وقته، عرف قيمة حياته."
];
module.exports = {
  name: "حكمة",
  aliases: ["حكم","wisdom"],
  description: "حكمة عشوائية",
  adminOnly: false,
  async execute({ api, event }) {
    const item = ITEMS[Math.floor(Math.random() * ITEMS.length)];
    return api.sendMessage("🎭 VOLT | حكمة\n━━━━━━━━━━━━━━━━━━\n" + item, event.threadID, undefined, event.messageID);
  }
};
