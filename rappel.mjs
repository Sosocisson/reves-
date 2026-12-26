// Script du robot « Rappel du matin » (lancé par GitHub Actions).
//   node rappel.mjs decide  → dit s'il faut envoyer la notification maintenant
//   node rappel.mjs send    → envoie la notification à l'iPhone / l'iPad
import fs from 'node:fs';

const raw = (process.env.RAPPEL_CONFIG || '').trim();
const out = (k, v) => process.env.GITHUB_OUTPUT && fs.appendFileSync(process.env.GITHUB_OUTPUT, `${k}=${v}\n`);
if (!raw) {
  console.log('Pas de secret RAPPEL_CONFIG : rien à faire. (Voir Paramètres → Rappel du matin dans l’app.)');
  out('send', 'false'); process.exit(0);
}
let cfg;
try { cfg = JSON.parse(Buffer.from(raw, 'base64').toString('utf8')); }
catch { console.error('Le secret RAPPEL_CONFIG est invalide. Recopie le code depuis l’app.'); process.exit(1); }

// Heure locale de l'utilisateur
const tz = cfg.tz || 'Europe/Paris';
const now = process.env.NOW ? new Date(process.env.NOW) : new Date();
const parts = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', weekday: 'short', hourCycle: 'h23' })
  .formatToParts(now).map(p => [p.type, p.value]));
const date = `${parts.year}-${parts.month}-${parts.day}`;
const minutes = +parts.hour * 60 + +parts.minute;
const weekday = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(parts.weekday);
const [th, tm] = String(cfg.time || '07:30').split(':').map(Number);
const target = th * 60 + tm;

const mode = process.argv[2];
if (mode === 'decide') {
  const force = process.env.FORCE === 'true';
  let last = ''; try { last = fs.readFileSync('/tmp/dernier.txt', 'utf8').trim(); } catch {}
  const days = Array.isArray(cfg.days) ? cfg.days : [0, 1, 2, 3, 4, 5, 6];
  const due = days.includes(weekday) && minutes >= target && minutes < target + 180 && last !== date;
  console.log(`Heure locale (${tz}) : ${date} ${parts.hour}:${parts.minute} · rappel prévu à ${cfg.time} · ${force ? 'TEST' : due ? 'on envoie' : 'pas maintenant'}`);
  out('send', String(force || due));
  out('date', force ? '' : date); // un test ne compte pas comme le rappel du jour
} else if (mode === 'send') {
  const webpush = (await import('web-push')).default;
  const subject = (() => { try { return new URL(cfg.url).origin; } catch { return 'mailto:rappel@example.com'; } })();
  webpush.setVapidDetails(subject, cfg.vapid.pub, cfg.vapid.priv);
  const payload = JSON.stringify({ title: cfg.title || 'Carnet de rêves', body: cfg.body || 'De quoi as-tu rêvé cette nuit ?', url: cfg.url });
  try {
    const r = await webpush.sendNotification(cfg.sub, payload, { TTL: 4 * 3600, urgency: 'high' });
    console.log('Notification envoyée ✅', r.statusCode);
  } catch (e) {
    console.error('Échec de l’envoi :', e.statusCode, e.body || e.message);
    if (e.statusCode === 404 || e.statusCode === 410) console.error('L’appareil n’est plus abonné. Dans l’app : Paramètres → Rappel du matin → Autoriser les notifications, puis recopie le code dans RAPPEL_CONFIG.');
    process.exit(1);
  }
}
