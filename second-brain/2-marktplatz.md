# Marktplatz

[Zurück: Einstieg](1-einstieg.md) | [Übersicht](README.md) | [Weiter: Profile](3-profile.md)

Für: Käufer und Sammler

## 7. Start

![Start am Handy und am Bildschirm](bilder/07.jpg)

Uhren im Fokus, Uhren von Bekannten, Preissenkungen, Neues. Unten der Feed aus den Clubs.

**Code:** Oberfläche in [`public/app.js`, Zeile 174](../public/app.js#L174). Server in [`src/api.js`, Zeile 262](../src/api.js#L262), [`src/api.js`, Zeile 644](../src/api.js#L644), [`src/extra.js`, Zeile 108](../src/extra.js#L108)

## 8. Markt

![Markt am Handy und am Bildschirm](bilder/08.jpg)

Alle Uhren mit Filtern, Preisverlauf, Vergleich und Standort.

**Code:** Oberfläche in [`public/app.js`, Zeile 272](../public/app.js#L272). Server in [`src/api.js`, Zeile 262](../src/api.js#L262), [`src/api.js`, Zeile 278](../src/api.js#L278), [`src/api.js`, Zeile 261](../src/api.js#L261)

## 9. Markt als Liste

![Markt als Liste am Handy und am Bildschirm](bilder/09.jpg)

Dieselben Uhren dicht untereinander, für Leute, die Zahlen lesen.

**Code:** Oberfläche in [`public/app.js`, Zeile 272](../public/app.js#L272). Server in [`src/api.js`, Zeile 262](../src/api.js#L262), [`src/api.js`, Zeile 278](../src/api.js#L278), [`src/api.js`, Zeile 261](../src/api.js#L261)

## 10. Uhr ansehen

![Uhr ansehen am Handy und am Bildschirm](bilder/10.jpg)

Fotos in voller Größe, Preis im Vergleich, Uhrenpass und Verkäufer.

**Code:** Oberfläche in [`public/app.js`, Zeile 323](../public/app.js#L323). Server in [`src/api.js`, Zeile 287](../src/api.js#L287)

- 🟢 **Fotos nach Plan:** Beim Einstellen feste Ansichten verlangen: Zifferblatt, Rückseite, Schließe, Papiere.
- 🟢 **Gestohlene Uhren erkennen:** Seriennummern auch mit externen Datenbanken abgleichen.

## 11. Vintage

![Vintage am Handy und am Bildschirm](bilder/11.jpg)

Eigene Ecke für alles, was älter als 25 Jahre ist.

**Code:** Oberfläche in [`public/vintage.js`, Zeile 41](../public/vintage.js#L41)

## 12. Referenz

![Referenz am Handy und am Bildschirm](bilder/12.jpg)

Alle Angebote und Preise zu einem Modell, dazu ein Preisalarm.

**Code:** Oberfläche in [`public/app.js`, Zeile 384](../public/app.js#L384). Server in [`src/api.js`, Zeile 285](../src/api.js#L285)

- ⚪ **Mehr Vergleichspreise:** Seltene Modelle haben zu wenige Inserate für einen guten Vergleich.

## 13. Geprüfte Händler

![Geprüfte Händler am Handy und am Bildschirm](bilder/13.jpg)

Liste nach Bewertung, mit Ort.

**Code:** Oberfläche in [`public/app.js`, Zeile 430](../public/app.js#L430). Server in [`src/club.js`, Zeile 57](../src/club.js#L57)

- 🟢 **Händler schneller prüfen:** Umsatzsteuer-Nummern automatisch abfragen statt von Hand.

## 14. Merkliste

![Merkliste am Handy und am Bildschirm](bilder/14.jpg)

Gemerkte Uhren an einem Ort.

**Code:** Oberfläche in [`public/app.js`, Zeile 369](../public/app.js#L369). Server in [`src/api.js`, Zeile 351](../src/api.js#L351), [`src/folgen.js`, Zeile 47](../src/folgen.js#L47)

## 15. Suchalarm

![Suchalarm am Handy und am Bildschirm](bilder/15.jpg)

Modell, Preis, Zustand und Ort festlegen, die App meldet sich.

**Code:** Oberfläche in [`public/app.js`, Zeile 304](../public/app.js#L304). Server in [`src/folgen.js`, Zeile 47](../src/folgen.js#L47)

- 🔴 **E-Mails verschicken:** Der Versand ist eingebaut, aber noch nicht angeschlossen.

---

[Zurück: Einstieg](1-einstieg.md) | [Übersicht](README.md) | [Weiter: Profile](3-profile.md)
