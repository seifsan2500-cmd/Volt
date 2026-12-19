"use strict";

const fs = require("fs");
const path = require("path");
const baseConfig = require("./config");
// الطبقة الافتراضية: mostakim-fca، والاحتياطي fca-prime (FCA_LIB=fca-prime للتبديل)
let LIB_NAME = process.env.FCA_LIB || "mostakim-fca";
let fcaPrime;
try { fcaPrime = require(LIB_NAME); } catch (e) {
  console.error(`[مكتبة] تعذر تحميل ${LIB_NAME}: ${e.message} — استخدام fca-prime`);
  LIB_NAME = "fca-prime"; fcaPrime = require("fca-prime");
}
const CLASSIC = LIB_NAME !== "fca-prime";
const { wrapApi } = require("./lib/api_compat");
const { normalizeEvent } = require("./lib/events");
const { createStore } = require("./lib/store");
const { loadCommands, toFelixTable } = require("./lib/commands");
require("./lib/logbuffer").install();

const login =
  typeof fcaPrime === "function"
    ? fcaPrime
    : fcaPrime?.login || fcaPrime?.fcaLogin || fcaPrime?.default;

if (typeof login !== "function") {
  throw new Error("تعذر العثور على دالة تسجيل الدخول داخل fca-prime.");
}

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
  return list
    .map((c) => ({
      key: String(c?.key ?? c?.name ?? "").trim(),
      value: String(c?.value ?? "").trim(),
      domain: c?.domain || ".facebook.com",
      path: c?.path || "/",
    }))
    .filter((c) => c.key && c.value);
}

function startSession({ name, appState, dataDir, prefix, admins, onReady, onFail }) {
  const sessionName = String(name || "default").trim() || "default";
  const resolvedDataDir =
    dataDir || path.join(baseConfig.sessionsDir, sessionName);

  fs.mkdirSync(resolvedDataDir, { recursive: true });

  const sessionConfig = {
    ...baseConfig,
    sessionName,
    dataDir: resolvedDataDir,
    prefix: prefix || baseConfig.prefix,
    admins: Array.isArray(admins) ? admins : baseConfig.admins,
  };

  const { table: commands, loaded, failed } = loadCommands(path.join(__dirname, "commands"));
  const events = loadEvents();

  const dataStore = createStore(path.join(resolvedDataDir, "felix_data.json"), { publicMode: true });
  const globalDataDir = process.env.FELIX_DATA_DIR || baseConfig.baseDataDir;
  const sessionId = String(process.env.FELIX_SESSION_ID || "");

  // developers: panel config (DEV_IDS) + owners saved by /addowner. admins: BOT_ADMINS, panel list, /addadmin.
  const readJson = (file, fb) => { try { return JSON.parse(fs.readFileSync(file, "utf8")); } catch { return fb; } };
  function getAccess(senderId) {
    const id = String(senderId);
    const panelCfg = readJson(path.join(globalDataDir, "config.json"), {});
    const sess = panelCfg.SESSIONS && panelCfg.SESSIONS[sessionId] || {};
    const devIds = new Set([
      ...(Array.isArray(sess.DEV_IDS) ? sess.DEV_IDS : []),
      ...(sess.DEV_ID ? [sess.DEV_ID] : []),
      ...(sessionId === "1" || !sessionId ? [...(Array.isArray(panelCfg.DEV_IDS) ? panelCfg.DEV_IDS : []), ...(panelCfg.DEV_ID ? [panelCfg.DEV_ID] : [])] : []),
      ...(dataStore.read().owners || []),
    ].map(String));
    const fileAdmins = readJson(path.join(globalDataDir, "admins.json"), []);
    const adminIds = new Set([
      ...(baseConfig.admins || []), ...(Array.isArray(fileAdmins) ? fileAdmins : []),
      ...(dataStore.read().admins || []),
    ].map(String));
    // no developer configured at all: admins act as developers so the bot is not locked
    const isDeveloper = devIds.has(id) || (devIds.size === 0 && adminIds.has(id));
    return { isDeveloper, isAdmin: isDeveloper || adminIds.has(id) };
  }

  const state = {
    startTime: Date.now(),
    loadData: dataStore.read,
    saveData: dataStore.write,
    store: dataStore,
    timers: {},
    hostingInfo: { platform: "Railway" },
    botSentMessages: {},
    legacyConfig: { BOT_NAME: sessionConfig.botName, PREFIX: sessionConfig.prefix, DATA_DIR: resolvedDataDir },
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
  const loginArgs = CLASSIC
    ? [{ appState: normState }, { logLevel: "silent", selfListen: false, listenEvents: true, autoMarkRead: false, online: true }]
    : [{ appstate: normState, debug: false, dedupe: false, humanize: false }];
  login(...loginArgs, (err, rawApi) => {
    if (err) {
      console.error(`[جلسة ${sessionName}] فشل تسجيل الدخول:`, err?.message || err);
      if (typeof onFail === "function") onFail(err);
      return;
    }
    const api = wrapApi(rawApi, { classic: CLASSIC });

    const botId =
      typeof api.getCurrentUserID === "function" ? api.getCurrentUserID() : "unknown";
    console.log(`[جلسة ${sessionName}] ${sessionConfig.botName} يعمل | ID: ${botId} | Data: ${resolvedDataDir}`);

    for (const ev of events) {
      if (typeof ev.resumeAll === "function") {
        try { ev.resumeAll(api, sessionConfig); } catch (e) { console.error("resumeAll:", e?.message || e); }
      }
    }

    if (typeof onReady === "function") {
      onReady({ sessionName, botId, api, config: sessionConfig, events });
    }

    api.listenMqtt(async (listenErr, rawEvent) => {
      if (listenErr || !rawEvent) return;
      const event = normalizeEvent(rawEvent);

      for (const ev of events) {
        try {
          await ev.handle({ api, event, config: sessionConfig, commands, botId, sessionName, state });
        } catch (e) {
          console.error(`[جلسة ${sessionName}] خطأ في الحدث [${ev.name || "event"}]:`, e?.message || e);
        }
      }
    });
  });
}

module.exports = { startSession };
