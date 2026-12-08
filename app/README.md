# Vault – Prototyp (UUXE WiSe 26/27, Gruppe 2.4)

Mobile Web-App als Mock-up für den Usability-Test der **Einrichtung von Vault**.
Vault sperrt das Geld, das nach den Fixkosten übrig bleibt, und zahlt es in festen
Raten aus. Im Prototyp fließt kein echtes Geld; alle Daten bleiben im Browser.

Tech-Stack: React 18, Vite 5, TypeScript. Kein Backend.

## Starten

Voraussetzung: Node.js ≥ 18.

```bash
cd app             # nur solange die App im Living-Document-Repo liegt
npm install
npm run dev        # Entwicklungsserver, auch im lokalen Netz erreichbar (für das Smartphone)
```

Die Konsole zeigt eine `Network`-Adresse (z. B. `http://192.168.0.12:5173`). Diese auf dem
Smartphone im selben WLAN öffnen.

Produktions-Build (statische Dateien in `dist/`, mit relativen Pfaden, läuft auch unter einem Unterpfad):

```bash
npm run build
npm run preview    # Build lokal ansehen
```

## Abgebildete Task Flows (Work Model, Kapitel 3)

| Task Flow | Bildschirme | Tasks |
| --- | --- | --- |
| 1 Einrichtung | Start → Einnahmen → Fixkosten → Budgetvorschlag → Zyklus → Auszahlungsplan prüfen → Vertrauensperson → Bestätigen | 1.1–1.7 |
| 2 Übersicht | Abschluss (Hinweis Dauerauftrag) → Übersicht mit nächster Auszahlung und Budget | 3.4 |

Eigene Töpfe (fester Betrag oder Prozent) sind optional unter „Selbst anpassen“ in Schritt 3.

## Auszahlungsmodell

- Jeder Eingang auf dem Vault-Konto (Dauerauftrag oder zusätzliche Einzahlung) wird **ab seinem
  Eingangstag auf die nächsten 30 Tage** verteilt. Kommt neues Geld, während ein Plan läuft, entsteht
  ein weiterer 30-Tage-Plan. Überschneidungen werden addiert, der Zeitraum verlängert sich.
- **Betragsunabhängig:** Man kann beliebige Beträge einzahlen. Vault speichert nur Regeln als Anteile
  (Aufteilung auf Alltagsbudget/Rücklagen/Töpfe und auf Tages-/Wochen-/Monatsraten). Einnahmen und
  Fixkosten aus der Einrichtung dienen nur als Rechenbeispiel und für den empfohlenen Dauerauftrag.
- **Dynamisch (empfohlen):** 60 % täglich (30 Raten), 20 % wöchentlich an den nächsten 4 Freitagen,
  20 % am nächsten 15. des Monats. Anpassbar als **feste Beträge** (Tages- und Wochenrate, der Rest
  kommt am Monatstag; wird intern in Anteile umgerechnet) oder in **Prozent**; Wochentag und Monatstag wählbar.
- **Täglich:** 30 Raten · **Wöchentlich:** 4 Raten am gewählten Wochentag · **Monatlich:** alles am Eingangstag.
- **Rücklagen und eigene Töpfe** werden nicht automatisch ausgezahlt. Freigabe nur auf Anfrage
  mit Zustimmung der Vertrauensperson (Work Model, Tasks 5.1/5.2; im Prototyp noch nicht umgesetzt).
- In der Übersicht kann man über „Geld einzahlen“ eine zusätzliche Einzahlung auslösen und sieht,
  wie sich der Plan verlängert.

## Ablauf im Usability-Test

1. **Testleitung öffnen:** Vault-Logo auf dem Startbildschirm oder in der Übersicht **5× schnell antippen**
   (oder `#/testleitung` an die URL anhängen).
2. Kürzel der Testperson eingeben → **Starten**. Die App wird zurückgesetzt.
3. Szenario (in der Testleitung unter „Szenario für Testpersonen“) vorlesen oder ausgedruckt geben,
   Bildschirmaufnahme starten, Smartphone übergeben.
4. Die Testperson richtet Vault ein. Die Messung läuft automatisch:
   - **Z1 (Time on Task):** von „Einrichtung starten“ bis „Plan stimmt so“ (Task 1.5), Ziel Median ≤ 300 s
   - **Z2 (Erfolgsquote):** Abgleich mit dem Szenario (900 €, am 1., Fixkosten 485 €, ein beliebiger
     Auszahlungsplan, Vertrauensperson, bestätigt). Bei Hilfe „Hilfe durch Testleitung gegeben“ ankreuzen → zählt als Misserfolg.
     Die Testleitung kann das Ergebnis manuell überschreiben. Ziel ≥ 80 %
   - Zusätzlich: Zurück-Schritte und Verlauf aller Bildschirme mit Uhrzeit
5. Danach in der Testleitung **SUS-Fragebogen öffnen** und das Smartphone zurückgeben.
   **Z3:** SUS-Wert (deutsche Fassung), Ziel Mittelwert ≥ 68
6. **Sitzung beenden.** Die Auswertung oben zeigt Median, Erfolgsquote und SUS-Mittelwert.
7. Nach jedem Testtag **CSV exportieren** (Semikolon-getrennt, öffnet direkt in Excel) oder JSON.

Testdaten liegen nur im `localStorage` des Testgeräts. Alle Tests also auf demselben Gerät und
im selben Browser durchführen und regelmäßig exportieren.

## Projektstruktur

```
src/
  App.tsx                  Routing (Hash), Zustand der Einrichtung, Protokollierung der Bildschirmwechsel
  lib/plan.ts              Berechnung: frei verfügbarer Betrag, Rücklagenvorschlag, Auszahlungsplan
  lib/scenario.ts          Testszenario und Szenario-Abgleich (Z2)
  lib/testlog.ts           Testsitzungen, Zeitmessung (Z1), Auswertung, CSV-Export
  lib/sus.ts               SUS-Items und Berechnung (Z3)
  screens/SetupSteps.tsx   Einrichtung, Tasks 1.1–1.7
  screens/AfterSetup.tsx   Abschluss und Übersicht (Task 3.4)
  screens/Testleitung.tsx  Testleitungs-Panel
  screens/Sus.tsx          SUS-Fragebogen
```

## Quellen

- Brooke, J. (1996). SUS: A „quick and dirty“ usability scale.
- Rummel, B. (2016). System Usability Scale – jetzt auch auf Deutsch. SAP User Experience Community.

## KI-Nutzung

Der Code wurde mit Claude Code (Modell Claude Opus 5.5) auf Basis des Work Models und der
Usability/UX-Ziele aus dem Living Document erstellt und von der Gruppe geprüft.
