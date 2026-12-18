"use strict";

const fs = require("fs");
const path = require("path");
const baseConfig = require("./config");
const fcaPrime = require("fca-prime");

const login =
  typeof fcaPrime === "function"
    ? fcaPrime
    : fcaPrime?.login || fcaPrime?.fcaLogin || fcaPrime?.default;

if (typeof login !== "function") {
  throw new Error("تعذر العثور على دالة تسجيل الدخول داخل fca-prime.");
}

function loadCommands(commandsMap) {
  const dir = path.join(__dirname, "commands");
  if (!fs.existsSync(dir)) return;

  for (const file of fs.readdirSync(dir).filter((f) => f.endsWith(".js"))) {
    const cmd = require(path.join(dir, file));
    if (!cmd?.name || typeof cmd.execute !== "function") continue;

    commandsMap.set(cmd.name.toLowerCase(), cmd);
    if (Array.isArray(cmd.aliases)) {
      for (const alias of cmd.aliases) {
        commandsMap.set(String(alias).toLowerCase(), cmd);
      }
    }
  }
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

  const commands = new Map();
  loadCommands(commands);
  const events = loadEvents();

  const cookies = normalizeAppState(appState);
  login({ appstate: cookies, debug: false }, (err, api) => {
    if (err) {
      console.error(`[جلسة ${sessionName}] فشل تسجيل الدخول:`, err?.message || err);
      if (typeof onFail === "function") onFail(err);
      return;
    }

    const botId =
      typeof api.getCurrentUserID === "function" ? api.getCurrentUserID() : "unknown";
    console.log(`[جلسة ${sessionName}] ${sessionConfig.botName} يعمل | ID: ${botId} | Data: ${resolvedDataDir}`);

    for (const ev of events) {
      if (typeof ev.resumeAll === "function") {
        ev.resumeAll(api, sessionConfig);
      }
    }

    if (typeof onReady === "function") {
      onReady({ sessionName, botId, api, config: sessionConfig, events });
    }

    api.listenMqtt(async (listenErr, event) => {
      if (listenErr || !event) return;

      for (const ev of events) {
        try {
          await ev.handle({
            api,
            event,
            config: sessionConfig,
            commands,
            botId,
            sessionName,
          });
        } catch (e) {
          console.error(
            `[جلسة ${sessionName}] خطأ في الحدث [${ev.name || "event"}]:`,
            e?.message || e
          );
        }
      }
    });
  });
}

module.exports = { startSession };
