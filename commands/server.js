"use strict";
const os = require("os");
const { sendServerCard } = require("../lib/server_card");

function duration(seconds) {
  let n = Math.max(0, Math.floor(seconds));
  const units = [["يوم", 86400], ["ساعة", 3600], ["دقيقة", 60]];
  const out = [];
  for (const [label, size] of units) {
    const value = Math.floor(n / size);
    n %= size;
    if (value) out.push(value + " " + label);
  }
  return out.join(" ") || "أقل من دقيقة";
}
const gb = value => (value / 1024 ** 3).toFixed(2) + " GB";

module.exports = {
  config: { name: "server", aliases: ["سيرفر", "نظام"], version: "3.0.0", author: "Volt", role: 0, description: "صورة معلومات الخادم والذاكرة والمعالج", category: "system" },
  async onStart({ api, event, config }) {
    const cpus = os.cpus() || [];
    const cpu = cpus[0] || {};
    const memory = process.memoryUsage();
    const total = os.totalmem();
    const lines = [
      "⏱️ تشغيل الخادم: " + duration(os.uptime()),
      "🤖 تشغيل البوت: " + duration(process.uptime()),
      "🟢 Node.js: " + process.version,
      "💾 RAM البوت RSS: " + (memory.rss / 1048576).toFixed(1) + " MB",
      "📦 Heap: " + (memory.heapUsed / 1048576).toFixed(1) + " / " + (memory.heapTotal / 1048576).toFixed(1) + " MB",
      "🧠 RAM النظام: " + gb(total - os.freemem()) + " مستخدم / " + gb(total),
      "⚙️ المعالج: " + (cpu.model || "غير معروف"),
      "🔢 الأنوية: " + (cpus.length || "غير معروف"),
      "🌐 المنصة: " + os.platform() + " — " + os.arch(),
      "🤖 الاسم: " + String(config?.botName || config?.BOT_NAME || "VOLT")
    ];
    return sendServerCard(api, event, "🖥️ VOLT — معلومات الخادم", lines, [
      { label: "RAM used MB", value: Math.round((total - os.freemem()) / 1048576) },
      { label: "Bot RSS MB", value: Math.round(memory.rss / 1048576) },
      { label: "Heap MB", value: Math.round(memory.heapUsed / 1048576) },
      { label: "CPU cores", value: cpus.length }
    ]);
  }
};
