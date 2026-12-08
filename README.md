# Vault – UUX Engineering WiSe 26/27, Gruppe 2.4

Repository mit dem Living Document und dem Prototyp der Gruppe 2.4
(Johannes Rehrl, Nathaniel Roumiantsev).

| Inhalt | Ort |
| --- | --- |
| Living Document (PDF) | [main.pdf](main.pdf) |
| Prototyp (React, TypeScript, Vite) | [app/](app/) |

## Prototyp starten

Voraussetzung: Node.js ≥ 18.

```bash
cd app
npm install
npm run dev
```

Die Konsole zeigt eine lokale Adresse (`Local`) für den Browser und eine
`Network`-Adresse für ein Smartphone im selben WLAN. Ausführliche Hinweise zu
Task Flows, Testablauf und Testleitungsmodus: [app/README.md](app/README.md).

# Living Document (LaTeX)

Fertig vorbereitete Struktur. Es müssen nur noch die mit `\todo{...}`
markierten Stellen in [main.tex](main.tex) durch eigene Inhalte ersetzt werden.

## Dateien

| Datei | Zweck |
| --- | --- |
| [main.tex](main.tex) | Hauptdokument (Präambel, Kapitel, Tabellen, Beiträge) |
| [literatur.bib](literatur.bib) | Quellen im BibTeX-Format (APA-Stil) |
| [bilder/](bilder/) | Hier die Screenshots ablegen (`screen1.png` usw.) |
| `main.pdf` | Erzeugtes PDF (Abgabedatei) |

## Kompilieren

TeX Live 2026 ist lokal unter `~/texlive/2026` installiert (ohne sudo, nur für
diesen Account). Einmal pro Terminal-Sitzung den Pfad setzen:

```bash
export PATH=~/texlive/2026/bin/universal-darwin:$PATH
```

Dauerhaft: die Zeile ans Ende von `~/.zshrc` anhängen.

```bash
cd ~/LivingDocument
latexmk -pdf main.tex      # ruft pdflatex + biber in der richtigen Reihenfolge auf
latexmk -c                 # Hilfsdateien aufräumen (PDF bleibt)
```

Alternativ ohne lokale Installation: Ordner als ZIP auf <https://www.overleaf.com>
hochladen (*New Project → Upload Project*), `main.tex` als Hauptdatei, Compiler
**pdfLaTeX**.

## Was schon erfüllt ist

- DIN A4, Basis-Schriftgröße 10 pt, durchgehend Latin Modern (auch in den Überschriften)
- Titel, drei Autor*innen-Felder, Inhaltsverzeichnis
- Ein eigenes Kapitel pro Aufgabe, jeweils mit Unterabschnitt **Beiträge** inkl. Tabelle und Absatz zur KI-Nutzung
- Abbildungen mit Bildunterschrift, Label und dynamischer Referenz (`\cref{abb:...}`), Makro `\bildquelle{}` für fremde Bilder
- Tabellen mit Überschrift **über** der Tabelle, Label und dynamischer Referenz
- Quellenverzeichnis über biblatex im APA-Stil, Internetquellen mit URL und Abrufdatum
- Anhang mit Übersichtstabelle aller genutzten KI-Tools

Die Kosten-Nutzen-Tabelle selbst ist **nicht** Teil des Dokuments (separate
Abgabedatei). In Abschnitt 1.3 werden ihre Annahmen nur kurz zusammengefasst —
das verlangen die Anforderungen zum Kapitel *Projektthema*.

## Ausfüllen

1. **Platzhalter suchen:** `grep -n "todo{" main.tex`
2. Titelseite (Hochschule, Modul, Titel, drei Namen, Dozent*in) ausfüllen.
3. Kapitel 1 schreiben (neues Projekt, daher kein Abschnitt *Vorarbeiten*).
4. Abbildungen (optional): Bild in `bilder/` ablegen und mit
   `\includegraphics[width=0.75\linewidth]{dateiname.png}` einbinden
   (Vorlage als Kommentar in `main.tex` bei `\bildquelle`).
5. Abschnitt 1.3: Annahmen aus der Excel-Tabelle in Prosa zusammenfassen
   (Business oder Consumer, generelle Annahmen, Key Figures, Costs Initial
   Ideation) — jeweils mit Quelle oder Begründung.
6. Quellen in `literatur.bib` eintragen, Platzhalter-Einträge löschen und im
   Text mit `\parencite{schluessel}` bzw. `\textcite{schluessel}` zitieren.
   Nur zitierte Einträge erscheinen im Quellenverzeichnis.
7. Beiträge-Tabellen und KI-Absätze pro Kapitel ausfüllen, Anhang A aktualisieren.
8. **Zum Schluss:** in `main.tex` die Zeile `% \todoaus` zu `\todoaus` ändern.
   Dann sind vergessene Platzhalter unsichtbar — besser aber vorher mit `grep`
   prüfen, dass keiner mehr übrig ist.

## Mindestwortzahl prüfen

Kapitel 1 braucht ohne den Unterabschnitt *Beiträge* mindestens 150 Wörter
(neues Projekt):

```bash
export PATH=~/texlive/2026/bin/universal-darwin:$PATH
detex main.tex | wc -w
```

## Rechtschreibung

```bash
brew install hunspell
hunspell -d de_DE -t -l main.tex | sort -u
```
