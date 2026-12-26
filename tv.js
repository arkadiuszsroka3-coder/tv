// Wyświetlacz TV: pokazuje na zmianę strony z osobnych projektów (lista w ekrany.json). Niczego nie liczy i nie ma dostępu do żadnej bazy.
// Wszystkie strony są wczytane cały czas, zmienia się tylko ta na wierzchu. Przy jednej stronie nic się nie przełącza.
(function () {
  'use strict';
  const info = document.getElementById('info'), teraz = () => performance.now(), MIN = 6e4;
  const PRZERWA = MIN;        // po kliknięciu albo naciśnięciu klawisza ekran stoi minutę (np. przy logowaniu)
  const ZACIETY = 5 * MIN;    // strona wczytana, ale tak długo bez treści: wczytujemy ją od nowa
  const moja = +((/[?&]v=(\d+)/.exec((document.currentScript || {}).src || '') || [])[1] || 0);
  const ls = (k, v) => { try { if (v === undefined) return localStorage.getItem('tv-' + k); localStorage.setItem('tv-' + k, v); } catch (e) { /* bez pamięci */ } return null; };
  const pobierz = (adres) => { const c = new AbortController(), t = setTimeout(() => c.abort(), 20000); return fetch(adres, { cache: 'no-store', signal: c.signal }).finally(() => clearTimeout(t)); };
  let ekrany = [], na = null, odKiedy = 0, dotyk = -PRZERWA;

  // ---------- jeden ekran ----------
  // Strona, która się nie wczytała (błąd przeglądarki), nie daje się odczytać – po tym poznajemy, że trzeba spróbować ponownie.
  function dok(e) { try { const d = e.el.contentDocument; return d && d.body && d.URL !== 'about:blank' ? d : null; } catch (x) { return null; } }
  function gotowy(e) { const d = dok(e); if (!d || e.wToku) return false; try { return !e.gotowy || !!d.querySelector(e.gotowy); } catch (x) { return true; } }
  async function wczytaj(e) {
    if (e.wToku) return; e.wToku = true;
    try {
      const r = await pobierz(e.url); if (!r.ok) throw new Error('HTTP ' + r.status); if (!e.el.isConnected) return;
      await new Promise((ok) => { const t = setTimeout(ok, MIN); e.el.onload = () => { clearTimeout(t); ok(); }; e.el.src = e.url; });
      if (!dok(e)) throw new Error('strona się nie wczytała'); e.proby = 0;
    } catch (x) { console.warn(e.nazwa, x); e.proby++; }
    e.kiedy = teraz() + Math.min(MIN, 5000 * e.proby); e.pustyOd = 0; e.wToku = false;
  }
  // każda nowo wczytana strona: dotknięcie zatrzymuje przełączanie, „Pełny ekran” obejmuje cały wyświetlacz, a nie tylko tę stronę
  const nasluch = (d) => { for (const t of ['pointerdown', 'keydown', 'wheel']) d.addEventListener(t, () => { dotyk = teraz(); }, { capture: true, passive: true }); };
  function podepnij(e, d) {
    e.dok = d; nasluch(d); const k = d.documentElement, ja = document.documentElement; if (!ja.requestFullscreen) return;
    k.requestFullscreen = () => ja.requestFullscreen(); d.exitFullscreen = () => document.exitFullscreen();
    Object.defineProperty(d, 'fullscreenElement', { configurable: true, get: () => document.fullscreenElement ? k : null });
  }
  document.addEventListener('fullscreenchange', () => { for (const e of ekrany) if (e.dok && e.dok === dok(e)) e.dok.dispatchEvent(new Event('fullscreenchange')); });

  // ---------- przełączanie ----------
  function pokaz(e) {
    if (e === na) return; na = e; odKiedy = teraz(); info.hidden = !!e;
    for (const x of ekrany) { x.el.classList.toggle('na', x === e); x.el.inert = x !== e; }
    if (e) try { e.el.contentWindow.focus(); } catch (x) { /* trudno */ }
  }
  function takt() {
    const t = teraz();
    for (const e of ekrany) {
      if (e.wToku) continue; const d = dok(e); if (!d) { if (t >= e.kiedy) wczytaj(e); continue; } if (d !== e.dok) podepnij(e, d);
      if (gotowy(e)) e.pustyOd = 0; else if (!e.pustyOd) e.pustyOd = t; else if (t - e.pustyOd > ZACIETY) wczytaj(e);
    }
    const G = ekrany.filter(gotowy);
    // nic nie jest gotowe: zostaje to, co widać, albo pierwsza wczytana strona (sama pisze, co się dzieje)
    if (!G.length) { if (!na || !dok(na)) pokaz(ekrany.find(dok) || null); if (!na) info.textContent = ekrany.some(e => e.proby) ? 'Brak połączenia. Próbuję ponownie…' : 'Wczytuję…'; return; }
    if (na && G.includes(na) && (G.length < 2 || t - odKiedy < na.sekundy * 1000 - 500 || t - dotyk < PRZERWA)) return;
    const i = ekrany.indexOf(na); for (let j = 1; j <= ekrany.length; j++) { const e = ekrany[(i + j) % ekrany.length]; if (G.includes(e)) { pokaz(e); return; } }
  }

  // ---------- lista ekranów ----------
  // Zmiana listy działa bez przeładowania: strony, które na niej zostają, grają dalej.
  function ustaw(L) {
    const stare = new Map(ekrany.map(e => [e.url, e])), nowe = [];
    for (const x of L) {
      const u = new URL(x.adres, location.href); if (u.origin !== location.origin) { console.warn('Pominięty ekran spoza tej samej domeny:', x.adres); continue; } if (nowe.some(e => e.url === u.href)) continue;
      let e = stare.get(u.href); stare.delete(u.href);
      if (!e) { const el = document.createElement('iframe'); el.allow = 'autoplay; fullscreen; screen-wake-lock'; el.inert = true; e = { url: u.href, el, dok: null, wToku: false, proby: 0, kiedy: 0, pustyOd: 0 }; document.body.append(el); }
      e.nazwa = e.el.title = String(x.nazwa || x.adres); e.sekundy = Math.max(3, +x.sekundy || 10); e.gotowy = x.gotowy || ''; nowe.push(e);
    }
    ekrany = nowe; if (na && stare.has(na.url)) pokaz(null); for (const e of stare.values()) e.el.remove(); takt();
  }
  let lista = '';
  async function wezListe() {
    let t = ''; try { const r = await pobierz('ekrany.json'); if (r.ok) t = JSON.stringify(JSON.parse(await r.text()).ekrany || null); } catch (e) { console.warn('lista ekranów', e); }
    // pusta albo zepsuta lista: zostaje poprzednia
    const z = !/^\[\{/.test(t); if (z) t = lista || ls('lista') || ''; if (t && t !== lista) { try { ustaw(JSON.parse(t)); lista = t; if (!z) ls('lista', t); } catch (e) { console.warn('lista ekranów', e); } }
    if (!lista) info.textContent = 'Brak połączenia. Próbuję ponownie…'; setTimeout(wezListe, lista ? 5 * MIN : 5000);
  }
  // nowa wersja tej strony: odświeża się sama, najwyżej raz na 10 minut i nie wtedy, gdy ktoś klika
  async function nowaStrona() {
    try { const r = await pobierz('./'); if (!r.ok) return; const v = +((/tv\.js\?v=(\d+)/.exec(await r.text()) || [])[1] || 0);
      if (moja && v > moja && Date.now() - +(ls('odsw') || 0) > 10 * MIN && teraz() - dotyk > PRZERWA) { ls('odsw', String(Date.now())); location.reload(); } } catch (e) { /* za chwilę */ }
  }
  let blokada = null; async function nieGas() { if (document.hidden || !navigator.wakeLock || (blokada && !blokada.released)) return; try { blokada = await navigator.wakeLock.request('screen'); } catch (e) { /* system nie pozwala */ } }

  nasluch(document); wezListe(); nieGas(); setInterval(takt, 1000); setInterval(nowaStrona, 5 * MIN); setInterval(nieGas, MIN);
  document.addEventListener('visibilitychange', nieGas);
})();
