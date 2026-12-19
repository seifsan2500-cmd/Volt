"use strict";

const { MAX_PEOPLE, bucket, resolveUserId, addMissing } = require("../lib/addlock");

const HELP = [
  "🔐 addlock — حفظ الأشخاص وتعويض المغادرين",
  "• addlock [رابط الشخص] — حفظ شخص (حتى 10)",
  "• addlock list — عرض المحفوظين بالترتيب",
  "• addlock del [رقم أو ID] — حذف شخص",
  "• addlock clear — حذف الكل",
  "• addlock on — ينتظر مغادرة أو طرد أي عضو ثم يضيف التالي من المحفوظين بالترتيب",
  "• addlock off — يوقف الانتظار ويضيف كل المحفوظين الناقصين بسرعة (1ms بين كل إضافة)",
].join("\n");

module.exports = {
  name: "addlock",
  aliases: ["ادلوك", "اضافة"],
  description: "حفظ أشخاص وإضافتهم تلقائياً عند مغادرة الأعضاء",
  allowWithoutPrefix: true,
  developerOnly: true,
  async execute({ api, event, args, state }) {
    const tid = String(event.threadID);
    const reply = (t) => api.sendMessage(t, tid, event.messageID);
    if (event.isGroup === false) return reply("⚠️ يعمل في المجموعات فقط.");

    const data = state.loadData();
    const lock = bucket(data);
    const people = lock.people[tid] = lock.people[tid] || [];
    const sub = String(args[0] || "").toLowerCase();

    if (!args.length && !event.messageReply?.senderID && !Object.keys(event.mentions || {}).length) return reply(HELP);

    if (sub === "list" || sub === "قائمة") {
      return reply(people.length
        ? `🔐 المحفوظون (${people.length}/${MAX_PEOPLE}) — الحالة: ${lock.groups[tid]?.on ? "🟢 on" : "⚪ off"}\n${people.map((id, i) => `${i + 1}. ${id}`).join("\n")}`
        : "لا يوجد أحد محفوظ. استخدم: addlock [رابط الشخص]");
    }

    if (sub === "clear" || sub === "مسح") {
      lock.people[tid] = [];
      state.saveData(data);
      return reply("✅ تم حذف كل المحفوظين.");
    }

    if (sub === "del" || sub === "delete" || sub === "حذف") {
      const key = args[1];
      const idx = /^\d{1,2}$/.test(key || "") && Number(key) <= people.length ? Number(key) - 1 : people.indexOf(String(key));
      if (idx < 0) return reply("❌ اكتب رقم الشخص من القائمة أو الـ ID.");
      const [gone] = people.splice(idx, 1);
      state.saveData(data);
      return reply(`✅ تم حذف ${gone}.`);
    }

    if (sub === "on" || sub === "تشغيل") {
      if (!people.length) return reply("❌ احفظ أشخاصاً أولاً: addlock [رابط الشخص]");
      lock.groups[tid] = { on: true, since: Date.now() };
      state.saveData(data);
      return reply(`🟢 addlock يعمل. سأنتظر مغادرة أو طرد أي عضو ثم أضيف التالي من المحفوظين بالترتيب (${people.length} محفوظ).`);
    }

    if (sub === "off" || sub === "ايقاف" || sub === "إيقاف") {
      const wasOn = Boolean(lock.groups[tid]?.on);
      delete lock.groups[tid];
      state.saveData(data);
      if (!people.length) return reply("⚪ تم الإيقاف. لا يوجد محفوظون للإضافة.");
      const { added, failed } = await addMissing(api, tid, people, { gapMs: 1 });
      return reply(
        `⚪ ${wasOn ? "تم إيقاف الانتظار." : "addlock متوقف."} أضفت ${added.length} بسرعة (1ms)` +
        (failed.length ? `، وفشلت إضافة ${failed.length}: ${failed.join(", ")}` : "") +
        (!added.length && !failed.length ? " — كل المحفوظين موجودون في المجموعة." : "")
      );
    }

    // save a person: reply, mention, id, or link
    let id = event.messageReply?.senderID ? String(event.messageReply.senderID) : Object.keys(event.mentions || {})[0];
    if (!id) id = await resolveUserId(api, args.join(" ").split(/\s+/).find((a) => /facebook|fb\.|^\d{5,25}$/i.test(a)) || args[0]);
    if (!id) return reply("❌ تعذر استخراج الشخص من الرابط. أرسل رابط البروفايل أو الـ ID، أو رد على رسالته.");
    if (people.includes(String(id))) return reply("ℹ️ هذا الشخص محفوظ مسبقاً.");
    if (people.length >= MAX_PEOPLE) return reply(`❌ وصلت الحد الأقصى (${MAX_PEOPLE}). احذف أحدهم بـ addlock del [رقم].`);
    people.push(String(id));
    state.saveData(data);
    return reply(`✅ تم حفظ ${id} (${people.length}/${MAX_PEOPLE}).`);
  },
};
