"use strict";

const nameGuard = require("../events/name_guard");

module.exports = {
  name: "nm",
  aliases: ["اسم"],
  description: "تغيير اسم المجموعة وحمايته أو ضبط مؤقت الإعادة",
  adminOnly: false,
  allowWithoutPrefix: true,
  async execute({ api, event, args }) {
    await nameGuard.runCommand({ api, event, args });
  },
};
