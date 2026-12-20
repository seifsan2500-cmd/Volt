"use strict";

const ITEMS = [
  "إذا غامرتَ في شرفٍ مرومِ فلا تقنعْ بما دونَ النجومِ",
  "ومن يجعلِ المعروفَ من دونِ عرضِه يفرْهُ ومن لا يتقِ الشتمَ يُشتمِ",
  "على قدرِ أهلِ العزمِ تأتي العزائمُ وتأتي على قدرِ الكرامِ المكارمُ"
];
module.exports = {
  name: "شعر",
  aliases: ["بيت_شعر","poem"],
  description: "بيت شعر",
  adminOnly: false,
  async execute({ api, event }) {
    const item = ITEMS[Math.floor(Math.random() * ITEMS.length)];
    return api.sendMessage("🎭 VOLT | شعر\n━━━━━━━━━━━━━━━━━━\n" + item, event.threadID, undefined, event.messageID);
  }
};
