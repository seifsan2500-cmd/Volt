"use strict";

const os = require("os");

function formatDuration(seconds) {
  const total = Math.max(0, Math.floor(seconds));
  const days = Math.floor(total / 86400);
  const hours = Math.floor((total % 86400) / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const secs = total % 60;

  const parts = [];
  if (days) parts.push(`${days}ي`);
  if (hours) parts.push(`${hours}س`);
  if (minutes) parts.push(`${minutes}د`);
  parts.push(`${secs}ث`);
  return parts.join(" ");
}

function toMB(bytes) {
  return (bytes / (1024 * 1024)).toFixed(1);
}

module.exports = {
  name: "uptime",
  aliases: ["ابتايم", "up"],
  description: "عرض وقت التشغيل وإصدار Node والرام",
  adminOnly: false,
  async execute({ api, event, config }) {
    const uptimeText = formatDuration(process.uptime());
    const nodeVersion = process.version;
    const rssMB = toMB(process.memoryUsage().rss);
    const freeMB = toMB(os.freemem());
    const totalMB = toMB(os.totalmem());

    const text = [
      `⚡ ${config.botName} — Uptime`,
      `• وقت التشغيل: ${uptimeText}`,
      `• إصدار Node: ${nodeVersion}`,
      `• رام البوت (RSS): ${rssMB} MB`,
      `• رام النظام: ${freeMB} MB متاح / ${totalMB} MB إجمالي`,
    ].join("\n");

    await api.sendMessage(text, event.threadID, undefined, event.messageID);
  },
};
