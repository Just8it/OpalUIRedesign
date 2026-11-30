# Datenschutzerklärung für OPAL Redesign

Stand: 30. November 2026 · Funktionen der Version 0.3.2

OPAL Redesign verarbeitet Kursinformationen und persönliche Einstellungen auf deinem Gerät. Das Projekt betreibt dafür keinen eigenen Server. Es enthält keine Werbung, keine Telemetrie und keine Analyse des Nutzungsverhaltens für den Entwickler. Alle Zusatzfunktionen sind nach der Installation ausgeschaltet. Für OPAL-Funktionen und Mensa-Speisepläne, die du einschaltest, entstehen Netzwerkverbindungen.

## Projekt und Kontakt

OPAL Redesign ist ein unabhängiges Open-Source-Projekt von [Just8it](https://github.com/Just8it). Fragen zum Projekt kannst du über das [GitHub-Repository](https://github.com/Just8it/OpalUIRedesign) stellen. GitHub-Issues sind öffentlich: Veröffentliche dort keine Zugangsdaten, privaten Kursinhalte oder unbereinigten Datenexporte.

Diese Erklärung beschreibt die Erweiterung. Für den Besuch von GitHub, OPAL, Hochschul-Anmeldeseiten und Add-on-Plattformen gelten zusätzlich die Datenschutzhinweise der jeweiligen Betreiber.

## Einrichtung und Standardeinstellungen

Beim ersten Öffnen der OPAL-Startseite zeigt die Erweiterung eine Einrichtung. Dort bestätigst du getrennt, dass du die Nutzungshinweise akzeptierst und diese Datenschutzerklärung zur Kenntnis genommen hast. Diese Bestätigung ist keine Einwilligung in eine Datenverarbeitung. Anschließend entscheidest du für jede Funktion einzeln:

| Funktion | Was dabei passiert |
| --- | --- |
| Kursansicht | Ruft beim Öffnen eines Kurses dessen Seiten bei OPAL ab und speichert die Kursstruktur lokal. |
| Kursdateien vorladen | Ruft Seiten deiner favorisierten Kurse, die zu anstehenden Kalenderterminen passen, im Hintergrund bei OPAL ab. |
| Neu in deinen Kursen | Zeigt auf der Startseite Dateien, die seit dem ersten Einlesen hinzugekommen sind. |
| Fristen erkennen | Liest Abgabe-, Einschreibe- und Prüfungsfristen aus geladenen OPAL-Seiten und speichert sie lokal. |
| Mensa | Ruft Speisepläne beim Studentenwerk Dresden ab, solange das Mensa-Widget eingeblendet ist. |

Bis du eine Funktion einschaltest, bleibt sie aus. Schließt du die Einrichtung vor der Bestätigung, speichert die Erweiterung nichts dazu und fragt beim nächsten Besuch erneut. Eine automatisierte Durchsuchung des gesamten OPAL-Kurskatalogs bietet die Erweiterung nicht an.

## Welche Daten auf deinem Gerät verarbeitet werden

| Bereich | Daten und Zweck |
| --- | --- |
| Einstellungen | Sprache, Darstellung, Farben, Dashboard-Anordnung, sichtbare Widgets und Funktionsoptionen für deine persönliche Oberfläche. Dazu gehören deine Auswahl in der Einrichtung sowie Stand und Zeitpunkt deiner Bestätigung der Nutzungshinweise und, falls erteilt, deiner Zustimmung zur optionalen Übergabe an Goodtype. |
| Suche und Navigation | Kurs-, Ordner-, Seiten- und Dateinamen, Links, Kennungen, Zuordnungen sowie Besuchs- und Indexierungsinformationen für Suche und Navigation. |
| Kursansichten | Zwischengespeicherte Kursstrukturen, Materiallisten, Mitteilungen und aufbereitete Seiteninhalte, teilweise als HTML, für die Kursanzeige und eine schnelle Wiederherstellung. Darin können Namen oder andere personenbezogene Angaben aus OPAL enthalten sein. |
| Lernfortschritt | Erledigte oder übersprungene Einheiten, eigene Kursübersichten und Informationen zum Erkennen neuer oder geänderter Materialien. Diese Markierungen sind lokal und keine offiziellen Leistungsnachweise. |
| Kalender und Fristen | Importierte und selbst angelegte Termine, etwa Titel, Zeiten, Orte, Beschreibungen und Wiederholungen, sowie aus OPAL erkannte Fristen. Kalenderdateien werden im Browser eingelesen. |
| Mensa | Bevorzugte Mensen und favorisierte Gerichte. Abgerufene Speisepläne werden für die Anzeige im Arbeitsspeicher zwischengespeichert. |

Einstellungen und Kursdaten liegen im lokalen Erweiterungsspeicher des Browserprofils (`storage.local`). Der Suchindex liegt in der IndexedDB-Datenbank `OpalSearchIndex` der Erweiterung. Eine eigene Cloud-Synchronisierung gibt es nicht.

Der Suchindex enthält Metadaten und Links, keine vollständigen heruntergeladenen Dokumente wie PDFs. Das schließt die oben genannten zwischengespeicherten Inhalte von Kursseiten nicht aus. Dateien, die du öffnest oder herunterlädst, werden zusätzlich durch OPAL und deinen Browser verarbeitet.

## Netzwerkverbindungen und externe Dienste

**OPAL:** Die Erweiterung liest geladene Seiten unter `https://bildungsportal.sachsen.de/opal/`. Weitere OPAL-Seiten ruft sie nur für eingeschaltete Funktionen oder auf deine Aktion hin ab, etwa „Jetzt aktualisieren“ in den Einstellungen. Dafür verwendet sie HTTP-Anfragen. Ist das Vorladen von Kursdateien eingeschaltet, geschieht das auch im Hintergrund. Hintergrundabrufe laufen nacheinander, brechen bei Verbindungsproblemen oder abgelaufener Sitzung ab und enden spätestens nach dem laufenden Kurs, wenn du die Funktion ausschaltest. Der Browser nutzt dabei deine bestehende OPAL-Sitzung. OPAL erhält die üblichen Anfragedaten, etwa IP-Adresse, Zeitpunkt, angefragte Adresse und erforderliche Sitzungsinformationen. Kursdaten werden nicht an einen Projektserver gesendet.

**Anmeldung und TUfast:** Die Anmeldung erfolgt über OPAL beziehungsweise die zuständige Hochschule. OPAL Redesign gestaltet vorhandene Anmeldeelemente um und kann Aktionen einer installierten TUfast-Erweiterung auslösen. Es führt keinen eigenen Zugangsdaten-Speicher. Für die eigenständigen Funktionen von TUfast gelten dessen Datenschutzhinweise.

**Mensa:** Nur wenn das Mensa-Widget eingeblendet ist, wird für Speisepläne `https://api.studentenwerk-dresden.de/openmensa/v2/` kontaktiert. Die Anfrage enthält die ausgewählte Mensa und das Datum; der Dienst erhält technisch bedingt auch Verbindungsdaten wie deine IP-Adresse. OPAL-Kursdaten und deine Liste favorisierter Gerichte werden dafür nicht mitgesendet. Die Auswahl favorisierter Gerichte erfolgt lokal.

**Links, Installation und Updates:** Beim Öffnen externer Links gelten die Bedingungen der Zielseite. Downloads von GitHub sowie Installation und gegebenenfalls Updates über Browser-Plattformen werden von deren Betreibern verarbeitet. Die Erweiterung führt keinen eigenen Update- oder Statistikserver. Ob diese unabhängigen Dienste Daten außerhalb der EU oder des EWR verarbeiten, richtet sich nach deren Datenschutzinformationen.

## Optionale Übergabe an Goodtype

„An Goodtype senden“ ist standardmäßig ausgeschaltet. Die Funktion ist nicht Teil der Einrichtung, und eine erneute Bestätigung der Nutzungshinweise schaltet sie nie ein. Einschalten lässt sie sich nur in den Einstellungen, nach einer eigenen, ausdrücklichen Zustimmung; in Firefox fragt zusätzlich der Browser selbst nach der optionalen Berechtigung zur Datenübermittlung (`websiteContent`). Lehnst du eine der beiden Abfragen ab, bleibt die Funktion aus.

Ist sie eingeschaltet, zeigt die Kursansicht bei PDF-Dateien und die Suche bei PDF-Ergebnissen eine Schaltfläche. Ein Klick darauf verarbeitet genau eine Datei:

1. Dein Browser lädt die PDF-Datei mit deiner bestehenden OPAL-Sitzung von OPAL herunter, wie bei jedem anderen Download. Er speichert sie als `Goodtype/<Zufallsname>.pdf` in deinem Download-Ordner; der Name besteht aus 16 zufälligen Hexadezimalzeichen.
2. Sobald der Download begonnen hat, öffnet die Erweiterung einen lokalen `goodtype://`-Link. Dein Betriebssystem gibt ihn an das Programm Goodtype auf diesem Gerät weiter; der Browser fragt dabei in der Regel, ob er die externe Anwendung öffnen darf.

Der Link enthält nur: eine Formatversion, den Verweis auf die lokale Datei (ihren Zufallsnamen), die numerische Kurs-ID, den Kursnamen, den Dateititel (beide gekürzt auf höchstens 200 Zeichen) und, soweit vorhanden, die erkannte Kategorie (etwa Vorlesung oder Übung) und die Eintragsnummer. Er enthält keine OPAL-Adressen, keine Zugangs- oder Sitzungsdaten und keine Daten aus dem Suchindex.

Die Übergabe an Goodtype erfolgt lokal, ohne Upload an einen Server; der Entwickler erhält keinen Zugriff auf die Datei oder die übergebenen Angaben. Die Erweiterung übergibt nichts im Hintergrund oder gesammelt: ein Klick, eine Datei. Goodtype ist ein eigenständiges Programm außerhalb dieser Erweiterung; was es mit der Datei macht, richtet sich nach Goodtype selbst.

Lokal gespeichert werden nur der Schalter (ein oder aus) sowie Version und Zeitpunkt deiner Zustimmung. Beides ist nicht Teil des Einstellungsexports und wird beim Import nicht übernommen; „Alle Daten zurücksetzen“ löscht es. Ausschalten beendet die Funktion sofort; in Firefox schaltet auch das Entziehen der Berechtigung unter `about:addons` sie aus. Die Löschfunktion der Erweiterung entfernt weder heruntergeladene PDF-Dateien noch Inhalte, die du in Goodtype eingefügt hast.

## Berechtigungen

- **Speicher (`storage`):** Einstellungen, Kalender, Fortschritt und zwischengespeicherte Daten lokal ablegen.
- **Downloads (`downloads`):** angeforderte Datei-Downloads und Datenexporte auslösen, bei eingeschalteter Übergabe an Goodtype auch den Download der gewählten PDF-Datei in den Ordner `Goodtype`.
- **Nur Firefox, optional (`websiteContent`):** Berechtigung zur Datenübermittlung für die Übergabe an Goodtype. Firefox fragt sie erst beim Einschalten der Funktion ab; ohne sie bleibt die Funktion aus.
- **Zugriff auf OPAL:** Inhalte für die neue Oberfläche lesen und OPAL-Funktionen aufrufen.
- **Zugriff auf die Mensa-API:** Speisepläne abrufen.

Diese Berechtigungen erlauben keinen allgemeinen Zugriff auf beliebige Webseiten. Im Firefox-Manifest ist die erforderliche Datensammlung mit `none` angegeben; `websiteContent` ist nur als optionale Berechtigung für die Übergabe an Goodtype eingetragen. Das bedeutet nicht, dass die Erweiterung ohne lokale Datenverarbeitung oder ohne die beschriebenen Funktionsanfragen auskommt.

## Speicherung, Export und Löschung

Einstellungen, Kalender, Lernfortschritt und Kursansichten bleiben grundsätzlich bis zur Änderung oder Löschung im Browserprofil. Für diese Daten gibt es keine allgemeine automatische Löschfrist.

Beim Aufbau oder Aktualisieren des Suchindex wird höchstens einmal täglich eine Bereinigung angestoßen: Indexeinträge werden nach mehr als 120 Tagen seit dem letzten Besuch oder der letzten Indexierung entfernt. Zusätzlich werden Einträge auf 3.000 begrenzt. Katalogeinträge aus früheren Versionen werden bei der nächsten Bereinigung gelöscht. Läuft keine Indexierung, kann die Bereinigung später erfolgen. Diese Regeln gelten für den Suchindex, nicht für sämtliche lokalen Daten.

In den Erweiterungsoptionen kannst du den Suchindex separat oder alle lokalen Erweiterungsdaten löschen. Auf geöffneten OPAL-Seiten können Daten noch im Arbeitsspeicher vorhanden sein oder bei weiterer Nutzung erneut geladen werden. Schließe diese Seiten und deaktiviere die Erweiterung, wenn du die Verarbeitung beenden möchtest. Eine Deinstallation entfernt die Erweiterungsdaten nach den Regeln des Browsers.

Einstellungen und unterstützte lokale Daten sowie der Suchindex lassen sich über getrennte Exportfunktionen als JSON herunterladen. Diese Exporte können persönliche Angaben, Kursinhalte und OPAL-Links enthalten und werden von der Erweiterung nicht zusätzlich verschlüsselt. Sichere sie entsprechend. Heruntergeladene Dateien, eigene Sicherungen, Browser-Backups und Daten bei OPAL werden durch die Löschfunktion der Erweiterung nicht entfernt.

## Datenschutzrechtliche Einordnung und deine Rechte

Die Verarbeitung dient den von dir verwendeten Funktionen; der Entwickler erhält dadurch keinen Zugriff auf deinen lokalen Datenbestand. Soweit hierfür eine Verarbeitung personenbezogener Daten durch einen Verantwortlichen vorliegt, ist die dafür einschlägige Rechtsgrundlage gesondert zu bestimmen. Für zur Bereitstellung einer vereinbarten Funktion erforderliche Verarbeitungen kommt Art. 6 Abs. 1 Buchst. b DSGVO in Betracht. Eine Installation oder das Einschalten einer Option ist nicht automatisch eine Einwilligung für beliebige weitere Zwecke. Die Anforderungen an einen Zugriff auf Endgeräte nach § 25 TDDDG sind davon zu unterscheiden.

Soweit die gesetzlichen Voraussetzungen vorliegen, hast du Rechte auf Auskunft, Berichtigung, Löschung, Einschränkung der Verarbeitung und Datenübertragbarkeit. Gegen Verarbeitungen aufgrund berechtigter Interessen kannst du Widerspruch einlegen; eine erteilte Einwilligung kannst du für die Zukunft widerrufen. Außerdem kannst du dich bei einer zuständigen Datenschutzaufsichtsbehörde beschweren. Die Erweiterung trifft keine automatisierten Entscheidungen mit rechtlicher oder vergleichbar erheblicher Wirkung.

Viele lokale Daten kannst du selbst über die Optionen verwalten. Für Auskünfte oder Löschungen zu OPAL, GitHub oder anderen eigenständigen Diensten ist der jeweilige Betreiber zuständig. Lokale Verarbeitung macht diese Daten nicht anonym: Der Schutz hängt auch von deinem Gerät, Browserprofil und deinen Sicherungen ab.

## Chrome Web Store: Limited Use

Die Nutzung von Nutzerdaten durch OPAL Redesign entspricht der Chrome-Web-Store-Richtlinie zu Nutzerdaten (User Data Policy), einschließlich der Anforderungen zur eingeschränkten Nutzung (Limited Use).

OPAL Redesign’s use of user data complies with the Chrome Web Store User Data Policy, including the Limited Use requirements.

## Änderungen und weiterführende Informationen

Bei geänderten Funktionen wird diese Erklärung im Repository angepasst. Der Stand in einem heruntergeladenen Release kann von der aktuellen Repository-Fassung abweichen.

Grundlagen: [Informationspflichten nach der DSGVO](https://www.datenschutz.sachsen.de/informationspflichten.html), [§ 25 TDDDG](https://www.gesetze-im-internet.de/ttdsg/__25.html) und [Mozilla Add-on Policies](https://extensionworkshop.com/documentation/publish/add-on-policies/).
