# Einstieg

[Übersicht](README.md) | [Weiter: Marktplatz](2-marktplatz.md)

Für: Alle, noch ohne Konto

## 1. Startseite

![Startseite am Handy und am Bildschirm](bilder/01.jpg)

Handelsplattform zuerst: laufende Uhren, letzte Bewegungen, Preise. Danach, was Clubs und Händler davon haben.

**Code:** Oberfläche in [`public/app.js`, Zeile 174](../public/app.js#L174). Server in [`src/api.js`, Zeile 262](../src/api.js#L262), [`src/api.js`, Zeile 644](../src/api.js#L644), [`src/extra.js`, Zeile 108](../src/extra.js#L108)

## 2. Anmelden

![Anmelden am Handy und am Bildschirm](bilder/02.jpg)

E-Mail und Passwort. Das Bild wechselt täglich, die Begrüßung nach Tageszeit.

**Code:** Oberfläche in [`public/app.js`, Zeile 195](../public/app.js#L195)

- ⚪ **Anmelden mit Passkey:** Face ID statt Passwort.

## 3. Einladung

![Einladung am Handy und am Bildschirm](bilder/03.jpg)

Rein kommt nur, wer eine Einladung hat.

**Code:** Oberfläche in [`public/app.js`, Zeile 198](../public/app.js#L198)

- 🔴 **E-Mails verschicken:** Der Versand ist eingebaut, aber noch nicht angeschlossen.

## 4. Passwort vergessen

![Passwort vergessen am Handy und am Bildschirm](bilder/04.jpg)

Schickt einen Link zum Zurücksetzen.

**Code:** Oberfläche in [`public/app.js`, Zeile 225](../public/app.js#L225)

- 🔴 **E-Mails verschicken:** Der Versand ist eingebaut, aber noch nicht angeschlossen.

## 5. Tarife

![Tarife am Handy und am Bildschirm](bilder/05.jpg)

Provision oder Flatrate, mit Rechner.

**Code:** Oberfläche in [`public/app.js`, Zeile 416](../public/app.js#L416). Server in [`src/extra.js`, Zeile 41](../src/extra.js#L41), [`src/extra.js`, Zeile 42](../src/extra.js#L42)

## 6. App laden

![App laden am Handy und am Bildschirm](bilder/06.jpg)

Anleitung für iPhone und Android, ganz ohne Store.

**Code:** Oberfläche in [`public/laden.js`, Zeile 15](../public/laden.js#L15)

- ⚪ **App Store und Google Play:** Als Web-App läuft alles ohne Store. Ein Eintrag hilft, gefunden zu werden.

---

[Übersicht](README.md) | [Weiter: Marktplatz](2-marktplatz.md)
