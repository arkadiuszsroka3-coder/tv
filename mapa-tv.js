// Mapa na telewizorze. Rysowanie, muzyka i ogłoszenia są brane wprost z projektu „Mapa” (zawsze aktualna wersja), a wszystko, co dotyczy
// telewizora – konto, logowanie, oszczędny tryb – jest tylko tutaj. Telewizor niczego nie liczy: pobiera gotowy plan i go rysuje.
(function () {
  'use strict';
  const MAPA = '/quattro-mapa/', ZRODLO = 'https://lrmipgtpgasjyschkddk.supabase.co', KLUCZ = 'sb_publishable_calm_gTbnEuJBAVjJOg2yA_PhukQdtE', DOM = '@mapa.vending', PAM = 'ekran-tv';
  const $ = (i) => document.getElementById(i), DAY = 1440, spij = (ms) => new Promise(r => setTimeout(r, ms));
  const wer = (t, p) => +((new RegExp(p + '\\?v=(\\d+)').exec(t) || [])[1] || 0), moja = wer((document.currentScript || {}).src || '', 'mapa-tv\\.js');
  const ls = (k, v) => { try { if (v === undefined) return localStorage.getItem('mapa-' + k); localStorage.setItem('mapa-' + k, v); } catch (e) { /* bez pamięci */ } return null; };
  const esc = (s) => String(s === null || s === undefined ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const ok = (r) => { if (r.error) throw r.error; return r.data; };
  const blad = (e) => { const m = String(e && e.message || e || ''); return /fetch|network|load failed|failed to load/i.test(m) ? 'Brak połączenia z internetem.' : m; };
  const ekran = (n) => { for (const x of ['log', 'info', 'mapa']) $(x).hidden = x !== n; };
  const info = (t, wyl) => { $('info-t').textContent = t; $('info-b').hidden = !wyl; ekran('info'); };
  const V = window.VenBaza = { sb: null }; let sb = null, D = null, mapaW = 0, planW = null, planM = null, host = null, cykl = null, zajete = false, licz = 0;

  // ---------- pliki z projektu „Mapa” ----------
  const dodaj = (tag, atr) => new Promise((o, z) => { const x = document.createElement(tag); Object.assign(x, atr); x.onload = o; x.onerror = () => { x.remove(); z(new Error('failed to load ' + (atr.src || atr.href))); }; document.head.append(x); });
  const stronaMapy = async () => { const r = await fetch(MAPA + 'mapa.html', { cache: 'no-store' }); if (!r.ok) throw new Error('network ' + r.status); return r.text(); };
  async function pliki() {
    const t = await stronaMapy(), css = /href="(styl\.css\?v=\d+)"/.exec(t), S = [...t.matchAll(/<script src="([^"]+)"/g)].map(m => m[1]).filter(x => !/^(wspolne|mapa-app)\.js/.test(x));
    if (!css || !S.length) throw new Error('Nie można odczytać mapy.');
    const jest = (x) => document.querySelector('[data-p="' + x + '"]'), raz = async (tag, atr, n) => { if (jest(n)) return; await dodaj(tag, atr); [...document.head.querySelectorAll(tag)].pop().dataset.p = n; };
    await raz('link', { rel: 'stylesheet', href: css[1] }, css[1]); for (const s of S) await raz('script', { src: s, async: false }, s);
    mapaW = wer(t, 'mapa\\.js'); D = window.VenDane;
  }

  // ---------- konto telewizora ----------
  const zapisana = () => { try { return !!localStorage.getItem(PAM); } catch (e) { return true; } };
  // jednorazowo: telewizor zalogowany dotąd w projekcie „Mapa” przechodzi tutaj bez ponownego logowania
  function przenies() { try { const s = localStorage.getItem('quattro-ven'); if (s && !localStorage.getItem(PAM) && JSON.parse(s).user.email === 'tv' + DOM) { localStorage.setItem(PAM, s); localStorage.removeItem('quattro-ven'); } } catch (e) { /* zwykłe logowanie */ } }
  const wylogowano = async () => { try { return !(await sb.auth.getSession()).data.session && !zapisana(); } catch (e) { return false; } };
  async function wyloguj() { try { await sb.auth.signOut({ scope: 'local' }); } catch (e) { /* i tak czyścimy */ } location.reload(); }

  // ---------- plan mapy ----------
  const wiersz = async (p, co) => ok(await sb.from('dokumenty').select(co).eq('sciezka', p).maybeSingle());
  const ungz = (b64) => { const b = atob(b64), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return window.pako.ungzip(u, { to: 'string' }); };
  const dzis = () => Math.floor(D.teraz() / DAY), wazny = () => !!host.plan && dzis() <= planM.do;
  async function pobierz() {
    const w = await wiersz('pliki/plan', 'dane'); if (!w) return null; const d = w.dane; let b = '';
    for (let i = 0; i < d.parts; i++) { const c = await wiersz('czesci/plan_' + d.ver + '_' + i, 'dane'); if (!c) throw new Error('plan właśnie się zmienia'); b += c.dane.d; }
    return { meta: d.meta, o: JSON.parse(ungz(b)) };
  }
  // jedno małe zapytanie; cały plan tylko wtedy, gdy jest nowy. Gdy nowego nie da się odczytać, zostaje poprzedni.
  async function plan() {
    const w = await wiersz('pliki/plan', 'ver'); if (!w) { if (wazny()) return false; throw new Error('Nie ma planu mapy albo to konto nie ma do niego dostępu.'); }
    if (w.ver === planW && host.plan) { if (wazny()) return false; throw new Error('Plan mapy się skończył. Otwórz narzędzie VEN na komputerze.'); }
    let p = null; for (let i = 0; i < 3 && !p; i++) { if (i) await spij(1500); try { p = await pobierz(); } catch (e) { if (/fetch|network|load failed/i.test(String(e && e.message))) throw e; } }
    if (!p || p.o.wer !== window.VenPlan.WER || dzis() < p.meta.od || dzis() > p.meta.do) { if (wazny()) return false; throw new Error('Plan mapy jest nieaktualny. Otwórz narzędzie VEN na komputerze.'); }
    planW = w.ver; planM = p.meta; host.plan = window.VenPlan.czytaj(p.o); host.E = host.plan.E; host.state.DB = { exportAbs: host.plan.exp }; return true;
  }
  async function pokaz() { ekran('mapa'); await window.VenMapaWidok.render(host, $('mapa')); }
  async function tik() {
    if (zajete || !host.state.DB) return; zajete = true;
    try { if (++licz % 30 === 0) await D.ustawZegar(); if (await plan() || $('mapa').hidden) await pokaz(); } catch (e) { console.warn('odświeżanie', e); if (!wazny()) info(blad(e) + ' Próbuję ponownie…', true); }
    if (await wylogowano()) location.reload(); zajete = false;
  }
  // nowa wersja tej strony albo mapy: odświeża się sama, najwyżej raz na 10 minut
  async function nowa() {
    try { const m = wer(await stronaMapy(), 'mapa\\.js'), r = await fetch('/tv/mapa.html', { cache: 'no-store' }), t = r.ok ? wer(await r.text(), 'mapa-tv\\.js') : 0;
      if ((m > mapaW || (moja && t > moja)) && Date.now() - +(ls('odsw') || 0) > 6e5) { ls('odsw', String(Date.now())); location.reload(); } } catch (e) { /* za chwilę */ }
  }

  // ---------- start ----------
  let proba = 0;
  async function idz() {
    try {
      if (!window.VenMapaWidok || !D || !window.VenPlan) await pliki();
      if (!sb) { przenies(); V.sb = sb = window.__testSb || window.supabase.createClient(ZRODLO, KLUCZ, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false, storageKey: PAM } }); }
      const s = (await sb.auth.getSession()).data.session; if (!s) { if (zapisana()) throw new Error('network'); ekran('log'); $('login').focus(); return; }
      info('Wczytuję…');
      if (!host) host = { state: { DB: null, tab: 'mapa' }, E: null, plan: null, esc, ls, siec: null, wgrywa: false, oszczednie: true, teraz: D.teraz, wgraj() {}, wyloguj, openVen() {}, dziennik: (d) => { sb.from('diagnostyka').insert({ dane: Object.assign({ v: mapaW, tv: moja, plan: !!host.plan }, d) }).then(() => {}, () => {}); } };
      await D.ustawZegar(); await plan(); await pokaz(); proba = 0;
      if (!cykl) { cykl = setInterval(tik, 30000); setInterval(nowa, 3e5); document.addEventListener('visibilitychange', () => { if (!document.hidden) tik(); }); }
    } catch (e) { console.error(e); info(blad(e) + ' Próbuję ponownie…', !!sb); setTimeout(idz, Math.min(60000, 5000 * ++proba)); }
  }
  $('info-b').addEventListener('click', wyloguj);
  $('pokaz').addEventListener('click', () => { const t = $('haslo').type === 'password'; $('haslo').type = t ? 'text' : 'password'; $('pokaz').textContent = t ? 'Ukryj' : 'Pokaż'; $('pokaz').setAttribute('aria-pressed', String(t)); });
  $('log-f').addEventListener('submit', async (ev) => {
    ev.preventDefault(); const l = $('login').value.trim().toLowerCase(), h = $('haslo').value; if (!l || !h) { $('log-e').textContent = 'Wpisz login i hasło.'; return; }
    $('log-b').disabled = true; $('log-e').textContent = '';
    try { const r = await sb.auth.signInWithPassword({ email: l.includes('@') ? l : l + DOM, password: h }); if (r.error) $('log-e').textContent = /invalid login/i.test(r.error.message) ? 'Zły login lub hasło.' : blad(r.error); else { $('haslo').value = ''; await idz(); } } catch (e) { $('log-e').textContent = blad(e); }
    $('log-b').disabled = false;
  });
  idz();
})();
