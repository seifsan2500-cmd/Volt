"use strict";

// A developer reacting with 😠 to one of the bot's own messages deletes it.
const ANGRY = new Set(["😠", "😡", "🤬"]);

module.exports = {
  name: "reaction_delete",
  async handle({ api, event, botId, state }) {
    if (!event || event.type !== "message_reaction") return;
    if (!ANGRY.has(String(event.reaction || ""))) return;
    if (!botId || String(event.senderID) !== String(botId)) return; // only the bot's own messages
    if (!state.getAccess(String(event.userID)).isDeveloper) return;
    try { await api.unsendMessage(String(event.messageID)); }
    catch (e) { console.error("[حذف بالتفاعل]", e?.message || e); }
  },
};
