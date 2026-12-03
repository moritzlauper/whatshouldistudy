# Welche Antworten und Gewichtungen führen zu welchem Studienfeld?

Der private Monatsbericht umfasst alle 80 Studienfelder. Er beginnt mit der Einführung der Gruppenmessung. Für November 2026 liegen [die damaligen Profil- und Ranghäufigkeiten](NOVEMBER-2026.md) vor. Antwortmuster, Paarvergleiche und Vorauswahlen lassen sich daraus rückwirkend nicht bestimmen.

```sh
npm run usage:report -- 2026-12 --dashboard
```

Die Schweiz ist voreingestellt. `--study-site=de`, `at` oder `global` wechselt die Stichprobe. Im lokalen Dashboard filtert «Studienfeld» die fachbezogenen Tabellen. Die HTML-Datei enthält nur freigegebene Gruppenwerte. Sie funktioniert offline. Der vorhandene Parameter `--programme-site=ch` filtert unabhängig davon die Tabelle zu konkreten Studiengängen.

## Muster und Vergleichsgruppen

- Die Grundhäufigkeit ist der Anteil aller geeigneten Ergebnisaufrufe mit einem bestimmten ersten Feld. Der Bericht vergleicht damit den Anteil dieses Felds bei einem bestimmten Muster. Umgekehrt zeigt er den Anteil eines Musters unter den ersten Plätzen des Felds. Ein häufiges Muster kann für ein Feld wenig spezifisch sein.
- Ein Muster beschreibt die höchstbewertete der 15 Tätigkeitsskalen, das höchstbewertete beantwortete Schulfach oder beides zusammen. Gleichstände haben eigene Kategorien. Zusätzlich prüft der Bericht ein vorab festgelegtes Merkmalspaar je Feld. Es besteht aus der stärksten Tätigkeitsskala und dem stärksten Schulfach seines hinterlegten Fachprofils. Bei gleichen Fachgewichten entscheidet die Reihenfolge des Instrumentes. «Hoch» entspricht einem Mittelwert beziehungsweise einer Schulfachbewertung ab 4 von 5. Fehlende Schulfächer sind eine eigene Kategorie.
- Das Merkmalspaar wird bei allen ersten Plätzen eines Felds und bei einer Zufallsstichprobe der übrigen Aufrufe gezählt. Jeder geeignete Aufruf dient als Kontrolle für genau eines der 79 übrigen Felder. Die Anteile sind innerhalb der jeweiligen Gruppe zu lesen. Kleine Kontrollgruppen bleiben häufig unsichtbar.
- Analysiert wird die ungefilterte fachliche Rangliste des normalen Produkts. Die Zahlen gelten für bearbeitete eigene Bögen mit anschließendem Ergebnisaufruf im selben Tab. Auffällige und flache Profile sowie reine Datenresultate sind vom Modellvergleich ausgeschlossen. Direkte Wiederaufrufe, Zahlungsrückkehr, geteilte Ergebnisse und Beratungssitzungen liefern keine zusätzlichen Paare. Ein erneutes Bearbeiten mit erneutem Ergebnisaufruf kann einen weiteren Vergleich liefern.

## Gewichtung und Güte

Im Standard zählt jede der 15 Tätigkeitsskalen und jedes beantwortete Schulfach einmal in der gemeinsamen Pearson-Korrelation mit dem Fachprofil. Variante A zählt jede Tätigkeitsskala zweimal, Variante B jedes beantwortete Schulfach zweimal. Mittelwerte, Streuungen und Kreuzprodukte werden jeweils gewichtet. Fehlende Fächer werden in allen Varianten ausgelassen. Das echte Ergebnis liefert die regulären Ränge. Beide Vergleichsranglisten entstehen lokal aus denselben ungerundeten Antworten und beeinflussen das sichtbare Ergebnis nicht.

Der Bericht zeigt pro bisherigem erstem Feld Anteil stabiler erster Plätze und die neuen Spitzenfelder. Zusätzlich zeigt er für jede Variante, wie viele der ersten drei Felder erhalten bleiben. Auf der Abschlusskarte kann man vor dem Ergebnis freiwillig ein bereits erwogenes Feld nennen. Für Platz 1 und Top 3 werden vier gepaarte Ausgänge gezählt. Besonders aussagekräftig ist, wie viele Treffer nur die neue bzw. nur die bisherige Gewichtung erzielt. Der Nenner ist jeweils die Zahl der vergleichbaren Aufrufe mit Vorauswahl. Ihre Wahl kann auf früheren Erfahrungen mit dem Test beruhen. Für Passung zum Curriculum, Zufriedenheit und Studienerfolg braucht es eigene Kriterien und eine geeignete Stichprobe.

### Synthetische Gegenprüfung

3 000 unabhängig und gleichverteilt erzeugte vollständige Antwortmuster, Seed 20261201, korrekt beantwortete Kontrollfragen. Die Kontrollrechnung mit der aktuellen Gewichtung reproduzierte in allen 3 000 Fällen das reguläre erste Feld. Die Doppelgewichtung der Tätigkeiten wechselte bei 1 170 Mustern (39,0 %) den ersten Platz, die der Schulfächer bei 927 (30,9 %). Alle drei bisherigen Spitzenfelder blieben bei 961 bzw. 1 132 Bögen unter den ersten drei. Die Simulation beschreibt die Empfindlichkeit des Verfahrens. Sie schätzt weder die Wechselrate bei Ratsuchenden noch die Güte einer Variante. Reproduzierbar mit `node scripts/check-study-weights.ts`.

Bei gezielten Testmustern erhielten hervorgehobene Skalen und Fächer eine 5. Sonstige Tätigkeiten erhielten je Skala 2, 3, 4, sonstige Schulfächer eine 3. Beide Kontrollen waren korrekt, Reihenfolge-Seed 42.

| Hervorgehobene Merkmale | Standard | Tätigkeiten ×2 | Schulfächer ×2 |
|---|---|---|---|
| Sozialwissenschaftliche Forschung, Gesellschaft, Unterrichtssprache | Soziologie | Soziologie | Soziologie |
| Beraten, Unterrichten, Gesellschaft, Geschichte | Religionswissenschaft | Bildung | Religionswissenschaft |
| Ingenieurwesen, Mathematik, Physik | Astronomie | Astronomie | Astronomie |
| Gestaltung, Medien, Kunst, Musik | Filmproduktion | Filmproduktion | Filmproduktion |
| Finanzen, Wirtschaft, Mathematik | Finanz- und Rechnungswesen | Finanz- und Rechnungswesen | Finanz- und Rechnungswesen |
| Medizinische Forschung, Biologie, Chemie | Pharmazie | Pharmazie | Pharmazie |

## Ausfüllen, Zeit und interne Konsistenz

Ein Bearbeitungsabschnitt beginnt mit der ersten Interaktion im Formular. Tab ausblenden, Fensterfokus verlieren, zur Datenansicht wechseln oder die Seite verlassen beendet ihn. Seit dem 3. Dezember 2026 zählt ein Abschnitt nur, wenn darin mindestens eine Antwort gesetzt, geändert oder entfernt wurde. Vorher erzeugte schon ein Klick auf «Mein Resultat» bei einem fertigen Bogen einen Abschnitt mit 61 Antworten und weniger als einer Minute. Die neuen Abschnitte stehen unter einer eigenen Kennung (`answering` statt `visit`), damit sich die beiden Zählweisen nicht vermischen. Ältere Browser mit der alten Kennung werden abgewiesen. Nach 60 Sekunden ohne weitere Interaktion wächst die aktive Zeit bis zur nächsten Eingabe nicht weiter. Beim Fortsetzen beginnt gegebenenfalls ein neuer Abschnitt. Gezählt wird der vorhandene Endstand von 61 Tätigkeits-, Kontroll- und Schulfragen, auch beim Fortsetzen eines gespeicherten Bogens. Die Anzeige summiert keine Zeit über mehrere Besuche derselben Person. Browserabbrüche und Verbindungsfehler können Beobachtungen ausfallen lassen. Wer auf der Datenschutzseite die Messung ausschaltet, sendet auch diese Gruppen nicht.

Für die interne Konsistenz wird bei jedem geeigneten Aufruf eine der 15 Skalen zufällig ausgewählt. Sind alle drei Items beantwortet, trägt der Bogen zufällig zu genau **einer** von vier Häufigkeitsverteilungen bei (Item 1, 2, 3 oder Summenwert). Für jede Skala gilt dieselbe Einschlussregel in allen vier Zufallsarmen. Aus den vier Stichprobenvarianzen wird Alpha als 1,5 × (1 − Summe der drei Itemvarianzen / Varianz des Summenwerts) geschätzt. Ab mindestens 30 Beobachtungen je Arm und positiver Summenvarianz wird die Schätzung ausgewiesen. Sie kann wegen der getrennten Stichproben stark schwanken und ist bei geringem Monatsvolumen oft noch nicht ausweisbar. Die Zähler erlauben weder eine Rekonstruktion einzelner Bögen noch eine nachträgliche Faktorenanalyse.

## Speicherung und Lesart kleiner Gruppen

Die App schreibt getrennte Monatszähler nach Website und Verfahrensversion. Jede Übertragung enthält eine zulässige Kategorie. Der neue Messpfad verwendet keine Cookies, Browserkennung, Kaufkennung, Namen, Freitexte, Antwortvektoren oder Ereigniszeitstempel. Der Hostinganbieter verarbeitet Verbindungsdaten. Abrufbar sind nur die Gruppenergebnisse mit dem vorhandenen Administratorzugang. Die Datenbank löscht die Monatszähler 90 Tage nach Monatsende. Bereits freiwillig abgegebene Einzelbögen behalten ihre bestehende Frist. Die frühere Einreichung ist geschlossen.

Positive Zellgrössen unter fünf sind auch mit `--min=1` verborgen. Grössere Zahlen werden als Bereiche von fünf angezeigt. Ein fehlender Wert umfasst null, zu wenige Beobachtungen oder einen Zeitraum ohne Messung. Prozentbereiche berücksichtigen die Rundung von Zähler und Nenner. Dadurch können angezeigte Gruppenbereiche in der Summe vom Gesamtbereich abweichen. Es handelt sich um deskriptive Nutzungsdaten mit möglicher Selbstselektion und wiederholten Bearbeitungen.
