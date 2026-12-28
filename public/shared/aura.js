// Ränge: [ab Aura, Name, Rabatt in % auf die Provision eines Verkaufs]. Der Rang sinkt durch Einlösen nie.
export const RANKS = [[0, 'Krone', 0], [50, 'Zahnrad', 10], [150, 'Anker', 20], [400, 'Unruh', 30], [1000, 'Chronometer', 40], [2500, 'Tourbillon', 50]];
export const COST = 50; // Aura pro eingelöstem Rabatt
// Jeder Rang hat eine Karte aus einem Uhrenmaterial und so viele Tage im Schaufenster
export const STUFEN = [['leder', 'Leder', 2], ['stahl', 'Stahl', 3], ['bronze', 'Bronze', 4], ['silber', 'Silber', 5], ['gold', 'Gold', 6], ['onyx', 'Onyx', 7]];
export const PREISE = { fenster: 40, reserve: 25, motiv: 60 }; // Prämien neben dem Rabatt. Sie kosten den Betreiber nichts.
export const MOTIVE = { guilloche: 'Guilloché', regatta: 'Regatta', rallye: 'Rallye', salon: 'Salon', poker: 'Poker', kompass: 'Kompass' }; // Kompass gibt es nur für alle zehn Fundstücke
// Umsatz-Aura: je volle 500 € eines abgeschlossenen Handels 1 Aura, für Käufer und Verkäufer
export const UMSATZ = { je: 500, max: 50, monat: 100 };
export const umsatzAura = (betrag) => Math.min(UMSATZ.max, Math.floor(betrag / UMSATZ.je));
export const TOERN = [[4, 5], [8, 10], [12, 20]]; // Monatstörn: [Häfen, Bonus]
// Buchungstexte im Kontoauszug und Gruppen in der Statistik
export const BUCHUNG = { visit: ['Täglicher Besuch', 'Dabei sein'], week: ['Sieben Tage am Stück', 'Dabei sein'], lap: ['Tagesregatta beendet', 'Spielen'], quiz: ['Tagesfrage richtig', 'Spielen'], price: ['Preis geschätzt', 'Spielen'], eye: ['Preis auf 2 % genau geraten', 'Spielen'], duel: ['Preisduell gespielt', 'Spielen'], mission: ['Alle Wochenaufgaben geschafft', 'Spielen'], toern: ['Hafen im Monatstörn erreicht', 'Spielen'], ask: ['Frage gestellt', 'Wissen teilen'], answer: ['Antwort bestätigt', 'Wissen teilen'], vote: ['Weitere Stimme für deine Antwort', 'Wissen teilen'], best: ['Beste Antwort gegeben', 'Wissen teilen'], deal: ['Handel abgeschlossen', 'Handeln'], umsatz: ['Umsatz-Aura', 'Handeln'], invite: ['Freund ist drei Tage dabei', 'Freunde'], friend: ['Freund schließt ersten Handel ab', 'Freunde'], profile: ['Profil ausgefüllt', 'Dabei sein'], chat: ['Im Chat dabei', 'Freunde'], runde: ['Runde im Chat gewonnen', 'Spielen'], crew: ['Crew-Ziel geschafft', 'Freunde'], wahl: ['Beim Duell des Tages gewählt', 'Spielen'], fund: ['Fundstück entdeckt', 'Spielen'], start: ['Schritt im Einstieg geschafft', 'Dabei sein'] };
export const PRAEMIE = { rabatt: 'Provisionsrabatt', fenster: 'Platz im Schaufenster', reserve: 'Gangreserve', motiv: 'Kartenmotiv' };
export const rank = (n = 0) => {
  let i = 0; while (i + 1 < RANKS.length && n >= RANKS[i + 1][0]) i++;
  const next = RANKS[i + 1] || null;
  return { i, name: RANKS[i][1], off: RANKS[i][2], next: next?.[1] || null, nextOff: next?.[2] || 0, missing: next ? next[0] - n : 0, pct: next ? Math.round(((n - RANKS[i][0]) / (next[0] - RANKS[i][0])) * 100) : 100 };
};
export const POINTS = { fund: 3, chat: 1, runde: 5, crew: 5, wahl: 1, visit: 1, week: 10, quiz: 5, ask: 2, answer: 10, vote: 2, best: 25, deal: 20, invite: 10, friend: 50, profile: 10, duel: 5, mission: 20, lap: 5, start: 5 };
export const WHY = [['Freund schließt ersten Handel ab', 50], ['Beste Antwort gegeben', 25], ['Handel abgeschlossen', 20], ['Alle Wochenaufgaben geschafft', 20], ['Antwort bestätigt', 10], ['Eingeladener Freund ist drei Tage dabei', 10], ['Tagesregatta beendet', 5], ['Crew-Ziel im Chat geschafft', 5], ['Runde im Chat gewonnen', 5], ['Schritt im Einstieg geschafft', 5], ['Tagesfrage richtig', 5], ['Preisduell gespielt', 5], ['Preis auf 5 % genau geraten', 4], ['Weitere Stimme für deine Antwort', 2], ['Täglicher Besuch', 1]];
export const TOPICS = ['Echtheit', 'Service und Technik', 'Kaufen und Verkaufen', 'Marken und Modelle', 'Bänder und Pflege', 'Sonstiges'];
// Fachlevel je Thema nach Zahl der bestätigten Antworten
const STEPS = [1, 3, 8, 20, 50];
export const level = (n) => { const l = STEPS.filter((s) => n >= s).length; return { l, next: STEPS[l] ? STEPS[l] - n : 0 }; };
export const BADGES = { handel: ['Erster Handel', 'Einen Kauf oder Verkauf abgeschlossen'], helfer: ['Ratgeber', 'Fünf beste Antworten'], woche: ['Sieben am Stück', 'Sieben Tage hintereinander da'], auge: ['Preisauge', 'Einen Preis auf 2 % genau geraten'], gastgeber: ['Gastgeber', 'Drei Freunde mitgebracht'] };

// Versteckte Fundstücke: [Name, Hinweis, was man entdeckt hat]
export const FUNDE = {
  repetition: ['Minutenrepetition', 'Das Zeichen oben links hört auf drei schnelle Schläge.', 'Tief schlägt die Stunden, der Doppelton die Viertel, hell die Minuten.'],
  zehnzehn: ['Zehn nach zehn', 'So lächeln Uhren auf jedem Werbefoto. Die Krone hilft dir.', 'Die Zeiger rahmen das Logo ein und sehen aus wie ein Lächeln.'],
  zeitreise: ['Zeitreise', 'Dreh die Krone einen ganzen Tag weiter.', 'Ein ganzer Tag in wenigen Sekunden.'],
  leuchtmasse: ['Leuchtmasse', 'Wer das Licht im Leuchtturm löscht, sieht die Uhren anders.', 'Früher strahlte Radium, heute leuchtet Super-LumiNova.'],
  mond: ['Mondphase', 'Bei Nacht steht er über dem See. Tipp ihn an.', 'Der Mond auf der Startseite zeigt die echte Phase von heute.'],
  kenterung: ['Kenterung', 'Fünfmal am Boot gerüttelt, und es wird nass.', 'Mast und Schotbruch. Das Boot steht schon wieder.'],
  waller: ['Der alte Waller', 'Klopf dreimal aufs Wasser, dann kommt er nachsehen.', 'Ein ausgewachsener Waller kann über zwei Meter lang werden.'],
  royalflush: ['Royal Flush', 'Such auf der Startseite nach dem besten Blatt im Poker.', 'Zehn, Bube, Dame, König, Ass. Die Chance dafür liegt bei 1 zu 649.740.'],
  rauchringe: ['Rauchringe', 'Such nach dem, was im Humidor liegt.', 'Eine gute Zigarre braucht etwa eine Stunde. Diese hier nur Sekunden.'],
  rallye: ['Rallye', 'Such nach einem Auto, das älter ist als dreißig Jahre.', 'Startnummer 27 ist auf der Strecke.'],
};
// Themenwelten auf der Startseite: Wörter, nach denen Marke und Modell durchsucht werden
export const WELTEN = {
  see: ['submariner', 'black bay', 'seamaster', 'sea-dweller', 'luminor', 'radiomir', 'pelagos', 'fifty fathoms', 'aquaracer', 'aquatimer', 'superocean', 'aquanaut', 'nautilus', 'diver'],
  strasse: ['speedmaster', 'daytona', 'chrono', 'carrera', 'monaco', 'mille miglia', 'el primero', 'autavia'],
  abend: ['santos', 'tank', 'reverso', 'calatrava', 'lange 1', 'saxonia', 'tangente', 'datejust', 'portofino', 'patrimony', 'max bill', 'orion'],
  reise: ['gmt', 'explorer', 'navitimer', 'world', 'sky-dweller', 'heritage', 'polaris', 'pilot', 'fliegeruhr', 'aerospace'],
};
