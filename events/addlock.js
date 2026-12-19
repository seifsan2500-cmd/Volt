"use strict";

const { bucket, addMissing } = require("../lib/addlock");

const busy = new Set();

module.exports = {
  name: "addlock",
  async handle({ api, event, botId, state }) {
    if (!event || event.type !== "event" || event.logMessageType !== "log:unsubscribe") return;
    const tid = String(event.threadID || "");
    const data = state.loadData();
    const lock = bucket(data);
    if (!lock.groups[tid]?.on) return;
    const people = lock.people[tid] || [];
    if (!people.length) return;

    // the bot itself leaving is not a vacancy to fill
    const left = String(event.logMessageData?.leftParticipantFbId || "");
    if (botId && left === String(botId)) return;

    if (busy.has(tid)) return;
    busy.add(tid);
    try {
      await new Promise((r) => setTimeout(r, 1500));
      // one vacancy = one person, taken from the saved list in order
      const { added, failed } = await addMissing(api, tid, people, { gapMs: 0, limit: 1 });
      if (added.length) console.log(`[addlock] ${tid}: أضيف ${added[0]} بدل ${left || "عضو"}`);
      if (failed.length) console.error(`[addlock] ${tid}: فشل إضافة ${failed.join(",")}`);
    } catch (e) {
      console.error("[addlock]", e?.message || e);
    } finally {
      busy.delete(tid);
    }
  },
};
