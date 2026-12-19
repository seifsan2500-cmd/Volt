"use strict";

const fs = require("fs");
const path = require("path");
const help = require("./help");

const IMAGE = path.join(__dirname, "..", "assets", "volt.jpg");

// اوامر — sends the command list together with the Volt image.
module.exports = {
  name: "اوامر",
  aliases: ["أوامر", "commands", "cmds"],
  description: "قائمة الأوامر مع الصورة",
  allowWithoutPrefix: true,
  async execute({ api, event, state }) {
    let text = "";
    const collector = { sendMessage: async (t) => { text = String(t); } };
    await help(collector, event, ["help"], state.startTime, state.loadData, state.saveData, state.timers,
      state.legacyConfig, state.hostingInfo, state.botSentMessages, null, state.builtInNames, state.customNames);
    const msg = { body: text };
    if (fs.existsSync(IMAGE)) msg.attachment = fs.createReadStream(IMAGE);
    return api.sendMessage(msg, event.threadID, event.messageID);
  },
};
