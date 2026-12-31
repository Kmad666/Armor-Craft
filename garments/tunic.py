"""Measures the figure for the tunic and writes tunic.json: a fitted torso, sleeve rings and how a skirt hangs.
armor/tunic.js turns those into cloth, live, from the player's settings.   python3 garments/tunic.py   (needs MH_DATA)"""
import bpy, json, numpy as np; from pattern import *; from sculpt import normals
from shirt import trim, whole, outward, loops, even, coarser, neckline, J
GAP=.0085; WAIST=1.115                                   # thick cloth, clear of the shirt and the trousers
SH,EL,WR=(np.array(J[k+'.L']) for k in ('shoulder','elbow','wrist')); UP=(EL-SH)/np.linalg.norm(EL-SH); FO=(WR-EL)/np.linalg.norm(WR-EL)
PIT=np.array([.187,1.366,.0]); SEAM=np.array([.187,1.372,.0]); TOP=np.array([.203,1.60,.0]); A0=(TOP-PIT)/np.linalg.norm(TOP-PIT); Z=np.array([0,0,1.]); N0=np.cross(A0,Z); N0*=np.sign(N0[0])
JN=72; TH2=np.arange(JN)*2*np.pi/JN
def polar(p,c,a,b):                                      # taut outline of points p round c, as a radius in each of JN directions
    q=np.c_[(p-c)@a,(p-c)@b]; from scipy.spatial import ConvexHull
    h=q[ConvexHull(q).vertices]; e=np.roll(h,-1,0)-h; n=np.c_[e[:,1],-e[:,0]]; k=(n*h).sum(1); D=np.c_[np.cos(TH2),np.sin(TH2)]
    m=D@n.T; return np.where(m>1e-12,k/np.where(m>1e-12,m,1),9).min(1)
def cut(v,F,o,n):                                        # points where the faces F cross the plane
    d=(v-o)@n; E=np.unique(np.sort(np.vstack([F[:,[0,1]],F[:,[1,2]],F[:,[2,3]],F[:,[3,0]]]),1),axis=0); a,b=E.T; x=(d[a]>0)!=(d[b]>0); a,b=a[x],b[x]; t=d[a]/(d[a]-d[b]); return v[a]+(v[b]-v[a])*t[:,None]
def torso(v,fq,reg):
    m=np.c_[abs(v[:,0]),v[:,1:]]; f=np.minimum(np.minimum(v[:,1]-WAIST,neckline(v,.013)),np.where(m[:,1]>1.2,-((m-SEAM)@N0),np.where(reg=='arm',-1,1)))
    f=np.where((reg=='arm')&(m[:,1]<SEAM[1]),-1,f)
    V,Q=whole(*trim(v,coarser(fq),f)); R=[r for r in loops(Q)]; print('torso',len(V),'edges',[len(r) for r in R])
    ax=np.tile([0.,1,0],(len(V),1)); hole=[r for r in R if len(r) and abs(V[r][:,0]).min()>.12]
    for r in R:
        if V[r][:,1].mean()>1.5 and abs(V[r][:,0].mean())<.05: ax[r]=outward(V,Q,r,.013)
    for r in hole: ax[r]=N0*[np.sign(V[r[0],0]),1,1]
    snug=lambda V:GAP+.0008+np.clip(np.where(abs(V[:,0])<.15,(neckline(V,.013))/.06,9),0,1)**2*.05          # lie close round the neck
    V=settle(V,Q,v,fq,GAP,lambda V:np.full(len(V),.6),rounds=330,axis=ax,most=snug(V)); V=even(V,R); V=settle(V,Q,v,fq,GAP,lambda V:np.full(len(V),.4),rounds=9,axis=ax,most=snug(V)); V=even(V,R)
    return V,Q,R,ax
def sleeve(v,fq,reg):
    import trimesh; g=trimesh.load(os.path.join(HERE,'shirt.glb'),force='mesh',process=False); sv,sf=np.array(g.vertices),np.array(g.faces); sf=np.c_[sf,sf[:,2]]; sF=sf[(sv[sf][:,:,0]>.12).all(1)&(sv[sf][:,:,1]>.9).all(1)]
    arm=((reg=='arm')&(v[:,0]>0)); F=fq[(arm[fq].any(1))|((v[fq][:,:,0]>.1).all(1)&(v[fq][:,:,1]>PIT[1]).all(1))]
    fan=[]; a1=np.cross(Z,UP); a1*=np.sign(a1[0]); p0,p1=(np.arctan2(x[1],x[0]) for x in (A0,a1))
    for t in np.linspace(0,1,13): p=p0+(p1-p0)*t; a=np.array([np.cos(p),np.sin(p),0]); P=np.vstack([cut(v,F,PIT,np.cross(a,Z)),cut(sv,sF,PIT,np.cross(a,Z))]); P=P[((P-PIT)@a>-.002)&(P[:,0]>.12)]; fan.append((P,a,Z))
    c0=SH+UP*((PIT-SH)@UP); mid=[c0+UP*x for x in np.arange(.012,np.linalg.norm(EL-c0)-.05,.012)]; q0,q1=EL-UP*.05,EL+FO*.05
    curve=mid+[q0*(1-t)**2+2*EL*t*(1-t)+q1*t*t for t in np.linspace(0,1,9)]+[EL+FO*x for x in np.arange(.062,.2849+.33,.012)]
    curve=np.array(curve); T=np.gradient(curve,axis=0); T/=np.linalg.norm(T,axis=1)[:,None]; rows=[]; a=a1
    Fa=fq[arm[fq].all(1)]
    for c,t in zip(curve,T):
        a=a-t*(a@t); a/=np.linalg.norm(a); b=np.cross(t,a); b*=np.sign(b@Z); P=np.vstack([cut(v,Fa,c,t),cut(sv,sF[(sv[sF][:,:,0]>np.where(sv[sF][:,:,1]<1.385,.203,.17)).all(1)],c,t)]); P=P[np.linalg.norm(P-c,axis=1)<.14] if len(P) else P; rows.append((P,a,b,c))
    cs=[];rs=[];A=[];B=[]
    for P,a,b in fan: c=(P.min(0)+P.max(0))/2; c=PIT+a*((c-PIT)@a)+b*((c-PIT)@b); cs.append(c);rs.append(polar(P,c,a,b));A.append(a);B.append(b)
    for P,a,b,c in rows:
        cs.append(c);A.append(a);B.append(b); rs.append(polar(np.vstack([P,c+a*.004,c-a*.004,c+b*.004]),c,a,b) if len(P)>8 else rs[-1])
    cs,rs,A,B=map(np.array,(cs,rs,A,B)); s=np.r_[0,np.cumsum(np.linalg.norm(np.diff(cs,axis=0),axis=1))]
    for k in range(1,len(rs)):                           # past the wrist it hangs from the widest part of the hand
        if s[k]>s[-1]-.36: rs[k]=np.maximum(rs[k],rs[k-1]*.995)
    r=maximum_filter1d(rs,3,axis=0,mode='nearest'); r=gaussian_filter1d(gaussian_filter1d(r,1.5,axis=0,mode='nearest'),1.5,axis=1,mode='wrap'); r=np.maximum(r,rs)+np.interp(s,[0,.03],[.004,.0075])[:,None]
    return dict(s=s,c=cs,a=A,b=B,r=r,wrist=float(np.interp(0,(cs-WR)@FO,s)))
def skirt(v,reg):
    ys=np.arange(1.14,-.001,-.02); zc=.028; body=v[reg!='arm']; out=[]; n=96; D=np.arange(n)*2*np.pi/n
    global TH2; keep=TH2; TH2=D
    for y in ys: p=body[abs(body[:,1]-y)<.011]; out.append(polar(p,np.array([0,y,zc]),np.array([0,0,1.]),np.array([1.,0,0])))   # angle 0 is the front
    TH2=keep; r=np.array(out)+np.interp(ys,[1.09,1.13],[.0115,.0075])[:,None]
    r=np.maximum.accumulate(r,0); return dict(y=ys,z=zc,r=gaussian_filter1d(gaussian_filter1d(r,1.2,axis=0,mode='nearest'),1.2,axis=1,mode='wrap'))
def hands(v,reg):
    ys=np.arange(.72,1.121,.02); n=96; p=v[(reg=='arm')&(v[:,1]<1.16)&(v[:,1]>.68)]; t=np.arctan2(p[:,0],p[:,2]-.028)/(2*np.pi)*n; r=np.hypot(p[:,0],p[:,2]-.028); out=np.full((len(ys),n),.9)
    for i,y in enumerate(ys):
        for j in range(n):
            d=np.abs((t-j+n/2)%n-n/2); m=(abs(p[:,1]-y)<.03)&(d<2.2)
            if m.any(): out[i,j]=r[m].min()
    return dict(n=n,y=ys,z=.028,r=out)
def trunk(v,reg):                                        # the torso's outline, to keep sleeves out of it and to measure cloth round it
    global TH2; keep=TH2; TH2=np.arange(96)*2*np.pi/96; ys=np.arange(1.08,1.401,.02)
    r=[polar(v[(reg!='arm')&(abs(v[:,1]-y)<.006)&(abs(v[:,0])<.2)],np.array([0,y,.028]),np.array([0,0,1.]),np.array([1.,0,0])) for y in ys]; TH2=keep; return dict(y=ys,z=.028,r=np.array(r)+GAP)
if __name__=='__main__':
    v,fq,reg=body(); V,Q,R,ax=torso(v,fq,reg); tr=trunk(v,reg); sl=sleeve(v,fq,reg); sk=skirt(v,reg); ha=hands(v,reg)
    # distances along the cloth, front and back measured from their own centre lines, like two cut panels sewn at the sides
    n=96; ang=np.arange(n+1)*2*np.pi/n; arcs=[]
    for r in tr['r']: p=np.c_[np.r_[r,r[:1]]*np.sin(ang),np.r_[r,r[:1]]*np.cos(ang)]; arcs.append(np.r_[0,np.cumsum(np.linalg.norm(np.diff(p,axis=0),axis=1))])
    arcs=np.array(arcs); half=arcs[:,n//2]
    def arc(p): 
        k=np.clip((p[:,1]-tr['y'][0])/.02,0,len(arcs)-1.001); i=k.astype(int); f=k-i; t=np.arctan2(abs(p[:,0]),p[:,2]-tr['z']); g=lambda j:np.array([np.interp(a,ang,arcs[m]) for a,m in zip(t,j)]); return (g(i)*(1-f)+g(i+1)*f),half[i]*(1-f)+half[i+1]*f
    front=V[Q].mean(1)[:,2]>.012; tri=[]; lab=[]
    for q,fr in zip(Q.tolist(),front):
        q=list(dict.fromkeys(q)); tri.append(q[:3]); lab.append(fr)
        if len(q)==4: tri.append([q[0],q[2],q[3]]); lab.append(fr)
    tri=np.array(tri); lab=np.array(lab); key=tri*2+lab[:,None]; use,inv=np.unique(key,return_inverse=True); src=use//2; fr=(use%2).astype(bool); P=V[src]
    a,h=arc(P); w=np.clip((P[:,1]-1.35)/.11,0,1); w=w*w*(3-2*w); sg=np.where(P[:,0]<0,-1.,1.); u=sg*np.where(fr,a,h-a)*(1-w)+P[:,0]*w
    # height along the cloth, not straight up: it runs over the shoulder, so the weave does not stretch there
    from scipy.sparse import coo_matrix; from scipy.sparse.linalg import lsqr
    N=normals(V,Q)[src]; x=np.array([1.,0,0]); up=np.where(fr[:,None],np.cross(N,x),np.cross(x,N)); up+=(.15+4*np.clip(1.3-P[:,1:2],0,.1)*10+2*abs(N[:,:1])**6)*(np.array([0,1.,0])-N*N[:,1:2]); up/=np.linalg.norm(up,axis=1)[:,None]
    T3=inv.reshape(-1,3); E=np.unique(np.sort(np.vstack([T3[:,[0,1]],T3[:,[1,2]],T3[:,[2,0]]]),1),axis=0); low=np.where(P[:,1]<1.2)[0]; n0=len(E)
    A=coo_matrix((np.r_[np.ones(n0),-np.ones(n0),np.ones(len(low))],(np.r_[np.arange(n0),np.arange(n0),n0+np.arange(len(low))],np.r_[E[:,1],E[:,0],low])),shape=(n0+len(low),len(P))).tocsr()
    vv=lsqr(A,np.r_[((P[E[:,1]]-P[E[:,0]])*(up[E[:,0]]+up[E[:,1]])/2).sum(1),P[low,1]],atol=1e-9,btol=1e-9,iter_lim=6000,x0=P[:,1])[0]; print('cloth length to the shoulder',vv.max())
    N=normals(V,Q); chk=check(V,Q,v,fq,len(Q),(reg!='arm')&(v[:,1]>WAIST+.01)&(neckline(v,.013)>.02)&(abs(v[:,0])<.15)); print(chk)
    r4=lambda x:np.round(np.asarray(x)*1e4).astype(int).ravel().tolist(); r3=lambda x:np.round(np.asarray(x),4).ravel().tolist()
    side=lambda r:['neck' if V[r][:,1].mean()>1.5 and abs(V[r][:,0].mean())<.05 else 'hole' if abs(V[r][:,0].mean())>.1 else 'waist',r]
    out=dict(torso=dict(pos=r4(V),src=src.tolist(),tri=inv.reshape(-1).tolist(),u=r4(u),v=r4(vv),front=fr.astype(int).tolist(),rims=[side(r) for r in R],hole=r3(N0)),
        sleeve=dict(n=JN,s=r3(sl['s']),c=r4(sl['c']),a=r3(sl['a']),b=r3(sl['b']),r=r4(sl['r']),wrist=round(sl['wrist'],4)),
        skirt=dict(n=96,y=r3(sk['y']),z=sk['z'],r=r4(sk['r'])),trunk=dict(n=96,y=r3(tr['y']),z=tr['z'],r=r4(tr['r'])),hands=dict(n=96,y=r3(ha['y']),z=.028,r=r4(ha['r'])))
    json.dump(out,open(os.path.join(HERE,'tunic.json'),'w'),separators=(',',':')); print('rims',[(x[0],len(x[1])) for x in out['torso']['rims']],'sleeve',sl['s'][-1],sl['wrist'],'r range',sl['r'].min(),sl['r'].max(),'size',os.path.getsize(os.path.join(HERE,'tunic.json')))
    np.savez('/tmp/tunic.npz',V=V,Q=Q,sr=sl['r'],sc=sl['c'],s=sl['s'],kr=sk['r'],ky=sk['y'])
