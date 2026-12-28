import sys; sys.path.insert(0,__import__('os').path.dirname(__file__)); from studio import *
gr=len(sys.argv)>1
def K1(): uhr('123a2c','taucher',('textil','0f3024','c9c3b0','cfdccb'),bezel='0c2a20')
def K2(): uhr('f1efe6','chrono',('leder','7a4624'),hell=True,sonne=False,zeiger='14382b',zeile='CHRONOGRAPH')
F1=[(-9,0,1.1,60),(4.2,0,.8,60),(0,7.5,60,.9)]
A=[('k1',K1,(2000,1125),(9.5,-9,24),(-3.1,-1.0,0),74,-34,F1),('k2',K2,(1200,1500),(1.5,-7,22),(.3,.2,0),112,24,[(-4.6,0,.9,60),(0,5.6,60,.8)])]
for n,f,res,pos,z,le,rot,fen in A:
    if gr and sys.argv[1] not in('alle',n): continue
    M.clear(); neu(); f(); r=res if gr else (res[0]//3,res[1]//3); sonne('public/img/'+{'k1':'kampagne','k2':'kampagne-2'}[n]+('' if gr else '-probe')+'.jpg',r,64 if gr else 24,pos,z,le,rot,.1,fen=fen); print(n,flush=True)
