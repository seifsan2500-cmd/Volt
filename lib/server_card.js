"use strict";

// Send server information as plain text. This avoids attachment-stream
// incompatibilities in some mostakim-fca versions (OldMessage fallback).
async function sendServerCard(api, event, heading, lines) {
  const body = [heading, "━━━━━━━━━━━━━━━━━━", ...lines].join("\n");
  if (!event?.threadID) throw new Error("server card: missing threadID");
  return api.sendMessage(body, String(event.threadID), event.messageID || undefined);
}

module.exports = { sendServerCard };
