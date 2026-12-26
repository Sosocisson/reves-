/* Carnet de rêves — application principale
   Tout tourne dans le navigateur. Les rêves sont stockés dans IndexedDB, sur l'appareil. */
(() => {
'use strict';
const VERSION = '3.0';

/* ================= Outils ================= */
const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];
const pad = n => String(n).padStart(2, '0');
const iso = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const parse = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const today = () => iso(new Date());
const addDays = (s, n) => { const d = parse(s); d.setDate(d.getDate() + n); return iso(d); };
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
const plural = (n, s, p) => `${n} ${n > 1 ? (p || s + 's') : s}`;
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
const MONTHS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
const MSHORT = ['Janv.', 'Févr.', 'Mars', 'Avr.', 'Mai', 'Juin', 'Juil.', 'Août', 'Sept.', 'Oct.', 'Nov.', 'Déc.'];
const WD = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'];
const longDate = s => { const d = parse(s); return `${cap(WD[d.getDay()])} ${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`; };
const shortDate = s => { const d = parse(s); return `${d.getDate()} ${MONTHS[d.getMonth()]}${d.getFullYear() !== new Date().getFullYear() ? ' ' + d.getFullYear() : ''}`; };
const autoTitle = d => {
  if (d.title && d.title.trim()) return d.title.trim();
  const words = d.text.trim().split(/\s+/);
  const w = words.slice(0, 6).join(' ');
  return w ? w.replace(/[.,;:!?…]+$/, '') + (words.length > 6 ? '…' : '') : 'Rêve sans titre';
};
const daysSince = ts => Math.floor((Date.now() - ts) / 86400000);
const isWide = () => matchMedia('(min-width: 860px)').matches;
const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const standalone = navigator.standalone || matchMedia('(display-mode: standalone)').matches;
const YEAR_COLORS = ['#7a67f0', '#e06c9f', '#3fae96', '#e39a3b', '#4f8fe0', '#b06ad9', '#6c9a3a', '#d4604a', '#3a9ab0', '#9a7a3a'];
const yearColor = y => YEAR_COLORS[((y % YEAR_COLORS.length) + YEAR_COLORS.length) % YEAR_COLORS.length];

/* ================= Réglages ================= */
const ACCENTS = {
  lavande: { name: 'Lavande', light: ['#6b5bd6', '#a86bd6'], dark: ['#a596ff', '#d59bff'] },
  rose:    { name: 'Rose',    light: ['#c9487a', '#e3815a'], dark: ['#ff8fb8', '#ffb38a'] },
  ocean:   { name: 'Océan',   light: ['#2a72bd', '#2fa8b8'], dark: ['#7ab8ff', '#7fe0ee'] },
  foret:   { name: 'Forêt',   light: ['#2f8a5f', '#7aa83a'], dark: ['#7fd1a5', '#c3e38a'] },
  ambre:   { name: 'Ambre',   light: ['#b9681a', '#d0504f'], dark: ['#ffbf66', '#ff9a8a'] },
  encre:   { name: 'Encre',   light: ['#3a3550', '#6b5b8a'], dark: ['#d8d2f0', '#b8a8e0'] },
};
const FONTS = {
  lora:     { label: 'Classique',        family: '"Lora",Georgia,serif',             scale: 1,    title: 'italic', files: ['lora-latin-400-normal', 'lora-latin-400-italic', 'lora-latin-700-normal'] },
  garamond: { label: 'Élégante',         family: '"EB Garamond",Georgia,serif',      scale: 1.08, title: 'italic', files: ['eb-garamond-latin-400-normal', 'eb-garamond-latin-400-italic', 'eb-garamond-latin-700-normal'] },
  caveat:   { label: 'Manuscrite',       family: '"Caveat",cursive',                 scale: 1.32, title: 'normal', files: ['caveat-latin-400-normal', 'caveat-latin-400-normal', 'caveat-latin-700-normal'] },
  nunito:   { label: 'Moderne',          family: '"Nunito",system-ui,sans-serif',    scale: .95,  title: 'italic', files: ['nunito-latin-400-normal', 'nunito-latin-400-italic', 'nunito-latin-700-normal'] },
  courier:  { label: 'Machine à écrire', family: '"Courier Prime",ui-monospace,monospace', scale: .95, title: 'italic', files: ['courier-prime-latin-400-normal', 'courier-prime-latin-400-italic', 'courier-prime-latin-700-normal'] },
};
const DEFAULT_TAGS = ['Lucide', 'Cauchemar', 'Récurrent', 'Agréable', 'Étrange', 'Prémonitoire'];
const DEFAULTS = {
  theme: 'auto', accent: 'lavande', font: 'lora', size: 19, paper: 'lines',
  tags: DEFAULT_TAGS, extraYears: [], prefsAt: 0, sync: null,
  lastBackup: 0, backupEvery: 30, bannerDay: '',
  pinHash: '', pinSalt: '',
  notif: { time: '07:30', days: [1, 2, 3, 4, 5, 6, 0], msg: 'Bonjour ✨ De quoi as-tu rêvé cette nuit ?' },
  vapid: null, pushSub: null, notifCopied: '',
  pdf: { title: 'Carnet de rêves', author: '', format: 'A5', flow: 'flow', paper: 'cream', range: 'all' },
};
const SKEY = 'carnet-reves.settings';
let S = (() => { try { return { ...DEFAULTS, ...JSON.parse(localStorage.getItem(SKEY) || '{}') }; } catch { return { ...DEFAULTS }; } })();
S.notif = { ...DEFAULTS.notif, ...S.notif }; S.pdf = { ...DEFAULTS.pdf, ...S.pdf };
const saveS = () => { try { localStorage.setItem(SKEY, JSON.stringify(S)); } catch {} };

const mqDark = matchMedia('(prefers-color-scheme: dark)');
function applyLook() {
  const root = document.documentElement;
  const dark = S.theme === 'dark' || (S.theme === 'auto' && mqDark.matches);
  root.dataset.mode = dark ? 'dark' : 'light';
  root.dataset.paper = S.paper;
  const a = (ACCENTS[S.accent] || ACCENTS.lavande)[dark ? 'dark' : 'light'];
  const f = FONTS[S.font] || FONTS.lora;
  const fs = Math.round(S.size * f.scale);
  root.style.setProperty('--accent', a[0]);
  root.style.setProperty('--accent2', a[1]);
  root.style.setProperty('--book', f.family);
  root.style.setProperty('--book-scale', f.scale);
  root.style.setProperty('--title-style', f.title);
  root.style.setProperty('--fs', fs + 'px');
  root.style.setProperty('--lh', Math.round(fs * 1.68) + 'px');
  document.querySelector('meta[name=theme-color]').content = dark ? '#100e21' : '#ece4d6';
}
mqDark.addEventListener('change', applyLook);
applyLook();

/* ================= Stockage (IndexedDB) ================= */
const OLD_KEY = 'carnet-reves.v1';
const Store = {
  db: null, fallback: false,
  open() {
    return new Promise(res => {
      if (!('indexedDB' in window)) { this.fallback = true; return res(); }
      const r = indexedDB.open('carnet-reves', 1);
      r.onupgradeneeded = () => r.result.createObjectStore('dreams', { keyPath: 'id' });
      r.onsuccess = () => { this.db = r.result; res(); };
      r.onerror = () => { this.fallback = true; res(); };
    });
  },
  tx(mode, fn) {
    return new Promise((res, rej) => {
      const t = this.db.transaction('dreams', mode), st = t.objectStore('dreams');
      const out = fn(st);
      t.oncomplete = () => res(out && out.result); t.onerror = () => rej(t.error); t.onabort = () => rej(t.error);
    });
  },
  async all() {
    if (this.fallback) { try { return JSON.parse(localStorage.getItem(OLD_KEY)) || []; } catch { return []; } }
    return (await this.tx('readonly', st => st.getAll())) || [];
  },
  async put(list) {
    if (this.fallback) return localStorage.setItem(OLD_KEY, JSON.stringify(dreams));
    await this.tx('readwrite', st => { for (const d of list) st.put(d); });
  },
  async del(id) {
    if (this.fallback) return localStorage.setItem(OLD_KEY, JSON.stringify(dreams));
    await this.tx('readwrite', st => st.delete(id));
  },
};
let dreams = [];
async function saveDream(d) { try { await Store.put([d]); } catch { toast('Impossible d’enregistrer sur cet appareil'); } markDirty(); }

/* ================= Synchronisation (dépôt GitHub privé, chiffré) =================
   Les rêves sont chiffrés (AES-GCM, clé dérivée de la phrase secrète) AVANT de quitter l'appareil,
   puis stockés dans un seul fichier d'un dépôt GitHub privé. Chaque appareil fusionne ce fichier
   avec ses propres rêves (le plus récemment modifié gagne ; les suppressions sont mémorisées). */
const FILE = 'carnet-reves.enc.json', TKEY = 'carnet-reves.tombs';
let tombs = (() => { try { return JSON.parse(localStorage.getItem(TKEY) || '{}') || {}; } catch { return {}; } })();
const saveTombs = () => { try { localStorage.setItem(TKEY, JSON.stringify(tombs)); } catch {} };
const te = new TextEncoder(), td = new TextDecoder();
const toB64 = bytes => { let s = ''; for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000)); return btoa(s); };
const fromB64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));

const Crypt = {
  cached: null,
  async key(pass, saltB64) {
    const c = this.cached; if (c && c.pass === pass && c.salt === saltB64) return c.key;
    const base = await crypto.subtle.importKey('raw', te.encode(pass), 'PBKDF2', false, ['deriveKey']);
    const key = await crypto.subtle.deriveKey({ name: 'PBKDF2', salt: fromB64(saltB64), iterations: 250000, hash: 'SHA-256' }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
    this.cached = { pass, salt: saltB64, key }; return key;
  },
  async seal(obj, pass, salt) {
    salt = salt || toB64(crypto.getRandomValues(new Uint8Array(16)));
    const key = await this.key(pass, salt), iv = crypto.getRandomValues(new Uint8Array(12));
    const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, te.encode(JSON.stringify(obj))));
    return JSON.stringify({ app: 'carnet-de-reves', v: 1, kdf: 'PBKDF2-SHA256-250000', salt, iv: toB64(iv), ct: toB64(ct) });
  },
  async open(text, pass) {
    const env = JSON.parse(text), key = await this.key(pass, env.salt);
    const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: fromB64(env.iv) }, key, fromB64(env.ct));
    return { doc: JSON.parse(td.decode(pt)), salt: env.salt };
  },
};

class SyncError extends Error { constructor(code) { super(code); this.code = code; } }
const httpError = s => new SyncError(s === 401 ? 'auth' : (s === 403 || s === 429) ? 'forbidden' : s === 404 ? 'notfound' : 'http');
const SYNC_MSG = {
  offline: 'Pas de connexion. La synchronisation reprendra dès que le réseau revient.',
  auth: 'GitHub n’accepte plus le jeton (expiré ou supprimé). Colle un nouveau jeton ci-dessous.',
  forbidden: 'GitHub refuse l’accès. Vérifie que le jeton a « Contents : Read and write » sur ce dépôt, ou réessaie dans un moment.',
  notfound: 'Dépôt introuvable. Vérifie son nom, et que le jeton a bien accès à ce dépôt.',
  crypto: 'La phrase secrète ne correspond pas à celle qui a chiffré les rêves déjà présents dans le dépôt.',
  public: 'Ce dépôt est public. Crée un dépôt privé pour tes rêves.',
  version: 'Le dépôt a été écrit par une version plus récente du carnet. Mets l’app à jour.',
  conflict: 'Plusieurs appareils écrivent en même temps. Réessaie dans un instant.',
  http: 'La synchronisation a échoué. Réessaie dans un instant.',
};
const AUTO_STOP = ['auth', 'crypto', 'notfound', 'version'];
const memo = { etag: null };
let syncing = false, syncAgain = false, syncTimer = 0, localRev = 0, syncOffMsg = '';

async function gh(path, { method = 'GET', body, raw, etag } = {}) {
  const sy = S.sync;
  const headers = { Authorization: `Bearer ${sy.token}`, Accept: raw ? 'application/vnd.github.raw+json' : 'application/vnd.github+json' };
  if (body) headers['Content-Type'] = 'application/json';
  if (etag) headers['If-None-Match'] = etag;
  try { return await fetch('https://api.github.com' + path, { method, headers, body: body && JSON.stringify(body), cache: 'no-store' }); }
  catch { throw new SyncError('offline'); }
}
const filePath = () => `/repos/${S.sync.owner}/${S.sync.repo}/contents/${FILE}`;

async function pullRemote(etag) {
  const sy = S.sync, r = await gh(filePath(), { etag });
  if (r.status === 304) return { notModified: true };
  if (r.status === 404) { // fichier pas encore créé… ou dépôt introuvable ?
    const r2 = await gh(`/repos/${sy.owner}/${sy.repo}`);
    if (r2.ok) return { sha: null, doc: null, salt: null, etag: null };
    throw httpError(r2.status);
  }
  if (!r.ok) throw httpError(r.status);
  const j = await r.json(); let text;
  if (j.encoding === 'base64' && j.content) text = td.decode(fromB64(j.content));
  else { const r2 = await gh(filePath(), { raw: true }); if (!r2.ok) throw httpError(r2.status); text = await r2.text(); }
  let opened; try { opened = await Crypt.open(text, sy.pass); } catch { throw new SyncError('crypto'); }
  if ((opened.doc.v || 1) > 1) throw new SyncError('version');
  return { sha: j.sha, etag: r.headers.get('ETag'), doc: opened.doc, salt: opened.salt };
}
async function pushRemote(text, sha) {
  const r = await gh(filePath(), { method: 'PUT', body: { message: 'Synchronisation', content: toB64(te.encode(text)), ...(sha ? { sha } : {}) } });
  if (r.ok) return true;
  if (r.status === 409 || r.status === 422) return false; // quelqu'un a écrit entre-temps : on recommence
  throw httpError(r.status);
}

// Fusionne le fichier distant avec les rêves de l'appareil (appliqué tout de suite en mémoire).
function mergeInto(remote) {
  const clean = d => ({ id: d.id, date: d.date, title: d.title || '', text: d.text || '', tags: Array.isArray(d.tags) ? d.tags : [], createdAt: d.createdAt || 0, updatedAt: d.updatedAt || d.createdAt || 0 });
  const L = new Map(dreams.map(d => [d.id, d]));
  const R = new Map(((remote && remote.dreams) || []).filter(d => d && d.id && /^\d{4}-\d{2}-\d{2}$/.test(d.date)).map(d => [d.id, d]));
  const RT = (remote && remote.tombs) || {};
  const T = { ...RT };
  for (const id in tombs) if (!(T[id] >= tombs[id])) T[id] = tombs[id];
  const out = [], toSave = [], toDel = new Set();
  let needPush = false;
  for (const id of new Set([...L.keys(), ...R.keys()])) {
    const l = L.get(id), r = R.get(id);
    const useR = !!r && (!l || (r.updatedAt || 0) > (l.updatedAt || 0));
    const w = useR ? r : l;
    if (T[id] && (w.updatedAt || w.createdAt || 0) <= T[id]) { if (l) toDel.add(id); continue; } // supprimé quelque part
    delete T[id];
    if (useR) {
      if (l) { Object.assign(l, clean(r)); toSave.push(l); out.push(l); }
      else { const n = clean(r); dreams.push(n); toSave.push(n); out.push(n); }
    } else out.push(l);
    if (!r || (r.updatedAt || 0) !== (w.updatedAt || 0)) needPush = true;
  }
  if (toDel.size) dreams = dreams.filter(d => !toDel.has(d.id));
  for (const id in T) if (RT[id] !== T[id]) needPush = true;
  for (const id in RT) if (!(id in T)) needPush = true;
  tombs = T; saveTombs();
  let localChanged = toSave.length > 0 || toDel.size > 0;
  const rp = remote && remote.prefs;
  if (rp && Array.isArray(rp.tags) && (rp.at || 0) > (S.prefsAt || 0)) {
    S.tags = rp.tags; S.extraYears = Array.isArray(rp.extraYears) ? rp.extraYears : []; S.prefsAt = rp.at; saveS(); localChanged = true;
  } else if (!rp || (rp.at || 0) < (S.prefsAt || 0)) needPush = true;
  return { localChanged, needPush, toSave, toDel: [...toDel],
    doc: { v: 1, dreams: out, tombs: T, prefs: { tags: S.tags, extraYears: S.extraYears, at: S.prefsAt || 0 }, savedAt: Date.now() } };
}

function markDirty() {
  localRev++;
  if (!S.sync) return;
  S.sync.dirty = true; saveS(); scheduleSync(1500);
}
function scheduleSync(ms = 1500) { if (!S.sync) return; clearTimeout(syncTimer); syncTimer = setTimeout(() => syncNow(), ms); }

async function syncNow(manual = false) {
  const sy = S.sync; if (!sy) return null;
  if (!manual && AUTO_STOP.includes(sy.errCode)) return null;
  if (syncing) { syncAgain = true; return null; }
  syncing = true; drawSyncUI();
  const rev0 = localRev; let code = null;
  try {
    for (let i = 0; i < 4; i++) {
      if (S.sync !== sy) return null;
      const rem = await pullRemote(!sy.dirty && !manual ? memo.etag : null);
      if (rem.notModified) break;
      memo.etag = rem.etag;
      const res = mergeInto(rem.doc);
      if (res.localChanged) {
        changed(); render();
        if (res.toSave.length) await Store.put(res.toSave);
        for (const id of res.toDel) await Store.del(id);
      }
      if (!res.needPush) break;
      const ok = await pushRemote(await Crypt.seal(res.doc, sy.pass, rem.salt), rem.sha);
      if (ok) { memo.etag = null; break; }
      if (i === 3) throw new SyncError('conflict');
    }
    if (S.sync === sy) { if (localRev === rev0) sy.dirty = false; sy.lastSync = Date.now(); sy.errCode = ''; }
  } catch (e) {
    code = e instanceof SyncError ? e.code : 'http';
    if (!(e instanceof SyncError)) console.error(e);
    if (S.sync === sy) sy.errCode = code;
  } finally {
    syncing = false; saveS(); drawSyncUI();
    if (syncAgain) { syncAgain = false; scheduleSync(400); }
  }
  return code;
}

const ago = ts => { const s = (Date.now() - ts) / 1000; return s < 60 ? 'à l’instant' : s < 3600 ? `il y a ${Math.floor(s / 60)} min` : s < 86400 ? `il y a ${Math.floor(s / 3600)} h` : relDays(ts); };
function drawSyncUI() {
  const sy = S.sync, on = !!sy;
  $('#syncOff').hidden = on; $('#syncOn').hidden = !on;
  let st = '';
  if (!on) st = syncOffMsg ? `<div class="status warn">⚠️ ${esc(syncOffMsg)}</div>` : '';
  else if (syncing) st = '<div class="status ok">🔄 Synchronisation en cours…</div>';
  else if (sy.errCode) st = `<div class="status warn">⚠️ ${esc(SYNC_MSG[sy.errCode] || SYNC_MSG.http)}</div>`;
  else if (sy.lastSync) st = `<div class="status ok">✅ Synchronisé ${ago(sy.lastSync)}</div>`;
  if (on) { $('#syInfo').textContent = `${sy.owner}/${sy.repo}`; $('#syFix').hidden = sy.errCode !== 'auth'; }
  $('#syncStatus').innerHTML = st;
  $('#syncBadge').hidden = !(on && sy.errCode && sy.errCode !== 'offline');
  $('#privacyTxt').textContent = on ? '🔒 Tes rêves sont chiffrés avant d’être synchronisés dans ton dépôt GitHub privé.' : '🔒 Tes rêves sont enregistrés uniquement sur cet appareil. Rien n’est envoyé sur Internet.';
  refreshSettingsSummary();
}

async function enableSync(repoStr, token, pass) {
  const m = repoStr.trim().replace(/^https?:\/\/github\.com\//, '').replace(/\.git$/, '').replace(/\/+$/, '').match(/^([\w.-]+)\/([\w.-]+)$/);
  token = token.trim();
  if (!m) { syncOffMsg = 'Écris le dépôt sous la forme pseudo/nom (par exemple marie/mes-reves).'; return drawSyncUI(); }
  if (!token) { syncOffMsg = 'Colle ton jeton GitHub.'; return drawSyncUI(); }
  if (pass.length < 6) { syncOffMsg = 'Choisis une phrase secrète d’au moins 6 caractères.'; return drawSyncUI(); }
  syncOffMsg = '';
  S.sync = { owner: m[1], repo: m[2], token, pass, lastSync: 0, dirty: true, errCode: '' };
  memo.etag = null; Crypt.cached = null;
  $('#syGo').disabled = true; $('#syGo').textContent = 'Vérification…';
  let code = null;
  try {
    const r = await gh(`/repos/${m[1]}/${m[2]}`);
    if (!r.ok) throw httpError(r.status);
    if (!(await r.json()).private) throw new SyncError('public');
  } catch (e) { code = e instanceof SyncError ? e.code : 'http'; }
  if (!code) code = await syncNow(true);
  $('#syGo').disabled = false; $('#syGo').textContent = 'Activer la synchronisation';
  if (code) { S.sync = null; saveS(); syncOffMsg = SYNC_MSG[code] || SYNC_MSG.http; return drawSyncUI(); }
  saveS(); drawSyncUI(); toast('Synchronisation activée 🔄');
}
const SYNC_PREFIX = 'CDR1:';
const syncCode = () => S.sync ? SYNC_PREFIX + btoa(unescape(encodeURIComponent(JSON.stringify({ o: S.sync.owner, r: S.sync.repo, t: S.sync.token, p: S.sync.pass })))) : '';
$('#syGo').onclick = () => enableSync($('#syRepo').value, $('#syToken').value, $('#syPass').value);
$('#syPaste').onclick = () => {
  const v = (prompt('Colle ici le code de synchronisation copié sur ton autre appareil :') || '').trim();
  if (!v) return;
  try {
    if (!v.startsWith(SYNC_PREFIX)) throw 0;
    const c = JSON.parse(decodeURIComponent(escape(atob(v.slice(SYNC_PREFIX.length)))));
    $('#syRepo').value = `${c.o}/${c.r}`; $('#syToken').value = c.t; $('#syPass').value = c.p;
    enableSync(`${c.o}/${c.r}`, c.t, c.p);
  } catch { syncOffMsg = 'Ce code n’est pas valide. Recopie-le en entier.'; drawSyncUI(); }
};
$('#syNow').onclick = async () => { const c = await syncNow(true); if (!c) toast('Tout est à jour ✨'); };
$('#syCopy').onclick = async () => {
  const code = syncCode(); if (!code) return;
  try { await navigator.clipboard.writeText(code); }
  catch { const t = document.createElement('textarea'); t.value = code; document.body.appendChild(t); t.select(); document.execCommand('copy'); t.remove(); }
  toast('Code copié 📋 Colle-le sur ton autre appareil');
};
$('#syOff').onclick = () => {
  if (!confirm('Arrêter la synchronisation sur cet appareil ?\n\nRien n’est supprimé : les rêves restent ici et dans ton dépôt GitHub.')) return;
  clearTimeout(syncTimer); S.sync = null; saveS(); syncOffMsg = ''; drawSyncUI(); toast('Synchronisation arrêtée');
};
$('#syFixGo').onclick = async () => {
  const t = $('#syFixToken').value.trim(); if (!t || !S.sync) return;
  S.sync.token = t; S.sync.errCode = ''; saveS(); $('#syFixToken').value = '';
  const c = await syncNow(true); if (!c) toast('Synchronisation rétablie ✨');
};

/* ================= État & rendu ================= */
const state = { year: new Date().getFullYear(), month: new Date().getMonth(), day: today() };
let cache = null;
const byDate = () => {
  if (cache) return cache;
  const m = {};
  for (const d of dreams) (m[d.date] ||= []).push(d);
  for (const k in m) m[k].sort((a, b) => a.createdAt - b.createdAt);
  return (cache = m);
};
const changed = () => { cache = null; };

function render() { renderYears(); renderMonths(); renderMonth(); renderDay(); updateBackupBadge(); }

function renderYears() {
  const cy = new Date().getFullYear();
  const ys = new Set(dreams.map(d => +d.date.slice(0, 4)));
  ys.add(cy); ys.add(state.year); S.extraYears.forEach(y => ys.add(y));
  const list = [...ys].sort((a, b) => b - a);
  $('#yearTabs').innerHTML = list.map(y =>
    `<button class="ytab${y === state.year ? ' on' : ''}" style="--c:${yearColor(y)}" data-year="${y}">${y}</button>`).join('') +
    `<button class="ytab add" id="addYear" aria-label="Ouvrir une autre année">+</button>`;
  const on = $('#yearTabs .on'); if (on) on.scrollIntoView({ block: 'nearest' });
}

function renderMonths() {
  const counts = Array(12).fill(0);
  for (const d of dreams) if (+d.date.slice(0, 4) === state.year) counts[+d.date.slice(5, 7) - 1]++;
  const now = new Date(), cy = now.getFullYear(), cm = now.getMonth();
  const el = $('#monthTabs');
  el.innerHTML = MSHORT.map((m, i) => {
    const future = state.year > cy || (state.year === cy && i > cm);
    return `<button class="mtab${i === state.month ? ' on' : ''}${future ? ' off' : ''}" data-month="${i}">${m}${counts[i] ? '<span class="dot"></span>' : ''}</button>`;
  }).join('');
  const on = el.querySelector('.on');
  if (on) el.scrollTo({ left: on.offsetLeft - el.clientWidth / 2 + on.clientWidth / 2, behavior: 'smooth' });
}

function renderMonth() {
  const map = byDate(), y = state.year, m = state.month;
  const first = new Date(y, m, 1), nDays = new Date(y, m + 1, 0).getDate();
  const offset = (first.getDay() + 6) % 7;
  const t = today(), wide = isWide();
  let cal = ['L', 'M', 'M', 'J', 'V', 'S', 'D'].map(w => `<div class="wd">${w}</div>`).join('');
  for (let i = 0; i < offset; i++) cal += '<div></div>';
  let nDreams = 0, nNights = 0;
  for (let d = 1; d <= nDays; d++) {
    const k = `${y}-${pad(m + 1)}-${pad(d)}`, list = map[k] || [];
    if (list.length) { nDreams += list.length; nNights++; }
    const cls = ['cday', list.length && 'has', k === t && 'today', k === state.day && wide && 'sel', k > t && 'future'].filter(Boolean).join(' ');
    cal += `<button class="${cls}" data-day="${k}">${d}<span class="moons">${'<i></i>'.repeat(Math.min(list.length, 3))}</span></button>`;
  }
  const prefix = `${y}-${pad(m + 1)}`;
  const days = Object.keys(map).filter(k => k.startsWith(prefix)).sort().reverse();
  const cards = days.map(k => {
    const list = map[k], d = parse(k);
    return `<button class="daycard${k === state.day && wide ? ' sel' : ''}" data-day="${k}">
      <div class="dnum"><b>${d.getDate()}</b><span>${WD[d.getDay()].slice(0, 3)}.</span></div>
      <div class="dbody"><div class="dtitle">${esc(autoTitle(list[0]))}</div><div class="dex">${esc(list[0].text)}</div>
      ${list.length > 1 ? `<div class="dcount">+ ${plural(list.length - 1, 'autre rêve', 'autres rêves')}</div>` : ''}</div></button>`;
  }).join('');
  $('#monthPage').innerHTML = `
    <div class="month-head"><h2>${cap(MONTHS[m])} <span>${y}</span></h2><small>${nDreams ? `${plural(nDreams, 'rêve')} · ${plural(nNights, 'nuit')}` : ''}</small></div>
    <div class="cal">${cal}</div>
    ${cards ? `<div class="section-label">Pages du mois</div>${cards}` :
      (y > new Date().getFullYear() || (y === new Date().getFullYear() && m > new Date().getMonth()))
        ? `<div class="empty"><div class="big">Ces pages sont encore blanches 🌙</div>Ce mois n’est pas encore arrivé. Tes rêves viendront s’y ranger jour après jour.</div>`
        : `<div class="empty"><div class="big">Aucun rêve noté ce mois-ci</div>Touche un jour du calendrier, ou « Noter un rêve » au réveil.</div>`}`;
}

function renderDay() {
  const k = state.day, map = byDate(), list = map[k] || [];
  $('#dayTitle').textContent = longDate(k);
  $('#daySub').textContent = list.length ? plural(list.length, 'rêve') : (k === today() ? 'La nuit dernière' : 'Page blanche');
  $('#dayNext').style.visibility = k >= today() ? 'hidden' : 'visible';
  let html;
  if (!list.length) {
    html = `<div class="blank">${k === today() ? 'De quoi as-tu rêvé cette nuit ?' : 'Aucun rêve écrit ce jour-là.'}<br>
      <button class="btn" data-new="${k}"><svg class="icon" viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg>Écrire sur cette page</button></div>`;
  } else {
    html = list.map(d => {
      const t = new Date(d.createdAt);
      return `<article class="dream" data-id="${d.id}">
        <button class="iconbtn edit" data-edit="${d.id}" aria-label="Modifier"><svg class="icon" viewBox="0 0 24 24" style="width:19px;height:19px"><path d="M4 20h4L19 9l-4-4L4 16v4Z"/><path d="m13.5 6.5 4 4"/></svg></button>
        <h3>${esc(autoTitle(d))}</h3>
        <div class="meta">Noté à ${pad(t.getHours())}h${pad(t.getMinutes())}${d.updatedAt && d.updatedAt - d.createdAt > 60000 ? ' · modifié' : ''}</div>
        <div class="txt">${esc(d.text)}</div>
        ${d.tags && d.tags.length ? `<div class="tags">${d.tags.map(x => `<span class="tag">${esc(x)}</span>`).join('')}</div>` : ''}
      </article>`;
    }).join('') + `<button class="add-more" data-new="${k}"><svg class="icon" viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg>Ajouter un autre rêve à cette page</button>`;
  }
  // « Ce jour-là » : les rêves du même jour les années précédentes
  const md = k.slice(4), y = +k.slice(0, 4);
  const mem = Object.keys(map).filter(x => x.slice(4) === md && +x.slice(0, 4) < y).sort().reverse();
  if (mem.length) {
    html += `<div class="memories"><h4>Ce jour-là, les autres années</h4>${mem.map(x => {
      const n = y - +x.slice(0, 4), d = map[x][0];
      return `<button class="memory" data-go="${x}"><div class="mwhen">Il y a ${plural(n, 'an')} · ${x.slice(0, 4)}</div><div class="mt">${esc(autoTitle(d))}</div><div class="mx">${esc(d.text)}</div></button>`;
    }).join('')}</div>`;
  }
  const page = $('#dayPage');
  page.innerHTML = `<div class="page-inner">${html}</div>`;
  page.scrollTop = 0;
}

/* ================= Navigation ================= */
function goDay(k, open = true) {
  if (k > today()) return;
  const d = parse(k);
  state.day = k; state.year = d.getFullYear(); state.month = d.getMonth();
  render();
  if (open && !isWide()) $('#dayPanel').classList.add('open');
}
const closeDay = () => $('#dayPanel').classList.remove('open');

$('#yearTabs').addEventListener('click', e => {
  if (e.target.closest('#addYear')) { $('#yearInput').value = ''; renderYearExtra(); showSheet($('#yearSheet')); setTimeout(() => $('#yearInput').focus(), 80); return; }
  const b = e.target.closest('[data-year]'); if (!b) return;
  const y = +b.dataset.year, now = new Date(); state.year = y;
  if (y === now.getFullYear()) state.month = now.getMonth();
  else if (y > now.getFullYear()) state.month = 0;
  else { const ms = dreams.filter(d => +d.date.slice(0, 4) === y).map(d => +d.date.slice(5, 7) - 1); state.month = ms.length ? Math.max(...ms) : 11; }
  renderYears(); renderMonths(); renderMonth();
});
const MIN_YEAR = 1900, MAX_YEAR = 2100;
$('#yearGo').onclick = () => {
  const y = parseInt($('#yearInput').value, 10), cy = new Date().getFullYear();
  if (!(y >= MIN_YEAR && y <= MAX_YEAR)) return toast(`Choisis une année entre ${MIN_YEAR} et ${MAX_YEAR}`);
  if (!S.extraYears.includes(y)) { S.extraYears.push(y); S.prefsAt = Date.now(); saveS(); markDirty(); }
  state.year = y; state.month = y === cy ? new Date().getMonth() : y > cy ? 0 : 11;
  hideSheet(); renderYears(); renderMonths(); renderMonth();
};
// Intercalaires ajoutés à la main et restés vides : on peut les retirer (faute de frappe, année en trop…)
function renderYearExtra() {
  const cy = new Date().getFullYear(), used = new Set(dreams.map(d => +d.date.slice(0, 4)));
  const list = S.extraYears.filter(y => y !== cy && !used.has(y)).sort((a, b) => b - a);
  $('#yearExtraWrap').hidden = !list.length;
  $('#yearExtra').innerHTML = list.map(y => `<span class="tag">${y}<button data-rmy="${y}" aria-label="Retirer ${y}">✕</button></span>`).join('');
}
$('#yearExtra').addEventListener('click', e => {
  const b = e.target.closest('[data-rmy]'); if (!b) return;
  const y = +b.dataset.rmy, now = new Date();
  S.extraYears = S.extraYears.filter(x => x !== y); S.prefsAt = Date.now(); saveS(); markDirty();
  if (state.year === y) { state.year = now.getFullYear(); state.month = now.getMonth(); }
  renderYearExtra(); renderYears(); renderMonths(); renderMonth();
});
$('#yearInput').addEventListener('keydown', e => { if (e.key === 'Enter') $('#yearGo').click(); });
$('#monthTabs').addEventListener('click', e => {
  const b = e.target.closest('[data-month]'); if (!b) return;
  state.month = +b.dataset.month; renderMonths(); renderMonth();
});
$('#monthPage').addEventListener('click', e => { const b = e.target.closest('[data-day]'); if (b) goDay(b.dataset.day); });
$('#dayPage').addEventListener('click', e => {
  const n = e.target.closest('[data-new]'); if (n) return openEditor(null, n.dataset.new);
  const ed = e.target.closest('[data-edit]'); if (ed) return openEditor(dreams.find(d => d.id === ed.dataset.edit));
  const g = e.target.closest('[data-go]'); if (g) return goDay(g.dataset.go, false);
});
$('#dayPage').addEventListener('dblclick', e => { const a = e.target.closest('.dream'); if (a) openEditor(dreams.find(d => d.id === a.dataset.id)); });
$('#dayBack').onclick = closeDay;
$('#dayPrev').onclick = () => goDay(addDays(state.day, -1), false);
$('#dayNext').onclick = () => goDay(addDays(state.day, 1), false);
$('#btnToday').onclick = () => goDay(today());

(() => { // Balayer pour tourner les pages
  let x0 = null, y0 = 0, t0 = 0;
  const p = $('#dayPanel');
  p.addEventListener('touchstart', e => { const t = e.touches[0]; x0 = t.clientX; y0 = t.clientY; t0 = Date.now(); }, { passive: true });
  p.addEventListener('touchend', e => {
    if (x0 === null) return;
    const t = e.changedTouches[0], dx = t.clientX - x0, dy = t.clientY - y0, fromEdge = x0 < 30; x0 = null;
    if (Date.now() - t0 > 600 || Math.abs(dx) < 70 || Math.abs(dy) > Math.abs(dx) * .6) return;
    if (fromEdge && dx > 0 && !isWide()) return closeDay();
    goDay(addDays(state.day, dx < 0 ? 1 : -1), false);
  }, { passive: true });
})();

/* ================= Feuilles (empilables) ================= */
const stack = [];
function showSheet(el) {
  if (!el.classList.contains('sub')) while (stack.length) closeTop(true);
  stack.push(el); el.classList.add('open'); $('#scrim').classList.add('open');
  el.querySelector('.sheet-body')?.scrollTo(0, 0);
}
function closeTop() {
  const el = stack.pop(); if (!el) return;
  if (el.id === 'editor') stopDictation();
  el.classList.remove('open');
  if (!stack.length) $('#scrim').classList.remove('open');
  if (el.id === 'notifSheet' || el.id === 'backupSheet' || el.id === 'syncSheet') refreshSettingsSummary();
}
const hideSheet = () => closeTop();
const hideAll = () => { while (stack.length) closeTop(); };
$('#scrim').onclick = () => { const top = stack[stack.length - 1]; if (top && top.id === 'editor') return closeEditor(); hideAll(); };
document.addEventListener('click', e => {
  if (e.target.closest('[data-close]')) hideAll();
  else if (e.target.closest('[data-back]')) closeTop();
  const o = e.target.closest('[data-open]'); if (o) openSub(o.dataset.open);
});

/* ================= Éditeur ================= */
let editing = null, edTags = new Set();
const DRAFT = 'carnet-reves.draft';
const edText = $('#edText'), edTitle = $('#edTitle'), edDate = $('#edDate');
function renderEdTags() {
  const all = [...new Set([...S.tags, ...edTags])];
  $('#edTags').innerHTML = all.map(t => `<button class="tagbtn${edTags.has(t) ? ' on' : ''}" data-tag="${esc(t)}">${esc(t)}</button>`).join('');
}
$('#edTags').addEventListener('click', e => {
  const b = e.target.closest('[data-tag]'); if (!b) return;
  const t = b.dataset.tag; edTags.has(t) ? edTags.delete(t) : edTags.add(t);
  b.classList.toggle('on', edTags.has(t)); saveDraft();
});
function setEdDate(k) { edDate.value = k; $('#edDateLabel').textContent = k === today() ? 'Cette nuit' : k === addDays(today(), -1) ? 'Hier' : shortDate(k); }
edDate.addEventListener('change', () => { if (!edDate.value || edDate.value > today()) edDate.value = today(); setEdDate(edDate.value); saveDraft(); });

function openEditor(dream, dateK) {
  editing = dream || null;
  let draft = null;
  if (!dream) { try { draft = JSON.parse(localStorage.getItem(DRAFT)); } catch {} }
  const hasDraft = draft && (draft.text || draft.title);
  const src = dream || (hasDraft ? draft : null);
  edTitle.value = src ? src.title || '' : '';
  edText.value = src ? src.text || '' : '';
  edTags = new Set(src ? src.tags || [] : []);
  renderEdTags();
  edDate.max = today();
  setEdDate(dream ? dream.date : (hasDraft && draft.date) || dateK || today());
  $('#edDelete').hidden = !dream;
  showSheet($('#editor'));
  edText.focus({ preventScroll: true });
  const L = edText.value.length; try { edText.setSelectionRange(L, L); } catch {}
  if (hasDraft && !dream) toast('Brouillon retrouvé ✍️');
}
function saveDraft() {
  if (editing) return;
  localStorage.setItem(DRAFT, JSON.stringify({ title: edTitle.value, text: edText.value, tags: [...edTags], date: edDate.value }));
}
edText.addEventListener('input', saveDraft); edTitle.addEventListener('input', saveDraft);
edTitle.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); edText.focus(); } });
function closeEditor() { closeTop(); document.activeElement && document.activeElement.blur(); }
$('#edCancel').onclick = () => {
  if (!editing && (edText.value.trim() || edTitle.value.trim())) {
    if (!confirm('Jeter ce brouillon ?\n(Annuler = le garder pour plus tard)')) return closeEditor();
    localStorage.removeItem(DRAFT);
  }
  closeEditor();
};
$('#edSave').onclick = async () => {
  stopDictation();
  const text = edText.value.replace(/\s+$/, ''), title = edTitle.value.trim();
  if (!text.trim() && !title) return toast('La page est encore vide 🌙');
  const date = edDate.value || today(), tags = [...edTags], t = Date.now();
  let d;
  if (editing) { d = Object.assign(editing, { text, title, tags, date, updatedAt: t }); if (!dreams.includes(d)) dreams.push(d); }
  else { d = { id: uid(), date, title, text, tags, createdAt: t, updatedAt: t }; dreams.push(d); }
  changed(); await saveDream(d);
  localStorage.removeItem(DRAFT);
  const wasNew = !editing; editing = null;
  closeEditor(); goDay(date);
  toast(wasNew ? 'Rêve rangé dans ton carnet ✨' : 'Modifications enregistrées');
};
$('#edDelete').onclick = async () => {
  if (!editing || !confirm('Supprimer définitivement ce rêve ?')) return;
  const d = editing; dreams = dreams.filter(x => x !== d); changed();
  tombs[d.id] = Date.now(); saveTombs();
  await Store.del(d.id); markDirty(); editing = null; closeEditor(); goDay(d.date, false); toast('Rêve supprimé');
};
$('#fab').onclick = () => openEditor(null, (isWide() || $('#dayPanel').classList.contains('open')) ? state.day : today());

/* ================= Dictée ================= */
const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
let rec = null, listening = false;
function micUI() {
  $('#edMic').classList.toggle('live', listening);
  $('#micLabel').textContent = listening ? 'J’écoute… touche pour arrêter' : 'Dicter mon rêve';
}
function stopDictation() { if (rec && listening) { try { rec.stop(); } catch {} } listening = false; micUI(); }
$('#edMic').onclick = () => {
  if (!SR) { edText.focus(); return toast('Touche le micro 🎙️ du clavier pour dicter'); }
  if (listening) return stopDictation();
  rec = new SR(); rec.lang = 'fr-FR'; rec.continuous = true; rec.interimResults = true;
  let base = edText.value; if (base && !/\s$/.test(base)) base += ' ';
  rec.onresult = e => {
    let out = '';
    for (let i = 0; i < e.results.length; i++) out += e.results[i][0].transcript;
    out = out.replace(/^\s+/, '');
    if (!base.trim() || /[.!?…]\s*$/.test(base)) out = out.charAt(0).toUpperCase() + out.slice(1);
    edText.value = base + out; edText.scrollTop = edText.scrollHeight; saveDraft();
  };
  rec.onerror = e => {
    if (e.error === 'not-allowed' || e.error === 'service-not-allowed') toast('Autorise le micro, ou utilise le 🎙️ du clavier');
    else if (e.error !== 'aborted' && e.error !== 'no-speech') toast('Dictée interrompue');
  };
  rec.onend = () => { listening = false; micUI(); };
  try { rec.start(); listening = true; micUI(); edText.blur(); }
  catch { toast('Touche le micro 🎙️ du clavier pour dicter'); edText.focus(); }
};

/* ================= Recherche ================= */
$('#btnSearch').onclick = () => { showSheet($('#search')); $('#q').value = ''; doSearch(); setTimeout(() => $('#q').focus(), 60); };
const norm = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
function hl(text, q) {
  if (!q) return esc(text);
  const i = norm(text).indexOf(norm(q));
  if (i < 0) return esc(text);
  return esc(text.slice(0, i)) + '<mark>' + esc(text.slice(i, i + q.length)) + '</mark>' + esc(text.slice(i + q.length));
}
function snippet(text, q) { const i = q ? norm(text).indexOf(norm(q)) : -1; return i < 60 ? text.slice(0, 160) : '…' + text.slice(i - 50, i + 110); }
function doSearch() {
  const q = $('#q').value.trim();
  const res = dreams.filter(d => !q || norm([d.title, d.text, (d.tags || []).join(' ')].join(' ')).includes(norm(q)))
    .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt - a.createdAt).slice(0, 300);
  $('#results').innerHTML = res.length ? res.map(d =>
    `<button class="result" data-go="${d.date}"><div class="rd">${esc(longDate(d.date))}</div><div class="rt">${hl(autoTitle(d), q)}</div><div class="rx">${hl(snippet(d.text, q), q)}</div></button>`).join('')
    : `<div class="empty"><div class="big">${dreams.length ? 'Rien trouvé' : 'Ton carnet est encore vide'}</div>${dreams.length ? 'Essaie un autre mot.' : 'Note ton premier rêve demain matin 🌙'}</div>`;
}
$('#q').addEventListener('input', doSearch);
$('#results').addEventListener('click', e => { const b = e.target.closest('[data-go]'); if (b) { hideAll(); goDay(b.dataset.go); } });

/* ================= Paramètres ================= */
$('#btnSettings').onclick = () => { renderSettings(); showSheet($('#settings')); };
function setSeg(id, v) { $$(`#${id} button`).forEach(b => b.classList.toggle('on', b.dataset.v === String(v))); }
function renderSettings() {
  const nights = new Set(dreams.map(d => d.date));
  let streak = 0, k = today(); if (!nights.has(k)) k = addDays(k, -1);
  while (nights.has(k)) { streak++; k = addDays(k, -1); }
  const lucid = dreams.filter(d => (d.tags || []).includes('Lucide')).length;
  $('#stats').innerHTML = [[dreams.length, 'rêves'], [nights.size, 'nuits'], [streak, "jours d'affilée"], [lucid, 'lucides']]
    .map(([n, l]) => `<div class="stat"><b>${n}</b><span>${l}</span></div>`).join('');
  setSeg('setTheme', S.theme); setSeg('setPaper', S.paper);
  $('#setAccent').innerHTML = Object.entries(ACCENTS).map(([k, a]) => `<button class="swatch${k === S.accent ? ' on' : ''}" style="--a:${a.light[0]};--b:${a.light[1]}" data-v="${k}" aria-label="${a.name}"></button>`).join('');
  $('#setFont').innerHTML = Object.entries(FONTS).map(([k, f]) => `<button class="fontbtn${k === S.font ? ' on' : ''}" data-v="${k}"><b style="font-family:${esc(f.family)};font-size:${Math.round(20 * f.scale)}px">J'ai rêvé…</b><span>${f.label}</span></button>`).join('');
  $('#setSize').value = S.size; $('#sizeVal').textContent = S.size <= 17 ? 'Petit' : S.size <= 20 ? 'Normal' : S.size <= 23 ? 'Grand' : 'Très grand';
  $('#appVersion').textContent = VERSION;
  refreshSettingsSummary();
}
function refreshSettingsSummary() {
  const n = S.notif, all = n.days.length === 7;
  $('#notifSummary').textContent = S.pushSub ? `${n.time.replace(':', 'h')} · ${all ? 'tous les jours' : plural(n.days.length, 'jour') + ' par semaine'}` : 'Une notification chaque matin pour noter ton rêve';
  $('#backupSummary').textContent = S.lastBackup ? `Dernière : ${relDays(S.lastBackup)}` : 'Jamais sauvegardé';
  const sy = S.sync;
  $('#syncSummary').textContent = !sy ? 'Retrouve les mêmes rêves sur iPhone et iPad'
    : (sy.errCode && sy.errCode !== 'offline') ? 'À vérifier ⚠️' : sy.lastSync ? `Activée · ${ago(sy.lastSync)}` : 'Activée';
  $('#pinSummary').textContent = S.pinHash ? 'Activé · touche pour le retirer' : 'Protège ton carnet avec un code à 4 chiffres';
}
const relDays = ts => { const n = daysSince(ts); return n === 0 ? "aujourd'hui" : n === 1 ? 'hier' : `il y a ${n} jours`; };
function onSeg(id, fn) { $(`#${id}`).addEventListener('click', e => { const b = e.target.closest('[data-v]'); if (b) { fn(b.dataset.v); setSeg(id, b.dataset.v); } }); }
onSeg('setTheme', v => { S.theme = v; saveS(); applyLook(); });
onSeg('setPaper', v => { S.paper = v; saveS(); applyLook(); });
$('#setAccent').addEventListener('click', e => { const b = e.target.closest('[data-v]'); if (!b) return; S.accent = b.dataset.v; saveS(); applyLook(); renderSettings(); });
$('#setFont').addEventListener('click', e => { const b = e.target.closest('[data-v]'); if (!b) return; S.font = b.dataset.v; saveS(); applyLook(); renderSettings(); });
$('#setSize').addEventListener('input', e => { S.size = +e.target.value; saveS(); applyLook(); renderSettings(); });

function openSub(id) {
  if (id === 'notifSheet') renderNotif();
  if (id === 'pdfSheet') renderPdf();
  if (id === 'backupSheet') renderBackup();
  if (id === 'tagsSheet') renderTags();
  if (id === 'syncSheet') { syncOffMsg = ''; drawSyncUI(); }
  showSheet($('#' + id));
}

/* ----- Étiquettes ----- */
function renderTags() {
  $('#tagList').innerHTML = S.tags.map((t, i) => `<span class="tag">${esc(t)}<button data-rm="${i}" aria-label="Retirer ${esc(t)}">✕</button></span>`).join('') || '<span class="note">Aucune étiquette.</span>';
}
$('#tagList').addEventListener('click', e => { const b = e.target.closest('[data-rm]'); if (!b) return; S.tags.splice(+b.dataset.rm, 1); S.tags = [...S.tags]; S.prefsAt = Date.now(); saveS(); markDirty(); renderTags(); });
$('#tagAdd').onclick = () => {
  const v = $('#tagNew').value.trim(); if (!v) return;
  if (!S.tags.some(t => norm(t) === norm(v))) { S.tags = [...S.tags, cap(v)]; S.prefsAt = Date.now(); saveS(); markDirty(); }
  $('#tagNew').value = ''; renderTags();
};
$('#tagNew').addEventListener('keydown', e => { if (e.key === 'Enter') $('#tagAdd').click(); });

/* ================= Sauvegarde ================= */
function backupDue() { return S.backupEvery > 0 && dreams.length > 0 && (!S.lastBackup || daysSince(S.lastBackup) >= S.backupEvery); }
function updateBackupBadge() { $('#backupBadge').hidden = !backupDue(); }
$('#btnBackup').onclick = () => { renderBackup(); showSheet($('#backupSheet')); };
function renderBackup() {
  $('#backupStatus').innerHTML = !dreams.length ? '' : S.lastBackup
    ? `<div class="status ${backupDue() ? 'warn' : 'ok'}">${backupDue() ? '⚠️' : '✅'} Dernière sauvegarde : ${relDays(S.lastBackup)} · ${plural(dreams.length, 'rêve')} dans le carnet</div>`
    : `<div class="status warn">⚠️ Tu n'as encore jamais sauvegardé tes ${plural(dreams.length, 'rêve')}.</div>`;
  setSeg('bEvery', S.backupEvery);
}
onSeg('bEvery', v => { S.backupEvery = +v; saveS(); renderBackup(); updateBackupBadge(); });
async function shareFile(file, title) {
  try {
    if (navigator.canShare && navigator.canShare({ files: [file] })) { await navigator.share({ files: [file], title }); return true; }
  } catch (e) { if (e.name === 'AbortError') return false; }
  const a = document.createElement('a'); a.href = URL.createObjectURL(file); a.download = file.name; document.body.appendChild(a); a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1500);
  return true;
}
async function doBackup() {
  const keep = ['theme', 'accent', 'font', 'size', 'paper', 'tags', 'extraYears', 'notif', 'pdf', 'backupEvery'];
  const settings = Object.fromEntries(keep.map(k => [k, S[k]]));
  const json = JSON.stringify({ app: 'carnet-de-reves', version: 2, exportedAt: new Date().toISOString(), count: dreams.length, settings, dreams }, null, 1);
  const ok = await shareFile(new File([json], `carnet-de-reves-sauvegarde-${today()}.json`, { type: 'application/json' }), 'Sauvegarde du carnet de rêves');
  if (ok) { S.lastBackup = Date.now(); saveS(); renderBackup(); updateBackupBadge(); toast('Sauvegarde créée 💾'); $('#banner').hidden = true; }
}
$('#bSave').onclick = doBackup;
$('#bRestore').onclick = () => $('#importFile').click();
$('#importFile').onchange = async e => {
  const f = e.target.files[0]; e.target.value = ''; if (!f) return;
  try {
    const data = JSON.parse(await f.text()), list = Array.isArray(data) ? data : data.dreams;
    if (!Array.isArray(list)) throw 0;
    const byId = new Map(dreams.map(d => [d.id, d])); const toSave = []; let added = 0, updated = 0;
    for (const d of list) {
      if (!d || !/^\d{4}-\d{2}-\d{2}$/.test(d.date) || typeof d.text !== 'string') continue;
      const clean = { id: d.id || uid(), date: d.date, title: d.title || '', text: d.text, tags: Array.isArray(d.tags) ? d.tags : [], createdAt: d.createdAt || Date.now(), updatedAt: d.updatedAt || d.createdAt || Date.now() };
      const ex = byId.get(clean.id);
      if (!ex) {
        if (tombs[clean.id]) { delete tombs[clean.id]; saveTombs(); clean.updatedAt = Date.now(); } // rêve supprimé puis restauré : il l'emporte
        dreams.push(clean); byId.set(clean.id, clean); toSave.push(clean); added++;
      }
      else if (clean.updatedAt > (ex.updatedAt || 0)) { Object.assign(ex, clean); toSave.push(ex); updated++; }
    }
    if (toSave.length) { await Store.put(toSave); markDirty(); }
    if (data.settings && confirm('Reprendre aussi l’apparence et les étiquettes de cette sauvegarde ?')) {
      const st = data.settings;
      for (const k of ['theme', 'accent', 'font', 'size', 'paper', 'pdf', 'backupEvery']) if (st[k] !== undefined) S[k] = st[k];
      if (Array.isArray(st.tags)) S.tags = [...new Set([...S.tags, ...st.tags])];
      if (Array.isArray(st.extraYears)) S.extraYears = [...new Set([...S.extraYears, ...st.extraYears])];
      S.prefsAt = Date.now(); saveS(); applyLook(); markDirty();
    }
    changed(); hideAll(); render();
    toast(added || updated ? `${plural(added, 'rêve ajouté', 'rêves ajoutés')}${updated ? `, ${updated} mis à jour` : ''} ✨` : 'Aucun nouveau rêve dans ce fichier');
  } catch { toast('Ce fichier n’est pas une sauvegarde valide'); }
};

/* ================= Rappel du matin (Web Push) ================= */
const b64u = buf => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const fromB64u = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s.length + 3) % 4)), c => c.charCodeAt(0));
const pushSupported = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
const DAY_LETTERS = [[1, 'L'], [2, 'M'], [3, 'M'], [4, 'J'], [5, 'V'], [6, 'S'], [0, 'D']];
const notifCode = () => {
  if (!S.pushSub || !S.vapid) return '';
  const cfg = { v: 1, sub: S.pushSub, vapid: S.vapid, time: S.notif.time, days: S.notif.days, tz: Intl.DateTimeFormat().resolvedOptions().timeZone || 'Europe/Paris',
    title: 'Carnet de rêves', body: S.notif.msg, url: new URL('./?nouveau=1', location.href).href };
  return btoa(unescape(encodeURIComponent(JSON.stringify(cfg))));
};
function renderNotif() {
  $('#nTime').value = S.notif.time; $('#nMsg').value = S.notif.msg;
  $('#nDays').innerHTML = DAY_LETTERS.map(([d, l]) => `<button class="${S.notif.days.includes(d) ? 'on' : ''}" data-d="${d}">${l}</button>`).join('');
  let st;
  if (!pushSupported()) st = isIOS && !standalone
    ? `<div class="status warn">📲 Sur iPhone et iPad, les notifications ne marchent que dans l'app installée : Safari → <b>Partager</b> → <b>Sur l'écran d'accueil</b>, puis ouvre le carnet depuis son icône.</div>`
    : `<div class="status warn">Ce navigateur ne gère pas les notifications. Sur iPhone, il faut iOS 16.4 ou plus récent et l'app installée sur l'écran d'accueil.</div>`;
  else if (Notification.permission === 'denied') st = `<div class="status warn">🔕 Les notifications sont bloquées. Va dans Réglages → Notifications → Rêves pour les autoriser.</div>`;
  else if (S.pushSub && S.notifCopied && S.notifCopied !== notifCode()) st = `<div class="status warn">✏️ Tu as changé l'heure, les jours ou le message : recopie le code dans le secret GitHub <b>RAPPEL_CONFIG</b>.</div>`;
  else if (S.pushSub && S.notifCopied) st = `<div class="status ok">✅ Rappel prêt. Tu seras prévenu·e à ${S.notif.time.replace(':', 'h')}.</div>`;
  else if (S.pushSub) st = `<div class="status ok">✅ Notifications autorisées. Il reste à copier le code dans GitHub (étapes 2 et 3).</div>`;
  else st = '';
  $('#notifStatus').innerHTML = st;
  $('#nEnable').textContent = S.pushSub ? 'Notifications activées ✓' : 'Autoriser les notifications';
  $('#nCopy').disabled = !S.pushSub;
  const h = location.hostname;
  if (h.endsWith('.github.io')) {
    const owner = h.split('.')[0], repo = location.pathname.split('/').filter(Boolean)[0] || h;
    const a = $('#nSecretLink'); a.href = `https://github.com/${owner}/${repo}/settings/secrets/actions`; a.hidden = false;
  }
}
$('#nTime').addEventListener('change', e => { if (e.target.value) { S.notif.time = e.target.value; saveS(); renderNotif(); } });
$('#nMsg').addEventListener('change', e => { S.notif.msg = e.target.value.trim() || DEFAULTS.notif.msg; saveS(); renderNotif(); });
$('#nDays').addEventListener('click', e => {
  const b = e.target.closest('[data-d]'); if (!b) return;
  const d = +b.dataset.d, set = new Set(S.notif.days); set.has(d) ? set.delete(d) : set.add(d);
  if (!set.size) return toast('Garde au moins un jour');
  S.notif.days = [...set]; saveS(); renderNotif();
});
$('#nEnable').onclick = async () => {
  if (!pushSupported()) return renderNotif();
  const perm = await Notification.requestPermission();
  if (perm !== 'granted') { renderNotif(); return toast('Notifications refusées'); }
  try {
    if (!S.vapid) {
      const kp = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
      const pub = b64u(await crypto.subtle.exportKey('raw', kp.publicKey));
      const jwk = await crypto.subtle.exportKey('jwk', kp.privateKey);
      S.vapid = { pub, priv: jwk.d }; saveS();
    }
    const reg = await navigator.serviceWorker.ready;
    let sub = await reg.pushManager.getSubscription();
    if (sub) {
      const k = sub.options && sub.options.applicationServerKey;
      if (k && b64u(k) !== S.vapid.pub) { await sub.unsubscribe(); sub = null; }
    }
    if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: fromB64u(S.vapid.pub) });
    S.pushSub = sub.toJSON(); saveS(); renderNotif(); toast('Notifications activées 🔔');
  } catch (err) { console.error(err); toast('Activation impossible sur cet appareil'); }
};
$('#nCopy').onclick = async () => {
  const code = notifCode(); if (!code) return;
  try { await navigator.clipboard.writeText(code); }
  catch { const t = document.createElement('textarea'); t.value = code; document.body.appendChild(t); t.select(); document.execCommand('copy'); t.remove(); }
  S.notifCopied = code; saveS(); renderNotif(); toast('Code copié 📋 Colle-le dans GitHub');
};
$('#nTest').onclick = async () => {
  if (!pushSupported()) return toast('Notifications indisponibles ici');
  if (Notification.permission !== 'granted' && (await Notification.requestPermission()) !== 'granted') return toast('Notifications refusées');
  const reg = await navigator.serviceWorker.ready;
  reg.showNotification('Carnet de rêves', { body: S.notif.msg, icon: 'icons/icon-192.png', tag: 'essai', data: { url: './?nouveau=1' } });
};

/* ================= Carnet PDF ================= */
function loadScript(src) {
  return new Promise((res, rej) => { if (document.querySelector(`script[src="${src}"]`)) return res(); const s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = rej; document.head.appendChild(s); });
}
function renderPdf() {
  const P = S.pdf;
  $('#pTitle').value = P.title; $('#pAuthor').value = P.author;
  const years = [...new Set(dreams.map(d => d.date.slice(0, 4)))].sort().reverse();
  $('#pRange').innerHTML = `<option value="all">Tout le carnet (${plural(dreams.length, 'rêve')})</option>` +
    years.map(y => `<option value="${y}">${y} (${plural(dreams.filter(d => d.date.startsWith(y)).length, 'rêve')})</option>`).join('');
  $('#pRange').value = years.includes(P.range) ? P.range : 'all';
  setSeg('pFormat', P.format); setSeg('pFlow', P.flow); setSeg('pPaper', P.paper);
  $('#pMake').disabled = !dreams.length; $('#pProg').hidden = true;
}
onSeg('pFormat', v => { S.pdf.format = v; saveS(); });
onSeg('pFlow', v => { S.pdf.flow = v; saveS(); });
onSeg('pPaper', v => { S.pdf.paper = v; saveS(); });
$('#pTitle').addEventListener('change', e => { S.pdf.title = e.target.value.trim() || DEFAULTS.pdf.title; saveS(); });
$('#pAuthor').addEventListener('change', e => { S.pdf.author = e.target.value.trim(); saveS(); });
$('#pRange').addEventListener('change', e => { S.pdf.range = e.target.value; saveS(); });
$('#pMake').onclick = async () => {
  const btn = $('#pMake'), prog = $('#pProg'), bar = prog.firstElementChild;
  S.pdf.title = $('#pTitle').value.trim() || DEFAULTS.pdf.title; S.pdf.author = $('#pAuthor').value.trim(); saveS();
  const sel = S.pdf.range === 'all' ? dreams : dreams.filter(d => d.date.startsWith(S.pdf.range));
  if (!sel.length) return toast('Aucun rêve à mettre en page');
  btn.disabled = true; btn.textContent = 'Mise en page…'; prog.hidden = false; bar.style.width = '5%';
  try {
    await loadScript('vendor/pdf-lib.min.js'); await loadScript('vendor/fontkit.umd.min.js'); await loadScript('js/pdf.js');
    bar.style.width = '15%';
    const f = FONTS[S.font] || FONTS.lora;
    const [reg, ital, bold] = await Promise.all(f.files.map(n => fetch(`fonts/${n}.woff`).then(r => r.arrayBuffer())));
    const accent = (ACCENTS[S.accent] || ACCENTS.lavande).light[0];
    const bytes = await window.makeDreamBook({
      dreams: sel, fonts: { reg, ital, bold, scale: f.scale, italicTitles: f.title === 'italic' },
      accent, yearColor, opts: { ...S.pdf, rangeLabel: S.pdf.range },
      onProgress: p => { bar.style.width = (15 + p * 80) + '%'; },
    });
    bar.style.width = '100%';
    const name = `${S.pdf.title.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^\w -]+/g, '').trim().replace(/\s+/g, '-') || 'carnet-de-reves'}${S.pdf.range !== 'all' ? '-' + S.pdf.range : ''}.pdf`;
    await shareFile(new File([bytes], name, { type: 'application/pdf' }), S.pdf.title);
    toast('Ton carnet est prêt 📖');
  } catch (err) { console.error(err); toast('La création du PDF a échoué'); }
  btn.disabled = false; btn.textContent = 'Créer mon carnet PDF'; setTimeout(() => { prog.hidden = true; }, 800);
};

/* ================= Code secret ================= */
const sha = async s => b64u(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)));
let lockMode = 'unlock', pinBuf = '', pinFirst = '', onUnlock = null;
$('#keypad').innerHTML = ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'x', '0', '<'].map(k =>
  k === 'x' ? '<button class="txt" data-k="x" id="lockCancel">Annuler</button>' : k === '<' ? '<button class="txt" data-k="<" aria-label="Effacer">⌫</button>' : `<button data-k="${k}">${k}</button>`).join('');
function showLock(mode, msg) {
  lockMode = mode; pinBuf = ''; drawPins();
  $('#lockMsg').textContent = msg; $('#lockCancel').style.visibility = mode === 'unlock' ? 'hidden' : 'visible';
  $('#lock').hidden = false;
}
const drawPins = () => $$('#pins i').forEach((i, n) => i.classList.toggle('on', n < pinBuf.length));
const shake = () => { const p = $('#pins'); p.classList.remove('shake'); void p.offsetWidth; p.classList.add('shake'); };
function hideLock() { $('#lock').hidden = true; document.documentElement.classList.remove('locked'); }
$('#keypad').addEventListener('click', async e => {
  const b = e.target.closest('[data-k]'); if (!b) return;
  const k = b.dataset.k;
  if (k === 'x') return hideLock();
  if (k === '<') { pinBuf = pinBuf.slice(0, -1); return drawPins(); }
  if (pinBuf.length >= 4) return;
  pinBuf += k; drawPins();
  if (pinBuf.length < 4) return;
  const pin = pinBuf; await new Promise(r => setTimeout(r, 120));
  if (lockMode === 'unlock' || lockMode === 'remove') {
    if (await sha(S.pinSalt + pin) === S.pinHash) {
      if (lockMode === 'remove') { S.pinHash = ''; S.pinSalt = ''; saveS(); refreshSettingsSummary(); toast('Code secret retiré'); }
      hideLock(); if (onUnlock) { const f = onUnlock; onUnlock = null; f(); }
    } else { shake(); pinBuf = ''; drawPins(); }
  } else if (lockMode === 'set1') { pinFirst = pin; showLock('set2', 'Confirme ton code'); }
  else if (lockMode === 'set2') {
    if (pin !== pinFirst) { shake(); return showLock('set1', 'Les codes ne correspondent pas. Recommence.'); }
    S.pinSalt = uid(); S.pinHash = await sha(S.pinSalt + pin); saveS(); refreshSettingsSummary(); hideLock();
    toast('Code secret activé 🔒');
  }
});
document.addEventListener('keydown', e => { if (!$('#lock').hidden && /^[0-9]$|^Backspace$/.test(e.key)) { const b = $(`#keypad [data-k="${e.key === 'Backspace' ? '<' : e.key}"]`); if (b) b.click(); } });
$('#rowPin').onclick = () => {
  if (S.pinHash) showLock('remove', 'Entre ton code pour le retirer');
  else if (confirm('Choisis un code à 4 chiffres pour ouvrir ton carnet.\n\nAttention : si tu l’oublies, il n’y a aucun moyen de le récupérer. Fais une sauvegarde avant.')) showLock('set1', 'Choisis un code à 4 chiffres');
};
let hiddenAt = 0;
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { hiddenAt = Date.now(); stopDictation(); return; }
  edDate.max = today();
  if (S.pinHash && Date.now() - hiddenAt > 60000 && $('#lock').hidden) showLock('unlock', 'Entre ton code');
  render();
  syncNow();
});
window.addEventListener('online', () => syncNow());
setInterval(() => { if (!document.hidden && S.sync) syncNow(); }, 60000); // ramasse les rêves notés sur l'autre appareil

/* ================= Divers ================= */
let toastT;
function toast(msg) { const t = $('#toast'); t.textContent = msg; t.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('show'), 2600); }

function showBanner() {
  const b = $('#banner');
  if (isIOS && !standalone && !localStorage.getItem('carnet-reves.installHint')) {
    b.innerHTML = `<b>Installe ton carnet :</b> dans Safari, touche <b>Partager</b> puis <b>« Sur l'écran d'accueil »</b>. Il s'ouvrira en plein écran, et tu pourras recevoir le rappel du matin.<button class="x" aria-label="Fermer">✕</button>`;
    b.hidden = false;
    b.querySelector('.x').onclick = () => { b.hidden = true; localStorage.setItem('carnet-reves.installHint', '1'); };
  } else if (backupDue() && S.bannerDay !== today()) {
    b.innerHTML = `<b>💾 Pense à sauvegarder.</b> ${S.lastBackup ? `Ta dernière sauvegarde date d'il y a ${daysSince(S.lastBackup)} jours.` : 'Tu n’as encore jamais sauvegardé ton carnet.'}<br><button class="act">Sauvegarder maintenant</button><button class="x" aria-label="Fermer">✕</button>`;
    b.hidden = false;
    b.querySelector('.x').onclick = () => { b.hidden = true; S.bannerDay = today(); saveS(); };
    b.querySelector('.act').onclick = () => { b.hidden = true; S.bannerDay = today(); saveS(); doBackup(); };
  }
}

document.addEventListener('keydown', e => {
  if (!$('#lock').hidden) return;
  const top = stack[stack.length - 1];
  if (e.key === 'Escape') { if (top && top.id === 'editor') closeEditor(); else if (top) closeTop(); else closeDay(); }
  if ((e.metaKey || e.ctrlKey) && e.key === 'Enter' && top && top.id === 'editor') $('#edSave').click();
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'n' && !top) { e.preventDefault(); $('#fab').click(); }
});
matchMedia('(min-width: 860px)').addEventListener('change', () => { closeDay(); render(); });

// Ouverture depuis la notification : on ouvre directement une page pour écrire
function openNewFromNotification() {
  const go = () => { hideAll(); goDay(today(), false); openEditor(null, today()); };
  if (!$('#lock').hidden) onUnlock = go; else go();
}
if ('serviceWorker' in navigator) navigator.serviceWorker.addEventListener('message', e => { if (e.data === 'nouveau') openNewFromNotification(); });

/* ================= Démarrage ================= */
(async () => {
  await Store.open();
  dreams = await Store.all();
  // Migration depuis la première version (localStorage) vers IndexedDB
  if (!Store.fallback) {
    try {
      const old = JSON.parse(localStorage.getItem(OLD_KEY) || 'null');
      if (Array.isArray(old) && old.length) {
        const ids = new Set(dreams.map(d => d.id)), add = old.filter(d => !ids.has(d.id));
        if (add.length) { await Store.put(add); dreams.push(...add); }
        localStorage.setItem(OLD_KEY + '.ancien', JSON.stringify(old)); localStorage.removeItem(OLD_KEY);
      }
    } catch {}
  }
  if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
  changed(); render(); drawSyncUI();
  if (S.pinHash) showLock('unlock', 'Entre ton code'); else document.documentElement.classList.remove('locked');
  showBanner();
  syncNow();
  if (new URLSearchParams(location.search).has('nouveau')) { history.replaceState(null, '', location.pathname); openNewFromNotification(); }
  if ('serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('sw.js').catch(() => {});
})();
})();
