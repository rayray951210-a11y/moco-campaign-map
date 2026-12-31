"""Offline rebuild of mainlineRoutes. Run from the project root with
Python 3.10+, Node, and GEOS 3.13. Redirect stdout to a new JSON file.
Reads the existing endpoints, quest sequence and recorded gates. Does not
modify the site. Inspect door-choice warnings before promoting a rebuild.
This is a single-run process. Retain the polygon arena until exit and free
the high-volume temporary point/segment geometries after each predicate.
"""
import heapq
import json
import subprocess
import sys
from ctypes import CDLL, POINTER, c_byte, c_char_p, c_double, c_int, c_uint, c_void_p
from ctypes.util import find_library
from functools import lru_cache
from math import dist

# Use exactly the same bevelled polygons as the SVG renderer.
source = r"""
global.window={};for(const f of ['fog-sites','campaign','mainline-data'])require('./'+f+'.js');
const fs=require('fs'),app=fs.readFileSync('app.js','utf8');
const fn=app.slice(app.indexOf('function displayPath(')).split('\n}')[0]+'\n}';
eval(fn+';window.campaign.regions.forEach(r=>r.display=displayPath(r.path))')

eval(fn+`; window.fogShapes={};for(const [a,fs] of Object.entries(window.fogRings)){
 window.fogShapes[a]={}
 for (const [id,rs] of Object.entries(fs)) {
 const raw=rs.map(r=>'M'+Array.from({length:r.length/2},(_,i)=>r[2*i]+','+r[2*i+1]).join('L')+'Z').join('');
 window.fogShapes[a][id.slice(1)]=[raw,displayPath(raw)]}
}`)
process.stdout.write(JSON.stringify(window));
"""
w = json.loads(subprocess.check_output(['node', '-e', source]))
lib = CDLL(find_library('geos_c') or 'libgeos_c.so.1')
P = c_void_p
D = c_double
I = c_int
S = c_char_p

def api(name, out, *args):
    f = getattr(lib, name)
    f.argtypes = args
    f.restype = out
    return f
api('initGEOS', None, P, P)(None, None)
read = api('GEOSGeomFromWKT', P, S)

def geom(text):
    v = read(text.encode())
    assert v, text
    return v
buf = api('GEOSBufferWithStyle', P, P, D, I, I, I, D)

def buffer(a, d):
    return buf(a, d, 1, 2, 2, 3.0)
inter = api('GEOSIntersection', P, P, P)
diff = api('GEOSDifference', P, P, P)
union = api('GEOSUnion', P, P, P)
xor = api('GEOSSymDifference', P, P, P)
prep = api('GEOSPrepare', P, P)
covers = api('GEOSPreparedCovers', c_byte, P, P)
point = api('GEOSGeom_createPointFromXY', P, D, D)
destroy = api('GEOSGeom_destroy', None, P)
writer = api('GEOSGeoJSONWriter_create', P)()
write = api('GEOSGeoJSONWriter_writeGeometry', S, P, P, I)

def contains(g, p):
    a = point(*p)
    v = covers(g, a)
    destroy(a)
    return v == 1

def shape(d):
    z = geom('POLYGON EMPTY')
    for s in d.split('M')[1:]:
        r = s[:-1].replace(',', ' ').split('L')
        z = xor(z, buffer(geom('POLYGON ((' + ','.join(r + [r[0]]) + '))'), 0))
    return z

# Walkable space is the intersection of the two outlines. Block the union of each fog pair.
land = {r['id']: inter(shape(r['path']), shape(r['display'])) for r in w['campaign']['regions']}
cloud = {i: {int(n): union(*map(shape, d)) for n, d in fc.items()} for i, fc in w['fogShapes'].items()}
vec = dict(N=(0, -1), S=(0, 1), W=(-1, 0), E=(1, 0))

def move(p, d, k):
    return tuple((v + k * u for v, u in zip(p, vec[d])))

def vertices(data):
    if data['type'] == 'Polygon':
        yield data['coordinates']
    elif data['type'] == 'MultiPolygon':
        yield from data['coordinates']
    elif data['type'] == 'GeometryCollection':
        for g in data['geometries']:
            yield from vertices(g)


# Only reflex vertices of the free polygon can be interior turns of a shortest path.
def reflex(polygon):
    for k, ring in enumerate(polygon):
        area = sum((x * v - y * u for (x, y), (u, v) in zip(ring, ring[1:])))
        sign = 1 if (area > 0) == (k == 0) else -1
        for (x, y), (u, v), (r, s) in zip(ring[-2:-1] + ring, ring, ring[1:]):
            if sign * ((u - x) * (s - v) - (v - y) * (r - u)) < -1e-08:
                yield (u, v)
coord = api('GEOSCoordSeq_copyFromBuffer', P, POINTER(D), c_uint, I, I)
line = api('GEOSGeom_createLineString', P, P)

def visible(g, a, b):
    seq = coord((D * 4)(*a, *b), 2, 0, 0)
    seg = line(seq)
    ok = covers(g, seg)
    destroy(seg)
    return ok == 1

@lru_cache(None)
def space(i, blocked, margin):
    z = land[i]
    for n in sorted(blocked):
        z = diff(z, cloud[i][n])
    return buffer(z, -margin)


# A* over visible vertices with the Euclidean lower bound. Cache by unlock state.
@lru_cache(None)
def route(i, blocked, a, b, margin=0.42):
    if a == b:
        return [a]
    z = space(i, blocked, margin)
    g = prep(z)
    if not (contains(g, a) and contains(g, b)):
        return None
    if visible(g, a, b):
        return [a, b]
    for poly in vertices(json.loads(write(writer, z, 0))):
        pg = prep(geom('POLYGON (' + ','.join(('(' + ','.join(('%s %s' % (x, y) for x, y in r)) + ')' for r in poly)) + ')'))
        if contains(pg, a) and contains(pg, b):
            break
    else:
        return None
    nodes = set(reflex(poly)) | {b}
    scores = {a: 0}
    parent = {}
    queue = [(dist(a, b), 0, a)]
    while queue:
        f, d, u = heapq.heappop(queue)
        if scores[u] < d:
            continue
        if u == b:
            path = [b]
            while path[-1] != a:
                path.append(parent[path[-1]])
            return path[::-1]
        nodes.discard(u)
        for v in sorted(nodes):
            l = d + dist(u, v)
            if l >= scores.get(v, 1000000000.0) - 1e-09 or l + dist(v, b) > scores.get(b, 1000000000.0) + 1e-08:
                continue
            if visible(g, u, v):
                scores[v] = l
                parent[v] = u
                heapq.heappush(queue, (l + dist(v, b), l, v))
    return None

# Zero-based task index. Integers require a gate, pairs require a quest or interaction stop.
# The first/last coordinates of line and via are implicit. In tunnels step 8, Jax is visited twice.
stops = {('landing', 1): [2, (62, 938)],
 ('edge', 0): [(364, 914), 1, 3, 4, 5],
 ('edge', 1): [6, (374, 914)],  # Luna, then Tikku by the starting station
 ('edge', 2): [8, 9, 10],
 ('edge', 4): [(492, 824), 14, 23, 21, 17],  # report before heading north
 ('edge', 6): [(526, 692)],  # the exit quest starts after the report
 ('interior', 0): [(618, 840), 1, (634, 782)],
 # Reference visits, not spawn guarantees. A return ends at the same
 # estimated hand-in anchor, independent of the chosen station.
 ('ruins', 0): [1, (700, 800)],
 ('ruins', 1): [5, (696, 900)],
 ('ruins', 2): [(700, 878)],
 ('tunnels', 2): [(794, 602)],
 ('tunnels', 4): [6, (632, 582)],
 ('tunnels', 6): [9, 8],
 ('tunnels', 7): [(714, 534), 10, (718, 456), (714, 534)],
 ('tunnels', 8): [12, (630, 410), (658, 424)],
 ('tunnels', 9): [24, (606, 440), 14],
 ('garden', 5): [(418, 576), (372, 628)],
 ('idols', 0): [(452, 384), 1],
 ('idols', 5): [9, (442, 218), (396, 302)],
 ('cave', 1): [(722, 146), (750, 192)],
 ('cave', 0): [(600, 136), 18, 21, 1, (722, 146), 2, 3, 4],
 ('cave', 2): [6, 7, 8, (746, 34)],
 ('cave', 3): [(722, 138), 9, 10, 11]}

def length(p):
    return sum((dist(a, b) for a, b in zip(p, p[1:])))

def fmt(p):
    return [round(x, 3) if x != round(x) else round(x) for x in p]


# Keep the best prefix per candidate gate, then remove just that fog. A short normal
# crossing fixes the side. Three recorded gate centers sit one unit inside their polygon.
def solve(i, j, t, mode, blocked):
    start, end = (tuple(t[mode][0]), tuple(t[mode][-1]))
    choices = [([start], [], {})]
    order = stops.get((i, j), t['fog'])
    assert [x for x in order if isinstance(x, int)] == t['fog']
    for item in [*order, end]:
        if type(item) == int:
            targets = []
            for idx, (x, y, d, key) in enumerate(w['fogDoors'][i][str(item)]):
                p = (x, y)
                if (i, item) in [('tunnels', 6), ('cave', 18)] or key == 'rF9595':
                    p = move(p, d, 1)
                targets.append(([move(p, d, 0.72), p, move(p, d, -0.72)], {item: idx}))
        else:
            targets = [([item], {})]
        results = []
        for cross, pick in targets:
            variants = []
            for pts, anchors, sel in choices:
                path = route(i, frozenset(blocked), pts[-1], cross[0])
                if path is None:
                    continue
                out = pts + path[1:] + cross[1:]
                variants.append((out, anchors + [len(out) - 1 - (1 if pick else 0)], {**sel, **pick}))
            if variants:
                results.append(min(variants, key=lambda v: length(v[0])))
        if not results:
            raise ValueError(('Unreachable', i, j, mode, item, sorted(blocked)))
        choices = results
        if type(item) == int:
            blocked.remove(item)
    pts, anchors, sel = min(choices, key=lambda v: length(v[0]))
    return dict(points=list(map(fmt, pts)), anchors=anchors, doors=sel)

def seg(a, b, u):
    return tuple((x + (y - x) * u for x, y in zip(a, b)))


# Relax the short normal approaches only when line of sight, entry and direction hold.
# An unobstructed ray can cross up to 2.4 units either side of the bar center.
def refine(i, j, t, mode, blocked):
    v = solve(i, j, t, mode, blocked.copy())
    pts = list(map(tuple, v['points']))
    ix = [0] + v['anchors']
    events = [None, *stops.get((i, j), t['fog']), None]

    def gate(n):
        return type(n) == int

    def unlocked(k):
        return frozenset(blocked.difference((e for e in events[:k + 1] if gate(e))))

    def ok(k, a, b):
        if not visible(prep(space(i, unlocked(k + 1), 0.414)), a, b):
            return False
        if gate(events[k]) and (not contains(prep(cloud[i][events[k]]), seg(a, b, 0.015))):
            return False
        if gate(events[k + 1]):
            n = events[k + 1]
            cl = cloud[i][n]
            if not visible(prep(diff(land[i], cl)), a, seg(b, a, 0.001)):
                return False
        return True
    chunks = [pts[u:v + 1] for u, v in zip(ix, ix[1:])]
    for k, chunk in enumerate(chunks):
        if gate(events[k]) and len(chunk) > 2 and ok(k, chunk[0], chunk[2]):
            chunk.pop(1)
        if gate(events[k + 1]) and len(chunk) > 2 and ok(k, chunk[-3], chunk[-1]):
            chunk.pop(-2)
    for k, n in enumerate(events):
        if not gate(n):
            continue
        a, p, b = (chunks[k - 1][-2], chunks[k][0], chunks[k][1])
        x, y, d, _ = w['fogDoors'][i][str(n)][v['doors'][n]]
        axis = int(d in 'NS')
        if (a[axis] - p[axis]) * (b[axis] - p[axis]) >= 0:
            continue
        mid = tuple(fmt(seg(a, b, (p[axis] - a[axis]) / (b[axis] - a[axis]))))
        if abs(mid[1 - axis] - p[1 - axis]) > 2.4:
            continue
        if ok(k - 1, a, mid) and ok(k, mid, b):
            chunks[k - 1][-1] = chunks[k][0] = mid
    out = [chunks[0][0]]
    locks = []
    for chunk in chunks:
        out += chunk[1:]
        locks.append(len(out) - 1)
    assert all((dist(a, b) > 0 for a, b in zip(out, out[1:])))
    return (out, locks[:-1], v['doors'])

def rebuild():
    for a in w['mainlineRoutes']:
        i = a['id']
        blocked = set(cloud[i])
        if i == 'tunnels':
            blocked.remove(23)
        for j, t in enumerate(a['steps']):
            if i == 'tunnels' and j == 3:
                blocked.add(23)
            for mode in ('line', 'via'):
                if mode not in t:
                    continue
                t[mode], locks, choices = refine(i, j, t, mode, blocked)
                if any(choices.values()):
                    print('Review first door in fogDoors:', i, j + 1, mode, choices, file=sys.stderr)
                t.pop(mode + 'Stops', None)
                if locks:
                    t[mode + 'Stops'] = locks
            blocked.difference_update(t['fog'])
        print(i, 'done', file=sys.stderr)
    return w['mainlineRoutes']
if __name__ == '__main__':
    print(json.dumps(rebuild(), ensure_ascii=False, separators=(',', ':')))
