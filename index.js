"use strict";

const fs = require("fs");
const path = require("path");
if (process.env.FELIX_SESSION_ID) {
  process.env.SESSION_DATA_DIR = path.join(process.env.FELIX_DATA_DIR || process.env.DATA_DIR || __dirname, "sessions", `acc${process.env.FELIX_SESSION_ID}`);
}
const config = require("./config");
const { startSession } = require("./session_runner");
const { startPanel } = require("./panel");

process.on("uncaughtException", (err) => {
  console.error("Uncaught:", err?.message || err);
});
process.on("unhandledRejection", (err) => {
  console.error("Unhandled:", err?.message || err);
});

function readJsonFileSafe(filePath) {
  try {
    if (!filePath || !fs.existsSync(filePath)) return null;
    return JSON.parse(fs.readFileSync(filePath, "utf8"));
  } catch {
    return null;
  }
}

function isUsableAppState(value) {
  return (Array.isArray(value) && value.length > 0) ||
    (value && typeof value === "object" && !Array.isArray(value) &&
      ((Array.isArray(value.cookies) && value.cookies.length > 0) || Object.keys(value).length > 0));
}

function discoverSessions() {
  const sessions = [];

  if (process.env.SESSIONS_JSON) {
    const parsed = JSON.parse(process.env.SESSIONS_JSON);
    if (Array.isArray(parsed)) {
      for (const s of parsed) {
        if (!s?.name || !isUsableAppState(s?.appState)) continue;
        sessions.push({
          name: String(s.name).trim(),
          appState: s.appState,
          prefix: s.prefix,
          admins: s.admins,
          dataDir: path.join(config.sessionsDir, String(s.name).trim()),
        });
      }
    }
  }

  if (fs.existsSync(config.sessionsDir)) {
    for (const entry of fs.readdirSync(config.sessionsDir, { withFileTypes: true })) {
      if (!entry.isDirectory()) continue;
      const name = entry.name;
      if (sessions.some((x) => x.name === name)) continue;
      const statePath = path.join(config.sessionsDir, name, "VoltState.json");
      const appState = readJsonFileSafe(statePath);
      if (isUsableAppState(appState)) {
        sessions.push({ name, appState, dataDir: path.join(config.sessionsDir, name) });
      }
    }
  }

  if (!sessions.length) {
    let appState = null;
    if (process.env.APPSTATE_JSON) {
      const parsed = JSON.parse(process.env.APPSTATE_JSON);
      if (isUsableAppState(parsed)) appState = parsed;
    }
    if (!appState) {
      const parsed = readJsonFileSafe(path.join(__dirname, config.appStatePath));
      if (isUsableAppState(parsed)) appState = parsed;
    }
    if (!appState) throw new Error("لم يتم العثور على أي جلسة صالحة (SESSIONS_JSON أو APPSTATE_JSON أو VoltState.json).");
    sessions.push({ name: config.sessionName, appState, dataDir: config.dataDir });
  }
  return sessions;
}

const childId = process.env.FELIX_SESSION_ID;

if (childId) {
  const stateFile = process.env.FELIX_APPSTATE_FILE;
  const appState = readJsonFileSafe(stateFile);
  if (!isUsableAppState(appState)) {
    console.error(`[جلسة ${childId}] ملف appState فارغ أو غير صالح: ${stateFile || "غير محدد"}`);
    process.exit(3);
  }
  const dataDir = path.join(process.env.FELIX_DATA_DIR || config.baseDataDir, "sessions", `acc${childId}`);
  let ready = false;
  const failBeforeReady = (err) => {
    if (ready) return;
    console.error(`[جلسة ${childId}] فشل تسجيل الدخول:`, err?.message || err);
    process.exit(3);
  };
  process.on("unhandledRejection", failBeforeReady);
  process.on("uncaughtException", failBeforeReady);
  startSession({
    onReady(info) {
      ready = true;
      if (typeof process.send === "function") process.send({ type: "session:ready", botId: String(info?.botId || "") });
    },
    name: `acc${childId}`,
    appState,
    dataDir,
    onFail() { process.exit(3); },
  });
} else {
  if (typeof startPanel === "function") startPanel();
}
