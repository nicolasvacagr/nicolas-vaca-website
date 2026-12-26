// Daily rebuild. Vercel Cron calls GET /api/rebuild once a day (see "crons" in vercel.json).
// It asks Vercel to redeploy the site, which runs build.mjs and picks up new episodes and posts.
//
// Two environment variables, both set in Vercel (Project > Settings > Environment Variables):
//   CRON_SECRET          any long random value. Vercel Cron sends it as "Authorization: Bearer <value>";
//                        every other caller is refused, so strangers cannot trigger deploys.
//   VERCEL_DEPLOY_HOOK   the Deploy Hook URL from Project > Settings > Git > Deploy Hooks.
// If either is missing, the endpoint refuses every request.
import { timingSafeEqual } from 'node:crypto';

function sameSecret(a, b) {
  const x = Buffer.from(a || '');
  const y = Buffer.from(b || '');
  return x.length > 0 && x.length === y.length && timingSafeEqual(x, y);
}

export default async function handler(req, res) {
  const secret = process.env.CRON_SECRET;
  const hook = process.env.VERCEL_DEPLOY_HOOK;
  if (!secret || !hook) return res.status(503).json({ ok: false, error: 'not configured' });
  if (!sameSecret(req.headers.authorization, 'Bearer ' + secret)) return res.status(401).json({ ok: false });
  if (!/^https:\/\/api\.vercel\.com\/v1\/integrations\/deploy\//.test(hook)) return res.status(500).json({ ok: false, error: 'bad hook url' });
  const r = await fetch(hook, { method: 'POST' });
  return res.status(r.ok ? 200 : 502).json({ ok: r.ok });
}
