"""Close-fitting trousers, made to go under armour: cut to the figure, waistband and turned hems, saved as trousers.glb.
    python3 garments/trousers.py            (MH_DATA must point at makehuman/data)"""
import numpy as np; from pattern import *
WAIST=1.125; CROTCH=.943; HEM=.108          # heights of the finished garment
EASE_HIP,EASE_THIGH,EASE_CALF=.0035,.0035,.0035 # room between body and cloth
M,K,STEP=62,27,.0085                         # half-ring verts, crotch verts, row height
def cut(v,reg):
    leg=v[(reg!='arm')]; torso=leg
    # --- seat: whole rings from waist to crotch
    yt=np.arange(WAIST,CROTCH-1e-6,-STEP); ys=np.linspace(WAIST+.03,CROTCH-.02,60)
    Ht=smooth(supports(torso,ys,lambda y:(0,0)),ys,.006,.010)
    e=np.interp(ys[::-1],[CROTCH,1.02,WAIST-.02,WAIST],[EASE_THIGH,EASE_HIP,EASE_HIP,.003])[::-1]; Ht+=e[:,None]
    at=lambda H,ys,y:np.array([np.interp(-y,-ys,H[:,k]) for k in range(H.shape[1])])
    seat=[]
    for y in yt:
        r=outline(at(Ht,ys,y)); r[:,0]=(r[:,0]-r[(-np.arange(180)+90)%180,0])/2      # exact left/right symmetry
        r[:,1]=(r[:,1]+r[(-np.arange(180)+90)%180,1])/2
        half=np.vstack([r[(45-i)%180] for i in range(91)])                           # front centre -> +x -> back centre
        half=resample(half,M+1); half[[0,-1],0]=0; seat.append(np.c_[half[:,0],np.full(M+1,y),half[:,1]])
    # --- left leg
    L=leg[(leg[:,0]>.0)]; yl=np.arange(yt[-1]-STEP,HEM-1e-6,-STEP)
    yb=np.linspace(CROTCH,.02,150); cx=lambda y:np.array([np.interp(y,[.1,.57,.92],[.155,.128,.105]),np.interp(y,[.08,.15,.57,.92],[.0,-.005,.0,-.01])])
    Hb=supports(L[L[:,1]<CROTCH+.05],np.maximum(yb,.115),cx); Hb=smooth(Hb,yb,.008,.012)
    Hb+=np.interp(yb[::-1],[.1,.45,.8],[EASE_CALF,EASE_CALF,EASE_THIGH])[::-1][:,None]
    last=seat[-1]; F,Bk=last[0],last[-1]; t=np.linspace(0,1,K+2)[1:-1][:,None]
    bridge=Bk+(F-Bk)*t; bridge[:,1]-=.0*np.sin(np.pi*t[:,0]); bridge[:,0]=0
    top=np.vstack([last,bridge]); n=len(top); c0=cx(top[0,1]); phi0=np.unwrap(np.arctan2(top[:,2]-c0[1],top[:,0]-c0[0]))
    legs=[]
    for y in yl:
        yy=max(y,.03); r=outline(at(Hb,yb,yy)); a=np.arctan2(r[:,1],r[:,0]); o=np.argsort(a); a,r=a[o],r[o]
        a=np.r_[a-2*np.pi,a,a+2*np.pi]; rr=np.vstack([r,r,r]); f=np.clip((yt[-1]-y)/.09,0,1); f=f*f*(3-2*f)
        pt=lambda ph:np.c_[np.interp(ph,a,rr[:,0]),np.interp(ph,a,rr[:,1])]
        wrap=lambda ph:(ph+np.pi)%(2*np.pi)-np.pi
        # angle-matched near the crotch, evenly spaced further down
        q0=pt(wrap(phi0)); ring=pt(wrap(phi0[0]-np.linspace(0,2*np.pi,721)[:-1]*np.sign(phi0[0]-phi0[5]))); q1=resample(ring,n,True)
        q=q0*(1-f)+q1*f; w=np.clip((yt[-1]-y)/.05,0,1); w=w*w*(3-2*w)
        c=cx(yy); p=np.c_[q[:,0]+c[0],np.full(n,y),q[:,1]+c[1]]; d=top.copy(); d[:,1]=y; p=d*(1-w)+p*w
        g=.0015*min(1,(yt[-1]-y)/.03); k=.02*min(1,(yt[-1]-y)/.06)+1e-9; z=p[:,0]-g; p[:,0]=g+np.where(z>k,z,np.where(z<-k,0,(z+k)**2/(4*k))); legs.append(p)
    # --- one mesh: seat shared, legs mirrored
    V=[];UV=[];Q=[]
    def put(p): V.append(p); return len(V)-1
    R=len(seat); full=2*M; idx=np.zeros((R,full),int)
    for r,h in enumerate(seat):
        ring=np.vstack([h,(h*[-1,1,1])[1:-1][::-1]]); idx[r]=[put(p) for p in ring]
    for r in range(R-1):
        for i in range(full): j=(i+1)%full; Q.append((idx[r,i],idx[r+1,i],idx[r+1,j],idx[r,j]))
    mid=[put(p) for p in bridge]; hems=[]; rows=[]
    lo=list(idx[-1,:M+1])+mid; ro=[idx[-1,0]]+[idx[-1,full-i] for i in range(1,M)]+[idx[-1,M]]+mid
    for loop,s in((lo,1),(ro,-1)):
        prev=loop
        rows.append([prev])
        for p in legs:
            cur=[put(q) for q in p*[s,1,1]]
            for i in range(n): j=(i+1)%n; q=(prev[i],cur[i],cur[j],prev[j]); Q.append(q if s>0 else q[::-1])
            prev=cur; rows[-1].append(cur)
        hems.append(prev)
    return np.array(V),np.array(Q),idx,rows,hems
GAP=.0032                                    # the cloth never comes closer to the skin than this
def settle(V,Q,v,fq,rounds=60):
    """Ease the cloth smooth, most of all where the legs join the seat, while holding it off the skin."""
    from mathutils.bvhtree import BVHTree; from mathutils import Vector as X
    bt=BVHTree.FromPolygons(v.tolist(),fq.tolist()); V=V.copy(); n=len(V)
    e=np.vstack([Q[:,[0,1]],Q[:,[1,2]],Q[:,[2,3]],Q[:,[3,0]]]); e=np.unique(np.sort(e,1),axis=0); e=np.vstack([e,e[:,::-1]]); deg=np.bincount(e[:,0],minlength=n)
    ef=np.sort(np.vstack([Q[:,[0,1]],Q[:,[1,2]],Q[:,[2,3]],Q[:,[3,0]]]),1); u,c=np.unique(ef,axis=0,return_counts=True); rim=np.zeros(n,bool); rim[u[c==1].ravel()]=True
    y0=V[:,1].copy(); w=.10+.45*np.exp(-((y0-CROTCH+.015)/.05)**2)
    def avg(A): B=np.zeros_like(A); np.add.at(B,e[:,0],A[e[:,1]]); return B/deg[:,None]
    mid=abs(V[:,0])<1e-6
    def hold(V):
        for i,p in enumerate(V):
            h=bt.find_nearest(X(p)); d=(X(p)-h[0]).dot(h[1])
            if d<GAP: V[i]=np.array(h[0]+h[1]*GAP)
        return V
    for r in range(rounds):
        V=V+(avg(V)-V)*w[:,None]; V[mid,0]=0; V[rim,1]=y0[rim]
        if r%3==2: V=hold(V)
    V=hold(V); V[mid,0]=0; return V
def finish(V,Q,idx,rows,hems):
    """Raise the waistband and hems like folded cloth, and turn every open edge inward."""
    from sculpt import normals
    N=normals(V,Q); V=V.copy(); lift=np.zeros(len(V))
    for r in range(5): lift[idx[r]]=.0018
    for leg in rows:
        for r in (-1,-2,-3,-4): lift[leg[r]]=.0014
    V+=N*lift[:,None]; V=list(V); Q=[tuple(q) for q in Q]
    def turn(loop,dy,flip):
        prev=list(loop)
        for inn,up in ((.0007,.0007),(.0022,.0005),(.0026,-.014)):
            cur=[]
            for i in loop: n=N[i]*[1,0,1]; n/=np.linalg.norm(n)+1e-9; V.append(V[i]-n*inn+np.array([0,dy*up,0])); cur.append(len(V)-1)
            for i in range(len(loop)): j=(i+1)%len(loop); q=(prev[i],prev[j],cur[j],cur[i]); Q.append(q if flip else q[::-1])
            prev=cur
    turn(idx[0],1,True)
    for h,s in zip(hems,(1,-1)): turn(h,-1,s<0)
    return np.array(V),np.array(Q)
def check(V,Q,v,fq,reg,outer):
    """Every point of the garment must sit outside the skin, and no skin outside the cloth. Returns mm."""
    from mathutils.bvhtree import BVHTree; from mathutils import Vector as X
    bt=BVHTree.FromPolygons(v.tolist(),fq.tolist()); P=np.vstack([V,V[Q].mean(1)]); d=[]
    for p in P:
        h=bt.find_nearest(X(p)); d.append((X(p)-h[0]).dot(h[1])*1000)
    gt=BVHTree.FromPolygons(V.tolist(),Q[:outer].tolist())   # outer cloth only: turned-in hems face the skin on purpose
    m=(reg!='arm')&(v[:,1]>HEM+.005)&(v[:,1]<WAIST-.005); from sculpt import normals
    def inside(p):      # crosses the cloth an odd number of times going forwards and going backwards
        for z in (1,-1):
            q=X(p)+X((1e-5,1e-5,0)); k=0
            while (h:=gt.ray_cast(q,X((0,0,z))))[0] is not None: k+=1; q=h[0]+X((0,0,z*1e-5))
            if k%2==0: return False
        return True
    N=normals(v,fq); out=0; bad=[]
    for p,n in zip(v[m],N[m]):
        h=gt.find_nearest(X(p))
        if (X(p)-h[0]).dot(h[1])>.0002 and (X(p)-h[0]).length<.03 and not inside(p): out+=1; bad.append([*p,(X(p)-h[0]).length*1000])
    if bad: b=np.array(bad); print('skin outside at (x,y,z,mm)',b[:,:4].min(0).round(3),b[:,:4].max(0).round(3))
    hand=v[reg=='arm']; hd=min(gt.find_nearest(X(p))[3] for p in hand[(hand[:,1]<1.1)][::3])*1000
    return dict(closest_mm=round(min(d),1),average_mm=round(float(np.mean(d)),1),typical_mm=round(float(np.median(d)),1),widest_mm=round(max(d),1),skin_points_outside=int(out),skin_points_tested=int(m.sum()),hand_gap_mm=round(hd,1))
if __name__=='__main__':
    import sys,os,bpy,render as R
    v,fq,reg=body(); reg=np.array(reg,dtype='U5'); V,Q,idx,rows,hems=cut(v,reg); outer=len(Q); V=settle(V,Q,v,fq); V,Q=finish(V,Q,idx,rows,hems)
    print(check(V,Q,v,fq,reg,outer),len(V),'verts')
    bpy.ops.wm.read_factory_settings(use_empty=True); o=R.to_mesh('Trousers',V,Q.tolist(),0); me=o.data
    uv=me.uv_layers.new(name='UVMap')                                        # in metres, so any cloth texture keeps its scale
    for p in me.polygons:
        n=np.abs(np.array(p.normal)); q=V[list(p.vertices)]; c=0 if q[:,0].mean()>0 else 1
        cx=np.interp(q[:,1],[.1,.57,.92,1.1],[.155,.128,.105,0])*(1-2*c); a=np.arctan2(q[:,0]-cx,q[:,2]); a=np.where(a-a[0]>np.pi,a-2*np.pi,np.where(a-a[0]<-np.pi,a+2*np.pi,a))
        for li,aa,y in zip(p.loop_indices,a,q[:,1]): uv.data[li].uv=(aa*.09,y)
    R.mat(o,(.16,.17,.2),.9); bpy.ops.export_scene.gltf(filepath=os.path.join(HERE,'trousers.glb'),export_animations=False)
    if len(sys.argv)>1:
        s,a=R.scene(); R.lights(a); R.mat(R.to_mesh('b',v,fq.tolist(),0)); R.mat(R.to_mesh('p',V,Q.tolist(),0),(.10,.115,.15),.9)
        for l in('lower','full'): R.render(None,f'{sys.argv[1]}_{l}.png',l,top=1.9)
