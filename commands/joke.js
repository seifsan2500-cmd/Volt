"use strict";

const ITEMS = [
  "مرة واحد بخيل فتح الثلاجة بسرعة حتى لا يهرب الهواء البارد 😂",
  "واحد نام متأخر… صحى لقى النوم زعلان منه 😅",
  "مدرس سأل طالب: لماذا القلب يدق؟ قال: لأنه ما عنده يدين 😂"
];
module.exports = {
  name: "نكتة",
  aliases: ["نكت","joke"],
  description: "نكتة خفيفة",
  adminOnly: false,
  async execute({ api, event }) {
    const item = ITEMS[Math.floor(Math.random() * ITEMS.length)];
    return api.sendMessage("🎭 VOLT | نكتة\n━━━━━━━━━━━━━━━━━━\n" + item, event.threadID, undefined, event.messageID);
  }
};
