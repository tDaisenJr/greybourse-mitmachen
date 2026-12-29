"""Schreibt die Seiten in second-brain/*.md aus daten.json und sucht zu jeder Ansicht die passende Stelle im Code.
Nach Änderungen am Code: python3 tools/second-brain.py. Neue Bilder: tools/second-brain-bilder.py"""
import json,re,glob,os
os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)),'..')); D=json.load(open('second-brain/daten.json',encoding='utf8')); IDEE={i[0]:i for i in D['ideen']}; P=['🔴','🟢','⚪']
WEGE={}; ORT={}
for f in sorted(glob.glob('src/*.js')):
    for i,z in enumerate(open(f,encoding='utf8'),1):
        for m in re.finditer(r"r\('GET', '(/[^']*)'",z): WEGE.setdefault(re.sub(r':\w+','*',m[1]),(f,i))
DATEI={}
for f in sorted(glob.glob('public/*.js')):
    DATEI[f]=open(f,encoding='utf8').read().split('\n')
    for i,z in enumerate(DATEI[f]):
        for m in re.finditer(r"\bV(?:\.(\w+)|\['([\w-]+)'\]) = ",z): ORT.setdefault(m[1] or m[2],(f,i+1))
link=lambda f,i:f'[`{f}`, Zeile {i}](../{f}#L{i})'
def code(weg):
    k=weg if weg in ORT else weg.split('-')[0]; assert k in ORT,weg
    f,i=ORT[k]; z=DATEI[f]; t=''; j=i-1
    while True:
        t+=z[j]+'\n'; j+=1
        if j>=len(z) or j-i>40 or re.match(r'\s*(V|A|F)[.\[]|(const|function|async function|export) ',z[j]): break
    h=[]
    for w in dict.fromkeys(re.findall(r"get\(\s*[`'](/[^`'?]*)",t)):
        q=re.sub(r'\$\{[^}]*\}','*',w); r=WEGE.get(q) or WEGE.get(q+'*')
        if r and link(*r) not in h: h.append(link(*r))
    return link(f,i),h[:3]
um=str.maketrans({'ä':'ae','ö':'oe','ü':'ue','ß':'ss',' ':'-'}); datei=lambda i,b:f'{i}-{b["name"].lower().translate(um)}.md'
for alt in glob.glob('second-brain/*.md'): os.remove(alt)
def schreib(n,t): open('second-brain/'+n,'w',encoding='utf8').write(t.rstrip()+'\n')
n=0; inhalt=''; B=D['bereiche']
for bi,b in enumerate(B,1):
    nav=' | '.join(x for x in [bi>1 and f'[Zurück: {B[bi-2]["name"]}]({datei(bi-1,B[bi-2])})','[Übersicht](README.md)',bi<len(B) and f'[Weiter: {B[bi]["name"]}]({datei(bi+1,B[bi])})'] if x)
    t=f'# {b["name"]}\n\n{nav}\n\nFür: {b["wer"]}\n'; inhalt+=f'\n### [{b["name"]}]({datei(bi,b)})\n\n{b["wer"]}\n\n<table>\n'; zellen=[]
    for name,weg,_,zweck,ids in b['ansichten']:
        n+=1; v,h=code(weg)
        t+=f'\n## {n}. {name}\n\n![{name} am Handy und am Bildschirm](bilder/{n:02d}.jpg)\n\n{zweck}\n\n**Code:** Oberfläche in {v}'+(f'. Server in {", ".join(h)}' if h else '')+'\n'+(''.join(f'\n- {P[IDEE[q][3]]} **{IDEE[q][1]}:** {IDEE[q][2]}' for q in ids)+'\n' if ids else '')
        zellen.append(f'<td width="33%" valign="top"><a href="{datei(bi,b)}"><img src="bilder/{n:02d}.jpg" alt="{name}"></a><br><b>{n}. {name}</b><br>{zweck}</td>')
    while len(zellen)%3: zellen.append('<td width="33%"></td>')
    inhalt+=''.join('<tr>'+''.join(zellen[i:i+3])+'</tr>\n' for i in range(0,len(zellen),3))+'</table>\n'; schreib(datei(bi,b),t+f'\n---\n\n{nav}\n')
ideen=''.join(f'\n### {P[k]} {s}\n\n'+'\n'.join(f'- **{i[0]}. {i[1]}:** {i[2]}' for i in D['ideen'] if i[3]==k)+'\n' for k,s in enumerate(D['stufen']))
schreib('README.md',f'''# Second Brain

Die ganze App auf einen Blick: {n} Ansichten, der passende Code dazu und was noch besser werden kann. Tippe auf ein Bild, dann siehst du die Ansicht groß und kommst direkt an die richtige Stelle im Code.

[![Die ganze App in einem Bild: alle Ansichten mit nummerierten Ideen](bilder/karte.jpg)](bilder/karte.jpg)

## Alle Ansichten
{inhalt}
## Offene Ideen

Eine davon bauen? Such dir im [README](../README.md#such-dir-eine-aufgabe) eine Aufgabe aus oder [schlag etwas vor](https://github.com/tDaisenJr/greybourse-mitmachen/issues/new?template=idee.yml).
{ideen}
Personen, Angebote und Bewertungen auf den Bildern sind erfunden, die Uhrenbilder sind Symbolbilder.
''')
print(n,'Ansichten')
