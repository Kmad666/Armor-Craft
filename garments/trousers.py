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
def finish(V,Q,idx,rows,hems):
    """Raise the waistband and hems like folded cloth, and turn every open edge inward."""
    from sculpt import normals
    N=normals(V,Q); V=V.copy(); lift=np.zeros(len(V))
    for r in range(5): lift[idx[r]]=.0018
    for leg in rows:
        for r in (-1,-2,-3,-4): lift[leg[r]]=.0014
    V+=N*lift[:,None]; V=list(V); Q=[tuple(q) for q in Q]
    turn_edge(V,Q,N,idx[0],1,True)
    for h,s in zip(hems,(1,-1)): turn_edge(V,Q,N,h,-1,s<0,((.0004,.0005),(.0011,.0003),(.0014,-.0015)))   # a short fold: the leg slopes too much here for a deep one
    return np.array(V),np.array(Q)
GAP=.0032                                    # the cloth never comes closer to the skin than this
if __name__=='__main__':
    v,fq,reg=body(); V,Q,idx,rows,hems=cut(v,reg); outer=len(Q)
    V=settle(V,Q,v,fq,GAP,lambda V:.10+.45*np.exp(-((V[:,1]-CROTCH+.015)/.05)**2),mid=True); V,Q=finish(V,Q,idx,rows,hems)
    print(check(V,Q,v,fq,outer,(reg!='arm')&(v[:,1]>HEM+.005)&(v[:,1]<WAIST-.005)),len(V),'verts')
    def uv(q):
        cx=np.interp(q[:,1],[.1,.57,.92,1.1],[.155,.128,.105,0])*(1 if q[:,0].mean()>0 else -1); return np.arctan2(q[:,0]-cx,q[:,2])*.09,q[:,1]
    export('trousers',V,Q,uv,view=(28,.60,1.16),body=(v,fq))
