"use strict";

// A developer reacting angrily to one of the bot's own messages deletes it.
const ANGRY = new Set(["😠", "😡", "🤬"]);

module.exports = {
  name: "reaction_delete",
  async handle({ api, event, botId, state }) {
    if (!event || event.type !== "message_reaction") return;
    if (!ANGRY.has(String(event.reaction || ""))) return;

    // In message_reaction events, senderID is the reactor and userID is
    // the author of the message receiving the reaction.
    const reactorId = String(event.senderID || "");
    const messageAuthorId = String(event.userID || "");

    if (!botId || messageAuthorId !== String(botId)) return;
    if (!state?.getAccess?.(reactorId)?.isDeveloper) return;

    try {
      await api.unsendMessage(String(event.messageID));
    } catch (e) {
      console.error("[حذف بالتفاعل]", e?.message || e);
    }
  },
};
