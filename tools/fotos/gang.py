# Aufnahmen ohne Sekundenzeiger, dazu die Lage der Drehachse. Den Zeiger zeichnet die App darüber, er läuft mit der echten Uhrzeit (public/gang.js).
# Aufruf: python3 tools/fotos/gang.py ZIELORDNER [Namen]
import sys,os,json,inspect; from math import sin,cos; from PIL import Image,ImageDraw,ImageFilter; ziel=sys.argv[1]; nur=sys.argv[2:]; sys.path.insert(0,os.path.dirname(__file__))
q=open(os.path.join(os.path.dirname(__file__),'aufnahmen.py')).read().split('G={}')[0]; q=q[q.index('SW,BL'):]
from studio import *; from bpy_extras.object_utils import world_to_camera_view as wcv
exec(q)
for k,(a,kw,bo,ro,ca) in U.items():
    f=f'{ziel}/{k}.jpg'
    if (nur and k not in nur) or os.path.exists(f[:-4]+'.json'): continue
    M.clear(); neu(); uhr(*a,**kw); kind=a[1]; H={'chrono':1.05,'eckig':.68,'dezentral':.62}.get(kind,1.0)
    c,l=((-.66,0),.32) if kind=='chrono' else ((.72,-.72),.304) if kind=='dezentral' else ((0,0),1.36*H)
    for o in list(bpy.data.objects):
        if (kind in('chrono','dezentral') and o.name.startswith('tz') and abs(o.location.x-c[0])<.01 and abs(o.location.y-c[1])<.01) or (kind not in('chrono','dezentral') and o.name.startswith('sek')): bpy.data.objects.remove(o)
    # Nur der Streifen unter dem Zeiger wird neu gerechnet und weich in die vorhandene Aufnahme gesetzt
    al=0 if kind=='chrono' else 3.62; L=l*1.1
    if kind in('chrono','dezentral'): al={'chrono':.7,'dezentral':2.4}[kind]
    ren=bpy.ops.render.render
    def vor(**k_):
        sc=bpy.context.scene; bpy.context.view_layer.update(); z=.12+(.035 if kind in('chrono','dezentral') else .16); pt=lambda x,y:[(p:=wcv(sc,sc.camera,Vector((x,y,z))))[0]*800,(1-p[1])*1000]
        v.update(c=pt(*c),x=pt(c[0]+1,c[1]),y=pt(c[0],c[1]+1),p=[pt(c[0]+L*sin(al)*q,c[1]+L*cos(al)*q) for q in(-.3,1)]); xs,ys=zip(*v['p']); b=v['b']=[max(0,min(xs)-60),max(0,min(ys)-60),min(800,max(xs)+60),min(1000,max(ys)+60)]
        r=sc.render; r.use_border=True; r.use_crop_to_border=False; r.border_min_x,r.border_max_x,r.border_min_y,r.border_max_y=b[0]/800,b[2]/800,1-b[3]/1000,1-b[1]/1000; echt(write_still=True)
    v={}; echt=ren
    src=inspect.getsource(studio).replace('bpy.ops.render.render(write_still=True)','vor()'); ns=dict(globals()); ns['vor']=vor; exec(src,ns)
    ns['studio'](bo,ca,(800,1000),48,f,R(ro),{'stein':.15,'holz':.75,'dunkel':.7,'filz':.8}[bo])
    alt=Image.open(f'public/img/{k}.webp').convert('RGB'); neu_=Image.open(f).convert('RGB'); ma=Image.new('L',alt.size,0); d=ImageDraw.Draw(ma); d.line([tuple(q) for q in v['p']],fill=255,width=74); ma=ma.filter(ImageFilter.GaussianBlur(7))
    if kind not in('chrono','dezentral'): pass
    alt.paste(neu_,(0,0),ma); alt.save(f'{ziel}/{k}.webp','WEBP',quality=88,method=6)
    m,x,y=v['c'],v['x'],v['y']; g=kind in('chrono','dezentral'); kk=.93 if kind in('eckig','kissen') else 1
    json.dump({'m':[round(q,2) for q in(x[0]-m[0],x[1]-m[1],y[0]-m[0],y[1]-m[1],*m)],'l':l,'f':(kw.get('zeiger') or '') if not g else ('26282b' if kw.get('hell') else 'e9e6da'),'c':[-c[0],-c[1]],'r':round((2.05 if kind=='taucher' else 1.98)*kk,2)},open(f[:-4]+'.json','w')); print('FERTIG',k,flush=True)
