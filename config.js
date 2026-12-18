"use strict";

const path = require("path");

const baseDataDir = process.env.DATA_DIR || path.join(__dirname, "data");
const sessionName = String(process.env.SESSION_NAME || "default").trim() || "default";

module.exports = {
  botName: "Volt",
  prefix: process.env.BOT_PREFIX || "/",
  admins: String(process.env.BOT_ADMINS || "")
    .split(",")
    .map((id) => id.trim())
    .filter(Boolean),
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
