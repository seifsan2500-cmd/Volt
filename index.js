"use strict";

const fs = require("fs");
const path = require("path");
if (process.env.FELIX_SESSION_ID) {
  const _p = require("path");
  process.env.SESSION_DATA_DIR = _p.join(process.env.FELIX_DATA_DIR || process.env.DATA_DIR || __dirname, "sessions", `acc${process.env.FELIX_SESSION_ID}`);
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
    if (!fs.existsSync(filePath)) return null;
    return JSON.parse(fs.readFileSync(filePath, "utf8"));
  } catch {
    return null;
  }
}

function discoverSessions() {
  const sessions = [];

  // 1) من متغير SESSIONS_JSON (مناسب لـ Railway)
  if (process.env.SESSIONS_JSON) {
    const parsed = JSON.parse(process.env.SESSIONS_JSON);
    if (Array.isArray(parsed)) {
      for (const s of parsed) {
        if (!s?.name || !Array.isArray(s?.appState) || !s.appState.length) continue;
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

  // 2) من مجلدات data/sessions/<name>/VoltState.json
  if (fs.existsSync(config.sessionsDir)) {
    for (const entry of fs.readdirSync(config.sessionsDir, { withFileTypes: true })) {
      if (!entry.isDirectory()) continue;
      const name = entry.name;
      if (sessions.some((x) => x.name === name)) continue;

      const statePath = path.join(config.sessionsDir, name, "VoltState.json");
      const appState = readJsonFileSafe(statePath);
      if (Array.isArray(appState) && appState.length) {
        sessions.push({
          name,
          appState,
          dataDir: path.join(config.sessionsDir, name),
        });
      }
    }
  }

  // 3) fallback للجلسة المفردة التقليدية
  if (!sessions.length) {
    let appState = null;
    if (process.env.APPSTATE_JSON) {
      const parsed = JSON.parse(process.env.APPSTATE_JSON);
      if (Array.isArray(parsed) && parsed.length) appState = parsed;
    }
    if (!appState) {
      const fullPath = path.join(__dirname, config.appStatePath);
      const parsed = readJsonFileSafe(fullPath);
      if (Array.isArray(parsed) && parsed.length) appState = parsed;
    }
    if (!appState) {
      throw new Error("لم يتم العثور على أي جلسة صالحة (SESSIONS_JSON أو APPSTATE_JSON أو VoltState.json).");
    }

    sessions.push({
      name: config.sessionName,
      appState,
      dataDir: config.dataDir,
    });
  }

  return sessions;
}

const childId = process.env.FELIX_SESSION_ID;

if (childId) {
  // Child mode: spawned by the panel to run exactly one session.
  const stateFile = process.env.FELIX_APPSTATE_FILE;
  const appState = readJsonFileSafe(stateFile);
  if (!Array.isArray(appState) || !appState.length) {
    console.error(`[جلسة ${childId}] ملف الكوكيز فارغ أو غير صالح: ${stateFile}`);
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
  // Main mode: the panel is the only thing started; it spawns one child per session.
  if (typeof startPanel === "function") startPanel();
}
