import sys; from build import *; import render as R, bpy, sculpt
from scipy.spatial import cKDTree
def fine(r=None,turn=None):
    v,f,P,w=posed(r,turn); q=f['body']; ids=np.unique([i for t in q for i in t]); m=-np.ones(len(v),int); m[ids]=range(len(ids))
    bpy.ops.wm.read_factory_settings(use_empty=True)
    o=R.to_mesh('b',v[ids],[[int(m[i]) for i in t] for t in q],2); me=o.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh()
    a=np.zeros(len(me.vertices)*3); me.vertices.foreach_get('co',a); a=a.reshape(-1,3); fv=np.c_[a[:,0],a[:,2],-a[:,1]]
    fq=np.array([list(p.vertices) for p in me.polygons]); base=v[ids]; reg=sculpt.regions(v,w)[ids]
    return v,f,P,w,fv,fq,reg[cKDTree(base).query(fv)[1]],ids,base
_drawn=None
def sculpted(r=None,gain=1.0):
    """The finished figure for a recipe: same list as fine(), with the muscles on."""
    global _drawn
    if _drawn is None: d=fine(recipe.DRAWN); _drawn=sculpt.strokes(d[4],d[5],d[6]),d[4]
    a=list(fine(r)); a[4]=sculpt.apply(a[4],a[5],a[6],*_drawn,gain); return a
if __name__=='__main__':
    v,f,P,w,fv,fq,reg,ids,base=sculpted(); print(len(fv),'verts')
    s,a=R.scene(); R.lights(a); o=R.to_mesh('body',fv,fq.tolist(),0); R.mat(o)
    e=f['helper-l-eye']+f['helper-r-eye']; ie=np.unique([i for t in e for i in t]); me=-np.ones(len(v),int); me[ie]=range(len(ie))
    R.mat(R.to_mesh('eyes',v[ie],[[int(me[i]) for i in t] for t in e],1))
    for l in sys.argv[2:]: R.render(None,f'/tmp/{sys.argv[1]}_{l}.png',l,top=recipe.HEIGHT)
