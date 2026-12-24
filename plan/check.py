import json,numpy as np,glob
out={}
for filename in sorted(glob.glob("plan/*.final")):
 name=filename.split('/')[1].split('.')[0];out[name]={}
 f=open('plan/'+name+'.in');w,h,x,y=map(int,f.readline().split())
 grid=np.array([list(s.strip()) for s in f])=='1'
 ty,tx=np.nonzero(grid);n=len(ty)
 # In local coordinates integer locations are tile centres.
 xx=tx[:,None]+np.array([-.5,-.5,.5,.5]);yy=ty[:,None]+np.array([-.5,.5,-.5,.5])
 result={}
 for line in open(filename):
  radius,loop,goal,length,*q=map(float,line.split())
  pts=np.array(q,dtype=int).reshape(-1,2)
  if loop:assert np.all(pts[0]==pts[-1])
  path=(pts-[x+1,y+1])/2
  assert np.all(path%1==0)
  dist=np.linalg.norm(np.diff(path,axis=0),axis=1).sum()
  assert abs(length-dist)<1e-6
  worst=np.full(n,np.inf)
  for (a,b),(u,v) in zip(path,list(path[1:])+[path[-1]]):
   dx=u-a;dy=v-b
   # Enumerate gridline crossings and both sides of corner crossings.
   cuts={0.,1.}
   for z in [abs(dx),abs(dy)]:
    if z:cuts.update((np.arange(z)+.5)/z)
   for t in cuts:
    for i in [-1e-7,1e-7]:
     for j in [-1e-7,1e-7]:
      px=int(np.floor(a+t*dx+.5+i));py=int(np.floor(b+t*dy+.5+j))
      assert 0<=px<w and 0<=py<h and grid[py,px]
   t=np.clip(((xx-a)*dx+(yy-b)*dy)/max(1,dx*dx+dy*dy),0,1)
   worst=np.minimum(worst,((xx-a-t*dx)**2+(yy-b-t*dy)**2).max(axis=1))
  for r in [32,30]:
   c=int((worst<=r*r+1e-8).sum())
   if radius==r:assert 100*c>=goal*n
   for g in [100,98,95]:
    if 100*c<g*n:continue
    for k in range(int(loop)+1):
     key=f'{r}-{k}-{g}'
     if key not in result or result[key][0]>dist:result[key]=[float(dist),c,n,pts.tolist()]
 assert len(result)==12
 out[name]=result
 print(name,n,' '.join(str(round(result[f'32-{k}-{g}'][0],1)) for k in [0,1] for g in [100,98,95]),flush=True)
assert set(out)=={r["id"] for r in json.loads(open("campaign.js").read().split("window.campaign=")[1].strip()[:-1])["regions"]}
open('routes.js','w').write('window.sweeps='+json.dumps(out,separators=(',',':'))+';\n')
