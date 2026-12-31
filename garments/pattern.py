"""Cuts garments from the figure itself. Every garment is modelled in the figure's own space
(metres, Y up, feet on 0), so 'snapping on' is simply placing it at the figure's origin."""
import os,sys,numpy as np
HERE=os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0,os.path.join(HERE,'..','figure'))
from scipy.ndimage import gaussian_filter1d, maximum_filter1d
TH=np.linspace(0,2*np.pi,181)[:-1]; C,S=np.cos(TH),np.sin(TH)
def body():
    from preview import fine; import sculpt
    v,f,P,w,fv,fq,reg,ids,base=fine(); return sculpt.apply(fv,fq,reg),fq,np.array(reg,dtype='U5')
def support(p):                      # how far a cross-section reaches in every direction from the origin
    return (p[:,0][:,None]*C+p[:,1][:,None]*S).max(0)
def outline(h):                      # ring of points (x,z) whose support function is h
    d=np.gradient(np.r_[h[-3:],h,h[:3]],TH[1])[3:-3]; return np.c_[h*C-d*S,h*S+d*C]
def supports(v,ys,centre,dy=.006):   # centre(y) -> (x,z)
    H=[]
    for y in ys:
        q=v[abs(v[:,1]-y)<dy][:,[0,2]]-centre(y); H.append(support(q))
    return np.array(H)
def smooth(H,ys,up=.03,sig=.03):     # never dips under the body: max over a window, then blur
    st=abs(ys[1]-ys[0]); H=maximum_filter1d(H,int(2*up/st)|1,axis=0,mode='nearest')
    H=gaussian_filter1d(H,sig/st,axis=0,mode='nearest'); return gaussian_filter1d(H,3,axis=1,mode='wrap')
def resample(p,n,closed=False):
    if closed: p=np.vstack([p,p[:1]])
    d=np.r_[0,np.cumsum(np.linalg.norm(np.diff(p,axis=0),axis=1))]; t=np.linspace(0,d[-1],n+1 if closed else n)
    q=np.stack([np.interp(t,d,p[:,k]) for k in range(p.shape[1])],1); return q[:-1] if closed else q

def _edges(Q): return np.sort(np.vstack([Q[:,[0,1]],Q[:,[1,2]],Q[:,[2,3]],Q[:,[3,0]]]),1)
def settle(V,Q,v,fq,gap,weight,rounds=60,mid=False,axis=None,most=None):
    """Ease the cloth smooth while holding it at least gap off the skin. weight(V): how much each point may relax.
    An open edge keeps its place along axis (one unit vector per point; straight up if not given).
    most: the furthest each point may stand off the skin."""
    from mathutils.bvhtree import BVHTree; from mathutils import Vector as X
    bt=BVHTree.FromPolygons(v.tolist(),fq.tolist()); V=V.copy(); n=len(V); ef=_edges(Q); ef=ef[ef[:,0]!=ef[:,1]]
    u,c=np.unique(ef,axis=0,return_counts=True); rim=np.zeros(n,bool); rim[u[c==1].ravel()]=True
    e=np.vstack([u,u[:,::-1]]); deg=np.bincount(e[:,0],minlength=n); w=weight(V); V0=V.copy(); axis=np.tile([0.,1,0],(n,1)) if axis is None else axis
    centre=(abs(V[:,0])<1e-6)&mid
    def avg(A): B=np.zeros_like(A); np.add.at(B,e[:,0],A[e[:,1]]); return B/deg[:,None]
    def hold(V):
        for i,p in enumerate(V):
            h=bt.find_nearest(X(p)); d=(X(p)-h[0]).dot(h[1])
            if d<gap: V[i]=np.array(h[0]+h[1]*gap)
            elif most is not None and d>most[i]: V[i]=np.array(h[0]+(X(p)-h[0]).normalized()*most[i])
        return V
    for r in range(rounds):
        V=V+(avg(V)-V)*w[:,None]; V[centre,0]=0; V[rim]+=axis[rim]*((V0-V)[rim]*axis[rim]).sum(1)[:,None]
        if r%3==2: V=hold(V)
    V=hold(V); V[centre,0]=0; return V
def clear(V,Q,skin,out,gap,rounds=8):
    """Points on the skin can still show through the middle of a face: lift the faces over them. skin, out: the body points covered and which way each faces."""
    from mathutils.bvhtree import BVHTree; from mathutils import Vector as X
    V=V.copy()
    for _ in range(rounds):
        bt=BVHTree.FromPolygons(V.tolist(),[list(dict.fromkeys(q)) for q in Q.tolist()]); up=np.zeros(len(V)); D=np.zeros_like(V); k=0
        for p,n in zip(skin,out):
            h=bt.find_nearest(X(p)); e=h[0]-X(p); d=e.dot(h[1])
            if -.004<d<gap and h[1].dot(X(n))>.6 and (e-h[1]*d).length<.0005:      # this piece of cloth, not the far side of a fold or an open edge
                k+=1
                for i in Q[h[2]]:
                    if gap-d>up[i]: up[i]=gap-d; D[i]=np.array(h[1])*(gap-d)
        if not k: break
        V+=D
    return V
def turn_edge(V,Q,N,loop,dy,flip,steps=((.0007,.0007),(.0022,.0005),(.0026,-.014)),along=(0,1,0)):
    """Fold an open edge inward so it reads as cloth with thickness. V and Q are lists, extended in place."""
    prev=list(loop); d=np.array(along,float)
    for inn,up in steps:
        cur=[]
        for i in loop: n=N[i]-d*(N[i]@d); n=n/(np.linalg.norm(n)+1e-9); V.append(V[i]-n*inn+d*dy*up); cur.append(len(V)-1)
        for i in range(len(loop)): j=(i+1)%len(loop); q=(prev[i],prev[j],cur[j],cur[i]); Q.append(q if flip else q[::-1])
        prev=cur
def check(V,Q,v,fq,outer,skin):
    """Cloth outside the skin, no skin outside the cloth. skin: mask of body points the garment covers."""
    from mathutils.bvhtree import BVHTree; from mathutils import Vector as X; from sculpt import normals
    bt=BVHTree.FromPolygons(v.tolist(),fq.tolist()); P=np.vstack([V,V[Q].mean(1)]); d=[]
    for p in P: h=bt.find_nearest(X(p)); d.append((X(p)-h[0]).dot(h[1])*1000)
    gt=BVHTree.FromPolygons(V.tolist(),Q[:outer].tolist())   # outer cloth only: turned-in hems face the skin on purpose
    def inside(p):      # crosses the cloth an odd number of times going forwards and going backwards
        for z in (1,-1):
            q=X(p)+X((1e-5,1e-5,0)); k=0
            while (h:=gt.ray_cast(q,X((0,0,z))))[0] is not None: k+=1; q=h[0]+X((0,0,z*1e-5))
            if k%2==0: return False
        return True
    bad=[]
    for p in v[skin]:
        h=gt.find_nearest(X(p)); e=X(p)-h[0]
        if e.dot(h[1])>.0002 and e.length<.03 and not inside(p): bad.append([*p,e.length*1000])
    if bad: b=np.array(bad); print('skin outside at (x,y,z,mm)',b.min(0).round(3),b.max(0).round(3))
    return dict(closest_mm=round(min(d),1),typical_mm=round(float(np.median(d)),1),widest_mm=round(max(d),1),skin_points_outside=len(bad),skin_points_tested=int(skin.sum()))
def export(name,V,Q,uv,view,body=None):
    """Write name.glb, and name.png for the wardrobe menu. uv(points)->(u,v) in metres. view: azimuth, height, span."""
    import bpy,json,math,mathutils,render as R
    item=next(g for g in json.load(open(os.path.join(HERE,'garments.json'))) if g['id']==name); rgb=[int(item['color'][i:i+2],16)/255 for i in (1,3,5)]; lin=[c**2.2 for c in rgb]
    s,a=R.scene(); o=R.to_mesh(name.title(),V,[list(dict.fromkeys(q)) for q in Q.tolist()],0); me=o.data; lay=me.uv_layers.new(name='UVMap')
    for p in me.polygons:
        u,t=uv(V[list(p.vertices)]); L=2*np.pi*.09; u=np.where(u-u[0]>L/2,u-L,np.where(u-u[0]<-L/2,u+L,u))
        for li,x,y in zip(p.loop_indices,u,t): lay.data[li].uv=(x,y)
    R.mat(o,lin,.95); bpy.ops.object.select_all(action='DESELECT'); o.select_set(True)
    bpy.ops.export_scene.gltf(filepath=os.path.join(HERE,name+'.glb'),export_animations=False,use_selection=True)
    R.lights(a); az,y,span=view; s.render.film_transparent=True; s.render.resolution_x=s.render.resolution_y=256; s.cycles.samples=48
    m=mathutils.Matrix.Rotation(math.radians(az),4,'Z'); bpy.context.view_layer.update()
    for l in s.objects:
        if l.type=='LIGHT': l.matrix_world=m@l.matrix_world; l.data.energy*=1.8
    cam=bpy.data.cameras.new('c'); cam.type='ORTHO'; cam.ortho_scale=span; c=bpy.data.objects.new('c',cam); s.collection.objects.link(c); s.camera=c
    mid=(V.min(0)+V.max(0))/2
    c.matrix_world=mathutils.Matrix.Translation((mid[0],-mid[2],y))@m@mathutils.Matrix.Rotation(math.radians(-12),4,'X')@mathutils.Matrix.Translation((0,-6,0))@mathutils.Matrix.Rotation(math.pi/2,4,'X')
    s.render.image_settings.color_mode='RGBA'; s.render.filepath=os.path.join(HERE,name+'.png'); bpy.ops.render.render(write_still=True)
    if len(sys.argv)>1 and body:                             # full preview sheets on the figure
        v,fq=body; s.render.film_transparent=False
        for l in [x for x in s.objects if x.type=='LIGHT']: bpy.data.objects.remove(l)
        R.lights(a); R.mat(R.to_mesh('b',v,fq.tolist(),0))
        for l in sys.argv[2:] or ['lower']: R.render(None,f'{sys.argv[1]}_{l}.png',l,top=1.9)
