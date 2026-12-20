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

async function setThreadTitle(api, threadID, title) {
  if (typeof api.setTitle !== "function") return false;
  try {
    const res = await api.setTitle(String(title), String(threadID));
    return res !== false;
  } catch (err) {
    console.error("[nm] setTitle:", err?.message || err);
    return false;
  }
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
  const reply = (text) => api.sendMessage(text, threadID, event.messageID).catch(() => {});
  if (!threadID) return;
  if (event.isGroup === false) return reply("⚠️ هذا الأمر يعمل في المجموعات فقط.");
  if (!args.length) {
    const g = loadStore()[threadID];
    return reply(g?.enabled
      ? `🔒 حماية الاسم مفعّلة: ${g.name}\nالمؤقت: ${Math.round((g.delayMs || 0) / 1000)} ثانية\nللإيقاف: nm off`
      : "الاستخدام:\nnm [الاسم الجديد] — تغيير الاسم وحمايته\nnm مؤقت 10s — تأخير الإعادة\nnm off — إيقاف الحماية");
  }

  const store = loadStore();
  const guard = getThreadGuard(store, threadID);
  const first = args[0].toLowerCase();

  if (first === "off" || first === "ايقاف" || first === "إيقاف") {
    guard.enabled = false;
    clearThreadTimer(threadID);
    saveStore(store);
    return reply("✅ تم إيقاف حماية اسم المجموعة.");
  }

  if (first === "مؤقت" || first === "timer") {
    const parsed = parseDurationToMs(args[1]);
    if (parsed === null) return reply("❌ صيغة الوقت غير صحيحة. مثال: nm مؤقت 10s أو 2m");
    guard.delayMs = parsed;
    saveStore(store);
    return reply(`✅ سيُعاد الاسم بعد ${Math.round(parsed / 1000)} ثانية من تغييره.`);
  }

  const name = args.join(" ").trim();
  const ok = await setThreadTitle(api, threadID, name);
  if (!ok) return reply("❌ تعذر تغيير اسم المجموعة. تأكد أن البوت عضو بالمجموعة وأن تعديل الاسم مسموح.");
  guard.name = name;
  guard.enabled = true;
  saveStore(store);
  return reply(`✅ تم تغيير الاسم وتفعيل حمايته: ${name}`);
}

module.exports = {
  name: "name_guard",
  runCommand,
  async handle({ api, event, botId, config: sessionConfig, state }) {
    if (!event || event.type !== "event" || event.logMessageType !== "log:thread-name") {
      return;
    }

    const threadID = String(event.threadID || "");
    const store = loadStore();
    const guard = store[threadID];

    const authorId = String(event.author || "");
    if (botId && authorId === String(botId)) return;

    const newName = String(event.logMessageData?.name || "").trim();

    // /nick reactivates the previously saved nickname protection.
    if (newName === "/nick" && state?.loadData && state?.timers) {
      const data = state.loadData() || {};
      const nickname = data.nicknameProtections?.[threadID];
      if (nickname) {
        try {
          const nickCommand = require("../commands/nick");
          if (typeof nickCommand.restoreProtection === "function") {
            nickCommand.restoreProtection(api, threadID, nickname, state.loadData, state.timers, sessionConfig || {}, botId);
          }
        } catch (error) {
          console.error("[nick] reactivation:", error?.message || error);
        }
      }
      return;
    }

    // /nm re-enables protection even when it was previously switched off.
    if (newName === "/nm") {
      if (!guard?.name) return;
      guard.enabled = true;
      saveStore(store);
      clearThreadTimer(threadID);
      await setThreadTitle(api, threadID, guard.name);
      return;
    }

    if (!guard || !guard.enabled || !guard.name || newName === guard.name) return;
    scheduleRestore(api, threadID, guard.delayMs);
  },
};
