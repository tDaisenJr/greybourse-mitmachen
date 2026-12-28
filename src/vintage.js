// Vintage: alles, was mindestens 25 Jahre alt ist, dazu wie viele Uhren es je Referenz gerade gibt.
import { r, USER } from './base.js';
import { cards } from './api.js';
import { vintageBis, vintageRef, DEKADEN } from '../public/shared/vintage.js';
r('GET', '/vintage', { market: 1 }, (c) => {
  const bis = vintageBis(c.now), dek = DEKADEN.some(([k]) => k === c.q.dek) ? c.q.dek : '', [a, b] = dek ? dek.split('-').map(Number) : [0, bis];
  const W = "l.status IN('active','reserved') AND l.group_id IS NULL AND l.cat='uhr' AND u.suspended=0", F = 'FROM listings l JOIN users u ON u.id=l.seller_id';
  const alle = c.db.all(`SELECT l.id,l.ref,l.model,l.year ${F} WHERE ${W} AND l.year<=? LIMIT 5000`, bis), refs = {};
  for (const l of alle) { const v = vintageRef(l); if (v) refs[v.id] = (refs[v.id] || 0) + 1; }
  const wahl = c.q.ref ? alle.filter((l) => vintageRef(l)?.id === c.q.ref) : alle.filter((l) => l.year >= a && l.year <= Math.min(b, bis)), ids = wahl.map((l) => l.id).sort((x, y) => y - x).slice(0, 12);
  return { bis, gesamt: alle.length, total: wahl.length, refs, list: ids.length ? cards(c, c.db.all(`SELECT l.*, ${USER} ${F} WHERE l.id IN(${ids.map(() => '?')}) ORDER BY l.id DESC`, ...ids)) : [] };
});
