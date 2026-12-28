import bpy, bmesh, math, sys, random
from math import sin,cos,pi,radians as R
from mathutils import Vector
def neu():
    bpy.ops.wm.read_factory_settings(use_empty=True)
def srgb(h): 
    c=[int(h[i:i+2],16)/255 for i in (0,2,4)]; return tuple((x/12.92 if x<=.04045 else ((x+.055)/1.055)**2.4) for x in c)+(1,)
M={}
def mat(name,col,metal=0,rough=.4,aniso=0,bump=None,coat=0,tang=None,rmap=None,spec=.5,colvar=0):
    if name in M: return M[name]
    m=bpy.data.materials.new(name); m.use_nodes=True; n=m.node_tree.nodes; l=m.node_tree.links; b=n['Principled BSDF']
    b.inputs['Base Color'].default_value=srgb(col) if isinstance(col,str) else col; b.inputs['Metallic'].default_value=metal; b.inputs['Roughness'].default_value=rough; b.inputs['Anisotropic'].default_value=aniso; b.inputs['Coat Weight'].default_value=coat; b.inputs['Coat Roughness'].default_value=.08; b.inputs['Specular IOR Level'].default_value=spec
    if tang: t=n.new('ShaderNodeTangent'); t.direction_type='RADIAL'; t.axis=tang; l.new(t.outputs[0],b.inputs['Tangent'])
    co=n.new('ShaderNodeTexCoord')
    if rmap: # feine Gebrauchsspuren
        q=n.new('ShaderNodeTexNoise'); q.inputs['Scale'].default_value=rmap[0]; q.inputs['Detail'].default_value=6; mr=n.new('ShaderNodeMapRange'); mr.inputs['To Min'].default_value=rough*(1-rmap[1]); mr.inputs['To Max'].default_value=rough*(1+rmap[1]); l.new(co.outputs['Object'],q.inputs['Vector']); l.new(q.outputs['Fac'],mr.inputs['Value']); l.new(mr.outputs[0],b.inputs['Roughness'])
    if colvar:
        q=n.new('ShaderNodeTexNoise'); q.inputs['Scale'].default_value=2.3; q.inputs['Detail'].default_value=8; mx=n.new('ShaderNodeMix'); mx.data_type='RGBA'; mx.blend_type='MULTIPLY'; mx.inputs['Factor'].default_value=1; mx.inputs[6].default_value=b.inputs['Base Color'].default_value; cr=n.new('ShaderNodeValToRGB'); cr.color_ramp.elements[0].position=.3; cr.color_ramp.elements[1].position=.72; cr.color_ramp.elements[0].color=(1-colvar,)*3+(1,); mp=n.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value=(.07,1.5,1) if name=='holz' else (1,1,1); l.new(co.outputs['Object'],mp.inputs[0]); l.new(mp.outputs[0],q.inputs['Vector']); l.new(q.outputs['Fac'],cr.inputs[0]); l.new(cr.outputs[0],mx.inputs[7]); l.new(mx.outputs[2],b.inputs['Base Color'])
    if bump:
        prev=None
        for (a,s,k) in ([bump] if isinstance(bump[0],str) else bump):
            if a=='leder': t=n.new('ShaderNodeTexVoronoi'); t.feature='DISTANCE_TO_EDGE'; t.inputs['Scale'].default_value=s; o=t.outputs['Distance']
            elif a=='welle': t=n.new('ShaderNodeTexWave'); t.wave_type='RINGS'; t.rings_direction='Z'; t.inputs['Scale'].default_value=s; o=t.outputs['Fac']
            elif a=='gewebe': t=n.new('ShaderNodeTexWave'); t.bands_direction='Y'; t.inputs['Scale'].default_value=s; o=t.outputs['Fac']
            elif a=='strich': t=n.new('ShaderNodeTexNoise'); t.inputs['Scale'].default_value=1; t.inputs['Detail'].default_value=5; mp=n.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value=(s,s*.018,s*.018) if name!='holz' else (.6,s,s); l.new(co.outputs['Object'],mp.inputs[0]); o=t.outputs['Fac']
            else: t=n.new('ShaderNodeTexNoise'); t.inputs['Scale'].default_value=s; t.inputs['Detail'].default_value=9; t.inputs['Roughness'].default_value=.6; o=t.outputs['Fac']
            l.new(mp.outputs[0] if a=='strich' else co.outputs['Object'],t.inputs['Vector']); bp=n.new('ShaderNodeBump'); bp.inputs['Strength'].default_value=k; bp.inputs['Distance'].default_value=.02; l.new(o,bp.inputs['Height'])
            if prev: l.new(prev.outputs[0],bp.inputs['Normal'])
            prev=bp
        l.new(prev.outputs[0],b.inputs['Normal'])
    M[name]=m; return m
def glas():
    m=bpy.data.materials.new('glas'); m.use_nodes=True; n=m.node_tree.nodes; l=m.node_tree.links; n.clear(); o=n.new('ShaderNodeOutputMaterial'); t=n.new('ShaderNodeBsdfTransparent'); g=n.new('ShaderNodeBsdfGlossy'); g.inputs['Roughness'].default_value=.0; g.inputs['Color'].default_value=(.75,.85,1,1); f=n.new('ShaderNodeFresnel'); f.inputs['IOR'].default_value=1.33; x=n.new('ShaderNodeMixShader'); l.new(f.outputs[0],x.inputs[0]); l.new(t.outputs[0],x.inputs[1]); l.new(g.outputs[0],x.inputs[2]); l.new(x.outputs[0],o.inputs[0]); return m
def obj(name,v,f,m,smooth=True,bevel=0,seg=3,ang=35):
    me=bpy.data.meshes.new(name); me.from_pydata(v,[],f); me.update(); o=bpy.data.objects.new(name,me); bpy.context.collection.objects.link(o); me.materials.append(m)
    b=bmesh.new(); b.from_mesh(me); bmesh.ops.recalc_face_normals(b,faces=b.faces); b.to_mesh(me); b.free()
    if bevel: q=o.modifiers.new('b','BEVEL'); q.width=bevel; q.segments=seg; q.limit_method='ANGLE'; q.angle_limit=R(30); q.harden_normals=True
    if smooth:
        for p in me.polygons: p.use_smooth=True
        me.set_sharp_from_angle(angle=R(ang))
    return o
def form(n): # Superellipse: 2 = rund, größer = eckiger
    return lambda t: 1 if n==2 else (abs(cos(t))**n+abs(sin(t))**n)**(-1/n)
def dreh(name,prof,m,fo=form(2),N=192,mod=None,deckel=False,ang=30):
    v=[];f=[]
    for i in range(N):
        t=2*pi*i/N; k=fo(t)
        for j,(r,z) in enumerate(prof): q=r*k*(mod(t,j) if mod else 1); v.append((q*cos(t),q*sin(t),z))
    P=len(prof)
    for i in range(N):
        for j in range(P-1): a=i*P+j; b=((i+1)%N)*P+j; f.append((a,b,b+1,a+1))
    if deckel: f.append(tuple(i*P+P-1 for i in range(N)))
    return obj(name,v,f,m,ang=ang)
def prisma(name,pts,z0,z1,m,bevel=0,loc=(0,0,0),rot=0,seg=2):
    n=len(pts); v=[(x,y,z0) for x,y in pts]+[(x,y,z1) for x,y in pts]; f=[tuple(range(n))[::-1],tuple(range(n,2*n))]+[(i,(i+1)%n,(i+1)%n+n,i+n) for i in range(n)]
    o=obj(name,v,f,m,bevel=bevel,seg=seg); o.location=loc; o.rotation_euler=(0,0,rot); return o
def rechteck(w,h,y0=0): return [(-w/2,y0),(w/2,y0),(w/2,y0+h),(-w/2,y0+h)]
def text(s,size,m,loc,font='caslon',ex=.004,rot=0,sp=1):
    c=bpy.data.curves.new('t','FONT'); c.body=s; c.size=size; c.align_x='CENTER'; c.align_y='CENTER'; c.extrude=ex; c.space_character=sp; c.font=bpy.data.fonts.load(__import__('os').path.join(__import__('os').path.dirname(__import__('os').path.abspath(__file__)),font+'.ttf'),check_existing=True); o=bpy.data.objects.new('t',c); bpy.context.collection.objects.link(o); o.location=loc; o.rotation_euler=(0,0,rot); c.materials.append(m); return o
TISCH=-.66
def bahn(s): # Höhenverlauf des Bandes ab Gehäuse, s in cm
    k=min(1,s/2.6); k=k*k*(3-2*k); return -.16*(1-k)+(TISCH+.13)*k
def band_leder(col,stich,seite,kind='leder',lang=8.5,w0=2.0,w1=1.75,start=1.78,m2=None):
    ma=mat('leder'+col,col,0,.46,bump=[('leder',26,.32),('noise',60,.18)],coat=.12,colvar=.34) if kind=='leder' else mat('kau'+col,col,0,.55,bump=('noise',90,.1)) if kind=='kautschuk' else mat('tex'+col,col,0,.85,bump=[('gewebe',9,.6),('noise',120,.4)],spec=.2)
    Q=20;L=120;v=[];f=[]
    for i in range(L+1):
        s=lang*i/L; w=(w0+(w1-w0)*min(1,s/5))/2; d=.17-.07*min(1,s/3.5) if kind!='textil' else .06; z=bahn(s)
        for j in range(Q):
            a=2*pi*j/Q; cx=abs(cos(a))**.35*(1 if cos(a)>=0 else -1); sz=abs(sin(a))**.55*(1 if sin(a)>=0 else -1); x=w*cx; pol=1+.35*max(0,1-(abs(x)/w/.72)**2) if sz>0 else 1; v.append((x,seite*(start+s),z+d*sz*pol))
    for i in range(L):
        for j in range(Q): a=i*Q+j; b=i*Q+(j+1)%Q; f.append((a,b,b+Q,a+Q))
    f+= [tuple(range(Q)),tuple(range(L*Q,L*Q+Q))[::-1]]; obj('band',v,f,ma,ang=60)
    if kind=='leder':
        sm=mat('naht'+stich,stich,0,.8,spec=.2); s=.25
        while s<lang-.2:
            w=(w0+(w1-w0)*min(1,s/5))/2-.13; d=.17-.07*min(1,s/3.5)
            for x in (-w,w):
                bpy.ops.mesh.primitive_uv_sphere_add(segments=10,ring_count=6,radius=1,location=(x,seite*(start+s),bahn(s)+d*1.0)); o=bpy.context.object; o.scale=(.022,.085,.02); o.data.materials.append(sm); bpy.ops.object.shade_smooth()
                o.rotation_euler=(math.atan2(bahn(s+.05)-bahn(s-.05),.1)*seite,0,0)
            s+=.235
    if kind=='textil' and m2:
        for q in (0,): obj('streif',[( x,seite*(start+lang*i/L),bahn(lang*i/L)+.092) for i in range(L+1) for x in (-.3,.3)],[(2*i,2*i+1,2*i+3,2*i+2) for i in range(L)],mat('tex'+m2,m2,0,.85,bump=[('gewebe',9,.6)],spec=.2))
def band_stahl(seite,farbe,w0=2.0,w1=1.62,lang=8.5):
    bu=mat('gebuerstet'+farbe,farbe,1,.27,bump=('strich',95,.22),rmap=(9,.3)); po=mat('poliert'+farbe,farbe,1,.09,rmap=(14,.7)); p=.43; s=.0;i=0
    while s<lang:
        w=w0+(w1-w0)*min(1,s/5.5); z=bahn(s+.15); an=math.atan2(bahn(s+.35)-bahn(s-.05),.4)
        for (x,b,m,d,off) in ((-w*.345,w*.3,bu,.15,0),(0,w*.375,po,.165,.0),(w*.345,w*.3,bu,.15,0)):
            o=prisma('glied',[(-b/2,-p*.485),(b/2,-p*.485),(b/2,p*.485),(-b/2,p*.485)],-d,d,m,bevel=.045,seg=4); o.location=(x,seite*(1.92+s+off),z); o.rotation_euler=(an*seite,0,0)
        s+=p;i+=1
def uhr(dial='141618',kind='taucher',strap=('stahl',),metall='c9ccd0',bezel=None,hell=False,name='Unruh',zeile='AUTOMATIK',zeit=(10,8),lume='dfe3cf',sonne=True,zeiger=None):
    n={'eckig':7,'kissen':3.6}.get(kind,2); fo=form(n); box=n!=2; tint='e9e4d8' if not hell else '1b1d20'
    bu=mat('gebuerstet'+metall,metall,1,.27,bump=('strich',95,.22),rmap=(9,.3)); po=mat('poliert'+metall,metall,1,.07,rmap=(14,.8)); si=mat('satin'+metall,metall,1,.26,aniso=.7,tang='Z'); ma=mat('matt'+metall,metall,1,.18)
    k=.93 if box else 1
    dreh('mitte',[(1.55*k,-.52),(1.8*k,-.5),(1.96*k,-.36),(2.0*k,-.3),(2.0*k,.12),(1.985*k,.15),(1.955*k,.17),(1.6*k,.18)],bu if not box else si,fo)
    dreh('boden',[(0.01,-.64),(1.5*k,-.64),(1.6*k,-.52)],si,fo)
    gl=.47
    if kind=='taucher':
        dreh('luen',[(1.9,.17),(2.03,.19),(2.05,.22),(2.05,.38),(2.03,.41),(1.99,.425),(1.965,.42)],po,N=720,mod=lambda t,j:1-.014*(1 if (t*96/pi)%2<.9 else 0) if 1<=j<=4 else 1,ang=25)
        ei=mat('keramik'+(bezel or dial),bezel or dial,0,.12,coat=1); dreh('einsatz',[(1.97,.418),(1.66,.49),(1.63,.488)],ei); gm=mat('ziffer','e6e3d6',0,.4)
        def auf(r): return .418+(1.97-r)/(1.97-1.66)*.072
        for i in range(60):
            a=-i*pi/30
            if i==0: continue
            if i%10==0: text(str(i),.2,gm,(1.815*sin(-a),1.815*cos(a),auf(1.815)+.012),'instrument',.004,a)
            elif i%5==0 or i<15:
                h,w=(.17,.034) if i%5==0 else (.1,.016); o=prisma('t',rechteck(w,h,-h/2),0,.005,gm); r=1.815; o.location=(r*sin(-a),r*cos(a),auf(r)-.001); o.rotation_euler=(R(-13),0,a)
        o=prisma('dreieck',[(-.13,.09),(.13,.09),(0,-.11)],0,.006,gm); o.location=(0,1.82,auf(1.82)); o.rotation_euler=(R(-13),0,0)
        Rd=1.6
    elif kind=='chrono' and bezel:
        dreh('luen',[(1.93,.17),(1.96,.2),(1.96,.34),(1.93,.385),(1.9,.39)],po); dreh('einsatz',[(1.9,.392),(1.63,.455),(1.6,.45)],mat('keramik'+bezel,bezel,0,.14,coat=1)); gm=mat('ziffer','e6e3d6',0,.4)
        for i,t in enumerate(('60','65','70','75','80','90','100','110','130','160','200','300','400','500')):
            a=-(3600/int(t))*R(6)%(2*pi); a=-(3600/int(t)*R(6)); text(t,.12,gm,(1.765*sin(-a),1.765*cos(a),.427),'instrument',.003,a)
        for i in range(60): a=-i*pi/30; o=prisma('t',rechteck(.012,.05),0,.004,gm); o.location=(1.62*sin(-a),1.62*cos(a),.452); o.rotation_euler=(0,0,a)
        Rd=1.58
    else:
        dreh('luen',[(1.95*k,.17),(1.965*k,.2),(1.95*k,.3),(1.88*k,.38),(1.78*k,.425),(1.73*k,.43),(1.69*k,.41),(1.685*k,.2)],po if kind!='sport' else si,fo); Rd=1.68*k
    dreh('rehaut',[(Rd+.02,.44),(Rd-.0,.42),(Rd-.09,.13)],mat('reh'+dial,dial if not hell else 'd9d9d4',.6,.25),fo); Rz=Rd-.085
    # Zifferblatt
    hoch=.12; dm=mat('zb'+dial+str(sonne),dial,.86 if sonne and not hell else .25 if sonne else 0,.3 if sonne else .55,aniso=.82 if sonne else 0,tang='Z' if sonne else None,coat=.35 if not hell else .1)
    dreh('blatt',[(0.004,hoch),(Rd,hoch)],dm,fo,deckel=False)
    ti=mat('druck'+tint,tint,0,.5); lm=mat('lume'+lume,lume,0,.6)
    def ring(r,w,z=hoch+.002,m=ti,c=(0,0),fo_=form(2)): o=dreh('ring',[(r-w/2,z),(r+w/2,z)],m,fo_,N=96); o.location=(c[0],c[1],0); return o
    def teil(n_,r,h,w,skip=None,c=(0,0),z=hoch,m=ti):
        for i in range(n_):
            if skip and i%skip==0: continue
            a=-i*2*pi/n_; o=prisma('s',rechteck(w,h,-h),0,.004,m); o.location=(c[0]+r*sin(-a),c[1]+r*cos(a),z); o.rotation_euler=(0,0,a)
    def setz(i,r,w,h,le=True,t=.045):
        a=-i*pi/6; o=prisma('idx',rechteck(w,h,-h),0,t,po,bevel=.012); o.location=(r*sin(-a),r*cos(a),hoch); o.rotation_euler=(0,0,a)
        if le: o=prisma('il',rechteck(w-.035,h-.035,-h+.0175),0,t+.004,lm); o.location=(r*sin(-a),r*cos(a),hoch); o.rotation_euler=(0,0,a)
    def datum(x,y=0,w=.3,h=.235,t='27',rot=0):
        prisma('dr',[(x-w/2-.025,y-h/2-.025),(x+w/2+.025,y-h/2-.025),(x+w/2+.025,y+h/2+.025),(x-w/2-.025,y+h/2+.025)],hoch,hoch+.02,po,bevel=.008); prisma('df',[(x-w/2,y-h/2),(x+w/2,y-h/2),(x+w/2,y+h/2),(x-w/2,y+h/2)],hoch,hoch+.022,mat('papier','f4f2ea',0,.6)); text(t,.2,mat('schwarz','14161a',0,.5),(x,y-.005,hoch+.024),'instrument',.001)
    def totali(cx,cy,r,z12,w):
        o=dreh('tot',[(0.004,hoch+.003),(r*.62,hoch+.003),(r*.62,hoch+.006),(r,hoch+.006)],mat('tot'+dial,dial if not hell else 'e6e5df',.5,.3,aniso=.8,tang='Z',bump=('welle',38,.35)),N=96); o.location=(cx,cy,0); o=dreh('tr',[(r-.012,hoch),(r-.012,hoch+.022),(r+.012,hoch+.022),(r+.014,hoch)],po,N=96); o.location=(cx,cy,0)
        teil(12,r-.03,.05,.012,c=(cx,cy),z=hoch+.007); teil(60,r-.03,.028,.005,c=(cx,cy),z=hoch+.007)
        for j,t in enumerate(z12): a=2*pi*j/len(z12); text(t,.105,ti,(cx+(r-.13)*sin(a),cy+(r-.13)*cos(a),hoch+.008),'instrument',.001)
        o=prisma('tz',[(-.012,-.06),(.012,-.06),(.006,r*.8),(-.006,r*.8)],hoch+.03,hoch+.04,mat('druck'+tint,tint)); o.location=(cx,cy,0); o.rotation_euler=(0,0,-w); o=dreh('tk',[(.004,hoch+.045),(.03,hoch+.045),(.03,hoch+.01)],po,N=24); o.location=(cx,cy,0)
    sig=lambda y,s=.17: (text(name,s,ti,(0,y,hoch+.002),'caslon',.001), zeile and text(zeile,s*.34,ti,(0,y-s*.72,hoch+.002),'instrument',.001,sp=1.25))
    breit=kind in('taucher','sport','kissen'); H=1.0
    if kind=='taucher':
        teil(60,Rz-.03,.07,.012,5)
        for i in range(12):
            if i in(3,): continue
            if i==0: 
                o=prisma('d',[(-.16,0),(.16,0),(0,-.27)],0,.045,po,bevel=.012); o.location=(0,1.36,hoch); o=prisma('d2',[(-.115,-.025),(.115,-.025),(0,-.215)],0,.049,lm); o.location=(0,1.36,hoch); continue
            if i%3==0: setz(i,1.36,.13,.34); continue
            a=i*pi/6; 
            for rr,z,m in((.108,.045,po),(.088,.049,lm)): o=dreh('p',[(.002,hoch+z),(rr-.01,hoch+z),(rr,hoch+z-.01),(rr,hoch)],m,N=40); o.location=(1.25*sin(a),1.25*cos(a),0)
        datum(1.2); sig(.68); text('300 m',.085,ti,(0,-.62,hoch+.002),'instrument',.001)
    elif kind=='chrono':
        teil(60,Rz-.02,.075,.012); teil(300,Rz-.02,.04,.005)
        for i in range(12):
            if i in(3,6,9): continue
            setz(i,Rz-.13,.07,.3 if i else .34)
        for (x,y,zz,w) in((-.66,0,('60','15','30','45'),.7),(.66,0,('30','10','20'),3.6),(0,-.66,('12','3','6','9'),2.1)): totali(x,y,.4,zz,w)
        sig(.72,.16); H=1.05
    elif kind=='eckig':
        ring(.92,.012,fo_=form(7)); teil(60,.86,.05,.01,None)
        zi=mat('ziff'+('1b1d20' if hell else 'e9e4d8'),'1b1d20' if hell else 'e9e4d8',0,.45)
        for i,t in enumerate(('XII','I','II','III','IV','V','VI','VII','VIII','IX','X','XI')): a=i*pi/6; q=1.2/max(abs(sin(a)),abs(cos(a))); text(t,.29,zi,(q*sin(a),q*cos(a),hoch+.002),'caslon',.002)
        sig(.42,.13); H=.68
    elif kind=='dezentral':
        c=(-.42,.08); ring(.86,.014,c=c); 
        for i in range(12): a=-i*pi/6; o=prisma('idx',rechteck(.03,.15 if i%3 else .2,-.2),0,.035,po,bevel=.008); o.location=(c[0]+.84*sin(-a),c[1]+.84*cos(a),hoch); o.rotation_euler=(0,0,a)
        totali(.72,-.72,.38,('60','15','30','45'),2.4); datum(.62,.98,.34,.33,'2'); datum(1.0,.98,.34,.33,'7'); text(name,.13,ti,(-.42,.5,hoch+.002),'caslon',.001); H=.62
    else:
        teil(60,Rz-.03,.06,.01)
        for i in range(12):
            if kind!='schlicht' and i==3: continue
            setz(i,Rz-.14,(.13 if breit else .05),(.3 if i%3 else .38),breit)
        if kind!='schlicht': datum(1.18*k)
        sig(.66,.17)
    zc=(-.42,.08) if kind=='dezentral' else (0,0); zm=zeiger and mat('blau',zeiger,1,.16) or po
    def hand(l,w,z,win,le):
        if le: pts=[(-w*.3,-.16),(w*.3,-.16),(w*.5,l*.84),(0,l),(-w*.5,l*.84)]; o=prisma('h',pts,z,z+.025,po,bevel=.008); o2=prisma('hl',[(-w*.28,l*.3),(w*.28,l*.3),(w*.36,l*.81),(0,l*.93),(-w*.36,l*.81)],z,z+.028,lm); os=[o,o2]
        else: # Dauphine mit Grat
            v=[(0,-.2,z),(w/2,.12,z),(0,l,z),(-w/2,.12,z),(0,-.16,z+.03),(0,l*.97,z+.012),(0,.12,z+.045)]; os=[obj('h',v,[(0,1,4),(1,6,4),(1,2,5),(1,5,6),(3,0,4),(3,4,6),(3,6,5),(3,5,2),(0,3,2,1)],zm,ang=5)]
        for o in os: o.location=(zc[0],zc[1],0); o.rotation_euler=(0,0,-win)
    hw=(zeit[0]%12+zeit[1]/60)*pi/6; mw=zeit[1]*pi/30
    hand(.82*H,.2 if breit else .13,hoch+.075,hw,breit or kind=='chrono'); hand(1.28*H,.16 if breit else .1,hoch+.115,mw,breit or kind=='chrono')
    if kind!='dezentral': o=prisma('sek',[(-.014,-.34*H),(.014,-.34*H),(.005,1.36*H),(-.005,1.36*H)],hoch+.155,hoch+.168,zm if not breit else po); o.rotation_euler=(0,0,-(0 if kind=='chrono' else 3.62))
    o=dreh('nabe',[(.004,hoch+.2),(.05,hoch+.2),(.07,hoch+.18),(.07,hoch+.06)],zm,N=40); o.location=(zc[0],zc[1],0)
    g=dreh('glas',[(.004,.5),(Rd*.6,.492),(Rd*.9,.478),(Rd-.01,.46),(Rd-.01,.4)],glas(),fo)
    # Hörner
    for sx in(-1,1):
        for sy in(-1,1):
            y0_=1.7 if box else 1.2; pr=[(y0_,-.4),(y0_,.115 if box else .13)]+([] if box else [(1.5,.15)])+[(1.78,.112),(2.02,.02),(2.2,-.13),(2.32,-.32),(2.33,-.45),(2.24,-.5),(2.05,-.46),(1.8,-.42)]
            x0,x1=1.03,1.33; v=[(x0*sx,y*sy,z) for y,z in pr]+[((x1+.3*max(0,(2.33-y)/1.13)**1.6)*sx,y*sy,z) for y,z in pr]; q=len(pr); obj('horn',v,[tuple(range(q)),tuple(range(q,2*q))[::-1]]+[(i,(i+1)%q,(i+1)%q+q,i+q) for i in range(q)],bu,bevel=.035,seg=4)
    # Krone und Drücker
    def welle(x0,prof,m,mod=None,rot=0,y=-.08):
        o=dreh('kr',prof,m,N=240,mod=mod,ang=25); o.rotation_euler=(0,pi/2,0); o.location=(x0,0,y); p=bpy.data.objects.new('p',None); bpy.context.collection.objects.link(p); o.parent=p; p.rotation_euler=(0,0,rot); return o
    xk=1.98*k; welle(xk,[(.13,0),(.13,.1),(.26,.1),(.29,.14),(.29,.4),(.26,.44),(.004,.45)],po,lambda t,j:1-.05*(1 if (t*22/pi)%2<.8 else 0) if 3<=j<=4 else 1)
    if kind=='chrono':
        for rot in(R(31),R(-31)): welle(xk-.03,[(.1,0),(.1,.12),(.15,.13),(.165,.15),(.165,.33),(.14,.36),(.004,.365)],po,None,rot)
    for s in(-1,1):
        if strap[0]=='stahl': band_stahl(s,metall)
        else: band_leder(strap[1],strap[2] if len(strap)>2 else 'd8ccb0',s,strap[0],m2=strap[3] if len(strap)>3 else None)
def studio(boden='stein',cam='karte',res=(880,1100),samp=90,out='x.jpg',dreh_=R(-14),ev=0):
    sc=bpy.context.scene; bpy.ops.mesh.primitive_plane_add(size=80,location=(0,0,TISCH)); t=bpy.context.object
    t.data.materials.append({'stein':lambda:mat('stein','b9b7b0',0,.62,bump=[('noise',1.6,.35),('noise',30,.22)],colvar=.16),'dunkel':lambda:mat('schiefer','1d211f',0,.5,bump=[('noise',2.2,.8),('noise',26,.4)],colvar=.4),'filz':lambda:mat('filz','123026',0,.95,bump=[('noise',160,.7)],spec=.1,colvar=.25),'holz':lambda:mat('holz','5a3a22',0,.6,bump=[('strich',26,.35)],colvar=.72,spec=.3)}[boden]())
    def licht(loc,ziel,sx,sy,e,col=(1,1,1)):
        l=bpy.data.lights.new('l','AREA'); l.shape='RECTANGLE'; l.size=sx; l.size_y=sy; l.energy=e; l.color=col; o=bpy.data.objects.new('l',l); bpy.context.collection.objects.link(o); o.location=loc; o.rotation_euler=(Vector(ziel)-Vector(loc)).to_track_quat('-Z','Y').to_euler()
    licht((-9,7,12),(0,0,0),7,9,2300,(1,.97,.93)); licht((11,3,7),(0,0,0),2,10,700,(.9,.95,1)); licht((0,-13,9),(0,0,0),10,2.5,420)
    w=bpy.data.worlds.new('w'); sc.world=w; w.use_nodes=True; n=w.node_tree.nodes; l=w.node_tree.links; tc=n.new('ShaderNodeTexCoord'); sx=n.new('ShaderNodeSeparateXYZ'); cr=n.new('ShaderNodeValToRGB'); e=cr.color_ramp.elements; e[0].position=0; e[0].color=(.012,.014,.016,1); e[1].position=1; e[1].color=(.62,.66,.7,1); q=e.new(.42); q.color=(.03,.034,.038,1); q=e.new(.7); q.color=(.5,.52,.55,1); q=e.new(.86); q.color=(.12,.13,.14,1); l.new(tc.outputs['Generated'],sx.inputs[0]); l.new(sx.outputs[2],cr.inputs[0]); l.new(cr.outputs[0],n['Background'].inputs[0]); n['Background'].inputs[1].default_value=1.15
    c=bpy.data.cameras.new('c'); co=bpy.data.objects.new('c',c); bpy.context.collection.objects.link(co); sc.camera=co; c.lens=100
    pos,z={'karte':((2.2,-9.2,20.5),(0,.05,0)),'gross':((4.6,-11,13.5),(.1,-.1,0)),'oben':((0,-1.5,23),(0,0,0))}[cam]; co.location=pos; q=(Vector(z)-Vector(pos)).to_track_quat('-Z','Y'); co.rotation_euler=q.to_euler(); co.rotation_euler.rotate_axis('Z',dreh_)
    c.dof.use_dof=True; c.dof.focus_distance=(Vector((0,-.2,.2))-Vector(pos)).length; c.dof.aperture_fstop=.35 if cam!='gross' else .22; c.sensor_width=36; c.sensor_fit='HORIZONTAL'; c.lens={'karte':122,'gross':84,'oben':110}[cam]
    sc.render.engine='CYCLES'; cy=sc.cycles; cy.samples=samp; cy.use_denoising=True; cy.max_bounces=8; cy.transparent_max_bounces=12; cy.sample_clamp_indirect=4; cy.use_adaptive_sampling=True; cy.adaptive_threshold=.02
    sc.render.resolution_x,sc.render.resolution_y=res; sc.render.image_settings.file_format='JPEG'; sc.render.image_settings.quality=90; sc.view_settings.view_transform='AgX'; sc.view_settings.look='AgX - Medium High Contrast'; sc.view_settings.exposure=ev; sc.render.filepath=out; bpy.ops.render.render(write_still=True)

def bander(kind,col,stich='e8dfc8',m2=None,metall='c9ccd0'):
    global bahn
    alt=bahn; bahn=lambda s:TISCH+.1
    po=mat('poliert'+metall,metall,1,.07,rmap=(14,.8)); se=lambda f:[o for o in bpy.context.collection.objects if o not in f]
    vor=list(bpy.context.collection.objects)
    if kind=='stahl': band_stahl(1,metall,lang=5.6)
    else: band_leder(col,stich,1,kind,lang=6.4,w1=1.62,start=0,m2=m2)
    a=se(vor); lo=mat('loch','070707',0,.8)
    if kind!='stahl':
        for i in range(6): 
            o=dreh('loch',[(.004,TISCH+.1+.165*1.0),(.062,TISCH+.1+.165*1.0)],lo,N=20); o.location=(0,2.6+i*.55,-.012 if kind=='leder' else -.03); a.append(o)
    p=bpy.data.objects.new('p',None); bpy.context.collection.objects.link(p)
    for o in a: o.parent=p
    p.location=(-1.5,-3.3,0); p.rotation_euler=(0,0,R(7)); vor=list(bpy.context.collection.objects)
    if kind=='stahl': band_stahl(-1,metall,lang=5.6)
    else:
        band_leder(col,stich,-1,kind,lang=5.0,w1=1.62,start=0,m2=m2)
        # Dornschließe
        for (x0,y0,x1,y1) in ((-.95,-4.75,.95,-4.75),(-.95,-4.75,-.95,-5.75),(.95,-4.75,.95,-5.75),(-.95,-5.75,.95,-5.75)):
            L=math.hypot(x1-x0,y1-y0); o=prisma('s',[(-L/2-.07,-.075),(L/2+.07,-.075),(L/2+.07,.075),(-L/2-.07,.075)],TISCH+.02,TISCH+.26,po,bevel=.05,seg=4); o.location=((x0+x1)/2,(y0+y1)/2,0); o.rotation_euler=(0,0,math.atan2(y1-y0,x1-x0))
        prisma('dorn',[(-.055,-5.8),(.055,-5.8),(.055,-4.7),(-.055,-4.7)],TISCH+.22,TISCH+.32,po,bevel=.03)
        ma=[m for k,m in M.items() if k.startswith(('leder','kau','tex')) and k.endswith(col)][0]
        prisma('schlaufe',[(-.92,-3.95),(.92,-3.95),(.92,-3.6),(-.92,-3.6)],TISCH+.01,TISCH+.33,ma,bevel=.06,seg=4)
    a=se(vor)
    p=bpy.data.objects.new('p',None); bpy.context.collection.objects.link(p)
    for o in a: o.parent=p
    p.location=(1.45,2.9,0); p.rotation_euler=(0,0,R(-5)); bahn=alt
def sonne(out,res,samp,pos,ziel,lens,rot=0,ev=0,papier='bccfbb',fen=True):
    sc=bpy.context.scene; bpy.ops.mesh.primitive_plane_add(size=120,location=(0,0,TISCH)); bpy.context.object.data.materials.append(mat('papier'+papier,papier,0,.9,bump=[('noise',55,.05)],spec=.15))
    l=bpy.data.lights.new('s','SUN'); l.energy=5.2; l.angle=R(.9); l.color=(1,.955,.88); o=bpy.data.objects.new('s',l); bpy.context.collection.objects.link(o); o.rotation_euler=(R(52),R(6),R(-128))
    if fen: # Fensterkreuz weit weg, wirft den Schatten ins Bild
        d=(o.rotation_euler.to_matrix()@Vector((0,0,1))).normalized(); q=mat('dunkel_','050505',0,1)
        for (x,y,w,h) in fen:
            bpy.ops.mesh.primitive_plane_add(size=1,location=(0,0,0)); p=bpy.context.object; p.scale=(w,h,1); m=o.rotation_euler.to_matrix(); p.rotation_euler=o.rotation_euler; p.location=d*26+m@Vector((x,y,0)); p.data.materials.append(q); p.visible_camera=False; p.visible_glossy=False
    w=bpy.data.worlds.new('w'); sc.world=w; w.use_nodes=True; n=w.node_tree.nodes; k=w.node_tree.links; tc=n.new('ShaderNodeTexCoord'); sx=n.new('ShaderNodeSeparateXYZ'); cr=n.new('ShaderNodeValToRGB'); e=cr.color_ramp.elements; e[0].position=.45; e[0].color=(.05,.07,.06,1); e[1].position=1; e[1].color=(.5,.6,.62,1); z=e.new(.72); z.color=(.62,.7,.7,1); z=e.new(.85); z.color=(.16,.2,.2,1); k.new(tc.outputs['Generated'],sx.inputs[0]); k.new(sx.outputs[2],cr.inputs[0]); k.new(cr.outputs[0],n['Background'].inputs[0]); n['Background'].inputs[1].default_value=1.0
    c=bpy.data.cameras.new('c'); co=bpy.data.objects.new('c',c); bpy.context.collection.objects.link(co); sc.camera=co; c.sensor_fit='HORIZONTAL'; c.lens=lens; co.location=pos; q=(Vector(ziel)-Vector(pos)).to_track_quat('-Z','Y'); co.rotation_euler=q.to_euler(); co.rotation_euler.rotate_axis('Z',R(rot))
    sc.render.engine='CYCLES'; cy=sc.cycles; cy.samples=samp; cy.use_denoising=True; cy.max_bounces=7; cy.transparent_max_bounces=12; cy.sample_clamp_indirect=3; cy.use_adaptive_sampling=True; cy.adaptive_threshold=.025
    sc.render.resolution_x,sc.render.resolution_y=res; sc.render.image_settings.file_format='JPEG'; sc.render.image_settings.quality=90; sc.view_settings.view_transform='AgX'; sc.view_settings.look='AgX - Medium High Contrast'; sc.view_settings.exposure=ev; sc.render.filepath=out; bpy.ops.render.render(write_still=True)
