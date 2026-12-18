"use strict";

const fs = require("fs");
const path = require("path");
const config = require("../config");

const DATA_FILE = path.join(config.dataDir, "name_guard.json");
const pendingTimers = new Map();

function ensureStore() {
  fs.mkdirSync(path.dirname(DATA_FILE), { recursive: true });
  if (!fs.existsSync(DATA_FILE)) {
    fs.writeFileSync(DATA_FILE, JSON.stringify({}, null, 2), "utf8");
  }
}

function loadStore() {
  ensureStore();
  try {
    return JSON.parse(fs.readFileSync(DATA_FILE, "utf8"));
  } catch {
    return {};
  }
}

function saveStore(data) {
  ensureStore();
  fs.writeFileSync(DATA_FILE, JSON.stringify(data, null, 2), "utf8");
}

function getThreadGuard(store, threadID) {
  const key = String(threadID);
  if (!store[key]) {
    store[key] = { enabled: false, name: "", delayMs: 0 };
  }
  return store[key];
}

function parseDurationToMs(token) {
  if (!token) return null;
  const match = String(token).trim().toLowerCase().match(/^(\d+(?:\.\d+)?)(s|m|h)?$/);
  if (!match) return null;
  const value = Number(match[1]);
  if (!Number.isFinite(value) || value < 0) return null;
  const unit = match[2] || "m";
  if (unit === "s") return Math.round(value * 1000);
  if (unit === "h") return Math.round(value * 3600 * 1000);
  return Math.round(value * 60 * 1000);
}

function clearThreadTimer(threadID) {
  const key = String(threadID);
  const timer = pendingTimers.get(key);
  if (timer) {
    clearTimeout(timer);
    pendingTimers.delete(key);
  }
}

function setThreadTitle(api, threadID, title) {
  return new Promise((resolve) => {
    if (typeof api.setTitle !== "function") return resolve(false);
    try {
      const maybePromise = api.setTitle(String(title), String(threadID), (err) => {
        resolve(!err);
      });
      if (maybePromise && typeof maybePromise.then === "function") {
        maybePromise.then(() => resolve(true)).catch(() => resolve(false));
      }
    } catch {
      resolve(false);
    }
  });
}

function scheduleRestore(api, threadID, delayMs) {
  const key = String(threadID);
  clearThreadTimer(key);

  const run = async () => {
    const store = loadStore();
    const guard = store[key];
    if (!guard || !guard.enabled || !guard.name) return;
    await setThreadTitle(api, key, guard.name);
  };

  if (!delayMs || delayMs <= 0) {
    run();
    return;
  }

  const timer = setTimeout(() => {
    pendingTimers.delete(key);
    run();
  }, delayMs);
  pendingTimers.set(key, timer);
}

async function runCommand({ api, event, args }) {
  const threadID = String(event.threadID || "");
  if (!threadID || !args.length) return;

  const store = loadStore();
  const guard = getThreadGuard(store, threadID);
  const first = args[0].toLowerCase();

  if (first === "off" || first === "ايقاف" || first === "إيقاف") {
    guard.enabled = false;
    clearThreadTimer(threadID);
    saveStore(store);
    return;
  }

  if (first === "مؤقت" && args[1]) {
    const parsed = parseDurationToMs(args[1]);
    if (parsed === null) return;
    guard.delayMs = parsed;
    saveStore(store);
    return;
  }

  guard.name = args.join(" ").trim();
  guard.enabled = true;
  saveStore(store);
  await setThreadTitle(api, threadID, guard.name);
}

module.exports = {
  name: "name_guard",
  runCommand,
  async handle({ api, event, botId }) {
    if (!event || event.type !== "event" || event.logMessageType !== "log:thread-name") {
      return;
    }

    const threadID = String(event.threadID || "");
    const store = loadStore();
    const guard = store[threadID];
    if (!guard || !guard.enabled || !guard.name) return;

    const authorId = String(event.author || "");
    if (botId && authorId === String(botId)) return;

    const newName = String(event.logMessageData?.name || "");
    if (newName === guard.name) return;

    scheduleRestore(api, threadID, guard.delayMs);
  },
};
