const { app, BrowserWindow, ipcMain, safeStorage, shell, Menu } = require('electron');
const path = require('path');
const fs = require('fs');

const BASE = 'appbZwHABq0FBRm9A';
const LINK_FIELD = 'fldnkX5pG1qaryHu0'; // lien logement dans Commissions
let win = null;

const tokenFile = (name = 'airtable-token.bin') => path.join(app.getPath('userData'), name);
const AI_FILE = 'anthropic-key.bin';
const WRITE_FILE = 'airtable-write-token.bin';
const MSG_TABLE = 'tbllBZyjXhfXfJvIh';

function readToken(name) {
  try {
    const raw = fs.readFileSync(tokenFile(name), 'utf8');
    if (raw.startsWith('enc:')) return safeStorage.decryptString(Buffer.from(raw.slice(4), 'base64'));
    if (raw.startsWith('plain:')) return raw.slice(6);
  } catch (e) {}
  return null;
}

function writeToken(t, name) {
  const data = safeStorage.isEncryptionAvailable()
    ? 'enc:' + safeStorage.encryptString(t).toString('base64')
    : 'plain:' + t;
  fs.writeFileSync(tokenFile(name), data, { mode: 0o600 });
}

function clearToken(name) {
  try { fs.unlinkSync(tokenFile(name)); } catch (e) {}
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function api(url, token) {
  for (let i = 0; i < 4; i++) {
    const res = await fetch(url, { headers: { Authorization: 'Bearer ' + token } });
    if (res.status === 429) { await sleep(1500 * (i + 1)); continue; }
    if (res.status === 401) throw new Error('Jeton refusé par Airtable (401). Vérifie le jeton.');
    if (res.status === 403) throw new Error('Accès refusé (403). Le jeton n’a pas accès à cette base ou à la lecture des enregistrements.');
    if (res.status === 404) throw new Error('Table ou base introuvable (404).');
    if (!res.ok) throw new Error('Erreur Airtable ' + res.status);
    return res.json();
  }
  throw new Error('Airtable est saturé (trop de requêtes). Réessaie dans une minute.');
}

// Normalise une valeur REST pour qu'elle ressemble à ce qu'attend le tableau de bord.
function norm(fieldId, v) {
  if (Array.isArray(v)) {
    if (fieldId === LINK_FIELD) return v.map((x) => (typeof x === 'string' ? { id: x } : x));
    return v.length ? v[0] : null; // lookup / rollup : première valeur
  }
  return v;
}

async function fetchTable(tableId, fieldIds, opts) {
  const token = readToken();
  if (!token) throw new Error('NO_TOKEN');
  const out = [];
  let offset;
  do {
    const u = new URL(`https://api.airtable.com/v0/${BASE}/${tableId}`);
    u.searchParams.set('returnFieldsByFieldId', 'true');
    u.searchParams.set('pageSize', '100');
    fieldIds.forEach((f) => u.searchParams.append('fields[]', f));
    if (opts && opts.recentDays && /^fld[A-Za-z0-9]{14}$/.test(opts.dateField || '')) {
      const n = Math.min(365, Math.max(1, Number(opts.recentDays) | 0));
      u.searchParams.set('filterByFormula', `IS_AFTER({${opts.dateField}}, DATEADD(TODAY(), -${n}, 'day'))`);
    }
    if (offset) u.searchParams.set('offset', offset);
    const j = await api(u.toString(), token);
    for (const r of j.records) {
      const c = {};
      for (const [k, v] of Object.entries(r.fields || {})) c[k] = norm(k, v);
      out.push({ id: r.id, cellValuesByFieldId: c });
    }
    offset = j.offset;
    if (offset) await sleep(220); // < 5 requêtes / seconde
  } while (offset);
  return out;
}

ipcMain.handle('auron:status', () => ({ hasToken: !!readToken(), encrypted: safeStorage.isEncryptionAvailable() }));

ipcMain.handle('auron:saveToken', async (_e, token) => {
  const t = String(token || '').trim();
  if (!/^pat[A-Za-z0-9]+\.[A-Za-z0-9]+$/.test(t)) return { ok: false, error: 'Ce jeton n’a pas le bon format (il commence par « pat »).' };
  try {
    await api(`https://api.airtable.com/v0/${BASE}/tbl0a0ZXTB1Ig6EQs?maxRecords=1&returnFieldsByFieldId=true`, t);
    writeToken(t);
    return { ok: true };
  } catch (e) {
    return { ok: false, error: e.message };
  }
});

ipcMain.handle('auron:clearToken', () => { clearToken(); return { ok: true }; });

ipcMain.handle('auron:fetchTable', async (_e, tableId, fieldIds, opts) => {
  if (!/^tbl[A-Za-z0-9]{14}$/.test(tableId) || !Array.isArray(fieldIds) || !fieldIds.every((f) => /^fld[A-Za-z0-9]{14}$/.test(f))) {
    throw new Error('Requête invalide');
  }
  try {
    return { ok: true, records: await fetchTable(tableId, fieldIds, opts) };
  } catch (e) {
    return { ok: false, error: e.message };
  }
});

ipcMain.handle('auron:aiStatus', () => ({ hasKey: !!readToken(AI_FILE) }));
ipcMain.handle('auron:saveAiKey', (_e, key) => {
  const k = String(key || '').trim();
  if (!/^sk-ant-[A-Za-z0-9_-]{20,}$/.test(k)) return { ok: false, error: 'Cette clé n’a pas le bon format (elle commence par « sk-ant- »).' };
  writeToken(k, AI_FILE);
  return { ok: true };
});
ipcMain.handle('auron:clearAiKey', () => { clearToken(AI_FILE); return { ok: true }; });

ipcMain.handle('auron:ai', async (_e, payload) => {
  const key = readToken(AI_FILE);
  if (!key) return { ok: false, error: 'NO_KEY' };
  const { system, messages } = payload || {};
  if (typeof system !== 'string' || system.length > 30000 || !Array.isArray(messages) || messages.length < 1 || messages.length > 20 ||
      !messages.every((m) => m && (m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string' && m.content.length < 30000)) {
    return { ok: false, error: 'Requête invalide' };
  }
  try {
    const res = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-api-key': key, 'anthropic-version': '2023-06-01' },
      body: JSON.stringify({ model: 'claude-sonnet-5-5', max_tokens: 1500, system, messages }),
    });
    const j = await res.json().catch(() => ({}));
    if (res.status === 401) return { ok: false, error: 'Clé API refusée par Anthropic. Vérifie la clé.' };
    if (res.status === 429) return { ok: false, error: 'Trop de demandes ou crédit insuffisant. Réessaie dans un instant.' };
    if (!res.ok) return { ok: false, error: (j.error && j.error.message) || 'Erreur Anthropic ' + res.status };
    const text = (j.content || []).filter((b) => b.type === 'text').map((b) => b.text).join('\n').trim();
    return { ok: true, text };
  } catch (e) {
    return { ok: false, error: 'Connexion impossible : ' + e.message };
  }
});

ipcMain.handle('auron:writeStatus', () => ({ hasWrite: !!readToken(WRITE_FILE) }));
ipcMain.handle('auron:saveWriteToken', async (_e, token) => {
  const t = String(token || '').trim();
  if (!/^pat[A-Za-z0-9]+\.[A-Za-z0-9]+$/.test(t)) return { ok: false, error: 'Ce jeton n’a pas le bon format (il commence par « pat »).' };
  try {
    const me = await api('https://api.airtable.com/v0/meta/whoami', t);
    if (!(me.scopes || []).includes('data.records:write')) return { ok: false, error: 'Ce jeton n’a pas la portée data.records:write.' };
    writeToken(t, WRITE_FILE);
    return { ok: true };
  } catch (e) { return { ok: false, error: e.message }; }
});
ipcMain.handle('auron:clearWriteToken', () => { clearToken(WRITE_FILE); return { ok: true }; });

// Valider (Oui) ou refuser (Non) une réponse IA : seuls les champs « Validé ? » et « Réponse IA » de la table Messages sont modifiés.
ipcMain.handle('auron:updateMessage', async (_e, p) => {
  const { id, reply, decision } = p || {};
  if (!/^rec[A-Za-z0-9]{14}$/.test(id || '') || !['Oui', 'Non'].includes(decision) || typeof reply !== 'string' || reply.length > 10000) return { ok: false, error: 'Requête invalide' };
  if (decision === 'Oui' && !reply.trim()) return { ok: false, error: 'La réponse est vide.' };
  const token = readToken(WRITE_FILE) || readToken();
  if (!token) return { ok: false, error: 'NEED_WRITE' };
  const fields = { fldLuwOypnMz6rKrZ: decision };
  if (decision === 'Oui') fields.fld4AZ8sUG3mRw2QW = reply;
  try {
    const res = await fetch(`https://api.airtable.com/v0/${BASE}/${MSG_TABLE}/${id}`, {
      method: 'PATCH',
      headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
      body: JSON.stringify({ fields, typecast: true }),
    });
    if (res.status === 401 || res.status === 403) return { ok: false, error: 'NEED_WRITE' };
    if (!res.ok) { const j = await res.json().catch(() => ({})); return { ok: false, error: (j.error && j.error.message) || 'Erreur Airtable ' + res.status }; }
    return { ok: true };
  } catch (e) { return { ok: false, error: 'Connexion impossible : ' + e.message }; }
});

const REPO = 'lcdgestions-cpu/lcd_tracker';
const semver = (v) => String(v).replace(/^v/, '').split('.').map((n) => parseInt(n, 10) || 0);
const isNewer = (a, b) => { const x = semver(a), y = semver(b); for (let i = 0; i < 3; i++) { if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0); } return false; };

ipcMain.handle('auron:checkUpdate', async () => {
  try {
    const res = await fetch(`https://api.github.com/repos/${REPO}/releases/latest`, { headers: { Accept: 'application/vnd.github+json', 'User-Agent': 'conciergerie-auronais' } });
    if (!res.ok) return { available: false };
    const j = await res.json();
    const v = String(j.tag_name || '').replace(/^v/, '');
    return { available: !!v && isNewer(v, app.getVersion()), version: v, current: app.getVersion() };
  } catch (e) { return { available: false }; }
});

ipcMain.handle('auron:openRelease', () => { shell.openExternal(`https://github.com/${REPO}/releases/latest`); });

function createWindow() {
  win = new BrowserWindow({
    width: 1320,
    height: 900,
    minWidth: 900,
    minHeight: 600,
    title: 'Conciergerie des Auronais',
    icon: path.join(__dirname, 'build', 'icon.png'),
    backgroundColor: '#F8F6F2',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });
  win.setMenuBarVisibility(false);
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https:\/\/airtable\.com\//.test(url)) shell.openExternal(url);
    return { action: 'deny' };
  });
  win.webContents.on('will-navigate', (e, url) => { if (!url.startsWith('file://')) e.preventDefault(); });
  win.loadFile(path.join(__dirname, 'renderer', 'index.html'));
}

function buildMenu() {
  const isMac = process.platform === 'darwin';
  const send = (ch) => win && win.webContents.send(ch);
  const tpl = [
    ...(isMac ? [{ role: 'appMenu' }] : []),
    {
      label: 'Tableau de bord',
      submenu: [
        { label: 'Actualiser les données', accelerator: 'CmdOrCtrl+R', click: () => send('auron:refresh') },
        { label: 'Jeton Airtable…', click: () => send('auron:settings') },
        { type: 'separator' },
        isMac ? { role: 'close' } : { role: 'quit' },
      ],
    },
    { role: 'editMenu' },
    { label: 'Affichage', submenu: [{ role: 'zoomIn' }, { role: 'zoomOut' }, { role: 'resetZoom' }, { role: 'togglefullscreen' }] },
  ];
  Menu.setApplicationMenu(Menu.buildFromTemplate(tpl));
}

app.whenReady().then(() => {
  buildMenu();
  createWindow();
  app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) createWindow(); });
});

app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });
