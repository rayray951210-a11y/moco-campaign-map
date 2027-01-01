"""Battery order check. Run from repo root. Distances in SVG units, not seconds.
Same nine challenge fogs. Compare travel from Manny to the last nexus and
back to Manny. Charge zero for jumps, omit fights and gate-to-core motion.
"""
from functools import lru_cache
from math import dist
import runpy,json
g=runpy.run_path('research/rebuild-mainline.py')
a=next(a for a in g['w']['mainlineRoutes'] if a['id']=='ruins')
order=a['displayOrder']
seq=[n for t in a['steps'][4:8] for n in t['fog']]
boss={13,19,22}
pre={n for t in a['steps'][:4] for n in t['fog']}
hubs={int(k[1:]):(x,y) for k,x,y in g['w']['fogSites']['ruins']}
doors=g['w']['fogDoors']['ruins']
stations=[(654,778),(774,834)]
manny=(800,840)
@lru_cache(None)
def reachable(done):
    blocked=frozenset(g['cloud']['ruins'])-pre-done
    shape=g['space']('ruins',blocked,.42)
    result=[]
    for rings in g['vertices'](json.loads(g['write'](g['writer'],shape,0))):
        poly=g['geom']('POLYGON ('+','.join('('+','.join('%s %s'%tuple(p) for p in ring)+')' for ring in rings)+')')
        check=g['prep'](poly)
        if not any(g['contains'](check,p) for p in [manny,*stations]):continue
        for n in set(seq)-done:
            for x,y,d,_ in doors[str(n)]:
                if g['contains'](check,g['move']((x,y),d,.72)):result.append((n,(x,y)))
    return result
def compare():
    results={}
    def visit(path,pos,cost):
        done=frozenset(path)
        starts=[pos,*stations]
        if 23 in done: starts.append((862,814))  # independent east portal
        if len(done)==len(seq):
            key=tuple(order.index(n)+1 for n in path if n in boss)
            score=cost+min(dist(s,manny) for s in starts)
            results[key]=min(results.get(key,(float('inf'),[])),(score,path))
            return
        for n,gate in reachable(done):
            visit(path+[n],hubs[n],cost+min(dist(s,gate) for s in starts))
    visit([],manny,0)
    # Upper bound from the actual unsmoothed polyline. A better station
    # approach can only shorten this feasible walk.
    data=json.loads(open('mainline-transfers.js').read().split('window.mainlineTransfers=')[1].strip()[:-1])['ruins']['steps']
    actual=0
    for t in data[4:8]:
        points=t['line']
        cuts=[0,*t['locks'],len(points)-1]
        for start,end in zip(cuts[::2],cuts[1::2]):
            actual+=g['length'](points[start:end+1])
    actual+=g['length'](next(o['path'] for o in data[8]['options'] if o['station']==1))
    assert len(results)==6 and min(v[0] for k,v in results.items() if k!=(10,13,15))>actual
    print('Recommended walk',round(actual,2))
    for key,(score,path) in sorted(results.items()):
        print(key,'lower bound',round(score,2),[order.index(n)+1 for n in path])
if __name__=='__main__':compare()
