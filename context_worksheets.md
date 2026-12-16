# Kontext: Übungsseite und Challenges

Dieses Dokument beschreibt den aktuellen Rahmen der eigenständigen Übungsseite [practice.html](./practice.html). Der separate Visualisierer und sein Lernmodus sind in [context.md](./context.md) beschrieben.

## Ziel

Die Übungen begleiten den Übergang vom unterstützten Erarbeiten zum selbstständigen Lösen von Aufgaben zu digitalen Codierungen. Lernende üben beide Richtungen, erhalten unmittelbare Rückmeldungen und steigern Schwierigkeit und Selbstständigkeit schrittweise. Die Challenges bieten davon unabhängig kurze Spiele gegen die Zeit.

## Inhalt

Die Übersicht enthält vier Bereiche mit je zwei Aufgabenstellungen:

| Bereich | Aufgabenstellungen | Schwierigkeit und Inhalt |
|---|---|---|
| Binärzahlen | Binär → Dezimal; Dezimal → Binär | Vorzeichenlose Zahlen; neue Aufgaben mit 4, 8 beziehungsweise 10 Bit. Bei Dezimal → Binär ist die genaue Bitzahl einschliesslich führender Nullen einzugeben. |
| Weitere Zahlensysteme | Dezimal ↔ Hexadezimal; Dezimal ↔ Basis n | Je Aufgabe wird die Richtung zufällig gewählt und in der Aufgabenüberschrift angezeigt. Dezimal/Hex verwendet Werte mit 1, 2 beziehungsweise 3 Hexstellen; die andere Aufgabenstellung wechselt zwischen Dezimal und einer Basis von 3–8 mit Werten von 1, 2 beziehungsweise 3 Dezimalstellen. |
| Farbe | Bits → Farbe; Farbe → Bits | RGB mit 24 Bit. Leicht und Mittel verwenden Hex, Schwer und höhere Stufen Binär. Vorwärts wird die Farbe mit einer eingebetteten Farbfläche und Reglern neben einer grossen Vorschau gewählt; rückwärts wird zu einem grossen Farbfeld ohne Code der Hex- oder Binärwert eingegeben. |
| Zeichen | Bits → Zeichen; Zeichen → Bits | 8 Bit, didaktisch bezeichnet als „ASCII (Windows-1252-Variante mit Umlauten)“. Leicht und ab Schwer: A–Z, a–z und 0–9; Mittel zusätzlich Umlaute und gebräuchliche Sonderzeichen. |

Die zusätzlichen Schwierigkeiten ab Schwer+ verwenden dieselben fachlichen Wertebereiche und Antwortformate wie Schwer. Alte Aufgaben-Direktlinks behalten ihr ursprüngliches Format, beispielsweise 16-Bit-Binäraufgaben, Basis-2-Aufgaben und Umrechnungen zwischen zwei nichtdezimalen Basen.

### Farbprüfung

Bei beiden Farbrichtungen wird jeder RGB-Kanal einzeln verglichen. Zugelassen sind höchstens **50** Einheiten Abweichung auf Leicht, **unter 30** auf Mittel und **unter 15** auf Schwer und darüber. Die Rückmeldung zeigt Ziel- und Eingabefarbe sowie die numerischen Abweichungen für Rot, Grün und Blau.

## Fortschritt und Wertung

Jede Aufgabenstellung hat ihren eigenen Punktestand. Eine konkrete Aufgabe gibt höchstens einmal Punkte, maximal einen Punkt. Falsche Versuche halbieren den möglichen Wert jeweils erneut. Das Einblenden eines Hilfsmittels halbiert ihn einmal zusätzlich; der Visualisierer zieht keine Punkte ab. Je bewusst leichter gewählter Stufe unter der Empfehlung halbiert sich der Wert nochmals.

Die Stufe einer Aufgabenstellung bestimmt ihre empfohlene Schwierigkeit. Beim Erreichen einer neuen Schwelle wird diese für die nächste Aufgabe automatisch erhöht; die Schwierigkeit kann auch manuell gewählt werden. Die Bereichsstufe entspricht der niedrigeren Stufe seiner beiden Aufgabenstellungen: Beide müssen die jeweilige Schwelle erreichen.

| Stufe | Schwierigkeit | Schwelle je Binär-Aufgabenstellung | Schwelle je anderer Aufgabenstellung |
|---|---|---:|---:|
| Novize | Leicht | 0 | 0 |
| Padawan | Mittel | 5 | 3 |
| Jedi | Schwer | 10 | 6 |
| Obi Wan Kenobi | Schwer+ | 15 | 9 |
| Yoda | Schwer++ | 20 | 12 |
| Luke Skywalker | Schwer+++ | 25 | 15 |
| Darth Vader | Schwer ☠ | 30 | 18 |

Die Übersicht nennt im Tooltip der Bereichsstufe die nächste Schwelle. Neue Bereichsstufen werden beim nächsten Besuch der Übersicht nacheinander animiert; ein Klick auf das Abzeichen spielt die aktuelle Animation erneut ab. Novize hat keine Animation, danach folgen zwei unterschiedliche Lichtschwerter, Sterne, Yoda, ein X-Wing und ein Todesstern mit Laser. Während der Animation ist der Tooltip ausgeblendet.

Nach der Darth-Vader-Animation werden die Punkte und die gesamte Aufgabenhistorie **nur dieses Bereichs** zurückgesetzt; ein Hinweis bestätigt den Neustart. Bereits vor der Umstellung auf diese Progression erreichte Höchststände bleiben geschützt, bis ausdrücklich eine neue Runde bestätigt wird. Unter reduzierter Bewegung werden die Animationen übersprungen.

## Hilfen, Timer und Aufgabenablauf

Auf Leicht, Mittel und Schwer stehen je nach Aufgabenstellung Hilfsmittel zur Verfügung:

- **Binärzahlen und Zahlensysteme:** Stellenwerttabelle zum gegebenen Wert mit einzeiligen Basis-Potenzen und dezimalen Stellenwerten; für eine nichtdezimale Zielbasis zusätzlich deren Stellenwerte mit Fragezeichen statt Lösungsziffern. Der Dezimal-/Hexadezimalrechner bleibt verfügbar und dient bei anderen Basen der Stellenwertrechnung.
- **Farben:** drei RGB-Regler mit Farbvorschau. Nur auf Leicht sind Kanalwerte und Grenzen hexadezimal beschriftet.
- **Zeichen:** sortierte Zeichentabelle mit Dezimal- und Hexwerten, auf Leicht und Mittel zusätzlich mit Binärwerten; ein Hinweis nennt die Startpositionen von Ziffern, Gross- und Kleinbuchstaben und erklärt bei Windows-1252 die zweite Tabellenhälfte. Beim Öffnen beginnt die sichtbare Liste bei Position 64.

Hilfsmittel übernehmen keine Ergebnisse in die Antwort. Sie schliessen sich beim Prüfen. In der Aufgabenkarte führt bei passenden Aufgaben „??“ mit erklärendem Tooltip zum Visualisierer mit den Aufgabenwerten; bei Zahlensystemaufgaben entfällt dieser Link. Vor dem Wechsel wird für die Rücknavigation eine neue Aufgabe vorbereitet. Der Übersichtslink „Codierungen interaktiv“ öffnet den interaktiven Visualisierer ohne Werteübernahme.

Bei Hexadezimalaufgaben und hexadezimalen Farbaufgaben erinnert die Hilfe zusätzlich an die dezimalen Werte der Ziffern A–F.

Ab Schwer+ steht anstelle des Hilfsmittels ein Timer. Zunächst läuft die volle Punktchance herunter; danach wird der Timer rot und der mögliche Punktwert in zehn gleichmässigen Schritten um je 10 % reduziert. Die Zeiten sind:

| Schwierigkeit | Volle Punktchance | Abzugsphase | Gesamtdauer |
|---|---:|---:|---:|
| Schwer+ | 12 s | 12 s | 24 s |
| Schwer++ | 8 s | 8 s | 16 s |
| Schwer+++ | 8 s | 8 s | 16 s |
| Schwer ☠ | 4 s | keine | 4 s |

Bei Ablauf gibt es null Punkte und einen Hinweis; der Fokus liegt auf „Nächste Aufgabe“, die manuell gestartet wird. Der gespeicherte Startzeitpunkt verhindert, dass ein Neuladen den Timer neu startet.

Antworten werden unmittelbar geprüft; falsche Antworten können vor Ablauf erneut versucht werden. Ziffern, die in der geforderten Basis nicht vorkommen, werden ausdrücklich benannt. Nach einer richtigen Antwort führt die nächste Aktion zu einer neuen Aufgabe mit anderem Ausgangswert. Aufgaben sind über Richtung, Schwierigkeit, Seed und Formatversion reproduzierbar verlinkbar; alte Direktlinks bleiben gültig.

## Challenges

Der eigene Abschnitt am Ende der Übersicht führt zu drei separaten Seiten. Challenges vergeben keine Punkte, verändern den Lernstand nicht und speichern keine Runden.

- **Dez2Bin:** sechs zunehmend grössere Dezimalzahlen durch Anklicken von acht Binärziffern umwandeln.
- **Farben raten:** zehn Hexcodes der passenden Farbe zuordnen; Zahl und Ähnlichkeit der Optionen steigen moderat.
- **Zeichen raten:** zehn gleichzeitig dezimal, hexadezimal und binär angezeigte 8-Bit-Werte dem passenden Zeichen zuordnen; Anzahl und Ähnlichkeit der Zeichen nehmen zu.

Aufgaben- und Gesamtzeit laufen mit. Bei den beiden Ratemodi erhöht jede falsche Auswahl beide Zeiten um eine Sekunde. Eine richtige Antwort öffnet automatisch die nächste Aufgabe und erhält Ton und Sternchen; der Abschluss hat einen eigenen, lauteren Ping. Die Gesamtzeit bleibt nach Abschluss bis zum Neustart stehen. Bei reduzierter Bewegung entfallen die Sternchen.

## Layout und Bedienung

- Die Übungsseite nutzt das bestehende visuelle System: ruhiger heller Hintergrund, klare Karten, gut lesbare Kontraste und responsive Anordnung.
- In der Übersicht stehen je Bereich Überschrift und Stufenabzeichen sowie darunter zwei Aufgabenstellungskarten mit Punkten und Üben-Schaltfläche. Auf breiten Ansichten stehen die Punkte rechts neben dem Aufgabentitel, mobil darunter. Der Lernstand lässt sich nach Bestätigung rechts neben „Übersicht“ zurücksetzen.
- In der Aufgabenansicht liegen Navigation, Aufgabenkarte und darunter Hilfsmittel beziehungsweise Timer. Die Karte zeigt Punktestand und **Stufe dieser Aufgabenstellung**, mögliche Punkte, Schwierigkeit, Ausgangswert, Eingabe und Rückmeldung. Der Visualisierer-Link „??“ steht bei passenden Aufgaben rechts oben innerhalb der Karte.
- Die Punkteanzeige pulsiert ab Padawan, wackelt ab Jedi zusätzlich und dreht sich ab Obi Wan Kenobi periodisch. Reduzierte Bewegung wird berücksichtigt.
- Challenges sind optisch unabhängig und mit gedecktem Orange akzentuiert; in der Challengeansicht bleiben Farben sonst zurückhaltend. Aufgabenwert und Eingabe stehen platzsparend nebeneinander, normalerweise 50:50, bei Farben 66:33 und mobil untereinander.
- Fokusführung, beschriftete Eingaben, Tastaturbedienung und verständliche Statusmeldungen sind Teil der Bedienung. Animationen sind keine Voraussetzung zum Verstehen.

## Technischer Rahmen

Die Anwendung läuft vollständig clientseitig ohne Konto. Lernstände und Aufgabenhistorie liegen im `localStorage` des jeweiligen Browserprofils; eine geräteübergreifende Synchronisierung findet nicht statt. Der gesamte Lernstand kann nach Bestätigung zurückgesetzt werden.

- [practice.js](./practice.js) und [practice-app.js](./practice-app.js): Aufgabenerzeugung, Prüfung, Fortschritt, Timer und Oberfläche.
- [practice.css](./practice.css): Übungsansicht und Stufenanimationen.
- [challenges.js](./challenges.js), [challenges-app.js](./challenges-app.js) und [challenges.css](./challenges.css): Challenge-Logik, Oberfläche und Gestaltung.
- [decoder.js](./decoder.js) und [calculator.js](./calculator.js): wiederverwendete Decodierungs- und Rechnerlogik.
- [practice.test.js](./practice.test.js) und [challenges.test.js](./challenges.test.js): automatisierte Tests der Übungs- und Challenge-Logik.
