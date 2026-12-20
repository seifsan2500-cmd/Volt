"use strict";

const axios = require("axios");

function validateUrl(raw) {
  let url;
  try { url = new URL(String(raw || "")); } catch { throw new Error("الرابط غير صالح."); }
  if (url.protocol !== "https:") throw new Error("يُسمح بروابط HTTPS فقط.");
  const host = url.hostname.toLowerCase();
  if (host === "localhost" || host.endsWith(".localhost") || host.endsWith(".local") ||
      /^(127\.|10\.|192\.168\.|169\.254\.)/.test(host) ||
      /^172\.(1[6-9]|2\d|3[01])\./.test(host) || host === "0.0.0.0" || host === "::1") {
    throw new Error("لا يمكن استخدام عنوان محلي أو داخلي.");
  }
  return url.toString();
}

module.exports = {
  name: "api",
  aliases: ["ربطapi", "apiurl"],
  description: "ربط Volt بواجهة HTTPS ترجع JSON",
  developerOnly: true,
  async execute({ api, event, args, state }) {
    const reply = text => api.sendMessage(text, event.threadID, undefined, event.messageID);
    const action = String(args[0] || "").toLowerCase();
    const data = state.loadData() || {};

    if (action === "set") {
      let url;
      try { url = validateUrl(args.slice(1).join(" ")); }
      catch (error) { return reply("❌ " + error.message); }
      data.voltApiUrl = url;
      state.saveData(data);
      return reply("✅ تم حفظ رابط API بأمان. استخدم api test لفحصه أو api get لجلب JSON.");
    }

    if (action === "show") {
      return reply(data.voltApiUrl ? "رابط API الحالي:\n" + data.voltApiUrl : "لم يتم ربط API بعد. استخدم: api set https://example.com/api");
    }

    if (action === "clear" || action === "حذف") {
      delete data.voltApiUrl;
      state.saveData(data);
      return reply("تم حذف رابط API المحفوظ.");
    }

    if (action !== "test" && action !== "get") {
      return reply("طريقة الاستخدام:\napi set https://example.com/api\napi test\napi get\napi show\napi clear\n\nيدعم Volt واجهات HTTPS التي ترجع JSON، ولا يشغّل ملفات JavaScript البعيدة.");
    }

    if (!data.voltApiUrl) return reply("لم تحفظ رابطاً بعد. استخدم: api set https://example.com/api");
    let url;
    try { url = validateUrl(data.voltApiUrl); }
    catch (error) { return reply("❌ " + error.message); }

    try {
      const response = await axios.get(url, {
        timeout: 12000,
        maxContentLength: 512 * 1024,
        maxBodyLength: 512 * 1024,
        responseType: "json",
        headers: { Accept: "application/json" },
        validateStatus: status => status >= 200 && status < 300,
      });
      const payload = JSON.stringify(response.data, null, 2);
      if (action === "test") return reply("✅ API يعمل ويرجع استجابة JSON.\nHTTP: " + response.status);
      return reply("📡 استجابة API:\n" + (payload.length > 3200 ? payload.slice(0, 3200) + "\n… تم اختصار النتيجة." : payload));
    } catch (error) {
      const status = error.response?.status;
      return reply("❌ فشل الاتصال بـ API" + (status ? " (HTTP " + status + ")" : "") + ": " + String(error.message || error).slice(0, 180));
    }
  },
};
