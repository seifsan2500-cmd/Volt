"use strict";

const voltAuto = require("../events/volt_auto");

module.exports = {
  name: "volt",
  aliases: ["فولت"],
  description: "إدارة رسائل فولت التلقائية والمؤقتات الأربع",
  adminOnly: false,
  allowWithoutPrefix: true,
  async execute({ api, event, args }) {
    await voltAuto.runCommand({ api, event, args });
  },
};
