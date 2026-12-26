# tv

Jedna strona na telewizor w pracy. Pokazuje na zmianę ekrany z osobnych projektów. Sama niczego nie liczy, nie ma bazy ani danych: tylko przełącza strony z listy `ekrany.json`.

Adres: https://arkadiuszsroka3-coder.github.io/tv/

## Lista ekranów (`ekrany.json`)

| Pole | Znaczenie |
|---|---|
| `nazwa` | dowolny opis |
| `adres` | strona na telewizor w innym repozytorium tego samego konta, np. `/nazwa-projektu/tv.html` |
| `sekundy` | jak długo ma być widoczna |
| `gotowy` | (niekonieczne) selektor CSS elementu, który jest na stronie dopiero wtedy, gdy jest co pokazać; bez niego wystarczy, że strona się wczytała |

Przy jednym ekranie nic się nie przełącza. Zmianę listy telewizor bierze sam w ciągu kilkunastu minut, bez przerywania pozostałych ekranów.

## Dodanie projektu

1. W repozytorium projektu powstaje osobna strona na telewizor (np. `tv.html`): duże napisy, bez przycisków, konto tylko do odczytu, własna baza Supabase i własny `storageKey` logowania.
2. Strona tylko wyświetla gotowe dane i odświeża je sama, także po powrocie internetu.
3. Do `ekrany.json` dochodzi jeden wpis.
4. Na komputerze przy telewizorze trzeba raz zalogować się na nowym ekranie. Po kliknięciu przełączanie stoi przez minutę od ostatniego kliknięcia lub klawisza.

## Zachowanie

- Wszystkie strony są wczytane cały czas, więc dźwięk z ukrytej strony gra dalej.
- Strona, która nie działa, jest pomijana i co jakiś czas wczytywana ponownie.
- Po zmianie `tv.js` podnieść `?v=` w `index.html`; telewizor odświeży się sam.

## Komputer przy telewizorze

Chrome uruchamiany z `--kiosk --autoplay-policy=no-user-gesture-required https://arkadiuszsroka3-coder.github.io/tv/`
