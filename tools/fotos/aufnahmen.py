import sys,os; sys.path.insert(0,os.path.dirname(__file__)); from studio import *
O='public/img/'; os.makedirs(O,exist_ok=True)
SW,BL,WE='141618','17305a','f1efe8'; BR,DB,NA,SC=('leder','4a2a18'),('leder','2b1a11'),('leder','15233f','c9c3b0'),('leder','15120f','3a342c')
U={ # Name: (Uhr, Boden, Drehung, Ansicht)
'1d1f24-1d1f24-b9bdc3-taucher':((SW,'taucher'),{},'stein',-14,'karte'),
'1d1f24-1d1f24-b9bdc3-taucher-2':((SW,'taucher'),{},'holz',9,'karte'),
'1d1f24-1d1f24-b9bdc3-taucher-3':((SW,'taucher'),{},'dunkel',-24,'karte'),
'202226-202226-b9bdc3-chrono':(('17191c','chrono'),{'bezel':'131517','zeile':'CHRONOGRAPH'},'stein',-8,'karte'),
'202226-202226-4a3127-chrono':(('17191c','chrono',BR),{'bezel':'131517','zeile':'CHRONOGRAPH'},'holz',-18,'karte'),
'202226-202226-b9bdc3-chrono-2':(('17191c','chrono'),{'bezel':'131517','zeile':'CHRONOGRAPH'},'dunkel',12,'karte'),
'24211f-24211f-b9bdc3-taucher':(('1c1713','taucher'),{'bezel':'171310','lume':'d9b98a'},'filz',-12,'karte'),
'1f3556-1f3556-1f3556-taucher':((BL,'taucher',('textil','17294a','c9c3b0','8c2331')),{'bezel':'12264a'},'stein',14,'karte'),
'f1f0ea-d4d7db-1f3556-chrono':((WE,'chrono',NA),{'hell':True,'zeiger':'1c3a86','zeile':'CHRONOGRAPH'},'stein',-20,'karte'),
'f3f1ea-d4d7db-4a3127-eckig':(('f3efe4','eckig',BR),{'hell':True,'sonne':False,'zeiger':'1c3a86'},'filz',-10,'karte'),
'f6f7f8-c4c8cd-b9bdc3-schlicht':(('e9ecee','schlicht'),{'hell':True,'zeiger':'1c3a86'},'dunkel',-14,'karte'),
'f7f7f4-d8dade-221d1b-schlicht':(('f3f2ec','schlicht',SC),{'hell':True,'sonne':False,'zeile':'HANDAUFZUG'},'stein',10,'karte'),
'2b2d31-c4c8cd-26221f-sport':(('23262b','sport',('kautschuk','15151a')),{},'dunkel',-16,'karte'),
'f2ede0-cf9d78-4a2b1c-dezentral':(('efe8d8','dezentral',DB),{'hell':True,'sonne':False,'metall':'e8c6a6'},'holz',-12,'karte'),
'1c1e22-c4c8cd-3a2619-chrono':(('14202c','chrono',DB),{'zeile':'CHRONOGRAPH'},'stein',-26,'karte'),
'1b1c1e-c4c8cd-5b3a25-kissen':(('15171a','kissen',('leder','6b4022')),{'sonne':False,'lume':'e0c99c'},'holz',14,'karte'),
'1d1f24-d4d7db-b9bdc3-schlicht':((SW,'sport'),{},'filz',8,'karte'),
'1f3f6d-1f3f6d-b9bdc3-taucher':((BL,'taucher'),{'bezel':'12264a'},'dunkel',-10,'karte'),
'f3f1ea-c4c8cd-4a3127-schlicht':((WE,'schlicht',BR),{'hell':True,'zeiger':'1c3a86'},'stein',-14,'karte'),
'e9e4e6-cfc8cb-cfc8cb-schlicht':(('d9d7d0','schlicht'),{'hell':True},'stein',-6,'karte')}
G={}
B=[tuple(x.split('|')) for x in open(os.path.join(os.path.dirname(__file__),'baender.txt')).read().split('\n') if x]
wahl=sys.argv[1:]
def fehlt(f): return not os.path.exists(f)
for k,(a,kw,bo,ro,ca) in list(G.items())+list(U.items()):
    f=O+k+'.jpg'; w=O+k+'.webp'
    if (wahl and k not in wahl) or fehlt(w)==False: continue
    M.clear(); neu(); uhr(*a,**kw); g=ca=='gross'; studio(bo,ca,(1800,1200) if g else (800,1000),70 if g else 48,f,R(ro),{'stein':.15,'holz':.75,'dunkel':.7,'filz':.8}[bo]); print(k,flush=True)
for k,kind,col,st,m2 in B:
    f=O+k+'.jpg'; w=O+k+'.webp'
    if (wahl and k not in wahl) or fehlt(w)==False: continue
    M.clear(); neu(); bander(kind,col,st or 'e8dfc8',m2 or None); studio('stein','karte',(800,1000),40,f,R(-6),.15); print(k,flush=True)
