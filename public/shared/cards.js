// Dein Blatt: vier Farben, je vier Karten. Jede Karte wird durch Mitmachen verdient, nie durch Zufall oder Geld.
export const VALUES = ['Bube', 'Dame', 'König', 'Ass'];
export const SUITS = {
  regatta: { name: 'Regatta', unit: 'bestätigte Antworten', steps: [1, 5, 20, 50], link: 'fragen' },
  rallye: { name: 'Rallye', unit: 'Tage dabei', steps: [3, 10, 30, 100], link: 'spielen' },
  salon: { name: 'Salon', unit: 'Beiträge und Kommentare in Clubs', steps: [1, 10, 30, 100], link: 'clubs' },
  poker: { name: 'Poker', unit: 'Preise auf 5 % genau oder Duelle', steps: [1, 5, 20, 60], link: 'spielen' },
};
export const hand = (counts) => Object.entries(SUITS).map(([k, s]) => { const n = counts[k] || 0, have = s.steps.filter((x) => n >= x).length; return { k, ...s, n, have, next: s.steps[have] || null }; });
