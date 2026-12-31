"""Final figure -> .blend + .glb (about 200k triangles) and joints/measurements json."""
import sys,json,os; from preview import *; import preview
OUT=sys.argv[1]; os.makedirs(OUT,exist_ok=True)
v,f,P,w,fv,fq,reg,ids,base=sculpted(); plain=sculpt.soften(sculpted(gain=0)[4],fq,preview._drawn[1],sculpt.BELLY)
bpy.ops.wm.read_factory_settings(use_empty=True)
o=R.to_mesh('Hero',fv,fq.tolist(),0); e=f['helper-l-eye']+f['helper-r-eye']; ie=np.unique([i for t in e for i in t]); me=-np.ones(len(v),int); me[ie]=range(len(ie))
R.mat(o,(.55,.53,.51),.6); eo=R.to_mesh('Eyes',v[ie],[[int(me[i]) for i in t] for t in e],0); eo.data.materials.append(o.data.materials[0])
bpy.ops.wm.save_as_mainfile(filepath=OUT+'/hero.blend',compress=True)
# the viewer gets the full mesh where the skin is stretched wide and every second row where it is dense (face, hands, feet)
cq=sculpt.coarser(fq); el=np.linalg.norm(fv[cq]-fv[np.roll(cq,1,axis=1)],axis=2).mean(1).reshape(-1,4).mean(1)    # one per original quad
wide=np.repeat(el>float(os.environ.get('WIDE',.0075)),4); keep=fq[np.repeat(wide,4)]; used=np.zeros(len(fv),bool); used[keep]=True
nb=[set() for _ in range(len(fv))]
for q in fq.tolist():
    for a_,b_ in zip(q,q[1:]+q[:1]): nb[a_].add(b_); nb[b_].add(a_)
F=[tuple(q) for q in keep.tolist()]
for c in cq[~wide].tolist():
    poly=[]
    for a_,b_ in zip(c,c[1:]+c[:1]):
        poly.append(a_); m_=[m for m in nb[a_]&nb[b_] if len(nb[a_]&nb[b_])==1]
        if len(m_)==1 and used[m_[0]]: poly.append(m_[0])                    # meets the fine mesh here
    F.append(tuple(poly))
use=np.unique([i for t in F for i in t]); to=-np.ones(len(fv),int); to[use]=range(len(use)); cn=sculpt.normals(fv,fq)[use]; bpy.data.objects.remove(o)
o=R.to_mesh('Hero',fv[use],[[int(to[i]) for i in t] for t in F],0); o.data.materials.append(eo.data.materials[0]); o.data.normals_split_custom_set_from_vertices(np.c_[cn[:,0],-cn[:,2],cn[:,1]].tolist())
# how deep the muscle strokes go, kept as a color (mid grey is nothing), so the viewer can smooth them away on a heavier man
deep=((fv-plain)*sculpt.normals(fv,fq)).sum(1)[use]; c=o.data.color_attributes.new('deep','FLOAT_COLOR','POINT'); k=np.clip(.5+deep/.032,0,1); print('strokes',deep.min(),deep.max())
c.data.foreach_set('color',np.c_[k,k,k,np.ones(len(k))].astype(np.float32).ravel()); o.data.color_attributes.active_color=c
bpy.ops.export_scene.gltf(filepath=OUT+'/hero.glb',export_apply=True,export_texcoords=False,export_animations=False,export_vertex_color='ACTIVE',export_all_vertex_colors=False)
def sec(y,xm,xmin=-9,part=None):
    q=fv[(abs(fv[:,1]-y)<.006)&(fv[:,0]<xm)&(fv[:,0]>xmin)&((reg==part) if part else True)]
    from scipy.spatial import ConvexHull
    h=ConvexHull(q[:,[0,2]]); return dict(width=round(float(np.ptp(q[:,0])),3),depth=round(float(np.ptp(q[:,2])),3),girth=round(float(h.area),3))
j=lambda n,t=0:[round(float(c),4) for c in P[n][t]]
M=dict(units='metres, Y up, facing +Z, feet on Y=0',height=recipe.HEIGHT,shoulder_breadth=round(float(np.ptp(fv[(fv[:,1]>1.42)][:,0])),3),
 chest=sec(1.42,.5,-.5,'torso'),waist=sec(1.22,.5,-.5,'torso'),hips=sec(.99,.21,-.21),
 upper_arm=sec(1.36,.5,.0,'arm'),forearm=sec(1.18,.6,0,'arm'),thigh=sec(.80,.24,.005,'leg'),calf=sec(.42,.3,.005,'leg'),ankle=sec(.12,.3,.005,'leg'),
 joints=dict(pelvis=j('root',1),neck=j('neck01'),head=j('head'),**{k+s:j(b+s,t) for s in('.L','.R') for k,b,t in(('shoulder','upperarm01',0),('elbow','lowerarm01',0),('wrist','wrist',0),('hip','upperleg01',0),('knee','lowerleg01',0),('ankle','foot',0))}))
hd=fv[(abs(fv[:,0])<.01)&(fv[:,2]>P['head'][0][2]+.03)&(fv[:,1]>1.6)]
json.dump(M,open(OUT+'/hero.json','w'),indent=1); print(json.dumps(M))
