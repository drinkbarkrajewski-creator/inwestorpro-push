# 01 — PROMPT WYKONAWCZY — InwestorPro

**Cel:** Wdrożenie zmian wynikających z audytu (`docs/agents/00_AUDYT_I_PLAN.md`), instalacja aplikacji lokalnie, przygotowanie skrótu na pulpicie.  
**Rola:** Agent wykonawczy (agent 2 w pętli 4 agentów).  
**Repo:** https://github.com/przekrajewski123-source/inwestorpro (gałąź `main`).

---

## 1. Wejścia

Przeczytaj przed rozpoczęciem:
- `docs/agents/00_AUDYT_I_PLAN.md` — audyt, luki, research XTB 2026, filozofia Marcina Iwucia, kryteria akceptacji.
- Kod repo: `src/`, `server.ts`, `package.json`, `.gitignore`.

---

## 2. Zadania do wykonania (kolejność)

### Krok 1 — Instalacja środowiska
1. Upewnij się, że masz **Node 22+**.
2. W katalogu repo uruchom `npm install` (tworzy `node_modules`).
3. Sprawdź, czy istnieje `.env.local`. Jeśli nie — utwórz z `GEMINI_API_KEY=<klucz>` (klucz pobierz od użytkownika lub zostaw placeholder z wyraźnym komunikatem, że funkcja OCR zrzutów wymaga klucza Gemini).
4. Zweryfikuj skrypty w `package.json`:
   - `npm run dev` → `tsx server.ts` (port 3000)
   - `npm run build` → `vite build` + esbuild
   - `npm start` → `node server.ts`

### Krok 2 — Poprawki w kodzie (zgodnie z audytem)

**A) Prowizje XTB 2026** (plik: `server.ts`, ewentualnie `src/utils/calculations.ts`):
- Zastąp sztywne 0.5% FX logiką: prowizja 0% akcji/ETF do 100 000 EUR obrotu miesięcznego, potem 0.2% (min 10 EUR).
- Opłata przewalutowania: 0.5%, w weekendy i święta 0.8%.
- Limity IKE/IKZE 2026: IKE 28 260 zł, IKZE 11 304 zł.
- Podatek Belka 19% (`BELKA_TAX_RATE = 0.19`) tylko na kontach STANDARD.

**B) Kategoryzacja importu XTB** (plik: `src/utils/xtbParser.ts`):
- Nie oznaczaj wszystkich kategorii jako `'ETF'`. Rozróżniaj: ETF, akcje, obligacje, gotówka na podstawie danych z arkuszy `Open Positions` / `Cash Operations`.

**C) Ewentualne uzupełnienia (opcjonalnie, jeśli czas pozwala):**
- Kalkulator DCA, WHT, akumulujące vs wypłacające ETF (filozofia Marcina Iwucia).
- Integracja złota / nieruchomości jako dywersyfikacji.

### Krok 3 — Uruchomienie lokalne i weryfikacja
1. Uruchom `npm run dev` — serwer ma wystartować na porcie 3000 bez błędów.
2. Otwórz aplikację w przeglądarce (zazwyczaj `http://localhost:3000` lub zgodnie z konfiguracją Vite).
3. Sprawdź: import XTB, kalkulacje obligacji/ETF, panele IKE/IKZE, brak crashów.
4. Jeśli `npm start` jest częścią dostawy — zbuduj (`npm run build`) i zweryfikuj `node server.ts`.

### Krok 4 — Skrót na pulpicie (WYMAGANE przez użytkownika)
- Przygotuj skrót na pulpicie Windows uruchamiający lokalny serwer/aplikację (nie Electron, nie PWA-only).
- Przykład: plik `.bat` lub `.cmd` uruchamiający `npm run dev` w katalogu repo, lub skrót do `node server.ts` po zbudowaniu.
- Skrót musi być funkcjonalny po kliknięciu (aplikacja dostępna lokalnie).

### Krok 5 — Commit i push
1. Zatwierdź wszystkie zmiany commitami opisowymi (np. `fix: XTB prowizje i kategoryzacja importu`, `feat: skrót na pulpicie i instalacja lokalna`).
2. Wypchnij na `main` (`git push origin main`).
3. Upewnij się, że śledzenie `origin`/`main` jest aktywne.

---

## 3. Wymagania techniczne

- Node 22+ (wymagany `tsx` do dev).
- `.env.local` z `GEMINI_API_KEY` (lub udokumentowany brak).
- `.gitignore` musi nadal ignorować `.env*`, `node_modules/`, `dist/`, `build/`.
- Brak Electron, brak PWA-only — aplikacja działa jako lokalny serwer + skrót pulpitowy.

---

## 4. Kryteria jakości (ocena kontrolera 1–10, cel ≥ 8)

Ocena ≥ 8/10 wymaga:
- [ ] Aplikacja uruchamia się lokalnie po `npm install` (`npm run dev`, port 3000).
- [ ] `.env.local` z `GEMINI_API_KEY` lub jasny komunikat o braku klucza.
- [ ] Skrót na pulpicie uruchamiający lokalny serwer.
- [ ] Import XTB rozróżnia kategorie (ETF / akcje / obligacje / gotówka).
- [ ] Prowizje XTB 2026 i limity IKE/IKZE 2026 w kalkulacjach.
- [ ] Kod committed i pushed na `main`.
- [ ] Brak błędów krytycznych przy starcie.

---

## 5. Pętla naprawcza (jeśli ocena < 8)

Jeśli kontroler (agent 3) oceni poniżej 8/10:
1. Agent 4 przygotuje listę uwag (prompt naprawczy).
2. Wprowadź poprawki zgodnie z uwagami.
3. Ponownie: uruchom lokalnie, zweryfikuj, commit, push.
4. Cykl powtarza się do oceny ≥ 8/10 lub max 3 rundy.

---

## 6. Definicja gotowości (DoD)

Zadanie uznane za wykonane, gdy:
- Wszystkie kroki 1–5 z sekcji 2 są zakończone.
- Aplikacja działa lokalnie i ma skrót na pulpicie.
- Kod jest na `main` w zdalnym repo.
- Oczekiwana ocena kontrolera ≥ 8/10 (lub wyczerpanie 3 rund).

W razie wątpliwości co do wartości `GEMINI_API_KEY` lub ścieżki skrótu — zapytaj użytkownika przed podejmowaniem założeń.