"use strict";

const fs = require("fs");
const path = require("path");
const baseConfig = require("./config");
const fcaPrime = require("mostakim-fca");
const { wrapApi } = require("./lib/api_compat");
const { normalizeEvent } = require("./lib/events");
const { createStore } = require("./lib/store");
const { loadCommands, toFelixTable } = require("./lib/commands");
require("./lib/logbuffer").install();

const login =
  typeof fcaPrime === "function"
    ? fcaPrime
    : fcaPrime?.login || fcaPrime?.fcaLogin || fcaPrime?.default;

if (typeof login !== "function") throw new Error("تعذر العثور على دالة تسجيل الدخول داخل mostakim-fca.");

function loadEvents() {
  const dir = path.join(__dirname, "events");
  const list = [];
  if (!fs.existsSync(dir)) return list;
  for (const file of fs.readdirSync(dir).filter((f) => f.endsWith(".js"))) {
    const ev = require(path.join(dir, file));
    if (typeof ev?.handle === "function") list.push(ev);
  }
  return list;
}

function normalizeAppState(raw) {
  let list = raw;
  if (list && !Array.isArray(list) && Array.isArray(list.cookies)) list = list.cookies;
  if (!Array.isArray(list)) return list;
  return list.map((c) => ({
    ...c,
    key: String(c?.key ?? c?.name ?? "").trim(),
    value: String(c?.value ?? "").trim(),
    domain: c?.domain || ".facebook.com",
    path: c?.path || "/",
  })).filter((c) => c.key && c.value);
}

function startSession({ name, appState, dataDir, prefix, admins, onReady, onFail }) {
  const sessionName = String(name || "default").trim() || "default";
  const resolvedDataDir = dataDir || path.join(baseConfig.sessionsDir, sessionName);
  fs.mkdirSync(resolvedDataDir, { recursive: true });

  const sessionConfig = {
    ...baseConfig,
    sessionName,
    dataDir: resolvedDataDir,
    prefix: prefix || baseConfig.prefix,
    admins: Array.isArray(admins) ? admins : [],
  };

  const { table: commands, loaded, failed } = loadCommands(path.join(__dirname, "commands"));
  const events = loadEvents();
  const dataStore = createStore(path.join(resolvedDataDir, "felix_data.json"), { publicMode: false });
  const globalDataDir = process.env.FELIX_DATA_DIR || baseConfig.baseDataDir;
  const sessionId = String(process.env.FELIX_SESSION_ID || "");
  const readJson = (file, fb) => { try { return JSON.parse(fs.readFileSync(file, "utf8")); } catch { return fb; } };
  const startupPanelConfig = readJson(path.join(globalDataDir, "config.json"), {});
  const startupSessionConfig = startupPanelConfig.SESSIONS && startupPanelConfig.SESSIONS[sessionId] || {};
  sessionConfig.developers = [...new Set((Array.isArray(startupSessionConfig.OWNER_IDS) ? startupSessionConfig.OWNER_IDS : []).concat(Array.isArray(startupSessionConfig.DEV_IDS) ? startupSessionConfig.DEV_IDS : (startupSessionConfig.DEV_ID ? [startupSessionConfig.DEV_ID] : [])).map(String))];
  sessionConfig.admins = [...new Set((Array.isArray(startupSessionConfig.ADMIN_IDS) ? startupSessionConfig.ADMIN_IDS : []).map(String))];

  function getAccess(senderId) {
    const id = String(senderId);
    const panelCfg = readJson(path.join(globalDataDir, "config.json"), {});
    const sess = panelCfg.SESSIONS && panelCfg.SESSIONS[sessionId] || {};
    const localData = dataStore.read() || {};
    const ownerIds = new Set((Array.isArray(sess.OWNER_IDS) ? sess.OWNER_IDS : []).concat(Array.isArray(localData.owners) ? localData.owners : []).map(String));
    const developerIds = new Set((Array.isArray(sess.DEV_IDS) ? sess.DEV_IDS : (sess.DEV_ID ? [sess.DEV_ID] : [])).map(String));
    const adminIds = new Set((Array.isArray(sess.ADMIN_IDS) ? sess.ADMIN_IDS : []).concat(Array.isArray(localData.admins) ? localData.admins : []).map(String));
    const isOwner = ownerIds.has(id);
    const isDeveloper = isOwner || developerIds.has(id);
    return { isOwner, isDeveloper, isAdmin: isDeveloper || adminIds.has(id) };
  }

  const state = {
    startTime: Date.now(),
    loadData: dataStore.read,
    saveData: dataStore.write,
    store: dataStore,
    timers: {},
    hostingInfo: { platform: "Railway" },
    botSentMessages: {},
    legacyConfig: { BOT_NAME: sessionConfig.botName, PREFIX: sessionConfig.prefix, DATA_DIR: resolvedDataDir, GLOBAL_DATA_DIR: globalDataDir },
    builtInNames: loaded,
    customNames: [],
    commandTable: {},
    access: {},
    getAccess,
    sessionName,
    dataDir: resolvedDataDir,
  };
  state.commandTable = toFelixTable(commands, state);

  const normState = normalizeAppState(appState);
  if (Array.isArray(appState) && normState.length === 0) throw new Error("ملف الجلسة لا يحتوي على كوكيز صالحة.");
  const loginArgs = [
    { appState: normState },
    { logLevel: "silent", selfListen: false, listenEvents: true, autoMarkRead: false, autoMarkDelivery: false, autoReconnect: false, online: false, forceLogin: false },
  ];

  login(...loginArgs, (err, rawApi) => {
    if (err) {
      console.error(`[جلسة ${sessionName}] فشل تسجيل الدخول:`, err?.message || err);
      if (typeof onFail === "function") onFail(err);
      return;
    }
    const api = wrapApi(rawApi);

    // Persist refreshed cookies: Facebook may rotate appState during a live session.
    // Keep the exact same file the panel uses to start this account next time.
    const appStateFile = process.env.FELIX_APPSTATE_FILE || path.join(resolvedDataDir, "VoltState.json");
    let appStateSaveTimer = null;
    function persistAppState(reason = "periodic") {
      try {
        if (typeof rawApi.getAppState !== "function") return false;
        const current = rawApi.getAppState();
        const cookies = Array.isArray(current) ? current : current?.cookies;
        if (!Array.isArray(cookies) || cookies.length === 0) {
          console.warn(`[جلسة ${sessionName}] لم يتم حفظ appState (${reason}): الكوكيز الحالية فارغة.`);
          return false;
        }
        const directory = path.dirname(appStateFile);
        fs.mkdirSync(directory, { recursive: true });
        const tempFile = appStateFile + "." + process.pid + ".tmp";
        fs.writeFileSync(tempFile, JSON.stringify(current, null, 2) + "\\n", { encoding: "utf8", mode: 0o600 });
        try { fs.chmodSync(tempFile, 0o600); } catch {}
        fs.renameSync(tempFile, appStateFile);
        return true;
      } catch (error) {
        console.error(`[جلسة ${sessionName}] تعذر حفظ appState (${reason}):`, error?.message || error);
        return false;
      }
    }

    // Save immediately after login, then periodically and during graceful shutdown.
    persistAppState("login");
    appStateSaveTimer = setInterval(() => persistAppState("periodic"), 5 * 60 * 1000);
    appStateSaveTimer.unref?.();
    const saveOnExit = () => {
      if (appStateSaveTimer) clearInterval(appStateSaveTimer);
      persistAppState("shutdown");
    };
    process.once("SIGTERM", () => { saveOnExit(); process.exit(0); });
    process.once("SIGINT", () => { saveOnExit(); process.exit(0); });
    process.once("beforeExit", saveOnExit);

    const botId = typeof api.getCurrentUserID === "function" ? api.getCurrentUserID() : "unknown";
    console.log(`[جلسة ${sessionName}] ${sessionConfig.botName} يعمل | ID: ${botId} | Data: ${resolvedDataDir}`);

    for (const ev of events) {
      if (typeof ev.resumeAll === "function") {
        try { ev.resumeAll(api, sessionConfig); } catch (e) { console.error("resumeAll:", e?.message || e); }
      }
    }
    if (typeof onReady === "function") onReady({ sessionName, botId, api, config: sessionConfig, events });

    // Parent panel IPC bridge: Messenger UI and remote commands.
    async function fcaCall(method, args = []) {
      if (typeof api[method] !== "function") throw new Error("طريقة API غير مدعومة: " + method);
      return await new Promise((resolve, reject) => {
        let settled = false;
        const done = (err, value) => {
          if (settled) return;
          settled = true;
          if (err) reject(err instanceof Error ? err : new Error(String(err)));
          else resolve(value);
        };
        try {
          const result = api[method](...args, done);
          if (result && typeof result.then === "function") result.then(v => done(null, v), done);
          else if (result !== undefined && api[method].length <= args.length) done(null, result);
        } catch (error) { done(error); }
      });
    }

    async function handlePanelRequest(msg) {
      const id = String(msg.id || "");
      try {
        let data;
        if (msg.type === "remote:threads") {
          const threads = await fcaCall("getThreadList", [80, null, []]);
          data = { threads: Array.isArray(threads) ? threads : (threads?.threads || []) };
        } else if (msg.type === "remote:history") {
          const history = await fcaCall("getThreadHistory", [String(msg.threadID), 50, null]);
          const historyMessages = Array.isArray(history) ? history : (history?.messages || []);
          data = {
            messages: historyMessages.map(item => ({
              ...item,
              id: String(item.messageID || item.messageId || item.id || ""),
              senderID: String(item.senderID || item.author || ""),
              body: String(item.body || item.message?.body || ""),
              ts: Number(item.timestamp || item.ts || Date.now()),
              attachments: Array.isArray(item.attachments) ? item.attachments : []
            })),
            botID: String(botId)
          };
        } else if (msg.type === "remote:send") {
          data = await new Promise((resolve, reject) => {
            try {
              const result = api.sendMessage(String(msg.text || ""), String(msg.threadID), (err, info) => err ? reject(err) : resolve(info || {}), msg.replyTo || undefined);
              if (result && typeof result.then === "function") result.then(resolve, reject);
            } catch (error) { reject(error); }
          });
        } else if (msg.type === "remote:sendimage") {
          const fs = require("fs");
          try {
            data = await new Promise((resolve, reject) => {
              const result = api.sendMessage({ body: String(msg.text || ""), attachment: fs.createReadStream(String(msg.file)) }, String(msg.threadID), (err, info) => err ? reject(err) : resolve(info || {}), msg.replyTo || undefined);
              if (result && typeof result.then === "function") result.then(resolve, reject);
            });
          } finally { try { fs.unlinkSync(String(msg.file)); } catch {} }
        } else if (msg.type === "remote:unsend") {
          data = await fcaCall("unsendMessage", [String(msg.messageID)]);
        } else if (msg.type === "remote:rename") {
          data = await fcaCall("setTitle", [String(msg.text || ""), String(msg.threadID)]);
        } else if (msg.type === "remote:members") {
          data = await fcaCall("getThreadInfo", [String(msg.threadID)]);
        } else if (msg.type === "remote:nickname") {
          data = await fcaCall("changeNickname", [String(msg.text || ""), String(msg.threadID), String(msg.userID || "")]);
        } else if (msg.type === "remote:friends") {
          const requests = await fcaCall("getFriendRequests", []);
          data = { requests: Array.isArray(requests) ? requests : (requests?.requests || []) };
        } else if (msg.type === "remote:friendact") {
          const method = String(msg.text || "").toLowerCase().includes("accept") ? "acceptFriendRequest" : "deleteFriendRequest";
          data = await fcaCall(method, [String(msg.userID)]);
        } else if (msg.type === "remote:command") {
          const panelConfig = readJson(path.join(globalDataDir, "config.json"), {});
          const sessionEntry = panelConfig.SESSIONS && panelConfig.SESSIONS[sessionId] || {};
          const trustedIds = [
            ...(Array.isArray(baseConfig.developers) ? baseConfig.developers : []),
            ...(Array.isArray(sessionEntry.DEV_IDS) ? sessionEntry.DEV_IDS : []),
            ...(sessionEntry.DEV_ID ? [sessionEntry.DEV_ID] : []),
            ...(sessionId === "1" ? (Array.isArray(panelConfig.DEV_IDS) ? panelConfig.DEV_IDS : [panelConfig.DEV_ID].filter(Boolean)) : [])
          ].map(String);
          const developerId = trustedIds.find(uid => state.getAccess(uid).isDeveloper) || "";
          if (!developerId) throw new Error("أضف UID مطوراً لهذه الجلسة أولاً من إعدادات الجلسة.");
          const raw = String(msg.text || "").trim();
          if (!raw) throw new Error("اكتب الأمر أولاً.");
          const body = raw.startsWith(sessionConfig.prefix) ? raw : sessionConfig.prefix + raw;
          const event = { type: "message", threadID: String(msg.threadID), body, senderID: developerId, author: developerId, messageID: "remote-" + Date.now(), isGroup: msg.isGroup !== false };
          const messageEvent = events.find(ev => ev.name === "message");
          if (!messageEvent) throw new Error("معالج الأوامر غير محمّل.");
          await messageEvent.handle({ api, event, config: sessionConfig, commands, botId, sessionName, state });
          data = { executed: true };
        } else {
          throw new Error("طلب تحكم غير معروف.");
        }
        if (process.send) process.send({ type: "remote:result", id, ok: true, ...(data && typeof data === "object" ? data : { value: data }) });
      } catch (error) {
        if (process.send) process.send({ type: "remote:result", id, ok: false, error: String(error?.message || error) });
      }
    }

    if (typeof process.send === "function") {
      process.on("message", msg => { if (msg && String(msg.type || "").startsWith("remote:")) handlePanelRequest(msg); });
    }

    api.listenMqtt(async (listenErr, rawEvent) => {
      if (listenErr || !rawEvent) {
        if (listenErr) console.error(`[جلسة ${sessionName}] خطأ الاستماع:`, listenErr?.message || listenErr);
        return;
      }
      const event = normalizeEvent(rawEvent);
      if (typeof process.send === "function" && event?.threadID && (event.type === "message" || event.type === "message_reply")) {
        const message = {
          id: String(event.messageID || event.messageId || ""),
          senderID: String(event.senderID || event.author || ""),
          body: String(event.body || event.message?.body || ""),
          ts: Number(event.timestamp || Date.now()),
          attachments: Array.isArray(event.attachments) ? event.attachments : [],
          isGroup: Boolean(event.isGroup)
        };
        try { process.send({ type: "remote:event", threadID: String(event.threadID), message }); } catch {}
      }
      for (const ev of events) {
        try { await ev.handle({ api, event, config: sessionConfig, commands, botId, sessionName, state }); }
        catch (e) { console.error(`[جلسة ${sessionName}] خطأ في الحدث [${ev.name || "event"}]:`, e?.message || e); }
      }
    });
  });
}

module.exports = { startSession };
