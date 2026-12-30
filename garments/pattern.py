"""Cuts garments from the figure itself. Every garment is modelled in the figure's own space
(metres, Y up, feet on 0), so 'snapping on' is simply placing it at the figure's origin."""
import os,sys,numpy as np
HERE=os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0,os.path.join(HERE,'..','figure'))
from scipy.ndimage import gaussian_filter1d, maximum_filter1d
TH=np.linspace(0,2*np.pi,181)[:-1]; C,S=np.cos(TH),np.sin(TH)
def body():
    from preview import fine; import sculpt
    v,f,P,w,fv,fq,reg,ids,base=fine(); return sculpt.apply(fv,fq,reg),fq,reg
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
