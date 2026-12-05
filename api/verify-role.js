export default async function handler(req, res) {
  // السماح للسيت ديالك يتواصل مع Vercel Function (CORS)
  res.setHeader('Access-Control-Allow-Origin', 'https://lhajmoha.github.io');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const { code, redirectUri } = req.body;
  if (!code || !redirectUri) {
    return res.status(400).json({ error: 'Missing OAuth code or redirectUri' });
  }

  const {
    DISCORD_CLIENT_ID,
    DISCORD_CLIENT_SECRET,
    DISCORD_BOT_TOKEN,
    DISCORD_GUILD_ID,
    DISCORD_VERIFY_ROLE_ID,
    SITE_RELAY_WEBHOOK
  } = process.env;

  try {
    // 1. تبديل الـ OAuth code بـ Access Token ديال الزائر
    const tokenRes = await fetch('https://discord.com/api/oauth2/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        client_id: DISCORD_CLIENT_ID,
        client_secret: DISCORD_CLIENT_SECRET,
        grant_type: 'authorization_code',
        code,
        redirect_uri: redirectUri
      })
    });

    const tokenData = await tokenRes.json();
    if (!tokenData.access_token) {
      return res.status(400).json({ error: 'فشل التحقق من حساب Discord.' });
    }

    // 2. جلب معلومات الشخص (User ID و Username)
    const userRes = await fetch('https://discord.com/api/users/@me', {
      headers: { Authorization: `Bearer ${tokenData.access_token}` }
    });
    const user = await userRes.json();

    // 3. إعطاء الرول للعضو باستعمال البوت
    const roleRes = await fetch(
      `https://discord.com/api/guilds/${DISCORD_GUILD_ID}/members/${user.id}/roles/${DISCORD_VERIFY_ROLE_ID}`,
      {
        method: 'PUT',
        headers: {
          Authorization: `Bot ${DISCORD_BOT_TOKEN}`,
          'Content-Type': 'application/json'
        }
      }
    );

    if (roleRes.status === 404) {
      return res.status(404).json({
        error: 'خاصك تدخل لسيرفر Discord ديالنا الأول عاد دير Verify!'
      });
    }

    if (!roleRes.ok) {
      const errText = await roleRes.text();
      return res.status(500).json({
        error: 'تعذر إعطاء الرول. تأكد أن رول البوت فوق الرول المطلوب.',
        details: errText
      });
    }

    // 4. إرسال إشعار لـ SITE_RELAY في Discord
    if (SITE_RELAY_WEBHOOK) {
      await fetch(SITE_RELAY_WEBHOOK, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          embeds: [
            {
              title: '✅ تفعيل جديد من السيت (Verify)',
              color: 0x00ff88,
              fields: [
                { name: 'العضو', value: `<@${user.id}> (${user.username})`, inline: true },
                { name: 'ID', value: user.id, inline: true }
              ],
              timestamp: new Date().toISOString()
            }
          ]
        })
      });
    }

    return res.status(200).json({
      success: true,
      username: user.username,
      message: 'تم تفعيل حسابك وإعطاؤك الرول بنجاح!'
    });

  } catch (err) {
    return res.status(500).json({ error: 'وقع مشكل تقني في السيرفر.' });
  }
}
