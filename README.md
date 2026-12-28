![Greybourse, der Markt für Uhren](bilder/titel.jpg)

# Greybourse zum Mitentwickeln

Marktplatz für gebrauchte Uhren mit Clubs und Händlerbörse. Das hier ist eine **Kopie** zum Ausprobieren und Bauen. Nichts davon geht von selbst live. Was gut ist, übernimmt to6i in die echte App.

Mitmachen darf jeder. Die Rechte am Code bleiben bei to6i, eine eigene Veröffentlichung bitte vorher absprechen. Für Three.js und die Schriften gelten deren Lizenzen, sie liegen jeweils daneben.

## Direkt loslegen

- **[Eigene Kopie machen (Fork)](https://github.com/tDaisenJr/greybourse-mitmachen/fork)**: mit kostenlosem GitHub-Konto. Die Kopie gehört dir, du kannst darin alles ändern und to6i deine Verbesserung vorschlagen.
- **[Code herunterladen (ZIP)](https://github.com/tDaisenJr/greybourse-mitmachen/archive/refs/heads/main.zip)**: ohne Konto. Zum Ansehen und Ausprobieren auf deinem Rechner.
- **[Idee oder Fehler melden](https://github.com/tDaisenJr/greybourse-mitmachen/issues/new)**: mit GitHub-Konto, ohne Programmieren.

Kleine Änderungen gehen auch ohne Installation: in deiner Kopie eine Datei öffnen, auf den Stift tippen, ändern und speichern. Danach in deiner Kopie auf **Contribute** und **Open pull request** tippen, schon liegt der Vorschlag bei to6i.

## Das kann Greybourse

![Rundgang durch die App: Markt, Lager, Preisverlauf, Tagesregatta und Gaudi Card](bilder/rundgang.gif)

### Für Händler

- **Händlerbörse:** Angebote und Gesuche unter geprüften Händlern, mit Ablaufzeit statt endloser WhatsApp-Gruppen
- **Lager:** Einkauf, Verkauf und Marge nach Steuer auf einen Blick
- **Import:** Liste aus Excel oder WhatsApp einfügen, die App erkennt Uhr, Referenz und Preis

![Händlerbörse, Lager mit Marge und Import am Handy](bilder/haendler.jpg)

### Clubs und Chats

- **Clubs auf Einladung:** für andere unsichtbar, mit eigenem Titelbild und kurzem Film beim Eintreten
- **Gruppenchat:** mit Umfragen, Treffen, Preisraten und Poker

![Clubs auf Einladung und Gruppenchat vor dem Bootshaus aus dem Clubfilm](bilder/clubs.jpg)

### Spielen und sammeln

- **Aura und Gaudi Card:** Wer hilft, handelt und mitmacht, sammelt Aura und steigt im Rang. Die Karte zeigt auf der Rückseite den Umsatz.
- **Tagesregatta, Preisduelle und Kartenblatt:** jeden Tag ein paar Minuten

![Gaudi Card, Tagesregatta und Kartenblatt](bilder/spielen.jpg)

### Wissen, was eine Uhr wert ist

- **Uhrenpreise seit 1968:** neun bekannte Modelle, neu, gebraucht und im Vergleich zur Inflation
- **Vintage:** alles ab 25 Jahren, mit Daten zu den Referenzen
- **Bewertungen:** nur nach einem abgeschlossenen Handel, beide Seiten bewerten verdeckt

![Preisverlauf, Vintage-Uhren und Bewertungen](bilder/wissen.jpg)

Dazu kommen eine tägliche Uhrenzeitung, Edelmetallkurse, Suchalarme, Deutsch und Englisch, heller und dunkler Modus.

Personen, Angebote und Bewertungen auf den Bildern sind erfunden, die Uhrenbilder sind Symbolbilder.

## In fünf Minuten starten

1. [Node.js](https://nodejs.org) ab Version 22.13 installieren und bei GitHub anmelden.
2. Oben rechts auf **Fork** tippen. Du bekommst deine eigene Kopie. Dann holen und starten, `DEIN-NAME` ersetzen:

       git clone https://github.com/DEIN-NAME/greybourse-mitmachen.git
       cd greybourse-mitmachen
       npm install
       npm run demo

3. http://localhost:3000 öffnen. Die Zugänge für Händler, Sammlerin und Admin stehen im Terminal. Alle Daten sind erfunden.

## So machst du mit

1. Eigenen Zweig anlegen: `git checkout -b mein-vorschlag`
2. Ändern und im Browser ansehen, auch in Handygröße und im dunklen Modus.
3. Testen: `npm test`. Alle Tests müssen durchlaufen.
4. Hochladen: `git push -u origin mein-vorschlag`
5. Auf GitHub einen **Pull Request** öffnen und kurz schreiben, was besser ist. Ein Bild hilft.

to6i entscheidet, was übernommen wird. Fehler und Ideen ohne Code gehören unter **Issues**. Sicherheitslücken bitte nicht öffentlich schreiben, sondern to6i direkt sagen.

## Wo liegt was?

| Ordner | Inhalt |
|---|---|
| `public/app.js` | die meisten Seiten der App |
| `public/profil.js`, `strom.js`, `zeitung.js`, `vintage.js` | Profil, Startseite, Zeitung, Vintage |
| `public/haus.css` | das Aussehen |
| `public/shared/` | was Server und Browser gemeinsam nutzen |
| `src/api.js` | Regeln und Daten auf dem Server |
| `src/schema.js` | Aufbau der Datenbank |
| `src/seed.js` | erfundene Beispieldaten |
| `test/` | automatische Tests |

Kein Framework und kein Bauschritt: Datei ändern, speichern, neu laden. Bei Änderungen in `src/` die Demo neu starten.

## Hausregeln

- Texte kurz und einfach, auf Deutsch. Englisch steht in `public/shared/lang/en.js`.
- Keine Passwörter, Schlüssel oder echten Kundendaten hochladen.
- Keine Logos oder Fotos von Uhrenmarken einbauen.
