# Wie häufig erscheinen welche Interessen und Studienfelder?

Prüfung vom 1. Dezember 2026. Grundlage sind die geschützten November-Monatszähler (UTC) mit `npm run usage:report -- 2026-11 --min=1`, die 30 Schweizer Tagesberichte, der Code der Auswertung und synthetische Fragebögen. Die Monatszähler enthalten keine Antworten und keine Länderaufteilung. Die Daten gelten für die erfassten Sites zusammen. Schweizer Tagesgrenzen können am Monatsrand um eine Stunde abweichen.

## Befund

Soziologie und Sozialwissenschaften belegt 43 von 182 erfassten ersten Plätzen (23,6 %), Theologie und Religionswissenschaft 10 (5,5 %). In den ersten drei erscheinen sie bei 45 (24,7 %) bzw. 31 (17,0 %) Resultataufrufen. Darstellende Künste belegt 20 erste Plätze, bildende Kunst 14. Bei den hinteren beiden Plätzen fallen Bildung und Liberal Arts besonders auf. Es gibt konkrete Hinweise, dass breit gefasste Antworten einzelne Fächer nach oben bringen. Wie oft das bei unabhängigen Personen zu einer fachlich unpassenden Empfehlung führte, ist aus diesen Daten offen.

## Was gezählt wurde

- 186 Aufrufe eigener Resultate. Bei 182 ist eine Profilklasse mit je drei Feldern vorhanden (546 Platzierungen). Vier Aufrufe tragen keine auswertbare Feldzuordnung. Die Ursache ist im Bericht nicht enthalten.
- 176 Profile basieren auf dem Fragebogen, sechs auf Fragebogen plus Import. Bei 14 wurde das Antwortmuster als auffällig markiert (acht bzw. sechs). Für 168 liegt ein dreistelliger Code vor, verteilt auf 25 der 120 möglichen Codes.
- Die 127 zunächst ausgeblendeten Kombinationen sind Gruppen aus Basis, Code, Platz und Fach. Für diese Prüfung wurden alle 153 Gruppen berücksichtigt. Die Zähler verknüpfen die drei Plätze eines einzelnen Aufrufs nicht miteinander.
- 147 von 153 Gruppenzählern haben einen geraden Wert. In der damaligen Ergebnisansicht löste das Nachladen der Fachstatistik eine Neuberechnung und damit potenziell einen weiteren Zählaufruf aus. Zusätzlich zählt ein erneuter Seitenaufruf. Eine nachträgliche Division durch zwei wäre unbegründet.
- 20 der 43 ersten Plätze für Soziologie entfielen auf den 25. November (Schweizer Zeit), bei 24 Resultataufrufen an diesem Tag. Allein diese 20 machen knapp die Hälfte des Monatsergebnisses aus. 20 der 32 SEI-Aufrufe fielen ebenfalls auf diesen Tag. Auch ausserhalb dieses Tages gab es 23 erste Plätze für Soziologie. Individuelle Testläufe, Wiederholungen und unterschiedliche Personen sind nicht unterscheidbar.

## Holland-Codes

Nenner für beide Beobachtungsspalten sind die 168 Aufrufe mit Drei-Buchstaben-Code. Die Buchstaben stehen für praktisch-technisch (R), forschend (I), künstlerisch (A), sozial (S), unternehmerisch (E) und ordnend-verwaltend (C).

| Typ | An erster Stelle | Irgendwo im Code | Erste Stelle, zufällige vollständige Antworten |
|---|---:|---:|---:|
| R | 2 (1,2 %) | 16 (9,5 %) | 11,1 % |
| I | 30 (17,9 %) | 121 (72,0 %) | 13,0 % |
| A | 44 (26,2 %) | 104 (61,9 %) | 15,4 % |
| S | 80 (47,6 %) | 154 (91,7 %) | 18,5 % |
| E | 4 (2,4 %) | 87 (51,8 %) | 14,9 % |
| C | 8 (4,8 %) | 22 (13,1 %) | 27,1 % |

SEI allein macht 32/168 (19,0 %) aus. Der Abgleich aller 120 idealtypischen Profile (alle Tätigkeiten und Schulfächer eines Typs einheitlich mit 5, 4, 3 bzw. 1 bewertet) liefert 120-mal den konstruierten Code. Sämtliche Codes sind also erreichbar. Eine Gleichverteilung bei Ratsuchenden ist kein Gütekriterium. Für einen Vergleich mit der Zielbevölkerung bräuchte man eine unabhängige, passend rekrutierte Vergleichsstichprobe.

Im Test geht je Grundinteresse ein Mittelwert aus drei Aktivitäten ein und je beantwortetem Schulfach ein Einzelwert. R umfasst fünf Aktivitätsskalen und ein Schulfach, I zwei und sechs, A zwei und vier, S zwei und eins, E drei und eins, C eins und eins. Ein einziges Schulfach kann deshalb für C die Hälfte des Typwerts ausmachen. Verschiedene Streuungen und die feste Reihenfolge R–I–A–S–E–C bei exaktem Gleichstand können die Positionen beeinflussen. Selbst bei identischen Antwortwahrscheinlichkeiten aller Fragen gewinnen die Typen unterschiedlich oft. Der starke Novemberüberschuss für S und die geringe Häufigkeit von C zeigen jedoch in eine andere Richtung als die Zufallsantworten. Auswahl der Besucher, Iteminhalte, fehlende Antworten und Mehrfachaufrufe bleiben als Erklärungen offen. [Zusammenfassung der Skalen](../../lib/engine/questionnaire.ts) · [Zuordnung der Schulfächer](../../lib/taxonomy/basic-interests.ts)

## Wie die Felder nach oben kommen

Der Fragebogen vergleicht das Muster aus 15 Grundinteressen und bis zu 14 Schulfächern mit den Profilen der 80 Studienfelder. Entscheidend ist die Korrelation der Profile. Der Holland-Code ist eine gröbere Zusammenfassung derselben Person. SEI kann daher zu verschiedenen ersten Plätzen führen. Für das idealtypische SEI-Profil liegt Psychologie vorn; bei den realen SEI-Aufrufen sind es 24-mal Soziologie, sechsmal Religionswissenschaft und zweimal Physik. [Fachranking](../../lib/engine/scoring.ts) · [Merkmale der Studienfelder](../../lib/taxonomy/fields.ts)

**Theologie und Religionswissenschaft.** Das Fachprofil verwendet unter anderem Geistliche, Leitende religiöser Bildungsangebote sowie Hochschullehrende für Philosophie und Religion als Berufsreferenzen. Beim Schulfach Gesellschaft werden Psychologie, Philosophie/Theologie sowie Soziologie/Anthropologie gemeinsam ausgewertet. Das Feld hat hier den standardisierten Wert +2,60, beim Unterrichten +1,85 und beim Beraten +1,56. Im Fragebogen gibt es keine Frage nach dem Interesse an Religion als Studiengegenstand. Die Berufsreferenzen liefern eine konkrete Erklärung dafür, dass Freude am Beraten und Lehren einen religionsbezogenen Studienvorschlag auslösen kann. [Berufszuordnung](../../lib/taxonomy/field-onet.ts) · [Zuordnung der Wissensgebiete](../../lib/taxonomy/basic-interests.ts)

**Soziologie und Sozialwissenschaften.** Dieses Feld ist breiter als ein einzelner Studiengang in Soziologie. Die Berufsreferenzen enthalten auch Umfrage- und Marktforschung. Hohe Werte finden sich für sozialwissenschaftliche Forschung (+1,97), das Schulfach Gesellschaft (+1,74) und die Unterrichtssprache (+1,61). So kann ein sprachlich-gesellschaftliches Muster bevorzugt hier landen. Im neutralen Zufallsvergleich kommt das Fach bei rund 1,2 % auf Platz eins. Es gibt keine allgemeine Regel, die es bei fast jedem Profil an die Spitze setzt.

**Gezielte Gegenproben.** Alle 45 Tätigkeiten und 14 Schulfächer beantwortet, keine Importe, Kontrollfragen korrekt. Neutrale Aktivitätsskalen enthalten die drei Bewertungen 2, 3, 4 (Mittelwert 3), hervorgehobene Skalen dreimal 5. Schulfächer sind neutral 3 oder hervorgehoben 5. Reihenfolge-Seed 42. Keines dieser Muster löst die Unaufmerksamkeitsmarkierung aus. Werte sind die angezeigten Punkte von 100.

| Hervorgehobene Interessen bzw. Schulfächer | Platz 1 | Platz 2 |
|---|---|---|
| Nur Schulfach Gesellschaft | Religionswissenschaft 74 | Soziale Arbeit 71 |
| Unterrichten, Beraten, Gesellschaft | Psychologie 87 | Religionswissenschaft 83 |
| Dieselben Antworten, zusätzlich Geschichte von 3 auf 5 | Religionswissenschaft 86 | Bildung 85 |
| Sozialwissenschaftliche Forschung und Gesellschaft | Psychologie 82 | Soziale Arbeit 81 |
| Dieselben Antworten, zusätzlich Unterrichtssprache von 3 auf 5 | Soziologie 85 | Philosophie 78 |
| Gestaltung, Medien, Kunst und Musik | Filmproduktion 87 | UX-Design 84 |
| Nur Schulfächer Sport und Musik | Darstellende Künste 86 | Musikproduktion 79 |

Die ersten drei Gegenproben zeigen direkt, dass Religionswissenschaft ohne spezifische Zustimmung zu religiösen Inhalten auf Platz eins kommen kann. Der Abstand zwischen Religionswissenschaft und Bildung im dritten Beispiel beträgt einen Punkt. Im November wurden die Abstände nicht gespeichert. Die Beispiele rekonstruieren keinen einzelnen November-Fall.

## Gegenproben über alle 80 Fächer

1. **Idealtypische Eingaben.** Je ein gleich stark ausgeprägtes Muster für alle 120 Holland-Codes mit `npm run validation:profiles -- --top 3`. 39 von 80 Feldern erreichen Platz eins, 62 die ersten drei. Filmproduktion gewinnt 19-mal, Geowissenschaften neunmal, Religionswissenschaft und Psychologie je sechsmal, Soziologie keinmal. Andere plausible Antwortmuster können die übrigen Fächer erreichen.
2. **Antworten ohne inhaltliche Präferenz.** 10 000 vollständige Fragebögen mit unabhängig gleichwahrscheinlichen Bewertungen 1–5 je Tätigkeit und Schulfach, korrekt beantworteten Kontrollen, ohne Import, durch die echte Auswertung. Seed 202611, LCG (1664525, 1013904223, Modulus 2³²), Tätigkeiten in INTEREST_ITEMS-Reihenfolge, dann Fächer in SUBJECT_KEYS-Reihenfolge, Reihenfolge-Seed je Fall 1 bis 10000. Alle 80 Felder erreichen Platz eins. Bei 77,6 % liegt das zweite Feld weniger als drei ungerundete Prozentpunkte hinter dem ersten. Ein zweiter Durchlauf mit vier zufällig ausgelassenen Schulfächern ergibt 18,3 % S und 26,5 % C an erster Stelle. Die November-Häufung bei S bleibt auch gegenüber dieser Variante auffällig.
3. **Gleicher Code-Mix wie im November.** 30 000 vollständige Zufallsfragebögen mit demselben Generator ab Seed 202611, ohne auffällige oder flache Profile. Für jeden der 25 beobachteten Codes wurde der Anteil eines Felds auf Platz eins bzw. in den Top drei ermittelt und mit der beobachteten Anzahl dieses Codes gewichtet. Die Summe ergibt die Vergleichswerte im Anhang. Das sind Ergebnisse eines ausdrücklich künstlichen Antwortmodells. Echte Interessen können innerhalb desselben Codes stark zusammenhängen. Die Abweichungen sind Prüfhinweise; ein Signifikanztest gegen gleich häufige Felder oder Konfidenzintervalle für unabhängige Personen wären mit diesen Beobachtungen irreführend.

Unter den 168 codierten Aufrufen landet Soziologie 43-mal auf Platz eins, im Vergleichsmodell mit identischem Code-Mix rund 4,2-mal. Für Religionswissenschaft sind es 10 gegenüber 6,4 und in den Top drei 29 gegenüber 15,5. Zwei weitere Religionswissenschaft-Platzierungen stammen aus markierten Aufrufen. Auch Bildung (41 gegenüber 6,9 Top-drei-Platzierungen), Liberal Arts (40 gegenüber 11,1) und Darstellende Künste (20 gegenüber 6,6 erste Plätze) verdienen eine inhaltliche Prüfung. Umgekehrt erscheint Archäologie bei 21 codierten Aufrufen unter den ersten drei, aber nie auf Platz eins. Die Unterscheidung zwischen «häufig empfohlen» und «häufig als beste Wahl dargestellt» ist hier entscheidend.

## Was sich fachlich prüfen lässt

Priorität haben die Trennung von Religionswissenschaft und Theologie, die Breite des Soziologiefelds sowie die Abgrenzung von Bildung, Sozialer Arbeit und Liberal Arts. Für diese Felder sollten unabhängige Fachpersonen anhand der Schweizer Bachelor- und Mastercurricula bewerten, welche Antworten eine Spitzenempfehlung tatsächlich stützen. Sinnvoll ist auch der Vergleich bei kleinen Änderungen einer einzelnen Antwort und bei fast gleichauf liegenden Feldern. Ein pauschales Heruntergewichten auf eine Zielhäufigkeit wäre mit diesen Zahlen nicht begründet.

Die Daten zeigen weder interne Konsistenz noch externe Validität, demografische Fairness oder repräsentative Interessenhäufigkeiten. Für die interne Konsistenz braucht man zusammengehörige Antworten auf die drei Items je Skala. Die Eignung eines empfohlenen Studiengangs erfordert zusätzlich unabhängige Kriterien. Freiwillig freigegebene Einzelfälle erlauben künftig eine Untersuchung der Antwortmuster; Selbstselektion und Mehrfachteilnahmen sind weiterhin möglich. Die November-Daten enthalten keine rückwirkende Zuordnung konkreter Studiengänge. [Pilotprotokoll](PILOT_PROTOCOL.md)

## Anhang: alle Studienfelder

«Alle» umfasst 182 klassifizierte Aufrufe, «Code» die 168 mit Holland-Code. Vergleichswerte beziehen sich auf 168 Modellaufrufe mit demselben Code-Mix. Top 3 schliesst Platz 1 ein.

| Fach-ID | Platz 1 alle | Top 3 alle | Platz 1 Code | Vergleich Platz 1 | Top 3 Code | Vergleich Top 3 |
|---|---:|---:|---:|---:|---:|---:|
| sociology | 43 | 45 | 43 | 4.2 | 45 | 11.7 |
| performing-arts | 20 | 24 | 20 | 6.6 | 24 | 13.7 |
| fine-arts | 14 | 20 | 14 | 6.8 | 20 | 15.3 |
| anthropology | 11 | 23 | 11 | 4.2 | 23 | 18.7 |
| religious-studies | 10 | 31 | 10 | 6.4 | 29 | 15.5 |
| music | 10 | 24 | 6 | 11.3 | 20 | 23.1 |
| nursing | 8 | 22 | 6 | 2.9 | 14 | 9.6 |
| neuroscience | 8 | 18 | 2 | 2.1 | 12 | 9.4 |
| history | 6 | 18 | 6 | 4 | 18 | 15 |
| languages | 6 | 16 | 6 | 2.9 | 16 | 14.5 |
| physics | 6 | 12 | 6 | 2.9 | 12 | 9 |
| physiotherapy | 6 | 6 | 6 | 2.6 | 6 | 8.1 |
| geography | 4 | 8 | 4 | 3.4 | 8 | 8.3 |
| pharmacy | 4 | 6 | 4 | 2 | 6 | 6.4 |
| chemical-engineering | 4 | 4 | 4 | 1.6 | 4 | 4.2 |
| education | 2 | 41 | 2 | 2 | 41 | 6.9 |
| liberal-arts | 2 | 40 | 2 | 3.2 | 40 | 11.1 |
| psychology | 2 | 21 | 2 | 2.1 | 19 | 10.2 |
| medicine | 2 | 16 | 2 | 1.8 | 10 | 6.4 |
| political-science | 2 | 8 | 2 | 3.4 | 8 | 8 |
| astronomy | 2 | 6 | 2 | 3 | 6 | 9.5 |
| statistics-data-science | 2 | 6 | 2 | 1.9 | 4 | 4.2 |
| computer-science | 2 | 4 | 2 | 0.2 | 2 | 0.9 |
| law | 2 | 2 | 2 | 0.7 | 2 | 2.1 |
| mathematics | 2 | 2 | 0 | 2.4 | 0 | 7.4 |
| public-health | 2 | 2 | 2 | 2.3 | 2 | 6.8 |
| archaeology | 0 | 21 | 0 | 8.5 | 21 | 19.9 |
| music-production | 0 | 18 | 0 | 3 | 14 | 11.4 |
| literature | 0 | 12 | 0 | 2.8 | 12 | 7.9 |
| social-work | 0 | 12 | 0 | 1.6 | 12 | 6.6 |
| aviation | 0 | 6 | 0 | 2.4 | 6 | 5.8 |
| dentistry | 0 | 6 | 0 | 3 | 2 | 7.9 |
| earth-sciences | 0 | 6 | 0 | 4.1 | 6 | 9.6 |
| linguistics | 0 | 6 | 0 | 5.7 | 6 | 16.4 |
| sports-science | 0 | 6 | 0 | 3.3 | 6 | 8.6 |
| biology | 0 | 4 | 0 | 1.9 | 4 | 6.3 |
| economics | 0 | 4 | 0 | 2.5 | 4 | 7.1 |
| marine-biology | 0 | 4 | 0 | 2.1 | 4 | 4.6 |
| aerospace-engineering | 0 | 2 | 0 | 0 | 2 | 1.2 |
| artificial-intelligence | 0 | 2 | 0 | 0.2 | 2 | 0.9 |
| business-management | 0 | 2 | 0 | 0.7 | 2 | 2.5 |
| chemistry | 0 | 2 | 0 | 2.6 | 2 | 7.7 |
| criminology | 0 | 2 | 0 | 1 | 2 | 4 |
| journalism | 0 | 2 | 0 | 0.6 | 2 | 2.9 |
| molecular-biology | 0 | 2 | 0 | 2.4 | 2 | 7.6 |
| philosophy | 0 | 2 | 0 | 3.5 | 2 | 8.1 |
| agriculture | 0 | 0 | 0 | 0.6 | 0 | 2.7 |
| animation-vfx | 0 | 0 | 0 | 0.5 | 0 | 3.2 |
| architecture | 0 | 0 | 0 | 1 | 0 | 2.6 |
| automotive-engineering | 0 | 0 | 0 | 0.1 | 0 | 0.8 |
| biomedical-engineering | 0 | 0 | 0 | 0.2 | 0 | 1 |
| civil-engineering | 0 | 0 | 0 | 0.2 | 0 | 0.9 |
| cognitive-science | 0 | 0 | 0 | 5.1 | 0 | 12.4 |
| computer-engineering | 0 | 0 | 0 | 0.2 | 0 | 1 |
| culinary-arts | 0 | 0 | 0 | 2.6 | 0 | 6.2 |
| cybersecurity | 0 | 0 | 0 | 0.3 | 0 | 0.9 |
| electrical-engineering | 0 | 0 | 0 | 0.1 | 0 | 0.5 |
| energy-engineering | 0 | 0 | 0 | 0.1 | 0 | 1.1 |
| entrepreneurship | 0 | 0 | 0 | 0.2 | 0 | 1.9 |
| environmental-science | 0 | 0 | 0 | 1.6 | 0 | 5.8 |
| fashion-design | 0 | 0 | 0 | 1.6 | 0 | 6.2 |
| film-production | 0 | 0 | 0 | 1.5 | 0 | 4.8 |
| finance-accounting | 0 | 0 | 0 | 1 | 0 | 2.9 |
| game-design | 0 | 0 | 0 | 1 | 0 | 2.9 |
| graphic-design | 0 | 0 | 0 | 0.5 | 0 | 2.6 |
| hospitality-tourism | 0 | 0 | 0 | 0.4 | 0 | 1.1 |
| industrial-design | 0 | 0 | 0 | 1.5 | 0 | 4.6 |
| industrial-engineering | 0 | 0 | 0 | 0.3 | 0 | 1.3 |
| information-systems | 0 | 0 | 0 | 0.2 | 0 | 0.9 |
| logistics | 0 | 0 | 0 | 0.1 | 0 | 0.4 |
| marketing | 0 | 0 | 0 | 0.8 | 0 | 3.5 |
| materials-science | 0 | 0 | 0 | 1.7 | 0 | 4.7 |
| mechanical-engineering | 0 | 0 | 0 | 0.3 | 0 | 0.6 |
| media-communication | 0 | 0 | 0 | 0.6 | 0 | 4.1 |
| nutrition | 0 | 0 | 0 | 1.7 | 0 | 5 |
| robotics-mechatronics | 0 | 0 | 0 | 0.1 | 0 | 0.3 |
| urban-planning | 0 | 0 | 0 | 0.5 | 0 | 1.9 |
| ux-design | 0 | 0 | 0 | 0.3 | 0 | 2.2 |
| veterinary-medicine | 0 | 0 | 0 | 1.1 | 0 | 4.4 |
| zoology | 0 | 0 | 0 | 1.6 | 0 | 5.9 |
