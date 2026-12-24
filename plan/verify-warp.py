import json,numpy as np
stations=json.load(open('plan/stations.json'))
out={}
for name,starts in stations.items():
 if not starts:continue
 f=open('plan/'+name+'.in');w,h,x,y=map(int,f.readline().split())
 grid=np.array([list(s.strip()) for s in f])=='1'
 ty,tx=np.nonzero(grid);n=len(ty)
 # In local coordinates integer locations are tile centres.
 xx=tx[:,None]+np.array([-.5,-.5,.5,.5]);yy=ty[:,None]+np.array([-.5,.5,-.5,.5])

 def check(legs):
  worst=np.full(n,np.inf);d=0
  for leg in legs:
   assert leg[0] in starts
   path=(np.array(leg)-[x+1,y+1])/2
   assert np.all(path%1==0)
   d+=np.linalg.norm(np.diff(path,axis=0),axis=1).sum()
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

  return round(float(d),6),{r:int((worst<=r*r+1e-8).sum()) for r in (30,32)}
 db={}
 union=check([[a] for a in starts])[1]
 for line in open('plan/'+name+'.legs'):
  meta,*parts=line.split('|')
  r,g=map(int,meta.split())
  legs=[np.array(list(map(int,a.split()))).reshape(-1,2).tolist() for a in parts]
  d,counts=check(legs)
  assert 100*counts[r]>=n*g
  for radius,c in counts.items():
   for goal in (95,98,100):
    if 100*c<n*goal:continue
    key=str(radius)+'-'+str(goal)
    rows=db.setdefault(key,{})
    if len(legs) not in rows or rows[len(legs)][0]>d:rows[len(legs)]=[d,c,n,legs]
 for key,rows in db.items():
  assert 1 in rows
  db[key]=[rows[k] for k in sorted(rows) if all(rows[i][0]>rows[k][0] for i in rows if i<k)]
 assert len(db)==6
 out[name]=dict(starts=starts,union=union,db=db)
 print(name,round(union[32]*100/n,1),[(round(a[0],1),len(a[3])-1) for a in db['32-100']])
open('warp.js','w').write('window.warps='+json.dumps(out,separators=(',',':'))+';\n')
