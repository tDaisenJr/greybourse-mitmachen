# Vier Stillleben zu den Themen der App: Poker, Zigarre, Segeln, Oldtimer. Aufruf: python3 tools/fotos/stillleben.py [name] [gross]
import sys,os; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__))); from studio import *
import random
T=TISCH; gr='gross' in sys.argv; wahl=[a for a in sys.argv[1:] if a not in('gross','licht','klein')]
def rrect(w,h,r,n=8):
    p=[]
    for cx,cy,a0 in((w/2-r,h/2-r,0),(-w/2+r,h/2-r,90),(-w/2+r,-h/2+r,180),(w/2-r,-h/2+r,270)):
        for i in range(n+1): a=R(a0+90*i/n); p.append((cx+r*cos(a),cy+r*sin(a)))
    return p
def gruppe(vor,loc,rot=(0,0,0)):
    e=bpy.data.objects.new('g',None); bpy.context.collection.objects.link(e)
    for o in list(bpy.context.collection.objects):
        if o not in vor and o is not e and o.parent is None: o.parent=e
    e.location=loc; e.rotation_euler=rot; return e
def alle(): return set(bpy.context.collection.objects)
def pik(s=1,um=False):
    p=[]
    for i in range(61):
        t=pi*2*i/60; x=16*sin(t)**3; y=13*cos(t)-5*cos(2*t)-2*cos(3*t)-cos(4*t); p.append((x/17,-y/17))
    return [(x*s,y*s) for x,y in p[:-1]]
def spiel(x,y,z,rot,wert,rueck=False):
    v=alle(); w=mat('karte','f4f1e8',0,.38,spec=.4); k=mat('druck','14382b' if rueck else '101312',0,.5)
    prisma('k',rrect(6.3,8.8,.34),0,.032,mat('ruecken','7d1e2c',0,.4) if rueck else w,bevel=.008)
    if rueck:
        prisma('r',rrect(5.7,8.2,.2),.03,.036,w); prisma('r2',rrect(5.5,8.0,.16),.034,.040,mat('ruecken','7d1e2c'))
        for i in range(-3,4):
            for j in range(-5,6):
                if (i+j)%2==0: o=prisma('q',[(0,-.3),(.24,0),(0,.3),(-.24,0)],.038,.043,w); o.location=(i*.72,j*.7,0)
    else:
        def spade(px,py,s,d=0):
            o=prisma('p',pik(s),.031,.036,k); o.location=(px,py,0); o.rotation_euler=(0,0,d)
            o=prisma('p2',[(-.32*s,-1.02*s),(.32*s,-1.02*s),(.06*s,-.2*s),(-.06*s,-.2*s)],.030,.0354,k); o.location=(px,py,0); o.rotation_euler=(0,0,d)
        spade(0,.1,1.25)
        for d in(1,-1):
            a=0 if d>0 else pi; text(wert,1.15,k,(-2.5*d,3.55*d,.034),ex=.002,rot=a); spade(-2.5*d,2.5*d,.3,a)
    return gruppe(v,(x,y,z),(0,0,R(rot)))
def chip(x,y,z,rot,col,hell='efe9da'):
    v=alle(); a=mat('chip'+col,col,0,.42,spec=.4); b=mat('chipw'+hell,hell,0,.42)
    dreh('c',[(.01,0),(1.93,0),(1.98,.05),(1.98,.29),(1.93,.34),(.01,.34)],a,N=96)
    for i in range(8):
        w=2*pi*i/8; q=R(8.5); P=[(r*cos(w+s*q),r*sin(w+s*q)) for r,s in((1.5,-1),(1.992,-1),(1.992,0),(1.992,1),(1.5,1))]; prisma('s',P,-.002,.347,b)
    dreh('ring',[(1.3,.343),(1.36,.345),(1.42,.343)],b,N=96); dreh('ring',[(.01,.342),(1.2,.342)],b,N=96); o=prisma('p',pik(.62),.342,.352,a); o.location=(0,.06,0)
    return gruppe(v,(x,y,z),(0,0,R(rot)))
def stapel(x,y,n,col,seed=1):
    r=random.Random(seed)
    for i in range(n): chip(x+r.uniform(-.09,.09),y+r.uniform(-.09,.09),T+i*.348,r.uniform(0,90),col if isinstance(col,str) else col[i%len(col)])
def poker():
    uhr('f3efe4','eckig',('leder','3a2015'),hell=True,sonne=False,zeiger='1c3a86')
    spiel(-6.6,3.7,T,16,'A'); spiel(-4.3,4.7,T+.035,3,'K')
    stapel(5.6,4.7,7,'7d1e2c',2); stapel(6.2,.5,4,'14382b',5); stapel(5.3,-3.6,2,('1d2f55','7d1e2c'),7)
    chip(-5.4,-4.6,T,20,'14382b'); chip(-6.9,-6.6,T,50,'7d1e2c')
def zigarre():
    uhr('efe8d8','dezentral',('leder','2b1a11'),hell=True,sonne=False,metall='e8c6a6')
    def eine(x,y,rot,dz=0):
        v=alle(); d=mat('deckblatt','5b3319',0,.62,bump=[('noise',7,.35),('noise',60,.2)],colvar=.45,spec=.25)
        dreh('z',[(.01,0),(.42,.02),(.66,.16),(.82,.5),(.9,1.2),(.93,3),(.94,8),(.93,12.6),(.9,12.9),(.86,12.95),(.01,12.93)],d,N=96)
        dreh('b',[(.945,2.6),(.955,2.62),(.955,4.15),(.945,4.17)],mat('bauch','14382b',0,.35),N=96); g=mat('gold','d6b06a',1,.28)
        for z in(2.62,4.05): dreh('g',[(.957,z),(.96,z+.01),(.96,z+.1),(.957,z+.11)],g,N=96)
        dreh('t',[(.957,3.1),(.96,3.11),(.96,3.66),(.957,3.67)],mat('creme','eee6d2',0,.4),N=96)
        return gruppe(v,(x,y,T+.95+dz),(R(-90),0,R(rot)))
    eine(-6.6,-7.2,-8); eine(-4.5,-7.7,-5)
    # Die rechte brennt: Asche und Glut an der Spitze
    v=alle(); dreh('as',[(.90,12.35),(.915,12.4),(.90,12.8),(.86,13.05),(.6,13.2),(.01,13.24)],mat('asche','a9a59e',0,.95,bump=[('noise',9,.9),('noise',34,.6)],colvar=.5),N=96); g=bpy.data.materials.new('glut'); g.use_nodes=True; g.node_tree.nodes['Principled BSDF'].inputs['Emission Color'].default_value=(1,.12,.015,1); g.node_tree.nodes['Principled BSDF'].inputs['Emission Strength'].default_value=1.3; dreh('gl',[(.936,12.31),(.944,12.33),(.942,12.38),(.93,12.41)],g,N=96,mod=lambda t,j:1+.006*sin(t*9)+.004*sin(t*23)); gruppe(v,(-4.5,-7.7,T+.95),(R(-90),0,R(-5)))
    h=mat('streichholz','dcc79c',0,.7,bump=('strich',30,.2)); k=mat('kopf','7d1e2c',0,.75)
    for x,y,rot in((5.2,4.6,28),(6.1,3.7,52),(4.7,5.9,-12)):
        v=alle(); prisma('h',[(-2.2,-.1),(2.2,-.1),(2.2,.1),(-2.2,.1)],0,.2,h,bevel=.02); bpy.ops.mesh.primitive_uv_sphere_add(radius=.19,location=(2.25,0,.12),segments=24,ring_count=16); o=bpy.context.object; o.scale=(1.5,1,1); o.data.materials.append(k); bpy.ops.object.shade_smooth(); gruppe(v,(x,y,T),(0,0,R(rot)))
    # Abschneider: zwei Griffringe, Klinge
    v=alle(); s=mat('stahl_a','c9ccd0',1,.2); d=mat('griff','14201b',0,.3,coat=.6)
    prisma('k',rrect(3.4,2.3,.5),0,.34,s,bevel=.05); prisma('loch',[(.86*cos(R(6*i)),.86*sin(R(6*i))) for i in range(60)],.335,.345,mat('tief','060606',0,.9))
    for q in(-1,1): o=dreh('r',[(.82,.0),(1.28,.0),(1.34,.08),(1.34,.3),(1.28,.38),(.82,.38),(.76,.3),(.76,.08),(.82,0)],d,N=96); o.location=(q*2.6,0,0)
    gruppe(v,(6.1,-4.3,T),(0,0,R(62)))
def rohr(name,pts,r,m,zu=False):
    c=bpy.data.curves.new(name,'CURVE'); c.dimensions='3D'; c.bevel_depth=r; c.bevel_resolution=5; s=c.splines.new('POLY'); s.points.add(len(pts)-1)
    for q,p in zip(s.points,pts): q.co=(*p,1)
    s.use_cyclic_u=zu; s.use_smooth=True; o=bpy.data.objects.new(name,c); bpy.context.collection.objects.link(o); c.materials.append(m); return o
def tau(weg,r=.46,m2=None):
    from mathutils import Vector as V
    w=[V((x,y,z)) for x,y,z in weg]; L=0; st=[[],[],[]]
    for i,p in enumerate(w):
        t=(w[min(i+1,len(w)-1)]-w[max(i-1,0)]).normalized(); 
        if i: L+=(p-w[i-1]).length
        n=V((-t.y,t.x,0)).normalized(); b=t.cross(n)
        for k in range(3): a=L*1.75+2*pi*k/3; st[k].append(p+(n*cos(a)+b*sin(a))*r*.52)
    for k in range(3): rohr('l',st[k],r*.56,(m2 if (m2 and k==0) else mat('tau','ddd3ba',0,.85,bump=[('noise',26,.7),('noise',90,.4)],spec=.15)))
def segeln():
    uhr('17305a','taucher',('textil','17294a','e4dfd0','e4dfd0'),bezel='12264a')
    weg=[]; r=.46
    for i in range(1500):
        a=i/1500*2*pi*4.2; q=6.4-a/(2*pi)*.98; weg.append((-6.9+q*cos(a+.4),5.4+q*sin(a+.4),T+r))
    vor=[(-6.9+6.4*cos(.4)+ (1-s)*(.0)+ .5*sin(s*pi)*0, 5.4+6.4*sin(.4),T+r) for s in()]
    p0=weg[0]; e=[]
    for i in range(420):
        s=i/420; x=p0[0]+ (6.0-p0[0])*s**1.4+ .9*sin(s*pi*1.2)*(1-s); y=p0[1]-17*s; e.append((x+ (0 if s<.0 else 0),y,T+r))
    # Auslauf rechts an der Uhr vorbei
    x0,y0=p0[0],p0[1]; aus=[(4.6+1.1*sin(t*1.7+.5)+ (x0-4.6-1.1*sin(.5))*max(0,1-t*1.1)**2,y0-t*7.2,T+r) for t in [j/160 for j in range(0,420)]]
    tau(aus[::-1]+weg,r,mat('kennfaden','1d2f55',0,.8,bump=('noise',40,.6)))
    m=mat('messing','c99a4b',1,.22,rmap=(9,.5)); v=alle()
    u=[(1.0*cos(a),1.0*sin(a)+1.4,0) for a in [pi*j/40 for j in range(41)]]; rohr('sch',[(1.0,-.9,0),*u,(-1.0,-.9,0)],.27,m)
    for q in(-1,1): o=dreh('auge',[(.01,-.3),(.5,-.3),(.54,-.24),(.54,.24),(.5,.3),(.01,.3)],m,N=64); o.rotation_euler=(0,R(90),0); o.location=(q,-1.05,0)
    o=dreh('bolzen',[(.01,-1.9),(.2,-1.9),(.24,-1.84),(.24,1.75),(.44,1.76),(.48,1.82),(.48,2.1),(.01,2.12)],m,N=48); o.rotation_euler=(0,R(90),0); o.location=(0,-1.05,0)
    gruppe(v,(-6.3,-5.4,T+.55),(0,0,R(38)))
def oldtimer():
    uhr('17191c','chrono',('leder','7a4624'),bezel='131517',zeile='CHRONOGRAPH')
    v=alle(); h=mat('holz','6b3a1c',0,.22,bump=[('strich',22,.12)],colvar=.55,spec=.5,coat=.9)
    pts=[(17.5*cos(R(a)),17.5*sin(R(a)),0) for a in range(0,360,2)]; rohr('kranz',pts,1.25,h,True)
    al=mat('alu','c4c8ca',1,.24,bump=('strich',60,.15))
    rohr('inlay',[(17.5*cos(R(a)),17.5*sin(R(a)),1.2) for a in range(0,360,2)],.09,al,True)
    ni=mat('niet','d9dcdf',1,.12)
    for a in range(0,360,9): bpy.ops.mesh.primitive_uv_sphere_add(radius=.17,location=(16.75*cos(R(a)),16.75*sin(R(a)),.98),segments=20,ring_count=12); o=bpy.context.object; o.data.materials.append(ni); bpy.ops.object.shade_smooth()
    for a in(-62,): 
        o=prisma('speiche',[(3,-1.5),(16.8,-1.9),(16.8,1.9),(3,1.5)],-.12,.1,al,bevel=.05); o.rotation_euler=(0,0,R(a))
    gruppe(v,(-15.2,14.6,T+1.25))
    v=alle(); s=mat('stahl_k','c9ccd0',1,.18,rmap=(8,.6)); 
    P=[(0,-.42),(2.9,-.42),(3.15,-.16),(3.15,.05),(2.9,.32),(2.6,.12),(2.3,.36),(2.0,.1),(1.7,.38),(1.4,.14),(1.1,.36),(.8,.36),(0,.42)]
    prisma('bart',[(x+1.15,y) for x,y in P],0,.22,s,bevel=.03); 
    dreh('reide',[(.42,0),(1.32,0),(1.42,.06),(1.42,.2),(1.32,.26),(.42,.26),(.38,.2),(.38,.06),(.42,0)],s,N=96)
    rohr('ring',[(-1.35+1.0*cos(R(a)),1.0*sin(R(a)),.35+.1*sin(R(a*2))) for a in range(0,360,6)],.07,s,True)
    le=mat('leder_a','8a1f2f',0,.55,bump=[('leder',9,.25),('noise',50,.2)],spec=.35); pts=[(-2.0,-.55),(-2.0,.55)]+[(-4.4+1.35*cos(R(a)),1.35*sin(R(a))) for a in range(70,291,10)]
    prisma('fob',pts,0,.3,le,bevel=.07,seg=3); dreh('oese',[(.2,.29),(.24,.33),(.4,.33),(.44,.29)],s,N=48).location=(-2.35,0,0)
    st=mat('naht','e8dfc8',0,.7)
    for a in range(78,284,12): o=prisma('n',[(-.11,-.03),(.11,-.03),(.11,.03),(-.11,.03)],.29,.33,st,bevel=.01); o.location=(-4.4+1.14*cos(R(a)),1.14*sin(R(a)),0); o.rotation_euler=(0,0,R(a+90))
    gruppe(v,(6.4,-4.2,T),(0,0,R(72)))
S={'poker':(poker,'1b4636',(1.2,-8,26),(.2,.2,0),62,14),'zigarre':(zigarre,'a9774c',(1.2,-8,26),(-.2,-.1,0),62,-12),'segeln':(segeln,'bccfbb',(1.2,-8,26),(-.5,.2,0),62,10),'oldtimer':(oldtimer,'d9c9a6',(1.2,-8,26),(.1,.2,0),62,-10)}
# Für bewegtes Licht (licht.py): einmal mit Sonne, einmal ohne, dazu die Lage jedes Bildpunkts und die Sekundenanzeige
ZEIGER={'poker':((0,0),1.0*.68*1.36,'zentral'),'segeln':((0,0),1.36,'zentral'),'zigarre':((.72,-.72),.33,'klein'),'oldtimer':((-.66,0),.33,'klein')}
def lichtpaar(n,f,pa,pos,z,le,rot,res,aus):
    import json; from bpy_extras.object_utils import world_to_camera_view as wcv
    M.clear(); neu(); f(); (cx,cy),lang,art=ZEIGER[n]
    for o in list(bpy.data.objects):
        if (art=='zentral' and o.name.startswith('sek')) or (art=='klein' and o.name.startswith('tz') and abs(o.location.x-cx)<.01 and abs(o.location.y-cy)<.01): bpy.data.objects.remove(o)
    sonne('/tmp/licht/x.jpg',(24,30),1,pos,z,le,rot,.1,papier=pa,fen=False); sc=bpy.context.scene; r=sc.render; r.resolution_x,r.resolution_y=res; sc.cycles.samples=110; r.image_settings.file_format='PNG'; r.filepath=aus+n+'-a.png'; bpy.ops.render.render(write_still=True)
    l=[o for o in bpy.data.objects if o.type=='LIGHT'][0]; m=l.rotation_euler.to_matrix(); hoch=.18 if n!='poker' else .18
    pt=lambda x,y:[(q:=wcv(sc,sc.camera,Vector((x,y,hoch+.16 if art=='zentral' else hoch+.04))))[0],1-q[1]]
    json.dump({'mitte':pt(cx,cy),'x':pt(cx+1,cy),'y':pt(cx,cy+1),'lang':lang,'art':art,'sonne':[list(q) for q in m]},open(aus+n+'.json','w'))
    l.data.energy=0; sc.cycles.samples=80; r.filepath=aus+n+'-b.png'; bpy.ops.render.render(write_still=True)
    em=bpy.data.materials.new('lage'); em.use_nodes=True; t=em.node_tree; t.nodes.clear(); g=t.nodes.new('ShaderNodeNewGeometry'); a=t.nodes.new('ShaderNodeVectorMath'); a.operation='MULTIPLY_ADD'; a.inputs[1].default_value=(1/60,)*3; a.inputs[2].default_value=(.5,)*3; e=t.nodes.new('ShaderNodeEmission'); o=t.nodes.new('ShaderNodeOutputMaterial'); t.links.new(g.outputs['Position'],a.inputs[0]); t.links.new(a.outputs[0],e.inputs[0]); t.links.new(e.outputs[0],o.inputs[0])
    for ob in bpy.data.objects:
        if ob.name.startswith('glas'): ob.hide_render=True
        elif ob.type in('MESH','CURVE','FONT'): ob.data.materials.clear(); ob.data.materials.append(em)
    sc.view_settings.view_transform='Raw'; sc.view_settings.look='None'; sc.view_settings.exposure=0; sc.cycles.samples=8; sc.cycles.use_denoising=False; r.image_settings.color_depth='16'; r.filepath=aus+n+'-p.png'; bpy.ops.render.render(write_still=True)
if 'licht' in sys.argv:
    os.makedirs('/tmp/licht',exist_ok=True); k='klein' in sys.argv
    for n,(f,pa,pos,z,le,rot) in S.items():
        if n in sys.argv: lichtpaar(n,f,pa,pos,z,le,rot,(240,300) if k else (960,1200),'/tmp/licht/'); print(n,flush=True)
    sys.exit()
for n,(f,pa,pos,z,le,rot) in S.items():
    if wahl and n not in wahl: continue
    M.clear(); neu(); f(); sonne(('public/img/' if gr else '/tmp/')+n+('' if gr else '-probe')+'.jpg',(1280,1600) if gr else (400,500),72 if gr else 20,pos,z,le,rot,.1,papier=pa,fen=[(-7,0,1.1,60),(0,9,60,.9)]); print(n,flush=True)
