export default async function handler(req, res) {
  const allowedOrigins = [
    "https://lhajmoha.github.io",
    "https://lhajmoha.vercel.app"
  ];
  const origin = req.headers.origin || "";
  const isAllowedOrigin = allowedOrigins.includes(origin);

  if (isAllowedOrigin) {
    res.setHeader("Access-Control-Allow-Origin", origin);
  }
  res.setHeader("Vary", "Origin");
  res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type, X-Requested-With");

  if (req.method === "OPTIONS") {
    return res.status(200).end();
  }

  if (!isAllowedOrigin) {
    return res.status(403).json({ error: "Forbidden origin" });
  }

  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  const webhookUrl = (process.env.DISCORD_WEBHOOK_URL || process.env.SITE_RELAY || "").trim();
  if (!webhookUrl) {
    return res.status(500).json({ error: "Webhook missing" });
  }

  let body = req.body;
  if (typeof body === "string") {
    try {
      body = JSON.parse(body);
    } catch {
      body = {};
    }
  }
  if (!body || typeof body !== "object") {
    body = {};
  }

  const forwarded = req.headers["x-forwarded-for"];
  const ip = forwarded
    ? String(forwarded).split(",")[0].trim()
    : (req.socket?.remoteAddress || "غير معروف");

  const cityRaw = req.headers["x-vercel-ip-city"];
  const countryRaw = req.headers["x-vercel-ip-country"];

  let city = "غير معروفة";
  if (cityRaw) {
    try {
      city = decodeURIComponent(String(cityRaw));
    } catch {
      city = String(cityRaw);
    }
  }

  const country = countryRaw ? String(countryRaw) : "غير معروفة";
  const ua = String(req.headers["user-agent"] || "");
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

  const time = new Date().toLocaleString("fr-MA", { timeZone: "Africa/Casablanca" });
  const page = typeof body.page === "string" && body.page.trim()
    ? body.page.trim().slice(0, 120)
    : "/";

  const defaultEmbed = {
    title: "🔔 زائر جديد دخل للسيت",
    color: 3447003,
    fields: [
      { name: "🌐 عنوان IP", value: `\`${ip || "غير معروف"}\``, inline: true },
      { name: "📍 المكان", value: `${city}, ${country}`, inline: true },
      { name: "📱 الجهاز", value: device || "غير معروف", inline: true },
      { name: "🧭 المتصفح", value: browser || "متصفح آخر", inline: true },
      { name: "📄 الصفحة", value: `\`${page}\``, inline: true },
      { name: "🕒 التوقيت", value: time || "غير معروف", inline: true }
    ]
  };

  const rawEmbeds = Array.isArray(body.embeds) && body.embeds.length
    ? body.embeds
    : [defaultEmbed];

  const embeds = rawEmbeds.slice(0, 5).map((emb) => {
    const safeFields = Array.isArray(emb?.fields)
      ? emb.fields.slice(0, 20).map((f) => {
          const cleanVal = String(f?.value ?? "—").trim();
          return {
            name: String(f?.name || "Info").trim().slice(0, 250) || "Info",
            value: (cleanVal || "—").slice(0, 1000),
            inline: Boolean(f?.inline)
          };
        })
      : [];

    return {
      title: String(emb?.title || "🔔 زائر جديد دخل للسيت").trim().slice(0, 250) || "🔔 زائر جديد دخل للسيت",
      color: typeof emb?.color === "number" ? emb.color : 3447003,
      fields: safeFields,
      timestamp: emb?.timestamp || new Date().toISOString()
    };
  });

  const safeContent = typeof body.content === "string" && body.content.trim()
    ? body.content.trim().slice(0, 1900)
    : undefined;

  try {
    const discordRes = await fetch(webhookUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        content: safeContent,
        embeds
      })
    });

    if (!discordRes.ok) {
      const errText = await discordRes.text().catch(() => "");
      return res.status(502).json({
        error: "Discord failed",
        status: discordRes.status,
        details: errText.slice(0, 300)
      });
    }

    return res.status(200).json({ ok: true });
  } catch (err) {
    return res.status(500).json({
      error: "Server error",
      message: err?.message || "Unknown error"
    });
  }
}
