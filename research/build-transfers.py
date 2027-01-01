"""Run python3 research/build-transfers.py from the repository root.
Same dependencies as rebuild-mainline.py. Never change the quest order.
"""
import json
import runpy
import subprocess
from pathlib import Path
from math import dist
g = runpy.run_path('research/rebuild-mainline.py')
w, route, length, fmt = (g[k] for k in ('w', 'route', 'length', 'fmt'))
stations = json.loads(subprocess.check_output(['node','-e',
    "global.window={};require('./warp');console.log(JSON.stringify(window.warps))"]))
# Estimated first usable task (one-based), optionally after N anchors (gate and core count separately).
# null = never assumed. Index matches warp.js, not the order of discovery.
schedule = {
 'landing': [4, 4, 4, 1],
 'edge': [6,4,1],
 'interior': [1],
 'ruins': [1,5,None],
 'corrupt': [1],
 'tunnels': [10,6,7,1],
 'garden': [6, None,1,2,None],
 'idols': [7,1],
 'cave': [6,4,1,[1,8],2],
 'vapor': [1]
}
names = {
 'landing':['西站','中央站','東站','南站'], 'edge':['北站','中央站','西南站'],
 'interior':['南站'], 'ruins':['西北站','中央站','東南站'],
 'corrupt':['南站'], 'tunnels':['西北站','西南站','中央站','東南站'],
 'garden':['西北站','北站','東站','中央站','西南站'], 'idols':['北站','南站'],
 'cave':['西北站','東北站','西站','中央站','東南站'], 'vapor':['南站']
}
# Additional destinations in campaign.ports, keyed by the original fog ID.
# Ruins confirmed by player. Idols unlocks are estimates from accessible paths.
independent = {
 'ruins': [(3, '東側傳送門', 23)],
 'idols': [(1, '西南傳送門', 3), (2, '東南傳送門', 7),
           (3, '西北傳送門', 14), (4, '東北傳送門', 17)]
}
# Reuse the reviewed door crossings from mainline-data. Walk from each
# door to the fog marker before allowing the next goal or a station jump.
# fog-sites.js applies two documented HX estimates before routing.
def trim_door(path, goal, direction, space, entering):
    """Drop a normal guide point only when the direct chord stays on its side.
    The lock itself remains exact. Offset and narrow doors keep the fallback.
    """
    if len(path)<2:
        return path
    other=path[-2] if entering else path[1]
    normal=g['vec'][direction]
    projection=sum((v-u)*n for u,v,n in zip(goal,other,normal))
    if (projection if entering else -projection) < 0.4:
        return path
    if not g['visible'](g['prep'](space),goal,other):
        return path
    return path[:-1] if entering else path[1:]


def build(a):
    i = a['id']
    starts = stations.get(i,{}).get('starts',[])
    assert len(starts) == len(names.get(i,[])) == w['areaDiscovery'][i]['stations']
    labels, rules = names.get(i,[])[:], schedule.get(i,[])[:]
    starts = starts[:]
    extra = independent.get(i, [])
    region = next(r for r in w['campaign']['regions'] if r['id']==i)
    for idx, label, fog in extra:
        starts.append(region['ports'][idx])
        labels.append(label)
        # Additional destinations are checked against completed gates at runtime.
        rules.append(None)
        assert any(fog in t['fog'] for t in a['steps'])
    blocked = set(g['cloud'][i])
    if i == 'tunnels':
        blocked.remove(23)
    markers = {int(key[1:]): (x,y) for key,x,y in w['fogSites'][i]}
    steps = []
    for j,t in enumerate(a['steps']):
        escort = i == 'tunnels' and j == 3
        if escort:
            blocked.add(23)
        line = list(map(tuple,t['line']))
        # A combat spawn belongs to the challenge, not the post-clear walk.
        # Keep the two walking legs joined at the nexus. A station option
        # may still replace the following approach, never the final hub.
        if t.get('endAtHub'):
            key = t['fog'][-1]
            assert line[-1] == markers[key], (i,j,'invalid hub endpoint')
            assert a['steps'][j+1]['line'][0] == list(markers[key]), (i,j,'wrong departure')
        locks = [0,*t.get('lineStops',[]),len(line)-1]
        tasks = [*g['stops'].get((i,j),t['fog']),None]
        assert len(locks) == len(tasks)+1
        options,points,anchors,hubs = [],[line[0]],[],{}
        count = 0
        for k,(task,idx) in enumerate(zip(tasks,locks[1:])):
            start,target = points[-1],line[idx]
            if start==target:
                continue
            goal = target
            gate = isinstance(task,int)
            if gate:
                d = w['fogDoors'][i][str(task)][0][2]
                target = g['move'](goal,d,0.72)
            path = route(i,frozenset(blocked),start,target)
            assert path, (i,j,k,start,target,task)
            if gate:
                approach = g['space'](i,frozenset(blocked),0)
                path = trim_door(path,goal,d,approach,True)
            normal = length(path) + (dist(path[-1],goal) if gate else 0)
            if not escort and not (i=='tunnels' and j==9 and k>0):
                for station,s in enumerate(starts):
                    if dist(s,goal) >= normal:
                        continue
                    alt = route(i,frozenset(blocked),tuple(s),target)
                    if not alt:
                        continue
                    if gate:
                        alt = trim_door(alt,goal,d,approach,True)
                    gain = normal - length(alt) - (dist(alt[-1],goal) if gate else 0)
                    if gain>0.01:
                        pts = list(map(fmt,alt))
                        if gate:
                            pts.append(fmt(goal))
                        options.append(dict(k=len(anchors),station=station,
                                            gain=round(gain,3),
                                            path=pts,after=count))
            points.extend(path[1:])
            if gate:
                count+=1
                points.append(goal)
                anchors.append(len(points)-1)
                blocked.remove(task)
                # Begin with a normal approach, then remove redundant stubs.
                inside = g['move'](goal,d,-0.72)

                marker = markers[task]
                shape = g['cloud'][i][task]
                if g['contains'](g['prep'](shape),marker):
                    local = i+'/'+str(task)
                    g['land'][local] = g['inter'](g['land'][i],shape)
                    link = route(local,frozenset(),inside,marker)
                    if not link:
                        link = route(local,frozenset(),inside,marker,0.12)
                    assert link, (i,j,k,'hub',task,inside,marker)
                    points.extend(trim_door(link,goal,d,g['land'][local],False))
                    hubs[task] = len(points)-1
                else:
                    raise ValueError((i,task,'core outside fog',marker))
            anchors.append(len(points)-1)
        if t.get('endAtHub'):
            assert hubs[key] == len(points)-1 and points[-1] == markers[key]
        assert all(dist(u,v)>0.001 for u,v in zip(points,points[1:]))
        steps.append(dict(line=list(map(fmt,points)),locks=anchors[:-1],options=options,hubs=hubs))
    print(i,'done',flush=True)
    result = dict(names=labels,unlock=rules,steps=steps)
    if extra:
        result['portals'] = [dict(port=idx, fog=fog) for idx,_,fog in extra]
    return i,result

if __name__ == '__main__':
    from multiprocessing import Pool
    with Pool(4) as pool:
        result = dict(pool.map(build,w['mainlineRoutes']))
    Path('mainline-transfers.js').write_text('// Generated by research/build-transfers.py\nwindow.mainlineTransfers='+
        json.dumps(result,ensure_ascii=False,separators=(',',':'))+';\n',encoding='utf-8')
