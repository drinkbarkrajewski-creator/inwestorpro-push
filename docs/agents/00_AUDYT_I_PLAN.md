# 00 — AUDYT I PLAN — InwestorPro (ETF + obligacje skarbowe)

**Wersja:** 1.0  
**Data:** 16 grudnia 2026  
**Repozytorium:** https://github.com/przekrajewski123-source/inwestorpro (prywatne, gałąź `main`)  
**Zarządzanie:** pętla 4 agentów — audyt → wykonanie → kontrola jakości (ocena 1–10) → prompt naprawczy; cel ≥ 8/10, maksymalnie 3 rundy.

---

## 1. Cel i zakres

Aplikacja **InwestorPro** to lokalne narzędzie do śledzenia portfela ETF i obligacji skarbowych (EDO/COI/TOS/ROR/DOR/OTS) z obsługą kont IKE/IKZE/STANDARD, symulacją FIRE, importem danych z XTB (raporty XLSX/ODS/CSV, zrzuty ekranu, Google Sheets) oraz lokalnym serwerem Express (port 3000).

Niniejszy dokument stanowi **wejście dla agenta wykonawczego** (agent 2 w pętli): opisuje stan obecny kodu, zidentyfikowane luki, wymagania funkcjonalne oraz plan wdrożenia. Agent wykonawczy ma wdrożyć zmiany, zainstalować aplikację lokalnie i przygotować skrót na pulpicie.

---

## 2. Stan wyjściowy (Git / GitHub)

- Lokalne repo zainicjowane: `git init -b main`, `user.name` / `user.email` ustawione lokalnie (brak konfiguracji globalnej).
- Pierwszy commit: `Initial commit` (84 plików).
- `.gitignore` ignoruje: `.env*`, `node_modules/`, `dist/`, `build/`.
- Zdalne: `origin` → `https://github.com/przekrajewski123-source/inwestorpro`, gałąź `main` wypchnięta i śledzona.
- Brak kolejnych commitów/pushy po initialnym — cały dobry kod wykonawcy ląduje na nowych commitach na `main`.

---

## 3. Stos technologiczny

| Warstwa | Technologia |
|---|---|
| Frontend | Vite + React + TypeScript |
| PWA | `vite-plugin-pwa` |
| Backend | Express (`server.ts`), uruchamiany przez `tsx` |
| Baza | Firebase / Firestore |
| Parsowanie arkuszy | `xlsx` (XLSX/ODS/CSV) |
| Build dev | `npm run dev` → `tsx server.ts` (port 3000) |
| Build produkcyjny | `npm run build` → `vite build` + esbuild bundle |
| Start produkcyjny | `npm start` → `node server.ts` (wymaga zbudowanego `server.js`) |
| Środowisko | Node 22+ (wymagany `tsx`); `node_modules` nie jest zainstalowane — do `npm install` |
| Zmienne środowiskowe | `.env.local` wymaga `GEMINI_API_KEY` (API Gemini Vision do OCR zrzutów ekranu) |

---

## 4. Audyt plików kluczowych

### 4.1 `src/utils/xtbParser.ts`
- Eksporty: `parseXtbRowsMatrix`, `parseXtbWorkbookBuffer`, `parseXtbSpreadsheetText`, `XTB_ETF_PRESETS`.
- Obsługuje: XLSX, ODS, CSV, wklejkę tekstową.
- Arkusze: `Open Positions` + `Cash Operations`.
- Wykrywa duplikaty po `positionId`.
- Formaty europejskie (przecinek jako separator dziesiętny).
- **Luka:** wszystkie kategorie są oznaczane jako `'ETF'` — brak rozróżnienia ETF / akcje / obligacje / gotówka przy importie z XTB.

### 4.2 `src/utils/calculations.ts`
- `calculateBondValues` — EDO/COI/TOS/ROR/DOR/OTS.
- `calculateETFValues`.
- `calculatePortfolioSummary`.
- Symulacja FIRE, XIRR.
- Limity IKE/IKZE, kalendarz obligacji.
- `BELKA_TAX_RATE = 0.19`.
- **Luka:** brak integru z prowizjami XTB (0% do 100 000 EUR/miesiąc, potem 0.2% min 10 EUR) oraz FX 0.5% (0.8% weekend/święta) — sztywno zakodowane tylko w panelu kalibracji.

### 4.3 `src/types/investment.ts`
- Typy: `Transaction`, `BondDetails`, `ETFDetails`.
- `AccountType`: `IKE` / `IKZE` / `STANDARD`.
- `Currency`: `PLN` / `EUR` / `USD` / `GBP`.
- `UserGoals` z polami `xtbFxFeePercent` / `xtbValuationOffsetPLN`.

### 4.4 `src/components/BrokerScreenshotModal.tsx`
- Import: plik, wklejka, Google Sheets, zrzut OCR.
- Obsługa duplikatów, reconcilia gotówki, wpłaty.
- **Luka:** integracja z `/api/scan-screenshot` (Gemini vision) wymaga `GEMINI_API_KEY`; brak fallbacku przy braku klucza.

### 4.5 `src/components/XtbCalibrationPanel.txt`
- Kalibracja FX 0.50% + korekta PLN (plik tekstowy, niekomponent TS/TSX — do weryfikacji czy nie jest martwy).

### 4.6 `server.ts`
- API: `/api/scan-screenshot` (Gemini vision), `/api/estimate-dates`, `/api/fetch-google-sheet`, `/api/xtb-sample`.
- **Luka:** FX fee 0.5% sztywno zakodowane (hardcoded), sample data `SWDA` / `EIMI`, `SERVER_ETF_HISTORY`.

### 4.7 Pozostałe komponenty
- `ETFModule.tsx`, `BondsModule.tsx`, `DataManagementView.tsx`.

---

## 5. Research XTB 2026 (źródła: xtb.com/pl, marciniwuc.com)

| Parametr | Wartość 2026 |
|---|---|
| Prowizja akcji/ETF | 0% do 100 000 EUR obrotu miesięcznego, potem 0.2% (min 10 EUR) |
| Przewalutowanie FX | 0.5% (0.8% w weekendy i święta) |
| Podatek Belka | 19% od zysków kapitałowych |
| Limit IKE 2026 | 28 260 zł |
| Limit IKZE 2026 | 11 304 zł |

**Wymaganie funkcjonalne:** aplikacja musi uwzględniać powyższe prowizje i opłaty FX przy wyliczaniu kosztów transakcji i wyników portfela, nie tylko polegać na sztywnym 0.5% w `server.ts` i panelu kalibracji.

---

## 6. Model podatkowy (Belka, IKE/IKZE)

- `BELKA_TAX_RATE = 0.19` — podatek od zysków kapitałowych na kontach STANDARD.
- Konta IKE / IKZE — shelter podatkowy (brak Belki przy spełnieniu warunków), limity wpłat roczne (patrz sekcja 5).
- Aplikacja powinna rozróżniać typ konta przy wyliczaniu podatku i dostępnych limitów.

---

## 7. Filozofia inwestycyjna Marcina Iwucia vs kod

Źródło: marciniwuc.com

**Założenia Iwucia:**
1. Portfel = globalne ETFy akcyjne + detaliczne obligacje indeksowane inflacją (EDO/COI) + złoto / nieruchomości (dywersyfikacja).
2. IKE/IKZE jako shelter podatkowy.
3. DCA (regularne wpłaty), unikanie WHT, akumulujące ETFy (np. SWDA, EIMI).
4. Długoterminowe podejście, min. 15 lat horyzont.

**Stan w kodzie:**
- Obsługa EDO/COI/TOS/ROR/DOR/OTS — obecna (`calculateBondValues`).
- ETFy akcyjne globalne — obecne (`calculateETFValues`, sample SWDA/EIMI).
- IKE/IKZE/STANDARD — obecne w typach.
- Limity IKE/IKZE — obecne w `calculations.ts`.
- Brak: wyliczania WHT, śledzenia akumulujących vs wypłacających ETF, kalkulatorów DCA, integracji złota/nieruchomości (opcjonalnie, do oceny wykonawcy).

---

## 8. Zidentyfikowane luki i ryzyka (TODO dla wykonawcy)

1. **Instalacja:** `node_modules` nie istnieje — wymagane `npm install` przed uruchomieniem.
2. **Środowisko:** `.env.local` wymaga `GEMINI_API_KEY` — brak pliku, funkcja OCR zrzutów nie zadziała bez klucza.
3. **Prowizje XTB:** sztywne 0.5% FX w `server.ts`; brak logiki prowizji 0% do 100 000 EUR / 0.2% potem i min 10 EUR.
4. **Kategoryzacja importu XTB:** wszystko oznaczane jako `'ETF'` — brak rozróżnienia akcji/obligacji/gotówki.
5. **Build produkcyjny:** `npm start` wymaga zbudowanego bundle (`vite build` + esbuild) — do weryfikacji.
6. **PWA:** `vite-plugin-pwa` skonfigurowany, ale aplikacja ma działać jako lokalny serwer + skrót na pulpicie (nie Electron, nie PWA-only).
7. **Brak testów:** nie wykryto testów jednostkowych/integracyjnych.

---

## 9. Plan wdrożeniowy (pętla 4 agentów)

1. **Agent 1 — Audyt i plan** (ten dokument): zebrane fakty, luki, research XTB i Iwuc, prompt wykonawczy (`01_PROMPT_WYKONAWCZY.md`).
2. **Agent 2 — Wykonanie:** wprowadza zmiany w kodzie, `npm install`, uruchamia lokalnie, przygotowuje skrót na pulpicie, commituje i pusha na `main`.
3. **Agent 3 — Kontroler jakości:** ocenia wynik w skali 1–10 na podstawie kryteriów z sekcji 10.
4. **Agent 4 — Prompt naprawczy:** jeśli ocena < 8, przygotowuje listę uwag i poprawkę; cykl powtarza się do oceny ≥ 8 lub max 3 rundy.

**Wybór użytkownika:** skrót na pulpicie + lokalny serwer (nie Electron, nie PWA-only).  
**Kryterium stopu:** ocena ≥ 8/10 lub wyczerpanie 3 rund.

---

## 10. Kryteria akceptacji (Definition of Done)

Ocena kontrolera ≥ 8/10 wymaga spełnienia:

- [ ] Aplikacja uruchamia się lokalnie (`npm run dev`, port 3000) po `npm install`.
- [ ] `.env.local` z `GEMINI_API_KEY` skonfigurowany (lub udokumentowany brak klucza z komunikatem).
- [ ] Skrót na pulpicie uruchamiający lokalny serwer/aplikację.
- [ ] Import XTB rozróżnia kategorie (ETF / akcje / obligacje / gotówka), nie wszystko jako `'ETF'`.
- [ ] Prowizje XTB 2026 uwzględnione (0% do 100 000 EUR/m-c, potem 0.2% min 10 EUR; FX 0.5% / 0.8% weekend).
- [ ] Limity IKE/IKZE 2026 (28 260 zł / 11 304 zł) i Belka 19% działają w kalkulacjach.
- [ ] Kod committed i pushed na `main` w repo `przekrajewski123-source/inwestorpro`.
- [ ] Brak błędów crítico przy uruchomieniu (brak crashów na starcie serwera i frontendu).