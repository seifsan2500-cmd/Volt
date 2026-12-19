"use strict";

const axios = require("axios");

function send(api, event, text) {
  return api.sendMessage(String(text), String(event.threadID), event.messageID);
}

// Calls an api method whether it is promise-based or callback-based.
function invoke(api, methodName, args, timeoutMs = 30000) {
  const method = api && api[methodName];
  if (typeof method !== "function") return Promise.reject(new Error(`${methodName} is unavailable`));
  return Promise.race([
    Promise.resolve().then(() => method.apply(api, args)),
    new Promise((_, rej) => setTimeout(() => rej(new Error(`${methodName} timed out`)), timeoutMs)),
  ]);
}

async function downloadImage(url) {
  if (!/^https:\/\//i.test(String(url))) throw new Error("image URL must be https");
  const res = await axios.get(url, { responseType: "arraybuffer", timeout: 30000, maxContentLength: 10 * 1024 * 1024 });
  return Buffer.from(res.data);
}

module.exports = { send, invoke, downloadImage };
