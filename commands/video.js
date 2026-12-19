const axios = require("axios");
const fs = require("fs");
const path = require("path");
const { Transform } = require("stream");
const { pipeline } = require("stream/promises");

// مفتاح Pexels من متغير البيئة PEXELS_API_KEY (لا تضعه في الكود)
const VIDEO_API_KEY = process.env.PEXELS_API_KEY || "";

const CACHE_DIR = path.join(path.resolve(process.env.FELIX_DATA_DIR || path.resolve(__dirname, "..")), "media-cache");

// كلمات بحث عشوائية لتنويع النتائج عند عدم تحديد كلمة
const RANDOM_QUERIES = ["nature", "ocean", "city night", "cars", "space", "cats", "rain", "mountains"];

module.exports = {
  config: {
    name: "فيديو",
    aliases: ["video", "vid"],
    version: "1.0",
    author: "Volt",
    countDown: 5,
    role: 0,
    shortDescription: { ar: "إرسال فيديو عشوائي" },
    longDescription: { ar: "يبحث عن فيديو عشوائي عبر API ويرسله داخل المحادثة" },
    category: "media",
    guide: { ar: "{pn} [كلمة بحث اختيارية]" }
  },

  onStart: async function ({ api, event, args, message }) {
    const send = message?.reply
      ? (data) => message.reply(data)
      : (data) => api.sendMessage(data, event.threadID, event.messageID);

    if (!VIDEO_API_KEY) {
      return send("⚠️ لم يتم ضبط مفتاح Pexels بعد. أضف المتغير PEXELS_API_KEY في إعدادات الخدمة.");
    }

    const query = args && args.length > 0
      ? args.join(" ")
      : RANDOM_QUERIES[Math.floor(Math.random() * RANDOM_QUERIES.length)];

    fs.mkdirSync(CACHE_DIR, { recursive: true });
    const safeSender = String(event.senderID || "user").replace(/[^0-9A-Za-z_-]/g, "");
    const tempPath = path.join(CACHE_DIR, `volt_vid_${Date.now()}_${safeSender}.mp4`);

    try {
      await send(`⏳ جاري البحث عن فيديو: "${query}"...`);

      const res = await axios.get("https://api.pexels.com/videos/search", {
        headers: { Authorization: VIDEO_API_KEY },
        params: { query, per_page: 15, page: Math.floor(Math.random() * 3) + 1 },
        timeout: 20000
      });

      const videos = res.data?.videos || [];
      if (!videos.length) return send("❌ لم يتم العثور على فيديوهات مطابقة.");

      const pickedVideo = videos[Math.floor(Math.random() * videos.length)];
      const files = pickedVideo.video_files || [];

      // جودة مناسبة (<= 720p) لتفادي مشاكل حجم الرفع
      const selectedFile =
        files.find((f) => f.quality === "sd" && f.link) ||
        files.find((f) => (f.height || 0) <= 720 && f.link) ||
        files.find((f) => f.link);

      if (!selectedFile?.link) return send("❌ تعذر استخراج رابط تحميل مباشر للفيديو.");

      const streamRes = await axios({ method: "GET", url: selectedFile.link, responseType: "stream", timeout: 60000 });
      let downloaded = 0;
      const maxBytes = 25 * 1024 * 1024;
      const sizeGuard = new Transform({
        transform(chunk, _encoding, callback) {
          downloaded += chunk.length;
          if (downloaded > maxBytes) callback(new Error("VIDEO_TOO_LARGE"));
          else callback(null, chunk);
        }
      });
      await pipeline(streamRes.data, sizeGuard, fs.createWriteStream(tempPath, { flags: "wx" }));

      await send({ body: `🎬 فيديو عشوائي (${query})`, attachment: fs.createReadStream(tempPath) });
    } catch (err) {
      console.error("[CMD فيديو ERROR]:", err?.message || err);
      const status = err?.response?.status;
      let why = err?.message === "VIDEO_TOO_LARGE" ? "حجم الفيديو أكبر من 25 ميغابايت، جرّب البحث عن فيديو أقصر." : (err?.message || String(err));
      if (status === 401 || status === 403) why = "مفتاح Pexels مرفوض (تأكد من PEXELS_API_KEY)";
      else if (status === 429) why = "تجاوزت حد طلبات Pexels";
      else if (status) why = `Pexels أعاد HTTP ${status}`;
      await send(`❌ حدث خطأ أثناء جلب أو إرسال الفيديو.\nالسبب: ${String(why).slice(0, 200)}`);
    } finally {
      try { fs.unlinkSync(tempPath); } catch (_) {}
    }
  }
};
