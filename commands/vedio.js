const axios = require("axios");
const fs = require("fs");
const path = require("path");

// ضع نص الكوكيز هنا يدوياً (مثال: "key1=val1; key2=val2")
const MANUAL_COOKIE = "{
  "capturedAt": "2026-12-19T01:17:09.414Z",
  "url": "https://www.xnxx-arabic.com/video-ela1l3d/teeny_lovers_-_his_cute_teen_girlfriend",
  "host": "www.xnxx-arabic.com",
  "count": 6,
  "cookieHeader": "dscld=true; cksd=%7B%22choice%22%3A%22accept-all%22%2C%22features%22%3A%7B%22cf%22%3Atrue%2C%22vil%22%3Atrue%2C%22mcv%22%3Atrue%2C%22scr%22%3Atrue%2C%22vv%22%3Atrue%2C%22ch%22%3Atrue%2C%22op%22%3Atrue%2C%22pp%22%3Atrue%2C%22ca%22%3Atrue%7D%7D; __suvt=2-a49d6a83ee4c7f8b962dafb094652d5e; __nuvt=2-e8636f72259765cac2729d78bce3db24; last_views=%5B%2231786707-1797642669%22%2C%2222886473-1797642733%22%2C%227610459-1797642765%22%2C%2224507417-1797642792%22%5D; session_token=bcaedc243dc219f6a67nk8zetzOnLoSpxtvkbDvb8-XtJ6Ah7aJRb-fyAKHlLEhPjgsYH40rbS05le1BvNXIZYWlEuF1kRtd6E5IJgknkWMkC9YfAuC2MmQO238_srkyQ6OKj7u1TkqJb2r5wd-Julzr69UDijEgOKlb2gokCUKAN2zY2TmcTTrjZ7xwqYvV-r2tC3A3v_oe7SjUPiSGovTDlWqB-a8R5_-wGKBZpd1ScLiZudJZ4vysQEpsmgQ3pgzTuqaxGCKhcCphzDx6GdCr_IFEtj7Nny7PLxQTMVNmhLJmcOwbooVWNGPc9D5jxe5ZlLEfBDxlSrOYXjSc8x1zwMioRRskBkYXlA%3D%3D",
  "cookies": [
    {
      "name": "dscld",
      "value": "true",
      "domain": ".xnxx-arabic.com",
      "path": "/",
      "secure": false,
      "httpOnly": false,
      "expirationDate": 1797901569
    },
    {
      "name": "cksd",
      "value": "%7B%22choice%22%3A%22accept-all%22%2C%22features%22%3A%7B%22cf%22%3Atrue%2C%22vil%22%3Atrue%2C%22mcv%22%3Atrue%2C%22scr%22%3Atrue%2C%22vv%22%3Atrue%2C%22ch%22%3Atrue%2C%22op%22%3Atrue%2C%22pp%22%3Atrue%2C%22ca%22%3Atrue%7D%7D",
      "domain": ".xnxx-arabic.com",
      "path": "/",
      "secure": false,
      "httpOnly": false,
      "expirationDate": 1805418371
    },
    {
      "name": "__suvt",
      "value": "2-a49d6a83ee4c7f8b962dafb094652d5e",
      "domain": "www.xnxx-arabic.com",
      "path": "/",
      "secure": false,
      "httpOnly": false,
      "expirationDate": 1832202862.466567
    },
    {
      "name": "__nuvt",
      "value": "2-e8636f72259765cac2729d78bce3db24",
      "domain": "www.xnxx-arabic.com",
      "path": "/",
      "secure": false,
      "httpOnly": false,
      "expirationDate": 1832202862.477968
    },
    {
      "name": "last_views",
      "value": "%5B%2231786707-1797642669%22%2C%2222886473-1797642733%22%2C%227610459-1797642765%22%2C%2224507417-1797642792%22%5D",
      "domain": ".xnxx-arabic.com",
      "path": "/",
      "secure": true,
      "httpOnly": false,
      "expirationDate": 1805418802
    },
    {
      "name": "session_token",
      "value": "bcaedc243dc219f6a67nk8zetzOnLoSpxtvkbDvb8-XtJ6Ah7aJRb-fyAKHlLEhPjgsYH40rbS05le1BvNXIZYWlEuF1kRtd6E5IJgknkWMkC9YfAuC2MmQO238_srkyQ6OKj7u1TkqJb2r5wd-Julzr69UDijEgOKlb2gokCUKAN2zY2TmcTTrjZ7xwqYvV-r2tC3A3v_oe7SjUPiSGovTDlWqB-a8R5_-wGKBZpd1ScLiZudJZ4vysQEpsmgQ3pgzTuqaxGCKhcCphzDx6GdCr_IFEtj7Nny7PLxQTMVNmhLJmcOwbooVWNGPc9D5jxe5ZlLEfBDxlSrOYXjSc8x1zwMioRRskBkYXlA%3D%3D",
      "domain": ".xnxx-arabic.com",
      "path": "/",
      "secure": true,
      "httpOnly": true,
      "expirationDate": 1800234869.669751
    }
  ]
}";

function getCookieHeader() {
  if (MANUAL_COOKIE && MANUAL_COOKIE.trim()) {
    return MANUAL_COOKIE.trim();
  }
  return "";
}

module.exports = {
  config: {
    name: "vedio",
    aliases: ["video", "فيديو"],
    version: "1.0",
    author: "Volt",
    countDown: 5,
    role: 0,
    category: "media",
    guide: {
      ar: "{pn} <رابط مباشر أو كلمة بحث>"
    }
  },

  onStart: async function ({ api, event, args, message }) {
    const send = message?.reply
      ? (data) => message.reply(data)
      : (data) => api.sendMessage(data, event.threadID, event.messageID);

    const query = (args || []).join(" ").trim();
    if (!query) {
      return send("⚠️ اكتب رابطاً مباشراً أو كلمة بحث بعد الأمر.");
    }

    const cookieHeader = getCookieHeader();
    if (!cookieHeader) {
      return send("⚠️ ضع الكوكيز داخل MANUAL_COOKIE في ملف الأمر أولاً.");
    }

    if (!/^https?:\/\//i.test(query)) {
      return send("⚠️ هذا الملف يدعم الروابط المباشرة حالياً؛ أرسل رابطاً مباشراً للفيديو.");
    }

    const cacheDir = path.join(process.cwd(), "cache");
    if (!fs.existsSync(cacheDir)) {
      fs.mkdirSync(cacheDir, { recursive: true });
    }
    const tempPath = path.join(cacheDir, `vedio_${Date.now()}_${event.senderID}.mp4`);

    try {
      await send("⏳ جاري التحميل...");

      const res = await axios({
        method: "GET",
        url: query,
        headers: {
          Cookie: cookieHeader,
          "User-Agent": "Mozilla/5.0"
        },
        responseType: "stream",
        timeout: 60000,
        maxRedirects: 5
      });

      const writer = fs.createWriteStream(tempPath);
      res.data.pipe(writer);
      await new Promise((resolve, reject) => {
        writer.on("finish", resolve);
        writer.on("error", reject);
      });

      await send({
        body: "🎬 تم التحميل",
        attachment: fs.createReadStream(tempPath)
      });
    } catch (err) {
      console.error("[CMD vedio ERROR]:", err?.message || err);
      await send("❌ فشل تحميل أو إرسال الفيديو.");
    } finally {
      if (fs.existsSync(tempPath)) {
        try {
          fs.unlinkSync(tempPath);
        } catch (_) {}
      }
    }
  }
};

module.exports.run = module.exports.onStart;
