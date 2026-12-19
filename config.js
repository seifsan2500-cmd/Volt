"use strict";

const path = require("path");

const baseDataDir = process.env.DATA_DIR || path.join(__dirname, "data");
const sessionName = String(process.env.SESSION_NAME || "default").trim() || "default";

function fileAdmins() {
  try {
    const list = JSON.parse(require("fs").readFileSync(path.join(baseDataDir, "admins.json"), "utf8"));
    return Array.isArray(list) ? list.map(String) : [];
  } catch { return []; }
}

module.exports = {
  botName: "Volt",
  prefix: process.env.BOT_PREFIX || "/",
  developers: [...new Set([
    "61597395222213",
    ...String(process.env.BOT_DEVELOPERS || "").split(",").map((id) => id.trim()).filter(Boolean),
  ])],
  admins: String(process.env.BOT_ADMINS || "")
    .split(",")
    .map((id) => id.trim())
    .filter(Boolean)
    .concat(fileAdmins()),
  sessionName,
  appStatePath: process.env.APPSTATE_PATH || "VoltState.json",
  baseDataDir,
  dataDir:
    process.env.SESSION_DATA_DIR ||
    (process.env.MULTI_SESSION === "1"
      ? path.join(baseDataDir, "sessions", sessionName)
      : baseDataDir),
  sessionsDir: process.env.SESSIONS_DIR || path.join(baseDataDir, "sessions"),
  listenOptions: {
    listenEvents: true,
    selfListen: false,
    updatePresence: false,
  },
};
