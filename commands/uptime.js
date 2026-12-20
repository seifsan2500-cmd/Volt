"use strict";
const os = require("os");
const { sendServerCard } = require("../lib/server_card");

function formatDuration(seconds) {
  let n = Math.max(0, Math.floor(seconds));
  const units = [["يوم", 86400], ["ساعة", 3600], ["دقيقة", 60], ["ثانية", 1]];
  const out = [];
  for (const [label, size] of units) {
    const value = Math.floor(n / size);
    n %= size;
    if (value) out.push(value + " " + label);
  }
  return out.join(" ") || "0 ثانية";
}
const mb = value => (value / 1048576).toFixed(1);

module.exports = {
  name: "uptime",
  aliases: ["ابتايم", "up"],
  description: "صورة مدة تشغيل البوت ومعلومات الأداء",
  adminOnly: false,
  async execute({ api, event, config }) {
    const memory = process.memoryUsage();
    const cpu = (os.cpus()[0] || {}).model || "غير معروف";
    const lines = [
      "⏱️ مدة تشغيل البوت: " + formatDuration(process.uptime()),
      "🟢 إصدار Node.js: " + process.version,
      "💾 RAM العملية: " + mb(memory.rss) + " MB",
      "📦 Heap المستخدم: " + mb(memory.heapUsed) + " / " + mb(memory.heapTotal) + " MB",
      "🧠 RAM النظام المتاح: " + mb(os.freemem()) + " / " + mb(os.totalmem()) + " MB",
      "⚙️ المعالج: " + cpu,
      "🌐 النظام: " + os.platform() + " / " + os.arch(),
      "🤖 البوت: " + String(config?.botName || config?.BOT_NAME || "VOLT")
    ];
    return sendServerCard(api, event, "⚡ VOLT — حالة التشغيل", lines, [
      { label: "Process RSS MB", value: Math.round(memory.rss / 1048576) },
      { label: "Heap MB", value: Math.round(memory.heapUsed / 1048576) },
      { label: "Free RAM MB", value: Math.round(os.freemem() / 1048576) },
      { label: "CPU cores", value: os.cpus().length }
    ]);
  }
};
