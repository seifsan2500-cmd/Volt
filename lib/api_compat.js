"use strict";

// Wraps the promise-based fca-prime api so old FCA-style code keeps working:
//  - sendMessage(msg, threadID, [callback], [replyToMessageID]) with callbacks + replies
//  - every other method accepts an optional trailing callback
//  - shows the typing indicator for TYPING_MS before every message
const TYPING_MS = process.env.TYPING_MS != null ? Number(process.env.TYPING_MS) : 3000;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// ---- حماية الحساب: طابور إرسال بفاصل عشوائي، سقف بالدقيقة، منع التكرار، وقاطع عند الحظر ----
const MIN_GAP = Number(process.env.SEND_MIN_GAP_MS || 1200);
const MAX_GAP = Number(process.env.SEND_MAX_GAP_MS || 2800);
const PER_MINUTE = Number(process.env.SEND_PER_MINUTE || 18);
const BLOCK_RE = /checkpoint|blocked|temporarily|spam|1357031|1404078|1545|login_required|not logged in/i;
const BREAKER_MS = 10 * 60000;

function createGuard() {
  let chain = Promise.resolve();
  const stamps = [];
  const recent = new Map();
  let pausedUntil = 0;
  return {
    paused: () => pausedUntil > Date.now(),
    trip(err) { if (BLOCK_RE.test(String(err?.message || err?.error || err))) { pausedUntil = Date.now() + BREAKER_MS; console.error("[حماية] اكتُشف تقييد من فيسبوك — إيقاف الإرسال 10 دقائق."); return true; } return false; },
    dup(threadID, msg) {
      const key = `${threadID}|${msg.body || ""}`;
      if (!msg.body || msg.attachment) return false;
      const now = Date.now(); const last = recent.get(key);
      recent.set(key, now);
      if (recent.size > 200) recent.delete(recent.keys().next().value);
      return Boolean(last && now - last < 5000);
    },
    run(task) {
      const job = chain.then(async () => {
        while (Date.now() < pausedUntil) await sleep(Math.min(5000, pausedUntil - Date.now()));
        const now = Date.now();
        while (stamps.length && now - stamps[0] > 60000) stamps.shift();
        if (stamps.length >= PER_MINUTE) await sleep(60000 - (now - stamps[0]) + 50);
        stamps.push(Date.now());
        await sleep(MIN_GAP + Math.random() * Math.max(0, MAX_GAP - MIN_GAP));
        return task();
      });
      chain = job.catch(() => {});
      return job;
    },
  };
}

function wrapApi(rawApi, { typingMs = TYPING_MS } = {}) {
  const classic = true; // mostakim-fca: sendTypingIndicator(isTyping, tid)، والرد كوسيط رابع
  const guard = createGuard();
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
    if (threadID == null || String(threadID).trim() === "") throw new Error("sendMessage: missing threadID");
    const originalIsText = typeof message === "string";
    const msg = originalIsText ? { body: message } : { ...(message || {}) };
    if (replyTo && !msg.replyToMessageId) msg.replyToMessageId = String(replyTo);
    const noTyping = msg.noTyping === true;
    delete msg.noTyping;
    const outgoing = originalIsText ? message : msg;
    try {
      if (guard.dup(threadID, msg)) return undefined;
      let res;
      await guard.run(async () => {
      if (!noTyping) await typing(threadID);
      if (classic) {
        const rid = msg.replyToMessageId; delete msg.replyToMessageId;
        res = await rawApi.sendMessage(outgoing, String(threadID), () => {}, rid ? String(rid) : undefined);
      } else {
        res = await rawApi.sendMessage(msg, String(threadID));
      }
      });
      if (cb) cb(null, res);
      return res;
    } catch (err) {
      guard.trip(err);
      console.error("[API SEND] sendMessage failed:", err?.stack || err?.message || err);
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
