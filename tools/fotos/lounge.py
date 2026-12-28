# Tisch in der Zigarrenlounge für den Auftakt der Zeitung. Die Mitte bleibt frei, dort liegt später die Zeitung. Aufruf: python3 tools/fotos/lounge.py [gross] [quer|hoch]
import sys,os; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__))); ARG=sys.argv[1:]; sys.argv=[sys.argv[0],'keins']; from stillleben import *
gross='gross' in ARG; nur=[a for a in ARG if a in('quer','hoch')] or ['quer','hoch']
def zig(x,y,z,rot,neig=0):
    v=alle(); d=mat('deckblatt','4a2814',0,.6,bump=[('noise',7,.35),('noise',60,.2)],colvar=.45,spec=.3)
    dreh('z',[(.01,0),(.42,.02),(.66,.16),(.82,.5),(.9,1.2),(.93,3),(.94,8),(.93,11.6),(.9,11.9),(.86,11.95),(.01,11.93)],d,N=96)
    dreh('b',[(.945,2.6),(.955,2.62),(.955,4.15),(.945,4.17)],mat('bauch','14382b',0,.35),N=96); g=mat('gold','d6b06a',1,.28)
    for q in(2.62,4.05): dreh('g',[(.957,q),(.96,q+.01),(.96,q+.1),(.957,q+.11)],g,N=96)
    dreh('t',[(.957,3.1),(.96,3.11),(.96,3.66),(.957,3.67)],mat('creme','eee6d2',0,.4),N=96)
    dreh('as',[(.90,11.85),(.915,11.9),(.91,12.9),(.86,13.25),(.6,13.4),(.01,13.44)],mat('asche','a9a59e',0,.95,bump=[('noise',9,.9),('noise',34,.6)],colvar=.5),N=96)
    m=bpy.data.materials.new('glut'); m.use_nodes=True; b=m.node_tree.nodes['Principled BSDF']; b.inputs['Emission Color'].default_value=(1,.16,.02,1); b.inputs['Emission Strength'].default_value=9; dreh('gl',[(.925,11.78),(.93,11.8),(.93,11.93),(.925,11.95)],m,N=96)
    return gruppe(v,(x,y,z),(R(-90+neig),0,R(rot)))
def ascher(x,y):
    v=alle(); m=mat('kristall','0f2e23',0,.08,coat=1,spec=.8)
    dreh('a',[(.01,.35),(3.1,.35),(3.6,.6),(3.8,1.45),(4.0,1.6),(4.5,1.6),(4.7,1.45),(4.75,.2),(4.6,0),(.01,0)],m,N=128)
    dreh('asch',[(.01,.37),(1.4,.4),(1.9,.36)],mat('aschehauf','8d8a84',0,1,bump=[('noise',20,1)]),N=64); g=mat('gold','d6b06a',1,.22); dreh('ri',[(4.02,1.60),(4.06,1.64),(4.44,1.64),(4.48,1.60)],g,N=128)
    return gruppe(v,(x,y,T))
def glas_(x,y):
    v=alle(); m=bpy.data.materials.new('kglas'); m.use_nodes=True; b=m.node_tree.nodes['Principled BSDF']; b.inputs['Transmission Weight'].default_value=1; b.inputs['Roughness'].default_value=.02; b.inputs['IOR'].default_value=1.47
    w=bpy.data.materials.new('whisky'); w.use_nodes=True; b=w.node_tree.nodes['Principled BSDF']; b.inputs['Transmission Weight'].default_value=1; b.inputs['Base Color'].default_value=(.86,.36,.05,1); b.inputs['Roughness'].default_value=.0; b.inputs['IOR'].default_value=1.36; b.inputs['Emission Color'].default_value=(.8,.24,.02,1); b.inputs['Emission Strength'].default_value=.35
    dreh('gl',[(.01,0),(2.5,0),(2.7,.15),(2.95,5.6),(2.9,5.7),(2.8,5.6),(2.56,.8),(2.4,.65),(.01,.62)],m,N=128); dreh('wh',[(.01,.66),(2.38,.68),(2.54,.84),(2.62,2.5),(.01,2.5)],w,N=128)
    for i,(a,bx,by,r) in enumerate(((.2,-.6,.3,20),(.9,.75,-.5,55))):
        bpy.ops.mesh.primitive_cube_add(size=1.75,location=(bx,by,1.95+a)); o=bpy.context.object; o.rotation_euler=(R(12*(i+1)),R(8),R(r)); q=o.modifiers.new('b','BEVEL'); q.width=.22; q.segments=5; o.data.materials.append(m); bpy.ops.object.shade_smooth()
    dreh('unt',[(.01,-.02),(3.7,-.02),(3.8,.03),(3.7,.09),(.01,.09)],mat('leder_u','5a1520',0,.5,bump=[('leder',9,.25)]),N=96)
    return gruppe(v,(x,y,T+.02))
def raum(out,res,samp,pos,ziel,lens,licht):
    sc=bpy.context.scene; h=mat('nuss','5a321b',0,.42,bump=[('strich',9,.12)],spec=.35,coat=.12); n=h.node_tree.nodes; l=h.node_tree.links; tc=n.new('ShaderNodeTexCoord'); mp=n.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value=(.14,3.1,3.1); t=n.new('ShaderNodeTexNoise'); t.inputs['Scale'].default_value=1.1; t.inputs['Detail'].default_value=11; t.inputs['Distortion'].default_value=.7; cr=n.new('ShaderNodeValToRGB'); e=cr.color_ramp.elements; e[0].position=.34; e[0].color=srgb('1a0d07'); e[1].position=.7; e[1].color=srgb('5c3823'); l.new(tc.outputs['Object'],mp.inputs['Vector']); l.new(mp.outputs[0],t.inputs['Vector']); l.new(t.outputs['Fac'],cr.inputs['Fac']); l.new(cr.outputs[0],n['Principled BSDF'].inputs['Base Color'])
    for i in range(-8,12):
        bpy.ops.mesh.primitive_cube_add(size=1,location=(0,i*7.4,T-.5)); o=bpy.context.object; o.scale=(150,7.36,1); o.location=(((i*37)%23),i*7.4,T-.5); bpy.ops.object.transform_apply(location=False,scale=True); q=o.modifiers.new('b','BEVEL'); q.width=.05; q.segments=3; o.data.materials.append(h)
    def fl(p,e,s,col,z=(0,0,0),glanz=False):
        l=bpy.data.lights.new('a','AREA'); l.energy=e; l.size=s; l.color=col; o=bpy.data.objects.new('a',l); bpy.context.collection.objects.link(o); o.location=p; o.visible_glossy=glanz; o.rotation_euler=(Vector(z)-Vector(p)).to_track_quat('-Z','Y').to_euler()
    fl(licht,34000,5,(1,.84,.64),(0,1,0)); fl((-34,-16,24),5200,16,(1,.78,.56)); fl((30,-30,26),3600,18,(.66,.84,.78)); fl((-22,34,16),2600,7,(1,.86,.68),(-14,8,2),True)
    w=bpy.data.worlds.new('w'); sc.world=w; w.use_nodes=True; w.node_tree.nodes['Background'].inputs[0].default_value=(.045,.03,.02,1)
    c=bpy.data.cameras.new('c'); co=bpy.data.objects.new('c',c); bpy.context.collection.objects.link(co); sc.camera=co; c.sensor_fit='HORIZONTAL'; c.lens=lens; co.location=pos; co.rotation_euler=(Vector(ziel)-Vector(pos)).to_track_quat('-Z','Y').to_euler()
    sc.render.engine='CYCLES'; cy=sc.cycles; cy.samples=samp; cy.use_denoising=True; cy.max_bounces=10; cy.transmission_bounces=10; cy.sample_clamp_indirect=3; cy.use_adaptive_sampling=True; cy.adaptive_threshold=.03
    sc.render.resolution_x,sc.render.resolution_y=res; sc.render.image_settings.file_format='JPEG'; sc.render.image_settings.quality=92; sc.view_settings.view_transform='AgX'; sc.view_settings.look='AgX - Medium High Contrast'; sc.view_settings.exposure=.1; sc.render.filepath=out; bpy.ops.render.render(write_still=True)
    from bpy_extras.object_utils import world_to_camera_view as wcv; print('glut',out,[round(q,4) for q in wcv(sc,co,Vector(SPITZE))],flush=True)
for n in nur:
    M.clear(); neu(); q=n=='quer'
    ax,ay=(15.5,8.5) if q else (5.1,12.6); ascher(ax,ay); zig(ax+6.4,ay-5.6,T+2.5,52,2.2); a=R(52+90); SPITZE=(ax+6.4+13.4*cos(a),ay-5.6+13.4*sin(a),T+3.0)
    glas_(*((-17,9.5) if q else (-5.6,14.4)))
    raum(f'/tmp/lounge-{n}.jpg',((1920,1200) if gross else (640,400)) if q else ((900,1600) if gross else (360,640)),56 if gross else 14,(0,-19,41) if q else (0,-12,40),(0,1.2,0) if q else (0,1.6,0),37 if q else 58,(9,14,30) if q else (6,20,32))
