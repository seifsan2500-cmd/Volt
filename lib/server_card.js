"use strict";

const axios = require("axios");
const { Readable } = require("stream");

async function sendServerCard(api, event, heading, lines, metrics) {
  const body = [heading, "━━━━━━━━━━━━━━━━━━", ...lines].join("\n");
  try {
    const chart = {
      type: "bar",
      data: {
        labels: metrics.map(item => item.label),
        datasets: [{ label: "VOLT SERVER", data: metrics.map(item => item.value), backgroundColor: ["#42a5f5", "#26a69a", "#ab7bd5", "#ffb74d"] }]
      },
      options: {
        legend: { display: false },
        title: { display: true, text: "VOLT SERVER STATUS", fontSize: 24 },
        scales: { yAxes: [{ ticks: { beginAtZero: true } }] }
      }
    };
    const url = "https://quickchart.io/chart?width=1000&height=620&backgroundColor=%23121b2b&format=png&c=" + encodeURIComponent(JSON.stringify(chart));
    const response = await axios.get(url, { responseType: "arraybuffer", timeout: 12000, maxContentLength: 3 * 1024 * 1024 });
    const image = Buffer.from(response.data);
    if (!image.length || image.length > 3 * 1024 * 1024) throw new Error("invalid image response");
    return api.sendMessage(
      { body, attachment: Readable.from([image]) },
      event.threadID,
      undefined,
      event.messageID
    );
  } catch (error) {
    console.warn("[VOLT SERVER CARD] Image unavailable:", error?.message || error);
    return api.sendMessage(body + "\n\nتعذر إنشاء الصورة حالياً؛ هذه هي المعلومات نصياً.", event.threadID, undefined, event.messageID);
  }
}

module.exports = { sendServerCard };
