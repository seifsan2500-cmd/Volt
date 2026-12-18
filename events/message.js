"use strict";

module.exports = {
  name: "message",
  async handle({ api, event, config, commands, botId }) {
    if (!event || (event.type !== "message" && event.type !== "message_reply")) {
      return;
    }

    const rawBody = String(event.body || "").trim();
    if (!rawBody) return;

    let cmdName = "";
    let args = [];
    let usedPrefix = false;

    if (rawBody.startsWith(config.prefix)) {
      usedPrefix = true;
      const parts = rawBody.slice(config.prefix.length).trim().split(/\s+/);
      cmdName = (parts.shift() || "").toLowerCase();
      args = parts;
    } else {
      const parts = rawBody.split(/\s+/);
      const first = (parts.shift() || "").toLowerCase();
      // أوامر مسموح تشغيلها بدون بادئة
      if (["volt", "فولت", "nm", "اسم"].includes(first)) {
        cmdName = first;
        args = parts;
      }
    }

    if (!cmdName) return;

    const command = commands.get(cmdName);
    if (!command) return;

    if (!usedPrefix && command.allowWithoutPrefix === false) return;

    const senderId = String(event.senderID || "");
    if (command.adminOnly && !config.admins.includes(senderId)) {
      await api.sendMessage(
        "هذا الأمر مخصص للمشرفين فقط.",
        event.threadID,
        undefined,
        event.messageID
      );
      return;
    }

    await command.execute({
      api,
      event,
      args,
      rawBody,
      config,
      commands,
      botId,
    });
  },
};
