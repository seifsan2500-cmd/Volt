"use strict";

async function getThreadInfoSafe(api, threadID) {
  try { return (await api.getThreadInfo(String(threadID))) || {}; } catch { return {}; }
}

async function getThreadListSafe(api, limit = 20, cursor = null, tags = ["INBOX"]) {
  try { return (await api.getThreadList(limit, cursor, tags)) || []; } catch { return []; }
}

module.exports = { getThreadInfoSafe, getThreadListSafe };
