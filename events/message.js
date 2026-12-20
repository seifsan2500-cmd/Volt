"use strict";

const { sleep } = require("../lib/api_compat");

async function isGroupAdmin(api, threadID, userID) {
  try {
    const info = await api.getThreadInfo(String(threadID));
    return (info?.adminIDs || []).some((a) => String(a.id || a) === String(userID));
  } catch { return false; }
}

module.exports = {
  name: "message",
  async handle({ api, event, config, commands, botId, state }) {
    if (!event || (event.type !== "message" && event.type !== "message_reply")) return;

    const rawBody = String(event.body || "").trim();
    if (!rawBody) return;

    const senderId = String(event.senderID || "");
    if (botId && senderId === String(botId)) return;

    // Lightweight conversational shortcuts requested for Volt.
    if (rawBody === "-") {
      await api.sendMessage("نحبكه", event.threadID, event.messageID).catch(() => {});
      return;
    }
    if (rawBody === "فوليت") {
      await api.sendMessage("شني؟", event.threadID, event.messageID).catch(() => {});
      return;
    }

    const access = state.getAccess(senderId);
    state.access = access;
    // Private and group chats are both administrator-only. Do not parse or run
    // commands from ordinary users, regardless of the old publicMode setting.
    if (!access.isAdmin && !access.isDeveloper) return;

    const data = state.loadData() || {};
    const prefix = String(data.prefix || config.prefix || "/");

    let cmdName = "";
    let args = [];
    let usedPrefix = false;

    if (rawBody.startsWith(prefix)) {
      usedPrefix = true;
      const parts = rawBody.slice(prefix.length).trim().split(/\s+/);
      cmdName = (parts.shift() || "").toLowerCase();
      args = parts;
    } else {
      const parts = rawBody.split(/\s+/);
      cmdName = (parts.shift() || "").toLowerCase();
      args = parts;
    }
    if (!cmdName) return;

    const command = commands.get(cmdName);
    if (!command) return;
    if (!usedPrefix && command.allowWithoutPrefix !== true) return;

    const deny = async (text) => (state.loadData()?.silentMode ? undefined : api.sendMessage(text, event.threadID, event.messageID).catch(() => {}));
    if (command.developerOnly && !access.isDeveloper) {
      return deny("⛔ هذا الأمر للمطور/المالك الرئيسي فقط.");
    }
    if (command.adminOnly && !access.isAdmin && !access.isDeveloper) return deny("⛔ هذا الأمر مخصص للمشرفين فقط.");
    if (command.groupAdminOnly && !access.isAdmin && !access.isDeveloper &&
        !(await isGroupAdmin(api, event.threadID, senderId))) {
      return deny("⛔ هذا الأمر لأدمن المجموعة فقط.");
    }

    // Silent mode suppresses plain command confirmations, not action messages.
    let execApi = api;
    if (data.silentMode && command.name !== "صامت") {
      execApi = new Proxy(api, {
        get(target, prop, receiver) {
          if (prop !== "sendMessage") return Reflect.get(target, prop, receiver);
          return (msg, tid, ...rest) => {
            const isReply = rest.some((v) => String(v) === String(event.messageID)) || (msg && String(msg.replyToMessageId) === String(event.messageID));
            const plain = typeof msg === "string" || (msg && !msg.attachment && !msg.sticker);
            if (isReply && plain) return Promise.resolve(undefined);
            return target.sendMessage(msg, tid, ...rest);
          };
        },
      });
    }

    try {
      await command.execute({ api: execApi, event, args, rawBody, config, commands, botId, state: { ...state, access } });
    } catch (err) {
      console.error(`[أمر ${command.name}] خطأ:`, err?.stack || err?.message || err);
      await sleep(0);
      if (!data.silentMode) await deny(`❌ تعذر تنفيذ الأمر ${command.name}: ${String(err?.message || err).slice(0, 120)}`);
    }
  },
};
