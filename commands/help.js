"use strict";

const sections = [
  ["👑 أوامر المالك والإدارة", [
    ["owner", "عرض المالك الأساسي ومعرّفه وبقية المالكين."],
    ["addowner [ID]", "منح صلاحيات المالك لحساب آخر. للمطوّر الأساسي فقط."],
    ["delowner [ID]", "إزالة مالك إضافي. لا يمكن إزالة المطوّر الأساسي."],
    ["addadmin [ID]", "إضافة أدمن للبوت."],
    ["deladmin [ID]", "إزالة أدمن من البوت."],
    ["admins", "عرض معرّفات المالكين والأدمن."],
    ["setprefix [symbol]", "تغيير بادئة الأوامر، مثال: /setprefix !."],
    ["reset", "إعادة إعدادات هذه المحادثة دون حذف المالكين أو الأدمن أو البادئة."]
  ]],
  ["🤖 أوامر الأتمتة", [
    ["nm [text]", "Save and protect a group name. The bot restores the saved name if someone changes it. Use /nm off to stop name protection."],
    ["nm off", "Stop group-name protection and remove the saved name."],
    ["volt ايقاف", "إيقاف Volt بصمت في المحادثة الحالية."],
    ["volt رسالة هروب [text]", "حفظ رسالة هروب مشتركة بين الجلسات؛ تُرسل بعد توقف Volt لمدة 16 دقيقة."],
    ["دورة Volt", "بعد إرسال 3 رسائل متتالية يتوقف 16 دقيقة ثم يرسل رسالة الهروب المحفوظة، وبعدها يستأنف المؤقتات."],
    ["volt ايدي", "عرض قائمة المعرّفات المحفوظة (حتى 15)."],
    ["volt ايدي اضافة [ID]", "إضافة معرّف إلى القائمة المحفوظة."],
    ["volt ايدي حذف [ID] / حذف الكل", "حذف معرّف أو مسح القائمة؛ إذا كتب أحد هذه الحسابات في المجموعة يتوقف Volt 16 دقيقة ثم يرسل رسالة الهروب."],
    ["nick [text]", "Set the chosen nickname for group members and keep restoring it automatically. The bot and developer accounts are excluded. Use /nick off to stop."],
    ["nick off", "Stop nickname protection and remove the saved nickname; current nicknames are not changed by the stop command."],
    ["صامت تفعيل / صامت ايقاف", "للمطوّر: إخفاء رسائل التأكيد الخاصة بأوامر الكنيات."],
    ["angel [text] [min] [max]", "Send the chosen text repeatedly at random intervals between the minimum and maximum. Add ث for seconds or د for minutes, for example /angel Hello 10ث 2د. Also accepts s and m."],
    ["angel off", "Stop the random message sender in the current chat."],
    ["engine", "Manage the repeating-message engine: /engine message [text], /engine interval 30s, /engine start, /engine stop, /engine status, /engine clear."],
    ["autoreply [text 1 | text 2]", "Developer-only: save one or more reply texts separated by |. The bot randomly chooses one reply for each incoming message in chats where auto-reply is enabled."],
    ["autoreply on", "Enable random auto-replies in the current chat. A random saved reply is sent for every incoming message, including commands."],
    ["autoreply off", "Disable automatic replies in the current chat."],
    ["autoreply list", "Show the reply texts currently saved by the developer."],
    ["autoreply clear", "Developer-only: delete all saved auto-reply texts."],
    ["setavatar", "Change the bot's profile picture by replying to an image with this command, or by attaching an image."],
    ["out", "Make the bot leave the current group. This command is developer-only."]
  ]],
  ["💬 أوامر التفاعل", [
    ["help", "عرض قائمة الأوامر وطريقة استخدامها."],
    ["تفاعل [emoji]", "بالرد على رسالة، أضف 🇷🇸 أو 🪽 أو 💠 أو 🇩🇪."],
    ["ping", "قياس سرعة استجابة البوت."],
    ["info", "عرض اسم المحادثة ومعرّفها ونوعها وعدد أعضائها."],
    ["id", "عرض معرّف المحادثة ومعرّفك أو معرّف شخص تحدده."],
    ["profile [ID]", "عرض معلومات حساب مستخدم عبر معرّفه أو منشن."],
    ["say [text]", "إرسال النص الذي تكتبه."],
    ["time", "عرض التاريخ والوقت الحاليين."],
    ["uptime", "عرض مدة تشغيل البوت والذاكرة والمعالج وإصدار Node.js."],
    ["server", "عرض معلومات الخادم والذاكرة والمعالج والمنصة."],
    ["api set [HTTPS URL] / api test / api get", "ربط Volt بواجهة HTTPS ترجع JSON وفحصها وجلب الاستجابة؛ لا ينفّذ JavaScript بعيداً."],
    ["mu [song name]", "البحث عن أغنية وإرسالها بصيغتها الصوتية الأصلية؛ يحتاج yt-dlp مثبتاً على الخادم أو YTDLP_PATH."],
    ["mv [video name]", "البحث عن فيديو وإرساله؛ يحتاج yt-dlp مثبتاً على الخادم أو YTDLP_PATH ويدعم الملفات حتى 24MB."]
  ]],
  ["🎉 أوامر الترفيه (10)", [
    ["نكتة", "إرسال نكتة عشوائية."],
    ["حكمة", "إرسال حكمة عشوائية."],
    ["فزورة", "لغز مع الحل."],
    ["تحدي", "تحدٍ خفيف للمجموعة."],
    ["حقيقة", "معلومة ممتعة."],
    ["حظ", "رسالة حظ عشوائية."],
    ["هلتعلم", "معلومة هل تعلم."],
    ["شعر", "إرسال بيت شعر."],
    ["سؤال", "سؤال للنقاش."],
    ["لقب", "اختيار لقب عشوائي."]
  ]],
  ["📋 إدارة المحادثات", [
    ["chats", "عرض المحادثات والمجموعات المتاحة للحساب."],
    ["chatinfo [ID]", "عرض تفاصيل المحادثة الحالية أو محادثة أخرى."],
    ["send [ID] [text]", "إرسال رسالة إلى معرّف محادثة محدد."],
    ["chathelp", "عرض شرح مختصر لأوامر إدارة المحادثات."]
  ]],
  ["⚙️ إعدادات البوت", [
    ["status", "عرض حالة البوت ومدة التشغيل والإحصاءات."],
    ["session", "عرض معلومات جلسة تسجيل الدخول والذاكرة."],
    ["settings", "عرض إعدادات البوت الحالية."],
    ["prefix", "عرض بادئة الأوامر الحالية."],
    ["logs", "عرض السجلات والأخطاء."],
    ["backup", "إنشاء نسخة احتياطية من الإعدادات."],
    ["restore [file]", "استعادة أحدث نسخة احتياطية."],
    ["open", "فتح الأوامر العامة (للمطوّر فقط)."],
    ["close", "تقييد استخدام الأوامر (للمطوّر فقط)."],
    ["setbio [text]", "تغيير نبذة حساب البوت أو حذفها."],
    ["unsend", "حذف رسالة للبوت عبر الرد عليها بهذا الأمر."],
    ["صامت تفعيل", "للمطوّر فقط: تنفيذ الأوامر دون رسائل تأكيد."],
    ["صامت ايقاف", "إيقاف الوضع الصامت."],
    ["اوامر", "إرسال قائمة الأوامر مع صورة Volt."]
  ]]
];

module.exports = (api, event, args, start, loadData, saveData, timers, config, hosting, sent, botID, builtins = [], custom = []) => {
  const prefix = String((loadData() || {}).prefix || "/");
  const available = new Set([...builtins, ...custom].map(String));
  const botName = String(config?.BOT_NAME || "𝐅̷̸̳̿𝐄̷̸̴̸̵̴̶̵̺̱̰𝐋̷̸̧̰̦̰𝐈̷̸̚𝐗̷̸̳̿ 『🇩🇪』");
  const lines = [`🪽━━━━━━━━━━ VOLT ━━━━━━━━━━👑`, "                    دليل الأوامر", "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"];
  for (const [title, entries] of sections) {
    const active = entries.filter(([name]) => available.has(name.split(/[\s/]/, 1)[0]));
    if (!active.length) continue;
    lines.push("", title, "────────────────────────────────────────");
    for (const [name, description] of active) lines.push(`${prefix}${name} — ${description}`);
  }
  const documented = sections.flatMap(([, entries]) => entries.map(([name]) => name.split(/[\s/]/, 1)[0]));
  const extra = [...new Set(custom)].filter(name => !documented.includes(name)).sort();
  if (extra.length) lines.push("", "أوامر إضافية", ...extra.map(name => `${prefix}${name}`));
  lines.push("", "التفاعل التلقائي: بعد كل 500 رسالة في المجموعة، يضيف Volt تفاعلاً عشوائياً إلى رسالة المطوّر التالية.");
  lines.push("", "المطوّر", `الاسم: ${config?.DEV_NAME || "VOLT المطوّر"}`, `رابط فيسبوك: ${config?.DEV_PROFILE_URL || "غير محدد"}`);
  lines.push("", "الموسيقى: /mu [اسم الأغنية] — يتطلب yt-dlp وFFmpeg.", "المحرّك: حدّد الرسالة والفاصل الزمني قبل التشغيل.", "وحدات angel: ث = ثوانٍ، د = دقائق (ويقبل s وm).", "الرد التلقائي: أضف الردود وافصل بينها بعلامة | ثم فعّله في المحادثة.");
  return api.sendMessage(lines.join("\n"), event.threadID);
};
