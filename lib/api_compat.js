"use strict";

// Wraps the promise-based fca-prime api so old FCA-style code keeps working:
//  - sendMessage(msg, threadID, [callback], [replyToMessageID]) with callbacks + replies
//  - every other method accepts an optional trailing callback
//  - shows the typing indicator for TYPING_MS before every message
const TYPING_MS = process.env.TYPING_MS != null ? Number(process.env.TYPING_MS) : 3000;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function wrapApi(rawApi, { typingMs = TYPING_MS, classic = false } = {}) {
  // classic = fca-unofficial style lib (mostakim-fca): sendTypingIndicator(isTyping, tid), reply as 4th arg
  const typeCall = (tid, on) => (classic ? rawApi.sendTypingIndicator(on, String(tid)) : rawApi.sendTypingIndicator(String(tid), on));
  const typing = async (threadID) => {
    if (!typingMs || typeof rawApi.sendTypingIndicator !== "function") return sleep(typingMs || 0);
    const end = Date.now() + typingMs;
    // the library coalesces repeats inside 1s, so refresh just above that
    while (Date.now() < end) {
      try { await typeCall(threadID, true); } catch {}
      await sleep(Math.max(0, Math.min(1100, end - Date.now())));
    }
    try { await typeCall(threadID, false); } catch {}
  };

  async function sendMessage(message, threadID, a3, a4) {
    const cb = typeof a3 === "function" ? a3 : typeof a4 === "function" ? a4 : null;
    const replyTo = [a3, a4].find((v) => typeof v === "string" || typeof v === "number");
    const msg = typeof message === "string" ? { body: message } : { ...(message || {}) };
    if (replyTo && !msg.replyToMessageId) msg.replyToMessageId = String(replyTo);
    const noTyping = msg.noTyping === true;
    delete msg.noTyping;
    try {
      if (!noTyping) await typing(threadID);
      let res;
      if (classic) {
        const rid = msg.replyToMessageId; delete msg.replyToMessageId;
        res = await rawApi.sendMessage(msg, String(threadID), () => {}, rid ? String(rid) : undefined);
      } else {
        res = await rawApi.sendMessage(msg, String(threadID));
      }
      if (cb) cb(null, res);
      return res;
    } catch (err) {
      if (cb) { cb(err); return undefined; }
      throw err;
    }
  }

  const cache = new Map();
  return new Proxy(rawApi, {
    get(target, prop, receiver) {
      if (prop === "sendMessage") return sendMessage;
      if (prop === "__raw") return rawApi;
      const value = Reflect.get(target, prop, receiver);
      if (typeof value !== "function" || typeof prop !== "string") return value;
      if (cache.has(prop)) return cache.get(prop);
      const wrapped = function (...args) {
        const last = args[args.length - 1];
        if (typeof last === "function" && !["listen", "listenMqtt", "stopListening"].includes(prop)) {
          const cb = args.pop();
          return Promise.resolve(value.apply(target, args)).then(
            (res) => { cb(null, res); return res; },
            (err) => { cb(err); }
          );
        }
        return value.apply(target, args);
      };
      cache.set(prop, wrapped);
      return wrapped;
    },
  });
}

module.exports = { wrapApi, sleep };
