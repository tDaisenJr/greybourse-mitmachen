# Greybourse zum Mitentwickeln

Marktplatz für gebrauchte Uhren mit Clubs und Händlerbörse. Das hier ist eine **Kopie** zum Ausprobieren und Bauen. Nichts davon geht von selbst live. Was gut ist, übernimmt to6i in die echte App.

Mitmachen darf jeder. Die Rechte am Code bleiben bei to6i, eine eigene Veröffentlichung bitte vorher absprechen. Für Three.js und die Schriften gelten deren Lizenzen, sie liegen jeweils daneben.

![Der Markt mit Beispieluhren](bilder/markt.jpg)

![Startseite, Profil und Händlerchat am Handy](bilder/handy.jpg)

Personen, Uhren und Preise auf den Bildern sind erfunden.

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
