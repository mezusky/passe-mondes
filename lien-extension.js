/* Relie le jeu à l'extension Chrome Mezusky (à partir de la version 1.5).
   - Le joueur a un héros ici : l'extension le retient.
   - Nouvel appareil, pas encore de héros : l'extension le redonne.
   - Le joueur s'est déconnecté exprès : on ne le reconnecte pas. */
(() => {
  const ID = 'fkjkfnndmphbkacfjgolifngcpeogkne', K = 'guilde_token', VU = 'guilde_vu';
  if (location.hostname !== 'mezusky.com' || !window.chrome || !chrome.runtime || !chrome.runtime.sendMessage) return;
  const lit = (k) => { try { return localStorage.getItem(k); } catch { return null; } };
  const met = (k, v) => { try { localStorage.setItem(k, v); return true; } catch { return false; } };
  const dit = (m, f) => { try { chrome.runtime.sendMessage(ID, m, (r) => { void chrome.runtime.lastError; if (f) f(r || {}); }); } catch { /* extension absente */ } };
  let dernier = null;
  const garde = () => { const t = lit(K); if (t && t !== dernier) { dernier = t; met(VU, '1'); dit({ type: 'pm-garder', token: t }); } };
  if (lit(K)) garde();
  else if (!lit(VU)) dit({ type: 'pm-lire' }, (r) => { if (r.token && !lit(K) && met(K, r.token) && met(VU, '1')) location.reload(); });
  // le héros peut être créé pendant la visite : on regarde de temps en temps
  let n = 0; const iv = setInterval(() => { garde(); if (++n > 120) clearInterval(iv); }, 5000);
})();
