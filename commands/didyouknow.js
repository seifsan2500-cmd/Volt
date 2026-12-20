"use strict";

const ITEMS = [
  "هل تعلم أن الزرافة لا تملك أحبالاً صوتية بالطريقة المعتادة؟",
  "هل تعلم أن بعض أنواع السلاحف تستطيع التنفس جزئياً عبر المذرق؟",
  "هل تعلم أن يوم كوكب الزهرة أطول من سنته؟"
];
module.exports = {
  name: "هلتعلم",
  aliases: ["هل_تعلم","معلومة"],
  description: "هل تعلم؟",
  adminOnly: false,
  async execute({ api, event }) {
    const item = ITEMS[Math.floor(Math.random() * ITEMS.length)];
    return api.sendMessage("🎭 VOLT | هلتعلم\n━━━━━━━━━━━━━━━━━━\n" + item, event.threadID, undefined, event.messageID);
  }
};
