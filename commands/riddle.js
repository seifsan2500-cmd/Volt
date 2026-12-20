"use strict";

const ITEMS = [
  "ما الشيء الذي كلما أخذت منه كبر؟\nالحل: الحفرة.",
  "له أسنان ولا يعض، ما هو؟\nالحل: المشط.",
  "يمشي بلا أرجل ويبكي بلا عيون، ما هو؟\nالحل: السحاب."
];
module.exports = {
  name: "فزورة",
  aliases: ["لغز","riddle"],
  description: "فزورة مع الحل",
  adminOnly: false,
  async execute({ api, event }) {
    const item = ITEMS[Math.floor(Math.random() * ITEMS.length)];
    return api.sendMessage("🎭 VOLT | فزورة\n━━━━━━━━━━━━━━━━━━\n" + item, event.threadID, undefined, event.messageID);
  }
};
