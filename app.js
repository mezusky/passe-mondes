// Passe-Mondes : le site (sans framework)
(() => {
  const CFG = window.GUILDE_CONFIG || {};
  const API = (CFG.API_URL || '').replace(/\/+$/, '');
  const $ = (s, r = document) => r.querySelector(s);
  const app = $('#app');
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const EL = { feu: 'Feu', givre: 'Givre', foudre: 'Foudre' };
  const fmt = (n) => Number(n || 0).toLocaleString('fr-FR');
  const store = {
    get(k) { try { return localStorage.getItem(k); } catch { return null; } },
    set(k, v) { try { localStorage.setItem(k, v); } catch { /* navigation privée */ } },
    del(k) { try { localStorage.removeItem(k); } catch { /* */ } },
  };
  let token = store.get('guilde_token');
  let DATA = null; let ME = null;

  async function api(path, opts = {}) {
    const headers = { 'Content-Type': 'application/json' };
    if (token) headers.Authorization = 'Bearer ' + token;
    const r = await fetch(API + path, { method: opts.method || 'GET', headers, body: opts.body ? JSON.stringify(opts.body) : undefined, keepalive: !!opts.keepalive });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) { const e = new Error(j.error || 'Erreur réseau'); e.status = r.status; throw e; }
    return j;
  }
  // Notification « un boss est là » : seulement si le joueur la demande (lien après ses 30 attaques ou menu du compte).
  // Une par grand boss, jamais pour les errants. Sur iPhone, il faut d'abord ajouter le site à l'écran d'accueil (règle d'Apple).
  const PUSH = { ok: 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window, key: null, on: false, busy: false,
    ios: /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1),
    app: (() => { try { return matchMedia('(display-mode: standalone)').matches || navigator.standalone === true; } catch { return false; } })() };
  const pushBloque = () => PUSH.ok && Notification.permission === 'denied';
  const pushPossible = () => !!(PUSH.key && ME && !PUSH.on && !pushBloque());
  const u8 = (b64) => { const s = atob(b64.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - (b64.length % 4)) % 4)); return Uint8Array.from(s, (c) => c.charCodeAt(0)); };
  async function pushInit() { // une fois par visite : le serveur sait-il envoyer ? ce navigateur est-il déjà abonné ?
    if (!PUSH.ok || !token || PUSH.key) return;
    try { PUSH.key = (await api('/api/push/key')).key; } catch { return; } // ancien serveur : la fonction reste cachée
    try {
      const reg = await navigator.serviceWorker.getRegistration('./'); const sub = reg && await reg.pushManager.getSubscription();
      if (sub && Notification.permission === 'granted') { PUSH.on = true; api('/api/push/sub', { method: 'POST', body: { endpoint: sub.endpoint } }).catch(() => {}); }
    } catch { /* */ }
  }
  async function pushSet(on) {
    if (PUSH.busy || !PUSH.key || !ME) return; PUSH.busy = true;
    try {
      if (on) {
        if (await Notification.requestPermission() !== 'granted') { toast('Notifications refusées : tu peux les autoriser dans les réglages du navigateur.'); return; }
        const reg = await navigator.serviceWorker.register('sw.js', { scope: './' }); await navigator.serviceWorker.ready;
        const sub = (await reg.pushManager.getSubscription()) || await Promise.race([reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: u8(PUSH.key) }), new Promise((_, ko) => setTimeout(() => ko(new Error('délai')), 20000))]);
        await api('/api/push/sub', { method: 'POST', body: { endpoint: sub.endpoint } });
        PUSH.on = true; toast('C\'est noté : tu seras prévenu à l\'arrivée du prochain grand boss.');
      } else {
        const reg = await navigator.serviceWorker.getRegistration('./'); const sub = reg && await reg.pushManager.getSubscription();
        if (sub) { await api('/api/push/sub', { method: 'POST', body: { endpoint: sub.endpoint, enable: false } }).catch(() => {}); await sub.unsubscribe(); }
        PUSH.on = false; toast('Notifications coupées.');
      }
    } catch (e) { toast(e.status ? e.message : 'Ce navigateur n\'a pas pu activer les notifications.'); } finally { PUSH.busy = false; }
  }
  const pushLien = () => pushPossible() ? '<p class="ntf"><button type="button" class="lnk" data-f="notif">🔔 Me prévenir quand un boss arrive</button></p>'
    : ME && PUSH.ios && !PUSH.app && !PUSH.ok ? '<p class="ntf muted">🔔 Pour être prévenu des boss : Partager, puis « Sur l\'écran d\'accueil ».</p>' : '';
  const pushLigne = () => {
    if (!ME) return '';
    if (PUSH.ios && !PUSH.app && PUSH.ok === false) return '<div class="muted" style="font-size:12px">🔔 Pour être prévenu des boss sur iPhone : bouton Partager, puis « Sur l\'écran d\'accueil ».</div>';
    if (!PUSH.key) return '';
    if (pushBloque()) return '<div class="muted" style="font-size:12px">🔔 Notifications bloquées dans les réglages du navigateur.</div>';
    return `<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;font-size:12.5px"><span>🔔 Me prévenir quand un boss arrive</span><button class="lnk" id="pushb">${PUSH.on ? 'Couper' : 'Activer'}</button></div>`;
  };
  // Fêtes des Mondes : versions de fête de certains boss, du 23/12/2026 au 01/01/2027 inclus (heure de Paris). Image absente = image normale.
  const FETES = { kinds: ['king-congele', 'jurassic-pork', 'pandastre', 'chatastrophe', 'codzilla', 'tresorus'], from: Date.UTC(2026, 11, 22, 23), to: Date.UTC(2027, 0, 1, 23) };
  const bossImg = (kind) => { const t = Date.now(); return (t >= FETES.from && t < FETES.to && FETES.kinds.includes(kind)) ? `img/boss/${kind}-fetes.webp` : `img/boss/${kind}.webp`; };
  document.addEventListener('error', (e) => { const t = e.target; if (t && t.tagName === 'IMG' && /-fetes\.webp$/.test(t.src)) t.src = t.src.replace(/-fetes\.webp$/, '.webp'); }, true);
  const itemImg = (key) => `img/objets/${key}.webp`;
  const GHOST = { tete: 'bol_melon', cou: 'torchon_noue', bijou: 'bague_glacon', arme: 'cuillere_bois', relique: 'pelote_laine' };
  const heroImg = (hero, tier) => `img/heros/${hero}-${tier + 1}.webp`;
  const AV_POS = {"garcon-1": "43.3% 0.0%", "garcon-2": "45.6% 0.0%", "garcon-3": "45.6% 0.0%", "garcon-4": "45.6% 0.0%", "fille-1": "43.3% 0.0%", "fille-2": "43.3% 0.0%", "fille-3": "45.6% 0.0%", "fille-4": "43.3% 0.6%"};
  const avBg = (hero, tier) => `background:#222 url(${heroImg(hero, tier)}) ${AV_POS[`${hero}-${tier + 1}`] || '50% 0'} / 336.8% auto no-repeat`;
  const RORD = { L: 0, E: 1, R: 2, C: 3 };
  const RNAME = { C: 'Commun', R: 'Rare', E: 'Épique', L: 'Légendaire', M: 'Mythique' };
  const RPLUR = { L: 'légendaire', E: 'épique', R: 'rare', C: 'commun' };
  const bonusTxt = (b) => Object.entries(b).filter(([, v]) => v > 0).map(([k, n]) => [k, String(Math.round(n * 100) / 100).replace('.', ',')]).map(([k, v]) => ({ dmg: `+${v} % dégâts`, feu: `+${v} % Feu`, givre: `+${v} % Givre`, foudre: `+${v} % Foudre`, crit: `+${v} % critique`, loot: `+${v} % butin`, weak: `+${v} % sur la faiblesse`, free: `${v} % attaque gratuite` }[k])).join(', ') || 'Aucun bonus pour l\'instant';
  const byRarity = (keys) => [...keys].sort((a, b) => RORD[DATA.items[a].rarity] - RORD[DATA.items[b].rarity] || DATA.items[a].name.localeCompare(DATA.items[b].name, 'fr'));
  const tipA = (html) => `data-tip="${esc(html)}"`;
  // étoiles d'un objet : chaque double le renforce (rien ne s'affiche tant que le serveur n'envoie pas « stars »)
  const starOf = (m, k) => (m && m.stars && m.stars[k]) || { stars: 0, have: 0, need: 0 };
  const starB = (it, n) => Object.fromEntries(Object.entries(it.bonus).map(([k, v]) => [k, v * (1 + n * (DATA.rules.starBonus || 0) / 100)]));
  const starRow = (n) => n ? `<span class="etl" aria-label="${n} étoile${n > 1 ? 's' : ''} sur 5">${'★'.repeat(n)}<u>${'★'.repeat(5 - n)}</u></span>` : '';
  const starTxt = (s, k) => { if (!DATA.rules.starSteps) return ''; if (s.stars >= 5) return 'Étoiles au maximum'; const q = s.need || DATA.rules.starSteps[DATA.items[k].rarity][0]; const n = q - (s.have || 0); return `Encore ${n} double${n > 1 ? 's' : ''} pour la ${s.stars ? `${s.stars + 1}e` : '1re'} étoile`; };
  const itemTip = (k, m) => { const it = DATA.items[k]; const s = starOf(m, k); const e = m?.stars ? `${starRow(s.stars)}<div>${esc(bonusTxt(starB(it, s.stars)))}</div><div class="muted">${starTxt(s, k)}</div>` : `<div>${esc(bonusTxt(it.bonus))}</div>`; return `<b style="color:var(--${it.rarity})">${esc(it.name)}</b><div class="muted">${RNAME[it.rarity]} · ${DATA.slotNames[it.slot]}</div>${e}<div class="muted">Butin de ${esc(DATA.bosses[it.boss]?.name)}</div>`; };
  const eclatTip = (k, owned) => { const e = DATA.eclats[k]; return `<b style="color:${e.color}">${esc(e.name)}</b><div class="muted">Mythique · Éclat d'Infini</div><div>${esc(e.effect)}</div>${owned === false ? '<div class="muted">Pas encore trouvé</div>' : ''}`; };

  // infobulles : au survol à la souris, au toucher sur téléphone
  const tip = document.createElement('div'); tip.className = 'tip'; document.body.appendChild(tip);
  const hideTip = () => { tip.style.display = 'none'; };
  function placeTip(el) {
    tip.innerHTML = el.dataset.tip; tip.style.display = 'block';
    const r = el.getBoundingClientRect(); const w = tip.offsetWidth; const h = tip.offsetHeight;
    const x = Math.max(8, Math.min(r.left + r.width / 2 - w / 2, innerWidth - w - 8));
    let y = r.top - h - 8; if (y < 8) y = r.bottom + 8;
    tip.style.left = x + 'px'; tip.style.top = y + 'px';
  }
  document.addEventListener('pointerover', (e) => { if (e.pointerType !== 'mouse') return; const el = e.target.closest('[data-tip]'); if (el && !document.querySelector('.picker')) placeTip(el); else hideTip(); });
  document.addEventListener('click', (e) => { const el = e.target.closest('[data-tip]'); if (el && !el.closest('[data-pick]')) placeTip(el); else hideTip(); }, true);
  window.addEventListener('scroll', hideTip, { passive: true, capture: true });

  async function loadMe() {
    if (!token) { ME = null; return null; }
    try { ME = (await api('/api/me')).me; } catch (e) { if (e.status === 401) { token = null; store.del('guilde_token'); } ME = null; }
    paintAcct(); if (ME) pushInit();
    return ME;
  }
  async function ensurePlayer() {
    if (token && ME) return ME;
    const pseudo = 'Aventurier ' + Math.floor(1000 + Math.random() * 9000);
    const r = await api('/api/player', { method: 'POST', body: { pseudo, hero: 'garcon' } });
    token = r.token; store.set('guilde_token', token); ME = r.me; justCreated = true;
    paintAcct(); pushInit();
    return ME;
  }
  let justCreated = false;
  function twitchLogin() {
    const st = Math.random().toString(36).slice(2); store.set('guilde_tw_state', st);
    const back = location.origin + location.pathname.replace(/[^/]*$/, '') + 'twitch.html';
    location.href = 'https://id.twitch.tv/oauth2/authorize?' + new URLSearchParams({ client_id: CFG.TWITCH_CLIENT_ID, redirect_uri: back, response_type: 'token', scope: '', state: st });
  }
  const twBtn = (label) => CFG.TWITCH_CLIENT_ID ? `<button class="btn" id="twl" style="background:#9146ff;border-color:#9146ff;color:#fff">${label}</button>` : '';

  // ---- sauvegarde du héros : Google, Discord, Twitch ou identifiant + mot de passe (au choix, rétroactif) ----
  const PRIVACY_NOTE = '<p class="muted" style="margin:0;font-size:11.5px">🔒 Aucun e-mail ni nom gardé, rien n\'est revendu. <a href="vie-privee.html">En savoir plus</a></p>';
  async function finishLogin(path, body) {
    const r = await api(path, { method: 'POST', body }); token = r.token; store.set('guilde_token', token); await loadMe(); openAcct(false); show(); toast('Héros sauvegardé et connecté.');
  }
  function discordLogin() {
    const st = Math.random().toString(36).slice(2); store.set('guilde_dc_state', st);
    const back = location.origin + location.pathname.replace(/[^/]*$/, '') + 'discord.html';
    location.href = 'https://discord.com/oauth2/authorize?' + new URLSearchParams({ client_id: CFG.DISCORD_CLIENT_ID, redirect_uri: back, response_type: 'token', scope: 'identify', state: st });
  }
  // boutons de connexion, compacts (le menu du compte doit rester petit)
  function authBlock(m, create) {
    const L = (m && m.linked) || {};
    const btn = (id, label, bg) => `<button class="prov" id="${id}" style="--pc:${bg}">${label}</button>`;
    return `<div class="provs">
        ${CFG.TWITCH_CLIENT_ID && !L.twitch ? btn('twl2', 'Twitch', '#9146ff') : ''}
        ${CFG.DISCORD_CLIENT_ID && !L.discord ? btn('dcl', 'Discord', '#5865f2') : ''}
        ${CFG.GOOGLE_CLIENT_ID && !L.google ? '<div id="gbtn"></div>' : ''}
        ${!L.login ? btn('pwt', create ? 'Identifiant' : 'Mon identifiant', '#3a3a40') : ''}
      </div>
      <div id="pwf" hidden><div style="display:flex;flex-direction:column;gap:6px">
        <input id="pwn" maxlength="24" placeholder="Identifiant" autocomplete="username">
        <input id="pwp" type="password" placeholder="Mot de passe (8 caractères min.)" autocomplete="${create ? 'new-password' : 'current-password'}">
        <div style="display:flex;gap:8px;align-items:center"><button class="btn small" id="pwgo">${create ? 'Créer' : 'Me connecter'}</button>${create ? '<span class="muted" style="font-size:11.5px">Sans e-mail : note bien ton mot de passe.</span>' : ''}</div>
      </div></div>
      <div id="autherr"></div>`;
  }
  function mountAuth(create) {
    const err = (e) => { const d = $('#autherr'); if (d) d.innerHTML = `<div class="msg err">${esc(e.message || e)}</div>`; };
    $('#twl2')?.addEventListener('click', twitchLogin);
    $('#dcl')?.addEventListener('click', discordLogin);
    $('#pwt')?.addEventListener('click', () => { const f = $('#pwf'); f.hidden = !f.hidden; if (!f.hidden) $('#pwn').focus(); });
    $('#pwgo')?.addEventListener('click', () => finishLogin('/api/auth/password', { mode: create ? 'create' : 'login', name: $('#pwn').value, password: $('#pwp').value }).catch(err));
    $('#pwp')?.addEventListener('keydown', (e) => { if (e.key === 'Enter') $('#pwgo').click(); });
    if ($('#gbtn')) {
      const go = () => {
        google.accounts.id.initialize({ client_id: CFG.GOOGLE_CLIENT_ID, callback: (r) => finishLogin('/api/auth/google', { credential: r.credential }).catch(err) });
        google.accounts.id.renderButton($('#gbtn'), { theme: 'filled_black', size: 'large', shape: 'pill', text: create ? 'continue_with' : 'signin_with', locale: 'fr' });
      };
      if (window.google?.accounts?.id) go();
      else { const sc = document.createElement('script'); sc.src = 'https://accounts.google.com/gsi/client'; sc.async = true; sc.onload = go; document.head.appendChild(sc); }
    }
  }

  // ---- compte, en haut à droite : connexion, sauvegarde, code, soutien, déconnexion ----
  const isSaved = (m) => !!(m && m.linked && (m.linked.google || m.linked.discord || m.linked.twitch || m.linked.login));
  const isSup = (m) => !!(m && m.supporterUntil);
  const isPE = (m) => !!(m && m.supporterUntil && m.etendard); // niveau Porte-étendard : aura et étendard en plus
  const dShort = (t) => new Date(t).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' });
  const bonusSup = () => (DATA?.rules?.supporterXp || 0); // tant que le serveur le donne encore
  const supTxt = () => (bonusSup() ? `♥ Soutien · +${bonusSup()} % d'XP` : '♥ Soutien');
  function supportBlock(m) {
    const S = m.support || {}; const L = m.linked || {};
    const ok = (t) => `<span class="sup-ok">✓ ${t}</span>`;
    const codeYt = !S.youtube || !isPE(m) || S.youtube - Date.now() < 10 * 86400000; // un Allié peut entrer un code Porte-étendard ; un code du nouveau mois passe dès 10 jours avant la fin
    return `<details class="acc-sec" id="supsec"><summary><span>Soutien</span>${isSup(m) ? '<span class="sup-pill">♥ actif</span>' : '<span class="muted" style="font-size:12px">cadre et aura</span>'}</summary>
      <div class="acc-body">
        <p class="muted" style="margin:0;font-size:12px">${isSup(m) ? (isPE(m) ? 'Merci, Porte-étendard ! Ton cadre, ton aura et ton étendard sont actifs.' : 'Merci, Allié de la Guilde ! Ton cadre et son emblème sont actifs.') : 'Membre YouTube, abonné Twitch ou un don : le cadre de la Guilde, et l\'aura et l\'étendard au niveau Porte-étendard. Aucun avantage en combat.'}</p>
        <div class="sup-line" style="flex-wrap:wrap"><b>Membre YouTube</b>${S.youtube ? ok(`jusqu'au ${dShort(S.youtube)}`) : ''}${codeYt ? `<span style="display:flex;gap:6px;margin-left:auto"><input id="mcode" placeholder="${S.youtube ? 'Nouveau code' : 'Code'}" aria-label="Code du mois" style="width:112px;text-transform:uppercase"><button class="btn small" id="mcb">OK</button></span>` : ''}</div>
        <div class="sup-line"><b>Abonné Twitch</b>${S.twitch ? ok('actif') : `<span class="muted" style="font-size:12px">${L.twitch ? 'automatique' : 'relie ton Twitch'}</span>`}</div>
        <div class="sup-line"><b>Don</b>${S.don ? ok(`jusqu'au ${dShort(S.don)}`) : '<span class="muted" style="font-size:12px">5 € = 30 jours</span>'}</div>
        <div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap"><span class="muted" style="font-size:12px">Message du don :</span><code class="k" style="font-size:12px">MEZU ${esc(m.pseudo)}</code><button class="btn small" id="dccopy" type="button">Copier</button>${m.tipUrl ? `<a class="btn small" href="${esc(m.tipUrl)}" target="_blank" rel="noopener" style="text-decoration:none">Faire un don</a>` : ''}</div>
      </div></details>`;
  }
  // cadre cosmétique (anneau coloré autour de l'avatar)
  const frameCol = (f) => (f && DATA.cosmetics && DATA.cosmetics[f] && DATA.cosmetics[f].color) || null;
  const FRAME_IMG = { f_argent: 'argent', f_or: 'or', f_arcane: 'arcane' };
  const frameCls = (f) => (FRAME_IMG[f] ? ` fr fr-${FRAME_IMG[f]}` : '');
  const frameRing = (f) => { if (FRAME_IMG[f]) return ''; const c = frameCol(f); return c ? `box-shadow:0 0 0 2px ${c},0 0 8px ${c}66;` : ''; };
  function paintAcct() {
    const b = $('#acct'); if (!b) return; $('#pur').hidden = !ME;
    if (!ME) { b.className = 'me guest'; b.innerHTML = '<span><b>Se connecter</b></span>'; return; }
    b.className = 'me'; const sup = isSup(ME);
    b.innerHTML = `<i class="av-s${frameCls(ME.frame)}${sup ? ' mb' : ''}" style="${avBg(ME.hero, ME.tier)}">${isSaved(ME) ? '' : '<i class="dot"></i>'}</i><span><b>${esc(ME.pseudo)}${sup ? ' <u>♥</u>' : ''}</b><small>Niveau ${ME.level}</small><i class="xp"><i style="width:${ME.xpNext ? Math.min(100, ME.xp / ME.xpNext * 100) : 100}%"></i></i></span>`;
    b.setAttribute('aria-label', `Mon compte, ${ME.pseudo}, niveau ${ME.level}${isSaved(ME) ? '' : ', héros pas encore sauvegardé'}`);
    const o = fmt(ME.runes || 0); const m = $('#mo'); if (m.textContent !== o) { m.textContent = o; const p = $('#pur'); p.classList.remove('pop'); void p.offsetWidth; p.classList.add('pop'); }
  }
  function openAcct(force) {
    const pop = $('#acctpop'); const open = force ?? pop.hidden;
    pop.hidden = !open; $('#acct').setAttribute('aria-expanded', String(open));
    if (open) renderAcct();
  }
  function renderAcct() {
    const pop = $('#acctpop');
    if (!ME) {
      pop.innerHTML = `<div class="serif" style="font-size:17px">Retrouver mon héros</div>
        <p class="muted" style="margin:0;font-size:12px">Pas encore de héros ? Pas besoin de compte : attaque un boss, il est créé tout seul.</p>
        ${authBlock(null, false)}
        <details class="acc-sec"><summary><span>J'ai un code de récupération</span></summary><div class="acc-body">
          <p class="muted" style="margin:0;font-size:12px">Le code de « Mon compte » sur ton autre appareil suffit, sans aucun compte.</p>
          <div style="display:flex;gap:6px"><input id="rc" placeholder="Colle ton code" style="flex:1;min-width:0"><button class="btn small" id="rcb">OK</button></div><div id="rcerr"></div>
        </div></details>
        ${PRIVACY_NOTE}`;
      mountAuth(false);
      $('#rcb').addEventListener('click', async () => { const old = token; token = $('#rc').value.trim(); store.set('guilde_token', token); if (await loadMe()) { openAcct(false); show(); } else { token = old; old ? store.set('guilde_token', old) : store.del('guilde_token'); $('#rcerr').innerHTML = '<div class="msg err">Code inconnu.</div>'; } });
      return;
    }
    const m = ME; const L = m.linked;
    const links = [L.twitch && 'Twitch', L.discord && 'Discord', L.google && 'Google', L.login && 'Identifiant'].filter(Boolean);
    pop.innerHTML = `<div style="display:flex;gap:10px;align-items:center"><span class="av-s${frameCls(m.frame)}" style="${avBg(m.hero, m.tier)};width:40px;height:40px;${frameRing(m.frame)}"></span>
        <div style="flex:1;min-width:0"><div class="serif" style="font-size:16px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(m.pseudo)}</div><div class="muted" style="font-size:12px">Niveau ${m.level} · ${esc(m.tierName)} · <span class="orbis" aria-hidden="true"></span> ${fmt(m.runes || 0)}</div></div>
        <a class="btn small" href="#fiche" id="gofiche" style="text-decoration:none">Ma fiche</a></div>
      ${isSaved(m)
        ? `<details class="acc-sec"><summary><span class="sav ok">● Sauvegardé</span><span class="muted" style="font-size:12px">${links.join(', ')}</span></summary><div class="acc-body"><span class="muted" style="font-size:12px">Ajouter une autre connexion :</span>${authBlock(m, true)}${PRIVACY_NOTE}</div></details>`
        : `<div class="acc-warn"><span class="sav">● Pas encore sauvegardé</span><span class="muted" style="font-size:12px">Connecte-toi en un clic pour le garder sur tous tes appareils.</span>${authBlock(m, true)}${PRIVACY_NOTE}</div>`}
      ${supportBlock(m)}
      ${pushLigne()}
      <div class="acc-foot"><button class="lnk" id="shc">Code de récupération</button><button class="lnk" id="logout">Se déconnecter</button></div><div id="rcv"></div>
      <div class="muted" style="font-size:11.5px"><a href="vie-privee.html">Vie privée</a> · <a href="#" id="del">Supprimer mon héros</a></div>`;
    mountAuth(true);
    $('#gofiche').addEventListener('click', () => openAcct(false));
    $('#pushb')?.addEventListener('click', async () => { await pushSet(!PUSH.on); renderAcct(); show(); });
    $('#dccopy')?.addEventListener('click', async () => { try { await navigator.clipboard.writeText('MEZU ' + m.pseudo); toast('Copié : colle-le dans le message de ton don.'); } catch { toast('MEZU ' + m.pseudo); } });
    $('#mcb')?.addEventListener('click', async () => { try { const r = await api('/api/me/member-code', { method: 'POST', body: { code: $('#mcode').value } }); toast(r.message); await loadMe(); renderAcct(); show(); } catch (e) { toast(e.message); } });
    $('#shc').addEventListener('click', () => { $('#rcv').innerHTML = `<div class="muted" style="font-size:12px;margin-bottom:4px">Garde-le pour toi : il donne accès à ton héros.</div><code class="k" style="font-size:12px;word-break:break-all;letter-spacing:0">${esc(token)}</code>`; });
    $('#logout').addEventListener('click', () => {
      if (!isSaved(m) && !confirm('Ton héros n\'est pas sauvegardé : sans ton code de récupération, tu ne pourras plus le retrouver. Te déconnecter quand même ?')) return;
      token = null; store.del('guilde_token'); ME = null; openAcct(false); paintAcct(); show();
    });
    $('#del').addEventListener('click', async (e) => { e.preventDefault(); if (!confirm('Supprimer définitivement ton héros, son niveau et ses objets ?')) return; await api('/api/me', { method: 'DELETE' }); token = null; store.del('guilde_token'); ME = null; openAcct(false); location.hash = '#combat'; show(); });
  }
  $('#acct').addEventListener('click', (e) => { e.stopPropagation(); openAcct(); });
  $('#pur').onclick = () => { location.hash = '#butin'; };
  $('#puce').onclick = () => { location.hash = '#combat'; };
  document.addEventListener('click', (e) => { const pop = $('#acctpop'); if (!pop.hidden && !e.target.closest('#acct, #acctpop')) openAcct(false); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !$('#acctpop').hidden) openAcct(false); });

  // ---------------- onglets ----------------
  let stopTab = null; let tour = 0;
  const VUES = { combat: 'fight', passage: 'run', chaine: 'tv' }; const MENU = { butin: 'carnet', classement: 'combat' }; const PAGES = ['fiche', 'carnet', 'butin', 'classement'];
  document.querySelector('nav').addEventListener('click', (e) => { const b = e.target.closest('[data-tab]'); if (!b) return; const h = '#' + b.dataset.tab; if (location.hash === h) show(); else location.hash = h; });
  const nouveaute = (tab) => { // une nouveauté à la fois, discrète
    const e = $('#nouv'); const oui = tab === 'combat' && ME && !ME.recap && !store.get('pm_news_passage'); e.hidden = !oui; if (!oui) return;
    e.innerHTML = '<span><b>Nouveau : le Passage.</b> <i>Cours d\'un monde à l\'autre avec ton héros. </i><a href="#passage">Essayer</a></span><button type="button" aria-label="Fermer">×</button>'; const fin = () => { store.set('pm_news_passage', '1'); e.hidden = true; }; e.querySelector('button').onclick = fin; e.querySelector('a').onclick = fin;
  };
  async function show() {
    const moi = ++tour; let tab = decodeURIComponent((location.hash || '#combat').slice(1));
    const heroId = tab.startsWith('heros/') ? tab.slice(6) : null; if (!heroId && !VUES[tab] && !PAGES.includes(tab)) tab = 'combat';
    const menu = heroId ? 'combat' : MENU[tab] || tab; const vue = VUES[tab] || 'vapp';
    document.querySelectorAll('nav [data-tab]').forEach((a) => { if (a.dataset.tab === menu) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
    hideTip(); closePicker(); const V = $('#vapp'); const garde = V.dataset.t === tab && !V.hidden ? V.scrollTop : 0; V.dataset.t = heroId ? '' : tab;
    if (stopTab) { stopTab(); stopTab = null; }
    for (const id of ['fight', 'run', 'tv', 'vapp']) $('#' + id).hidden = id !== vue;
    if (!garde && vue === 'vapp') app.innerHTML = '<div class="msg">Chargement…</div>';
    try {
      if (!DATA) DATA = await api('/api/data');
      await loadMe(); if (moi !== tour) return;
      if (!BOSS && tab !== 'combat' && tab !== 'chaine') loadBoss().catch(() => {}); else if (BOSS) puce();
      if (heroId) await viewHero(heroId);
      else if (tab === 'fiche') await viewSheet();
      else if (tab === 'carnet') await viewLog();
      else if (tab === 'butin') await viewLoot();
      else if (tab === 'classement') await viewTop();
      else if (tab === 'passage') await viewPassage();
      else if (tab === 'chaine') await viewChaine();
      else await viewFight();
      if (moi !== tour) return; nouveaute(tab); rail(vue === 'vapp' ? (heroId ? 'heros' : tab) : null);
    } catch (e) {
      if (moi !== tour) return; const t = `Impossible de joindre le serveur du jeu (${esc(e.message)}). Réessaie dans un instant.`;
      if (vue !== 'vapp') { for (const id of ['fight', 'run', 'tv']) $('#' + id).hidden = true; V.hidden = false; } app.innerHTML = `<div class="msg err">${t}</div>`; console.error(e);
    }
    V.scrollTop = garde;
  }
  window.addEventListener('hashchange', () => { $('#nouv').hidden = true; show(); });
  // Colonne de droite des pages sur ordinateur : boss du moment, dernière vidéo, un conseil, le live
  const RAIL_AIDE = {
    fiche: ['Faire grandir ton héros', ['Un grand boss rapporte jusqu\'à 150 XP, même s\'il s\'enfuit tu gardes ta participation.', 'Un boss raté remplit ta réserve d\'XP de repos : tes gains suivants sont doublés.', 'Un point de talent par niveau. Paliers à 25, 50 et 100.']],
    carnet: ['Le carnet', ['Une faiblesse reste cachée tant que personne ne l\'a trouvée en combat.', 'Le nom de celui qui la trouve reste dans le carnet.', 'Les errants passent entre deux vidéos : bats les 6 pour un titre.']],
    butin: ['Le butin', ['Dès 10 attaques, un tirage de butin si le boss tombe.', 'L\'objet signature est garanti à ta 30e participation contre ce boss.', 'Les orbis achètent les objets des boss que tu as déjà combattus.']],
    classement: ['Le classement', ['Classé par niveau, puis par XP.', 'Clique sur un héros pour voir sa fiche.', 'Le classement repart à zéro à chaque saison, ton héros reste.']],
    heros: ['Les fiches', ['Équipement, collection, Éclats et exploits de chaque héros.', 'Rien de privé n\'y figure.']],
  };
  async function rail(page) {
    const R = $('#rail'); if (!R) return; const on = page && DESK.matches; R.hidden = !on; if (!on) return;
    if (!BOSS) { try { await loadBoss(); } catch { /* */ } }
    const b = BOSS?.boss; const v = BOSS?.latestVideo; const a = RAIL_AIDE[page] || RAIL_AIDE.fiche;
    const boss = b ? `<section class="rb"><h3>${b.status === 'active' ? (b.errant ? 'Errant du moment' : 'Boss du moment') : 'Dernier boss'}</h3><a href="#combat" class="rbx"><img src="${bossImg(b.kind)}" alt=""><span><b>${esc(b.name)}</b>${b.status === 'active' ? `${Math.round((Math.max(0, b.hp) / b.hpMax) * 100)} % de vie · ${b.participants} joueur${b.participants > 1 ? 's' : ''}` : b.status === 'dead' ? 'Vaincu' : 'Enfui'}</span></a>${b.status === 'active' ? `<div class="xpb rouge"><i style="width:${Math.round((Math.max(0, b.hp) / b.hpMax) * 100)}%"></i></div><a class="bt or" href="#combat">${reste() ? `Combattre · ${reste()} attaques` : 'Voir le combat'}</a>` : `<p class="tx">${nextBoss()}</p>`}</section>` : '';
    const vid = v ? `<section><h3>Dernière vidéo</h3><a class="rv" href="https://www.youtube.com/watch?v=${encodeURIComponent(v.id)}" target="_blank" rel="noopener"><img src="${vidImg(v.id, 'hqdefault')}" alt=""><b>${esc(v.title)}</b></a></section>` : '';
    const aide = `<section><h3>${a[0]}</h3><ul class="pts">${a[1].map((x) => `<li>${x}</li>`).join('')}</ul></section>`;
    const live = `<section><h3>La communauté</h3><p class="tx">Boss surprise pendant les lives Twitch, et un cadre et une aura pour les membres de la chaîne.</p><div class="rl"><a class="tw-l" href="${esc(CFG.TWITCH_URL || '#')}" target="_blank" rel="noopener">Twitch</a><a class="yt-l" href="${esc(CFG.YOUTUBE_URL || '#')}" target="_blank" rel="noopener">YouTube</a><a href="#chaine">La chaîne</a></div></section>`;
    R.innerHTML = boss + vid + aide + live;
  }
  setInterval(() => { if (!document.hidden && DATA && $('#fight').hidden && !document.body.classList.contains('course')) loadBoss().catch(() => {}); }, 90000);
  // petit bandeau « dernière vidéo » en bas des autres onglets (la grande carte est sur Boss du moment)
  let LATEST = null;
  // Compteur d'orbis de la pastille : il monte quand le boss tombe
  function orbCount(from, to, gain) {
    const n = $('#mo'); const box = $('#pur');
    const t0 = performance.now(); const dur = 1100;
    const step = (t) => { const k = Math.min(1, (t - t0) / dur); n.textContent = fmt(Math.round(from + (to - from) * (1 - Math.pow(1 - k, 3)))); if (k < 1) requestAnimationFrame(step); };
    requestAnimationFrame(step);
    box.classList.remove('pop'); void box.offsetWidth; box.classList.add('pop');
    const f = document.createElement('span'); f.className = 'orb-gain'; f.textContent = `+${fmt(gain)}`; box.appendChild(f); setTimeout(() => f.remove(), 1600);
  }
  document.addEventListener('click', (e) => { if (e.target.closest('#orblooks')) { e.preventDefault(); const b = $('#lkmore'); if (b) b.click(); else $('#looks')?.scrollIntoView({ behavior: 'smooth', block: 'center' }); } });
  const hint = (txt) => `<span class="hint" ${tipA(txt)} tabindex="0" role="button" aria-label="Aide">?</span>`;
  // ---------------- le boss, partagé par toute la page ----------------
  let BOSS = null; // dernière réponse de /api/boss
  let ATT = 0; // attaques tapées, pas encore comptées par le serveur
  const mineOf = () => BOSS?.mine || { attacks: 0, damage: 0 };
  const faites = () => Math.min(DATA.rules.attackCap, mineOf().attacks + ATT);
  const reste = () => (BOSS?.boss?.status === 'active' && !reel() ? DATA.rules.attackCap - faites() : 0);
  const duree = (t) => { const m = Math.max(0, Math.round((t - Date.now()) / 60000)); const h = Math.floor(m / 60); return h ? `${h} h${m % 60 && h < 10 ? ` ${String(m % 60).padStart(2, '0')}` : ''}` : `${Math.max(1, m)} min`; };
  const FONDS = { velocirapoule: '#4a2413', pingloo: '#16304c', grimouille: '#20401c', 'pie-rate': '#15304a', 'tire-bouc': '#47301a', bernard: '#472613', 'jurassic-pork': '#403a16', 'king-congele': '#1c3550', pandastre: '#4a2a14', chatastrophe: '#33194a', codzilla: '#123c48', tresorus: '#4a3710', krakalin: '#4a1620' };
  const vidId = (u) => (String(u || '').match(/(?:v=|youtu\.be\/|shorts\/)([\w-]{11})/) || [])[1] || '';
  const vidImg = (id, q = 'mqdefault') => `https://i.ytimg.com/vi/${encodeURIComponent(id)}/${q}.jpg`;
  const ago = (t) => { const m = Math.round((Date.now() - t) / 60000); return m < 1 ? 'à l\'instant' : m < 60 ? `il y a ${m} min` : `il y a ${Math.round(m / 60)} h`; };
  // Rappel du boss en cours, visible dans tous les onglets
  function puce() {
    const e = $('#puce'); const b = BOSS?.boss; e.hidden = !b; $('nav [data-tab=combat]').classList.toggle('afaire', reste() > 0); if (!b) return;
    const on = b.status === 'active'; const cap = DATA.rules.attackCap; const n = faites(); const ok = on && n >= cap;
    e.className = 'puce' + (ok || b.status === 'dead' ? ' ok' : ''); e.setAttribute('aria-label', on ? `${b.name}, ${n} attaques sur ${cap}. Voir le combat` : `${b.name}. Voir le combat`);
    e.innerHTML = `<i><img src="${bossImg(b.kind)}" alt=""><svg viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="20" r="18.500" pathLength="100"/><circle class="p" cx="20" cy="20" r="18.500" pathLength="100" stroke-dasharray="${on ? n / cap * 100 : 100} 100"/></svg></i><span><b>${on && reel() ? 'Vrai boss' : on ? (ok ? 'Attaques faites' : `${n} / ${cap}`) : b.status === 'dead' ? 'Vaincu' : 'Enfui'}</b><small>${on && reel() ? 'à regarder' : on ? (ok ? `fin dans ${duree(b.endsAt)}` : 'attaques') : b.errant ? 'errant' : 'grand boss'}</small></span>`;
  }
  // Mode test : le héros de test a son propre boss ; « le vrai boss » se regarde sans pouvoir l'attaquer
  let REEL = store.get('pm_reel') === '1';
  const reel = () => !!ME?.isTest && REEL;
  const bossUrl = () => `/api/boss${reel() ? '?reel=1' : ''}`;
  async function loadBoss() { const s = await api(bossUrl()); if (!ATT) BOSS = s; LATEST = s.latestVideo || false; puce(); return s; }
  const share = async (text) => {
    try { if (navigator.share && matchMedia('(pointer: coarse)').matches) { await navigator.share({ text }); return; } } catch (e) { if (e.name === 'AbortError') return; }
    try { await navigator.clipboard.writeText(text); toast('Copié ! Colle-le où tu veux.'); } catch { toast('Copie impossible sur ce navigateur.'); }
  };
  const SITE = 'https://mezusky.com/passe-mondes/';
  // PROCHAIN OBJECTIF : le but le plus proche du joueur (titres et cadres), montré quand il n'a plus rien à faire sur ce boss.
  // Une seule lecture du Comptoir par boss et par état ; rien à entretenir, rien à perdre.
  let but = ''; let butCle = '';
  const objectif = (b) => {
    if (!ME || !b) return ''; const cle = `${ME.id}:${b.id}:${b.status}`; if (butCle === cle) return but; butCle = cle; but = '';
    api('/api/shop').then((s) => {
      if (butCle !== cle) return; const vivant = b.status === 'active'; const nom = (c) => (c.type === 'frame' ? `le ${esc(c.name.replace(/^C/, 'c'))}` : `le titre «\u00a0${esc(c.name)}\u00a0»`);
      const L = (s.cosmetics || []).filter((c) => !c.owned); const cout = (c) => c.price - (s.runes || 0);
      const pret = L.filter((c) => c.unlocked && cout(c) <= 0).sort((x, y) => y.price - x.price)[0];
      const troph = vivant && L.find((c) => c.key === `t_${b.kind}` && !c.unlocked);
      const compte = L.filter((c) => !c.unlocked).map((c) => { const m = c.reqText.match(/^(\d+) (boss|objets|combats).*\(toi : (\d+)\)$/); return m && { c, n: +m[1], q: m[2], j: +m[3] }; }).filter((x) => x && x.n > x.j).sort((x, y) => (x.n - x.j) - (y.n - y.j) || x.n - y.n);
      const orbis = L.filter((c) => c.unlocked && cout(c) > 0).sort((x, y) => cout(x) - cout(y))[0]; const G = compte[0];
      const barre = (k) => `<span class="bb"><i style="width:${Math.max(3, Math.min(100, Math.round(k * 100)))}%"></i></span>`;
      if (pret) but = `Tu peux prendre ${nom(pret)} pour ${fmt(pret.price)} orbis. <a href="#fiche">Voir ma fiche</a>`;
      else if (troph) but = `S'il tombe, tu pourras prendre ${nom(troph)}.`;
      else if (orbis && (!G || cout(orbis) <= 60 || G.n - G.j > 3)) but = `Encore ${fmt(cout(orbis))} orbis pour ${nom(orbis)}.${barre((s.runes || 0) / orbis.price)}`;
      else if (G) { const r = G.n - G.j; const un = r > 1 ? 's' : ''; but = `Encore ${r} ${G.q === 'boss' ? `boss vaincu${un}` : G.q === 'objets' ? `objet${un} à trouver` : `combat${un} de 10 attaques`} pour débloquer ${nom(G.c)}.${barre(G.j / G.n)}`; }
      if (but) { but = `<p class="but"><b>Prochain objectif</b>${but}</p>`; fxBut?.(); }
    }).catch(() => { /* hors ligne : pas d'objectif, rien de cassé */ });
    return '';
  };
  let fxBut = null;
  // Quand revenir : prochain boss (ou, sans information, la prochaine vidéo)
  const nextBoss = () => {
    if (BOSS?.file) return `<b>Le prochain boss arrive dans un instant.</b>${BOSS.file > 1 ? ` Et ${BOSS.file - 1 > 1 ? `${BOSS.file - 1} autres attendent` : 'un autre attend'} derrière.` : ''}`;
    if (!BOSS?.nextAt) return 'Le prochain grand boss arrive avec la prochaine vidéo.';
    const min = Math.round((BOSS.nextAt - Date.now()) / 60000);
    return `Prochain boss ${min < 2 ? 'dans un instant' : `dans <b>${duree(BOSS.nextAt)}</b> au plus tard`}. Plus tôt si une vidéo sort.`;
  };

  // ---------------- volet : ce combat, classement général, infos ----------------
  async function volet(tab) {
    const e = $('#volet'); const b = BOSS?.boss; e.hidden = false; const R = DATA.rules;
    const cadre = (h) => { e.innerHTML = `<div class="feuille"><div class="dedans"><div class="li"><div class="ong" role="group">${[['combat', 'Ce combat'], ['general', 'Général'], ['infos', 'Aide']].map(([k, n]) => `<button type="button" data-o="${k}" aria-pressed="${tab === k}">${n}</button>`).join('')}</div><button type="button" class="bt" id="vf">Fermer</button></div>${h}</div></div>`; };
    e.onclick = (v) => { const t = v.target.closest('button'); if (t?.dataset.o) volet(t.dataset.o); else if (t?.id === 'vf' || v.target === e) { e.hidden = true; $('#cb').focus({ preventScroll: true }); } };
    if (tab === 'combat') {
      const l = b?.top || [];
      cadre(`<p class="ens">${b ? `Ensemble, vous ${b.status === 'dead' ? 'l\'avez vaincu.' : `lui avez retiré ${Math.min(99, Math.round((1 - b.hp / b.hpMax) * 100))} % de sa vie.`}` : 'Pas de combat en cours.'}</p>${l.length ? `<ol class="rg">${l.map((q, i) => `<li class="${ME && q.pseudo === ME.pseudo ? 'moi' : ''}"><i>${i + 1}</i><b>${esc(q.pseudo)}</b><span>${fmt(q.damage)}</span></li>`).join('')}</ol>` : '<p class="tx">Qui osera porter la première attaque ?</p>'}
        ${b?.finder ? `<p class="tx"><b>${esc(b.finder)}</b> a trouvé une faiblesse.</p>` : ''}${b?.big ? `<p class="tx">Coup de l'Éclat de la Puissance : <b>${esc(b.big.pseudo)}</b>, ${fmt(b.big.dmg)}.</p>` : ''}${b?.status === 'active' && b.log?.length ? `<p class="tx">Derniers renforts : ${b.log.slice(0, 3).map((q) => `<b>${esc(q.pseudo)}</b>${q.first ? ' (premier combat)' : ''}${q.at ? ` ${ago(q.at)}` : ''}`).join(', ')}.</p>` : ''}`);
    } else if (tab === 'infos') {
      cadre(`<p class="tx"><b>Une attaque par seconde</b>, ${R.attackCap} par boss. Maintiens le bouton pour enchaîner. La bonne faiblesse fait <b>×3</b>.</p><p class="tx">C'est un combat de toute la communauté : le boss grossit à chaque nouveau joueur. S'il tombe, chacun gagne de l'XP, des orbis et un tirage de butin (dès <b>${R.minAttacksForLoot} attaques</b>), même absent. S'il s'enfuit, tu gardes ton XP.</p>${b ? `<p class="tx"><b>${esc(b.name)}.</b> ${b.rotationEndsAt && !b.noWeak ? 'Toutes les 10 min, elle change d\'humeur et de faiblesse. Dès que quelqu\'un la trouve, elle s\'entoure de la couleur de l\'élément.' : esc(b.mechanic || '')}</p>` : ''}<p class="tx">Sur le live Twitch, des boss surgissent aussi : tape <b>!feu</b>, <b>!givre</b> ou <b>!foudre</b> dans le tchat.</p>`);
    } else {
      cadre('<p class="ens">Chargement…</p>');
      try { const { players } = await api('/api/leaderboard'); if (e.hidden) return; cadre(`<ol class="rg">${players.slice(0, 20).map((q, i) => `<li class="${q.id === ME?.id ? 'moi' : ''}"><a href="#heros/${encodeURIComponent(q.id)}"><i>${i + 1}</i><b>${esc(q.pseudo)}${q.supporter ? ' <u role="img" aria-label="soutien">♥</u>' : ''}</b><span>niveau ${q.level}</span></a></li>`).join('')}</ol><p class="tx"><a href="#classement">Voir le classement complet</a></p>`); } catch (x) { cadre(`<p class="tx">${esc(x.message)}</p>`); }
    }
  }

  // ---------------- mode test (héros de test uniquement) ----------------
  function bancTest() {
    const on = !!ME?.isTest && !$('#fight').hidden; let e = $('#banc'); document.body.classList.toggle('reel', on && REEL);
    if (!on) { e?.remove(); return; } if (e) return;
    e = document.createElement('details'); e.id = 'banc'; const vus = Object.entries(DATA.bosses);
    const opt = (l) => l.map(([k, b]) => `<option value="${k}">${esc(b.name)}</option>`).join('');
    e.innerHTML = `<summary>Test</summary><div class="bt-in"><p>Ton boss à toi. Rien ne compte pour les autres joueurs.</p>
      <div class="bt-o" role="group" aria-label="Boss affiché"><button type="button" data-r="0">Mon boss de test</button><button type="button" data-r="1">Le vrai boss</button></div>
      <div class="bt-f"><label>Créature<select id="btk"><optgroup label="Grands boss">${opt(vus.filter(([, b]) => !b.errant))}</optgroup><optgroup label="Errants">${opt(vus.filter(([, b]) => b.errant))}</optgroup></select></label>
      <label>Résistance<select id="bts"><option value="rapide">Tombe en 5 coups environ</option><option value="normal" selected>Tombe en 20 coups environ</option><option value="long">Ne tombe pas</option></select></label>
      <button type="button" class="bt or" data-t="boss">Faire apparaître</button>
      <div class="bt-l"><button type="button" data-t="recharge">Recharger mes attaques</button><button type="button" data-t="mort">Victoire</button><button type="button" data-t="fuite">Fuite</button></div></div></div>`;
    $('#fight').append(e); const maj = () => { e.querySelectorAll('[data-r]').forEach((x) => x.setAttribute('aria-pressed', String((x.dataset.r === '1') === REEL))); e.querySelector('.bt-f').hidden = REEL; }; maj();
    if (BOSS?.boss && DATA.bosses[BOSS.boss.kind]) e.querySelector('#btk').value = BOSS.boss.kind;
    e.addEventListener('click', async (v) => {
      const x = v.target.closest('button'); if (!x) return;
      if (x.dataset.r) { REEL = x.dataset.r === '1'; store.set('pm_reel', REEL ? '1' : '0'); document.body.classList.toggle('reel', REEL); maj(); show(); return; }
      x.disabled = true;
      try { const r = await api('/api/test', { method: 'POST', body: { action: x.dataset.t, kind: $('#btk').value, size: $('#bts').value } }); toast(r.message); ATT = 0; await loadMe(); show(); } catch (err) { toast(err.message); }
      x.disabled = false; if (!DESK.matches) e.open = false; // téléphone : le volet se range pour laisser voir le combat
    });
  }

  // ---------------- combat ----------------
  let fxAsked = false;
  function loadFx(cb) {
    if (window.PMFX) { queueMicrotask(cb); return; }
    if (fxAsked || matchMedia('(prefers-reduced-motion: reduce)').matches) return; fxAsked = true;
    const go = () => { const x = document.createElement('script'); x.src = 'fx.js?v=4'; x.async = true; x.onload = () => fxHook && fxHook(); document.head.appendChild(x); };
    go(); // chargé tout de suite : les sorts sont prêts dès le premier clic
  }
  const DESK = matchMedia('(min-width: 1100px)'); // ordinateur : colonne « Ce combat » toujours visible, tirs depuis les boutons
  const orig = (el) => { if (!matchMedia('(min-width: 900px)').matches) return null; const r = document.querySelector(`.atk [data-el="${el}"]`)?.getBoundingClientRect(); return r && r.width ? [r.left + r.width / 2, r.top + r.height / 2] : null; };
  let fxHook = null; let prevB = null; let mort = 0; // mort : l'animation de fin joue, le butin attend
  const know = {}; let knowId = 0; let coach = 0; let coachOn = false;
  const setText = (s, t) => { const e = $(s); if (e.textContent !== t) e.textContent = t; };
  const setHtml = (s, h) => { const e = $(s); if (e._h !== h) { e._h = h; e.innerHTML = h; } };
  const COACH = [
    'Choisis un élément : Feu, Givre ou Foudre. Maintiens le bouton pour enchaîner.',
    'Trouve la faiblesse : le bon élément fait ×3. Attention, un autre peut le soigner.',
    'Fais au moins 10 attaques : si le boss tombe, tu gagnes de l\'XP, des orbis et un objet.',
  ];
  async function viewFight() {
    let queue = []; let sending = false; let lastClick = 0; let lastReward = null; let note = '';
    await loadBoss();
    const known = (el) => { const b = BOSS.boss; if (knowId !== b.id) { for (const k in know) delete know[k]; knowId = b.id; } return b.weakness?.el === el ? 'weak' : b.heals === el ? 'heal' : b.rotationEndsAt ? (b.weakness ? 'normal' : undefined) : know[el]; };
    const fx = () => {
      const b = BOSS?.boss; const X = window.PMFX; const s = $('#stage'); if (!b || !X || $('#fight').hidden) return;
      const enter = b.status === 'active' && store.get('pm_vu') !== `${b.id}`; if (enter) store.set('pm_vu', `${b.id}`);
      const dead = b.status !== 'active'; const ends = prevB && prevB.id === b.id && prevB.status === 'active' && dead;
      if (X.attach({ stage: s, kind: b.kind, dead, enter, aura: b.special ? 'foudre' : b.rotationEndsAt && b.weakness ? b.weakness.el : null }) && ends) { mort = Date.now() + 1500; setTimeout(() => { mort = 0; if (!$('#fight').hidden) butin(); }, 1550); (b.status === 'dead' ? X.die : X.flee)(); }
      prevB = { id: b.id, status: b.status };
    };
    fxHook = fx; loadFx(fx); fxBut = () => { if (!$('#fight').hidden) render(); };

    const infos = (b) => { // une ligne ou deux sous la barre : seulement ce qui change le combat
      const o = []; const p = BOSS.prep; const R = DATA.rules; const alive = b.status === 'active';
      if (b.phases > 1 && alive) o.push(`Phase ${b.phase} sur ${b.phases}`);
      if (b.special) o.push('<b>Boss spécial</b>, XP doublée et un butin en plus');
      if (b.guardHp > 0) o.push(`<b>Gardes à abattre d'abord</b>, ${fmt(b.guardHp)} PV`);
      if (b.prepared) o.push(`<span class="bon">Affaibli de ${b.prepared} % grâce aux errants vaincus</span>`);
      if (b.wounded) o.push('<span class="bon">Revient blessé, 25 % de vie en moins</span>');
      if (BOSS.event) o.push(`<b>${esc(BOSS.event.label)}</b>, XP ×${Number(BOSS.event.mult) || 2} jusqu'au ${dShort(BOSS.event.until)}`);
      if (b.errant && alive && R.errantPrep) o.push(p?.pct >= R.errantPrepMax ? `Le prochain grand boss a déjà perdu ${p.pct} % de sa vie, le maximum` : `Vaincu, il retire ${R.errantPrep} % de vie au prochain grand boss${p?.pct ? ` (déjà ${p.pct} %)` : ''}`);
      return o.join('. ');
    };
    const conseil = (b) => {
      if (note) return note; const f = (el) => `<b class="${el}">${EL[el]}</b>`;
      if (b.noWeak) return 'Aucune faiblesse : tous les éléments se valent.';
      const rot = b.rotationEndsAt ? `, change dans ${Math.max(1, Math.ceil((b.rotationEndsAt - Date.now()) / 60000))} min` : ''; const soin = b.heals ? `. ${f(b.heals)} le soigne` : '';
      if (b.weakness) return `Faiblesse : ${f(b.weakness.el)}${b.weakness.viaEsprit ? ', vue par ton Éclat' : ''}${rot}${soin}`;
      return `Un élément fait très mal. Trouve-le${rot}${soin}.`;
    };
    const render = () => {
      if ($('#fight').hidden) return; bancTest(); const b = BOSS.boss; const cap = DATA.rules.attackCap; puce(); if (!b && $('#side')) $('#side').hidden = true;
      $('#live').href = CFG.TWITCH_URL || '#';
      if (!b) { setText('#nm', 'Tout est calme'); setText('#ti', 'Aucun boss pour l\'instant'); setText('#tg', ''); $('#stage').hidden = true; ['.hp', '.nums', '#rt', '#sig'].forEach((s) => { $('#fight ' + s).hidden = true; }); $('#fight').classList.add('fini'); $('#coach').hidden = true; $('#fait').hidden = false; setHtml('#fait', `<p>${nextBoss()}</p><div class="acts"><a class="bt or" href="#passage">Courir</a></div>`); video(BOSS.latestVideo && { ...BOSS.latestVideo, url: `https://www.youtube.com/watch?v=${BOSS.latestVideo.id}` }, 'Dernière vidéo'); return; }
      const alive = b.status === 'active'; const mine = mineOf(); const n = faites(); const fini = alive && n >= cap; const p = Math.max(0, b.hp / b.hpMax);
      $('#stage').hidden = false; ['.hp', '.nums'].forEach((s) => { $('#fight ' + s).hidden = false; });
      document.documentElement.style.setProperty('--w', FONDS[b.kind] || '#1a1c22');
      setText('#nm', b.name); setHtml('#ti', `<span>${esc(b.title)}</span>${alive && BOSS.file ? `<em>${BOSS.file > 1 ? `${BOSS.file} autres attendent` : 'Un autre attend'}</em>` : ''}`); const im = $('#im'); const src = bossImg(b.kind); if (im.dataset.s !== src) { im.dataset.s = src; im.src = src; im.alt = b.name; }
      const st = $('#stage').classList; st.toggle('dead', !alive); st.toggle('diving', !!b.diving); st.toggle('special', !!b.special); $('#fight').classList.toggle('dead', !alive);
      setText('#tg', b.arena === 'test' ? (alive ? 'Boss de test' : b.status === 'dead' ? 'Vaincu' : 'Il s\'est enfui') : alive ? `${b.errant ? 'Errant' : 'Grand boss'}, encore\u00a0${duree(b.endsAt).replace(/ /g, '\u00a0')}` : b.status === 'dead' ? 'Vaincu' : 'Il s\'est enfui');
      $('#ha').style.transform = $('#hb').style.transform = `scaleX(${p})`; setText('#pv', `${fmt(Math.max(0, b.hp))} / ${fmt(b.hpMax)} PV`);
      const rang = ME ? (b.top || []).findIndex((q) => q.pseudo === ME.pseudo && q.attacks) : -1; setText('#cb', b.participants ? `${b.participants} joueur${b.participants > 1 ? 's' : ''}${rang >= 0 ? `, toi ${rang + 1}${rang ? 'e' : 'er'}` : ''}` : 'Classement et aide');
      $('#rt').hidden = !alive || reel(); if (alive) setHtml('#rt', `<span class="tr" aria-hidden="true">${Array.from({ length: cap }, (_, i) => `<i class="${i < n ? 'ok' : ''}${i === 9 ? ' cap' : ''}"></i>`).join('')}</span><span><b>${n}</b> / ${cap} attaques${n >= DATA.rules.minAttacksForLoot ? ', butin assuré s\'il tombe' : `, encore ${DATA.rules.minAttacksForLoot - n} pour le butin`}</span>`);
      const sg = infos(b); $('#sig').hidden = !sg; setHtml('#sig', sg);
      video(b.video, 'Réveillé par la vidéo'); if (!b.video && !b.errant) video(BOSS.latestVideo && { ...BOSS.latestVideo, url: `https://www.youtube.com/watch?v=${BOSS.latestVideo.id}` }, 'Dernière vidéo');
      if (!b.video && b.errant) setHtml('#lien', '<p><b>Le prochain grand boss arrivera avec la prochaine vidéo.</b></p>');
      const ban = b.diving ? 'Il a plongé, il remonte dans un instant' : b.rage && alive ? 'Rage : les coups comptent double' : ''; $('#ban').hidden = !ban; setText('#ban', ban);
      setHtml('#hint', !alive ? '' : reel() ? 'Tu regardes le vrai combat. En mode test, tu ne peux pas l\'attaquer.' : conseil(b));
      const sd = $('#side'); if (sd) { sd.hidden = !DESK.matches; if (DESK.matches) setHtml('#side', cote(b)); }
      const vd = $('#vid'); if (vd) { const vv = b.video ? { url: b.video.url, title: b.video.title, t: 'Réveillé par la vidéo' } : BOSS.latestVideo ? { url: `https://www.youtube.com/watch?v=${BOSS.latestVideo.id}`, title: BOSS.latestVideo.title, t: 'Dernière vidéo' } : null; const id = vv && vidId(vv.url); vd.hidden = !DESK.matches || !id; if (DESK.matches && id) setHtml('#vid', `<a href="${esc(vv.url)}" target="_blank" rel="noopener"><img src="${vidImg(id, 'hqdefault')}" alt=""><small>${vv.t}</small><b>${esc(vv.title)}</b><span class="yt">Regarder sur YouTube</span></a>`); }
      $('#fight').classList.toggle('fini', fini || !alive); $('#fait').hidden = !(fini || !alive);
      if (fini) { const need = ME?.xpNext ? Math.max(0, ME.xpNext - ME.xp) : 0; setHtml('#fait', `<h2 class="cz">Tes ${cap} attaques sont faites</h2><p>${fmt(mine.damage)} dégâts. S'il tombe dans les ${duree(b.endsAt)} qui restent, tu reçois ton XP et ton butin, même absent.${need ? ` Encore ${fmt(need)} XP avant le niveau ${ME.level + 1}.` : ''}</p>${objectif(b)}${pushLien()}<div class="acts"><a class="bt or" href="#passage">Courir</a><button type="button" class="bt" data-f="renfort">Appeler du renfort</button></div>`); }
      if (!alive) setHtml('#fait', `<h2 class="cz">${b.status === 'dead' ? 'Il est tombé' : b.errant ? 'L\'errant est reparti' : 'Il s\'est enfui'}</h2>${b.story ? `<p class="recit">${esc(b.story)}</p>` : `<p>${b.status === 'dead' ? 'L\'XP et le butin arrivent sur ta fiche.' : b.errant ? 'Tu gardes l\'XP de participation.' : 'Tu gardes ton XP, et il reviendra blessé.'}</p>`}<p>${nextBoss()}</p>${objectif(b)}${pushLien()}<div class="acts"><a class="bt or" href="#passage">Courir</a>${b.story ? '<button type="button" class="bt" data-f="recit">Partager</button>' : ''}</div>`);
      if (mine.attacks && !coachOn) store.set('pm_help_combat', '1'); coachOn = alive && !fini && !store.get('pm_help_combat');
      $('#coach').hidden = !coachOn; if (coachOn) setHtml('#coach', `<span>${COACH[coach]}</span><button type="button" id="coachnext">${coach < COACH.length - 1 ? 'Suivant' : 'Compris'}</button>`);
      fx();
    };
    // Colonne de droite sur ordinateur : ce combat, ton héros, classement et aide
    const cote = (b) => {
      const l = (b.top || []).slice(0, 6); const pct = Math.min(99, Math.round((1 - Math.max(0, b.hp) / b.hpMax) * 100));
      const combat = `<section><h3>Ce combat</h3><p class="ens">${b.status === 'dead' ? 'Vous l\'avez vaincu, ensemble.' : b.status === 'active' ? `Ensemble, vous lui avez retiré <b>${pct} %</b> de sa vie.` : 'Il s\'est enfui.'}</p>${l.length ? `<ol class="rg">${l.map((q, i) => `<li class="${ME && q.pseudo === ME.pseudo ? 'moi' : ''}"><i>${i + 1}</i><b>${esc(q.pseudo)}</b><span>${fmt(q.damage)}</span></li>`).join('')}</ol>` : '<p class="tx">Qui osera porter la première attaque ?</p>'}${b.participants > l.length ? `<p class="tx">et ${b.participants - l.length} autre${b.participants - l.length > 1 ? 's' : ''}</p>` : ''}${b.finder ? `<p class="tx"><b>${esc(b.finder)}</b> a trouvé une faiblesse.</p>` : ''}${b.status === 'active' && b.log?.length ? `<p class="tx">Derniers renforts : ${b.log.slice(0, 3).map((q) => `<b>${esc(q.pseudo)}</b>${q.at ? ` ${ago(q.at)}` : ''}`).join(', ')}.</p>` : ''}</section>`;
      const xpP = ME?.xpNext ? Math.min(100, Math.round((ME.xp / ME.xpNext) * 100)) : 0;
      const heros = ME ? `<section><h3>Ton héros</h3><a class="moi-l" href="#fiche"><b>${esc(ME.pseudo)}</b><span>Niveau ${ME.level}${ME.tierName ? ` · ${esc(ME.tierName)}` : ''}</span></a><div class="xpb" title="${fmt(ME.xp)} / ${fmt(ME.xpNext)} XP"><i style="width:${xpP}%"></i></div><p class="tx">${ME.xpNext ? `${fmt(Math.max(0, ME.xpNext - ME.xp))} XP avant le niveau ${ME.level + 1}` : 'Niveau maximum'} · <span class="or">${fmt(ME.runes || 0)} orbis</span></p></section>` : '<section><h3>Ton héros</h3><p class="tx">Ta première attaque crée ton héros. Pas besoin de compte.</p></section>';
      const aide = `<section><h3>Comment ça marche</h3><ul class="pts"><li><b>${DATA.rules.attackCap} attaques</b> par boss, une par seconde. Maintiens le bouton pour enchaîner.</li><li>La bonne <b>faiblesse</b> fait ×3. Un autre élément peut le soigner.</li><li>Dès <b>${DATA.rules.minAttacksForLoot} attaques</b>, s'il tombe, tu gagnes XP, orbis et butin, même absent.</li></ul></section>`;
      const live = `<section><h3>En live sur Twitch</h3><p class="tx">Un boss surprise peut surgir pendant les lives : tape <b class="feu">!feu</b>, <b class="givre">!givre</b> ou <b class="foudre">!foudre</b> dans le tchat, avec le même héros.</p><a class="tw-l" href="${esc(CFG.TWITCH_URL || '#')}" target="_blank" rel="noopener">Suivre la chaîne Twitch</a></section>`;
      const home = b.errant ? null : b.kind; const T = Object.entries(DATA.items).filter(([, it]) => it.boss === (home || DATA.bosses[b.kind]?.home)); const sig = T.find(([, it]) => it.rarity === 'L');
      const butin = T.length ? `<section><h3>Son butin</h3><div class="lt">${byRarity(T.map(([k]) => k)).filter((k) => !b.errant || ['C', 'R'].includes(DATA.items[k].rarity)).slice(0, 7).map((k) => `<img src="${itemImg(k)}" alt="${esc(DATA.items[k].name)}" title="${esc(DATA.items[k].name)}" style="--r:var(--${DATA.items[k].rarity})">`).join('')}</div><p class="tx">${sig && !b.errant ? `Objet signature : <b style="color:var(--L)">${esc(sig[1].name)}</b>, garanti à ta 30e participation contre ce boss.` : 'Objets communs ou rares seulement.'}</p></section>` : '';
      return combat + heros + butin + live + '<section class="lk"><button type="button" data-o="general">Classement général</button><button type="button" data-o="infos">Toutes les règles</button></section>';
    };
    const video = (v, t) => { const id = v && (v.id || vidId(v.url)); setHtml('#lien', id ? `<a href="${esc(v.url)}" target="_blank" rel="noopener"><img src="${vidImg(id)}" alt=""><span><small>${t}</small>${esc(v.title)}</span></a>` : ''); };
    const dire = (t, ms = 2600) => { note = t; render(); clearTimeout(dire.t); dire.t = setTimeout(() => { note = ''; render(); }, ms); };
    const num = (t, c, col) => { const d = document.createElement('div'); d.className = 'num ' + c; d.textContent = t; d.style.left = 38 + Math.random() * 24 + '%'; d.style.top = 24 + Math.random() * 28 + '%'; if (col) d.style.color = `var(--${col})`; $('#stage').append(d); setTimeout(() => d.remove(), 1050); };
    const buzz = (p) => { try { navigator.vibrate?.(p); } catch { /* */ } };

    async function attack(el) {
      const b = BOSS?.boss; const t = Date.now();
      if (!b || b.status !== 'active' || reel() || !$('#loot').hidden || t - lastClick < 1000) return; // une attaque par seconde
      if (faites() >= DATA.rules.attackCap) { stopHold(); return; }
      lastClick = t; const k = known(el); window.PMFX?.attack(el, k || 'normal', orig(el)); buzz(12);
      if (!window.PMFX) { const s = $('#stage'); s.classList.remove('hit'); void s.offsetWidth; s.classList.add('hit'); }
      queue.push(el); ATT = queue.length + envoi; render(); if (!k) setTimeout(flush, 260); // élément pas encore essayé : on montre vite son effet
      if (!ME) { try { await ensurePlayer(); } catch (e) { queue = []; ATT = envoi; dire(`<span class="err1">${esc(e.message)}</span>`, 5000); } }
    }
    let envoi = 0;
    async function flush() {
      if (sending || !queue.length || !token) return;
      sending = true; const list = queue.splice(0, 30); envoi = list.length;
      try {
        const r = await api('/api/attack', { method: 'POST', body: { attacks: list, bossId: BOSS.boss?.id } });
        envoi = 0; ATT = queue.length; if (r.late) { sending = false; dire(`Éclat du Temps : participation tardive, +${r.xp} XP.`, 5000); return; }
        BOSS = { ...BOSS, boss: r.boss, mine: r.mine }; const L = r.results || [];
        for (const x of L) if (!x.dive) { const was = know[x.el]; know[x.el] = x.heal !== undefined ? 'heal' : x.weak ? 'weak' : 'normal'; if (!was && know[x.el] !== 'normal' && r.boss.status === 'active') window.PMFX?.attack(x.el, know[x.el], orig(x.el)); if (!was && know[x.el] === 'heal') setTimeout(() => dire('Aïe. Celui-là le soigne.')); }
        L.forEach((x, i) => setTimeout(() => { if (x.dive) num('plouf', ''); else if (x.heal !== undefined) num(`+${fmt(x.heal)} PV`, 'soin'); else { num((x.crit ? 'CRIT ' : '') + fmt(x.dmg), x.crit || x.weak ? 'big' : '', x.crit || x.weak ? '' : x.el); if (x.crit) buzz([20, 30, 40]); } }, i * 120));
        if (r.reward) lastReward = { ...r.reward, bossId: r.boss.id, kind: r.boss.kind, arena: 'site', outcome: r.outcome, at: Date.now(), damage: r.mine?.damage || 0, attacks: r.mine?.attacks || 0 };
        render(); if (r.outcome) fetchRecap();
        const d = L.find((x) => x.discovered); if (d) dire(`Faiblesse trouvée : <b class="${d.el}">${EL[d.el]}</b> ! Ton nom entre dans le carnet.`, 4200); else if (L.some((x) => x.luck)) dire('Coup de chance : un butin de plus t\'attend s\'il tombe.', 4200);
      } catch (e) { envoi = 0; ATT = queue.length; dire(`<span class="err1">${esc(e.message)}</span>`, 5000); }
      sending = false;
    }

    // Récap de fin de combat : reste affiché tant que le joueur ne l'a pas fermé, même s'il n'était pas là à la fin
    const butin = () => {
      const rw = ME?.recap; const e = $('#loot'); if (!rw || Date.now() - rw.at > 14 * 86400000) { e.hidden = true; return; } if (mort > Date.now() || !e.hidden) return;
      const cur = BOSS?.boss; const passe = !!(cur && rw.arena !== 'twitch' && rw.bossId && rw.bossId !== cur.id); const suite = passe && cur.status === 'active'; // le récap parle d'un ancien boss : on le dit, et on annonce celui d'aujourd'hui
      const nomB = DATA.bosses[rw.kind]?.name || 'Le boss'; const win = rw.outcome === 'dead'; const col = { C: '#a9a9b2', R: '#4d9fff', E: '#a970ff', L: '#e0a83a', M: '#ff5c8a' }; const L = (rw.loot || []).map((l) => ({ ...l, d: DATA.items[l.key] || DATA.eclats[l.key], r: l.eclat ? 'M' : DATA.items[l.key]?.rarity || 'C' })).filter((l) => l.d);
      const top = L.length ? L.map((l) => l.r).sort((a, b) => 'MLERC'.indexOf(a) - 'MLERC'.indexOf(b))[0] : 'L'; e.style.setProperty('--r', win ? col[top] : '#6b7280');
      e.innerHTML = `${win ? '<div class="ray"></div>' : ''}${passe ? '<p class="avant">Ton combat précédent</p>' : ''}<h2 class="cz">${win ? 'Victoire' : `${esc(nomB)} s'est enfui`}</h2><p class="sub2">${win ? `${esc(nomB)} est tombé` : 'Ton combat compte quand même'}${rw.arena === 'twitch' ? ' pendant le live' : ''}</p>${L.length ? `<div class="cts">${L.map((l, i) => `<div class="c1" style="--r:${col[l.r]};--i:${i}"><img src="${itemImg(l.key)}" alt=""><b>${esc(l.d.name)}</b>${l.duplicate && l.stars ? starRow(l.stars) : ''}<small>${l.duplicate ? `${l.starUp ? 'Nouvelle étoile' : l.left ? `Encore ${l.left} pour une étoile` : 'Déjà à toi'}, +${l.runes ?? 0} orbis` : RNAME[l.r]}</small></div>`).join('')}</div>` : win ? `<p class="sub2">Pas de butin cette fois : il faut ${DATA.rules.minAttacksForLoot} attaques.</p>` : ''}<div class="chf"><b class="xp1">+${fmt(rw.xp)} XP</b>${rw.runes ? `<b class="or1">+${fmt(rw.runes)} orbis</b>` : ''}${rw.levels ? `<b class="xp1">+${rw.levels} niveau${rw.levels > 1 ? 'x' : ''}</b>` : ''}</div><div class="chf"><span><b>${fmt(rw.damage)}</b> dégâts</span><span><b>${rw.attacks}</b> attaques</span>${rw.crits ? `<span><b>${rw.crits}</b> critique${rw.crits > 1 ? 's' : ''}</span>` : ''}${rw.champion ? '<span><b>Champion</b></span>' : ''}</div><div class="acts"><button type="button" class="bt or" id="rcx">${suite ? `${reel() ? 'Voir' : 'Combattre'} ${esc(cur.name)}` : 'Continuer'}</button>${win ? '<button type="button" class="bt" id="shwin">Partager</button>' : ''}</div>`;
      e.hidden = false; $('#nouv').hidden = true; $('#rcx').onclick = () => { ME.recap = null; e.hidden = true; api('/api/me/recap', { method: 'POST' }).catch(() => { /* on le reproposera */ }); render(); };
      const sw = $('#shwin'); if (sw) sw.onclick = () => { const best = L.filter((l) => !l.duplicate).map((l) => l.d.name); share(`🏆 Passe-Mondes : ${DATA.bosses[rw.kind].name} est tombé !\n⚔️ ${fmt(rw.damage)} dégâts${rw.crits ? ` · 💥 ${rw.crits} critique${rw.crits > 1 ? 's' : ''}` : ''}${best.length ? `\n🎁 ${best.join(', ')}` : ''}\nLe prochain, c'est avec toi ?\n${SITE}`); };
    };
    // Le combat est fini et j'y étais : va chercher mon récap (les récompenses arrivent par groupes, on réessaie)
    let recapFor = 0;
    const fetchRecap = async () => {
      const b = BOSS.boss; if (!ME || !b || b.status === 'active' || !BOSS.mine?.attacks || recapFor === b.id || Date.now() - b.endedAt > 3600000) return;
      const from = ME.runes || 0; await loadMe();
      if (ME && !ME.recap && lastReward?.bossId === b.id) ME.recap = lastReward;
      if (ME?.recap?.bossId === b.id) { recapFor = b.id; if (ME.recap.runes) orbCount(from, ME.runes, ME.recap.runes); render(); butin(); }
    };

    // clic = une attaque ; bouton maintenu = une attaque par seconde
    let hold = null; const stopHold = () => { clearInterval(hold); hold = null; document.querySelectorAll('#fight .atk .on').forEach((x) => x.classList.remove('on')); };
    const ac = new AbortController(); const o = { signal: ac.signal };
    ['pointerup', 'pointercancel', 'blur'].forEach((ev) => window.addEventListener(ev, stopHold, o));
    document.querySelectorAll('#fight .atk button').forEach((bt) => {
      const el = bt.dataset.el;
      bt.addEventListener('pointerdown', (e) => { e.preventDefault(); if (e.button) return; stopHold(); bt.classList.add('on'); attack(el); hold = setInterval(() => attack(el), 1000); }, o);
      bt.addEventListener('pointerleave', stopHold, o); bt.addEventListener('contextmenu', (e) => e.preventDefault(), o);
      bt.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); attack(el); } }, o);
    });
    document.addEventListener('keydown', (e) => { if (/INPUT|SELECT|TEXTAREA/.test(e.target.tagName)) return; const k = { 1: 'feu', 2: 'givre', 3: 'foudre' }[e.key]; if (k) attack(k); if (e.key === 'Escape') $('#volet').hidden = true; }, o);
    $('#fight').addEventListener('click', (e) => {
      if (e.target.closest('#coachnext')) { if (coach < COACH.length - 1) coach += 1; else store.set('pm_help_combat', '1'); render(); return; }
      if (e.target.closest('#cb')) { volet('combat'); return; }
      const so = e.target.closest('#side [data-o]'); if (so) { volet(so.dataset.o); return; }
      const f = e.target.closest('[data-f]')?.dataset.f; const b = BOSS.boss;
      if (f === 'recit') share(`${b.story}\n${SITE}`);
      if (f === 'notif') { pushSet(true).then(render); return; }
      if (f === 'renfort') { const left = Math.max(1, Math.ceil((b.hp / b.hpMax) * 100)); const n = Math.max(1, Math.round(left / 10)); share(`⚔️ Passe-Mondes : ${fmt(mineOf().damage)} dégâts sur ${b.name} !\n${'🟥'.repeat(n)}${'⬛'.repeat(10 - n)} il lui reste ${left} % de vie\nTu viens le finir avec nous ?\n${SITE}`); }
    }, o);
    render(); butin();
    const direct = async () => { try { const s = await api('/api/boss?arena=twitch'); $('#live').hidden = s.boss?.status !== 'active'; } catch { /* */ } }; direct();
    const iFlush = setInterval(flush, 3000); let lastPoll = Date.now();
    const poll = async () => {
      if (document.hidden || queue.length || sending) return; const b = BOSS.boss;
      if (Date.now() - lastPoll < (b?.status === 'active' || Date.now() - (b?.endedAt || 0) < 180000 ? 14000 : 59000)) return;
      lastPoll = Date.now(); direct();
      try { const s = await api(bossUrl()); if (queue.length || sending) return; BOSS = s; render(); fetchRecap(); } catch { /* */ }
    };
    const iPoll = setInterval(poll, 15000); document.addEventListener('visibilitychange', poll, o);
    stopTab = () => { stopHold(); ac.abort(); clearInterval(iFlush); clearInterval(iPoll); clearTimeout(dire.t); $('#volet').hidden = true; $('#loot').hidden = true; if (queue.length) { flush(); } fxHook = null; };
  }

  // ---------------- le Passage ----------------
  let PAS = null; let course = null; // PAS : réglages et progression (serveur) ; course : promesse du numéro de course
  const PAS0 = { on: false, best: 0, runs: 0, rate: 1, xpMult: 1, tal: { aimant: 0, bourse: 0, relance: 0, depart: 0, bouclier: 0, chance: 0 }, rules: { world: 22, xpPerSec: 0.2, xpPerWorld: 2, xpMax: 30, sparksPerOrbis: [40, 36, 32, 28], orbisMax: 10, sparksPerSec: 14, full: 5, half: 5, halfRate: 0.5, lowRate: 0.1, powers: { aimant: [40, 100, 220], bourse: [60, 140, 280], relance: [60, 150, 300], depart: [120, 260], bouclier: [150], chance: [300] } } };
  async function loadPas() { try { const r = await api('/api/passage'); PAS = r.on ? { ...PAS0, ...r } : { ...PAS0 }; } catch { PAS = { ...PAS0 }; } if (!PAS.on) PAS.best = Number(store.get('pm_course')) || 0; return PAS; }
  const pasTxt = () => { const r = PAS.rules; const n = PAS.runs; if (!PAS.on) return 'Course d\'entraînement : les gains ouvrent très bientôt.'; if (n < r.full) return `Encore ${r.full - n} course${r.full - n > 1 ? 's' : ''} à gains pleins aujourd'hui.`; return n < r.full + r.half ? `Gains à ${r.halfRate * 100} % jusqu'à demain.` : `Gains à ${r.lowRate * 100} % jusqu'à demain. Le record compte toujours.`; };
  const PVS = {
    aimant: { n: 'Aimant', c: '#ff8a80', e: ['Courte portée', 'Portée × 1,3', 'Portée × 1,7', 'Portée × 2'], s: '<path d="M6 3v9a6 6 0 0 0 12 0V3h-4v9a2 2 0 0 1-4 0V3zM6 7h4M14 7h4"/>' },
    bourse: { n: 'Bourse', c: '#ffd76a', e: ['1 orbis pour 40 étincelles', '1 orbis pour 36', '1 orbis pour 32', '1 orbis pour 28'], s: '<path d="M8 3h8l-2 4c4 2 6 5 6 9 0 3-2 5-5 5H9c-3 0-5-2-5-5 0-4 2-7 6-9z"/>' },
    relance: { n: 'Relance', c: '#6fe0d0', e: ['Aucune relance', '1 par course', '2 par course', '3 par course'], s: '<path d="M20 11a8 8 0 1 0-2 6M20 4v7h-7"/>' },
    depart: { n: 'Départ lancé', c: '#ffa45c', e: ['1 pouvoir au départ', '2 pouvoirs au départ', '3 pouvoirs au départ'], s: '<path d="M5 21V4h13l-3 4 3 4H5"/>' },
    bouclier: { n: 'Bouclier', c: '#8fd4ff', e: ['Sans bouclier', '1 choc encaissé par monde'], s: '<path d="M12 3l8 3v6c0 5-3.500 8-8 9.500C7.500 20 4 17 4 12V6z"/>' },
    chance: { n: '4e cœur', c: '#ff6b81', e: ['3 cœurs', '4 cœurs'], s: '<path d="M12 20S4 15 4 9a4.200 4.200 0 0 1 8-2 4.200 4.200 0 0 1 8 2c0 6-8 11-8 11z"/>' },
  };
  const pico = (k) => PVS[k] ? `<img class="ic im ${k}" src="img/passage/ic/p-${k}.webp" alt="">` : `<svg class="ic ${k}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${PVS[k].s}</svg>`;
  const prix = (k) => PAS.rules.powers[k][PAS.tal[k]]; const peut = (k) => PAS.on && ME && prix(k) !== undefined && (ME.runes || 0) >= prix(k);
  const achetable = () => { const k = Object.keys(PVS).filter(peut).sort((x, y) => prix(x) - prix(y))[0]; return k ? { k, c: PVS[k].c, svg: pico(k) } : null; };
  let choisi = null;
  function pouvoirs(el, retour) {
    if (!choisi || prix(choisi) === undefined) choisi = achetable()?.k || choisi || 'aimant';
    const anneau = (k) => { const l = PAS.rules.powers[k]; const n = l.length; const g = n > 1 ? 8 : 0; const p = 100 / n; return `<svg class="an" viewBox="0 0 48 48" aria-hidden="true">${l.map((_, i) => `<circle cx="24" cy="24" r="22.500" pathLength="100" class="${i < PAS.tal[k] ? 'ok' : ''}" stroke-dasharray="${p - g} ${100 - p + g}" stroke-dashoffset="${-(i * p + g / 2)}"/>`).join('')}</svg>`; };
    const dessine = (achat) => {
      const k = choisi; const v = PVS[k]; const n = PAS.tal[k]; const c = prix(k); const sou = ME?.runes || 0;
      el.innerHTML = `${retour ? '<div class="li"><h2 class="cz">Pouvoirs</h2><button type="button" id="ferme" class="bt">Retour</button></div>' : ''}<div class="pvg">${Object.keys(PVS).map((q) => `<button type="button" data-p="${q}" aria-label="${PVS[q].n}${peut(q) ? ', achat possible' : ''}" aria-pressed="${q === k}" class="${PAS.tal[q] ? 'a' : ''}" style="--c:${PVS[q].c}">${anneau(q)}${pico(q)}${peut(q) ? '<u></u>' : ''}</button>`).join('')}</div><div class="pvd" style="--c:${v.c}"><i class="med${achat ? ' eclat' : ''}${n ? '' : ' vide'}">${anneau(k)}${pico(k)}</i><div><h3 class="cz">${v.n}</h3><p>${c === undefined ? `${v.e[n]}, au maximum` : `${v.e[n]}<br><span aria-label="devient">→</span> <b>${v.e[n + 1]}</b>`}</p>${c === undefined ? '' : `<button type="button" class="bt${peut(k) ? ' or' : ''}" ${peut(k) ? `data-t="${k}"` : 'disabled'}>${!PAS.on ? 'Bientôt' : peut(k) ? 'Améliorer' : `Encore ${fmt(Math.max(0, c - sou))}`}<img src="img/passage/orbis.webp" alt="orbis">${peut(k) || !PAS.on ? c : ''}</button>`}</div></div>`;
      el.querySelectorAll('[data-p]').forEach((b) => { b.onclick = () => { choisi = b.dataset.p; dessine(); el.querySelector(`[data-p="${choisi}"]`).focus({ preventScroll: true }); }; });
      const f = el.querySelector('#ferme'); if (f) f.onclick = retour;
      const t = el.querySelector('[data-t]'); if (t) t.onclick = async () => { t.disabled = true; try { const r = await api('/api/passage/power', { method: 'POST', body: { key: k } }); PAS = { ...PAS, ...r }; ME.runes = r.runes; paintAcct(); if ($('#forb')) $('#forb').textContent = fmt(r.runes); dessine(k); } catch (e) { toast(e.message); dessine(); } };
    };
    dessine();
  }
  async function finCourse(z, vite) {
    const id = await course;
    if (!PAS.on || !id) { const rec = z.dist > PAS.best; if (rec) { PAS.best = z.dist; store.set('pm_course', z.dist); } const k = ME?.xpNext ? ME.xp / ME.xpNext : 0; return { xp: 0, orbis: 0, rec, best: PAS.best, lvl: ME?.level || 1, k0: k, k1: k, rate: PAS.on ? 'Course non comptée : la connexion a manqué au départ.' : pasTxt() }; }
    let r; const k0 = ME?.xpNext ? ME.xp / ME.xpNext : 1;
    try { r = await api('/api/passage/end', { method: 'POST', body: { run: id, t: z.t, worlds: z.worlds, sparks: z.sparks, dodged: z.dodged, dist: z.dist }, keepalive: vite }); } catch (e) { if (e.status) { e.lost = 1; loadPas(); } throw e; }
    course = null; PAS = { ...PAS, ...r }; if (ME) { const t = ME.tier; Object.assign(ME, { level: r.level, xp: r.xpNow, xpNext: r.xpNext, runes: r.runes }); if (r.levels) { await loadMe(); if (ME && ME.tier > t) toast('Nouvelle tenue débloquée !'); } paintAcct(); }
    return { xp: r.xp, orbis: r.orbis, rec: r.rec, best: r.best, lvl: r.level, k0: r.levels ? 0 : k0, k1: r.xpNext ? r.xpNow / r.xpNext : 1, rate: pasTxt() };
  }
  let pasInit = false; const tenueMoi = () => ({ sexe: ME?.hero || 'garcon', look: ME?.tier || 0 });
  async function viewPassage() {
    const moi = tour; $('#run').classList.toggle('pret', false); const vite = setTimeout(() => $('#run').classList.add('lent'), 140); // écran d'attente, seulement s'il faut vraiment attendre
    try { await Promise.all([loadPas(), BOSS ? 0 : loadBoss().catch(() => {}), window.Passage.pret(tenueMoi())]); } finally { clearTimeout(vite); } if (moi !== tour) return;
    if (!pasInit) {
      pasInit = true;
      window.Passage.init({ canvas: $('#rc'), panel: $('#ro'), alive: () => !$('#run').hidden, rules: PAS.rules, talents: () => PAS.tal, look: () => ({ sexe: ME?.hero || 'garcon', look: ME?.tier || 0, membre: isPE(ME) }), pouvoirs, achetable, xpMult: () => PAS.xpMult || 1,
        rappel: () => (reste() > 0 ? { txt: `${esc(BOSS.boss.name)} : il te reste ${reste()} attaques`, go: () => { location.hash = '#combat'; } } : null),
        plein: (v) => document.body.classList.toggle('course', v), pleines: () => Math.max(0, PAS.rules.full - PAS.runs), best: () => PAS.best, rate: pasTxt, buzz: (p) => { try { navigator.vibrate?.(p); } catch { /* */ } },
        level: (n) => { let l = ME?.level || 1; let q = (ME?.xp || 0) + Math.floor(n * (PAS.on ? PAS.rate ?? 1 : 0)); const need = (x) => DATA.xpTable[x - 1] || Infinity; while (q >= need(l)) { q -= need(l); l++; } return { n: l, k: Math.min(1, q / need(l)) || 0 }; },
        met: (k) => { const s = (store.get('pm_croises') || '').split(','); if (s.includes(k)) return false; store.set('pm_croises', [...s, k].filter(Boolean).join(',')); return true; },
        begin: () => { course = !PAS.on ? Promise.resolve(null) : (async () => { try { await ensurePlayer(); return (await api('/api/passage/start', { method: 'POST' })).run; } catch { return null; } })(); },
        end: (z) => finCourse(z), left: (z) => { finCourse(z, true).then((r) => { if (r.xp || r.orbis) toast(`Course comptée : +${r.xp} XP, +${r.orbis} orbis`); }).catch(() => {}); } });
      window.addEventListener('pagehide', () => window.Passage.stop());
    }
    window.Passage.idle(); $('#run').classList.add('pret'); $('#run').classList.remove('lent');
    stopTab = () => { window.Passage.stop(); document.body.classList.remove('course'); };
  }
  $('#pause').onclick = () => window.Passage.pause();

  // ---------------- la chaîne ----------------
  const JOIN = 'https://www.youtube.com/channel/UCVTF0z0W0h6YQKZtaYQKbUw/join';
  // Prix des adhésions [Allié, Porte-étendard]. YouTube les change selon l'appareil : ne mettre un prix mobile qu'après l'avoir lu dans l'appli (null = inconnu)
  const PRIX = { web: ['3,99', '8,99'], ios: null, android: null };
  const APPAREIL = /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1) ? 'ios' : /Android/.test(navigator.userAgent) ? 'android' : 'web';
  const prixAdh = (i) => { const p = PRIX[APPAREIL]; if (APPAREIL === 'web') return `${PRIX.web[i]} € par mois`; return p ? `${p[i]} € par mois dans l'appli<small>${PRIX.web[i]} € sur ordinateur</small>` : `${PRIX.web[i]} € par mois sur ordinateur<small>plus cher dans l'appli mobile</small>`; };
  const NOTE_PRIX = APPAREIL === 'web' ? 'Prix sur ordinateur : dans l\'appli mobile, c\'est plus cher, à cause de la commission d\'Apple ou de Google. ' : `<b class="surc">Attention, sur téléphone tu paies plus cher : ${APPAREIL === 'ios' ? 'Apple' : 'Google'} prend une commission dans l'appli. Pour le prix normal, deviens membre depuis un ordinateur : tes avantages marchent ensuite partout. Le prix exact s'affiche avant de payer.</b>`;
  let CADRE = '<svg class="cg" viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="46.500"/><circle class="d" cx="50" cy="50" r="42.500"/><path class="c" d="M50 14S41.500 9 41.500 4.200A4.300 4.300 0 0 1 50 3a4.300 4.300 0 0 1 8.500 1.200C58.500 9 50 14 50 14z"/><path class="o" d="M12 73l5 1-1 5-5-1zM88 73l-5 1 1 5 5-1z"/></svg>';
  { const e = new Image(); e.onload = () => { CADRE = CADRE.replace(/<path class="c"[^>]*\/>/, '<image href="img/soutien/embleme.webp" x="41.2" y="-8" width="17.6" height="27.1"/>'); }; e.src = 'img/soutien/embleme.webp'; } // emblème de la Guilde à la place du cœur, dès que l'image est en ligne
  async function viewChaine() {
    const [, s] = await Promise.all([loadBoss(), api('/api/stats').catch(() => null)]); const v = BOSS.latestVideo; const b = BOSS.boss; const T = $('#tv');
    const B = (s?.bosses || []).filter((x) => x.arena === 'site' && x.participants); const nom = (x) => DATA.bosses[x.kind]?.name || x.kind; const n = (k) => `${k} héros`;
    const li = B.slice(0, 5).map((x) => `<li><img src="${bossImg(x.kind)}" alt=""><span><b>${esc(nom(x))}</b>${x.status === 'active' ? `${n(x.participants)} au combat` : `${n(x.participants)}${x.hours >= 1 ? `, en ${Math.round(x.hours)} h` : ''}`}</span><em class="${x.status === 'dead' ? 'v' : ''}">${x.status === 'dead' ? 'Vaincu' : x.status === 'active' ? 'En cours' : 'Enfui'}</em></li>`).join('');
    const sup = isSup(ME); const hero = ME?.hero || 'garcon'; const tier = ME?.tier || 0;
    T.innerHTML = `<div class="ch-g">${v ? `<a class="une" href="https://www.youtube.com/watch?v=${encodeURIComponent(v.id)}" target="_blank" rel="noopener"><img src="${vidImg(v.id, 'maxresdefault')}" alt="" data-v="${esc(v.id)}"><span><small>Dernière vidéo</small><b>${esc(v.title)}</b></span></a>` : ''}
    ${BOSS.note ? `<p class="mot">« ${esc(BOSS.note)} » Mezusky</p>` : ''}
    ${b ? `<button type="button" class="lie" data-g="fight"><img src="${bossImg(b.kind)}" alt=""><span><b>${b.video && v && vidId(b.video.url) === v.id ? 'Elle a réveillé ' : ''}${esc(b.name)}</b>${b.status !== 'active' ? 'Voir la fin du combat' : reste() ? `Il te reste ${reste()} attaques` : 'Tes attaques sont faites'}</span></button>` : ''}
    <div class="soc"><a class="yt" href="${esc(CFG.YOUTUBE_URL)}" target="_blank" rel="noopener"><svg viewBox="0 0 24 24" fill="currentColor"><path d="M22 8.500a3 3 0 0 0-2.300-2.700C17.700 5.300 12 5.300 12 5.300s-5.700 0-7.700.5A3 3 0 0 0 2 8.500a30 30 0 0 0 0 7 3 3 0 0 0 2.300 2.700c2 .5 7.700.5 7.700.5s5.700 0 7.700-.5a3 3 0 0 0 2.300-2.700 30 30 0 0 0 0-7zM10 15V9l5.200 3z"/></svg>YouTube</a><a class="tw" href="${esc(CFG.TWITCH_URL)}" target="_blank" rel="noopener"><svg viewBox="0 0 24 24" fill="currentColor"><path d="M4.500 2 3 6v13h5v3h3l3-3h4l4-4V2zm15.500 12-2.500 2.500h-4.500l-3 3v-3H6V4h14zM16.500 7.500v5h-2v-5zm-5 0v5h-2v-5z"/></svg>Twitch</a></div></div><div class="ch-d">
    ${s ? `<h3 class="cz">Nos combats</h3><div class="ench"><div><b>${fmt(s.players)}</b><span>héros</span></div><div><b>${fmt(B.filter((x) => x.status === 'dead' && !x.errant).length)}</b><span>grands boss vaincus</span></div><div><b>${fmt(B.reduce((a, x) => a + x.attacks, 0))}</b><span>attaques, tous ensemble</span></div></div><ul class="hist">${li}</ul>` : ''}
    <div class="liv"><h3 class="cz">En live sur Twitch</h3><p>Pendant un live, un boss surprise peut surgir. Toute la salle l'attaque depuis le tchat, avec le même héros qu'ici.</p><p class="cmd"><span class="feu">!feu</span><span class="givre">!givre</span><span class="foudre">!foudre</span></p></div></div>
    <div class="gui sp"><div class="sp-h"><div><h3 class="cz">${sup ? 'Merci pour ton soutien' : 'Deviens membre de la chaîne'}</h3><p>${sup ? (isPE(ME) ? 'Tu es Porte-étendard : ton cadre, ton aura et ton étendard sont actifs. Merci d\'aider la chaîne à continuer.' : 'Tu es Allié de la Guilde : ton cadre et son emblème sont actifs. Merci d\'aider la chaîne à continuer.') : 'Tu aides Mezusky à continuer les vidéos, les lives et ce jeu. En remerciement, ton héros porte les couleurs de la Guilde.'}</p>${APPAREIL === 'web' ? '' : NOTE_PRIX}</div>
    <div class="acts"><a class="bt or" href="${JOIN}" target="_blank" rel="noopener">${sup ? 'Voir les niveaux' : 'Devenir membre'}</a><button type="button" class="bt" data-g="compte">J'ai mon code</button></div></div>
    <div class="sp-n"><div class="sp-c"><div class="sp-v"><div class="pt1"><i class="av" style="${avBg(hero, tier)}"></i>${CADRE}</div></div><div class="sp-t"><b>Allié de la Guilde</b><em>${prixAdh(0)}</em><ul><li>Le cadre de la Guilde et son emblème</li><li>Badges de fidélité, emojis, certaines vidéos en avance, posts Flash et surprises</li></ul></div></div>
    <div class="sp-c sp-o"><div class="sp-v"><div class="pt2"><img class="au" src="img/soutien/aura.webp" alt="" onload="this.parentNode.classList.add('ok')" onerror="this.remove()"><img class="hr" src="${heroImg(hero, tier)}" alt="">${[0, 1, 2, 3, 4, 5, 6].map((i) => `<u style="--i:${i}"></u>`).join('')}<img class="et" src="img/soutien/etendard.webp" alt="" onerror="this.remove()"></div></div><div class="sp-t"><b>Porte-étendard</b><em>${prixAdh(1)}</em><ul><li>Tout le niveau Allié</li><li>L'aura de la Guilde dans le Passage et son étendard sur ta fiche</li><li>Des vidéos brutes à chaud de temps en temps</li></ul></div></div></div>
    <p class="pt">${APPAREIL === 'web' ? NOTE_PRIX : ''}Payant et facultatif. ${bonusSup() ? '' : 'Uniquement de l\'apparence : aucun avantage en combat, en XP ou en butin. '}Marche aussi pour les abonnés Twitch et les dons.</p></div>`;
    T.scrollTop = 0; const im = T.querySelector('.une img'); if (im) { const petit = () => { im.onload = im.onerror = null; im.src = vidImg(im.dataset.v, 'hqdefault'); }; im.onerror = petit; im.onload = () => { if (im.naturalWidth < 200) petit(); }; }
  }
  $('#tv').addEventListener('click', (e) => { const g = e.target.closest('[data-g]')?.dataset.g; if (g === 'fight') location.hash = '#combat'; if (g === 'compte') { e.stopPropagation(); openAcct(true); const d = $('#supsec'); if (d) { d.open = true; $('#mcode')?.focus(); } } });

  function toast(t) { $('#toast')?.remove(); const d = document.createElement('div'); d.id = 'toast'; d.className = 'j'; d.setAttribute('role', 'status'); d.textContent = t; document.body.append(d); setTimeout(() => d.remove(), 3500); }

  // ---------------- fiche ----------------
  // Apparence (titres et cadres) : achat et port, sur Ma fiche
  const looksHtml = (shop) => {
    const list = shop?.cosmetics || []; if (!list.length) return '';
    const card = (c) => {
      const worn = c.key === shop.title || c.key === shop.frame;
      const act = c.owned ? (worn ? `<button class="buy own" data-unequip="${c.type}">✓ Porté · retirer</button>` : `<button class="buy" data-equip="${c.key}" data-slot="${c.type}">Porter</button>`)
        : c.unlocked ? `<button class="buy" data-cbuy="${c.key}" ${shop.runes < c.price ? 'disabled' : ''}><span class="orbis" aria-hidden="true"></span> ${c.price}</button>`
        : `<span class="buy no">🔒 ${esc(c.reqText)}</span>`;
      const look = c.type === 'frame' ? (FRAME_IMG[c.key] ? `<span class="cos-frame fc-prev fc-${FRAME_IMG[c.key]}"></span>` : `<span class="cos-frame" style="box-shadow:0 0 0 3px ${c.color},0 0 12px ${c.color}88"></span>`) : `<span class="cos-title">« ${esc(c.name)} »</span>`;
      return `<div class="cos ${c.owned ? 'have' : ''} ${c.unlocked || c.owned ? '' : 'locked'}">${look}${c.type === 'frame' ? `<b>${esc(c.name)}</b>` : ''}${act}</div>`;
    };
    const GROUPS = [
      ['frame', 'Cadres', 'Autour de ton portrait sur la fiche. Ils se méritent au fil des victoires.'],
      ['route', 'Le chemin du Passe-Monde', 'Des titres qui racontent ta progression, de ta première victoire à la légende.'],
      ['boss', 'Trophées de boss', 'Bats chaque boss au moins une fois pour débloquer son titre.'],
      ['fidelite', 'Fidélité', "Pour celles et ceux qui répondent présent, victoire ou non (combats d'au moins 10 attaques)."],
      ['collection', 'Collection', 'Pour les chasseurs de butin.'],
    ];
    const have = list.filter((c) => c.owned).length;
    const sec = ([g, label, sub]) => { const items = list.filter((c) => (c.g || (c.type === 'frame' ? 'frame' : 'route')) === g); if (!items.length) return '';
      const got = items.filter((c) => c.owned).length;
      return `<div class="cos-sec"><div class="row"><div class="label" style="font-size:11px;color:#f3dfa6">${label}</div><span class="muted" style="font-size:11px">${got} / ${items.length}</span></div><p class="muted" style="font-size:12px;margin:2px 0 8px">${sub}</p><div class="cos-grid">${items.map(card).join('')}</div></div>`; };
    return `<div class="row"><div class="serif" style="font-size:20px;color:#f3dfa6">Titres et cadres</div><div style="font-size:13px"><span class="orbis" aria-hidden="true"></span> <b>${fmt(shop.runes)}</b> <span class="muted">orbis</span></div></div>
      <p class="muted" style="font-size:12px;margin:6px 0 10px">Rien qui change le combat : ce sont des marques de ton parcours, visibles sur ta fiche et dans le classement. Tu en as <b style="color:var(--text)">${have}</b> sur ${list.length}.</p>
      <div id="looksmsg"></div>
      ${GROUPS.map(sec).join('')}`;
  };

  async function viewSheet() {
    if (!ME) {
      app.innerHTML = `<div class="card" style="padding:24px;display:flex;flex-direction:column;gap:14px;max-width:560px">
        <h2 style="margin:0">Crée ton héros</h2>
        <p class="soft" style="margin:0">Un Passe-Monde, garçon ou fille, qui grandit avec toi : un nouveau look tous les 50 niveaux.</p>
        <input id="np" maxlength="20" placeholder="Ton pseudo (3 à 20 caractères)">
        <small class="muted" style="font-size:12px;margin-top:-6px">Choisis bien : ton pseudo est ensuite verrouillé 30 jours. Laisse vide pour en choisir un plus tard.</small>
        <div style="display:flex;gap:10px"><button class="btn" data-h="garcon">Garçon</button><button class="btn" data-h="fille">Fille</button></div>
        <span class="muted" style="font-size:13px">Pas besoin de compte pour jouer. Tu pourras sauvegarder ton héros plus tard, avec tout ce que tu auras gagné.</span>
        <hr style="border:0;border-top:1px solid var(--line);width:100%">
        <div style="display:flex;align-items:center;gap:12px;flex-wrap:wrap"><span class="soft" style="font-size:14px">Tu as déjà un héros ?</span><button class="btn" id="opencx">Se connecter</button></div>
        <div id="err"></div></div>`;
      app.querySelectorAll('[data-h]').forEach((b) => b.addEventListener('click', async () => {
        try { const r = await api('/api/player', { method: 'POST', body: { pseudo: $('#np').value, hero: b.dataset.h } }); token = r.token; store.set('guilde_token', token); show(); }
        catch (e) { $('#err').innerHTML = `<div class="msg err">${esc(e.message)}</div>`; }
      }));
      $('#opencx').addEventListener('click', (e) => { e.stopPropagation(); openAcct(true); });
      return;
    }
    const m = ME;
    app.innerHTML = sheetHtml(m, true);
    (PAS ? Promise.resolve() : loadPas()).then(() => { const e = $('#mpv'); if (e) pouvoirs(e, null); });
    let hero = m.hero;
    // Garçon / Fille : l'image change tout de suite et le choix est enregistré aussitôt.
    app.querySelectorAll('[data-h]').forEach((b) => b.addEventListener('click', async () => {
      if (b.dataset.h === hero) return;
      const prev = hero; hero = b.dataset.h;
      app.querySelectorAll('[data-h]').forEach((x) => x.style.borderColor = x === b ? '#ededed' : '');
      $('.hero-frame img').src = heroImg(hero, m.tier);
      const tn = DATA.tiers[m.tier][hero]; $('#tn').textContent = `Niveau ${m.level} · ${tn}`;
      try { await api('/api/me/profile', { method: 'POST', body: { hero } }); } catch (e) { hero = prev; toast(e.message); show(); }
    }));
    (async () => {
      const box = $('#looks'); if (!box) return;
      let shop; try { shop = await api('/api/shop'); } catch { return; }
      if (!$('#looks') || !(shop.cosmetics || []).length) return;
      const owned = (t) => shop.cosmetics.filter((c) => c.type === t && c.owned);
      const opts = (t, cur) => `<option value="">Aucun</option>${owned(t).map((c) => `<option value="${c.key}" ${c.key === cur ? 'selected' : ''}>${t === 'title' ? `« ${esc(c.name)} »` : esc(c.name)}</option>`).join('')}`;
      const nT = owned('title').length; const nF = owned('frame').length;
      box.innerHTML = `<label class="look-f"><span class="muted">Titre</span><select id="lkt" ${nT ? '' : 'disabled'}>${nT ? opts('title', shop.title) : '<option>Aucun pour l\'instant</option>'}</select></label>
        <label class="look-f"><span class="muted">Cadre</span><select id="lkf" ${nF ? '' : 'disabled'}>${nF ? opts('frame', shop.frame) : '<option>Aucun pour l\'instant</option>'}</select></label>
        <button type="button" class="lnk look-more" id="lkmore">Débloquer d'autres titres et cadres</button>`;
      const y0 = () => $('#vapp').scrollTop;
      const cos = async (body, msg) => {
        const y = y0();
        try { await api('/api/shop/cosmetic', { method: 'POST', body }); await loadMe(); paintAcct(); if (msg) toast(msg); closeLooks(); await viewSheet(); $('#vapp').scrollTop = y; }
        catch (e) { const t = $('#looksmsg'); if (t) t.innerHTML = `<div class="msg err">${esc(e.message)}</div>`; else toast(e.message); }
      };
      $('#lkt').addEventListener('change', (e) => cos({ slot: 'title', equip: e.target.value || null }));
      $('#lkf').addEventListener('change', (e) => cos({ slot: 'frame', equip: e.target.value || null }));
      const closeLooks = () => { const mm = document.getElementById('looksmodal'); if (mm) mm.remove(); document.removeEventListener('keydown', escLooks); };
      const escLooks = (e) => { if (e.key === 'Escape') closeLooks(); };
      $('#lkmore').addEventListener('click', () => {
        closeLooks();
        const mm = document.createElement('div'); mm.id = 'looksmodal'; mm.className = 'pm-modal';
        mm.innerHTML = `<div class="pm-box" role="dialog" aria-modal="true" aria-label="Titres et cadres"><button class="pm-x" aria-label="Fermer">×</button>${looksHtml(shop)}</div>`;
        document.body.appendChild(mm);
        mm.addEventListener('click', (e) => { if (e.target === mm) closeLooks(); });
        mm.querySelector('.pm-x').addEventListener('click', closeLooks);
        document.addEventListener('keydown', escLooks);
        mm.querySelectorAll('[data-cbuy]').forEach((b) => b.addEventListener('click', () => { const c = shop.cosmetics.find((x) => x.key === b.dataset.cbuy); if (confirm(`Acheter « ${c.name} » pour ${c.price} orbis ? Tu le porteras tout de suite.`)) { b.disabled = true; cos({ buy: c.key }, `« ${c.name} » est à toi.`); } }));
        mm.querySelectorAll('[data-equip]').forEach((b) => b.addEventListener('click', () => cos({ slot: b.dataset.slot, equip: b.dataset.equip })));
        mm.querySelectorAll('[data-unequip]').forEach((b) => b.addEventListener('click', () => cos({ slot: b.dataset.unequip, equip: null })));
        mm.querySelector('.pm-x').focus();
      });
    })();
    $('#psedit')?.addEventListener('click', () => { $('#psview').hidden = true; $('#psform').hidden = false; const i = $('#ps'); i.focus(); i.select(); });
    $('#pscancel')?.addEventListener('click', () => { $('#ps').value = m.pseudo; $('#psform').hidden = true; $('#psview').hidden = false; });
    $('#sv')?.addEventListener('click', async () => {
      const v = $('#ps').value.replace(/\s+/g, ' ').trim(); if (!v || v === m.pseudo) return;
      const until = new Date(Date.now() + 30 * 86400000).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' });
      if (!confirm(`Ton pseudo sera « ${v} ».\nTu ne pourras plus le changer avant le ${until}. Confirmer ?`)) return;
      try { await api('/api/me/profile', { method: 'POST', body: { pseudo: v } }); await loadMe(); toast('Pseudo validé.'); show(); } catch (e) { toast(e.message); }
    });
    app.querySelectorAll('[data-pick]').forEach((b) => b.addEventListener('click', (e) => { e.stopPropagation(); openPicker(b, m); }));
    $('#respec')?.addEventListener('click', async () => {
      const n = m.stats.force + m.stats.precision + m.stats.fortune; const cost = m.respecCost || 0;
      if (!confirm(`Remettre Force, Précision et Fortune à 0 ? Tes ${n} points reviennent à placer.${cost ? ` Coût : ${cost} orbis.` : ' Cette première fois est gratuite (ensuite 100 orbis).'}`)) return;
      try { await api('/api/me/respec', { method: 'POST' }); await loadMe(); paintAcct(); toast(`${n} points à replacer.`); show(); } catch (e) { toast(e.message); }
    });
    app.querySelectorAll('[data-st]').forEach((b) => b.addEventListener('click', async () => { try { await api('/api/me/stats', { method: 'POST', body: { [b.dataset.st]: Number(b.dataset.n) } }); show(); } catch (e) { toast(e.message); } }));
    $('#copyrc')?.addEventListener('click', async () => { try { await navigator.clipboard.writeText(token); toast('Code de récupération copié : garde-le en lieu sûr, il donne accès à ton héros.'); } catch { openAcct(true); } });
    $('#savenow')?.addEventListener('click', (e) => { e.stopPropagation(); openAcct(true); });
  }

  // Une fiche, la sienne (own : modifiable) ou celle d'un autre héros (lecture seule, avec ses exploits)
  function sheetHtml(m, own) {
    const next = DATA.tiers[m.tier + 1];
    const title = m.eclats.length === 6 ? `<div class="serif" style="color:var(--L);font-size:14px;margin:2px 0 4px">${m.hero === 'fille' ? 'Maîtresse des Mondes' : 'Maître des Mondes'}</div>` : '';
    const slot = (s) => {
      const k = m.equip[s]; const it = k && DATA.items[k];
      const owned = own ? m.items.filter((x) => DATA.items[x].slot === s) : [];
      const inner = `<div class="label" style="font-size:10px">${DATA.slotNames[s]}</div>
        ${it ? `<img class="ico" src="${itemImg(k)}" alt="">` : `<img class="ico ghost" src="${itemImg(GHOST[s])}" alt="">`}
        <span class="sn" style="color:${it ? `var(--${it.rarity})` : 'var(--muted)'}">${it ? esc(it.name) : own ? (owned.length ? `Choisir (${owned.length})` : 'Aucun objet') : 'Vide'}</span>${it ? starRow(starOf(m, k).stars) : ''}`;
      const style = it ? `border-color:var(--${it.rarity})` : '';
      return own
        ? `<button type="button" class="slot pick ${it ? 'full' : ''}" data-pick="${s}" style="${style}" ${owned.length ? '' : 'disabled'} ${it ? tipA(itemTip(k, m)) : ''}>${inner}${owned.length ? '<span class="chev">▾</span>' : ''}</button>`
        : `<div class="slot ${it ? 'full' : ''}" style="${style}" ${it ? tipA(itemTip(k, m)) : ''}>${inner}</div>`;
    };
    const steps = (k) => !own || !m.points ? '' : [1, 5, 10].filter((n) => n <= m.points && m.stats[k] + n <= 100).map((n) => `<button class="btn small" data-st="${k}" data-n="${n}">+${n}</button>`).join('');
    const TALENTS = [
      { k: 'force', n: 'Force', c: 'var(--feu)', img: 'force', base: '+1 % de dégâts par point. Plus de dégâts, plus d\'XP, d\'orbis et de butin rare.', p: [
        [25, 'Premier sang', 'Ta première attaque sur chaque boss fait double dégâts.'],
        [50, 'Achèvement', '+25 % de dégâts quand le boss est sous 25 % de vie.'],
        [100, 'Champion', 'Dans le top 3 des dégâts d\'un boss vaincu : +1 butin et +10 orbis.']] },
      { k: 'precision', n: 'Précision', c: 'var(--givre)', img: 'prec', base: '+0,4 % de critique par point.', p: [
        [25, 'Œil vif', 'Ton premier coup sur la bonne faiblesse est toujours critique.'],
        [50, 'Frappe nette', 'Tes critiques font ×2,5 et rapportent 1 orbis chacun.'],
        [100, 'Coup de chance', 'Chaque critique a 3 % de chance de te donner un butin de plus si le boss tombe.']] },
      { k: 'fortune', n: 'Fortune', c: 'var(--L)', img: 'fort', base: 'Butin plus rare à chaque point.', p: [
        [25, 'Recycleur', 'Tes doublons rapportent 50 % d\'orbis en plus.'],
        [50, 'Bourse pleine', '+10 % sur tous tes orbis.'],
        [100, 'Main heureuse', 'Les Éclats d\'Infini arrivent deux fois plus vite.']] },
    ];
    const counts = ['L', 'E', 'R', 'C'].map((r) => [r, m.items.filter((k) => DATA.items[k].rarity === r).length]).filter(([, n]) => n);
    const left = `
      <div style="display:flex;flex-direction:column;gap:12px">
        <div class="hero-frame${FRAME_IMG[m.frame] ? ` fc fc-${FRAME_IMG[m.frame]}` : ''}${isPE(m) ? ' pe' : ''}"><img src="${heroImg(m.hero, m.tier)}" alt="${esc(m.pseudo)}, palier ${esc(m.tierName)}">${isPE(m) ? '<img class="etd" src="img/soutien/etendard.webp" alt="" onerror="this.remove()">' : ''}${isSup(m) ? '<img class="emb" src="img/soutien/embleme.webp" alt="Emblème de la Guilde" title="Soutien de la chaîne" onerror="this.remove()">' : ''}</div>
        <div style="text-align:center"><div class="serif" style="font-size:26px">${esc(m.pseudo)}</div>${m.title ? `<div class="cos-title">« ${esc(m.title)} »</div>` : ''}${title}${m.supporterUntil ? `<div style="margin:4px 0 6px">${own ? `<span class="sup-pill" title="${m.support && m.support.twitch ? 'Abonné Twitch : actif tant que tu es abonné' : `Jusqu'au ${dShort(m.supporterUntil)}`}">${supTxt()}</span>` : '<span class="sup-pill">♥ Soutien</span>'}</div>` : ''}<div class="soft" id="tn">Niveau ${m.level} · ${esc(m.tierName)}</div>
          ${own ? `<div class="fiche-orb"><span class="orbis" aria-hidden="true"></span><b id="forb">${fmt(m.runes || 0)}</b> orbis <span class="muted">·</span> <a href="#butin">Comptoir</a> <span class="muted">·</span> <a href="#" id="orblooks">titres et cadres</a></div>` : ''}
          <div style="margin-top:6px;font-size:13px"><span class="muted">Puissance</span> <b style="color:var(--L);font-size:16px">${fmt(m.power)}</b>${!own && m.rank ? ` <span class="muted">· ${m.rank}<sup>${m.rank === 1 ? 'er' : 'e'}</sup> du classement</span>` : ''}</div></div>
        <div><div class="bar xp"><div style="width:${m.xpNext ? (m.xp / m.xpNext) * 100 : 100}%"></div></div>
          <div class="row" style="font-size:12px;margin-top:6px"><span class="muted">${m.xpNext ? `${fmt(m.xp)} / ${fmt(m.xpNext)} XP` : 'Niveau maximum'}</span><span class="muted">${next ? `${next[m.hero]} au niveau ${next.min}` : 'Palier maximum'}</span></div>
          ${own && m.rested ? `<div style="font-size:12px;color:#8fd0ff;margin-top:4px">XP de repos : ${fmt(m.rested)} (tes gains sont doublés)</div>` : ''}</div>
        ${own ? `<div class="card acc" style="--acc:var(--foudre);padding:14px;display:flex;flex-direction:column;gap:10px">
          <div class="label">Personnaliser</div>
          <div style="display:flex;gap:8px"><button class="btn small" data-h="garcon" ${m.hero === 'garcon' ? 'style="border-color:#ededed"' : ''}>Garçon</button><button class="btn small" data-h="fille" ${m.hero === 'fille' ? 'style="border-color:#ededed"' : ''}>Fille</button></div>
          ${m.pseudoLockedUntil ? `<div class="pseudo-lock"><span>🔒 Pseudo <b>${esc(m.pseudo)}</b></span><small class="muted">Prochain changement possible le ${dShort(m.pseudoLockedUntil)}.</small></div>`
            : `<div class="pseudo-lock" id="psview"><div class="ps-row"><span>Pseudo <b>${esc(m.pseudo)}</b></span><button class="btn small" id="psedit">Changer</button></div></div>
          <div id="psform" hidden><div style="display:flex;gap:8px;flex-wrap:wrap"><input id="ps" maxlength="20" value="${esc(m.pseudo)}" style="flex:1 1 100%;min-width:0" aria-label="Pseudo"><button class="btn small" id="sv">Valider</button><button class="btn small" id="pscancel">Annuler</button></div>
          <small class="muted" style="font-size:12px;line-height:1.4;display:block;margin-top:6px">Choisis bien : une fois validé, ton pseudo est verrouillé 30 jours. 3 à 20 caractères, sans insulte ni pub.</small></div>`}
          <div id="looks" class="looks"></div>
          <a class="muted" style="font-size:12px" href="#heros/${encodeURIComponent(m.id)}">Voir ma fiche comme les autres la voient</a>
        </div>` : '<a class="btn small" href="#classement" style="text-align:center;text-decoration:none">Retour au classement</a>'}
      </div>`;
    const exploits = own ? '' : `<div class="card acc" style="--acc:var(--feu);padding:16px 18px"><div class="label">Exploits</div>
        <div class="feats">${[['Boss vaincus', fmt(m.bossesDone)], ['Combats', fmt(m.fights)], ['Attaques', fmt(m.attacks)], ['Dégâts totaux', fmt(m.totalDamage)], ['Meilleur combat', fmt(m.bestDamage)], ['Passe-Monde depuis', new Date(m.since).toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' })]].map(([n, v]) => `<div><span class="muted">${n}</span><b>${v}</b></div>`).join('')}</div></div>`;
    const right = `
      <div style="display:flex;flex-direction:column;gap:16px">
        ${own && !isSaved(m) ? '<div class="save-warn"><span>⚠ Ton héros n\'est enregistré que sur cet appareil.<small>Sauvegarde-le, ou note ton code de récupération.</small></span><span style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn small" id="savenow">Le sauvegarder</button><button class="btn small" id="copyrc">Copier mon code</button></span></div>' : ''}
        ${exploits}
        <div class="card acc" style="--acc:var(--L);padding:16px 18px"><div class="row"><div class="label">Équipement</div><div class="muted" style="font-size:12px">${esc(bonusTxt(m.bonus))}</div></div>
          <div class="grid-slots" style="margin-top:12px">${DATA.slots.map(slot).join('')}</div></div>
        <div class="card acc talents" style="--acc:var(--feu);padding:16px 18px"><div class="row"><div class="label">Talents ${hint("Chaque niveau te donne 1 point. À 25, 50 et 100 points dans une stat, tu débloques un talent. 200 points au niveau 200 : deux voies à 100, ou une à 100 et deux à 50. Tu peux redistribuer tes points (la première fois est gratuite).")}</div><div style="font-size:13px">${own ? (m.points ? `<b style="color:var(--L)">${m.points} point${m.points > 1 ? 's' : ''} à placer</b>` : '<span class="muted">1 point par niveau</span>') : ''}</div></div>
          <div class="tree">${TALENTS.map((t) => { const v = m.stats[t.k]; return `<div class="path" style="--c:${t.c}"><div class="ph"><span class="n">${t.n}</span><span class="v">${v}</span></div>
            <div class="pbase">${t.base}</div><div class="pbar"><i style="width:${v}%"></i></div>
            ${steps(t.k) ? `<div class="pbtns">${steps(t.k)}</div>` : ''}
            <div class="steps">${t.p.map(([lv, name, txt], i) => `<div class="pst ${v >= lv ? 'on' : 'off'}"><img src="img/medaille-${t.img}-${lv}.webp" alt="" loading="lazy"><div class="pt"><b>${name}<span>${lv}</span></b><small>${txt}</small></div></div>`).join('')}</div></div>`; }).join('')}</div>
          <div class="tfoot"><span class="muted">200 points au niveau 200 : deux voies à 100, ou une à 100 et deux à 50.</span>
          ${own && (m.stats.force + m.stats.precision + m.stats.fortune) ? `<span class="respec"><button type="button" class="lnk" id="respec">Redistribuer mes points</button><span class="muted">${m.respecCost ? `${m.respecCost} orbis` : 'gratuit'}</span></span>` : ''}</div></div>
        ${own ? `<div class="card acc" style="--acc:#6cbcff;padding:16px 18px"><div class="row"><div class="label">Pouvoirs du Passage</div><a href="#passage" class="muted" style="font-size:13px">Courir</a></div><div class="j" style="margin-top:14px"><div class="pv ici" id="mpv"></div></div></div>` : ''}
        <div class="card acc" style="--acc:var(--M);padding:16px 18px"><div class="row"><div class="label">Éclats d'Infini ${hint("6 pierres mythiques, chacune avec un pouvoir unique. Elles tombent très rarement sur un boss vaincu, et une est garantie au bout de 300 boss sans en avoir eu. Les 6 réunies forment le Cœur des Mondes.")}</div><div class="muted" style="font-size:12px">${m.eclats.length} / 6${m.eclats.length === 6 ? ' · Cœur des Mondes réuni' : ''}</div></div>
          ${m.eclats.length === 6 ? `<div style="text-align:center;margin-top:10px"><img src="img/objets/coeur_des_mondes.webp" alt="Le Cœur des Mondes" style="width:170px;height:170px;object-fit:contain"><div class="serif" style="font-size:16px">Le Cœur des Mondes</div></div>` : ''}
          <div class="gauntlet" style="margin-top:12px">${Object.entries(DATA.eclats).map(([k, e]) => { const on = m.eclats.includes(k); return `<div class="gem ${on ? '' : 'off'}" ${tipA(eclatTip(k, on))}><img src="${itemImg(k)}" alt=""><span style="color:${on ? e.color : 'var(--muted)'};font-weight:700">${on ? esc(e.name) : '???'}</span></div>`; }).join('')}</div></div>
        <div class="card acc" style="--acc:var(--R);padding:16px 18px"><div class="row"><div class="label">${own ? 'Ma collection' : 'Collection'} · ${m.items.length} objet${m.items.length > 1 ? 's' : ''}${own && DATA.rules.starSteps ? ` ${hint("Un objet qui tombe en double renforce le tien : il gagne des étoiles, 5 au maximum, et chaque étoile ajoute 5 % à son bonus. C'est automatique, et tu gardes les orbis du double.")}` : ''}</div><div style="font-size:12px">${counts.map(([r, n]) => `<span style="color:var(--${r})">${n} ${RPLUR[r]}${n > 1 ? 's' : ''}</span>`).join(' <span class="muted">·</span> ')}</div></div>
          <div class="inv" style="margin-top:12px">${byRarity(m.items).map((k) => { const it = DATA.items[k]; return `<div class="it" style="border-top-color:var(--${it.rarity})" ${tipA(itemTip(k, m))}><img class="ico" src="${itemImg(k)}" alt=""><b style="color:var(--${it.rarity})">${esc(it.name)}</b>${starRow(starOf(m, k).stars)}<span class="muted">${DATA.slotNames[it.slot]}</span></div>`; }).join('') || `<span class="muted" style="grid-column:1/-1">${own ? 'Bats un boss (au moins 10 attaques) pour ton premier objet.' : 'Aucun objet pour l\'instant.'}</span>`}</div></div>
      </div>`;
    return `<div class="sheet">${left}${right}</div>`;
  }

  // Choisir un objet : liste avec icône, nom couleur de rareté et bonus, du légendaire au commun
  let pickerEl = null;
  function closePicker() { pickerEl?.remove(); pickerEl = null; }
  function openPicker(btn, m) {
    const s = btn.dataset.pick; const cur = m.equip[s];
    if (pickerEl && pickerEl.dataset.slot === s) { closePicker(); return; }
    closePicker(); hideTip();
    const list = byRarity(m.items.filter((x) => DATA.items[x].slot === s));
    const d = document.createElement('div'); d.className = 'picker'; d.dataset.slot = s;
    d.innerHTML = `<div class="label" style="padding:4px 6px 8px">${DATA.slotNames[s]}</div>` + list.map((k) => { const it = DATA.items[k];
      return `<button type="button" class="pk ${k === cur ? 'on' : ''}" data-k="${k}"><img src="${itemImg(k)}" alt="" style="border-color:var(--${it.rarity})"><span><b style="color:var(--${it.rarity})">${esc(it.name)}</b><small>${RNAME[it.rarity]} · ${esc(bonusTxt(starB(it, starOf(m, k).stars)))}</small>${starRow(starOf(m, k).stars)}</span>${k === cur ? '<i>✓</i>' : ''}</button>`; }).join('')
      + (cur ? '<button type="button" class="pk off" data-k=""><span><b class="muted">Retirer l\'objet</b></span></button>' : '');
    document.body.appendChild(d); pickerEl = d;
    if (innerWidth > 600) {
      const r = btn.getBoundingClientRect(); const w = d.offsetWidth; const h = d.offsetHeight;
      d.style.left = Math.max(8, Math.min(r.left, innerWidth - w - 8)) + 'px';
      d.style.top = (r.bottom + 6 + h > innerHeight && r.top - 6 - h > 8 ? r.top - 6 - h : r.bottom + 6) + 'px';
    }
    d.addEventListener('click', async (e) => {
      const b = e.target.closest('[data-k]'); if (!b) return; closePicker();
      if ((b.dataset.k || null) === (cur || null)) return;
      try { await api('/api/me/equip', { method: 'POST', body: { slot: s, item: b.dataset.k || null } }); show(); } catch (err) { toast(err.message); }
    });
  }
  document.addEventListener('click', (e) => { if (pickerEl && !e.target.closest('.picker') && !e.target.closest('[data-pick]')) closePicker(); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') { closePicker(); hideTip(); } });
  window.addEventListener('resize', closePicker);

  // ---------------- fiche d'un autre héros ----------------
  async function viewHero(id) {
    const { hero } = await api('/api/hero/' + encodeURIComponent(id));
    app.innerHTML = sheetHtml(hero, false);
  }

  const sousMenu = (t) => `<div class="sous"><a href="#carnet" class="${t === 'carnet' ? 'on' : ''}">Créatures</a><a href="#butin" class="${t === 'butin' ? 'on' : ''}">Objets et Comptoir</a></div>`;
  // ---------------- carnet de chasse ----------------
  // Les 6 errants : une page à compléter, sans délai
  function errantsHtml(log, mine) {
    const E = Object.entries(DATA.bosses).filter(([, b]) => b.errant); if (!E.length) return '';
    const n = E.filter(([k]) => mine[k]?.wins).length;
    return `<div class="row" style="margin:30px 0 4px;align-items:baseline"><h2 style="margin:0;color:var(--L)">Les errants</h2><b>${n} / ${E.length}</b></div>
      <p class="soft" style="margin:0 0 16px">De petites créatures perdues entre deux mondes, qui passent entre deux vidéos. Bats-les toutes au moins une fois pour débloquer le titre « ${ME?.hero === 'fille' ? 'Amie' : 'Ami'} des Errants ». Prends ton temps : elles reviennent toujours.</p>
      <div class="errs">${E.map(([k, b]) => { const w = mine[k]?.wins || 0; const seen = log[k]?.seen; return `<div class="card err ${w ? 'ok' : ''}"><div class="pic"><img src="${bossImg(k)}" alt="${seen ? esc(b.name) : 'Errant inconnu'}" loading="lazy"></div><b class="serif">${seen ? esc(b.name) : '???'}</b><span class="muted">${w ? `Vaincu ${w} fois` : seen ? 'À vaincre' : 'Jamais croisé'}</span>${w ? `<span class="soft">« ${esc(b.tagline)} »</span>` : ''}</div>`; }).join('')}</div>`;
  }
  async function viewLog() {
    const { log, mine = {} } = await api('/api/hunt-log');
    app.innerHTML = `${sousMenu('carnet')}<div class="label" style="color:#e05a6d">Saison 1 · Les Monstres débarquent</div><h1 style="margin:6px 0 4px;color:var(--givre)">Carnet de chasse</h1>
      <p class="soft" style="margin:0 0 18px">Les faiblesses restent cachées jusqu'à ce que quelqu'un les découvre en combat. Son nom reste dans le carnet.</p>
      <div class="cards3">${Object.entries(DATA.bosses).filter(([k, b]) => !b.errant && log[k]?.seen).map(([k, b]) => {
        const l = log[k] || { seen: 0, beaten: 0, found: {} };
        const weak = b.phases.map((ph, i) => {
          if (ph.weak === 'rotate') return '<span class="chip unk">Change toutes les 10 min</span>';
          if (!ph.weak) return '<span class="chip unk">Aucune</span>';
          const f = l.found['p' + (i + 1)];
          return (b.phases.length > 1 ? `<span class="muted">Phase ${i + 1} :</span> ` : '') + (f ? `<span class="chip ${f.el}">${EL[f.el]}</span> <span class="muted">par ${esc(f.by)}</span>` : '<span class="chip unk">???</span>');
        }).join('<br>');
        return `<div class="card bcard"><div class="pic"><img src="${bossImg(k)}" alt="${esc(b.name)}" loading="lazy"></div><div class="txt">
          <div class="row"><span class="serif" style="font-size:20px">${esc(b.name)}</span>${b.final ? '<span class="chip" style="background:#c8283f;color:#fff">Boss final</span>' : ''}</div>
          <div class="muted">${esc(b.title)}</div><div style="font-style:italic;color:var(--L)">« ${esc(b.tagline)} »</div>${b.desc ? `<div class="soft">${esc(b.desc)}</div>` : ''}
          <div>Faiblesse : ${weak}</div><div class="muted">${l.seen ? `Apparu ${l.seen} fois · vaincu ${l.beaten} fois` : 'Jamais vu pour l\'instant'}</div>${ME ? `<div style="color:var(--givre)">${mine[k] ? `Toi : ${mine[k].fights} combat${mine[k].fights > 1 ? 's' : ''} · ${mine[k].wins} victoire${mine[k].wins > 1 ? 's' : ''} · meilleur ${fmt(mine[k].best)} dégâts` : 'Toi : jamais affronté'}</div>` : ''}</div></div>`;
      }).join('')}${(() => { const h = Object.entries(DATA.bosses).filter(([k, b]) => !b.errant && !log[k]?.seen).length; return h ? `<div class="card bcard"><div class="pic" style="display:flex;align-items:center;justify-content:center"><span class="serif" style="font-size:64px;color:var(--muted)">???</span></div><div class="txt"><span class="serif" style="font-size:20px">${h > 1 ? `${h} créatures inconnues` : 'Une créature inconnue'}</span><div class="soft">Personne ne les a encore croisées. Elles finiront bien par se montrer.</div></div></div>` : ''; })()}</div>${errantsHtml(log, mine)}`;
  }

  // ---------------- butin ----------------
  async function viewLoot() {
    const { feed } = await api('/api/feed');
    let shop = null;
    if (ME) { try { shop = await api('/api/shop'); } catch { shop = null; } }
    const sale = new Map((shop?.items || []).map((x) => [x.key, x]));
    const fought = new Set(shop?.fought || []);
    const price = (k, it) => {
      if (!shop) return '';
      const x = sale.get(k);
      if (x?.owned || (ME?.items || []).includes(k)) return '<span class="buy own">✓ Possédé</span>';
      if (x) return `<button class="buy" data-buy="${k}" ${shop.runes < x.price ? 'disabled' : ''}><span class="orbis" aria-hidden="true"></span> ${x.price}</button>`;
      if (it.rarity === 'L') return '<span class="buy no">Butin seulement</span>';
      return '';
    };
    const byBoss = {};
    for (const [k, it] of Object.entries(DATA.items)) (byBoss[it.boss] = byBoss[it.boss] || []).push([k, it]);
    const order = { C: 0, R: 1, E: 2, L: 3 };
    app.innerHTML = `${sousMenu('butin')}<h1 style="margin:0 0 4px;color:var(--L)">Le butin</h1><p class="soft" style="margin:0 0 14px">Ce que tu peux gagner sur les boss, et ce que tu peux t'offrir avec tes orbis.</p>
      ${shop ? `<div class="card shop-bar"><span class="merchant" role="img" aria-label="Le marchand du Comptoir, un raton laveur encapuchonné qui montre une pièce Orbis"></span><div class="shop-txt"><div class="shop-h"><span class="serif">Le Comptoir des Mondes ${hint("Tu gagnes des orbis à chaque boss (plus si tu tapes fort) et avec tes objets en double. Ils servent à acheter des objets ici, des titres et des cadres sur ta fiche, ou à redistribuer tes talents.")}</span><span class="shop-n"><b>${fmt(shop.runes)}</b> orbis</span></div><span class="muted">Les Orbis, la seule monnaie qui passe d'un monde à l'autre. Tu en gagnes à chaque boss (davantage si tu tapes fort, et avec certains talents) et quand un objet tombe en double. Ils achètent les communs, rares et épiques des boss que tu as déjà combattus ; les objets signature et les Éclats restent du butin. Les titres et cadres t'attendent sur <a href="#fiche">ta fiche</a>.</span></div></div><div id="shopmsg"></div>` : ''}
      <div class="loot-sec"><h2 style="color:var(--text)">Objets des boss</h2><p class="muted">Par boss : 3 communs, 2 rares, 1 épique et son objet signature, garanti à ta 30ᵉ participation contre lui (dès 10 attaques, victoire ou non).</p></div>
      ${Object.entries(byBoss).map(([bk, list]) => `<div class="loot-row"><div class="lname serif" style="display:flex;flex-direction:column;justify-content:center;font-size:16px">${esc(DATA.bosses[bk].name)}${shop && !fought.has(bk) && !DATA.bosses[bk].special ? '<small class="muted" style="font-family:var(--sans,inherit);font-size:11px;margin-top:4px">Combats-le pour débloquer ses objets au Comptoir</small>' : ''}</div>${list.sort((a, b) => order[a[1].rarity] - order[b[1].rarity]).map(([k, it]) => `<div class="it" style="border-top-color:var(--${it.rarity})" ${tipA(itemTip(k))}><img class="ico" src="${itemImg(k)}" alt="" loading="lazy"><b style="color:var(--${it.rarity})">${esc(it.name)}</b><span class="muted">${DATA.slotNames[it.slot]}</span>${price(k, it)}</div>`).join('')}</div>`).join('')}
      <div class="card" style="padding:16px 18px;margin-top:8px"><div class="row"><span class="serif" style="font-size:20px">Les Éclats d'Infini</span><span class="muted" style="font-size:12px">Mythiques · 0,25 % par boss battu (1 % sur Krakâlin) · un garanti toutes les 300 participations</span></div>
        <div class="gauntlet" style="margin-top:12px">${Object.entries(DATA.eclats).map(([k, e]) => `<div class="gem" ${tipA(eclatTip(k))}><img src="${itemImg(k)}" alt=""><b style="color:${e.color}">${esc(e.name)}</b><span class="muted" style="font-size:11px">${esc(e.effect)}</span></div>`).join('')}</div></div>
      <div class="card" style="padding:16px 18px;margin-top:18px"><div class="label" style="color:var(--E)">Derniers butins rares</div><ul class="feed" style="padding-left:18px;margin:10px 0 0">${feed.map((f) => { const d = DATA.items[f.item_key] || DATA.eclats[f.item_key]; const r = DATA.items[f.item_key]?.rarity || 'M'; return `<li><b>${esc(f.pseudo)}</b> a obtenu <span style="color:var(--${r});font-weight:700">${esc(d?.name)}</span> <span class="muted">sur ${esc(DATA.bosses[f.boss_kind]?.name)}</span></li>`; }).join('') || '<li class="muted">Rien encore : à toi de jouer.</li>'}</ul></div>`;
    app.querySelectorAll('[data-buy]').forEach((b) => b.addEventListener('click', async () => {
      const k = b.dataset.buy; const it = DATA.items[k];
      if (!confirm(`Acheter ${it.name} pour ${sale.get(k).price} orbis ?`)) return;
      b.disabled = true;
      try { await api('/api/shop', { method: 'POST', body: { key: k } }); await loadMe(); toast(`${it.name} rejoint ta collection.`); await viewLoot(); }
      catch (e) { $('#shopmsg').innerHTML = `<div class="msg err">${esc(e.message)}</div>`; b.disabled = false; }
    }));
  }

  // ---------------- classement ----------------
  async function viewTop() {
    const { players } = await api('/api/leaderboard');
    const meId = ME?.id;
    app.innerHTML = `<a class="retour" href="#combat">Retour au combat</a><h1 style="margin:0 0 4px;color:var(--feu)">Classement des héros</h1><p class="soft" style="margin:0 0 14px">Clique sur un héros pour voir sa fiche : équipement, collection, Éclats et exploits.</p>
      <div class="card lb">${players.length ? `<div class="lb-row lb-head muted"><span>#</span><span></span><span>Héros</span><span>Niveau</span><span>Puissance</span><span class="lb-b">Boss</span></div>` + players.map((p, i) => `<a class="lb-row ${p.id === meId ? 'me' : ''}" href="#heros/${encodeURIComponent(p.id)}">
        <span class="lb-n" style="${i < 3 ? `color:${['var(--L)', '#c9ced6', '#c98a55'][i]}` : ''}">${i + 1}</span>
        <span class="av t${p.tier}${frameCls(p.frame)}" style="${frameRing(p.frame)}"><i style="background-image:url(${heroImg(p.hero, p.tier)})"></i></span>
        <span class="lb-p"><span><b>${esc(p.pseudo)}</b>${p.supporter ? ' <span style="color:#b58cff" title="Soutien">♥</span>' : ''}${p.eclats === 6 ? ` <span style="color:var(--L);font-size:12px">· ${p.hero === 'fille' ? 'Maîtresse' : 'Maître'} des Mondes</span>` : ''}</span><small class="muted">${p.title ? `<span class="cos-title sm">${esc(p.title)}</span> · ` : ''}${esc(p.tierName)}${p.eclats && p.eclats < 6 ? ` · <span style="color:var(--M)">${p.eclats} Éclat${p.eclats > 1 ? 's' : ''}</span>` : ''}</small></span>
        <span>${p.level}</span><span style="color:var(--L);font-weight:700">${fmt(p.power)}</span><span class="lb-b muted">${p.bosses_done}</span></a>`).join('') : '<div class="muted" style="padding:16px">Personne encore.</div>'}</div>`;
  }

  show();
  // images du Passage chargées en avance, une fois la page au calme (sauf en économie de données)
  if (!navigator.connection?.saveData) window.addEventListener('load', () => setTimeout(() => window.Passage?.pret(tenueMoi()), 3500));
})();
