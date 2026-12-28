# Mitmachen

Am schnellsten geht es [im Browser](https://codespaces.new/tDaisenJr/greybourse-mitmachen?quickstart=1): Die App startet von selbst, der Code liegt daneben. Port 3000 öffnet die App, die Zugänge stehen im Terminal. Nach Änderungen in `src/` im Terminal Strg+C drücken und `npm run demo` neu starten.

## Auf dem eigenen Rechner starten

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
