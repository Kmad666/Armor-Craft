"""Other builds for the same man: how every point of space moves when he gets shorter, heavier, broader...
Each build is made with the whole pipeline, compared with the standard figure, and fitted by a smooth grid of
offsets. The viewer adds the grids up and bends the figure, and everything he wears, through the result: so
clothes and belts always fit. The head only ever shifts, it never changes shape: helmets fit every body.
    python3 figure/bodies.py model        writes bodies.bin (gzip) and bodies.json"""
import sys,os,json,gzip; from preview import *
from scipy.sparse import coo_matrix, diags, vstack, eye, kron; from scipy.sparse.linalg import cg
M=recipe.M; A=recipe.A; R0=recipe.RECIPE; AVG,MAX=(M+f'universal-male-young-{k}-averageweight' for k in('averagemuscle','maxmuscle')); out=lambda arm,leg=0:{**{k:q for n in('L','R') for k,q in ((f'upperarm01.{n}',E(z=arm if n=='L' else -arm)),(f'upperleg01.{n}',E(z=leg if n=='L' else -leg)),(f'foot.{n}',E(z=-leg if n=='L' else leg)))}}
def but(add={},**kw):
    r=dict(R0); [r.__setitem__(k,r.get(k,0)+x) for k,x in add.items()]; return r
W=lambda m,w:M+f'universal-male-young-{m}-{w}weight'
MUSCLES={'torso/torso-muscle-pectoral-incr':1,'torso/torso-muscle-dorsi-incr':1,A+'upperarm-shoulder-muscle-incr':1,A+'upperarm-muscle-incr':1,A+'lowerarm-muscle-incr':.7,A+'upperleg-muscle-incr':1,A+'lowerleg-muscle-incr':.7}
scaled=lambda d,k:{a:b*k for a,b in d.items()}
# name: (recipe, turn of the arm away from the body in degrees, and of the leg)
BUILDS={
 'muscle+':(but({MAX:.45,AVG:-.45,**scaled(MUSCLES,.75),'measure/measure-neck-circ-incr':.9}),5,1.2),
 'muscle-':(but({MAX:-1,W('averagemuscle','average'):.55,W('minmuscle','average'):.45,**scaled(MUSCLES,-.35),'measure/measure-neck-circ-incr':-.35}),-3),
 'weight+':(but({MAX:-1,W('maxmuscle','max'):.62,W('averagemuscle','max'):.38,'stomach/stomach-tone-incr':-.8,'stomach/stomach-pregnant-incr':.42,'measure/measure-waist-circ-incr':.5,'stomach/stomach-tone-decr':.4}),7,2.6),
 'weight-':(but({MAX:-.75,W('maxmuscle','min'):.75}),-2),
 'shoulders':(but({'measure/measure-shoulder-dist-incr':.7,A+'upperarm-shoulder-muscle-incr':.35}),1),
 'chest':(but({'torso/torso-muscle-pectoral-incr':.7,'torso/torso-scale-depth-incr':.55,'measure/measure-bust-circ-incr':.35,'torso/torso-muscle-dorsi-incr':.4}),2),
 'waist':(but({'measure/measure-waist-circ-incr':.55}),0),
 'arms':(but({A+'upperarm-muscle-incr':.9,A+'lowerarm-muscle-incr':.8,A+'upperarm-fat-incr':.25,A+'lowerarm-fat-incr':.2,'measure/measure-upperarm-circ-incr':.25}),4),
 'legs':(but({A+'upperleg-muscle-incr':.9,A+'lowerleg-muscle-incr':.8,'measure/measure-thigh-circ-incr':.25,'measure/measure-calf-circ-incr':.3}),0,1.4),
}
STEP=.025; LO=np.array([0,-.025,-.55]); SIZE=np.array([27,80,45]); NODES=int(SIZE.prod())
idx=lambda i,j,k:(i*SIZE[1]+j)*SIZE[2]+k
NECK=(1.61,1.70); ease=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
def weights(p):
    u=(p-LO)/STEP; i=np.clip(np.floor(u).astype(int),0,SIZE-2); f=u-i; r=[];c=[];d=[]; n=np.arange(len(p))
    for a in(0,1):
        for b in(0,1):
            for e in(0,1):
                r.append(n); c.append(idx(i[:,0]+a,i[:,1]+b,i[:,2]+e)); d.append((f[:,0] if a else 1-f[:,0])*(f[:,1] if b else 1-f[:,1])*(f[:,2] if e else 1-f[:,2]))
    return coo_matrix((np.concatenate(d),(np.concatenate(r),np.concatenate(c))),shape=(len(p),NODES)).tocsr()
def differences(order):
    rows=[]; g=np.arange(NODES).reshape(SIZE)
    for ax in range(3):
        g_=np.moveaxis(g,ax,0); n=g_.shape[0]
        T=[(g_[:-1],-1),(g_[1:],1)] if order==1 else [(g_[:-2],1),(g_[1:-1],-2),(g_[2:],1)]
        m=T[0][0].size; rows.append(coo_matrix((np.concatenate([np.full(m,float(c)) for _,c in T]),(np.tile(np.arange(m),len(T)),np.concatenate([q.ravel() for q,_ in T]))),shape=(m,NODES)).tocsr())
    return vstack(rows).tocsr()
class Fit:
    def __init__(s,p):
        s.T=weights(p); cell=np.floor((p-LO)/STEP).astype(int); _,inv,cnt=np.unique(idx(*cell.T),return_inverse=True,return_counts=True); s.w=1/cnt[inv]
        L,G=differences(2),differences(1); s.A=(s.T.T@diags(s.w)@s.T+.02*(L.T@L)+.0004*(G.T@G)).tocsr(); s.p=p
    def __call__(s,d,name=''):
        F=np.zeros((NODES,3))
        for k in range(3):
            A_=s.A; b=s.T.T@(s.w*d[:,k])
            if k==0:                                             # nothing crosses the middle
                m=np.zeros(NODES); m[idx(0,*np.meshgrid(np.arange(SIZE[1]),np.arange(SIZE[2]),indexing='ij')).ravel()]=50; A_=A_+diags(m)
            F[:,k],_=cg(A_,b,rtol=1e-6,maxiter=3000,M=diags(1/A_.diagonal()))
        e=np.linalg.norm(s.T@F-d,axis=1); q=F.reshape(*SIZE,3); J=np.stack([np.diff(q,axis=a)[tuple(slice(0,SIZE[b]-1) for b in range(3))]/STEP for a in range(3)],-1)+np.eye(3); det=np.linalg.det(J)
        print(f'{name:10s} moves up to {np.linalg.norm(d,axis=1).max()*1000:.0f} mm, fit off by {np.mean(e)*1000:.1f} mm (worst {e.max()*1000:.0f} at {s.p[e.argmax()].round(2)}), least squeeze {det.min():.2f} at {(LO+STEP*np.array(np.unravel_index(det.argmin(),det.shape))).round(2)}',flush=True)
        return F
def heights(p,s):
    """All of him below the neck scaled: s in height, less so in breadth; the head just comes along."""
    b=s**.5; y=p[:,1]; a,c=NECK; t=np.linspace(0,2.1,2101); slope=s+(1-s)*ease(a-.02,c,t); Y=np.r_[0,np.cumsum((slope[1:]+slope[:-1])/2*np.diff(t))]
    k=b+(1-b)*ease(a-.10,c-.01,y); leg=1; mid=np.array([0,0,.02]); return np.c_[(k-1)*p[:,0],np.interp(np.clip(y,0,2.1),t,Y)-np.clip(y,0,2.1),(k-1)*(p[:,2]-.02)]
if __name__=='__main__':
    base=fine(); v0=base[4]; pick=(v0[:,0]>-1e-6); pick[np.arange(len(v0))%2==1]=False; p=v0[pick]; fit=Fit(p); G={}; head=p[:,1]>1.72; ring=(p[:,1]>1.64)&(p[:,1]<1.70)
    only=sys.argv[2:] 
    for n,(r,*turn) in BUILDS.items():
        if only and n not in only: continue
        q=fine(r,out(*turn))[4][pick]; room=.3*p[:,0]; far=np.maximum(0,q[:,0]-room); low=(p[:,1]<1.0)&(p[:,0]<.1); q[low,0]=(room+np.where(q[:,0]>room+.01,far,.01*np.exp(np.clip((q[:,0]-room-.01)/.01,-20,0))))[low]; d=q-p; t=np.array([0,0,d[ring][:,2].mean()]); w=ease(*NECK,p[:,1])*(abs(p[:,0])<.14); d=d*(1-w)[:,None]+t*w[:,None]; G[n]=fit(d,n)
    for n,s in(('height+',1.0/1.9*(1.9+.15)),('height-',(1.9-.30)/1.9)):
        top=1.9; f=lambda s:(1.9+heights(np.array([[0,1.9,0.]]),s)[0,1]); want=2.05 if n[-1]=='+' else 1.60
        a,b=.6,1.3
        for _ in range(40): m=(a+b)/2; a,b=(m,b) if f(m)<want else (a,m)
        g=np.stack(np.meshgrid(*[LO[k]+STEP*np.arange(SIZE[k]) for k in range(3)],indexing='ij'),-1).reshape(-1,3); G[n]=heights(g,m); print(n,'scale below the neck',round(m,3))
    Q=2e-4; blob=b''
    for n in G:
        q=np.round(G[n]/Q).astype(np.int16).reshape(*SIZE,3)
        q=np.diff(q,axis=1,prepend=0)      # stored as steps up the body, which packs small
        a=np.moveaxis(q,3,0).astype('<i2').tobytes(); u=np.frombuffer(a,np.uint8); blob+=u[0::2].tobytes()+u[1::2].tobytes()
    if not only:
        z=gzip.compress(blob,9,mtime=0); O=sys.argv[1]; open(O+'/bodies.bin','wb').write(z)
        json.dump(dict(names=list(G),size=SIZE.tolist(),low=LO.tolist(),step=STEP,unit=Q,note='x from the middle outwards; the other side is its mirror image'),open(O+'/bodies.json','w')); print('packed',len(z))
    np.savez('/tmp/grids.npz',**G)
