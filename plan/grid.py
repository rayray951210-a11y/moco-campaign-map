import json,re
d=json.loads(open('campaign.js').read().split('window.campaign=')[1].strip()[:-1])
def rings(s):
 return [[tuple(map(float,p.split(','))) for p in r[:-1].split('L')] for r in s.split('M')[1:]]
def spans(rr,y):
 x=sorted(a+(y-b)*(u-a)/(v-b) for r in rr for (a,b),(u,v) in zip(r,r[1:]+r[:1]) if (b>y)!=(v>y))
 return [(i,j) for i,j in zip(x[::2],x[1::2])]
from scipy.ndimage import label
import numpy as np
for r in d["regions"]:
 x,y,X,Y=r['bounds'];w,h=(X-x)//2,(Y-y)//2
 rr=rings(r['path']);grid=np.zeros((h,w),int)
 for j in range(h):
  for a,b in spans(rr,y+2*j+1):grid[j,int((a-x)/2):int((b-x)/2)]=1
 c,n=label(grid)
 print(r['id'],w,h,grid.sum(),n,sorted(np.bincount(c.ravel())[1:])[-4:])
 open("plan/"+r["id"]+".in","w").write(f'{w} {h} {x} {y}\n'+'\n'.join(''.join(map(str,row))for row in grid))
