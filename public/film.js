// Eintrittsfilm für Clubs auf Einladung. Segelclub, Clubstube, Steg und Yachten stammen aus "Servus Ammersee".
import { besetzung } from './figuren.js';
const LICHT = {
  abend: { oben: '#3d5a86', horizont: '#f7b877', sonne: '#ffb060', hell: 2.3, dunst: '#e9b58a', wasser: '#1f4a5c', sp: [-60, 9, 190], lampen: 1, amb: 1.25 },
  morgen: { oben: '#6fa4c9', horizont: '#f6e6cf', sonne: '#fff0d2', hell: 2.7, dunst: '#dfe6e4', wasser: '#2f6f7c', sp: [120, 34, 120], lampen: 0, amb: 1.8 },
  nacht: { oben: '#0a1330', horizont: '#33466e', sonne: '#a9bfe8', hell: 1.0, dunst: '#26365a', wasser: '#0b1d33', sp: [-70, 46, 170], lampen: 1.7, amb: .75 },
};
const SCHNITTE = [5, 9.6, 13.8, 16.4], DAUER = 24.6;
let modell = null;
const laden = () => (modell ||= Promise.all([import('./film/three.module.min.js'), fetch(new URL('film/segelclub-3.json', import.meta.url)).then((r) => { if (!r.ok) throw new Error('Film nicht geladen'); return r.json(); })]).catch((e) => { modell = null; throw e; }));
export const vorladen = () => laden().catch(() => {});
const bytes = (s, Typ) => new Typ(Uint8Array.from(atob(s), (c) => c.charCodeAt(0)).buffer);
const mix = (a, b, t) => a + (b - a) * t, klemm = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), weich = (t) => { t = klemm(t); return t * t * (3 - 2 * t); };

function buehne(T, d, L, name) {
  const s = new T.Scene(), sonne = new T.Vector3(...L.sp).normalize(); s.fog = new T.Fog(L.dunst, 90, 620);
  // Farben sind als Wurzel gespeichert. Fensterglas leuchtet warm.
  const netz = (m, glut) => {
    const v = bytes(m.v, Int16Array), c = bytes(m.c, Uint8Array), P = new Float32Array(v.length), C = new Float32Array(v.length);
    for (let i = 0; i < v.length; i += 3) { for (let k = 0; k < 3; k++) { P[i + k] = v[i + k] / m.s; C[i + k] = (c[i + k] / 255) ** 2; }
      if (glut && L.lampen && P[i + 2] < 8 && P[i + 1] > 2 && C[i + 2] > C[i] * 1.12 && C[i + 2] > .4 && C[i] > .2 && C[i] < .55) { C[i] = 3.4 * L.lampen; C[i + 1] = 1.9 * L.lampen; C[i + 2] = .7 * L.lampen; } }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(P, 3)); g.setAttribute('color', new T.BufferAttribute(C, 3)); g.setIndex(new T.BufferAttribute(bytes(m.i, m.w === 16 ? Uint16Array : Uint32Array), 1));
    return new T.Mesh(g, new T.MeshLambertMaterial({ vertexColors: true, flatShading: true, side: T.DoubleSide }));
  };
  s.add(new T.HemisphereLight(L.oben, '#6b5b45', L.amb)); const dl = new T.DirectionalLight(L.sonne, L.hell); dl.position.copy(sonne).multiplyScalar(100); s.add(dl);
  const club = d.club.map((m) => netz(m, 1)); s.add(...club);
  // Flächen mit Muster: Parkett, Tapete, Teppich, Gemälde. Schilder tragen den Namen des Clubs, der gerade betreten wird.
  const tafel = (art) => { const c = document.createElement('canvas'), x = c.getContext('2d'), a = art === 'aussen'; c.width = 1024; c.height = a ? 216 : 256; const W = c.width, H = c.height; x.fillStyle = a ? '#f2ecdb' : '#c9a45a'; x.beginPath(); x.roundRect(0, 0, W, H, a ? 34 : 4); x.fill(); x.fillStyle = '#173d30'; x.beginPath(); x.roundRect(10, 10, W - 20, H - 20, a ? 26 : 2); x.fill(); x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = a ? '#f2ecdb' : '#ecd9a4'; let g = a ? 118 : 104; do x.font = `500 ${g}px Caslon, Georgia, serif`; while (x.measureText(name).width > W - 90 && (g -= 4) > 30); x.fillText(name, W / 2, a ? H / 2 + 6 : H * .46); if (!a) { x.fillRect(W / 2 - 90, H * .78, 180, 5); } return c; };
  const flach = (b, unbel) => { const g = new T.BufferGeometry(), n = b.u.length / 2; g.setAttribute('position', new T.Float32BufferAttribute(b.p, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(b.u, 2)); g.computeVertexNormals(); let t; if (b.schild) t = new T.CanvasTexture(tafel(b.schild)); else { t = new T.Texture(); const i = new Image(); i.onload = () => { t.image = i; t.needsUpdate = true; }; i.src = b.url; } t.colorSpace = T.SRGBColorSpace; t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 8; return new T.Mesh(g, new T.MeshLambertMaterial({ map: t, side: T.DoubleSide, transparent: b.schild === 'aussen', ...(unbel ? { emissive: '#fff', emissiveMap: t, emissiveIntensity: unbel } : {}) })); };
  s.add(...d.schilder.map((b) => flach(b, L.lampen * .35)));
  // Himmel
  const himmel = new T.Mesh(new T.SphereGeometry(900, 32, 20), new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, fog: false, uniforms: { a: { value: new T.Color(L.oben) }, b: { value: new T.Color(L.horizont) }, s: { value: sonne }, f: { value: new T.Color(L.sonne) } },
    vertexShader: 'varying vec3 r;void main(){r=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec3 r;uniform vec3 a,b,s,f;float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5);}float n(vec2 p){vec2 i=floor(p),k=fract(p);k=k*k*(3.-2.*k);return mix(mix(h(i),h(i+vec2(1,0)),k.x),mix(h(i+vec2(0,1)),h(i+1.),k.x),k.y);}
    void main(){vec3 d=normalize(r);float y=max(d.y,0.);vec3 c=mix(b,a,pow(y,.48));float w=max(dot(d,s),0.);c+=f*(pow(w,9.)*.35+smoothstep(.9992,.9996,w)*3.);vec2 p=d.xz/(y+.12)*1.1;float q=n(p)*.5+n(p*2.1)*.3+n(p*4.3)*.2;c=mix(c,mix(b,f,.4)*1.12,smoothstep(.5,.86,q)*.6*smoothstep(.02,.2,y));gl_FragColor=vec4(c,1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    }` })); s.add(himmel);
  // Ufer und Hügel nach dem echten Gelände des Spiels
  const N = 81, H = bytes(d.h, Int16Array), hoch = (u, v) => { const x = klemm(u / 10 + 40, 0, 79.99), z = klemm((v + 150) / 10 + 40, 0, 79.99), i = x | 0, j = z | 0, f = x - i, g = z - j, q = (a, b) => H[(j + b) * N + i + a] / 20; return mix(mix(q(0, 0), q(1, 0), f), mix(q(0, 1), q(1, 1), f), g); };
  const g = new T.PlaneGeometry(800, 800, 160, 160).rotateX(-Math.PI / 2), p = g.attributes.position, farb = new Float32Array(p.count * 3), sand = new T.Color('#c9b48a'), gras = new T.Color('#5f7d3c'), wald = new T.Color('#3d5a34'), c = new T.Color();
  for (let i = 0; i < p.count; i++) { const u = p.getX(i), v = p.getZ(i) - 150, h = hoch(u, v); p.setXYZ(i, u, h, v); c.copy(sand).lerp(gras, weich((h - .7) / .9)).lerp(wald, weich((h - 14) / 26)); const r = .9 + (Math.sin(u * 12.9 + v * 78.2) * 43758.5 % 1) * .08; farb.set([c.r * r, c.g * r, c.b * r], i * 3); }
  g.setAttribute('color', new T.BufferAttribute(farb, 3)); g.computeVertexNormals(); s.add(new T.Mesh(g, new T.MeshLambertMaterial({ vertexColors: true })));
  // Bäume
  let z = 7; const zufall = () => (z = (z * 16807) % 2147483647) / 2147483647, orte = []; while (orte.length < 620) { const u = (zufall() - .5) * 640, v = -20 - zufall() * 420, h = hoch(u, v); if (h < 1.5 || (Math.abs(u) < 24 && v > -26) || (h < 10 && zufall() > .45)) continue; orte.push([u, h, v, .7 + zufall() * .9]); }
  const m = new T.Matrix4(), kegel = new T.InstancedMesh(new T.ConeGeometry(2.3, 10, 7).translate(0, 5.6, 0), new T.MeshLambertMaterial({ color: '#2f5137', flatShading: true }), 420), kugel = new T.InstancedMesh(new T.IcosahedronGeometry(3.2, 1).translate(0, 4.6, 0), new T.MeshLambertMaterial({ color: '#5c7f3f', flatShading: true }), 200);
  orte.forEach(([u, h, v, k], i) => { m.makeRotationY(i).scale(new T.Vector3(k, k * (i % 3 ? 1 : 1.25), k)).setPosition(u, h - .3, v); i < 420 ? kegel.setMatrixAt(i, m) : kugel.setMatrixAt(i - 420, m); }); s.add(kegel, kugel);
  // See mit Wellen, Himmelsspiegel und Sonnenglitzern
  const see = new T.ShaderMaterial({ transparent: true, uniforms: { t: { value: 0 }, w: { value: new T.Color(L.wasser) }, a: { value: new T.Color(L.oben) }, b: { value: new T.Color(L.horizont) }, f: { value: new T.Color(L.sonne) }, s: { value: sonne }, l: { value: L.lampen } },
    vertexShader: 'varying vec3 q;void main(){vec4 p=modelMatrix*vec4(position,1.);q=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}',
    fragmentShader: `varying vec3 q;uniform float t,l;uniform vec3 w,a,b,f,s;
    vec2 g(vec2 p){vec2 r=vec2(0);float k=.55,m=.34;for(int i=0;i<7;i++){float h=float(i)*2.4+.5;vec2 d=vec2(cos(h),sin(h));r+=d*cos(dot(p,d)*k+t*sqrt(k)*2.1+h)*m;k*=1.62;m*=.74;}return r;}
    void main(){vec3 e=q-cameraPosition;float D=length(e);e/=D;vec2 o=g(q.xz)*.16/(1.+D*.012);vec3 n=normalize(vec3(-o.x,1.,-o.y));vec3 r=reflect(e,n);r.y=abs(r.y);float F=.04+.96*pow(1.-max(dot(-e,n),0.),4.);
    vec3 h=mix(b,a,pow(r.y,.48))+f*pow(max(dot(r,s),0.),12.)*.4;vec3 c=mix(w,h,clamp(F,0.,.92));c+=f*pow(max(dot(r,s),0.),260.)*3.2;
    vec2 k=(q.xz-vec2(0.,13.))/vec2(13.,16.);c+=vec3(1.,.55,.2)*l*exp(-dot(k,k))*.22*(1.+o.x*5.);
    c=mix(c,b*.92,smoothstep(140.,620.,D));gl_FragColor=vec4(c,.965);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    }` }); const wasser = new T.Mesh(new T.PlaneGeometry(1700, 1700).rotateX(-Math.PI / 2), see); wasser.position.z = 300; s.add(wasser);
  // Lichterkette und Laternen
  if (L.lampen) {
    const bild = document.createElement('canvas'); bild.width = bild.height = 64; const x = bild.getContext('2d'), v = x.createRadialGradient(32, 32, 1, 32, 32, 32); v.addColorStop(0, '#fff'); v.addColorStop(.18, '#ffe2a0'); v.addColorStop(.5, '#ff9a3c44'); v.addColorStop(1, '#ff9a3c00'); x.fillStyle = v; x.fillRect(0, 0, 64, 64);
    const P = [], y = d.y + 3.15, ecken = [[-9.4, 5.4], [-9.4, 12], [0, 12], [9.4, 12], [9.4, 5.4]]; for (let i = 0; i < 4; i++) for (let k = 0; k < 9; k++) { const t = k / 9; P.push(mix(ecken[i][0], ecken[i + 1][0], t), y - Math.sin(t * Math.PI) * .45, mix(ecken[i][1], ecken[i + 1][1], t)); }
    const pg = new T.BufferGeometry(); pg.setAttribute('position', new T.Float32BufferAttribute(P, 3)); s.add(new T.Points(pg, new T.PointsMaterial({ map: new T.CanvasTexture(bild), size: 1.25, transparent: true, depthWrite: false, blending: T.AdditiveBlending, color: '#ffd9a0' })));
    for (const [u, h, w, k] of [[-5, d.y + 3, 9, 60], [5, d.y + 3, 9, 60], [0, d.y + 2.6, 4.6, 50]]) { const q = new T.PointLight('#ffa850', k * L.lampen, 26, 1.7); q.position.set(u, h, w); s.add(q); }
  }
  const boote = d.boats.map((b) => { const q = netz(b); s.add(q); return q; }), moewen = Array.from({ length: 5 }, () => { const q = new T.Mesh(new T.BufferGeometry().setAttribute('position', new T.Float32BufferAttribute([0, 0, .22, 0, 0, -.22, -1.1, .3, 0, 0, 0, .22, 1.1, .3, 0, 0, 0, -.22], 3)), new T.MeshBasicMaterial({ color: '#f7f3e8', side: T.DoubleSide })); s.add(q); return q; });
  // Die Clubstube: eigenes Licht, Kaminfeuer, Kerzen und Lampen
  const stube = new T.Scene(), y0 = d.y + .03, inn = new T.Group(); inn.position.y = y0; stube.add(inn); stube.background = new T.Color(L.dunst).multiplyScalar(L.lampen > 1.2 ? .25 : .8);
  inn.add(...d.innen.map((m) => netz(m)), ...d.bilder.map((b) => flach(b))); for (const m of d.glut) { const q = netz(m); q.material.dispose(); q.material = new T.MeshBasicMaterial({ color: new T.Color(3, 2.3, 1.35) }); inn.add(q); }
  stube.add(...club.map((q) => new T.Mesh(q.geometry, new T.MeshLambertMaterial({ vertexColors: true, flatShading: true, side: T.DoubleSide }))));
  stube.add(new T.HemisphereLight('#ffeed8', '#7a5a3e', L.lampen ? 1.7 : 2.3)); const tag = new T.DirectionalLight(L.sonne, L.lampen > 1.2 ? .3 : 1.5); tag.position.set(-3, 5, 12); stube.add(tag);
  for (const [x, y, z] of d.lampen) { const q = new T.PointLight('#ffc27a', 13, 9, 1.6); q.position.set(x, y0 + y - .25, z); stube.add(q); } const kron = new T.PointLight('#ffd49a', 20, 12, 1.5); kron.position.set(-1.1, y0 + 2.5, -.2); stube.add(kron); const theke = new T.PointLight('#ffcf8f', 11, 7, 1.6); theke.position.set(5, y0 + 2.7, -3.2); stube.add(theke);
  const feuer = new T.PointLight('#ff9a4a', 22, 9, 1.6); feuer.position.set(-6, y0 + .7, -3.1); stube.add(feuer);
  const fl = document.createElement('canvas'); fl.width = fl.height = 64; { const x = fl.getContext('2d'), v = x.createRadialGradient(32, 36, 2, 32, 34, 30); v.addColorStop(0, '#fff6d0'); v.addColorStop(.3, '#ffb03a'); v.addColorStop(.65, '#ff5a1466'); v.addColorStop(1, '#ff3a0000'); x.fillStyle = v; x.fillRect(0, 0, 64, 64); }
  const ft = new T.CanvasTexture(fl); ft.colorSpace = T.SRGBColorSpace; const flammen = Array.from({ length: 16 }, () => { const q = new T.Sprite(new T.SpriteMaterial({ map: ft, transparent: true, depthWrite: false, blending: T.AdditiveBlending })); stube.add(q); return q; });
  const schein = d.lampen.map(([x, y, z]) => { const q = new T.Sprite(new T.SpriteMaterial({ map: ft, transparent: true, depthWrite: false, blending: T.AdditiveBlending, opacity: .4 })); q.position.set(x, y0 + y, z); q.scale.setScalar(.9); stube.add(q); return q; });
  const kam = new T.PerspectiveCamera(38, 2, .1, 1400), A = new T.Vector3(), B = new T.Vector3();
  const fuell = new T.DirectionalLight('#ffe3c4', 0); fuell.position.set(-20, 18, -60); s.add(fuell); // hellt die Gesichter im Gegenlicht auf
  const spiel = besetzung(T, d, (m) => netz(m), s, stube, boote, y0);
  // Fünf Einstellungen: See, Steg, Terrasse, Tür, Clubstube mit Kamin
  const lauf = (t, breit) => {
    see.uniforms.t.value = t; const weg = breit < 1 ? 1.45 : 1;
    boote.forEach((b, i) => { const [x, z, v, r] = [[-34, 118, -1.6, -1.25], [-15 + t * 3.1, 84, 0, 1.45], [44 - t * 1.9, 128, 0, -1.7]][i]; b.position.set(x + (i ? 0 : -t * v), Math.sin(t * 1.3 + i) * .08, z); b.rotation.set(Math.sin(t * .9 + i) * .03, r, (i === 1 ? -.13 : .09) + Math.sin(t * 1.1 + i) * .025, 'YXZ'); });
    moewen.forEach((q, i) => { const w = t * .35 + i * 1.3; q.position.set(-10 + Math.cos(w) * (18 + i * 3), 13 + i * 1.3 + Math.sin(w * 2), 60 + Math.sin(w) * 20); q.rotation.y = -w; const f = Math.sin(t * 7 + i) * .5; q.geometry.attributes.position.setY(2, .3 + f); q.geometry.attributes.position.setY(4, .3 + f); q.geometry.attributes.position.needsUpdate = true; });
    spiel(t, SCHNITTE); const [s1, s2, s3, s4] = SCHNITTE, hoch2 = breit < 1; let drin = false; fuell.intensity = t < s1 ? L.hell * .62 : 0;
    if (t < s1) { const k = t / s1; A.set(mix(8, 2, k), mix(1.1, 1.7, k), mix(66, 63, k)); B.set(mix(-9, 1, weich(k)), 3.4, 86); if (hoch2) A.z -= 7; }
    else if (t < s2) { const k = weich((t - s1) / (s2 - s1)); A.set(mix(-13, -1.2, k), mix(3.2, 4.6, k), mix(58, 27, k) * (hoch2 ? 1.12 : 1)); B.set(mix(2, 0, k), mix(4.2, 5.2, k), 0); }
    else if (t < s3) { const k = weich((t - s2) / (s3 - s2)); A.set(mix(-9.4, 3.6, k), mix(3.7, 3.9, k), hoch2 ? 20 : 17.4); B.set(mix(-5.6, 3.4, k), hoch2 ? 3.5 : 3.05, 8.4); }
    else if (t < s4) { const k = (t - s3) / (s4 - s3), q = k * k * (1.6 - .6 * k); A.set(mix(3.4, .1, weich(k)), mix(5.2, 3.75, k), mix(21, 7.4, q) * (hoch2 ? 1.1 : 1)); B.set(0, mix(4.6, 3.6, k), 0); }
    else { drin = true; const u = t - s4, k = weich((u - .5) / 6.6); // Von der Tür an der Bar vorbei zum Kamin
      A.set(mix(1.6, -5.75, k), y0 + mix(1.75, hoch2 ? 1.6 : 1.85, k), mix(4.2, hoch2 ? .75 : 1.15, weich(k * 1.5))); const w = weich((u - .5) / 5.8), n = weich((u - 4.6) / 2.6); B.set(mix(3.6, -6, w), y0 + mix(1.5, 1.25, w) - n * (hoch2 ? 1.5 : 1.6), mix(-4.4, -4.6, w)); }
    if (drin) { feuer.intensity = 20 + Math.sin(t * 11) * 4 + Math.sin(t * 23.7) * 4 + Math.sin(t * 5.3) * 3; flammen.forEach((q, i) => { const l = (t * (1.1 + (i % 5) * .17) + i * .37) % 1; q.position.set(-6 + Math.sin(i * 2.4) * .42 + Math.sin(t * 6 + i) * .04, y0 + .42 + l * .62, -4.1 + (i % 3) * .06); const g = (1 - l) * .52 + .08; q.scale.set(g * .8, g * 1.35, 1); q.material.opacity = (1 - l) * .85; }); schein.forEach((q, i) => { q.material.opacity = .36 + Math.sin(t * 2 + i) * .03; }); }
    kam.position.copy(A); kam.lookAt(B); kam.fov = drin ? (breit < 1 ? 68 : 52) : breit < 1 ? 58 : 38; kam.aspect = breit; kam.updateProjectionMatrix(); return drin ? stube : s;
  };
  return { s, stube, kam, lauf };
}

// Wellen und Schiffsglocke, im Browser erzeugt
function ton() {
  const K = window.AudioContext || window.webkitAudioContext; if (!K) return { aus() {} }; const a = new K(), g = a.createGain(); g.gain.value = 0; g.gain.linearRampToValueAtTime(.5, a.currentTime + 1.5); g.connect(a.destination);
  const b = a.createBuffer(1, a.sampleRate * 4, a.sampleRate), d = b.getChannelData(0); let l = 0; for (let i = 0; i < d.length; i++) { l = l * .985 + (Math.random() * 2 - 1) * .015; d[i] = l * 5; }
  const r = a.createBufferSource(); r.buffer = b; r.loop = true; const f = a.createBiquadFilter(), w = a.createGain(), o = a.createOscillator(), og = a.createGain(); f.type = 'lowpass'; f.frequency.value = 620; o.frequency.value = .16; og.gain.value = .16; w.gain.value = .24; o.connect(og).connect(w.gain); r.connect(f).connect(w).connect(g); r.start(); o.start();
  const glocke = (t) => [880, 1318, 2110, 2794].forEach((h, i) => { const q = a.createOscillator(), e = a.createGain(); q.frequency.value = h; e.gain.setValueAtTime(0, a.currentTime + t); e.gain.linearRampToValueAtTime(.12 / (i + 1), a.currentTime + t + .008); e.gain.exponentialRampToValueAtTime(.0001, a.currentTime + t + 2.6 - i * .4); q.connect(e).connect(g); q.start(a.currentTime + t); q.stop(a.currentTime + t + 3); });
  return { glocke, aus() { g.gain.cancelScheduledValues(a.currentTime); g.gain.setTargetAtTime(0, a.currentTime, .2); setTimeout(() => a.close().catch(() => {}), 1200); } };
}

/* Spielt den Film und endet, sobald er vorbei ist oder übersprungen wird.
   texte: { name, gruss, eintreten, ueberspringen, tonAn, tonAus } */
export async function film({ licht = 'abend', texte, schritt }) {
  const e = document.createElement('div'); e.className = 'film'; e.setAttribute('role', 'dialog'); e.setAttribute('aria-modal', 'true'); e.setAttribute('aria-label', texte.name);
  const el = (tag, k, t) => { const x = document.createElement(tag); x.className = k; if (t) x.textContent = t; return x; };
  const flaeche = el('canvas', 'film-bild'), titel = el('div', 'film-titel'), wappen = el('div', 'film-wappen', (texte.name.match(/\p{L}/u) || ['U'])[0].toUpperCase()), leiste = el('div', 'film-leiste'), weg = el('button', 'film-knopf', texte.ueberspringen), laut = el('button', 'film-knopf', texte.tonAn), rein = el('button', 'knopf lume film-rein', texte.eintreten);
  titel.append(wappen, el('h2', '', texte.name), el('p', '', texte.gruss), rein); leiste.append(laut, weg); e.append(flaeche, el('div', 'film-balken oben'), el('div', 'film-balken unten2'), titel, leiste); const vorher = document.activeElement; document.body.append(e); document.documentElement.classList.add('film-laeuft'); weg.focus();
  let r, B, k, ende, stop = false, raf = 0; const fertig = new Promise((ok) => (ende = ok));
  const zu = () => { if (stop) return; stop = true; cancelAnimationFrame(raf); k?.aus(); e.classList.add('raus'); removeEventListener('keydown', taste, true); setTimeout(() => { for (const z of [B?.s, B?.stube]) z?.traverse((q) => { q.geometry?.dispose(); q.material?.dispose?.(); }); r?.dispose(); r?.forceContextLoss?.(); e.remove(); document.documentElement.classList.remove('film-laeuft'); vorher?.isConnected && vorher.focus(); }, 700); ende(); };
  const taste = (v) => { if (v.key === 'Escape') { v.preventDefault(); v.stopPropagation(); zu(); } if (v.key === 'Tab') { const l = [laut, weg, ...(e.classList.contains('titel') ? [rein] : [])], i = l.indexOf(document.activeElement); v.preventDefault(); l[(i + (v.shiftKey ? -1 : 1) + l.length) % l.length].focus(); } };
  addEventListener('keydown', taste, true); weg.onclick = rein.onclick = zu; laut.onclick = () => { if (k) { k.aus(); k = null; laut.textContent = texte.tonAn; } else { try { k = ton(); if (e.classList.contains('titel')) k.glocke?.(.1); } catch { k = null; return; } laut.textContent = texte.tonAus; } };
  const zeigTitel = () => { if (!e.classList.contains('titel')) { e.classList.add('titel'); k?.glocke?.(.1); rein.focus(); } };
  if (matchMedia('(prefers-reduced-motion:reduce)').matches && !schritt) { e.classList.add('da', 'ruhig'); zeigTitel(); }
  try {
    const [T, d] = await laden(); if (stop) return fertig;
    r = new T.WebGLRenderer({ canvas: flaeche, antialias: true, preserveDrawingBuffer: !!schritt }); r.setPixelRatio(Math.min(devicePixelRatio || 1, 1.75)); r.toneMapping = T.ACESFilmicToneMapping; r.toneMappingExposure = 1.05; await document.fonts?.load('500 80px Caslon').catch(() => {}); B = buehne(T, d, LICHT[licht] || LICHT.abend, texte.name); r.compile(B.stube, B.kam);
    const bild = (t) => { const w = e.clientWidth, h = e.clientHeight, gr = r.getSize(new T.Vector2()); if (gr.x !== w || gr.y !== h) r.setSize(w, h, false); r.render(B.lauf(t, w / h), B.kam); e.classList.toggle('schnitt', SCHNITTE.some((x, i) => Math.abs(t - x) < (i === 3 ? .3 : .16))); if (t > 20.8) zeigTitel(); };
    if (schritt) { schritt(bild, zu); e.classList.add('da'); return fertig; }
    if (e.classList.contains('ruhig')) { bild(DAUER); return fertig; }
    bild(0); e.classList.add('da'); let t = 0, alt = performance.now();
    const los = (jetzt) => { if (stop) return; t += Math.min(.05, (jetzt - alt) / 1000); alt = jetzt; bild(Math.min(t, DAUER + Math.max(0, t - DAUER) * .15)); raf = requestAnimationFrame(los); }; raf = requestAnimationFrame(los);
  } catch { e.classList.add('da', 'ohne'); zeigTitel(); } // Ohne 3D bleibt der Titel mit Wappen
  return fertig;
}
