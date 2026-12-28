![Greybourse, der Markt für Uhren](bilder/titel.jpg)

# Greybourse zum Mitentwickeln

[![Tests](https://github.com/tDaisenJr/greybourse-mitmachen/actions/workflows/tests.yml/badge.svg)](https://github.com/tDaisenJr/greybourse-mitmachen/actions/workflows/tests.yml)

Ein Marktplatz für gebrauchte Uhren mit Händlerbörse, privaten Clubs und einer 3D-Szene am See. Gebaut ohne Framework, mit einer einzigen Abhängigkeit. Und du kannst mitbauen.

[![Im Browser starten](https://github.com/codespaces/badge.svg)](https://codespaces.new/tDaisenJr/greybourse-mitmachen?quickstart=1)

**Ein Klick, und die App läuft mit Beispieldaten in deinem Browser.** Nichts installieren, nur ein GitHub-Konto. Der erste Start dauert ein paar Minuten und nutzt dein kostenloses Kontingent bei GitHub.
Anmelden mit `haendler@demo.test` und dem Passwort `unruh-demo`.

[Aufgabe aussuchen](#such-dir-eine-aufgabe) | [Technik ansehen](#so-ist-es-gebaut) | [Eigene Kopie machen](https://github.com/tDaisenJr/greybourse-mitmachen/fork) | [Idee vorschlagen](https://github.com/tDaisenJr/greybourse-mitmachen/issues/new?template=idee.yml) | [ZIP laden](https://github.com/tDaisenJr/greybourse-mitmachen/archive/refs/heads/main.zip)

## Drück mal C

![Die App mit eingeblendeter Code-Spalte: links laufen echte Funktionen und Serveranfragen mit](bilder/code.gif)

In der Demo zeigt die Taste **C**, welcher Code gerade läuft: jede Funktion, jede Anfrage an den Server, mit Zeit in Millisekunden. Du klickst auf etwas und siehst sofort, wo du es ändern kannst.

Nebenbei sind zehn Fundstücke versteckt. Eins davon braucht drei schnelle Klicks auf das Logo.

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

## So ist es gebaut

| | |
|---|---|
| **1** Abhängigkeit | nur `web-push`, für Mitteilungen aufs Handy |
| **0** Bauschritte | Datei speichern, Seite neu laden, fertig |
| **155** Endpunkte | in reinem JavaScript, ohne Express |
| **51** Tabellen | in einer einzigen SQLite-Datei |
| **69** Tests | in etwa fünf Sekunden durch |

```mermaid
%%{init: {'theme':'base','themeVariables':{'primaryColor':'#12382b','primaryTextColor':'#ffffff','primaryBorderColor':'#0f2e23','lineColor':'#7d8f84','clusterBkg':'#c3cbc0','clusterBorder':'#9dab9f','titleColor':'#0f2e23','edgeLabelBackground':'#12382b','actorBkg':'#12382b','actorTextColor':'#ffffff','actorBorder':'#0f2e23','actorLineColor':'#7d8f84','signalColor':'#7d8f84','signalTextColor':'#7d8f84','noteBkgColor':'#c3cbc0','noteTextColor':'#0f2e23','labelBoxBkgColor':'#c3cbc0','labelTextColor':'#0f2e23','loopTextColor':'#7d8f84'}}}%%
flowchart TB
  subgraph B[Browser]
    UI["Oberfläche<br>public/app.js"]
    SEE["3D-Szene am See<br>Three.js"]
  end
  SH["Läuft auf beiden Seiten<br>Katalog, Preise, Aura, Sprachen<br>public/shared"]
  subgraph S[Server mit Node.js]
    HTTP["Anfragen und Schutz<br>src/http.js"]
    API["Regeln<br>src/api.js"]
    DB[("SQLite")]
  end
  UI -->|JSON| HTTP --> API --> DB
  UI -.- SH -.- API
```

Tipp zum Aufklappen auf das, was dich interessiert:

<details>
<summary><b>Der Trick: Der Server läuft auch im Browser</b></summary>
<br>

`src/api.js` kennt weder Node noch das Netz. Datenbank, Passwörter und Bilder werden von außen hineingereicht:

```js
export async function handle(db, env, { method, path, query, body, token })
```

Auf dem Server steckt `node:sqlite` dahinter. In der Vorschau ist es SQLite als JavaScript, und dieselben Regeln laufen komplett im Browser, ganz ohne Server. Siehe `demo/`.

</details>

<details>
<summary><b>Ein Endpunkt in einer Zeile</b></summary>
<br>

So ändert ein Händler seinen Steuersatz, aus `src/kontor.js`:

```js
r('PUT', '/kontor/rate', D, (c) => {
  c.db.run('UPDATE users SET vat_rate=? WHERE id=?', num(c.b.rate, 0, 30, 'Steuersatz', 1), c.user.id);
});
```

`D` lässt nur geprüfte Händler durch. `num` prüft die Eingabe und meldet Fehler in klarem Deutsch. Die Antwort `{ ok: true }` kommt von selbst.

</details>

<details>
<summary><b>Oberfläche ohne React</b></summary>
<br>

Jede Seite ist eine Funktion, die HTML zurückgibt. Kopier das ans Ende von `public/app.js`:

```js
V.hallo = async () => {
  const { list } = await get('/listings');
  return page('Hallo', h`<ul>${list.map((l) => h`<li>${l.brand} ${l.model}</li>`)}</ul>`);
};
```

Alles in `${}` wird automatisch entschärft, eingeschleuster Code landet also als harmloser Text auf der Seite. Neu laden, anmelden, und die Seite steht unter `#hallo`.

</details>

<details>
<summary><b>Aus einer WhatsApp-Nachricht wird ein Angebot</b></summary>
<br>

Probier es im Terminal:

```sh
node -e "import('./public/shared/parser.js').then(m => console.log(m.parseOffers('WTS Rolex 126610LN 2023 full set 11.900')))"
```

Heraus kommt unter anderem:

```js
{ type: 'sell', brand: 'Rolex', model: 'Submariner Date', ref: '126610LN', year: 2023, price: 11900, box: 1, papers: 1 }
```

Das Modell steht nicht in der Nachricht. Die App erkennt es an der Referenz. Ganz ohne KI, nur mit Regeln in `public/shared/parser.js`. Findest du eine Nachricht, an der sie scheitert? [Schick sie uns](https://github.com/tDaisenJr/greybourse-mitmachen/issues/new?title=Text%20nicht%20erkannt&body=Diese%20Nachricht%20wird%20falsch%20erkannt%3A).

</details>

<details>
<summary><b>Vom Angebot bis zur Bewertung</b></summary>
<br>

```mermaid
%%{init: {'theme':'base','themeVariables':{'primaryColor':'#12382b','primaryTextColor':'#ffffff','primaryBorderColor':'#0f2e23','lineColor':'#7d8f84','clusterBkg':'#c3cbc0','clusterBorder':'#9dab9f','titleColor':'#0f2e23','edgeLabelBackground':'#12382b','actorBkg':'#12382b','actorTextColor':'#ffffff','actorBorder':'#0f2e23','actorLineColor':'#7d8f84','signalColor':'#7d8f84','signalTextColor':'#7d8f84','noteBkgColor':'#c3cbc0','noteTextColor':'#0f2e23','labelBoxBkgColor':'#c3cbc0','labelTextColor':'#0f2e23','loopTextColor':'#7d8f84'}}}%%
sequenceDiagram
  actor K as Käufer
  participant G as Greybourse
  actor V as Verkäufer
  K->>G: Preis vorschlagen
  G->>V: Mitteilung
  V->>G: Annehmen oder Gegenvorschlag
  G->>K: Handel vereinbart
  V->>G: Zahlung eingegangen
  V->>G: Verschickt
  K->>G: Uhr angekommen
  par verdeckt
    K->>G: Bewertung
  and
    V->>G: Bewertung
  end
  Note over G: Sichtbar, wenn beide bewertet haben<br>oder nach 14 Tagen
```

</details>

<details>
<summary><b>Sicherheit</b></summary>
<br>

- Passwörter mit scrypt und eigenem Salz, Sitzungen nur als Hash gespeichert
- Anmeldung dauert gleich lang, ob es die E-Mail gibt oder nicht
- strenge Content Security Policy, keine fremden Skripte
- Grenzen für Anmeldeversuche und Anfragen
- private Clubs geben Fremden nicht einmal preis, dass es sie gibt

Lücke gefunden? Bitte nicht öffentlich schreiben, sondern to6i direkt.

</details>

## Such dir eine Aufgabe

Alles echte Baustellen. Mit **Übernehmen** sagst du Bescheid, damit niemand doppelt baut.

| Aufgabe | Größe | Wo | |
|---|---|---|---|
| **Gaudi Card schließt sich bei „Zurück“**<br>Bleibt offen über der neuen Seite liegen. Vermutlich eine Zeile. | leicht | `public/app.js`, `public/karte.js` | [Übernehmen](https://github.com/tDaisenJr/greybourse-mitmachen/issues/new?title=Ich%20%C3%BCbernehme%3A%20Gaudi%20Card%20schlie%C3%9Ft%20sich%20bei%20%E2%80%9EZur%C3%BCck%E2%80%9C&body=Ich%20m%C3%B6chte%20diese%20Aufgabe%20bauen.%0A%0ASo%20w%C3%BCrde%20ich%20es%20angehen%3A%20) |
| **Preise auf Englisch einheitlich**<br>Manche stehen noch als 5.350 € statt €5,350 da. | leicht | `public/core.js`, `public/shared/i18n.js` | [Übernehmen](https://github.com/tDaisenJr/greybourse-mitmachen/issues/new?title=Ich%20%C3%BCbernehme%3A%20Preise%20auf%20Englisch%20einheitlich&body=Ich%20m%C3%B6chte%20diese%20Aufgabe%20bauen.%0A%0ASo%20w%C3%BCrde%20ich%20es%20angehen%3A%20) |
| **Suche verzeiht Tippfehler**<br>„Submarnier“ soll die Submariner finden. Heute sucht die App mit `LIKE`. | mittel | `src/api.js` | [Übernehmen](https://github.com/tDaisenJr/greybourse-mitmachen/issues/new?title=Ich%20%C3%BCbernehme%3A%20Suche%20verzeiht%20Tippfehler&body=Ich%20m%C3%B6chte%20diese%20Aufgabe%20bauen.%0A%0ASo%20w%C3%BCrde%20ich%20es%20angehen%3A%20) |
| **Neue Sprache: Französisch oder Italienisch**<br>Das System steht, es fehlt das Wörterbuch. | mittel | `public/shared/lang/` | [Übernehmen](https://github.com/tDaisenJr/greybourse-mitmachen/issues/new?title=Ich%20%C3%BCbernehme%3A%20Neue%20Sprache%3A%20Franz%C3%B6sisch%20oder%20Italienisch&body=Ich%20m%C3%B6chte%20diese%20Aufgabe%20bauen.%0A%0ASo%20w%C3%BCrde%20ich%20es%20angehen%3A%20) |
| **Chat ohne Nachfragen**<br>Der Chat fragt alle 3 Sekunden nach. Schöner wäre ein Strom mit Server-Sent Events. | mittel | `src/http.js`, `src/chat.js` | [Übernehmen](https://github.com/tDaisenJr/greybourse-mitmachen/issues/new?title=Ich%20%C3%BCbernehme%3A%20Chat%20ohne%20Nachfragen&body=Ich%20m%C3%B6chte%20diese%20Aufgabe%20bauen.%0A%0ASo%20w%C3%BCrde%20ich%20es%20angehen%3A%20) |
| **Browser-Tests**<br>Getestet wird bisher der Server. Es fehlt jemand, der die Oberfläche durchklickt, etwa mit Playwright. | mittel | `test/` | [Übernehmen](https://github.com/tDaisenJr/greybourse-mitmachen/issues/new?title=Ich%20%C3%BCbernehme%3A%20Browser-Tests&body=Ich%20m%C3%B6chte%20diese%20Aufgabe%20bauen.%0A%0ASo%20w%C3%BCrde%20ich%20es%20angehen%3A%20) |
| **Anmelden mit Passkey**<br>Face ID statt Passwort, mit WebAuthn. | schwer | `src/api.js`, `src/node-env.js` | [Übernehmen](https://github.com/tDaisenJr/greybourse-mitmachen/issues/new?title=Ich%20%C3%BCbernehme%3A%20Anmelden%20mit%20Passkey&body=Ich%20m%C3%B6chte%20diese%20Aufgabe%20bauen.%0A%0ASo%20w%C3%BCrde%20ich%20es%20angehen%3A%20) |
| **Mehr Leben am See**<br>Neue Boote, Wetter, Figuren oder ein eigenes Fundstück. | frei | `public/see.js`, `public/funde.js` | [Übernehmen](https://github.com/tDaisenJr/greybourse-mitmachen/issues/new?title=Ich%20%C3%BCbernehme%3A%20Mehr%20Leben%20am%20See&body=Ich%20m%C3%B6chte%20diese%20Aufgabe%20bauen.%0A%0ASo%20w%C3%BCrde%20ich%20es%20angehen%3A%20) |

Etwas anderes im Kopf? [Schlag es vor](https://github.com/tDaisenJr/greybourse-mitmachen/issues/new?template=idee.yml).

## Dein erster Beitrag

1. [Im Browser starten](https://codespaces.new/tDaisenJr/greybourse-mitmachen?quickstart=1) oder [Kopie machen](https://github.com/tDaisenJr/greybourse-mitmachen/fork) und auf dem eigenen Rechner arbeiten.
2. Etwas ändern und neu laden.
3. Pull Request öffnen und kurz sagen, was besser ist. Die Tests laufen dort von selbst.

to6i schaut sich jeden Vorschlag an und entscheidet, was in die echte App kommt. Nichts geht von allein live.

Befehle, Ordner und Hausregeln stehen in [CONTRIBUTING.md](CONTRIBUTING.md).

Mitmachen darf jeder. Die Rechte am Code bleiben bei to6i, eine eigene Veröffentlichung bitte vorher absprechen. Für Three.js und die Schriften gelten deren Lizenzen, sie liegen jeweils daneben.
