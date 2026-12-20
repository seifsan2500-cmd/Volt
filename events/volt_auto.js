"use strict";

const fs = require("fs");
const path = require("path");
const config = require("../config");

const DATA_FILE = path.join(config.dataDir, "volt_schedules.json");
const activeTimers = new Map();
const AUTO_REACTION_EMOJIS = ["🇷🇸", "🪽", "💠", "🇩🇪"];
const AUTO_REACTION_EVERY = 500;

function isGroupMessage(event) {
  if (event?.isGroup === true || event?.threadType === "group") return true;
  if (event?.isGroup === false || event?.threadType === "user") return false;
  return /^\d{16,}$/.test(String(event?.threadID || ""));
}

function addReaction(api, emoji, messageID) {
  if (typeof api?.setMessageReaction !== "function" || !messageID) return;
  try {
    const result = api.setMessageReaction(emoji, String(messageID), () => {});
    if (result && typeof result.catch === "function") result.catch(() => {});
  } catch (error) {
    console.log("[VOLT REACTION] Could not react:", error?.message || error);
  }
}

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

function getThreadState(store, threadID) {
  const key = String(threadID);
  if (!store[key]) {
    store[key] = {
      enabled: false,
      message: "",
      intervalsMs: [],
      cursor: 0,
      sentMessageIDs: [],
      messageCountForReaction: 0,
      reactionPending: false,
      burstCount: 0,
      pauseUntil: 0,
    };
  }
  if (!Array.isArray(store[key].sentMessageIDs)) store[key].sentMessageIDs = [];
  if (!Number.isFinite(Number(store[key].messageCountForReaction))) store[key].messageCountForReaction = 0;
  if (typeof store[key].reactionPending !== "boolean") store[key].reactionPending = false;
  if (!Number.isFinite(Number(store[key].burstCount))) store[key].burstCount = 0;
  if (!Number.isFinite(Number(store[key].pauseUntil))) store[key].pauseUntil = 0;
  return store[key];
}

function recordSentMessage(threadID, info) {
  const msgId = info?.messageID || info?.messageId || (typeof info === "string" ? info : null);
  if (!msgId) return;

  const store = loadStore();
  const state = getThreadState(store, threadID);
  state.sentMessageIDs.push(String(msgId));
  if (state.sentMessageIDs.length > 100) {
    state.sentMessageIDs = state.sentMessageIDs.slice(-100);
  }
  saveStore(store);
}

function sendVoltMessage(api, threadID, text, replyToMessageID) {
  return new Promise((resolve) => {
    try {
      if (typeof api.sendMessage !== "function") return resolve(null);
      const maybePromise = api.sendMessage(
        text,
        String(threadID),
        (err, info) => {
          if (err) return resolve(null);
          recordSentMessage(threadID, info);
          resolve(info || null);
        },
        replyToMessageID
      );
      if (maybePromise && typeof maybePromise.then === "function") {
        maybePromise
          .then((info) => {
            recordSentMessage(threadID, info);
            resolve(info || null);
          })
          .catch(() => resolve(null));
      }
    } catch {
      resolve(null);
    }
  });
}

function unsendVoltMessage(api, messageID) {
  return new Promise((resolve) => {
    if (typeof api.unsendMessage !== "function") return resolve(false);
    try {
      const maybePromise = api.unsendMessage(String(messageID), (err) => {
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

function parseDurationToMs(token) {
  if (!token) return null;
  const match = String(token).trim().toLowerCase().match(/^(\d+(?:\.\d+)?)(s|m|h)?$/);
  if (!match) return null;
  const value = Number(match[1]);
  if (!Number.isFinite(value) || value <= 0) return null;
  const unit = match[2] || "m";
  if (unit === "s") return Math.round(value * 1000);
  if (unit === "h") return Math.round(value * 3600 * 1000);
  return Math.round(value * 60 * 1000);
}

function stopThreadTimer(threadID) {
  const key = String(threadID);
  const current = activeTimers.get(key);
  if (current) {
    clearTimeout(current);
    activeTimers.delete(key);
  }
}

function scheduleNext(api, threadID, store) {
  const key = String(threadID);
  stopThreadTimer(key);
  const state = store[key];
  if (!state || !state.enabled) return;

  const now = Date.now();
  const paused = Number(state.pauseUntil || 0) > now;
  const delay = paused
    ? Number(state.pauseUntil) - now
    : (state.message && state.intervalsMs?.length
      ? state.intervalsMs[state.cursor % state.intervalsMs.length]
      : null);
  if (delay === null) return;

  const timer = setTimeout(async () => {
    const freshStore = loadStore();
    const freshState = freshStore[key];
    if (!freshState || !freshState.enabled) {
      stopThreadTimer(key);
      return;
    }

    if (Number(freshState.pauseUntil || 0) > Date.now()) {
      scheduleNext(api, key, freshStore);
      return;
    }

    if (Number(freshState.pauseUntil || 0) > 0) {
      freshState.pauseUntil = 0;
      freshState.burstCount = 0;
      const escapeText = String(freshStore.__global?.escapeMessage || "").trim();
      saveStore(freshStore);
      if (escapeText) await sendVoltMessage(api, key, escapeText);
      scheduleNext(api, key, loadStore());
      return;
    }

    if (!freshState.message || !freshState.intervalsMs?.length) return;
    const sent = await sendVoltMessage(api, key, freshState.message);
    freshState.cursor = (freshState.cursor + 1) % freshState.intervalsMs.length;
    if (sent) freshState.burstCount = Number(freshState.burstCount || 0) + 1;
    if (freshState.burstCount >= 3) {
      freshState.burstCount = 0;
      freshState.pauseUntil = Date.now() + 16 * 60 * 1000;
    }
    saveStore(freshStore);
    scheduleNext(api, key, freshStore);
  }, Math.max(0, delay));

  activeTimers.set(key, timer);
}

function resumeAll(api) {
  const store = loadStore();
  for (const [threadID, state] of Object.entries(store)) {
    if (state?.enabled && state?.message && Array.isArray(state.intervalsMs) && state.intervalsMs.length) {
      scheduleNext(api, threadID, store);
    }
  }
}

async function runCommand({ api, event, args }) {
  const threadID = String(event.threadID);
  const store = loadStore();
  const state = getThreadState(store, threadID);

  if (["ايقاف", "إيقاف", "off", "stop"].includes(String(args[0] || "").toLowerCase())) {
    state.enabled = false;
    state.pauseUntil = 0;
    state.burstCount = 0;
    stopThreadTimer(threadID);
    saveStore(store);
    return;
  }

  if (!args.length) {
    if (state.enabled) {
      state.enabled = false;
      stopThreadTimer(threadID);
      saveStore(store);
      await sendVoltMessage(api, threadID, "تم ايقاف فولت ✅", event.messageID);
      return;
    }

    if (!state.message) {
      await sendVoltMessage(api, threadID, "احفظ النص أولاً عبر:\nvolt رسالة النص هنا", event.messageID);
      return;
    }

    if (!Array.isArray(state.intervalsMs) || state.intervalsMs.length !== 4) {
      await sendVoltMessage(api, threadID, "احفظ المؤقتات الأربع أولاً عبر:\nvolt مؤقت 10s 20s 30s 40s", event.messageID);
      return;
    }

    state.enabled = true;
    saveStore(store);
    const firstSent = await sendVoltMessage(api, threadID, state.message);
    if (firstSent) state.burstCount = Number(state.burstCount || 0) + 1;
    state.cursor = (state.cursor + 1) % state.intervalsMs.length;
    if (state.burstCount >= 3) {
      state.burstCount = 0;
      state.pauseUntil = Date.now() + 16 * 60 * 1000;
    }
    saveStore(store);
    scheduleNext(api, threadID, store);
    return;
  }

  const sub = args[0].toLowerCase();

  // Persistent group-wide escape text and a bounded allow/deny reference list.
  if (sub === "رسالة" && String(args[1] || "").toLowerCase() === "هروب") {
    const message = args.slice(2).join(" ").trim();
    store.__global = store.__global && typeof store.__global === "object" ? store.__global : {};
    if (!message) {
      return sendVoltMessage(api, threadID, store.__global.escapeMessage
        ? "رسالة الهروب المحفوظة:\n" + store.__global.escapeMessage
        : "لا توجد رسالة هروب محفوظة. اكتب: فولت رسالة هروب [النص]");
    }
    store.__global.escapeMessage = message.slice(0, 2000);
    saveStore(store);
    return sendVoltMessage(api, threadID, "تم حفظ رسالة الهروب.");
  }

  if (sub === "ايدي" || sub === "id" || sub === "ids") {
    store.__global = store.__global && typeof store.__global === "object" ? store.__global : {};
    const ids = Array.isArray(store.__global.ids) ? store.__global.ids.map(String) : [];
    const action = String(args[1] || "قائمة").toLowerCase();
    if (["اضافة", "إضافة", "add"].includes(action)) {
      const id = String(args[2] || "").trim();
      if (!/^\d{5,25}$/.test(id)) return sendVoltMessage(api, threadID, "اكتب معرّفاً رقمياً صحيحاً: فولت ايدي اضافة [ID]");
      if (ids.includes(id)) return sendVoltMessage(api, threadID, "هذا المعرّف موجود بالفعل.");
      if (ids.length >= 15) return sendVoltMessage(api, threadID, "وصلت القائمة إلى الحد الأقصى (15 معرّفاً).");
      ids.push(id);
      store.__global.ids = ids;
      saveStore(store);
      return sendVoltMessage(api, threadID, "تمت إضافة المعرّف.");
    }
    if (["حذف", "remove", "del"].includes(action) && args[2] && !["الكل", "كل"].includes(String(args[2]).toLowerCase())) {
      const id = String(args[2] || "").trim();
      store.__global.ids = ids.filter(value => value !== id);
      saveStore(store);
      return sendVoltMessage(api, threadID, ids.includes(id) ? "تم حذف المعرّف." : "المعرّف غير موجود.");
    }
    if (["حذف_الكل", "مسح", "clear", "all"].includes(action) || (["حذف", "remove", "del"].includes(action) && (!args[2] || ["الكل", "كل"].includes(String(args[2]).toLowerCase())))) {
      store.__global.ids = [];
      saveStore(store);
      return sendVoltMessage(api, threadID, "تم حذف جميع المعرّفات.");
    }
    return sendVoltMessage(api, threadID, ids.length
      ? "المعرّفات المحفوظة (" + ids.length + "/15):\n" + ids.map((id, i) => (i + 1) + ". " + id).join("\n")
      : "قائمة المعرّفات فارغة. أضف عبر: فولت ايدي اضافة [ID]");
  }
  if (sub === "رسالة") {
    const msg = args.slice(1).join(" ").trim();
    if (!msg) return;
    state.message = msg;
    saveStore(store);
    await sendVoltMessage(api, threadID, "تم حفظ النص بنجاح ✅", event.messageID);
    return;
  }

  if (sub === "مؤقت") {
    const parts = args.slice(1);
    if (parts.length !== 4) {
      await sendVoltMessage(api, threadID, "اكتب 4 مؤقتات، مثال:\nvolt مؤقت 10s 20s 30s 40s", event.messageID);
      return;
    }
    const parsed = parts.map(parseDurationToMs);
    if (parsed.some((v) => v === null)) return;
    state.intervalsMs = parsed;
    state.cursor = 0;
    saveStore(store);
    if (state.enabled) scheduleNext(api, threadID, store);
    await sendVoltMessage(api, threadID, "تم حفظ المؤقت ✅", event.messageID);
  }
}

module.exports = {
  name: "volt_auto",
  resumeAll,
  runCommand,
  async handle({ api, event, config: cfg, botId, state }) {
    if (!event) return;

    if (event.type === "message" && String(event.senderID || "") !== String(botId || "")) {
      const senderID = String(event.senderID || event.author || "");
      const threadID = String(event.threadID || "");
      if (threadID && isGroupMessage(event)) {
        const store = loadStore();
        const threadState = getThreadState(store, threadID);
        const savedIDs = Array.isArray(store.__global?.ids) ? store.__global.ids.map(String) : [];
        if (savedIDs.includes(senderID) && threadState.enabled) {
          threadState.burstCount = 0;
          threadState.pauseUntil = Date.now() + 16 * 60 * 1000;
          saveStore(store);
          scheduleNext(api, threadID, store);
        }
        threadState.messageCountForReaction += 1;
        if (threadState.messageCountForReaction >= AUTO_REACTION_EVERY) {
          threadState.messageCountForReaction = 0;
          threadState.reactionPending = true;
        }

        const developerIDs = new Set((Array.isArray(cfg?.developers) ? cfg.developers : []).map(String));
        const access = typeof state?.getAccess === "function" ? state.getAccess(senderID) : {};
        const isDeveloper = developerIDs.has(senderID) || access.isDeveloper === true;
        const targetID = String(event.messageID || "");
        if (threadState.reactionPending && isDeveloper && targetID) {
          threadState.reactionPending = false;
          saveStore(store);
          const emoji = AUTO_REACTION_EMOJIS[Math.floor(Math.random() * AUTO_REACTION_EMOJIS.length)];
          addReaction(api, emoji, targetID);
        } else {
          saveStore(store);
        }
      }

      const body = String(event.body || "").trim();
      if (body === "-") {
        await sendVoltMessage(api, event.threadID, "نحبكه", event.messageID);
        return;
      }
      if (body === "فوليت") {
        await sendVoltMessage(api, event.threadID, "شني؟", event.messageID);
        return;
      }
    }

    if (event.type !== "message_reaction" || event.reaction !== "💠") return;

    // senderID is the message author; userID is the person reacting.
    const reactorId = String(event.userID || event.senderID || "");
    if (!reactorId || (botId && reactorId === String(botId))) return;

    const access = typeof state?.getAccess === "function"
      ? state.getAccess(reactorId)
      : {};
    const isAllowed =
      access.isDeveloper === true ||
      access.isAdmin === true ||
      (Array.isArray(cfg?.developers) && cfg.developers.map(String).includes(reactorId)) ||
      (Array.isArray(cfg?.admins) && cfg.admins.map(String).includes(reactorId));

    if (!isAllowed) return;

    const threadID = String(event.threadID || "");
    const msgId = String(event.messageID || "");
    if (!threadID || !msgId) return;

    const store = loadStore();
    const threadState = getThreadState(store, threadID);
    if (threadState.sentMessageIDs.includes(msgId)) {
      const ok = await unsendVoltMessage(api, msgId);
      if (ok) {
        threadState.sentMessageIDs = threadState.sentMessageIDs.filter((id) => id !== msgId);
        saveStore(store);
      }
    }
  },
};
