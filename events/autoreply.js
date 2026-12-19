"use strict";

module.exports = {
  name: "autoreply",
  async handle({ api, event, botId, state }) {
    if (!event || (event.type !== "message" && event.type !== "message_reply")) return;
    if (String(event.senderID) === String(botId)) return;
    const ar = (state.loadData() || {}).autoreply;
    if (!ar || !ar.texts?.length || !ar.threads?.[String(event.threadID)]) return;
    const text = ar.texts[Math.floor(Math.random() * ar.texts.length)];
    await api.sendMessage(text, String(event.threadID), event.messageID);
  },
};
