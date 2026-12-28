/* Changement d'adresse : mezusky.github.io -> mezusky.com et cestmontype.com.
   Sur l'ancienne adresse, on envoie la personne sur la nouvelle avec ce que son navigateur avait gardé.
   Tout passe après le # de l'adresse : ce n'est jamais envoyé à un serveur, et c'est effacé dès l'arrivée. */
(() => {
  const SUIVRE = false; // passe à true quand les nouvelles adresses sont vérifiées
  const h = location.hostname, MT = /^(mt-|villa-)/, MZ = /^(mz-|guilde_)/, PAS = /^(mz-repris|mt-repris|guilde_tw_state|guilde_dc_state|guilde_admin|mz-retour|mz-ou|mt-essai)/;
  const code = (s) => btoa(String.fromCharCode(...new TextEncoder().encode(s))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  const lit = (s) => new TextDecoder().decode(Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0)));
  if (/^www\./.test(h)) { location.replace('https://' + h.slice(4) + location.pathname + location.search + location.hash); return; }
  if (h === 'mezusky.github.io') {
    if (!SUIVRE) return;
    const mt = /^\/montype(\/|$)/.test(location.pathname), G = {}; let n = 0;
    try { Object.keys(localStorage).filter((k) => (mt ? MT : MZ).test(k) && !PAS.test(k)).map((k) => [k, localStorage.getItem(k)]).sort((a, b) => a[1].length - b[1].length).forEach(([k, v]) => { if ((n += v.length) < 700000) G[k] = v; }); } catch {}
    const ou = mt ? 'https://cestmontype.com' + (location.pathname.slice(8) || '/') : 'https://mezusky.com' + location.pathname;
    document.documentElement.style.visibility = 'hidden';
    location.replace(ou + location.search + (Object.keys(G).length ? '#reprise=' + code(JSON.stringify(G)) + '~' + location.hash.slice(1) : location.hash));
    return;
  }
  const m = /^#reprise=([\w-]+)~(.*)$/s.exec(location.hash);
  if (!m) return;
  history.replaceState(null, '', location.pathname + location.search + (m[2] ? '#' + m[2] : ''));
  // on n'accepte que ce qui vient vraiment de l'ancienne adresse, une seule fois, sans jamais écraser
  const R = /cestmontype\.com$/.test(h) ? MT : MZ, vu = R === MT ? 'mt-repris' : 'mz-repris';
  if (!/^https:\/\/mezusky\.github\.io(\/|$)/.test(document.referrer)) return;
  try {
    if (localStorage.getItem(vu)) return;
    const G = JSON.parse(lit(m[1]));
    for (const k in G) if (R.test(k) && !PAS.test(k) && typeof G[k] === 'string' && localStorage.getItem(k) === null) localStorage.setItem(k, G[k]);
    localStorage.setItem(vu, '1');
  } catch {}
})();
