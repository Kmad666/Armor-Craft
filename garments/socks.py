"""Close-fitting wool socks, worn under the trousers: rings swept down the shin, round the heel
and along the foot, closed over the toes.   python3 garments/socks.py   (needs MH_DATA)"""
import bpy, numpy as np, trimesh; from pattern import *
TOP=.27; GAP=.0014; N=88; STEP=.005      # GAP stays inside the trousers' 3.2 mm
def cut(v,fq,reg):
    # the left lower leg only, as triangles, sliced by a plane that turns from level to upright
    keep=(reg[fq]!='arm').all(1)&(v[fq][:,:,0]>.02).all(1)&(v[fq][:,:,1]<TOP+.08).all(1); f=fq[keep]
    m=trimesh.Trimesh(v,np.vstack([f[:,[0,1,2]],f[:,[0,2,3]]]),process=False)
    foot=v[(v[:,1]<.05)&(v[:,0]>.02)]; tip=foot[:,2].max(); shin=v[(v[:,0]>.02)&(reg!='arm')&(v[:,1]>.122)&(v[:,1]<TOP)][:,2].max(); piv=np.array([0,.122,shin+.003])   # hinge just in front of the shin
    planes=[(np.array([0,y,0]),0.) for y in np.arange(TOP,piv[1]+.002,-STEP)]
    planes+=[(piv,a) for a in np.linspace(0,np.pi/2,34)[1:-1]]
    planes+=[(np.array([0,0,z]),np.pi/2) for z in np.r_[np.arange(piv[2],tip-.012,STEP),tip-.012]]
    H=[];C0=[];A=[]
    for o,a in planes:
        n=np.array([0,np.cos(a),-np.sin(a)]); e2=np.array([0,-np.sin(a),-np.cos(a)])            # e2: towards the heel, then the sole
        p=m.section(plane_origin=o,plane_normal=n).vertices
        if a>0: p=p[(p-piv)@e2>-1e-4]                                                           # the foot's side of the hinge only
        q=np.c_[p[:,0],(p-piv)@e2]; c=(q.min(0)+q.max(0))/2; H.append(support(q-c)); C0.append(c); A.append((o,e2,n))
    H=np.array(H); C0=np.array(C0); th=np.arange(H.shape[1])*2*np.pi/H.shape[1]; U=np.c_[np.cos(th),np.sin(th)]
    toes=np.array([a>1.5 and o[2]>.13 for o,a in planes]); S=H+C0@U.T; S=np.where(toes[:,None],maximum_filter1d(S,5,axis=0,mode='nearest')+.0012,S); H=S-C0@U.T   # span the toes rather than dip between them
    H=gaussian_filter1d(H,1.3,axis=0,mode='nearest'); C1=gaussian_filter1d(C0,1.3,axis=0,mode='nearest'); H=gaussian_filter1d(H,2,axis=1,mode='wrap')+GAP
    V=[]
    for h,c,(o,e2,n) in zip(H,C1,A):
        r=resample(outline(h),N,True)+c; base=piv+n*((o-piv)@n); V.append(base+r[:,:1]*np.array([1,0,0])+r[:,1:]*e2)
    end=V[-1]; m0=end.mean(0)
    for t in np.radians([18,34,48,60,70,79]): V.append(m0+(end-m0)*np.cos(t)**.6+[0,0,.0155*np.sin(t)])      # rounded toe cap
    k=len(V); V=np.vstack(V+[m0[None]+[0,0,.0155]]); Q=[]
    for r in range(k-1):
        for i in range(N): j=(i+1)%N; a=r*N; Q.append((a+i,a+j,a+N+j,a+N+i))
    last=(k-1)*N
    for i in range(0,N,2): Q.append((last+i,last+i+1,last+(i+2)%N,k*N))                          # toe cap
    Q=np.array(Q); from sculpt import normals
    if ((V[:N]-V[:N].mean(0))*normals(V,Q)[:N]).sum()<0: Q=Q[:,::-1]
    return V,Q
if __name__=='__main__':
    from sculpt import normals
    v,fq,reg=body(); V,Q=cut(v,fq,reg); V=settle(V,Q,v,fq,GAP,lambda V:np.interp(V[:,2],[.05,.09,.12,.15],[.25,.45,.3,.03]),rounds=45); No=normals(V,Q)
    V=V+No*(np.clip((V[:,1]-(TOP-.028))/.003,0,1)*.0007)[:,None]     # a slightly thicker cuff
    outer=len(Q); LV,LQ=list(V),[tuple(q) for q in Q]; turn_edge(LV,LQ,No,range(N),1,False,((.0003,.0004),(.0009,.0003),(.0011,-.002)))
    V,Q=np.array(LV),np.array(LQ); print(check(V,Q,v,fq,outer,(reg!='arm')&(v[:,0]>0)&(v[:,1]<TOP-.004)),len(V)*2,'verts')
    from mathutils.bvhtree import BVHTree; n=len(V); V=np.vstack([V,V*[-1,1,1]]); Q=np.vstack([Q,Q[:,::-1]+n])
    def uv(q): x=q[:,0]-.15*np.sign(q[:,0].mean()); return np.arctan2(x,q[:,1]*0+(q[:,2]+.0))*.05,np.where(q[:,1]>.1,q[:,1],.1-q[:,2])
    export('socks',V,Q,uv,view=(38,.10,.52),body=(v,fq)); np.savez('/tmp/socks.npz',V=V,Q=Q)
