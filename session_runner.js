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
    admins: Array.isArray(admins) ? admins : baseConfig.admins,
  };

  const { table: commands, loaded, failed } = loadCommands(path.join(__dirname, "commands"));
  const events = loadEvents();
  const dataStore = createStore(path.join(resolvedDataDir, "felix_data.json"), { publicMode: false });
  const globalDataDir = process.env.FELIX_DATA_DIR || baseConfig.baseDataDir;
  const sessionId = String(process.env.FELIX_SESSION_ID || "");
  const readJson = (file, fb) => { try { return JSON.parse(fs.readFileSync(file, "utf8")); } catch { return fb; } };

  function getAccess(senderId) {
    const id = String(senderId);
    const panelCfg = readJson(path.join(globalDataDir, "config.json"), {});
    const sess = panelCfg.SESSIONS && panelCfg.SESSIONS[sessionId] || {};
    const devIds = new Set([
      ...(Array.isArray(baseConfig.developers) ? baseConfig.developers : []),
      ...(Array.isArray(sess.DEV_IDS) ? sess.DEV_IDS : []),
      ...(sess.DEV_ID ? [sess.DEV_ID] : []),
      ...(sessionId === "1" || !sessionId ? [...(Array.isArray(panelCfg.DEV_IDS) ? panelCfg.DEV_IDS : []), ...(panelCfg.DEV_ID ? [panelCfg.DEV_ID] : [])] : []),
      ...(dataStore.read().owners || []),
    ].map(String));
    const fileAdmins = readJson(path.join(globalDataDir, "admins.json"), []);
    const sessionAdminIds = Array.isArray(sess.ADMIN_IDS) ? sess.ADMIN_IDS : [];
    const roles = readJson(path.join(globalDataDir, "roles.json"), {});
    for (const owner of Array.isArray(roles.owners) ? roles.owners : []) devIds.add(String(owner));
    for (const developer of Array.isArray(roles.developers) ? roles.developers : []) devIds.add(String(developer));
    const adminIds = new Set([
      ...(Array.isArray(sessionAdminIds) ? sessionAdminIds : []),
      ...(sessionId === "1" ? (baseConfig.admins || []) : []),
      ...(sessionId === "1" && Array.isArray(fileAdmins) ? fileAdmins : []),
      ...(sessionId === "1" && Array.isArray(roles.admins) ? roles.admins : []),
      ...(dataStore.read().admins || []),
    ].map(String));
    const isOwner = new Set((Array.isArray(roles.owners) ? roles.owners : []).map(String)).has(id);
    const isDeveloper = devIds.has(id);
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
    { logLevel: "silent", selfListen: false, listenEvents: true, autoMarkRead: false, autoMarkDelivery: false, autoReconnect: true, online: false, forceLogin: false },
  ];

  login(...loginArgs, (err, rawApi) => {
    if (err) {
      console.error(`[جلسة ${sessionName}] فشل تسجيل الدخول:`, err?.message || err);
      if (typeof onFail === "function") onFail(err);
      return;
    }
    const api = wrapApi(rawApi);
    const botId = typeof api.getCurrentUserID === "function" ? api.getCurrentUserID() : "unknown";
    console.log(`[جلسة ${sessionName}] ${sessionConfig.botName} يعمل | ID: ${botId} | Data: ${resolvedDataDir}`);

    for (const ev of events) {
      if (typeof ev.resumeAll === "function") {
        try { ev.resumeAll(api, sessionConfig); } catch (e) { console.error("resumeAll:", e?.message || e); }
      }
    }
    if (typeof onReady === "function") onReady({ sessionName, botId, api, config: sessionConfig, events });

    api.listenMqtt(async (listenErr, rawEvent) => {
      if (listenErr || !rawEvent) {
        if (listenErr) console.error(`[جلسة ${sessionName}] خطأ الاستماع:`, listenErr?.message || listenErr);
        return;
      }
      const event = normalizeEvent(rawEvent);
      for (const ev of events) {
        try { await ev.handle({ api, event, config: sessionConfig, commands, botId, sessionName, state }); }
        catch (e) { console.error(`[جلسة ${sessionName}] خطأ في الحدث [${ev.name || "event"}]:`, e?.message || e); }
      }
    });
  });
}

module.exports = { startSession };
