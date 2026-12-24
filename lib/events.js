"use strict";

// fca-prime reports group changes as { type: "unknown", raw }. Turn the ones the
// bot cares about into classic FCA "log:*" events and fill in reply sender data.
function threadOf(raw) {
  const key = raw?.messageMetadata?.threadKey || raw?.threadKey || {};
  return String(key.threadFbId || key.otherUserFbId || raw?.threadID || "");
}

function normalizeEvent(event) {
  if (!event || typeof event !== "object") return event;

  if (event.type === "message_reply" && event.raw) {
    const rep = event.raw.repliedToMessage || event.raw.messageReply || null;
    const reply = { ...(event.messageReply || {}) };
    if (rep) {
      const meta = rep.messageMetadata || {};
      reply.senderID = String(meta.actorFbId || rep.senderID || rep.senderFbId || reply.senderID || "");
      reply.body = String(rep.body ?? reply.body ?? "");
      reply.attachments = Array.isArray(rep.attachments) ? rep.attachments : [];
      reply.threadID = event.threadID;
    }
    event.messageReply = reply;
    return event;
  }

  if (event.type !== "unknown" || !event.raw) return event;
  const raw = event.raw;
  const cls = String(raw.class || raw.deltaClass || raw.type || "");
  const meta = raw.messageMetadata || raw.message?.messageMetadata || {};
  const threadID = threadOf(raw);
  const base = {
    type: "event",
    threadID,
    author: String(meta.actorFbId || raw.senderID || raw.author || ""),
    senderID: String(meta.actorFbId || raw.senderID || raw.author || ""),
    timestamp: Number(meta.timestamp || raw.timestamp || Date.now()),
    isGroup: Boolean(meta.threadKey?.threadFbId || raw.isGroup || /^\d{16,}$/.test(threadID)),
    raw,
  };
  if (!base.threadID) return event;

  const nestedMessage = raw.message && typeof raw.message === "object" ? raw.message : {};
  const bodyValue = raw.body ?? nestedMessage.body ?? raw.text ?? raw.messageText;
  const looksLikeMessage = /newmessage|messagenotification/i.test(cls) ||
    (meta.messageId && (bodyValue != null || nestedMessage.attachments || raw.attachments));
  if (looksLikeMessage) {
    const messageID = meta.messageId || raw.messageID || raw.messageId || nestedMessage.messageID || nestedMessage.messageId || "";
    return {
      ...base,
      type: "message",
      body: String(bodyValue ?? ""),
      messageID: String(messageID),
      attachments: Array.isArray(raw.attachments) ? raw.attachments : Array.isArray(nestedMessage.attachments) ? nestedMessage.attachments : [],
      isGroup: Boolean(meta.threadKey?.threadFbId || raw.isGroup || /^\d{16,}$/.test(threadID)),
    };
  }

  if (cls === "ParticipantsAddedToGroup") {
    return { ...base, logMessageType: "log:subscribe", logMessageData: {
      addedParticipants: (raw.addedParticipants || []).map((p) => ({ userFbId: String(p.userFbId || p.userId || p.id || "") })),
    } };
  }
  if (cls === "ParticipantLeftGroup") {
    return { ...base, logMessageType: "log:unsubscribe", logMessageData: {
      leftParticipantFbId: String(raw.leftParticipantFbId || raw.userFbId || ""),
    } };
  }
  if (/thread.?name/i.test(cls) || /thread.?name/i.test(String(raw.logMessageType || ""))) {
    const changedName = raw.name ?? raw.threadName ?? raw.logMessageData?.name ?? nestedMessage.name ?? "";
    return { ...base, logMessageType: "log:thread-name", logMessageData: { name: String(changedName) } };
  }
  return event;
}

module.exports = { normalizeEvent };
