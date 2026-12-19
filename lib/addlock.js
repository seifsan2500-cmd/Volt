"use strict";

const axios = require("axios");
const { sleep } = require("./api_compat");

const MAX_PEOPLE = 10;

function bucket(data) {
  data.addlock = data.addlock || {};
  data.addlock.people = data.addlock.people || {};
  data.addlock.groups = data.addlock.groups || {};
  return data.addlock;
}

// Turns a Facebook profile link / id / vanity name into a numeric user id.
async function resolveUserId(api, text) {
  const raw = String(text || "").trim();
  if (!raw) return null;
  if (/^\d{5,25}$/.test(raw)) return raw;

  let url;
  try { url = new URL(/^https?:\/\//i.test(raw) ? raw : `https://${raw}`); } catch { return null; }
  if (!/(^|\.)(facebook\.com|fb\.com|fb\.me|fb\.watch)$/i.test(url.hostname)) return null;

  const qid = url.searchParams.get("id");
  if (/^\d{5,25}$/.test(qid || "")) return qid;
  const inPath = url.pathname.match(/\/(?:people\/[^/]+|profile)\/(\d{5,25})/);
  if (inPath) return inPath[1];
  const plain = url.pathname.replace(/^\/+|\/+$/g, "").split("/")[0];
  if (/^\d{5,25}$/.test(plain)) return plain;
  if (!plain || ["profile.php", "groups", "pages", "watch", "story.php"].includes(plain)) return null;

  // vanity name: read the id from the profile page using the bot's cookies
  try {
    const cookie = typeof api.getCookieHeader === "function" ? api.getCookieHeader() : "";
    const res = await axios.get(`https://mbasic.facebook.com/${encodeURIComponent(plain)}`, {
      headers: { cookie, "user-agent": "Mozilla/5.0 (Linux; Android 10) AppleWebKit/537.36 Chrome/120 Mobile Safari/537.36" },
      timeout: 15000, maxRedirects: 3, validateStatus: () => true,
    });
    const html = String(res.data || "");
    const m = html.match(/owner_id=(\d{5,25})/) || html.match(/"userID":"(\d{5,25})"/) || html.match(/entity_id[":=]+(\d{5,25})/) || html.match(/profile_id=(\d{5,25})/) || html.match(/\/messages\/thread\/(\d{5,25})/);
    if (m) return m[1];
  } catch {}
  try {
    const found = await api.getUserID(plain);
    if (found && found[0]?.userID) return String(found[0].userID);
  } catch {}
  return null;
}

async function members(api, threadID) {
  const info = await api.getThreadInfo(String(threadID));
  return new Set((info?.participantIDs || []).map(String));
}

// Adds the saved people who are missing, in saved order. gapMs between adds.
async function addMissing(api, threadID, people, { gapMs = 0, limit = Infinity } = {}) {
  const present = await members(api, threadID).catch(() => new Set());
  const added = [];
  const failed = [];
  for (const id of people) {
    if (added.length >= limit) break;
    if (present.has(String(id))) continue;
    const res = await api.addUserToGroup(String(id), String(threadID)).catch(() => false);
    (res === false ? failed : added).push(String(id));
    if (gapMs) await sleep(gapMs); else await new Promise((r) => setImmediate(r));
  }
  return { added, failed };
}

module.exports = { MAX_PEOPLE, bucket, resolveUserId, addMissing, members };
