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

  // liens réseaux
  if (CFG.YOUTUBE_URL) $('#lnk-yt').href = CFG.YOUTUBE_URL; else $('#lnk-yt').classList.add('hidden');
  if (CFG.TWITCH_URL) { $('#lnk-tw').href = CFG.TWITCH_URL; $('#lnk-tw').classList.remove('hidden'); }

  async function api(path, opts = {}) {
    const headers = { 'Content-Type': 'application/json' };
    if (token) headers.Authorization = 'Bearer ' + token;
    const r = await fetch(API + path, { method: opts.method || 'GET', headers, body: opts.body ? JSON.stringify(opts.body) : undefined });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) { const e = new Error(j.error || 'Erreur réseau'); e.status = r.status; throw e; }
    return j;
  }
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
  const bonusTxt = (b) => Object.entries(b).filter(([, v]) => v > 0).map(([k, v]) => ({ dmg: `+${v} % dégâts`, feu: `+${v} % Feu`, givre: `+${v} % Givre`, foudre: `+${v} % Foudre`, crit: `+${v} % critique`, loot: `+${v} % butin`, weak: `+${v} % sur la faiblesse`, free: `${v} % attaque gratuite` }[k])).join(', ') || 'Aucun bonus pour l\'instant';
  const byRarity = (keys) => [...keys].sort((a, b) => RORD[DATA.items[a].rarity] - RORD[DATA.items[b].rarity] || DATA.items[a].name.localeCompare(DATA.items[b].name, 'fr'));
  const tipA = (html) => `data-tip="${esc(html)}"`;
  const itemTip = (k) => { const it = DATA.items[k]; return `<b style="color:var(--${it.rarity})">${esc(it.name)}</b><div class="muted">${RNAME[it.rarity]} · ${DATA.slotNames[it.slot]}</div><div>${esc(bonusTxt(it.bonus))}</div><div class="muted">Butin de ${esc(DATA.bosses[it.boss]?.name)}</div>`; };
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
  window.addEventListener('scroll', hideTip, { passive: true });

  async function loadMe() {
    if (!token) { ME = null; return null; }
    try { ME = (await api('/api/me')).me; } catch (e) { if (e.status === 401) { token = null; store.del('guilde_token'); } ME = null; }
    paintAcct();
    return ME;
  }
  async function ensurePlayer() {
    if (token && ME) return ME;
    const pseudo = 'Aventurier ' + Math.floor(1000 + Math.random() * 9000);
    const r = await api('/api/player', { method: 'POST', body: { pseudo, hero: 'garcon' } });
    token = r.token; store.set('guilde_token', token); ME = r.me; justCreated = true;
    paintAcct();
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
  const dShort = (t) => new Date(t).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' });
  const SUP_PILL = '<span class="sup-pill">♥ Soutien · +25 % d\'XP</span>';
  function supportBlock(m) {
    const S = m.support || {}; const L = m.linked || {};
    const ok = (t) => `<span class="sup-ok">✓ ${t}</span>`;
    return `<details class="acc-sec"${isSup(m) ? '' : ''}><summary><span>Soutien</span>${isSup(m) ? '<span class="sup-pill">♥ +25 % d\'XP</span>' : '<span class="muted" style="font-size:12px">+25 % d\'XP pour les soutiens</span>'}</summary>
      <div class="acc-body">
        <p class="muted" style="margin:0;font-size:12px">${isSup(m) ? 'Merci de soutenir la chaîne ! Ton bonus et ton badge sont actifs.' : 'Membre YouTube, abonné Twitch ou un don : même bonus, +25 % d\'XP et le badge ♥.'}</p>
        <div class="sup-line"><b>Membre YouTube</b>${S.youtube ? ok(`jusqu'au ${dShort(S.youtube)}`) : '<span style="display:flex;gap:6px"><input id="mcode" placeholder="Code" style="width:96px;text-transform:uppercase"><button class="btn small" id="mcb">OK</button></span>'}</div>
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
    const b = $('#acct'); if (!b) return;
    if (!ME) { b.className = 'acct guest'; b.innerHTML = '<span>Se connecter</span>'; return; }
    b.className = 'acct';
    b.innerHTML = `<span class="av-s${frameCls(ME.frame)}" style="${avBg(ME.hero, ME.tier)}"><span class="dot ${isSaved(ME) ? '' : 'warn'}"></span></span><span class="nm">${esc(ME.pseudo)}<small>Niv ${ME.level} · ${isSup(ME) ? '<b style="color:#c9a8ff">♥ +25 % XP</b>' : isSaved(ME) ? 'sauvegardé' : 'non sauvegardé'}</small></span><span class="acct-orb" title="Tes orbis"><span class="orbis" aria-hidden="true"></span><b id="orbn">${fmt(ME.runes || 0)}</b></span>`;
    b.title = (isSaved(ME) ? 'Mon compte' : 'Mon compte : héros pas encore sauvegardé') + (isSup(ME) ? ' · bonus Soutien actif (+25 % d\'XP)' : '');
    b.classList.toggle('sup', isSup(ME));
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
      <div class="acc-foot"><button class="lnk" id="shc">Code de récupération</button><button class="lnk" id="logout">Se déconnecter</button></div><div id="rcv"></div>
      <div class="muted" style="font-size:11.5px"><a href="vie-privee.html">Vie privée</a> · <a href="#" id="del">Supprimer mon héros</a></div>`;
    mountAuth(true);
    $('#gofiche').addEventListener('click', () => openAcct(false));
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
  document.addEventListener('click', (e) => { const pop = $('#acctpop'); if (!pop.hidden && !e.target.closest('.acct-wrap')) openAcct(false); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !$('#acctpop').hidden) openAcct(false); });

  // ---------------- onglets ----------------
  let stopTab = null;
  async function show() {
    const tab = (location.hash || '#combat').slice(1);
    const heroId = tab.startsWith('heros/') ? decodeURIComponent(tab.slice(6)) : null;
    document.querySelectorAll('[data-tab]').forEach((a) => a.classList.toggle('on', a.dataset.tab === (heroId ? 'classement' : tab)));
    hideTip(); closePicker();
    if (stopTab) { stopTab(); stopTab = null; }
    try {
      if (!DATA) DATA = await api('/api/data');
      await loadMe();
      if (heroId) await viewHero(heroId);
      else if (tab === 'fiche') await viewSheet();
      else if (tab === 'carnet') await viewLog();
      else if (tab === 'butin') await viewLoot();
      else if (tab === 'classement') await viewTop();
      else await viewFight();
      paintVidStrip(!heroId && ['fiche', 'carnet', 'butin', 'classement'].includes(tab));
    } catch (e) {
      app.innerHTML = `<div class="msg err">Impossible de joindre le serveur du jeu (${esc(e.message)}). Réessaie dans un instant.</div>`;
    }
    window.scrollTo(0, 0);
  }
  window.addEventListener('hashchange', show);
  // petit bandeau « dernière vidéo » en bas des autres onglets (la grande carte est sur Boss du moment)
  let LATEST = null;
  // Compteur d'orbis de la pastille : il monte quand le boss tombe
  function orbCount(from, to, gain) {
    const n = $('#orbn'); const box = n?.closest('.acct-orb'); if (!n) return;
    const t0 = performance.now(); const dur = 1100;
    const step = (t) => { const k = Math.min(1, (t - t0) / dur); n.textContent = fmt(Math.round(from + (to - from) * (1 - Math.pow(1 - k, 3)))); if (k < 1) requestAnimationFrame(step); };
    requestAnimationFrame(step);
    box.classList.remove('pop'); void box.offsetWidth; box.classList.add('pop');
    const f = document.createElement('span'); f.className = 'orb-gain'; f.textContent = `+${fmt(gain)}`; box.appendChild(f); setTimeout(() => f.remove(), 1600);
  }
  // Aide discrète : 3 bulles au tout premier combat, puis plus jamais
  const COACH = [
    'Choisis un élément : <b>Feu</b>, <b>Givre</b> ou <b>Foudre</b>. Tu peux maintenir le bouton pour enchaîner.',
    'Trouve la <b>faiblesse</b> du boss : le bon élément fait <b>×3</b>. Attention, certains éléments le soignent.',
    'Fais au moins <b>10 attaques</b> : si le boss tombe, tu gagnes de l\'XP, des orbis et un objet.',
  ];
  let coachStep = 0;
  const coachHtml = () => `<div class="coach" id="coach"><span class="coach-n">${coachStep + 1}/${COACH.length}</span><span class="coach-t">${COACH[coachStep]}</span><button type="button" class="coach-next" id="coachnext">${coachStep < COACH.length - 1 ? 'Suivant' : 'Compris'}</button><button type="button" class="coach-x" id="coachx" aria-label="Fermer l'aide">×</button></div>`;
  document.addEventListener('click', (e) => {
    if (e.target.closest('#orblooks')) { e.preventDefault(); const b = $('#lkmore'); if (b) b.click(); else $('#looks')?.scrollIntoView({ behavior: 'smooth', block: 'center' }); return; }
    if (e.target.closest('#coachx')) { store.set('pm_help_combat', '1'); $('#coach')?.remove(); }
    else if (e.target.closest('#coachnext')) { if (coachStep < COACH.length - 1) { coachStep += 1; const c = $('#coach'); if (c) c.outerHTML = coachHtml(); } else { store.set('pm_help_combat', '1'); $('#coach')?.remove(); } }
  });
  const hint = (txt) => `<span class="hint" ${tipA(txt)} tabindex="0" role="button" aria-label="Aide">?</span>`;
  async function paintVidStrip(on) {
    let el = $('#vidstrip');
    if (!on) { el?.remove(); return; }
    try { if (!LATEST) LATEST = (await api('/api/boss')).latestVideo || false; } catch { LATEST = false; }
    if (!LATEST) return;
    if (!el) { el = document.createElement('div'); el.id = 'vidstrip'; app.after(el); }
    const v = LATEST;
    el.innerHTML = `<a class="vstrip" href="https://www.youtube.com/watch?v=${encodeURIComponent(v.id)}" target="_blank" rel="noopener"><img src="https://i.ytimg.com/vi/${encodeURIComponent(v.id)}/mqdefault.jpg" alt="" loading="lazy"><span><small>Dernière vidéo</small><b>${esc(v.title)}</b></span><em>Regarder ▸</em></a>`;
  }

  // ---------------- combat ----------------
  async function viewFight() {
    let state = await api('/api/boss');
    let queue = []; let sending = false; let lastClick = 0; let lastReward = null;
    let hold = null; const stopHold = () => { clearInterval(hold); hold = null; };
    ['pointerup', 'pointercancel', 'blur'].forEach((ev) => window.addEventListener(ev, stopHold));
    const render = () => {
      const b = state.boss;
      if (!b) { app.innerHTML = `<div class="card" style="padding:28px"><h2 style="margin:0 0 8px">Aucun boss pour l'instant</h2><p class="soft">${nextBoss()}</p>${state.latestVideo ? `<a class="vid" href="https://www.youtube.com/watch?v=${encodeURIComponent(state.latestVideo.id)}" target="_blank" rel="noopener" style="max-width:360px;margin-top:14px"><img src="https://i.ytimg.com/vi/${encodeURIComponent(state.latestVideo.id)}/mqdefault.jpg" alt=""><b>${esc(state.latestVideo.title)}</b></a>` : ''}</div>`; return; }
      const alive = b.status === 'active';
      const pct = Math.max(0, (b.hp / b.hpMax) * 100);
      const weak = b.noWeak ? '<span class="chip unk">Aucune</span> <span class="muted">tous les éléments se valent</span>' : b.weakness ? `<span class="chip ${b.weakness.el}">${EL[b.weakness.el]}</span> <span class="muted">${b.weakness.viaEsprit ? 'vue grâce à ton Éclat de l\'Esprit' : 'découverte par ' + esc(b.weakness.by)}</span>` : '<span class="chip unk">???</span> <span class="muted">à découvrir : essaie les trois éléments</span>';
      const rot = alive && b.rotationEndsAt && !b.noWeak; // Chatastrophe : faiblesse qui change toutes les 10 min
      const rotLeft = rot ? Math.max(1, Math.ceil((b.rotationEndsAt - Date.now()) / 60000)) : 0;
      const weakRow = weak + (rot ? ` <span class="muted">· change dans ${rotLeft} min</span>` : '');
      const aura = rot && b.weakness ? ` style="filter:drop-shadow(0 0 14px var(--${b.weakness.el})) drop-shadow(0 0 4px var(--${b.weakness.el}))"` : '';
      const mechanic = rot ? 'Toutes les 10 min, elle change d\'humeur et de faiblesse. Dès que quelqu\'un la trouve, elle s\'entoure de la couleur de l\'élément.' : b.mechanic;
      const mine = state.mine || { attacks: 0, damage: 0 };
      const ends = alive ? timeLeft(b.endsAt) : b.status === 'dead' ? 'Vaincu !' : 'Il s\'est enfui…';
      const newsOrbis = !store.get('pm_news_orbis') ? `<div class="news" id="news" data-k="pm_news_orbis"><span class="orbis big" aria-hidden="true"></span><div><b>Nouveau : les Orbis !</b> <span class="soft">Gagne-les en combattant (à chaque boss) et dépense-les en objets au <a href="#butin">Comptoir des Mondes</a>, ou en titres et cadres sur ta fiche.</span></div><button class="news-x" id="newsx" aria-label="Fermer">×</button></div>` : '';
      const news = !ME || ME.recap ? '' : !store.get('pm_news_talents') ? `<div class="news" id="news" data-k="pm_news_talents"><img class="news-ico" src="img/medaille-force-100.webp" alt=""><div><b>Nouveau : les talents !</b> <span class="soft">À 25, 50 et 100 points dans une stat, tu débloques un talent : Champion, Coup de chance, Main heureuse… Choisis tes deux voies sur <a href="#fiche">ta fiche</a>. Redistribution gratuite offerte à tous.</span></div><button class="news-x" id="newsx" aria-label="Fermer">×</button></div>` : newsOrbis;
      app.innerHTML = `${recapHtml()}${news}
      <div class="fight">
        <section class="card boss-card" aria-label="Boss du moment">
          <div class="stage ${b.phase === 2 ? 'p2' : ''} ${alive ? '' : 'dead'} ${b.diving ? 'diving' : ''} ${b.special ? 'special' : ''}" id="stage">
            <img src="${bossImg(b.kind)}" alt="${esc(b.name)}"${aura}>
            <div class="flash" id="flash"></div>
            ${b.rage ? '<div class="banner" style="color:#ff8a5c">Roulade de rage : coups ×2 !</div>' : ''}
            ${b.diving ? '<div class="banner" style="color:#6cb8ff">Il a plongé… il remonte dans un instant</div>' : ''}
            ${b.big ? `<div class="banner" style="top:auto;bottom:14px">Coup de l'Éclat de la Puissance : ${esc(b.big.pseudo)} · ${fmt(b.big.dmg)}</div>` : ''}
          </div>
          <div class="boss-info">
            ${b.video ? `<div class="muted" style="font-size:13px">Réveillé par la vidéo <a href="${esc(b.video.url)}" target="_blank" rel="noopener" style="color:var(--text);font-weight:600">« ${esc(b.video.title)} »</a></div>` : ''}
            <div class="row"><div><div class="serif" style="font-size:28px">${esc(b.name)}</div><div class="soft" style="font-size:14px">${esc(b.title)}${b.phases > 1 ? ` · phase ${b.phase}/2` : ''}</div>${b.special ? '<div style="color:var(--L);font-size:13px;font-weight:700;margin-top:4px">✦ Boss spécial · XP doublée · un butin en plus</div>' : ''}${b.errant ? '<div class="soft" style="font-size:13px;margin-top:4px">Boss errant : plus petit, il rapporte moitié moins d\'XP et d\'orbis. Il part si une nouvelle vidéo sort.</div>' : ''}${b.wounded ? '<div style="color:#ff8a8a;font-size:13px;font-weight:700;margin-top:4px">✚ Revient blessé : il s\'est enfui la dernière fois, il a 25 % de PV en moins</div>' : ''}${state.event ? `<div style="color:var(--givre);font-size:13px;font-weight:700;margin-top:4px">✦ ${esc(state.event.label)} · XP ×${Number(state.event.mult) || 2} jusqu'au ${new Date(state.event.until).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })}</div>` : ''}</div>
              <div style="text-align:right;font-size:13px" class="muted">${ends}<br>${fmt(b.participants)} joueur${b.participants > 1 ? 's' : ''}</div></div>
            <div class="bar"><div style="width:${pct}%"></div></div>
            <div class="row" style="font-size:12px"><span class="muted">${fmt(b.hp)} / ${fmt(b.hpMax)} PV</span>${alive || b.weakness || b.noWeak ? `<span>Faiblesse : ${weakRow}</span>` : ''}</div>
            ${b.guardHp > 0 ? `<div class="label" style="color:var(--givre)">Gardes à abattre d'abord : ${fmt(b.guardHp)} PV</div>` : ''}
            ${alive && !store.get('pm_help_combat') && !mine.attacks ? coachHtml() : ''}
            ${alive && mine.attacks && !store.get('pm_help_combat') ? (store.set('pm_help_combat', '1'), '') : ''}
            ${alive ? `<div class="attacks">${['feu', 'givre', 'foudre'].map((e, i) => `<button class="atk ${e}" data-el="${e}" type="button">${EL[e]}<kbd>${i + 1}</kbd><span class="cd"></span></button>`).join('')}</div>
            <div class="row" style="font-size:13px"><span class="muted">Tes attaques comptées : <b style="color:var(--text)">${mine.attacks}</b> / ${DATA.rules.attackCap} · dégâts : ${fmt(mine.damage)}</span>${b.heals ? `<span style="color:#5be38a">Attention : ${EL[b.heals]} le soigne</span>` : ''}</div>`
            : `${b.story ? `<div class="msg"><div class="label" style="color:var(--L);margin-bottom:6px">La chronique du combat</div><span style="line-height:1.5">${esc(b.story)}</span><br><button class="btn small" id="shstory" type="button" style="margin-top:10px">Copier</button></div>` : ''}<div class="msg">${b.status === 'dead' ? 'Le boss est tombé ! L\'XP et le butin arrivent sur ta fiche en quelques instants.' : b.errant ? 'Le boss errant est reparti. Tu gardes l\'XP de participation.' : 'Le boss s\'est enfui. Tu gardes l\'XP de participation, ton effort compte pour son objet garanti, et il reviendra blessé.'}</div>`}
            ${alive ? goal(mine, b) : ''}
            ${!ME && alive ? '<div class="muted" style="font-size:13px">Pas encore de héros ? Attaque quand même : il est créé à ta première attaque, tu le personnaliseras après.</div>' : ''}
            <div class="muted" style="font-size:13px">${alive ? esc(mechanic) : nextBoss()}</div>
            <div id="rew"></div>
          </div>
        </section>
        <aside class="side">
          <div class="card"><div class="label" style="color:var(--L)">${alive && b.participants < 4 && (b.top || []).length ? 'Les pionniers du combat' : 'Top des dégâts'}</div>
            ${(b.top || []).length ? `<ol class="top">${b.top.slice(0, 5).map((p) => `<li>${esc(p.pseudo)}${alive && p.first && b.participants < 4 ? ' <small class="muted">premier combat</small>' : ''} <span>${fmt(p.damage)}</span></li>`).join('')}</ol>` : `<p class="soft" style="font-size:14px;margin:8px 0 0">${alive ? 'Qui osera porter la première attaque ?' : 'Personne n\'a combattu ce boss.'}</p>`}
            ${b.finder ? `<p class="soft" style="font-size:13px;margin:10px 0 0">💡 <b>${esc(b.finder)}</b> a trouvé une faiblesse</p>` : ''}
            ${alive && (b.log || []).length ? `<div class="label" style="margin-top:14px">Derniers renforts</div>${b.log.slice(0, 3).map((p) => `<p class="soft" style="font-size:13px;margin:6px 0 0"><b>${esc(p.pseudo)}</b>${p.first ? ', premier combat' : ''}${p.at ? ` <span class="muted">· ${ago(p.at)}</span>` : ''}</p>`).join('')}` : ''}</div>
          ${state.latestVideo ? `<div class="card"><div class="label" style="color:#ff4d5e">Dernière vidéo</div>
            <a class="vid" href="https://www.youtube.com/watch?v=${encodeURIComponent(state.latestVideo.id)}" target="_blank" rel="noopener" style="margin-top:10px"><img src="https://i.ytimg.com/vi/${encodeURIComponent(state.latestVideo.id)}/mqdefault.jpg" alt="" loading="lazy"><b>${esc(state.latestVideo.title)}</b></a>
            ${state.note ? `<p class="soft" style="font-size:13px;line-height:1.5;margin:10px 0 0">« ${esc(state.note)} » <span class="muted">Mezusky</span></p>` : ''}
            <div style="display:flex;gap:8px;margin-top:10px">${CFG.YOUTUBE_URL ? `<a class="btn small" href="${esc(CFG.YOUTUBE_URL)}" target="_blank" rel="noopener" style="text-decoration:none">YouTube</a>` : ''}${CFG.TWITCH_URL ? `<a class="btn small" href="${esc(CFG.TWITCH_URL)}" target="_blank" rel="noopener" style="text-decoration:none">Twitch</a>` : ''}</div></div>` : ''}
          <div class="card"><div class="label" style="color:var(--givre)">Comment ça marche</div>
            <p class="soft" style="font-size:13px;line-height:1.5;margin:8px 0 0">Choisis un élément et tape. La bonne faiblesse fait <b>×3</b>. Maintiens le bouton pour enchaîner (une attaque par seconde), ${DATA.rules.attackCap} attaques par boss. Le boss grossit à chaque nouveau joueur : c'est un combat de toute la communauté. Quand il tombe, chacun gagne de l'XP et un tirage de butin (dès ${DATA.rules.minAttacksForLoot} attaques). S'il s'enfuit, tu gardes ton XP et il revient blessé la fois suivante.</p>
            <p class="soft" style="font-size:13px;line-height:1.5;margin:8px 0 0">Sur le live Twitch, des boss surgissent aussi : tape <b>!feu</b>, <b>!givre</b> ou <b>!foudre</b> dans le chat.</p></div>
        </aside>
      </div>`;
      // clic = une attaque ; bouton maintenu = une attaque par seconde
      // (le relâchement est écouté sur toute la page : la carte est redessinée pendant qu'on maintient, le bouton d'origine n'existe plus)
      app.querySelectorAll('.atk').forEach((btn) => {
        btn.addEventListener('pointerdown', (e) => { e.preventDefault(); if (e.button) return; attack(btn.dataset.el); stopHold(); hold = setInterval(() => attack(btn.dataset.el), 1000); });
        btn.addEventListener('pointerleave', () => { if (btn.isConnected) stopHold(); });
        btn.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); attack(btn.dataset.el); } });
      });
      if (justCreated) { justCreated = false; $('#rew').innerHTML = `<div class="msg">Ton héros <b>${esc(ME.pseudo)}</b> est né ! Personnalise-le (pseudo, garçon ou fille) dans <a href="#fiche">Ma fiche</a>.</div>`; }
    };
    // Quand revenir : compte à rebours du prochain boss (ou, sans information, la prochaine vidéo)
    const nextBoss = () => {
      if (!state.nextAt) return 'Prochain boss : il arrive avec la prochaine vidéo de la chaîne.';
      const min = Math.max(0, Math.round((state.nextAt - Date.now()) / 60000));
      const when = min < 2 ? 'dans un instant' : `dans <b style="color:var(--text)">${min >= 60 ? `${Math.floor(min / 60)} h ${String(min % 60).padStart(2, '0')}` : `${min} min`}</b> au plus tard`;
      return `Prochain boss ${when}. Plus tôt si une nouvelle vidéo sort.`;
    };
    // Le prochain but du joueur, une fois ses attaques faites
    const goal = (mine, b) => {
      if (!ME || mine.attacks < DATA.rules.attackCap) return '';
      const need = ME.xpNext ? Math.max(0, ME.xpNext - ME.xp) : 0;
      return `<div class="msg"><b>Tes ${DATA.rules.attackCap} attaques sont faites, bien joué !</b><br>${need ? `Il te manque <b>${fmt(need)} XP</b> pour le niveau ${ME.level + 1}. ` : ''}L'XP${b.status === 'active' ? ' et le butin tombent' : ' tombe'} à la fin du combat : plus on est nombreux à taper, plus vite il tombe.${b.status === 'active' ? '<br><button class="btn small" id="shfight" type="button" style="margin-top:10px">Appeler du renfort</button>' : ''}</div>`;
    };
    const ago = (t) => { const m = Math.round((Date.now() - t) / 60000); return m < 1 ? 'à l\'instant' : m < 60 ? `il y a ${m} min` : `il y a ${Math.round(m / 60)} h`; };
    const timeLeft = (t) => { const ms = t - Date.now(); if (ms <= 0) return 'Se termine…'; const h = Math.floor(ms / 3600000); const m = Math.floor((ms % 3600000) / 60000); return `Disparaît dans <b style="color:var(--text)">${h} h ${m} min</b>`; };

    async function attack(el) {
      const t = Date.now();
      if (t - lastClick < 1000) return; // une attaque par seconde
      lastClick = t;
      app.querySelectorAll('.atk .cd').forEach((c) => { c.style.transition = 'none'; c.style.width = '100%'; requestAnimationFrame(() => { c.style.transition = 'width 1s linear'; c.style.width = '0'; }); });
      const stage = $('#stage'); if (stage) { stage.classList.remove('hit'); void stage.offsetWidth; stage.classList.add('hit'); }
      const f = $('#flash'); if (f) { f.style.background = `var(--${el})`; f.classList.remove('on'); void f.offsetWidth; f.classList.add('on'); }
      queue.push(el);
      if (!ME) { try { await ensurePlayer(); } catch (e) { $('#rew').innerHTML = `<div class="msg err">${esc(e.message)}</div>`; } }
    }
    async function flush() {
      if (sending || !queue.length || !token) return;
      sending = true; const list = queue.splice(0, 30);
      try {
        const r = await api('/api/attack', { method: 'POST', body: { attacks: list, bossId: state.boss?.id } });
        if (r.late) { $('#rew').innerHTML = `<div class="msg">Éclat du Temps : participation tardive, +${r.xp} XP.</div>`; sending = false; return; }
        state = { ...state, boss: r.boss, mine: r.mine };
        render();
        showNumbers(r.results || []);
        if (r.results?.some((x) => x.luck)) toast('Coup de chance : un butin de plus t\'attend si le boss tombe !');
        if (r.reward) lastReward = { ...r.reward, bossId: r.boss.id, kind: r.boss.kind, arena: 'site', outcome: r.outcome, at: Date.now(), damage: r.mine?.damage || 0, attacks: r.mine?.attacks || 0 };
        if (r.outcome) fetchRecap();
        if (r.results?.some((x) => x.discovered)) toast(`Tu as découvert la faiblesse : ${EL[r.results.find((x) => x.discovered).el]} !`);
      } catch (e) { $('#rew') && ($('#rew').innerHTML = `<div class="msg err">${esc(e.message)}</div>`); }
      sending = false;
    }
    function showNumbers(res) {
      const stage = $('#stage'); if (!stage) return;
      res.forEach((x, i) => setTimeout(() => {
        const n = document.createElement('div');
        n.className = 'num' + (x.crit ? ' crit' : '') + (x.weak ? ' weak' : '') + (x.heal !== undefined ? ' heal' : '');
        n.style.left = (25 + Math.random() * 50) + '%'; n.style.top = (30 + Math.random() * 30) + '%';
        n.style.color = x.heal !== undefined ? '' : (x.weak ? '#fff' : `var(--${x.el})`);
        n.textContent = x.dive ? 'plouf' : x.heal !== undefined ? `+${x.heal} PV` : (x.crit ? 'CRIT ' : '') + x.dmg + (x.weak ? ' ×3' : '');
        stage.appendChild(n); setTimeout(() => n.remove(), 1200);
      }, i * 120));
    }
    // Récap de fin de combat : reste affiché tant que le joueur ne l'a pas fermé, même s'il n'était pas là à la fin
    const recapHtml = () => {
      const rw = ME && ME.recap; if (!rw || Date.now() - rw.at > 14 * 86400000) return '';
      const win = rw.outcome === 'dead'; const name = DATA.bosses[rw.kind]?.name || 'Le boss';
      const items = (rw.loot || []).map((l) => {
        const d = DATA.items[l.key] || DATA.eclats[l.key];
        return `<div class="it" style="border-top-color:var(--${l.eclat ? 'M' : DATA.items[l.key].rarity})"><img class="ico" src="${itemImg(l.key)}" alt=""><b>${esc(d.name)}</b>${l.duplicate ? `<span class="muted">déjà obtenu · +${l.runes ?? 0} orbis</span>` : `<span class="muted">${l.eclat ? RNAME.M : RNAME[DATA.items[l.key].rarity]}</span>`}</div>`;
      }).join('');
      const stat = (v, l) => `<div class="rc-s"><b>${v}</b><span>${l}</span></div>`;
      return `<div class="recap" id="recap" style="margin-bottom:16px;position:relative;padding-right:44px"><div class="rc-h"><span class="serif">${win ? 'Victoire !' : 'Il s\'est enfui…'}</span><span class="muted">${esc(name)}${win ? ' est tombé' : ', mais ton combat compte'}${rw.arena === 'twitch' ? ' pendant le live' : ''}</span><button class="news-x" id="rcx" style="position:absolute;top:10px;right:10px" aria-label="Fermer">×</button></div>
        <div style="display:flex;flex-wrap:wrap;gap:12px 32px"><div style="display:flex;flex-direction:column;gap:8px"><div class="rc-l">Ton combat</div>
        <div class="rc-row">${stat(fmt(rw.damage), 'dégâts')}${stat(rw.attacks, 'attaques')}${rw.crits ? stat(rw.crits, rw.crits > 1 ? 'critiques' : 'critique') : ''}${rw.champion ? stat('👑', 'Champion') : ''}</div>
        </div><div style="display:flex;flex-direction:column;gap:8px"><div class="rc-l">Tes gains</div>
        <div class="rc-row">${stat(`+${fmt(rw.xp)}`, 'XP')}${rw.runes ? stat(`<span class="orbis" aria-hidden="true"></span> +${rw.runes}`, 'orbis') : ''}${rw.levels ? stat(`+${rw.levels}`, rw.levels > 1 ? 'niveaux' : 'niveau') : ''}</div>
        </div><div style="display:flex;flex-direction:column;gap:8px">${items ? `<div class="rc-l">Ton butin</div><div class="inv">${items}</div>` : win ? '<div class="muted" style="font-size:13px">Pas de butin cette fois (il faut 10 attaques).</div>' : ''}</div></div>
        <div style="display:flex;gap:8px;flex-wrap:wrap"><a class="btn small" href="#butin" style="text-decoration:none">Dépenser mes orbis</a>${win ? '<button class="btn small" id="shwin" type="button">Partager</button>' : ''}</div></div>`;
    };
    const closeRecap = () => { if (ME) ME.recap = null; $('#recap')?.remove(); api('/api/me/recap', { method: 'POST' }).catch(() => { /* on le reproposera */ }); };
    // Partage : un petit texte à coller partout, sans dévoiler la faiblesse du boss
    const SITE = 'https://mezusky.github.io/passe-mondes/';
    const share = async (text) => {
      try { if (navigator.share && matchMedia('(pointer: coarse)').matches) { await navigator.share({ text }); return; } } catch (e) { if (e.name === 'AbortError') return; }
      try { await navigator.clipboard.writeText(text); toast('Copié ! Colle-le où tu veux.'); } catch { toast('Copie impossible sur ce navigateur.'); }
    };
    const shareFight = () => {
      const b = state.boss; const left = Math.max(1, Math.ceil((b.hp / b.hpMax) * 100)); const n = Math.max(1, Math.round(left / 10));
      share(`⚔️ Passe-Mondes : ${fmt(state.mine?.damage || 0)} dégâts sur ${b.name} !\n${'🟥'.repeat(n)}${'⬛'.repeat(10 - n)} il lui reste ${left} % de vie\nTu viens le finir avec nous ?\n${SITE}`);
    };
    const shareWin = () => {
      const rw = ME.recap; const best = (rw.loot || []).filter((l) => !l.duplicate).map((l) => (DATA.items[l.key] || DATA.eclats[l.key]).name);
      share(`🏆 Passe-Mondes : ${DATA.bosses[rw.kind].name} est tombé !\n⚔️ ${fmt(rw.damage)} dégâts${rw.crits ? ` · 💥 ${rw.crits} critique${rw.crits > 1 ? 's' : ''}` : ''}${best.length ? `\n🎁 ${best.join(', ')}` : ''}\nLe prochain, c'est avec toi ?\n${SITE}`);
    };
    // Le combat est fini et j'y étais : va chercher mon récap (les récompenses arrivent par groupes, on réessaie)
    let recapFor = 0;
    const fetchRecap = async () => {
      const b = state.boss; if (!ME || !b || b.status === 'active' || !state.mine?.attacks || recapFor === b.id || Date.now() - b.endedAt > 3600000) return;
      const from = ME.runes || 0; await loadMe(); paintAcct();
      if (ME && !ME.recap && lastReward?.bossId === b.id) ME.recap = lastReward;
      if (ME?.recap?.bossId === b.id) { recapFor = b.id; if (ME.recap.runes) orbCount(from, ME.runes, ME.recap.runes); render(); }
    };
    const onKey = (e) => { const k = { 1: 'feu', 2: 'givre', 3: 'foudre' }[e.key]; if (k && state.boss?.status === 'active') attack(k); };
    document.addEventListener('keydown', onKey);
    app.addEventListener('click', (e) => { const nw = $('#news'); if (e.target.closest('#rcx')) closeRecap(); else if (e.target.closest('#shwin')) shareWin(); else if (e.target.closest('#shfight')) shareFight(); else if (e.target.closest('#shstory')) share(`${state.boss.story}\n${SITE}`); else if (e.target.closest('#newsx')) { nw && store.set(nw.dataset.k, '1'); nw?.remove(); } else if (e.target.closest('#news a') && nw) store.set(nw.dataset.k, '1'); });
    render();
    const iFlush = setInterval(flush, 3000);
    let lastPoll = Date.now();
    const poll = async () => {
      if (document.hidden || queue.length || sending) return;
      if (Date.now() - lastPoll < (state.boss?.status === 'active' || Date.now() - (state.boss?.endedAt || 0) < 180000 ? 14000 : 59000)) return;
      lastPoll = Date.now();
      try { const s = await api('/api/boss'); if (queue.length || sending) return; state = s; render(); fetchRecap(); } catch { /* */ }
    };
    const iPoll = setInterval(poll, 15000);
    document.addEventListener('visibilitychange', poll);
    stopTab = () => { stopHold(); ['pointerup', 'pointercancel', 'blur'].forEach((ev) => window.removeEventListener(ev, stopHold)); clearInterval(iFlush); clearInterval(iPoll); document.removeEventListener('visibilitychange', poll); document.removeEventListener('keydown', onKey); flush(); };
  }

  function toast(t) {
    const d = document.createElement('div'); d.className = 'msg'; d.textContent = t;
    Object.assign(d.style, { position: 'fixed', left: '50%', bottom: '80px', transform: 'translateX(-50%)', zIndex: 50 });
    document.body.appendChild(d); setTimeout(() => d.remove(), 3500);
  }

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
      const y0 = () => window.scrollY;
      const cos = async (body, msg) => {
        const y = y0();
        try { await api('/api/shop/cosmetic', { method: 'POST', body }); await loadMe(); paintAcct(); if (msg) toast(msg); closeLooks(); await viewSheet(); window.scrollTo(0, y); }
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
    $('#savenow')?.addEventListener('click', (e) => { e.stopPropagation(); window.scrollTo(0, 0); openAcct(true); });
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
        <span class="sn" style="color:${it ? `var(--${it.rarity})` : 'var(--muted)'}">${it ? esc(it.name) : own ? (owned.length ? `Choisir (${owned.length})` : 'Aucun objet') : 'Vide'}</span>`;
      const style = it ? `border-color:var(--${it.rarity})` : '';
      return own
        ? `<button type="button" class="slot pick ${it ? 'full' : ''}" data-pick="${s}" style="${style}" ${owned.length ? '' : 'disabled'} ${it ? tipA(itemTip(k)) : ''}>${inner}${owned.length ? '<span class="chev">▾</span>' : ''}</button>`
        : `<div class="slot ${it ? 'full' : ''}" style="${style}" ${it ? tipA(itemTip(k)) : ''}>${inner}</div>`;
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
        <div class="hero-frame${FRAME_IMG[m.frame] ? ` fc fc-${FRAME_IMG[m.frame]}` : ''}"><img src="${heroImg(m.hero, m.tier)}" alt="${esc(m.pseudo)}, palier ${esc(m.tierName)}"></div>
        <div style="text-align:center"><div class="serif" style="font-size:26px">${esc(m.pseudo)}</div>${m.title ? `<div class="cos-title">« ${esc(m.title)} »</div>` : ''}${title}${m.supporterUntil ? `<div style="margin:4px 0 6px">${own ? `<span class="sup-pill" title="${m.support && m.support.twitch ? 'Abonné Twitch : actif tant que tu es abonné' : `Jusqu'au ${dShort(m.supporterUntil)}`}">♥ Soutien · +25 % d'XP</span>` : '<span class="sup-pill">♥ Soutien</span>'}</div>` : ''}<div class="soft" id="tn">Niveau ${m.level} · ${esc(m.tierName)}</div>
          ${own ? `<div class="fiche-orb"><span class="orbis" aria-hidden="true"></span><b>${fmt(m.runes || 0)}</b> orbis <span class="muted">·</span> <a href="#butin">Comptoir</a> <span class="muted">·</span> <a href="#" id="orblooks">titres et cadres</a></div>` : ''}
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
        </div>` : '<a class="btn small" href="#classement" style="text-align:center;text-decoration:none">← Retour au classement</a>'}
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
        <div class="card acc" style="--acc:var(--M);padding:16px 18px"><div class="row"><div class="label">Éclats d'Infini ${hint("6 pierres mythiques, chacune avec un pouvoir unique. Elles tombent très rarement sur un boss vaincu, et une est garantie au bout de 300 boss sans en avoir eu. Les 6 réunies forment le Cœur des Mondes.")}</div><div class="muted" style="font-size:12px">${m.eclats.length} / 6${m.eclats.length === 6 ? ' · Cœur des Mondes réuni' : ''}</div></div>
          ${m.eclats.length === 6 ? `<div style="text-align:center;margin-top:10px"><img src="img/objets/coeur_des_mondes.webp" alt="Le Cœur des Mondes" style="width:170px;height:170px;object-fit:contain"><div class="serif" style="font-size:16px">Le Cœur des Mondes</div></div>` : ''}
          <div class="gauntlet" style="margin-top:12px">${Object.entries(DATA.eclats).map(([k, e]) => { const on = m.eclats.includes(k); return `<div class="gem ${on ? '' : 'off'}" ${tipA(eclatTip(k, on))}><img src="${itemImg(k)}" alt=""><span style="color:${on ? e.color : 'var(--muted)'};font-weight:700">${on ? esc(e.name) : '???'}</span></div>`; }).join('')}</div></div>
        <div class="card acc" style="--acc:var(--R);padding:16px 18px"><div class="row"><div class="label">${own ? 'Ma collection' : 'Collection'} · ${m.items.length} objet${m.items.length > 1 ? 's' : ''}</div><div style="font-size:12px">${counts.map(([r, n]) => `<span style="color:var(--${r})">${n} ${RPLUR[r]}${n > 1 ? 's' : ''}</span>`).join(' <span class="muted">·</span> ')}</div></div>
          <div class="inv" style="margin-top:12px">${byRarity(m.items).map((k) => { const it = DATA.items[k]; return `<div class="it" style="border-top-color:var(--${it.rarity})" ${tipA(itemTip(k))}><img class="ico" src="${itemImg(k)}" alt=""><b style="color:var(--${it.rarity})">${esc(it.name)}</b><span class="muted">${DATA.slotNames[it.slot]}</span></div>`; }).join('') || `<span class="muted" style="grid-column:1/-1">${own ? 'Bats un boss (au moins 10 attaques) pour ton premier objet.' : 'Aucun objet pour l\'instant.'}</span>`}</div></div>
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
      return `<button type="button" class="pk ${k === cur ? 'on' : ''}" data-k="${k}"><img src="${itemImg(k)}" alt="" style="border-color:var(--${it.rarity})"><span><b style="color:var(--${it.rarity})">${esc(it.name)}</b><small>${RNAME[it.rarity]} · ${esc(bonusTxt(it.bonus))}</small></span>${k === cur ? '<i>✓</i>' : ''}</button>`; }).join('')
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

  // ---------------- carnet de chasse ----------------
  async function viewLog() {
    const { log, mine = {} } = await api('/api/hunt-log');
    app.innerHTML = `<div class="label" style="color:#e05a6d">Saison 1 · Les Monstres débarquent</div><h1 style="margin:6px 0 4px;color:var(--givre)">Carnet de chasse</h1>
      <p class="soft" style="margin:0 0 18px">Les faiblesses restent cachées jusqu'à ce que quelqu'un les découvre en combat. Son nom reste dans le carnet.</p>
      <div class="cards3">${Object.entries(DATA.bosses).map(([k, b]) => {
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
      }).join('')}</div>`;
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
    app.innerHTML = `<h1 style="margin:0 0 4px;color:var(--L)">Le butin</h1><p class="soft" style="margin:0 0 14px">Ce que tu peux gagner sur les boss, et ce que tu peux t'offrir avec tes orbis.</p>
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
    app.innerHTML = `<h1 style="margin:0 0 4px;color:var(--feu)">Classement des héros</h1><p class="soft" style="margin:0 0 14px">Clique sur un héros pour voir sa fiche : équipement, collection, Éclats et exploits.</p>
      <div class="card lb">${players.length ? `<div class="lb-row lb-head muted"><span>#</span><span></span><span>Héros</span><span>Niveau</span><span>Puissance</span><span class="lb-b">Boss</span></div>` + players.map((p, i) => `<a class="lb-row ${p.id === meId ? 'me' : ''}" href="#heros/${encodeURIComponent(p.id)}">
        <span class="lb-n" style="${i < 3 ? `color:${['var(--L)', '#c9ced6', '#c98a55'][i]}` : ''}">${i + 1}</span>
        <span class="av t${p.tier}${frameCls(p.frame)}" style="${frameRing(p.frame)}"><i style="background-image:url(${heroImg(p.hero, p.tier)})"></i></span>
        <span class="lb-p"><span><b>${esc(p.pseudo)}</b>${p.supporter ? ' <span style="color:#b58cff" title="Soutien">♥</span>' : ''}${p.eclats === 6 ? ` <span style="color:var(--L);font-size:12px">· ${p.hero === 'fille' ? 'Maîtresse' : 'Maître'} des Mondes</span>` : ''}</span><small class="muted">${p.title ? `<span class="cos-title sm">${esc(p.title)}</span> · ` : ''}${esc(p.tierName)}${p.eclats && p.eclats < 6 ? ` · <span style="color:var(--M)">${p.eclats} Éclat${p.eclats > 1 ? 's' : ''}</span>` : ''}</small></span>
        <span>${p.level}</span><span style="color:var(--L);font-weight:700">${fmt(p.power)}</span><span class="lb-b muted">${p.bosses_done}</span></a>`).join('') : '<div class="muted" style="padding:16px">Personne encore.</div>'}</div>`;
  }

  show();
})();
