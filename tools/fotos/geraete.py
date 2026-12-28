# 3D-Handy und 3D-Bildschirm: rendert die Bühne einmal, dazu Masken und die Ecken der Displays (JSON).
import bpy,sys,json,os
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from studio import *
import studio
from bpy_extras.object_utils import world_to_camera_view as wcv
def rund(w,h,r,z0=0,n=14):
    p=[]
    for cx,cz,a0 in((w/2-r,h-r,0),(-w/2+r,h-r,90),(-w/2+r,r,180),(w/2-r,r,270)):
        for i in range(n+1): a=R(a0+90*i/n); p.append((cx+r*cos(a),z0+cz+r*sin(a)))
    return p
def platte(name,pts,y0,y1,m,bevel=0,seg=5):
    n=len(pts); v=[(x,y0,z) for x,z in pts]+[(x,y1,z) for x,z in pts]
    return obj(name,v,[tuple(range(n)),tuple(range(n,2*n))[::-1]]+[(i,(i+1)%n,(i+1)%n+n,i+n) for i in range(n)],m,bevel=bevel,seg=seg)
def leer(name,teile,loc,rot):
    e=bpy.data.objects.new(name,None); bpy.context.collection.objects.link(e)
    for o in teile: o.parent=e
    e.location=loc; e.rotation_euler=rot; return e
def handy(loc,rot):
    rahmen=mat('titan','2a4a3c',1,.32); schwarz=mat('front','050606',0,.12,spec=.35); dis=mat('disp_h','000000',0,.1,spec=.3)
    W,H,rb=7.2,15.15,1.05; b=.24; w=W-2*b; h=w*844/390; H=h+2*b
    t=[platte('korpus',rund(W,H,rb),0,.82,rahmen,.16),platte('glas',rund(W-.14,H-.14,rb-.07,.07),-.03,.05,schwarz,.03),
       platte('disp_h',rund(w,h,rb-b,b),-.036,-.031,dis)]
    for z,l in((H*.72,1.5),(H*.60,.9)): t.append(platte('taste',[(W/2-.03,z),(W/2+.055,z),(W/2+.055,z+l),(W/2-.03,z+l)],.28,.54,rahmen,.03))
    return leer('handy',t,loc,rot),[(-w/2,-.036,b+h),(w/2,-.036,b+h),(w/2,-.036,b),(-w/2,-.036,b)]
def schirm(loc,rot):
    alu=mat('alu','c4c8c6',1,.34); schwarz=mat('front2','060707',0,.14,spec=.35); dis=mat('disp_d','000000',0,.12,spec=.3)
    w=36.;h=w*860/1360;b=.55;W=w+2*b;H=h+2*b;z=3.6
    t=[platte('gehaeuse',rund(W,H,.75,z),0,1.05,alu,.2),platte('front',rund(W-.16,H-.16,.67,z+.08),-.03,.05,schwarz,.03),platte('disp_d',rund(w,h,.12,z+b),-.036,-.031,dis)]
    t.append(platte('fuss_v',[(-4.2,.5),(4.2,.5),(3.6,z+7),(-3.6,z+7)],1.9,2.5,alu,.12))
    q=platte('fuss_b',rund(17,13,.9),0,.5,alu,.14); q.rotation_euler=(R(-90),0,0); q.location=(0,-4.6,.5); t.append(q)
    q=platte('gelenk',rund(6.6,5,.5,z+h*.36),1.0,2.0,alu,.1); t.append(q)
    return leer('schirm',t,loc,rot),[(-w/2,-.036,z+b+h),(w/2,-.036,z+b+h),(w/2,-.036,z+b),(-w/2,-.036,z+b)]
def rendern(out,szene,res,samp):
    neu(); M.clear(); sc=bpy.context.scene; ecken={}
    papier=mat('papier','bfc8bc',0,.85)
    if szene=='buehne':
        v=[];N=24
        prof=[(-90,0)]+[(34+16*sin(R(90*i/N)),16-16*cos(R(90*i/N))) for i in range(N+1)]+[(50,120)]
        for y,z in prof: v+=[(-160,y,z),(160,y,z)]
        obj('hohlkehle',v,[(2*i,2*i+1,2*i+3,2*i+2) for i in range(len(prof)-1)],papier)
        a,ea=schirm((5.6,4,0),(R(-2),0,R(-13))); p,ep=handy((-18.2,-9,.0),(R(-5),0,R(17))); p.scale=(1.22,)*3
        cam=((-1.4,-92,21),(-1.5,0,12.4),58); paar=[('d',a,ea),('h',p,ep)]
    else:
        p,ep=handy((0,0,0),(R(-3),0,R(24))); cam=((0,-70,9.5),(0,0,7.55),0); paar=[('h',p,ep)]
    c=bpy.data.cameras.new('c'); co=bpy.data.objects.new('c',c); sc.collection.objects.link(co); co.location=cam[0]; co.rotation_euler=(Vector(cam[1])-Vector(cam[0])).to_track_quat('-Z','Y').to_euler(); c.sensor_width=36
    c.lens=cam[2] or 36*70/16.9; sc.camera=co
    def licht(loc,ziel,sx,sy,e,col=(1,1,1)):
        L=bpy.data.lights.new('l','AREA'); L.shape='RECTANGLE'; L.size=sx; L.size_y=sy; L.energy=e; L.color=col; o=bpy.data.objects.new('l',L); sc.collection.objects.link(o); o.location=loc; o.rotation_euler=(Vector(ziel)-Vector(loc)).to_track_quat('-Z','Y').to_euler()
    licht((-62,-38,66),(0,0,8),26,26,62000,(1,.97,.92)); licht((60,-30,40),(0,0,10),50,50,16000,(.93,.97,1)); licht((-46,30,34),(0,0,12),8,50,14000)
    w=bpy.data.worlds.new('w'); sc.world=w; w.use_nodes=True; w.node_tree.nodes['Background'].inputs[0].default_value=(.8,.86,.82,1); w.node_tree.nodes['Background'].inputs[1].default_value=.42
    r=sc.render; r.resolution_x,r.resolution_y=res; r.engine='CYCLES'; cy=sc.cycles; cy.samples=samp; cy.use_denoising=True; cy.max_bounces=6; cy.use_adaptive_sampling=True; cy.adaptive_threshold=.03
    sc.view_settings.view_transform='Standard'; r.film_transparent=szene!='buehne'; r.image_settings.file_format='PNG'; r.image_settings.color_mode='RGBA'
    bpy.context.view_layer.update()
    for k,e,pts in paar: ecken[k]=[[(q:=wcv(sc,co,e.matrix_world@Vector(x)))[0]*res[0],(1-q[1])*res[1]] for x in pts]
    json.dump(ecken,open(out+'.json','w')); r.filepath=out+'.png'; bpy.ops.render.render(write_still=True)
    # Masken: rot = Handydisplay, grün = Bildschirm
    def em(n,col):
        m=bpy.data.materials.new(n); m.use_nodes=True; t=m.node_tree; t.nodes.clear(); o=t.nodes.new('ShaderNodeOutputMaterial'); e=t.nodes.new('ShaderNodeEmission'); e.inputs[0].default_value=col; t.links.new(e.outputs[0],o.inputs[0]); return m
    s=em('s',(0,0,0,1)); f={'disp_h':em('r',(1,0,0,1)),'disp_d':em('g',(0,1,0,1))}
    for o in bpy.data.objects:
        if o.type=='MESH': o.data.materials[0]=f.get(o.name,s)
        if o.type=='LIGHT': o.hide_render=True
    w.node_tree.nodes['Background'].inputs[1].default_value=0; cy.samples=24; cy.use_denoising=False; cy.use_adaptive_sampling=False; sc.view_settings.view_transform='Raw'; r.filepath=out+'-m.png'; bpy.ops.render.render(write_still=True)
if __name__=='__main__':
    a=sys.argv; rendern(a[1],a[2],(int(a[3]),int(a[4])),int(a[5]))
