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
  const cls = raw.class || raw.deltaClass || "";
  const base = {
    type: "event",
    threadID: threadOf(raw),
    author: String(raw?.messageMetadata?.actorFbId || ""),
    senderID: String(raw?.messageMetadata?.actorFbId || ""),
    timestamp: Number(raw?.messageMetadata?.timestamp || Date.now()),
    isGroup: true,
    raw,
  };
  if (!base.threadID) return event;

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
  if (cls === "ThreadName") {
    return { ...base, logMessageType: "log:thread-name", logMessageData: { name: String(raw.name || "") } };
  }
  return event;
}

module.exports = { normalizeEvent };
