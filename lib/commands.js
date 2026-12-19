"use strict";

const fs = require("fs");
const path = require("path");

// Commands that only developers/owners may run.
const DEVELOPER_ONLY = new Set([
  "addowner", "delowner", "addadmin", "deladmin", "setprefix", "prefix", "reset", "autoreply",
  "addlock", "setavatar", "setbio", "out", "open", "close", "backup", "restore", "session", "control",
]);

function adapt(mod, file) {
  const base = path.basename(file, ".js").toLowerCase();
  if (typeof mod === "function") {
    // FELIX style: fn(api, event, args, startTime, loadData, saveData, timers, config, hostingInfo, sent, botId, ...)
    if (typeof mod.run === "function" && !mod.length) mod = { config: mod.config || {}, run: mod.run };
    else {
      return {
        name: base,
        aliases: (mod.aliases || []).map(String),
        developerOnly: DEVELOPER_ONLY.has(base),
        execute: (c) => mod(
          c.api, c.event, [base, ...c.args], c.state.startTime, c.state.loadData, c.state.saveData,
          c.state.timers, c.state.legacyConfig, c.state.hostingInfo, c.state.botSentMessages, c.botId,
          c.state.builtInNames, c.state.customNames, c.state.commandTable, c.state.access
        ),
      };
    }
  }
  if (mod && typeof mod === "object") {
    const cfg = mod.config || {};
    const handler = mod.execute || mod.run || mod.onStart;
    if (typeof handler !== "function") throw new Error("no execute/run/onStart function");
    const name = String(mod.name || cfg.name || base).toLowerCase();
    const aliases = [...(mod.aliases || []), ...(cfg.aliases || [])].map((a) => String(a).toLowerCase());
    // always reachable by file name too
    if (base !== name) aliases.push(base);
    return {
      name,
      aliases,
      developerOnly: Boolean(mod.developerOnly) || DEVELOPER_ONLY.has(name) || DEVELOPER_ONLY.has(base),
      adminOnly: Boolean(mod.adminOnly),
      groupAdminOnly: cfg.hasPermssion === 1 || cfg.role === 1,
      allowWithoutPrefix: mod.allowWithoutPrefix,
      execute: (c) => handler.call(mod, {
        api: c.api, event: c.event, args: c.args, rawBody: c.rawBody, config: c.config,
        commands: c.commands, botId: c.botId, state: c.state,
        message: { reply: (d) => c.api.sendMessage(d, c.event.threadID, c.event.messageID) },
      }),
    };
  }
  throw new Error("unsupported export type");
}

function loadCommands(dir, log = console) {
  const table = new Map();
  const loaded = [];
  const failed = [];
  if (!fs.existsSync(dir)) return { table, loaded, failed };
  for (const file of fs.readdirSync(dir).filter((f) => f.endsWith(".js")).sort()) {
    try {
      const cmd = adapt(require(path.resolve(dir, file)), file);
      table.set(cmd.name, cmd);
      for (const alias of cmd.aliases) if (!table.has(alias)) table.set(alias, cmd);
      loaded.push(cmd.name);
    } catch (err) {
      failed.push(`${file}: ${String(err.message).split("\n")[0]}`);
    }
  }
  log.log(`[أوامر] تم تحميل ${loaded.length} أمر` + (failed.length ? ` | تعذر تحميل ${failed.length}` : ""));
  for (const f of failed) log.log(`[أوامر] ✗ ${f}`);
  return { table, loaded, failed };
}

// Plain object of FELIX-style functions, for commands (control) that call other commands by name.
function toFelixTable(table, state) {
  const out = {};
  for (const [name, cmd] of table) {
    out[name] = (api, event, args, _start, _ld, _sd, _t, config, _h, _s, botId, _b, _c, _cmds, access) =>
      cmd.execute({
        api, event, args: Array.isArray(args) ? args.slice(1) : [], rawBody: String(event?.body || ""),
        config, commands: table, botId, state: { ...state, access: access || state.access },
      });
  }
  return out;
}

module.exports = { loadCommands, adapt, toFelixTable, DEVELOPER_ONLY };
