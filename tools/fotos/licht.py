# Bewegt das Licht in den Stillleben: aus zwei Aufnahmen (mit und ohne Sonne) und der Lage jedes Bildpunkts wird ein nahtloser Film.
# Vorher: python3 tools/fotos/stillleben.py licht poker zigarre segeln oldtimer   Danach: python3 tools/fotos/licht.py [probe] [Namen]. Braucht: opencv, numpy, ffmpeg
import cv2,numpy as np,json,sys,subprocess,os
Q='/tmp/licht/';T=10;FPS=24;N=T*FPS;tau=2*np.pi;probe='probe' in sys.argv; nur=[x for x in sys.argv[1:] if x!='probe']
def weich(x,a,b): t=np.clip((x-a)/(b-a),0,1); return t*t*(3-2*t)
def laden(n):
    a=cv2.imread(Q+n+'-a.png').astype(np.float32);b=cv2.imread(Q+n+'-b.png').astype(np.float32);p=cv2.imread(Q+n+'-p.png',-1)[...,:3].astype(np.float32)/65535
    j=json.load(open(Q+n+'.json')); m=np.float32(j['sonne']); w=(p[...,::-1]-.5)*60; return a,b,w@m,j   # Lage aus Sicht der Sonne: so fallen Schatten auch über die Gegenstände richtig
def lampe(uv,k):      # Lampe über dem Pokertisch pendelt leicht
    f=k/N*tau; x=uv[...,0]-3.1*np.sin(f)+.4; y=uv[...,1]-.5*np.sin(2*f)-.3; r=np.sqrt((x/9.4)**2+(y/8.2)**2); return .10+.96*(1-weich(r,.52,1.12))
def wasser(uv,k):     # Lichtnetz von Wasser, in der Zeit geschlossen
    s=.62; f=k/N*tau; x=uv[...,0]*s;y=uv[...,1]*s; ix,iy=x.copy(),y.copy(); c=np.full(x.shape,1.,np.float32); I=.0052
    for i,(m1,m2) in enumerate(((1,-1),(-1,2),(2,-1),(-2,-1))):
        t=f*m1+i*1.7;t2=f*m2+i*2.3; nx=x+np.cos(t-ix)+np.sin(t2+iy); ny=y+np.sin(t2-iy)+np.cos(t+ix); ix,iy=nx,ny
        c+=1/np.sqrt((x/(np.sin(ix+t)/I+1e-6))**2+(y/(np.cos(iy+t2)/I+1e-6))**2+1e-9)*0+1/np.maximum(np.hypot(np.sin(ix)*1.0,np.cos(iy)*1.0),.045)*.05
    n=np.clip((c-1.25)*1.15,0,1.4); return .66+.62*cv2.GaussianBlur(n.astype(np.float32),(0,0),1.6)
def baumkarte():      # Kachel mit Blättern, zieht einmal pro Umlauf durch
    G=1400;r=np.random.default_rng(8);m=np.zeros((G,G),np.uint8)
    for cx,cy,n,s in[(r.uniform(0,G),r.uniform(0,G),r.integers(60,130),r.uniform(80,190)) for _ in range(15)]:
        for _ in range(n):
            x,y=r.normal(cx,s),r.normal(cy,s*.7);a=r.uniform(0,180);l=r.uniform(17,34)
            for dx in(-G,0,G):
                for dy in(-G,0,G): cv2.ellipse(m,(int(x+dx),int(y+dy)),(int(l),int(l*.42)),a,0,360,255,-1,cv2.LINE_AA)
    big=np.tile(m,(3,3)); return cv2.GaussianBlur(big,(0,0),7)[G:2*G,G:2*G].astype(np.float32)/255
KACHEL=None
def baum(uv,k):
    global KACHEL
    if KACHEL is None: KACHEL=baumkarte()
    G=1400;L=44.; f=k/N; wind=.22*np.sin(f*tau*2+uv[...,1]*.35); u=((uv[...,0]+wind)/L+f)%1*G; v=((uv[...,1]+wind*.6)/L+.13)%1*G
    return 1-.9*cv2.remap(KACHEL,u.astype(np.float32),v.astype(np.float32),cv2.INTER_LINEAR,borderMode=cv2.BORDER_WRAP)
def fenster(uv,k): f=k/N; x=uv[...,0]*.94+uv[...,1]*.34; return 1-.93*(weich(x,-9.6+.5*np.sin(f*tau),-8.9+.5*np.sin(f*tau))-weich(x,-8.0+.5*np.sin(f*tau),-7.3+.5*np.sin(f*tau)))
def rauch(h,w,fuss,k):   # Zwei dünne Fahnen, die sich beim Aufsteigen verwirbeln
    s=4; H,W=h//s,w//s; f=k/N*tau; d=np.zeros((H,W),np.float32); x0,y0=fuss[0]*W,fuss[1]*H; X=np.arange(W)[None,:]; Y=np.arange(H)[:,None]; a=np.clip((y0-Y)/H,0,1); an=(Y<y0)
    for i,(ph,br,st) in enumerate(((0,1.,.9),(1.9,.8,.7),(3.7,1.2,.5))):
        am=W*(.012+.19*a**1.25); mitte=x0+W*.10*a+am*(.55*np.sin(a*13-f*2+ph)+.32*np.sin(a*23-f*3+ph*2.1)+.18*np.sin(a*7+f+ph*.7)); br_=W*(.0035+.034*a*br)*(1+.45*np.sin(a*17-f*2+ph*1.3)); d+=an*st*np.exp(-((X-mitte)/br_)**2)*(.0045*W/br_)**.55*np.exp(-a*2.1)*weich(a,0,.03)
    d=cv2.GaussianBlur(d,(0,0),1.1); return cv2.resize(d,(w,h),interpolation=cv2.INTER_CUBIC)
def film(n):
    a,b,uv,j=laden(n); h,w=a.shape[:2]; fuss=(.301,.236); V=f'public/film/licht-{n}.mp4'
    P=subprocess.Popen(['ffmpeg','-y','-loglevel','error','-f','rawvideo','-pix_fmt','rgb24','-s',f'{w}x{h}','-r',str(FPS),'-i','-','-an','-c:v','libx264','-preset','slow','-crf',{'segeln':'25','oldtimer':'26'}.get(n,'22'),'-pix_fmt','yuv420p','-profile:v','high','-tune','animation','-movflags','+faststart','-color_primaries','bt709','-color_trc','bt709','-colorspace','bt709','-vf','scale=out_color_matrix=bt709',V],stdin=subprocess.PIPE)
    for k in ([0,60,120,180] if probe else range(N)):
        l=dict(poker=lampe,segeln=wasser,oldtimer=baum,zigarre=fenster)[n](uv,k)[...,None].astype(np.float32)
        o=b+(a-b)*l
        if n=='zigarre':
            r=rauch(h,w,fuss,k); sch=cv2.warpAffine(r,np.float32([[1,0,w*.035],[0,1,h*.05]]),(w,h)); o=o*(1-.20*np.clip(cv2.GaussianBlur(sch,(0,0),9),0,1)[...,None]); q=np.clip(r*.62,0,.62)[...,None]; o=o*(1-q)+np.float32([236,241,244])*q
        o=np.clip(o,0,255).astype(np.uint8)
        if k==0: cv2.imwrite(f'public/img/licht-{n}.webp',o,[cv2.IMWRITE_WEBP_QUALITY,84])
        P.stdin.write(cv2.cvtColor(o,cv2.COLOR_BGR2RGB).tobytes())
        if k in(0,60,120,180): cv2.imwrite(f'/tmp/licht/{n}-f{k}.jpg',cv2.resize(o,(w//3,h//3),interpolation=cv2.INTER_AREA))
    P.stdin.close();P.wait();print(n,os.path.getsize(V)//1024,'KB',flush=True)
for n in('poker','zigarre','segeln','oldtimer'):
    if not nur or n in nur: film(n)
