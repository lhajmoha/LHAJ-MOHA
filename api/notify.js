export default async function handler(req, res) {
  const allowedOrigin = "https://lhajmoha.github.io";
  const origin = req.headers.origin || "";

  res.setHeader("Access-Control-Allow-Origin", allowedOrigin);
  res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");

  if (req.method === "OPTIONS") return res.status(200).end();
  if (origin !== allowedOrigin) return res.status(403).json({ error: "Forbidden origin" });
  if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed" });

  const webhookUrl = process.env.DISCORD_WEBHOOK_URL;
  if (!webhookUrl) return res.status(500).json({ error: "Webhook missing" });

  let body = req.body;
  if (typeof body === "string") {
    try { body = JSON.parse(body); } catch { body = {}; }
  }

  // استخراج الـ IP والموقع من Vercel Headers
  const forwarded = req.headers["x-forwarded-for"];
  const ip = forwarded ? forwarded.split(",")[0].trim() : (req.socket?.remoteAddress || "غير معروف");
  const city = req.headers["x-vercel-ip-city"] ? decodeURIComponent(req.headers["x-vercel-ip-city"]) : "غير معروفة";
  const country = req.headers["x-vercel-ip-country"] || "غير معروفة";

  // تحليل المتصفح ونوع الجهاز من User-Agent
  const ua = req.headers["user-agent"] || "";
  const isMobile = /Mobile|Android|iPhone|iPad/i.test(ua);
  const device = /iPhone/i.test(ua) ? "iPhone"
    : /iPad/i.test(ua) ? "iPad"
    : /Android/i.test(ua) ? "Android"
    : /Windows/i.test(ua) ? "Windows PC"
    : /Mac/i.test(ua) ? "Mac"
    : isMobile ? "Mobile" : "Desktop";

  const browser = /Edg/i.test(ua) ? "Edge"
    : /Chrome/i.test(ua) && !/Edg/i.test(ua) ? "Chrome"
    : /Safari/i.test(ua) && !/Chrome/i.test(ua) ? "Safari"
    : /Firefox/i.test(ua) ? "Firefox"
    : "متصفح آخر";

  // التوقيت بتوقيت المغرب
  const time = new Date().toLocaleString("fr-MA", { timeZone: "Africa/Casablanca" });
  const page = typeof body?.page === "string" ? body.page.slice(0, 120) : "/";

  try {
    const discordRes = await fetch(webhookUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        embeds: [{
          title: "🔔 زائر جديد دخل للسيت",
          color: 3447003,
          fields: [
            { name: "🌐 عنوان IP", value: `\`${ip}\``, inline: true },
            { name: "📍 المكان", value: `${city}, ${country}`, inline: true },
            { name: "📱 الجهاز", value: device, inline: true },
            { name: "🧭 المتصفح", value: browser, inline: true },
            { name: "📄 الصفحة", value: `\`${page}\``, inline: true },
            { name: "🕒 التوقيت", value: time, inline: true }
          ]
        }]
      }),
    });

    if (!discordRes.ok) return res.status(502).json({ error: "Discord failed" });
    return res.status(200).json({ ok: true });
  } catch {
    return res.status(500).json({ error: "Server error" });
  }
}
