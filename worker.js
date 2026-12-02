const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, PATCH, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, X-Requested-With, Authorization",
  "Access-Control-Max-Age": "86400"
};

function parseDeviceAndBrowser(userAgent = "") {
  const ua = String(userAgent || "Unknown");

  let deviceType = "حاسوب (Desktop)";
  if (/tablet|ipad/i.test(ua)) {
    deviceType = "لوحة إلكترونية (Tablet)";
  } else if (/mobile|android|iphone|ipod/i.test(ua)) {
    deviceType = "هاتف (Mobile)";
  }

  let os = "غير معروف";
  if (/windows nt 10|windows nt 11/i.test(ua)) os = "Windows 10/11";
  else if (/windows/i.test(ua)) os = "Windows";
  else if (/android/i.test(ua)) os = "Android";
  else if (/iphone|ipad|ipod/i.test(ua)) os = "iOS";
  else if (/mac os x|macintosh/i.test(ua)) os = "macOS";
  else if (/linux/i.test(ua)) os = "Linux";

  let browser = "غير معروف";
  if (/edg\//i.test(ua)) browser = "Microsoft Edge";
  else if (/opr\//i.test(ua) || /opera/i.test(ua)) browser = "Opera";
  else if (/chrome|crios/i.test(ua)) browser = "Google Chrome";
  else if (/firefox|fxios/i.test(ua)) browser = "Mozilla Firefox";
  else if (/safari/i.test(ua)) browser = "Safari";

  return { deviceType, os, browser, ua };
}

async function readIncomingPayload(request) {
  const contentType = (request.headers.get("Content-Type") || "").toLowerCase();
  const rawText = await request.text().catch(() => "");

  if (!rawText) {
    return {};
  }

  if (contentType.includes("application/json")) {
    try {
      return JSON.parse(rawText);
    } catch {
      return { content: rawText };
    }
  }

  try {
    return JSON.parse(rawText);
  } catch {
    return { content: rawText };
  }
}

function buildVisitorEmbed(request, bodyData = {}) {
  const cf = request.cf || {};

  const ip =
    bodyData.ip ||
    request.headers.get("CF-Connecting-IP") ||
    request.headers.get("X-Forwarded-For")?.split(",")[0]?.trim() ||
    "غير متوفر";

  const city = bodyData.city || cf.city || "غير معروفة";
  const region = bodyData.region || cf.region || "غير معروفة";
  const country = bodyData.country || cf.country || "غير معروفة";

  const lat = bodyData.latitude ?? cf.latitude;
  const lon = bodyData.longitude ?? cf.longitude;
  const hasCoords =
    lat !== undefined &&
    lon !== undefined &&
    lat !== null &&
    lon !== "" &&
    !Number.isNaN(Number(lat)) &&
    !Number.isNaN(Number(lon));

  const mapUrl = hasCoords ? `https://www.google.com/maps?q=${lat},${lon}` : null;

  const userAgent = bodyData.userAgent || request.headers.get("User-Agent") || "";
  const info = parseDeviceAndBrowser(userAgent);

  const locationText = mapUrl
    ? `${city}، ${region}، ${country}\n[فتح الخريطة في Google Maps](${mapUrl})`
    : `${city}، ${region}، ${country}`;

  return {
    username: "LHAJ MOHA • Visitor Alert",
    embeds: [
      {
        title: "🔔 دخول زائر جديد إلى الموقع",
        color: 0x00e5ff,
        fields: [
          {
            name: "🌐 عنوان IP",
            value: `\`${ip}\``,
            inline: true
          },
          {
            name: "💻 الجهاز والنظام",
            value: `${bodyData.deviceType || info.deviceType} — ${bodyData.os || info.os}`,
            inline: true
          },
          {
            name: "🌍 المتصفح",
            value: `${bodyData.browser || info.browser}`,
            inline: true
          },
          {
            name: "📍 المكان والخريطة",
            value: locationText,
            inline: false
          },
          {
            name: "📄 الصفحة / المصدر",
            value: `الصفحة: \`${bodyData.page || "index.html"}\`\nالمصدر: \`${bodyData.referrer || request.headers.get("Referer") || "مباشر"}\``,
            inline: false
          },
          {
            name: "🔍 User-Agent",
            value: `\`${info.ua.slice(0, 900)}\``,
            inline: false
          }
        ],
        timestamp: new Date().toISOString()
      }
    ]
  };
}

export default {
  async fetch(request, env) {
    if (request.method === "OPTIONS") {
      return new Response(null, {
        status: 204,
        headers: CORS_HEADERS
      });
    }

    if (request.method === "GET") {
      return new Response(
        JSON.stringify({ ok: true, status: "Worker online" }),
        {
          status: 200,
          headers: {
            "Content-Type": "application/json; charset=utf-8",
            ...CORS_HEADERS
          }
        }
      );
    }

    try {
      if (!env.DISCORD_WEBHOOK) {
        return new Response(
          JSON.stringify({ ok: false, error: "DISCORD_WEBHOOK is not configured" }),
          {
            status: 500,
            headers: {
              "Content-Type": "application/json; charset=utf-8",
              ...CORS_HEADERS
            }
          }
        );
      }

      const incoming = await readIncomingPayload(request);

      const discordPayload =
        incoming &&
        (incoming.content || (Array.isArray(incoming.embeds) && incoming.embeds.length > 0))
          ? incoming
          : buildVisitorEmbed(request, incoming);

      const discordRes = await fetch(env.DISCORD_WEBHOOK, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(discordPayload)
      });

      if (!discordRes.ok) {
        const errText = await discordRes.text();
        return new Response(
          JSON.stringify({ ok: false, error: `Discord error: ${errText}` }),
          {
            status: 502,
            headers: {
              "Content-Type": "application/json; charset=utf-8",
              ...CORS_HEADERS
            }
          }
        );
      }

      return new Response(
        JSON.stringify({ ok: true, sent: true }),
        {
          status: 200,
          headers: {
            "Content-Type": "application/json; charset=utf-8",
            ...CORS_HEADERS
          }
        }
      );
    } catch (err) {
      return new Response(
        JSON.stringify({ ok: false, error: err.message }),
        {
          status: 400,
          headers: {
            "Content-Type": "application/json; charset=utf-8",
            ...CORS_HEADERS
          }
        }
      );
    }
  }
};
