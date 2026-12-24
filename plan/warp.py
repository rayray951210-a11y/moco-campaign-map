import json,subprocess,concurrent.futures
stations=json.load(open('plan/stations.json'))
def run(k):
 if not stations[k]:return
 with open('plan/'+k+'.in') as f:
  w,h,x,y=map(int,f.readline().split());f.seek(0)
  args=[str((a-b-1)//2) for pt in stations[k] for a,b in zip(pt,(x,y))]
  subprocess.run(['plan/warp',*args],stdin=f,stdout=open('plan/'+k+'.legs','w'),check=True)
 print(k,flush=True)
with concurrent.futures.ThreadPoolExecutor(5) as pool:list(pool.map(run,stations))
