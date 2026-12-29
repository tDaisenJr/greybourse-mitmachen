"""Fotografiert jede Ansicht am Handy und am Bildschirm und baut daraus die Bilder in second-brain/bilder.
Vorher in einem zweiten Fenster die Demo starten: npm run demo. Dann: python3 tools/second-brain-bilder.py
Braucht einmalig: pip install playwright pillow && playwright install chromium"""
import json,os,base64,html,io,sys
from playwright.sync_api import sync_playwright
from PIL import Image
os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)),'..')); R='http://localhost:3000/'; Z='second-brain/bilder/'; T=sys.argv[1] if len(sys.argv)>1 else '/tmp/second-brain'; os.makedirs(T,exist_ok=True)
D=json.load(open('second-brain/daten.json',encoding='utf8')); e=html.escape; IDEE={i[0]:i for i in D['ideen']}
FONT=base64.b64encode(open('public/fonts/archivo.woff2','rb').read()).decode()
CSS='''@font-face{font-family:A;src:url(data:font/woff2;base64,'''+FONT+''');font-weight:100 900;font-stretch:62% 125%}*{box-sizing:border-box;margin:0}body{font:400 17px/1.4 A;color:#0f2e23;background:#c3cbc0}h1,h2{font-stretch:120%;letter-spacing:-.03em;line-height:1.05}img{display:block}'''
def kontext(b,w,h,gast):
    c=b.new_context(viewport={'width':w,'height':h},device_scale_factor=2 if w<600 else 1.25,locale='de-DE',timezone_id='Europe/Berlin'); c.add_init_script("sessionStorage.setItem('codespalte','0');addEventListener('DOMContentLoaded',()=>{const s=document.createElement('style');s.textContent='#codeauf{display:none!important}';document.head.append(s)})"); g=c.new_page()
    if not gast:
        g.goto(R+'#login'); g.wait_for_selector('[name=email]'); g.fill('[name=email]','haendler@demo.test'); g.fill('[name=password]','unruh-demo'); g.keyboard.press('Enter'); g.wait_for_timeout(4500)
    return g
def aufnahme(g,weg,art,f):
    g.goto(R+'#'+weg); g.wait_for_timeout(1900)
    if g.locator('#dlg[open]').count(): g.keyboard.press('Escape'); g.wait_for_timeout(400)
    if 'markt'==weg: g.click(f'.mk-a [data-k={art or "raster"}]'); g.wait_for_timeout(900)
    g.evaluate("scrollTo(0,0)"); g.wait_for_timeout(300); g.screenshot(path=f)
def jpg(p,f,q=84): Image.open(io.BytesIO(p)).convert('RGB').save(f,'JPEG',quality=q,optimize=True,progressive=True)
src=lambda f:'data:image/png;base64,'+base64.b64encode(open(f,'rb').read()).decode()
def klein(n): f=f'{T}/{n:02d}h.png'; k=f'{T}/{n:02d}k.png'; Image.open(f).convert('RGB').resize((330,714),Image.LANCZOS).save(k); return src(k)
with sync_playwright() as p:
    b=p.chromium.launch(); S={(w,g):kontext(b,w,h,g) for w,h in((390,844),(1280,800)) for g in(True,False)}; n=0
    for ber in D['bereiche']:
        for name,weg,art,_,_ in ber['ansichten']:
            n+=1
            for w,k in((390,'h'),(1280,'d')):
                f=f'{T}/{n:02d}{k}.png'
                if not os.path.exists(f): aufnahme(S[w,art=='gast'],weg,art,f)
    g=b.new_page(viewport={'width':1200,'height':675})
    for i in range(1,n+1):
        g.set_content(f'<style>{CSS}body{{height:675px;overflow:hidden;position:relative}}.d{{position:absolute;left:250px;top:64px;width:890px;border-radius:12px;overflow:hidden;box-shadow:0 26px 60px -18px #0f2e2399}}.h{{position:absolute;left:62px;top:96px;width:244px;border-radius:32px;border:7px solid #0b1f17;overflow:hidden;box-shadow:0 26px 50px -14px #0f2e23b3}}img{{width:100%}}</style><div class="d"><img src="{src(f"{T}/{i:02d}d.png")}"></div><div class="h"><img src="{src(f"{T}/{i:02d}h.png")}"></div>'); g.wait_for_timeout(120); jpg(g.screenshot(),f'{Z}{i:02d}.jpg')
    # Die ganze App in einem Bild
    n=0; z=''
    for ber in D['bereiche']:
        z+=f'<section><div class="t"><h2>{e(ber["name"])}</h2><p>{e(ber["wer"])}</p></div><div class="r">'
        for name,weg,art,_,ids in ber['ansichten']:
            n+=1; z+=f'<figure><div class="p"><img src="{klein(n)}"></div>'+'<div class="n">'+''.join(f'<i class="s{IDEE[q][3]}">{q}</i>' for q in ids)+f'</div><figcaption>{n}. {e(name)}</figcaption></figure>'
        z+='</div></section>'
    li=''.join(f'<h3>{t}</h3>'+''.join(f'<div class="li"><i class="s{q[3]}">{q[0]}</i><p><b>{e(q[1])}</b><br>{e(q[2])}</p></div>' for q in D['ideen'] if q[3]==k) for k,t in enumerate(D['stufen']))
    g=b.new_page(viewport={'width':1900,'height':1000},device_scale_factor=1.5)
    g.set_content(f'''<style>{CSS}body{{padding:56px 56px 48px;width:1900px}}h1{{font-size:60px;font-weight:620}}.u{{font-size:21px;margin:12px 0 30px}}main{{display:grid;grid-template-columns:1fr 400px;gap:44px;align-items:start}}section{{display:grid;grid-template-columns:170px 1fr;gap:16px;border-top:1px solid #0f2e2340;padding:26px 0 20px}}h2{{font-size:25px;font-weight:620}}.t p{{font-size:16px;margin-top:6px;opacity:.75}}.r{{display:grid;grid-template-columns:repeat(9,1fr);gap:10px}}
figure{{position:relative;perspective:900px;text-align:center}}.p{{width:104px;margin:0 auto;border-radius:15px;border:4px solid #0b1f17;overflow:hidden;transform:rotateY(-15deg) rotateX(3deg);box-shadow:-5px 3px 0 #0b1f17,8px 18px 26px -8px #0f2e2390}}.p img{{width:100%}}figcaption{{font-size:15px;line-height:1.25;margin-top:13px}}i{{font:640 15px/28px A;width:28px;height:28px;border-radius:50%;display:block;text-align:center;flex:none}}.n{{position:absolute;right:-3px;top:-8px;display:grid;gap:4px;z-index:2}}.s0{{background:#7d1e2c;color:#fff}}.s1{{background:#0f2e23;color:#fff}}.s2{{background:#fff;color:#0f2e23;box-shadow:inset 0 0 0 1.5px #0f2e23}}
aside{{background:#fff;border-radius:12px;padding:30px 28px}}aside h2{{font-size:28px}}aside h3{{font-size:20px;margin:24px 0 10px;font-stretch:112%}}.li{{display:grid;grid-template-columns:28px 1fr;gap:13px;margin-bottom:13px}}.li p{{font-size:16px;line-height:1.35}}</style><h1>Die ganze App in einem Bild</h1><p class="u">Jede Zeile ist ein Bereich, jedes Handy eine Ansicht. Die runden Nummern zeigen, wo etwas besser werden kann. Rechts steht, was gemeint ist.</p><main><div>{z}</div><aside><h2>{len(D["ideen"])} offene Ideen</h2>{li}</aside></main>'''); g.wait_for_timeout(1200); jpg(g.screenshot(full_page=True),Z+'karte.jpg',86); print(n,'Ansichten')
