"use strict";

const { spawn } = require("child_process");
const yts = require("yt-search");
const fs = require("fs");
const path = require("path");

const CACHE_DIR = path.join(path.resolve(process.env.FELIX_DATA_DIR || path.resolve(__dirname, "..")), "media-cache");
const YTDLP = process.env.YTDLP_PATH || "yt-dlp";
const MAX_MINS = 8;

fs.mkdirSync(CACHE_DIR, { recursive: true });

function download(url, base) {
  return new Promise((resolve, reject) => {
    const out = `${base}.%(ext)s`;
    const proc = spawn(YTDLP, [url, "-x", "--audio-format", "mp3", "--no-playlist", "-o", out, "--socket-timeout", "30", "--retries", "3"], { stdio: ["ignore", "ignore", "pipe"] });
    let err = "";
    const timer = setTimeout(() => { try { proc.kill("SIGKILL"); } catch {} reject(new Error("timeout")); }, 240000);
    proc.stderr.on("data", (d) => { if (err.length < 3000) err += d; });
    proc.on("error", (e) => { clearTimeout(timer); reject(new Error(e.code === "ENOENT" ? "yt-dlp غير مثبت على السيرفر" : e.message)); });
    proc.on("close", (code) => {
      clearTimeout(timer);
      const file = `${base}.mp3`;
      code === 0 && fs.existsSync(file) ? resolve(file) : reject(new Error(`yt-dlp ${code}: ${err.slice(-200)}`));
    });
  });
}

module.exports = {
  name: "mu",
  aliases: ["اغنية", "أغنية", "song"],
  description: "بحث وتحميل أغنية من يوتيوب",
  async execute({ api, event, args }) {
    const reply = (t) => api.sendMessage(t, event.threadID, event.messageID);
    const query = args.join(" ").trim();
    if (!query) return reply("❌ اكتب اسم الأغنية. مثال: mu faded");
    let video;
    try {
      const res = await yts(query);
      video = (res.videos || []).find((v) => v.seconds > 0 && v.seconds <= MAX_MINS * 60);
    } catch { return reply("❌ تعذر البحث الآن."); }
    if (!video) return reply(`❌ لا توجد نتائج (الحد الأقصى ${MAX_MINS} دقائق).`);
    const base = path.join(CACHE_DIR, `mu_${Date.now()}`);
    let file;
    try { file = await download(video.url, base); } catch (e) { return reply(`❌ تعذر التحميل: ${String(e.message).slice(0, 150)}`); }
    try {
      await api.sendMessage({ body: `🎵 ${video.title}`, attachment: fs.createReadStream(file) }, event.threadID, event.messageID);
    } catch { await reply("❌ فشل إرسال الملف (قد يكون كبيراً)."); }
    finally { try { fs.unlinkSync(file); } catch {} }
  },
};
