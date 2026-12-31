"""Close-fitting long-sleeved shirt, tucked under the trousers: the figure's own surface, trimmed at the
neck, wrists and hips, then drawn taut so it spans the hollows between muscles.   python3 garments/shirt.py   (needs MH_DATA)"""
import bpy, json, numpy as np; from pattern import *; from sculpt import normals
GAP=.0014; HEM=1.03                      # GAP stays inside the trousers' 3.2 mm; the hem ends under their waistband
J=json.load(open(os.path.join(HERE,'..','model','hero.json')))['joints']
W=np.array(J['wrist.L']); FORE=W-np.array(J['elbow.L']); FORE/=np.linalg.norm(FORE)
def neckline(p,grow=0):                  # metres of cloth between p and the neck opening, which is round: where an egg shape at the base of the neck meets the body
    q=(p-[0,1.64,.03])/(np.array([.09,.104,.068])+grow); return np.minimum((np.linalg.norm(q,axis=1)-1)*.085,1.665-p[:,1]-np.maximum(0,p[:,2]-.04))
def outward(V,Q,ring,grow=0):            # at the neck edge: the way out of the cloth, along its own surface
    g=(V[ring]-[0,1.64,.03])/(np.array([.09,.104,.068])+grow)**2; n=normals(V,Q)[ring]; g-=n*(g*n).sum(1)[:,None]; return g/np.linalg.norm(g,axis=1)[:,None]
def coarser(fq):                         # undo the figure's last subdivision: every four small quads -> one
    out=[]
    for g in fq.reshape(-1,16,4).tolist():                                                  # 16 small quads per original one
        n={}
        for q in g:
            for i in q: n[i]=n.get(i,0)+1
        for q in g:
            k=next((k for k in range(4) if n[q[k]]==1),None)
            if k is None: continue
            c=q[(k+2)%4]; turn={r[(r.index(c)+1)%4]:(r[(r.index(c)+2)%4],r[r.index(c)-1]) for r in g if c in r}
            i=next(iter(turn)); quad=[]
            for _ in range(4): o,i=turn[i]; quad.append(o)
            out.append(quad)
    assert len(out)*4==len(fq); return np.array(out)
def trim(v,q,f):                         # keep the part of the surface where f>=0, cutting cleanly across faces
    V=list(v); F=list(f); new={}; Q=[]
    def edge(a,b):
        k=(min(a,b),max(a,b))
        if k not in new: t=F[a]/(F[a]-F[b]); V.append(V[a]+(V[b]-V[a])*t); new[k]=len(V)-1
        return new[k]
    for face in q[(f[q]>0).any(1)]:
        poly=[]
        for a,b in zip(face,np.roll(face,-1)):
            if F[a]>0: poly.append(a)
            if (F[a]>0)!=(F[b]>0): poly.append(edge(a,b))
        if len(poly)==3: Q.append((*poly,poly[2]))
        elif len(poly)>=4:
            Q.append(tuple(poly[:4]))
            if len(poly)==5: Q.append((poly[0],poly[3],poly[4],poly[4]))
    Q=np.array(Q); use,inv=np.unique(Q,return_inverse=True); return np.array(V)[use],inv.reshape(Q.shape)
def whole(V,Q):                          # the largest connected piece, without scraps
    from scipy.sparse import coo_matrix; from scipy.sparse.csgraph import connected_components
    a,b=Q.ravel(),np.roll(Q,1,axis=1).ravel(); _,c=connected_components(coo_matrix((np.ones(len(a)),(a,b)),shape=(len(V),)*2),directed=False)
    Q=Q[c[Q[:,0]]==np.bincount(c).argmax()]; use,inv=np.unique(Q,return_inverse=True); return V[use],inv.reshape(Q.shape)
def loops(Q):                            # the open edges, each as an ordered ring following the cloth
    D={(a,b) for q in Q.tolist() for a,b in zip(q,q[1:]+q[:1]) if a!=b}; nxt={a:b for a,b in D if (b,a) not in D}; out=[]
    while nxt:
        a=next(iter(nxt)); ring=[]
        while a in nxt: ring.append(a); a=nxt.pop(a)
        out.append(ring)
    return out
def finer(V,Q):                          # one round of smooth subdivision
    import render as R
    bpy.ops.wm.read_factory_settings(use_empty=True); o=R.to_mesh('s',V,[list(dict.fromkeys(q)) for q in Q.tolist()],1)
    me=o.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh(); a=np.zeros(len(me.vertices)*3); me.vertices.foreach_get('co',a); a=a.reshape(-1,3)
    return np.c_[a[:,0],a[:,2],-a[:,1]],np.array([list(p.vertices) for p in me.polygons])
def even(V,rings):                       # take the wobble out of each open edge
    V=V.copy()
    for r in rings: V[r]=gaussian_filter1d(V[r],2.5,axis=0,mode='wrap')
    return V
if __name__=='__main__':
    v,fq,reg=body(); arm=reg=='arm'; side=np.sign(v[:,0]); mir=np.c_[abs(v[:,0]),v[:,1:]]
    f=np.where(arm,-((mir-W)@FORE+.006),np.minimum(v[:,1]-HEM,neckline(v)))
    V,Q=whole(*trim(v,coarser(fq),f)); rings=loops(Q); print(len(V),'verts; open edges',[len(r) for r in rings])
    def fit(V,weight,rounds):
        wrist=(abs(V[:,0])>.25)&(V[:,1]<1.2); axis=np.tile([0.,1,0],(len(V),1)); axis[wrist]=FORE*np.c_[np.sign(V[wrist,0]),np.ones((wrist.sum(),2))]
        for r in rings:
            if V[r][:,1].mean()>1.5: axis[r]=outward(V,Q,r)
        near=np.minimum(np.where(abs(V[:,0])<.13,np.maximum(neckline(V),0)/.05,9),np.where(wrist,9,np.maximum(V[:,1]-1.13,0)/.04))   # snug at the neck and under the waistband
        return settle(V,Q,v,fq,GAP,lambda V:np.full(len(V),weight),rounds=rounds,axis=axis,most=GAP+.0004+np.clip(near,0,1)**2*.03),axis,wrist
    V,_,_=fit(V,.6,180); V=even(V,rings); V,Q=finer(V,Q); rings=loops(Q); V,axis,wrist=fit(V,.5,45)
    V=even(even(V,rings),rings); V,axis,wrist=fit(V,.35,6); V=even(V,rings)
    V=clear(V,Q,v[f>.002],normals(v,fq)[f>.002],.0007); N=normals(V,Q)
    from scipy.spatial import cKDTree
    edge=lambda pick:cKDTree(np.vstack([V[r] for r in rings if pick(r[0])])).query(V)[0]
    band=lambda d,w:1-np.clip((d-w)/.0025,0,1); neck=lambda i:V[i,1]>1.5
    ring=np.array(next(r for r in rings if neck(r[0]))); t=lambda p:np.arctan2(p[:,0],p[:,2]-.026); o=ring[np.argsort(t(V[ring]))]
    bare=(abs(v[:,0])<.13)&(v[:,1]>np.interp(t(v),t(V[o]),V[o,1],period=2*np.pi)-.003)      # skin above the finished neckline
    lift=.0014*np.maximum(band(edge(neck),.017),band(edge(lambda i:wrist[i]),.035))            # collar and cuffs
    V=V+N*lift[:,None]; outer=len(Q); LV,LQ=list(V),[tuple(q) for q in Q.tolist()]
    for r in rings:
        i=r[0]; up=axis[i]; dy=-1 if V[i,1]<1.2 and not wrist[i] else 1      # which way is out of the garment
        turn_edge(LV,LQ,N,r,dy,False,((.0004,.0004),(.0012,.0003),(.0016,-.002)) if dy>0 else ((.0003,.0004),(.0009,.0003),(.0011,-.0015)),along=up)
    V,Q=np.array(LV),np.array(LQ)
    print(check(V,Q,v,fq,outer,(f>.005)&~bare),len(V),'verts')
    def uv(q):
        c=q.mean(0); s=np.sign(c[0]) or 1.
        if abs(c[0])>.2+max(0,1.4-c[1])*.0+0 or (abs(c[0])>.17 and c[1]<1.35 and abs(c[0])>.17+(1.35-c[1])*.12):
            a=np.array(J['elbow.L'] if c[1]<1.2467 else J['shoulder.L'])*[s,1,1]; b=(W if c[1]<1.2467 else np.array(J['elbow.L']))*[s,1,1]
            u=(b-a)/np.linalg.norm(b-a); e=np.cross(u,[0,0,1.]); e/=np.linalg.norm(e); g=np.cross(u,e); d=q-a; t=np.arctan2(d@g,d@e); r=.055; h=-(d@u)+(0 if c[1]>=1.2467 else -.2877)
        else: t=np.arctan2(q[:,0],q[:,2]-.02); r=.15; h=q[:,1]
        return (t[0]+(t-t[0]+np.pi)%(2*np.pi)-np.pi)*r,h
    export('shirt',V,Q,uv,view=(28,1.31,.98),body=(v,fq)); np.savez('/tmp/shirt.npz',V=V,Q=Q)
