// Figuren, Tiere und Boote aus "Servus Ammersee" für den Eintrittsfilm. Kopf, Arme und Beine sind einzeln beweglich.
const S = Math.sin, C = Math.cos, PI = Math.PI, klemm = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), weich = (t) => { t = klemm(t); return t * t * (3 - 2 * t); }, mix = (a, b, t) => a + (b - a) * t;
export function truppe(T, d, netz) {
  const mund = new T.Euler().setFromQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, -1, 0), new T.Vector3(-.3, .3, .5).normalize())), geo = new Map();
  const teil = (k, m) => { if (!geo.has(k)) geo.set(k, netz(m)); const q = geo.get(k); return new T.Mesh(q.geometry, q.material); };
  const fleck = new T.MeshBasicMaterial({ color: '#0a0f0c', transparent: true, opacity: .26, depthWrite: false }), rund = new T.CircleGeometry(.42, 18).rotateX(-PI / 2), glasM = new T.MeshLambertMaterial({ color: '#e9b04a', transparent: true, opacity: .9 }), schaumM = new T.MeshLambertMaterial({ color: '#fffaf0' }), holz = new T.MeshLambertMaterial({ color: '#8a5f3a' });
  const ding = (n) => { const G = new T.Group(); G.add(teil('d-' + n, d.dinge[n])); return G; };
  const mensch = (n, { glas, schatten = true } = {}) => {
    const L = d.leute[n], G = new T.Group(), K = new T.Group(), p = { K }; G.add(K); K.add(teil(n + 'K', L.t.K)); K.scale.fromArray(L.ks);
    for (const k of ['kopf', 'al', 'ar', 'bl', 'br']) { const q = p[k] = new T.Group(); q.position.fromArray(L.piv[k]); if (L.t[k]) q.add(teil(n + k, L.t[k])); K.add(q); } p.kopf.scale.fromArray(L.kos); G.scale.setScalar(L.sc); G.p = p; G.n = n; G.k = [...n].reduce((a, c) => a + c.charCodeAt(0), 0) * .37 % 6.3;
    if (glas) { const g = G.glas = new T.Group(), a = new T.Mesh(new T.CylinderGeometry(.085, .075, .24, 10), glasM), b = new T.Mesh(new T.CylinderGeometry(.09, .09, .06, 10), schaumM); b.position.y = .14; g.add(a, b); g.position.set(0, -.5, .06); p.ar.add(g); }
    if (schatten) { const m = G.schatten = new T.Mesh(rund, fleck); m.position.y = .025; G.add(m); } return G;
  };
  const setz = (G, x, y, z, ry = 0) => { G.position.set(x, y, z); G.rotation.y = ry; return G; };
  const null_ = (p) => { for (const k of ['kopf', 'al', 'ar', 'bl', 'br']) p[k].rotation.set(0, 0, 0); p.K.rotation.set(0, 0, 0); p.K.position.y = 0; };
  // Bewegungen wie im Spiel: gehen, sitzen, stehen, winken, reden, trinken
  const geh = (G, t, tempo = 8, amt = .75) => { const p = G.p, s = S(t * tempo + G.k) * amt; null_(p); p.bl.rotation.x = s * .9; p.br.rotation.x = -s * .9; p.al.rotation.set(-s * .8, 0, -.12); p.ar.rotation.set(s * .8, 0, .12); p.K.position.y = Math.abs(C(t * tempo + G.k)) * .07 * amt; p.K.rotation.set(amt * .06, -s * .13, S(t * tempo + G.k) * .045 * amt); };
  const trink = (G, a) => { const r = G.p.ar.rotation; r.set(mix(r.x, mund.x, a), mix(r.y, mund.y, a), mix(r.z, mund.z, a)); G.p.kopf.rotation.x = mix(G.p.kopf.rotation.x, -.2, a); };
  const rede = (G, t, a) => { G.p.al.rotation.x = mix(G.p.al.rotation.x, -1.4 + S(t * 5 + G.k) * .35, a); G.p.al.rotation.z = mix(G.p.al.rotation.z, .3, a); G.p.kopf.rotation.x += S(t * 6 + G.k) * .06 * a; };
  const glasGrad = (G) => { if (G.glas) G.glas.rotation.x = -G.p.ar.rotation.x; };
  const sitz = (G, t) => { const p = G.p; null_(p); p.bl.rotation.x = p.br.rotation.x = -1.45; p.al.rotation.x = p.ar.rotation.x = -.95; p.K.position.y = S(t * 2 + G.k) * .012; p.kopf.rotation.y = S(t * .8 + G.k) * .35; const q = S(t * .9 + G.k * 1.7); if (G.glas) trink(G, weich((q - .45) * 4)); rede(G, t, weich((-q - .25) * 4)); glasGrad(G); };
  const steh = (G, t) => { const p = G.p; null_(p); p.al.rotation.z = -.1; p.ar.rotation.z = .1; p.K.position.y = S(t * 1.8 + G.k) * .01; p.K.rotation.z = S(t * .7 + G.k) * .025; p.kopf.rotation.y = S(t * .7 + G.k) * .3; };
  const wink = (G, t) => { steh(G, t); G.p.ar.rotation.set(-2.75, 0, .35 + S(t * 8 + G.k) * .35); };
  const prost = (G, t) => { sitz(G, t); G.p.al.rotation.set(-.95, 0, 0); G.p.ar.rotation.set(-1.75 + S(t * 3) * .06, 0, -.1); G.p.kopf.rotation.set(-.05, 0, 0); glasGrad(G); };
  return { mensch, ding, setz, geh, sitz, steh, wink, rede, prost, trink, glasGrad, holz };
}

export function besetzung(T, d, netz, s, stube, boote, Y) {
  const { mensch, ding, setz, geh, sitz, steh, wink, rede, prost, holz } = truppe(T, d, netz), L = d.leute, da = (n, o) => { const G = mensch(n, o); setz(G, ...L[n].pos, L[n].ry); return G; }, zu = (z, ...l) => (z.add(...l), l), STEG = 1.29;
  const stange = (r, l, m = holz) => new T.Mesh(new T.CylinderGeometry(r, r, l, 6), m), hell = new T.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: .32, depthWrite: false });
  const spurG = new T.BufferGeometry().setAttribute('position', new T.Float32BufferAttribute([0, 0, 0, -.9, 0, -7, -.35, 0, -7, 0, 0, 0, .35, 0, -7, .9, 0, -7], 3)), spur = (G, k = 1) => { const m = new T.Mesh(spurG, hell); m.material.side = T.DoubleSide; m.position.set(0, .06, -1); m.scale.set(k, 1, k); G.add(m); };
  // 1. Auf dem See: Crews auf den Yachten, Stehpaddlerin, Schwanenfamilie, Tretboot
  const skip = setz(mensch('skip', { schatten: false }), .2, .7, -1.75, .1), vors = setz(mensch('vors', { schatten: false }), -.62, .28, .1, -1.2), segl = setz(mensch('segl', { schatten: false }), .25, .1, -1.1, 0), gast1 = setz(mensch('sixtus', { schatten: false }), -.5, 1, -2.2, .4), gast2 = setz(mensch('hannes', { schatten: false }), .5, 1, -2.9, 0);
  boote[1].add(skip, vors); boote[0].add(segl); boote[2].add(gast1, gast2); boote.forEach((b) => spur(b, .8)); const pinne = stange(.03, 1.1); pinne.rotation.x = PI / 2; pinne.position.set(.45, .75, -2.1); boote[1].add(pinne);
  const sup = new T.Group(), brett = new T.Mesh(new T.SphereGeometry(1, 20, 10), new T.MeshLambertMaterial({ color: '#e8b93a' })), lauf2 = new T.Mesh(new T.BoxGeometry(.5, .02, 1.7), new T.MeshLambertMaterial({ color: '#f7f3e8' })); brett.scale.set(.42, .08, 1.75); brett.position.y = .12; lauf2.position.y = .2; sup.add(brett, lauf2); const lady = setz(mensch('sup', { schatten: false }), 0, .2, -.1, 0), paddel = new T.Group(), blatt = new T.Mesh(new T.BoxGeometry(.2, .42, .03), holz); blatt.position.y = -1.05; paddel.add(stange(.025, 2), blatt); paddel.position.set(.42, 1.05, .42); lady.p.K.add(paddel); sup.add(lady); spur(sup, .35);
  const schwaene = [ding('schwan'), ding('schwan'), ...[0, 1, 2, 3].map(() => ding('kueken'))], tret = ding('boot11'), t1 = setz(mensch('dame', { schatten: false }), .34, .3, -.2, 0), t2 = setz(mensch('herr', { schatten: false }), -.34, .3, -.2, 0); tret.add(t1, t2); spur(tret, .5);
  // 2. Auf dem Steg: Paar mit Hund, Angler, laufendes Kind, Enten, der Fischerkahn
  const dame = mensch('dame'), herr = mensch('herr'), hund = ding('hund'), ang = setz(mensch('ang', { schatten: false }), .75, STEG - .5, 42.5, .5), rute = stange(.018, 3.4), xaver = mensch('xaver'), enten = [ding('erpel'), ding('ente'), ding('kueken'), ding('kueken'), ding('kueken')], kahn = ding('boot7'), k1 = setz(mensch('anton', { schatten: false }), 0, .05, -1.6, 0), k2 = setz(mensch('lotte', { schatten: false }), 0, .05, .7, PI); kahn.add(k1, k2); spur(kahn, .5);
  rute.position.set(0, -.55, 1.45); rute.rotation.x = PI / 2 - .1; ang.p.ar.add(rute); const eimer = new T.Mesh(new T.CylinderGeometry(.2, .16, .34, 12), new T.MeshLambertMaterial({ color: '#59616b' })); eimer.position.set(-.35, STEG + .17, 42.4);
  // 3. Terrasse: volle Tische, Bedienung, Kinder, Bootsbauer Quirin grüßt
  const T8 = ['lotte', 'anton', 'greta', 'vinzenz', 'zenta', 'emil', 'marlis', 'tilman'].map((n) => da(n, { glas: true, schatten: false })), leni = mensch('leni'), quirin = setz(mensch('quirin'), 2.5, 2.02, 6.6, .1), kinder = ['korbi', 'leonie', 'xaver'].map((n) => mensch(n)), hund2 = setz(ding('hund2'), 7.4, 2.02, 12.1, -.6);
  zu(s, sup, ...schwaene, tret, dame, herr, hund, ang, eimer, xaver, ...enten, kahn, ...T8, leni, quirin, ...kinder, hund2);
  // 4. In der Stube: Ottilie an der Bar, volle Tische, Kellner, Gespräch an der Ehrentafel, Leser am Kamin, Katze
  const I = {}; for (const n of ['ottilie', 'ferdl', 'vroni', 'sixtus', 'rosa', 'hannes', 'matthias', 'ida']) stube.add(I[n] = da(n, { glas: !['ottilie', 'ida'].includes(n), schatten: false })); const prof = setz(mensch('skip', { schatten: false, glas: true }), -4.28, 1.9, -1.95, -PI / 2), kell = mensch('kellner'), d2 = setz(mensch('dame', { glas: true }), -2.6, Y, -3.5, .9), h2 = setz(mensch('herr', { glas: true }), -1.5, Y, -3.3, -1), q2 = setz(mensch('quirin'), .6, Y, -3.4, -.5), katze = setz(ding('katze'), -5.1, Y + .02, -2.75, -2.5), wuff = setz(ding('hund'), -6.9, Y, -.6, 2.6); zu(stube, prof, kell, d2, h2, q2, katze, wuff);
  const buch = new T.Mesh(new T.BoxGeometry(.5, .04, .34), new T.MeshLambertMaterial({ color: '#7b1f2c' })); buch.position.set(0, 1.02, .62); buch.rotation.x = -.7; I.ida.p.K.add(buch);
  const aussen = [T8, leni, quirin, kinder, hund2].flat(), steg = [dame, herr, hund, ang, eimer, xaver, kahn, ...enten], seeL = [sup, tret, ...schwaene];
  return (t, [s1, s2, s3, s4]) => {
    const nr = t < s1 ? 0 : t < s2 ? 1 : t < s3 ? 2 : t < s4 ? 3 : 4; seeL.forEach((q) => { q.visible = nr === 0; }); steg.forEach((q) => { q.visible = nr === 1; }); aussen.forEach((q) => { q.visible = nr > 0 && nr < 4; });
    if (nr === 0) {
      steh(skip, t); skip.p.ar.rotation.set(-1, 0, .1); if (t > 1.6) skip.p.al.rotation.set(-2.7, 0, -.35 - S(t * 7) * .35); sitz(vors, t); vors.p.K.rotation.x = -.35 - S(t * 1.1) * .08; vors.p.al.rotation.x = vors.p.ar.rotation.x = -1.35; sitz(segl, t); [gast1, gast2].forEach((g) => wink(g, t));
      sup.position.set(5.5 - t * .95, .02 + S(t * 1.7) * .03, 75.5); sup.rotation.set(0, -PI / 2 + .1, S(t * 1.4) * .03); steh(lady, t); const z = S(t * 2.6); lady.p.al.rotation.set(-1.75 + z * .35, 0, .55); lady.p.ar.rotation.set(-1.05 + z * .45, 0, .1); lady.p.K.rotation.set(.12 + z * .1, .15, 0); paddel.rotation.set(z * .5 - .15, 0, .12); lady.p.bl.rotation.x = -.08; lady.p.br.rotation.x = .1;
      schwaene.forEach((q, i) => { const n = i < 2 ? i * 1.7 : 2.6 + (i - 2) * .55; q.position.set(-3.6 + t * .42 - n, S(t * 2 + i) * .02, 71.5 + (i % 2) * .7 + S(t * .6 + i) * .15); q.rotation.y = PI / 2 + S(t * .5 + i) * .15; });
      tret.position.set(17 - t * .8, S(t * 1.3) * .04, 98); tret.rotation.set(0, -PI / 2 - .25, S(t * 1.1) * .03); [t1, t2].forEach((g, i) => { sitz(g, t); g.p.bl.rotation.x = -1.3 + S(t * 5 + i) * .25; g.p.br.rotation.x = -1.3 - S(t * 5 + i) * .25; });
    } else if (nr === 1) {
      const u = t - s1; geh(dame, t, 7.5, .6); geh(herr, t, 7.5, .6); setz(dame, -.45, STEG, 37 - u * 1.35, PI); setz(herr, .5, STEG, 37.15 - u * 1.35, PI); rede(dame, t, .8); dame.p.kopf.rotation.y = -.5; herr.p.kopf.rotation.y = .45; hund.position.set(-.1 + S(u * 1.4) * .3, STEG + Math.abs(S(t * 9)) * .07, 34.4 - u * 1.4); hund.rotation.y = PI + S(u * 1.4) * .3;
      sitz(ang, t); ang.p.al.rotation.x = -1.1; ang.p.ar.rotation.set(-1.05 + S(t * 1.3) * .05, 0, -.1); ang.p.kopf.rotation.y = .1; geh(xaver, t, 13, 1); setz(xaver, .85, STEG, 22 + u * 3, 0); xaver.p.al.rotation.x = -2.6; xaver.p.ar.rotation.x = -2.6;
      enten.forEach((q, i) => { q.position.set(-5.4 + u * .35 - i * .75, S(t * 2.4 + i) * .025, 46 - i * .5); q.rotation.y = 1.1 + S(t * .8 + i) * .2; }); kahn.position.set(-23 + u * 1.3, S(t * 1.2) * .05, 33); kahn.rotation.set(0, 1.35, S(t) * .02); sitz(k1, t); wink(k2, t); k2.p.bl.rotation.x = k2.p.br.rotation.x = -1.45;
    }
    if (nr > 0 && nr < 4) {
      T8.forEach((g, i) => (i % 4 < 2 && t > s2 + 1.2 && t < s2 + 3 ? prost(g, t) : sitz(g, t))); const w = t * .5 % 4, gx = [[0, 6.2], [-.6, 8.6], [-2.1, 8.4], [-.6, 8.6]], a = gx[w | 0], b = gx[(w | 0) + 1 & 3], f = weich(w % 1); geh(leni, t, 8, .5); setz(leni, mix(a[0], b[0], f), 2, mix(a[1], b[1], f), Math.atan2(b[0] - a[0], b[1] - a[1])); leni.p.al.rotation.set(-1.3, 0, .2); leni.p.ar.rotation.set(-1.3, 0, -.2); if (nr === 3) { steh(leni, t); setz(leni, -1.75, 2, 6.7, .25); leni.p.al.rotation.set(-1.3, 0, .2); leni.p.ar.rotation.set(-1.3, 0, -.2); }
      wink(quirin, t); kinder.forEach((g, i) => { const q = t * 1.25 + i * 2.1; geh(g, t, 13, .95); setz(g, (nr === 3 ? -4.6 : .3) + C(q) * 1.9, 2.02, 11.6 + S(q) * .75, Math.atan2(-S(q) * 1.9, C(q) * .75)); if (i === 1) { g.p.al.rotation.x = -2.7; g.p.ar.rotation.x = -2.7; } }); hund2.position.y = 2.02 + Math.max(0, S(t * 5)) * .08;
    }
    if (nr === 4) {
      const u = t - s4; for (const n of ['ferdl', 'vroni']) (u < 2.4 ? prost : sitz)(I[n], t); for (const n of ['sixtus', 'rosa', 'hannes', 'matthias']) sitz(I[n], t); steh(I.ottilie, t); const o = I.ottilie.p; if (u < 1.8) wink(I.ottilie, t); else { o.al.rotation.set(-1.25 + S(t * 5) * .15, 0, .3); o.ar.rotation.set(-1.25 - S(t * 6) * .2, 0, -.3); }
      geh(kell, t, 7.5, .5); const k = u * .85; setz(kell, 2.3 - k * .55, Y, -1.75 + Math.min(k, 2.6) * .35, -PI / 2 + .5); kell.p.al.rotation.set(-1.3, 0, .2); kell.p.ar.rotation.set(-1.3, 0, -.2);
      for (const g of [d2, h2]) { steh(g, t); g.p.ar.rotation.set(-1.15, 0, -.1); } rede(d2, t, .5 + S(t * .9) * .5); rede(h2, t, .5 - S(t * .9) * .5); d2.glas.rotation.x = h2.glas.rotation.x = 1.15; steh(q2, t); q2.p.al.rotation.set(-1.9 + S(t * 2) * .1, 0, .2); q2.p.kopf.rotation.set(-.1, .4, 0);
      sitz(I.ida, t); I.ida.p.al.rotation.set(-1.05, 0, .35); I.ida.p.ar.rotation.set(-1.05, 0, -.35); I.ida.p.kopf.rotation.set(.3 - weich((u - 4) / .8) * .3, weich((u - 4) / .8) * .55, 0); sitz(prof, t); if (u > 5) { prof.p.kopf.rotation.y = -.5 * weich((u - 5) / .8); prof.p.ar.rotation.set(mix(-.95, -1.7, weich((u - 5) / .8)), 0, 0); prof.glas.rotation.x = -prof.p.ar.rotation.x; } katze.rotation.z = S(t * 1.5) * .015; wuff.scale.y = 1 + S(t * 2.2) * .012;
    }
  };
}
