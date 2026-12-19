"use strict";

// Native implementations of the basic FELIX-style commands.
// Signature (FELIX style): fn(api, event, args, startTime, loadData, saveData, timers, config, ...)
// args[0] is the command name.
const fs = require("fs");
const path = require("path");
const os = require("os");
const logbuffer = require("../lib/logbuffer");

const TZ = process.env.BOT_TZ || "Asia/Riyadh";

function say(api, event, text) {
  return api.sendMessage(String(text), String(event.threadID), event.messageID);
}

function parseInterval(text) {
  const m = String(text || "").trim().toLowerCase().match(/^(\d+(?:\.\d+)?)\s*(ms|s|sec|m|min|h|ث|د|س)?$/);
  if (!m) return null;
  const n = Number(m[1]);
  const unit = m[2] || "s";
  const mult = { ms: 1, s: 1000, sec: 1000, "ث": 1000, m: 60000, min: 60000, "د": 60000, h: 3600000, "س": 3600000 }[unit];
  return Math.round(n * mult);
}

// setTimeout that supports delays beyond 2^31 ms; returns { clear() }.
function longTimeout(fn, ms) {
  const MAX = 2 ** 31 - 1;
  let timer = null;
  let stopped = false;
  const step = (left) => {
    if (stopped) return;
    if (left > MAX) timer = setTimeout(() => step(left - MAX), MAX);
    else timer = setTimeout(() => { if (!stopped) fn(); }, Math.max(0, left));
  };
  step(Number(ms) || 0);
  return { clear() { stopped = true; clearTimeout(timer); } };
}

// target user from: reply, mention, numeric id argument
function targetId(event, args) {
  if (event.messageReply?.senderID) return String(event.messageReply.senderID);
  const mention = Object.keys(event.mentions || {})[0];
  if (mention) return String(mention);
  const num = (args || []).find((a) => /^\d{5,25}$/.test(a));
  return num || "";
}

function listEdit(key, add) {
  return async (api, event, args, _s, loadData, saveData, _timers, config) => {
    const id = targetId(event, args.slice(1));
    if (!/^[0-9]{5,25}$/.test(id)) return say(api, event, `اكتب معرّف Facebook صحيحاً (5 إلى 25 رقماً)، أو منشن/رد على الشخص.\nمثال: ${args[0]} 1000123456789`);
    const data = loadData();
    const list = new Set((data[key] || []).map(String));
    if (add) list.add(id); else list.delete(id);
    data[key] = [...list];
    saveData(data);

    // Keep bot-wide admins in the shared DATA_DIR file so every session sees the change.
    if (key === "admins" && (config?.GLOBAL_DATA_DIR || config?.DATA_DIR)) {
      const file = path.join((config.GLOBAL_DATA_DIR || config.DATA_DIR), "admins.json");
      let globalAdmins = [];
      try { globalAdmins = JSON.parse(fs.readFileSync(file, "utf8")); } catch {}
      const shared = new Set(Array.isArray(globalAdmins) ? globalAdmins.map(String) : []);
      if (add) shared.add(id); else shared.delete(id);
      fs.mkdirSync(path.dirname(file), { recursive: true });
      const temp = `${file}.${process.pid}.tmp`;
      fs.writeFileSync(temp, JSON.stringify([...shared], null, 2), { mode: 0o600 });
      fs.renameSync(temp, file);
    }
    return say(api, event, `${add ? "✅ تمت إضافة" : "✅ تمت إزالة"} ${id} ${add ? "إلى" : "من"} ${key === "owners" ? "المالكين" : "الأدمن"}.`);
  };
}

const listShow = (key, title) => async (api, event, _a, _s, loadData, _save, _timers, config) => {
  const local = loadData()[key] || [];
  let list = local.map(String);
  if (key === "admins" && (config?.GLOBAL_DATA_DIR || config?.DATA_DIR)) {
    try {
      const shared = JSON.parse(fs.readFileSync(path.join((config.GLOBAL_DATA_DIR || config.DATA_DIR), "admins.json"), "utf8"));
      if (Array.isArray(shared)) list = [...new Set([...list, ...shared.map(String)])];
    } catch {}
  }
  return say(api, event, list.length ? `${title}:\n${list.map((x, i) => `${i + 1}. ${x}`).join("\n")}` : `القائمة فارغة (${title}).`);
};

const commands = {
  addadmin: listEdit("admins", true),
  deladmin: listEdit("admins", false),
  addowner: listEdit("owners", true),
  delowner: listEdit("owners", false),
  admins: listShow("admins", "الأدمن"),
  owner: listShow("owners", "المالكون"),

  async id(api, event, args) {
    const target = targetId(event, args.slice(1));
    const lines = [`🆔 ID المحادثة: ${event.threadID}`, `🆔 ID الشخص: ${target || event.senderID}`];
    return say(api, event, lines.join("\n"));
  },

  async say(api, event, args) {
    const text = args.slice(1).join(" ").trim();
    if (!text) return say(api, event, "اكتب النص بعد الأمر.");
    return api.sendMessage(text, String(event.threadID));
  },

  async send(api, event, args) {
    const [, thread, ...rest] = args;
    const text = rest.join(" ").trim();
    if (!/^\d{5,25}$/.test(thread || "") || !text) return say(api, event, "الاستخدام: send [ID المحادثة] [النص]");
    await api.sendMessage(text, thread);
    return say(api, event, "✅ تم الإرسال.");
  },

  async time(api, event) {
    const d = new Date();
    const date = new Intl.DateTimeFormat("ar", { timeZone: TZ, dateStyle: "full" }).format(d);
    const time = new Intl.DateTimeFormat("ar", { timeZone: TZ, timeStyle: "medium" }).format(d);
    return say(api, event, `🕒 ${time}\n📅 ${date}\n(${TZ})`);
  },

  async status(api, event, _a, startTime, loadData, _s, _t, config) {
    const sec = Math.floor((Date.now() - startTime) / 1000);
    const fmt = `${Math.floor(sec / 3600)}س ${Math.floor((sec % 3600) / 60)}د ${sec % 60}ث`;
    const data = loadData();
    return say(api, event, [
      `⚡ ${config?.BOT_NAME || "VOLT"} — الحالة`,
      `• أبتايم البوت: ${fmt}`,
      `• الوضع: ${data.publicMode === false ? "🔒 للمطور فقط" : "🔓 للجميع"}`,
      `• الرام: ${(process.memoryUsage().rss / 1048576).toFixed(1)} MB`,
      `• النظام: ${os.platform()} | Node ${process.version}`,
    ].join("\n"));
  },

  async settings(api, event, _a, _s, loadData, _sv, _t, config) {
    const d = loadData();
    return say(api, event, [
      "⚙️ الإعدادات",
      `• البادئة: ${d.prefix || config?.PREFIX || "/"}`,
      `• الوضع: ${d.publicMode === false ? "للمطور فقط" : "للجميع"}`,
      `• المالكون: ${(d.owners || []).length} | الأدمن: ${(d.admins || []).length}`,
    ].join("\n"));
  },

  async setprefix(api, event, args, _s, loadData, saveData) {
    const p = (args[1] || "").trim();
    if (!p || p.length > 3) return say(api, event, "الاستخدام: setprefix [رمز من 1 إلى 3 أحرف] — مثال: setprefix !");
    const d = loadData(); d.prefix = p; saveData(d);
    return say(api, event, `✅ تم تغيير البادئة إلى: ${p}`);
  },

  async prefix(api, event, _a, _s, loadData, _sv, _t, config) {
    return say(api, event, `البادئة الحالية: ${loadData().prefix || config?.PREFIX || "/"}`);
  },

  async chatinfo(api, event) {
    const info = await api.getThreadInfo(String(event.threadID)).catch(() => ({}));
    const members = info.participantIDs?.length || info.userInfo?.length || 0;
    return say(api, event, [
      `💬 ${info.threadName || info.name || "بدون اسم"}`,
      `• ID: ${event.threadID}`,
      `• الأعضاء: ${members}`,
      `• الأدمن: ${(info.adminIDs || []).length}`,
      `• النوع: ${event.isGroup === false ? "خاص" : "مجموعة"}`,
    ].join("\n"));
  },

  async chats(api, event) {
    const list = await api.getThreadList(15, null, ["INBOX"]).catch(() => []);
    if (!list.length) return say(api, event, "لا توجد محادثات.");
    return say(api, event, list.map((t, i) => `${i + 1}. ${t.name || t.threadName || "—"} (${t.threadID})`).join("\n"));
  },

  async chathelp(api, event) {
    return say(api, event, "أوامر المحادثة: nm (اسم المجموعة)، nick (الكنيات)، addlock (حفظ الأعضاء)، kick، id، chatinfo. اكتب help للقائمة الكاملة.");
  },

  async logs(api, event, args) {
    const n = Math.min(40, Math.max(1, Number(args[1]) || 15));
    const lines = logbuffer.tail(n);
    return say(api, event, lines.length ? lines.join("\n").slice(-1800) : "لا توجد سجلات.");
  },

  async profile(api, event, args) {
    const id = targetId(event, args.slice(1)) || String(event.senderID);
    const info = await api.getUserInfo([id]).catch(() => null);
    const u = info && (info[id] || (Array.isArray(info) ? info[0] : null)) || {};
    return say(api, event, `👤 ${u.name || "غير معروف"}\n🆔 ${id}\nhttps://facebook.com/${id}`);
  },

  async reset(api, event, _a, _s, loadData, saveData, timers) {
    const tid = String(event.threadID);
    for (const [k, v] of Object.entries(timers || {})) {
      if (String(v?.threadID || "") === tid || k === tid) { try { v.stop?.(); v.clear?.(); clearTimeout(v); clearInterval(v); } catch {} delete timers[k]; }
    }
    const d = loadData();
    if (d.threads) delete d.threads[tid];
    if (d.autoreply?.threads) delete d.autoreply.threads[tid];
    if (d.addlock?.groups) delete d.addlock.groups[tid];
    saveData(d);
    try { await require("../events/name_guard").runCommand({ api: { setTitle() {} }, event, args: ["off"] }); } catch {}
    return say(api, event, "✅ تم إعادة ضبط إعدادات هذه المحادثة.");
  },

  async backup(api, event, _a, _s, loadData, _sv, _t, config) {
    const dir = (config?.GLOBAL_DATA_DIR || config?.DATA_DIR);
    if (!dir) return say(api, event, "تعذر تحديد مجلد البيانات.");
    const snap = {};
    for (const f of fs.readdirSync(dir).filter((x) => x.endsWith(".json") && !x.startsWith("backup_"))) {
      try { snap[f] = JSON.parse(fs.readFileSync(path.join(dir, f), "utf8")); } catch {}
    }
    const name = `backup_${Date.now()}.json`;
    fs.writeFileSync(path.join(dir, name), JSON.stringify(snap));
    return say(api, event, `✅ تم النسخ الاحتياطي (${Object.keys(snap).length} ملف): ${name}`);
  },

  async restore(api, event, _a, _s, _l, _sv, _t, config) {
    const dir = (config?.GLOBAL_DATA_DIR || config?.DATA_DIR);
    const files = dir ? fs.readdirSync(dir).filter((f) => /^backup_\d+\.json$/.test(f)).sort() : [];
    if (!files.length) return say(api, event, "لا توجد نسخة احتياطية.");
    const snap = JSON.parse(fs.readFileSync(path.join(dir, files[files.length - 1]), "utf8"));
    for (const [f, v] of Object.entries(snap)) fs.writeFileSync(path.join(dir, path.basename(f)), JSON.stringify(v, null, 2));
    return say(api, event, `✅ تمت الاستعادة من ${files[files.length - 1]}.`);
  },

  // angel [text] [min] [max] | angel off — sends text repeatedly at random intervals
  async angel(api, event, args, _s, _l, _sv, timers) {
    const tid = String(event.threadID);
    const key = `angel_${tid}`;
    const stop = () => { if (timers[key]) { timers[key].stopped = true; timers[key].t?.clear(); delete timers[key]; return true; } return false; };
    const rest = args.slice(1);
    if (!rest.length) return say(api, event, "الاستخدام: angel [النص] [أقل وقت] [أعلى وقت] — مثال: angel hello 10ث 2د\nللإيقاف: angel off");
    if (["off", "ايقاف", "إيقاف"].includes(rest[0].toLowerCase())) return say(api, event, stop() ? "✅ تم إيقاف الإرسال." : "غير مفعّل.");
    let max = parseInterval(rest[rest.length - 1]);
    let min = rest.length > 2 ? parseInterval(rest[rest.length - 2]) : null;
    let take = 0;
    if (max !== null && min !== null) take = 2; else if (max !== null && rest.length > 1) { min = max; take = 1; } else { min = 30000; max = 120000; }
    const text = rest.slice(0, rest.length - take).join(" ");
    if (!text) return say(api, event, "اكتب النص.");
    if (min > max) [min, max] = [max, min];
    min = Math.max(5000, min);
    max = Math.max(min, max);
    stop();
    const job = { threadID: tid, stopped: false };
    const loop = () => {
      if (job.stopped) return;
      job.t = longTimeout(async () => {
        if (job.stopped) return;
        try { await api.sendMessage(text, tid); } catch (e) { console.error("angel:", e?.message || e); }
        loop();
      }, min + Math.random() * (max - min));
    };
    timers[key] = job;
    loop();
    return say(api, event, `✅ بدأ الإرسال كل ${Math.round(min / 1000)}–${Math.round(max / 1000)} ثانية.`);
  },

  // autoreply [text 1 | text 2] | on | off | list | clear
  async autoreply(api, event, args, _s, loadData, saveData) {
    const d = loadData();
    const ar = d.autoreply = d.autoreply || { texts: [], threads: {} };
    ar.threads = ar.threads || {};
    const tid = String(event.threadID);
    const sub = (args[1] || "").toLowerCase();
    if (sub === "on") { ar.threads[tid] = true; saveData(d); return say(api, event, "✅ تم تفعيل الرد التلقائي في هذه المحادثة."); }
    if (sub === "off") { delete ar.threads[tid]; saveData(d); return say(api, event, "✅ تم إيقاف الرد التلقائي."); }
    if (sub === "clear") { ar.texts = []; saveData(d); return say(api, event, "✅ تم حذف كل الردود."); }
    if (sub === "list" || !sub) return say(api, event, ar.texts.length ? ar.texts.map((t, i) => `${i + 1}. ${t}`).join("\n") : "لا توجد ردود. الاستخدام: autoreply نص1 | نص2");
    ar.texts = args.slice(1).join(" ").split("|").map((t) => t.trim()).filter(Boolean).slice(0, 50);
    saveData(d);
    return say(api, event, `✅ تم حفظ ${ar.texts.length} رد. فعّله بـ autoreply on`);
  },
};

module.exports = { ...commands, parseInterval, longTimeout };
