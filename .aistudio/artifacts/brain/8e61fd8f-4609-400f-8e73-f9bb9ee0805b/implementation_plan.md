# InwestorPro — Osobisty Tracker ETF i Obligacji Skarbowych & Symulator Wolności Finansowej

Nowoczesny, responsywny tracker portfela inwestycyjnego w trybie ciemnym, zaprojektowany z myślą o inwestorach budujących wolność finansową w oparciu o globalne ETF-y oraz polskie obligacje skarbowe (EDO, COI, TOS, ROR, OTS), wzbogacony o precyzyjny silnik kalkulacji realnej siły nabywczej, inflacji i symulacji czasu do niezależności finansowej (FIRE).

---

### User Review & Critical Decisions

> [!IMPORTANT]
> **Aktualizacja na życzenie użytkownika — Moduł Wolności Finansowej (Realna Siła Nabywcza & Czas w Latach)**:
> - **Punkt wyjścia portfela**: Domyślna konfiguracja z uwzględnieniem bieżącego kapitału ~70 000 zł (z możliwością modyfikacji przez transakcje).
> - **Kalkulator realnej wartości nabywczej (Real vs. Nominal)**: Możliwość przełączania widoku portfela i projekcji między wartościami nominalnymi (przyszłe PLN) a wartościami realnymi (w dzisiejszej sile nabywczej pieniądza po zdyskontowaniu inflacją).
> - **Metryka „Odległość do Wolności Finansowej”**:
>   - Precyzyjny kalkulator luki kapitałowej (ile brakuje nominalnie i realnie do pokrycia rocznych kosztów życia lub docelowej kwoty FIRE).
>   - Symulacja w latach: dynamiczny wskaźnik pokazujący dokładną liczbę lat i miesięcy do osiągnięcia wolności finansowej w zależności od miesięcznych dopłat (np. 1 000 zł, 2 000 zł, 3 000 zł/mc) oraz stóp zwrotu (ETF + obligacje).
>   - Reguła 4% (lub konfigurowalna stopa bezpiecznej wypłaty SWR) z uwzględnieniem podatku Belki.
> - **Zatwierdzone funkcje z poprzedniego kroku**: Pełny katalog polskich obligacji (EDO z kapitalizacją, COI z kuponem, TOS, ROR), obsługa walut ETF (PLN/EUR/USD), podatek Belki (19%), eksport/import JSON & CSV.

---

### 1. Overview & Core Concept

- **Dla kogo**: Inwestor dążący do niezależności finansowej, posiadający aktualnie kapitał rzędu 70 tys. zł, który regularnie inwestuje w bezpieczne obligacje skarbowe oraz fundusze ETF i chce wiedzieć dokładnie: *kiedy osiągnie wolność finansową i ile te pieniądze będą realnie warte w dzisiejszych cenach*.
- **Główna wartość**: Przejście od prostego rejestrowania zakupów do strategicznego planowania emerytury/wolności finansowej — automatyczne uwzględnienie inflacji erodującej kapitał, podatku Belki oraz składanego wzrostu ETF i odsetek z obligacji.

---

### 2. User Experience & Visual Design

#### A. Nowy Moduł: „Droga do Wolności Finansowej (FIRE & Real Purchasing Power)”
- **Licznik Wolności**:
  - Wskaźnik „Odległość do celu”: np. `70 000 zł z 500 000 zł (14,0%)`.
  - „Pozostało do celu”: kwota w PLN oraz estymowany czas (np. `8 lat i 4 miesiące` przy dopłacie 2 500 zł/mc).
  - Przełącznik jednym kliknięciem: `[Wartość Nominalna]` vs `[Wartość Realna (dzisiejsza siła nabywcza)]`.
- **Wizualna Oś Kamieni Milowych (Milestone Track)**:
  - 1. Poduszka Bezpieczeństwa (np. 30 000 zł) — *Osiągnięta*
  - 2. Pierwsze 100k zł (efekt kuli śnieżnej) — *W trakcie (~70k)*
  - 3. Połowa Drogi (50% FIRE)
  - 4. Pełna Wolność Finansowa (100% FIRE)
- **Interaktywny Symulator Lat i Dopłat**:
  - Suwaki dopłat miesięcznych (500 zł – 10 000 zł), oczekiwanej stopy zwrotu z ETF (np. 7%) oraz stopy inflacji GUS (np. 4%).
  - Wykres projekcji rok po roku z rozbiciem na: *Wpłacony kapitał*, *Zysk z procentu składanego*, *Koszty inflacji (utracona siła nabywcza)*.

#### B. Pasek Celów i Podsumowanie Portfela (Główny Pulpit)
- **KPI Podsumowania**:
  - Kapitał zainwestowany (nominalny koszt zakupu).
  - Aktualna wycena rynkowa (PLN).
  - Zysk brutto i netto (po 19% podatku Belki).
  - Średnioważona stopa bieżącego zysku portfela.
- **Paski Celów**:
  - *Cel Roczny* (np. 30 000 zł oszczędności w danym roku z paskiem % postępu).
  - *Cel Długoterminowy / Wolność Finansowa* (pasek postępu powiązany z modułem FIRE).

#### C. Moduł Polskich Obligacji Skarbowych
- Dedykowany kalkulator i lista obligacji:
  - **EDO** (10-letnie emerytalne): 1. rok stały, kolejne lata: marża + inflacja GUS, coroczna kapitalizacja odsetek, podatek Belki pobierany na końcu.
  - **COI** (4-letnie indeksowane): 1. rok stały, kolejne: marża + inflacja GUS, coroczna wypłata kuponu na konto.
  - **TOS** (3-letnie stałoprocentowe): stały procent w każdym roku, kapitalizacja.
  - **ROR / DOR** (1-roczne i 2-letnie zmiennoprocentowe): oparte na stopie referencyjnej NBP z miesięczną lub roczną wypłatą.
  - **OTS** (3-miesięczne stałe).
- Narosłe odsetki z dokładnością do dnia dzisiejszego oraz data kolejnej zmiany oprocentowania.

#### D. Moduł ETF
- Wsparcie dla instrumentów w PLN, EUR i USD (VWCE, CSPX, IWDA, BETA ETF na WIG20 itp.).
- Średnia cena zakupu, bieżący kurs giełdowy, przelicznik walut, łączna stopa zwrotu.

#### E. Narzędzia i Kopia Danych
- Eksport do JSON i CSV.
- Import z pliku JSON.
- Wstępne przykładowe dane demonstrujące portfel z kapitałem początkowym ~70 tys. zł (zgodnie z profilem użytkownika).

---

### 3. Key Product Decisions & Trade-Offs

- **Model siły nabywczej (Purchasing Power Discounting)**:
  - *Formuła*: $\text{Wartość Realna}_t = \frac{\text{Wartość Nominalna}_t}{(1 + \text{Inflacja})^t}$. Pozwala użytkownikowi zobaczyć, ile warta będzie jego emerytura w standardzie dzisiejszych cen koszyka dóbr, co eliminuje złudzenie pieniężne.
- **Odległość w latach (Time-to-FIRE Engine)**:
  - Dynamiczne rozwiązywanie równania renty i procentu składanego z uwzględnieniem okresowych wpłat i zróżnicowanej stopy zwrotu dla części akcyjnej (ETF) i dłużnej (obligacje).
- **Lokalne bezpieczeństwo danych**:
  - Pełna prywatność — zero przesyłania danych wrażliwych na zewnętrzne serwery, synchronizacja w pamięci lokalnej z możliwością zrobienia kopii bezpieczeństwa w JSON i CSV.

---

### 4. Technical Architecture & Data Strategy

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                    InwestorPro + Symulator Wolności FIRE                    │
├─────────────────────────────────────────────────────────────────────────────┤
│ Top Bar: Brand · Zakładki (Pulpit, Obligacje, ETF, Wolność FIRE, Kopia)   │
├─────────────────────────────────────────────────────────────────────────────┤
│ Pasek Wolności Finansowej:                                                  │
│   Aktualnie: ~70 000 zł  ──[ Pasek Postępu 14% ]──> Cel: 500 000 zł         │
│   Odległość do celu: 430 000 zł  │ Czas do wolności: 7.5 lat │ Inflacja: 4% │
│   Tryb: [✓ Realna Siła Nabywcza (w cenach z 2026 r.)]                       │
├──────────────────────────────────────┬──────────────────────────────────────┤
│ Widok 1: Pulpit & Podsumowanie       │ Widok 2: Moduł Wolności (FIRE)       │
│ - Wycena rynkowa & alokacja aktywów  │ - Symulacja w latach (rok po roku)   │
│ - Zysk brutto / netto (Belka 19%)    │ - Wpływ dopłat miesięcznych          │
│ - Wykres struktury ETF / Obligacje   │ - Wskaźnik realnej siły nabywczej    │
├──────────────────────────────────────┼──────────────────────────────────────┤
│ Widok 3: Polskie Obligacje Skarbowe  │ Widok 4: Fundusze ETF                │
│ - Serie: EDO, COI, TOS, ROR, OTS     │ - Pozycje w PLN / EUR / USD          │
│ - Automatyczne odsetki i inflacja    │ - Zysk kapitałowy i walutowy         │
│ - Harmonogram kuponów i wykupów      │ - Szybka aktualizacja cen rynkowych  │
├──────────────────────────────────────┴──────────────────────────────────────┤
│ Zarządzanie Danymi: Kopia JSON/CSV · Formularz Nowej Transakcji · Ustawienia│
└─────────────────────────────────────────────────────────────────────────────┘
```
