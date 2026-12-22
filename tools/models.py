# Builds every hand-modelled asset for The Sevenfold in headless Blender and exports GLB.
# Run: python3 tools/models.py    (needs: pip install bpy)
import bpy, math, random, os
from mathutils import Vector
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'public', 'models')
random.seed(7)

def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)

def mesh(name, verts, faces, smooth=False):
    m = bpy.data.meshes.new(name); m.from_pydata(verts, [], faces); m.update()
    o = bpy.data.objects.new(name, m); bpy.context.collection.objects.link(o)
    if smooth:
        for p in m.polygons: p.use_smooth = True
    return o

def lathe(name, profile, seg=16, smooth=True, sx=1, sy=1, wob=0):
    """profile: list of (radius, z). Returns a revolved mesh."""
    v, f = [], []
    for i, (r, z) in enumerate(profile):
        for k in range(seg):
            a = 2*math.pi*k/seg
            rr = r*(1+wob*math.sin(a*3+i))
            v.append((math.cos(a)*rr*sx, math.sin(a)*rr*sy, z))
    for i in range(len(profile)-1):
        for k in range(seg):
            a, b = i*seg+k, i*seg+(k+1) % seg
            f.append((a, b, b+seg, a+seg))
    f.append(tuple(range(seg-1, -1, -1)))
    n = (len(profile)-1)*seg
    f.append(tuple(range(n, n+seg)))
    return mesh(name, v, f, smooth)

def box(name, size, loc, rot=(0, 0, 0), taper=1.0):
    x, y, z = (s/2 for s in size)
    t = taper
    v = [(-x,-y,-z),(x,-y,-z),(x,y,-z),(-x,y,-z),(-x*t,-y*t,z),(x*t,-y*t,z),(x*t,y*t,z),(-x*t,y*t,z)]
    f = [(3,2,1,0),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)]
    o = mesh(name, v, f); o.location = loc; o.rotation_euler = rot
    return o

def prism(name, pts, depth, y=0):
    """Extrude a 2D outline (x, z) along y."""
    n = len(pts)
    v = [(p[0], y-depth/2, p[1]) for p in pts]+[(p[0], y+depth/2, p[1]) for p in pts]
    f = [tuple(range(n)), tuple(range(2*n-1, n-1, -1))]
    f += [((i+1) % n, i, i+n, (i+1) % n+n) for i in range(n)]
    return mesh(name, v, f)

def pointed(w, spring, rise, n=9):
    """Inner outline of a gothic pointed arch, left foot to right foot."""
    r = (w*w/4+rise*rise)/w           # radius of each arc
    pts = [(-w/2, 0)]
    a1 = math.asin(min(1, rise/r))
    for i in range(n+1):
        a = a1*i/n
        pts.append((-w/2+r-r*math.cos(a), spring+r*math.sin(a)))
    right = [(-x, z) for x, z in pts[:-1]][::-1]
    return pts+right

def arch(name, w, spring, rise, t, depth):
    """Solid pointed arch band made of quads, so it triangulates cleanly."""
    a, b = pointed(w, spring, rise), pointed(w+2*t, spring, rise+t*1.25)
    n = len(a); v, f = [], []
    for y in (-depth/2, depth/2):
        v += [(p[0], y, p[1]) for p in a]+[(p[0], y, p[1]) for p in b]
    for i in range(n-1):
        f += [(i, i+n, i+n+1, i+1), (2*n+i+1, 2*n+i+n+1, 2*n+i+n, 2*n+i)]
        f += [(i, i+1, 2*n+i+1, 2*n+i), (n+i+1, n+i, 3*n+i, 3*n+i+1)]
    return mesh(name, v, f)

def join(objs, name):
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs: o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    if len(objs) > 1: bpy.ops.object.join()
    o = bpy.context.view_layer.objects.active; o.name = name
    return o

def rough(o, amt, scale=1.0, cuts=0):
    """Weather a surface so nothing looks machine made."""
    if cuts:
        m = o.modifiers.new('s', 'SUBSURF'); m.levels = cuts; m.subdivision_type = 'SIMPLE'
        bpy.context.view_layer.objects.active = o; bpy.ops.object.modifier_apply(modifier='s')
    from mathutils import noise
    for v in o.data.vertices:
        p = v.co*scale
        v.co += Vector((noise.noise(p), noise.noise(p+Vector((9, 3, 1))), noise.noise(p+Vector((2, 8, 5)))))*amt

def save(name):
    bpy.ops.export_scene.gltf(filepath=os.path.join(OUT, name+'.glb'), export_materials='NONE', export_apply=True,
                              export_texcoords=False, export_animations=False)
    print(name, os.path.getsize(os.path.join(OUT, name+'.glb'))//1024, 'KB')

# CH-01 Enosh, the Lampbearer. Height about 1.8. Faces +X. Parts stay separate so the game can move them.
def enosh():
    reset()
    # cloak: narrow triangle, hem torn into seven strips
    seg, rows = 28, 10; v, f = [], []
    for i in range(rows+1):
        t = i/rows; z = 1.42*(1-t)+0.10*t
        for k in range(seg):
            a = 2*math.pi*k/seg
            r = 0.15+0.30*t**1.25
            fold = 1+0.10*t*math.sin(a*7)
            back = -0.12*t if math.cos(a) < 0 else 0
            tear = 0.16*max(0, math.sin(a*7+0.7))*(t**6)
            v.append((math.cos(a)*r*fold+back, math.sin(a)*r*0.82*fold, z+tear))
    for i in range(rows):
        for k in range(seg):
            a, b = i*seg+k, i*seg+(k+1) % seg
            f.append((a+seg, b+seg, b, a))
    f.append(tuple(range(seg)))
    mesh('cloak', v, f, True)
    # hood: deep, tipped forward, dark opening
    h = lathe('hood', [(0.02, 0.44), (0.10, 0.40), (0.165, 0.30), (0.19, 0.17), (0.18, 0.05), (0.21, -0.05), (0.24, -0.12)], 18, True, 1.12, 0.92)
    h.location = (0.02, 0, 1.40); h.rotation_euler = (0, 0.18, 0)
    join([h], 'hood')
    face = lathe('face', [(0.0, 0.13), (0.09, 0.10), (0.115, 0.0), (0.09, -0.10), (0.0, -0.13)], 12, True, 0.5, 1)
    face.location = (0.185, 0, 1.56); join([face], 'face')
    shoulders = lathe('mantle', [(0.10, 0.10), (0.24, 0.02), (0.31, -0.10), (0.34, -0.24)], 20, True, 0.86, 1.0, 0.03)
    shoulders.location = (0, 0, 1.38); join([shoulders], 'mantle')
    for s, n in ((-1, 'legL'), (1, 'legR')):
        l = box(n, (0.13, 0.12, 0.52), (0, 0.10*s, 0.26), taper=0.95)
        b = box('b', (0.24, 0.13, 0.09), (0.05, 0.10*s, 0.045))
        join([l, b], n)
    # lamp arm: origin at the shoulder
    a = box('armL', (0.09, 0.09, 0.56), (0.16, -0.27, 1.06), (0, -0.55, 0)); join([a], 'armL')
    a = box('armR', (0.09, 0.09, 0.56), (0.10, 0.27, 1.02), (0, -0.30, 0)); join([a], 'armR')
    # lamp: seven-sided bronze cage
    parts = [lathe('l0', [(0.10, 0), (0.115, 0.03), (0.07, 0.05)], 7, False), lathe('l1', [(0.115, 0.27), (0.07, 0.33), (0.015, 0.40)], 7, False)]
    for k in range(7):
        q = 2*math.pi*k/7; parts.append(box('p', (0.014, 0.014, 0.24), (math.cos(q)*0.095, math.sin(q)*0.095, 0.15)))
    join(parts, 'lamp')
    # blade: long plain staff-sword
    p = [box('s0', (0.035, 0.035, 0.42), (0, 0, 0.0)), box('s1', (0.20, 0.05, 0.035), (0, 0, 0.22)),
         prism('s2', [(-0.035, 0.24), (0.035, 0.24), (0.03, 1.02), (0, 1.16), (-0.03, 1.02)], 0.018)]
    join(p, 'blade')
    save('enosh')

# EN-01 Gate, pointed, with nested mouldings and two spires
def gate():
    reset(); o = []
    for i in range(4): o.append(arch(f'a{i}', 5.0+i*0.75, 5.0, 4.6+i*0.35, 0.34, 1.9-i*0.38))
    o.append(prism('gable', [(-4.4, 9.2), (4.4, 9.2), (0, 14.6)], 0.5))
    for s in (-1, 1):
        o.append(box('pier', (1.5, 2.2, 11), (4.9*s, 0, 5.5), taper=0.82))
        o.append(box('pin', (0.9, 0.9, 2.4), (4.9*s, 0, 12.1), taper=0.9))
        o.append(lathe('sp', [(0.75, 0), (0.45, 1.8), (0.16, 4.2), (0.02, 5.6)], 8, False)); o[-1].location = (4.9*s, 0, 13.2)
    o.append(lathe('sp', [(0.3, 0), (0.1, 1.4), (0.02, 2.2)], 8, False)); o[-1].location = (0, 0, 14.3)
    g = join(o, 'gate'); rough(g, 0.05, 1.3); save('gate')

# S1-02 Cathedral bay: tall arch, lancets, flying buttress
def bay():
    reset(); o = [arch('m', 6.4, 9, 6.2, 0.75, 1.6), arch('i', 5.5, 9, 5.5, 0.3, 0.8)]
    for x in (-1.45, 1.45): o.append(arch('l', 2.2, 8.2, 2.6, 0.18, 0.4)); o[-1].location = (x, 0, 0)
    ring, n = [], 24
    for r0, r1 in ((1.25, 1.0), (0.45, 0.3)):
        v, f = [], []
        for y in (-0.2, 0.2):
            for k in range(n):
                a = 2*math.pi*k/n; v += [(math.cos(a)*r0, y, math.sin(a)*r0), (math.cos(a)*r1, y, math.sin(a)*r1)]
        for k in range(n):
            j = (k+1) % n
            f += [(2*k, 2*j, 2*j+1, 2*k+1), (2*n+2*k+1, 2*n+2*j+1, 2*n+2*j, 2*n+2*k), (2*k, 2*n+2*k, 2*n+2*j, 2*j), (2*k+1, 2*j+1, 2*n+2*j+1, 2*n+2*k+1)]
        m = mesh('rose', v, f); m.location = (0, 0, 12.3); o.append(m)
    for k in range(8):
        a = math.pi*k/4; o.append(box('spk', (0.09, 0.25, 0.85), (math.cos(a)*0.72, 0, 12.3+math.sin(a)*0.72), (0, math.pi/2-a, 0)))
    for s in (-1, 1): o.append(box('pier', (1.5, 2, 17), (4.3*s, 0, 8.5), taper=0.75)); o.append(lathe('sp', [(0.7, 0), (0.3, 2.4), (0.02, 5)], 6, False)); o[-1].location = (4.3*s, 0, 16.8)
    b = join(o, 'bay'); rough(b, 0.07, 0.9); save('bay')

# S2-02 Clustered column with a flared capital
def column():
    reset(); o = []
    for k in range(6):
        a = math.pi*k/3; c = lathe('s', [(0.30, 0), (0.30, 26)], 8); c.location = (math.cos(a)*0.42, math.sin(a)*0.42, 1.2); o.append(c)
    o += [lathe('b', [(1.3, 0), (1.25, 0.5), (0.95, 0.8), (0.85, 1.3)], 12, False), lathe('c', [(0.75, 0), (1.0, 1.0), (1.7, 2.0), (1.8, 2.4)], 12, False)]
    o[-1].location = (0, 0, 27); c = join(o, 'column'); save('column')

# EN-02 Stone hand, open and raised out of the ground
def hands():
    reset()
    for i in range(3):
        random.seed(20+i); o = [box('arm', (0.30, 0.24, 1.5), (0, 0, 0.55), taper=0.78), box('palm', (0.40, 0.17, 0.44), (0, 0, 1.46), taper=1.12)]
        for k in range(4):
            sp = (k-1.5)*0.13; l = [0.36, 0.44, 0.41, 0.31][k]; bend = random.uniform(-0.1, 0.35)
            o.append(box('f', (0.085, 0.09, l), (sp+math.sin(sp)*l*0.5, -bend*0.12, 1.66+l/2), (bend, sp*1.1, 0), 0.8))
            o.append(box('f', (0.07, 0.075, l*0.6), (sp*1.55, -bend*0.42, 1.66+l+l*0.24), (bend*2.2, sp*1.3, 0), 0.7))
        o.append(box('th', (0.10, 0.10, 0.36), (0.30, 0, 1.52), (0, 0.75, 0), 0.75))
        h = join(o, f'hand{i}'); rough(h, 0.03, 4, 1)
    save('hands')

# S1-03 Dormis: a mountain that is a sleeping shoulder and hooded head
def dormis():
    reset(); n = 72; v, f = [], []
    from mathutils import noise
    def height(x, y):
        s = 15*math.exp(-((x+8)/17)**2-(y/11)**2)                 # shoulder
        h = 10.5*math.exp(-((x-17)/6.5)**2-(y/7.5)**2)            # head, bowed
        b = 9*math.exp(-((x+34)/16)**2-(y/12)**2)                 # hip
        arm = 5.5*math.exp(-((x-4)/11)**2-((y+9)/4.5)**2)         # folded arm
        return s+h+b+arm+1.3*noise.noise((x*0.12, y*0.12, 0))*(1+0.05*s)-1.5
    for j in range(n//2+1):
        for i in range(n+1):
            x, y = -62+124*i/n, -26+52*j/(n//2); v.append((x, y, height(x, y)))
    for j in range(n//2):
        for i in range(n): a = j*(n+1)+i; f.append((a, a+1, a+n+2, a+n+1))
    mesh('dormis', v, f, True); save('dormis')

# S2-03 Aurex: seated blind king, crown grown down over the eyes
def aurex():
    reset(); o = []
    o.append(box('throne', (15, 6, 34), (0, 3, 17), taper=0.86))
    for s in (-1, 1):
        o.append(lathe('sp', [(1.5, 0), (0.7, 6), (0.03, 13)], 6, False)); o[-1].location = (6*s, 3, 33)
        o.append(box('thigh', (3.4, 10, 3.6), (2.9*s, -4, 9)))
        o.append(box('shin', (3.0, 3.2, 9.5), (2.9*s, -8.4, 4.6), taper=1.1))
        o.append(box('up', (2.6, 3, 9), (6.2*s, -0.6, 18.5), (0.12, 0.20*s, 0)))
        o.append(box('fore', (2.2, 8.5, 2.4), (6.4*s, -4.2, 13.6)))
        o.append(lathe('hand', [(0.2, 0), (1.3, 0.5), (1.5, 1.4), (0.7, 2.3)], 8)); o[-1].location = (6.4*s, -9, 12.6)
    o.append(box('torso', (9.4, 4.8, 13), (0, 0, 17), taper=1.12))
    o.append(lathe('mant', [(2.0, 4.6), (4.6, 3.0), (7.0, 0.6), (7.6, -2.4)], 14, True, 1, 0.6)); o[-1].location = (0, 0, 22.2)
    o.append(lathe('head', [(0.4, 0), (1.7, 0.8), (2.1, 2.6), (2.0, 4.4), (0.9, 5.6)], 14)); o[-1].location = (0, -0.8, 26.0)
    for k in range(11):   # crown: spikes rise, and roots run down over the face
        a = 2*math.pi*k/11; x, y = math.cos(a)*2.3, math.sin(a)*2.3-0.8
        o.append(box('cr', (0.8, 0.5, 5.5+1.8*(k % 2)), (x, y, 32.6), (0, 0, a), 0.12))
        o.append(box('cd', (0.95, 0.55, 3.4), (x*1.02, y*1.02, 29.0), (0, 0, a), 1.0))
    o.append(lathe('band', [(2.5, 0), (2.65, 0.4), (2.5, 1.4)], 14, False)); o[-1].location = (0, -0.8, 29.6)
    a = join(o, 'aurex'); rough(a, 0.16, 0.45, 1); save('aurex')

# S3-02 Giant leaning blades and a broken buttress wall
def war():
    reset()
    b = [prism('bl', [(-1.15, 5), (1.15, 5), (1.0, 26), (0, 30.5), (-1.0, 26)], 0.42), prism('fl', [(-0.22, 6), (0.22, 6), (0.16, 25), (-0.16, 25)], 0.62),
         box('gd', (6.4, 0.9, 0.9), (0, 0, 4.8)), box('gr', (0.6, 0.6, 5), (0, 0, 2.2)), lathe('pm', [(0.1, -1.4), (0.8, -0.6), (0.1, 0.2)], 8)]
    b = join(b, 'sword'); rough(b, 0.05, 0.8); b.rotation_euler = (0, math.pi, 0); b.location = (0, 0, 27); join([b], 'sword')
    o = []; x = 0
    for k, h in enumerate((11, 14, 8.5, 12.5, 5, 9)):
        o.append(box('w', (3.1, 1.6, h), (x, 0, h/2), (0, random.uniform(-0.03, 0.03), 0), 0.95)); x += 3.0
        if k % 2: o.append(box('bt', (1.0, 5.5, 1.1), (x-1.5, 3.2, h*0.62), (-0.7, 0, 0)))
    a = arch('win', 2.2, 4, 2.0, 0.35, 1.9); a.location = (4.2, 0, 1.2); o.append(a)
    w = join(o, 'wall'); w.location = (-8, 0, 0); rough(w, 0.16, 0.6, 1); join([w], 'wall'); save('war')

# S3-03 Irath: armour standing with nobody inside
def irath():
    reset(); o = []
    for s in (-1, 1):
        o.append(lathe('gr', [(1.5, 0), (1.3, 3.5), (1.7, 7.4), (1.35, 8.4), (1.9, 14)], 10, False)); o[-1].location = (2.4*s, 0, 0)
        o.append(box('sab', (2.2, 4.2, 1.2), (2.4*s, -1.2, 0.6), taper=0.8))
        o.append(lathe('pd', [(0.6, 3.4), (2.5, 2.4), (3.1, 0.4), (2.6, -1.2)], 10, False)); o[-1].location = (5.6*s, 0, 25.0)
        o.append(box('arm', (1.9, 2.0, 9), (6.5*s, -0.6, 20), (0.15, -0.14*s, 0), 0.9)); o.append(box('gau', (2.3, 2.4, 3.2), (6.0*s, -1.6, 14.4), (0.2, 0, 0), 0.85))
        o.append(prism('horn', [(0, 0), (0.9, 0.2), (3.2*1, 5.2), (2.2, 3.4)], 0.6)); o[-1].scale = (s, 1, 1); o[-1].location = (1.2*s, 0, 33)
    o.append(lathe('ch', [(3.0, 0), (3.4, 2), (4.9, 7), (4.6, 11), (2.6, 12.6)], 12, False, 1, 0.62)); o[-1].location = (0, 0, 15)
    o.append(lathe('tas', [(4.6, -5), (3.6, 0), (3.1, 1)], 12, False, 1, 0.7)); o[-1].location = (0, 0, 15)
    for z, r in ((29.6, 1.9), (32.6, 1.95)): o.append(lathe('hl', [(r, 0), (r+0.15, 1.3), (r-0.1, 1.9)], 10, False)); o[-1].location = (0, 0, z-1)
    o.append(lathe('hc', [(1.95, 0), (1.5, 1.8), (0.1, 3.2)], 10, False)); o[-1].location = (0, 0, 33.4)
    a = join(o, 'irath'); rough(a, 0.09, 0.5, 1); save('irath')

for fn in (enosh, gate, bay, column, hands, dormis, aurex, war, irath): fn()
