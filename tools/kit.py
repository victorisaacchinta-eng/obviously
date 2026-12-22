# Builds the gothic architecture kit, the sword, the slab, the coin and the hood in headless Blender.
# Run: python3 tools/kit.py out.glb   (needs: pip install bpy)
import bpy, bmesh, math, random, sys
from mathutils import Vector, noise, Matrix
random.seed(7)
bpy.ops.wm.read_factory_settings(use_empty=True)
TAU = math.tau
def link(m, name):
    o = bpy.data.objects.new(name, m); bpy.context.collection.objects.link(o); return o
def mesh(name, v, f):
    m = bpy.data.meshes.new(name); m.from_pydata(v, [], f); m.update(); return link(m, name)
def lathe(profile, seg=16, x=0, y=0, rot=0, name='l', closed=True):
    v, f = [], []
    for r, z in profile:
        for k in range(seg):
            a = TAU*(k+rot)/seg; v.append((x+math.cos(a)*r, y+math.sin(a)*r, z))
    for i in range(len(profile)-1):
        for k in range(seg):
            a, b = i*seg+k, i*seg+(k+1) % seg; f.append((a, b, b+seg, a+seg))
    if closed:
        f.append(tuple(range(seg-1, -1, -1))); n = (len(profile)-1)*seg; f.append(tuple(range(n, n+seg)))
    return mesh(name, v, f)
def box(w, d, h, x=0, y=0, z=0, bev=0.0, taper=1.0, name='b'):
    a, b = w/2, d/2; t = taper
    o = mesh(name, [(x-a,y-b,z),(x+a,y-b,z),(x+a,y+b,z),(x-a,y+b,z),(x-a*t,y-b*t,z+h),(x+a*t,y-b*t,z+h),(x+a*t,y+b*t,z+h),(x-a*t,y+b*t,z+h)],
             [(3,2,1,0),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)])
    if bev:
        m = o.modifiers.new('b', 'BEVEL'); m.width = bev; m.segments = 2; m.limit_method = 'ANGLE'
    return o
def arc(w, spring, rise, n=14, x=0, z=0, foot=True):
    r = (w*w/4+rise*rise)/w; a1 = math.asin(min(1, rise/r)); p = [(-w/2, 0)] if foot else []
    p += [(-w/2+r-r*math.cos(a1*i/n), spring+r*math.sin(a1*i/n)) for i in range(n+1)]
    p += [(-a, b) for a, b in p[:-1]][::-1]
    return [(a+x, b+z) for a, b in p]
def panel(loops, depth, bev=0.0, seg=2, y=0.0, name='p'):
    """Flat stone sheet standing in XZ. First loop is the outline, the rest are holes."""
    c = bpy.data.curves.new(name, 'CURVE'); c.dimensions = '2D'; c.fill_mode = 'BOTH'
    c.extrude = depth/2-bev; c.bevel_depth = bev; c.bevel_resolution = seg-1; c.offset = -bev
    for L in loops:
        s = c.splines.new('POLY'); s.points.add(len(L)-1); s.use_cyclic_u = True
        for q, (a, b) in zip(s.points, L): q.co = (a, b, 0, 1)
    o = link(c, name); dg = bpy.context.evaluated_depsgraph_get(); m = bpy.data.meshes.new_from_object(o.evaluated_get(dg))
    bpy.data.objects.remove(o); m.transform(Matrix.Translation((0, y, 0)) @ Matrix.Rotation(math.pi/2, 4, 'X')); return link(m, name)
def sweep(path, prof, name='s', up=(0, 1, 0)):
    """Sweep a moulding profile (outward, sideways) along a path in 3D."""
    v, f = [], []; n = len(prof); U = Vector(up)
    P = [Vector(p) for p in path]
    for i, p in enumerate(P):
        t = (P[min(i+1, len(P)-1)]-P[max(i-1, 0)]).normalized(); s = (U-t*U.dot(t)).normalized(); o = t.cross(s)
        for a, b in prof: v.append(p+o*a+s*b)
    for i in range(len(P)-1):
        for k in range(n):
            a, b = i*n+k, i*n+(k+1) % n; f.append((a, b, b+n, a+n))
    return mesh(name, v, f)
def roll(cx, cy, r, a0, a1, n=5): return [(cx+r*math.cos(math.radians(a0+(a1-a0)*i/n)), cy+r*math.sin(math.radians(a0+(a1-a0)*i/n))) for i in range(n+1)]
def join(name, objs, uv=3.0, angle=35, rough=0.0):
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs: o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    bpy.ops.object.convert(target='MESH')
    if len(objs) > 1: bpy.ops.object.join()
    o = bpy.context.view_layer.objects.active; o.name = name; o.data.name = name
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    m = o.data
    bm = bmesh.new(); bm.from_mesh(m); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(m); bm.free()
    if rough:
        for q in m.vertices:
            d = noise.noise_vector(q.co*1.7)*rough+noise.noise_vector(q.co*.5)*rough*1.5; q.co += d
    while m.uv_layers: m.uv_layers.remove(m.uv_layers[0])
    L = m.uv_layers.new(name='uv')
    for p in m.polygons:
        n = p.normal; ax = max(range(3), key=lambda i: abs(n[i]))
        for li in p.loop_indices:
            c = m.vertices[m.loops[li].vertex_index].co
            L.data[li].uv = ((c.y, c.z) if ax == 0 else (c.x, c.z) if ax == 1 else (c.x, c.y))
            L.data[li].uv = (L.data[li].uv[0]/uv, L.data[li].uv[1]/uv)
    bpy.ops.object.shade_smooth_by_angle(angle=math.radians(angle))
    m.materials.clear()
    return o
OUT = []
import time; T0 = time.time()
def park(o):
    # keep the working scene small: every piece leaves the scene once it is finished
    bpy.context.collection.objects.unlink(o); OUT.append(o); print(o.name, round(time.time()-T0, 1), flush=True)
# ---------- compound pier: 15 m to the capital
def pier(H=15.0):
    P = [box(3.5, 3.5, .5, bev=.06), box(3.1, 3.1, .35, z=.5, bev=.08)]
    P.append(lathe([(1.62,.85),(1.66,1.0),(1.55,1.12),(1.42,1.16),(1.48,1.3),(1.38,1.42),(1.2,1.46)], 8, rot=.5))
    P.append(lathe([(1.0,1.3),(1.0,H)], 24))
    for k in range(8):
        a = TAU*k/8; r = .34 if k % 2 == 0 else .2; d = 1.05 if k % 2 == 0 else 1.0
        x, y = math.cos(a)*d, math.sin(a)*d
        P.append(lathe([(r*1.7,1.4),(r*1.75,1.52),(r*1.35,1.6),(r*1.45,1.7),(r*1.1,1.8),(r,1.9),(r,H*.5-.12),(r*1.3,H*.5-.08),(r*1.35,H*.5),(r*1.3,H*.5+.08),(r,H*.5+.12),(r,H-1.0),(r*1.25,H-.96),(r*1.25,H-.88),(r,H-.84),(r*1.15,H-.4),(r*1.8,H)], 12, x, y))
    # crockets, two rows of curled leaves
    for row, (z, R, n, s) in enumerate([(H-.62, 1.36, 16, .24), (H-.24, 1.56, 16, .3)]):
        for k in range(n):
            a = TAU*(k+row*.5)/n
            bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=2, radius=s)
            for q in bm.verts:
                q.co.z *= 1.25; q.co.x *= .75; q.co.y *= .8
                q.co.x += .35*max(0, q.co.z)**1.5; q.co += noise.noise_vector(q.co*6+Vector((k, row, 0)))*.03
            m = bpy.data.meshes.new('c'); bm.to_mesh(m); bm.free(); o = link(m, 'c')
            o.matrix_world = Matrix.Translation((math.cos(a)*R, math.sin(a)*R, z)) @ Matrix.Rotation(a, 4, 'Z'); P.append(o)
    P.append(lathe([(1.7,H),(1.95,H+.1),(2.0,H+.3),(1.85,H+.42),(1.85,H+.6)], 8, rot=.5))
    return join('pier', P)
park(pier())
# ---------- arch mouldings
AR = [(.0,-.75)]+roll(-.02,-.55,.16,-90,90)+roll(-.22,-.25,.14,-90,80)+roll(-.42,0,.2,-80,80)[::1]+roll(-.22,.25,.14,-80,90)+roll(-.02,.55,.16,-90,90)+[(0,.75),(.9,.75),(.9,-.75)]
RB = [(.45,-.22),(.1,-.22)]+roll(-.02,-.14,.08,-120,60,4)+roll(-.16,0,.12,-90,90,5)+roll(-.02,.14,.08,-60,120,4)+[(.1,.22),(.45,.22)]
def xz(p, y=0): return [(a, y, b) for a, b in p]
park(join('arcade', [sweep(xz(arc(8.0, 0, 6.2, 18, foot=False)), AR), panel([[(-5,0)]+[(-5,8.6),(5,8.6),(5,0)]+arc(8.9, 0, 6.9, 18)[::-1][1:-1]], .9, .02)]))
park(join('rib', [sweep(xz(arc(14.0, 0, 9.4, 22, foot=False)), [(a*1.25, b*1.5) for a, b in RB])]))
# diagonal ribs and the thin stone web of one vault bay (14 across, 10 along)
def vault():
    P = []; W, D, R = 14.0, 10.0, 9.4
    diag = math.hypot(W, D)
    for s in (1, -1):
        a = math.atan2(s*D, W); path = [(p*math.cos(a), p*math.sin(a), q) for p, q in arc(diag, 0, R, 24, foot=False)]
        P.append(sweep(path, RB, up=(-math.sin(a), math.cos(a), 0)))
    n = 20; v = []; f = []
    h = lambda t, w: next(z for z in [arcz(t, w)])
    def arcz(t, w):
        r = (w*w/4+R*R)/w; x = w/2-abs(t); return math.sqrt(max(0, r*r-(r-x)**2))
    for i in range(n+1):
        for j in range(n+1):
            x, y = -W/2+W*i/n, -D/2+D*j/n
            k = max(abs(x)/(W/2), abs(y)/(D/2)); z = max(arcz(x, W) if abs(x)/(W/2) >= abs(y)/(D/2)-1e-9 else 0, 0) if False else 0
            zx, zy = arcz(x, W), arcz(y*W/D, W)
            z = max(zx, zy)+.35+.25*(1-k)
            v.append((x, y, z))
    for i in range(n):
        for j in range(n): a = i*(n+1)+j; f.append((a, a+1, a+n+2, a+n+1))
    P.append(mesh('web', v, f)); P.append(lathe([(.1,R-.75),(.5,R-.6),(.62,R-.3),(.6,R+.2)], 12))
    return join('vault', P)
park(vault())
# ---------- clerestory bay: 10 wide, 13 high, with traceried window
def foil(cx, cz, r, n, d=.34, k=48): return [(cx+math.cos(TAU*i/k)*r*(1-d+d*abs(math.cos(n*TAU*i/k/2))), cz+math.sin(TAU*i/k)*r*(1-d+d*abs(math.cos(n*TAU*i/k/2)))) for i in range(k)][::-1]
def clere():
    H = 13.0; o = [(-5,0),(5,0),(5,H),(-5,H)]
    win = [(a, b+1.2) for a, b in arc(6.4, 5.2, 5.4, 16)][::-1]
    P = [panel([o, win], 1.1, .05)]
    P.append(sweep([(a, -.5, b+1.2) for a, b in arc(6.4, 5.2, 5.4, 18)], [(.12,-.12),(-.1,-.16),(-.2,0),(-.1,.16),(.12,.12)]))
    fr = [(a, b+1.2) for a, b in arc(6.45, 5.2, 5.42, 16)]
    holes = [[(a+x, b+1.45) for a, b in arc(1.32, 5.2, 1.5, 10)][::-1] for x in (-2.32, -.78, .78, 2.32)]
    holes += [foil(-1.55, 8.75, .72, 4), foil(1.55, 8.75, .72, 4), foil(0, 10.0, .98, 6)]
    P.append(panel([fr]+holes, .42, .09, 3))
    P.append(box(10, 1.7, .4, z=-.2, bev=.08)); P.append(box(10, 1.6, .5, z=H-.3, bev=.1))
    return join('clere', P)
park(clere())
# ---------- rose window wall for the end of a nave
def rose():
    R = 6.2; P = []
    out = [(math.cos(TAU*i/72)*R, math.sin(TAU*i/72)*R) for i in range(72)]
    holes = []
    n = 12
    for k in range(n):
        a = TAU*(k+.5)/n; pts = []
        for s, r in [(-.028,1.55),(-.075,3.2),(-.1,3.75),(-.06,4.15),(0,4.35),(.06,4.15),(.1,3.75),(.075,3.2),(.028,1.55)]: pts.append((math.cos(a+s*TAU/2)*r, math.sin(a+s*TAU/2)*r))
        holes.append(pts[::-1]); b = TAU*k/n; holes.append(foil(math.cos(b)*5.05, math.sin(b)*5.05, .8, 4, .3, 24))
    holes.append(foil(0, 0, 1.15, 6))
    P.append(panel([out]+holes, .6, .1, 3))
    ring = [(math.cos(TAU*i/72)*R, 0, math.sin(TAU*i/72)*R) for i in range(74)]
    P.append(sweep(ring, [(a*.8, b) for a, b in AR]))
    W, H = 22, 30
    P2 = panel([[(-W/2,-16),(W/2,-16),(W/2,H-16),(-W/2,H-16)], [(math.cos(TAU*i/72)*(R+.4), math.sin(TAU*i/72)*(R+.4)) for i in range(72)][::-1],
                [(a, b-15.9) for a, b in arc(5.2, 4.2, 3.6, 14)][::-1]], 1.4, .06)
    P.append(P2)
    for k in range(3): P.append(sweep([(a, -.7-.0*k, b-15.9) for a, b in arc(5.2+k*.9, 4.2, 3.6+k*.55, 16)], [(.1,-.1),(-.12,-.16),(-.24,.05),(-.1,.3),(.2,.3)]))
    return join('rose', P)
park(rose())
# ---------- pinnacle and buttress
def pinnacle(h=9.0, w=1.3):
    P = [box(w, w, h*.42, bev=.05), box(w*1.25, w*1.25, .25, z=h*.42, bev=.05)]
    P.append(lathe([(w*.62,h*.44),(w*.05,h)], 4, rot=.5))
    for k in range(4):
        a = TAU*k/4; o = panel([[(-w*.5,0),(w*.5,0),(0,w*1.3)]], .16, .03, y=0); o.matrix_world = Matrix.Rotation(a, 4, 'Z') @ Matrix.Translation((0, -w*.6, h*.42)); P.append(o)
    for z in range(1, 7):
        t = z/7; r = w*.62*(1-t)*.72
        for k in range(4):
            a = TAU*k/4+TAU/8; P.append(lathe([(.02,h*.44+h*.56*t-.12),(.14*(1.2-t),h*.44+h*.56*t),(.02,h*.44+h*.56*t+.14)], 6, math.cos(a)*(r*1.35+.05), math.sin(a)*(r*1.35+.05)))
    P.append(lathe([(.05,h-.3),(.22,h-.05),(.05,h+.15),(.12,h+.3),(.01,h+.6)], 8))
    return join('pinnacle', P)
park(pinnacle())
def slabxz(pts, d):
    n = len(pts); v = [(a, -d/2, b) for a, b in pts]+[(a, d/2, b) for a, b in pts]
    return mesh('q', v, [tuple(range(n)), tuple(range(2*n-1, n-1, -1))]+[((i+1) % n, i, i+n, (i+1) % n+n) for i in range(n)])
# ---------- the tower-city, seen from far away. About 430 m tall.
def tower():
    P = []
    def lancets(w, h, x, y, z, ang, n):
        for i in range(n):
            q = slabxz(arc(w/n*.62, h*.72, h*.2, 6), .8); u = (i+.5)/n*w-w/2
            q.matrix_world = Matrix.Translation((x, y, z)) @ Matrix.Rotation(ang, 4, 'Z') @ Matrix.Translation((u, 0, 0)); P.append(q)
            for s in (-1, 1):
                q = box(w/n*.09, 2.2, h*1.02, 0, 0, 0); q.matrix_world = Matrix.Translation((x, y, z)) @ Matrix.Rotation(ang, 4, 'Z') @ Matrix.Translation((u+s*w/n*.42, 0, 0)); P.append(q)
    def spire(x, y, z, r, h, seg=8):
        P.append(lathe([(r,z),(r*1.15,z+h*.02),(r*.95,z+h*.03),(r*.5,z+h*.5),(r*.12,z+h*.95),(.05,z+h)], seg, x, y, .5))
        for t in (.15,.3,.45,.6,.75):
            for k in range(seg):
                a = TAU*(k+.5)/seg; rr = r*(1-t)*.98; P.append(box(r*.09, r*.09, r*.22, x+math.cos(a)*rr, y+math.sin(a)*rr, z+h*t, taper=.2))
    def mass(x, y, w, z, h, seg=8, tiers=3, sp=1.0):
        r = w/2
        for t in range(tiers):
            th = h/tiers; r2 = r*(1-.14*t); z0 = z+th*t
            P.append(lathe([(r2,z0),(r2,z0+th*.94),(r2*1.06,z0+th*.955),(r2*1.06,z0+th*.985),(r2*.92,z0+th)], seg, x, y, .5))
            side = 2*r2*math.tan(math.pi/seg)
            for k in range(seg):
                a = TAU*k/seg; ap = r2*math.cos(math.pi/seg)
                lancets(side*.8, th*.8, x+math.cos(a)*ap, y+math.sin(a)*ap, z0+th*.07, a+math.pi/2, 3)
                b = a+math.pi/seg; bx, by = x+math.cos(b)*r2*1.03, y+math.sin(b)*r2*1.03
                P.append(lathe([(w*.045,z0),(w*.04,z0+th*.9),(w*.048,z0+th*.92),(w*.03,z0+th*.96),(.05,z0+th*1.28)], 6, bx, by))
        if sp: spire(x, y, z+h, r*(1-.14*(tiers-1))*.9, h*sp)
    mass(0, 0, 78, 0, 235, 8, 4, .0)
    mass(0, 0, 44, 230, 80, 8, 2, 0)
    for k in range(7):                              # the lamp: seven spires round a hollow crown
        a = TAU*k/7; spire(math.cos(a)*17, math.sin(a)*17, 305, 3.4, 78, 6)
    spire(0, 0, 305, 7.5, 125, 8)
    for k in range(8):
        a = TAU*(k+.5)/8; R = 78; x, y = math.cos(a)*R, math.sin(a)*R
        mass(x, y, 26, 0, 120+(k % 3)*22, 6, 3, .75)
        for z0, z1 in ((95, 165), (60, 110)):       # flying buttresses
            path = [(x*(1-t)+math.cos(a)*36*t, y*(1-t)+math.sin(a)*36*t, z0+(z1-z0)*math.sin(t*math.pi/2)) for t in [i/10 for i in range(11)]]
            P.append(sweep(path, [(-3,-1.6),(3,-1.6),(3,1.6),(-3,1.6)], up=(-math.sin(a), math.cos(a), 0)))
    for i in range(46):                             # the city at its feet
        a = random.random()*TAU; R = random.uniform(100, 215); w = random.uniform(9, 22); h = random.uniform(22, 78)*(1.25-R/260)
        x, y = math.cos(a)*R, math.sin(a)*R*.7
        if random.random() < .45: mass(x, y, w, 0, h, 6, 2, random.uniform(.6, 1.2))
        else:
            P.append(box(w*1.5, w, h*.55, x, y, 0)); P.append(mesh('r', [(x-w*.8,y-w*.55,h*.55),(x+w*.8,y-w*.55,h*.55),(x+w*.8,y+w*.55,h*.55),(x-w*.8,y+w*.55,h*.55),(x-w*.8,y,h*1.05),(x+w*.8,y,h*1.05)], [(0,1,5,4),(2,3,4,5),(1,2,5),(3,0,4),(3,2,1,0)]))
    return join('tower', P, uv=14)
park(tower())
# ---------- greatsword, 1 unit = 1 m, 14 m tall, point down at z=0
def sword():
    P = []; v = []; n = 14
    sec = [(0,.0),( .5,.0)]
    prof = lambda w: [(-w,0),(-w*.42,-.16),(-w*.16,-.12),(w*.16,-.12),(w*.42,-.16),(w,0),(w*.42,.16),(w*.16,.12),(-w*.16,.12),(-w*.42,.16)]
    ws = [(0,.02),(.8,.3),(2.0,.44),(5,.5),(8,.54),(10.2,.6)]
    for z, w in ws:
        for a, b in prof(w): v.append((a+noise.noise(Vector((z*3, a*4, 0)))*.03, b*(.3+w), z))
    k = 10; f = [(i*k+j, i*k+(j+1) % k, i*k+(j+1) % k+k, i*k+j+k) for i in range(len(ws)-1) for j in range(k)]
    P.append(mesh('blade', v, f))
    P.append(sweep([(-2.0,0,10.7),(-1.75,0,10.5),(-1,0,10.32),(0,0,10.28),(1,0,10.32),(1.75,0,10.5),(2.0,0,10.7)], [(math.cos(TAU*i/8)*.2, math.sin(TAU*i/8)*.24) for i in range(8)]))
    for s in (-1, 1): P.append(lathe([(.05,10.45),(.28,10.62),(.3,10.8),(.05,11)], 10, s*2.0))
    gr = [(.2,10.4)]+[(.2+(.03 if i % 2 else 0), 10.5+i*.12) for i in range(20)]+[(.2,13)]
    P.append(lathe(gr, 12)); P.append(lathe([(.1,12.9),(.42,13.1),(.5,13.4),(.42,13.7),(.1,13.9)], 12))
    return join('sword', P, uv=2)
park(sword())
# ---------- burden slab, 2.6 wide, 3.4 high
def slab():
    o = panel([arc(2.6, 2.3, 1.05, 10)], .6, .07, 3)
    bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.triangulate(bm, faces=bm.faces)
    for _ in range(3): bmesh.ops.subdivide_edges(bm, edges=[e for e in bm.edges if e.calc_length() > .28], cuts=1); bmesh.ops.triangulate(bm, faces=[f for f in bm.faces if len(f.verts) > 3])
    for q in bm.verts:
        edge = abs(q.co.y) < .24
        n = noise.noise(q.co*2.3)+.5*noise.noise(q.co*6)
        k = .1 if edge else .018
        q.co += Vector((n*k, n*k*.6, noise.noise(q.co*3+Vector((9,0,0)))*k))
        c = q.co; chip = noise.noise(c*1.3+Vector((3,3,3)))
        if chip > .28 and edge: q.co.x *= .93; q.co.z *= .985
    bm.to_mesh(o.data); bm.free(); return join('slab', [o], uv=2.2, angle=28)
park(slab())
park(join('coin', [lathe([(.02,-.012),(.165,-.012),(.17,-.018),(.2,-.018),(.206,-.008),(.206,.008),(.2,.018),(.17,.018),(.165,.012),(.02,.012)], 20)], uv=.4))
# ---------- bridge segment 6 wide, 5 long: arch below, low parapet
def bridge():
    P = [box(6.6, 4.96, .8, z=-.8, bev=.07)]
    for s in (-1, 1):
        P += [box(.5, 4.9, .75, x=s*3.25, bev=.06), box(.7, 4.94, .2, x=s*3.25, z=.75, bev=.06)]
        o = panel([[(-2.48,-.7),(-2.48,-3.4)]+[(a,b-3.4) for a,b in arc(4.4,0,2.3,10,foot=False)]+[(2.48,-3.4),(2.48,-.7)]], .7, .04); o.matrix_world = Matrix.Translation((s*2.7,0,0)) @ Matrix.Rotation(math.pi/2, 4, 'Z'); P.append(o)
    return join('bridge', P, uv=3)
park(bridge())
# ---------- gallows with an iron cage: post at the origin, arm reaching +X
def cage():
    P = [box(.5, .5, 7.4, bev=.05), box(.95, .95, .5, bev=.06), box(3.9, .34, .4, x=1.5, z=6.7, bev=.04)]
    b = box(.24, .24, 2.1, 0, 0, 0, bev=.03); b.matrix_world = Matrix.Translation((.15, 0, 5.3)) @ Matrix.Rotation(math.radians(48), 4, 'Y'); P.append(b)
    x0 = 2.9
    for i in range(6): 
        t = [(math.cos(TAU*k/10)*.07, 0, math.sin(TAU*k/10)*.12) for k in range(12)]
        o = sweep(t, [(math.cos(TAU*k/5)*.018, math.sin(TAU*k/5)*.018) for k in range(5)]); o.matrix_world = Matrix.Translation((x0, 0, 6.6-i*.19)) @ Matrix.Rotation(math.pi/2*(i % 2), 4, 'Z'); P.append(o)
    top = 5.6; prof = [(0,.12),(-.12,.4),(-.35,.62),(-.75,.72),(-1.9,.72),(-2.1,.62),(-2.2,.3)]
    for k in range(12):
        a = TAU*k/12; P.append(sweep([(x0+math.cos(a)*r, math.sin(a)*r, top+z) for z, r in prof], [(-.028,-.02),(.028,-.02),(.028,.02),(-.028,.02)], up=(-math.sin(a), math.cos(a), 0)))
    for z, r in ((-.75,.74),(-1.3,.75),(-1.9,.74)): P.append(sweep([(x0+math.cos(TAU*k/28)*r, math.sin(TAU*k/28)*r, top+z) for k in range(30)], [(-.02,-.05),(.02,-.05),(.02,.05),(-.02,.05)], up=(0,0,1)))
    P.append(lathe([(.04,top-2.2),(.66,top-2.14),(.66,top-2.08),(.04,top-2.05)], 20, x0)); P.append(lathe([(.14,top-.05),(.18,top+.05),(.05,top+.2)], 10, x0))
    return join('cage', P, uv=2)
park(cage())
# ---------- hood and mantle. Origin at the base of the neck, facing -Y in Blender (+Z in three)
def hood(name='hood', nu=44, nv=26, sub=1):
    v, f = [], []
    # rows from the shoulder edge up to the crown: z, half width, back depth, front depth, opening half angle, centre y
    rows = [(-.27,.3,.235,.2,.0,.02),(-.17,.285,.22,.18,.02,.02),(-.08,.245,.2,.15,.06,.02),(.0,.195,.18,.12,.34,.015),(.06,.17,.175,.115,.62,.005),(.13,.162,.185,.135,.84,.0),(.21,.166,.2,.165,.9,-.005),(.285,.158,.205,.18,.88,-.012),(.345,.128,.2,.18,.78,-.02),(.385,.08,.165,.155,.5,-.028),(.405,.034,.09,.09,.2,-.034),(.41,.001,.002,.002,.0,-.05)]
    def S(t):
        x = t*(len(rows)-1); i = min(int(x), len(rows)-2); u = x-i; g = lambda j: rows[max(0, min(len(rows)-1, j))]
        r = []
        for a, b, c, d in zip(g(i-1), g(i), g(i+1), g(i+2)): r.append(.5*((2*b)+(-a+c)*u+(2*a-5*b+4*c-d)*u*u+(-a+3*b-3*c+d)*u**3))
        return r
    for j in range(nv+1):
        z, w, back, fr, op, cy = S(j/nv); op = max(0, op)
        for i in range(nu+1):
            a = op+(TAU-2*op)*i/nu              # 0 = front
            c, s = math.cos(a), math.sin(a); d = fr if c > 0 else back
            y = cy-c*d; x = s*w
            t = j/nv; bk = .35+.65*max(0, -c); nk = math.exp(-((t-.34)/.16)**2)
            fold = (math.sin(a*6+t*11)*.6+math.sin(a*11-t*8+1)*.45)*(.022*(1-t)**1.1+.005)+nk*math.sin(t*62+math.sin(a*2.5)*2.2)*.012*bk
            nn = noise.noise(Vector((x*6, y*6, z*5)))*.012
            k = 1+(fold+nn)/max(.08, w); x *= k; y = cy+(y-cy)*k
            if c > .2 and t > .35: y -= .018*math.sin(min(1, (t-.35)/.4)*math.pi)
            v.append((x, y, z-(.02 if t > .8 and c < -.5 else 0)))
    for j in range(nv):
        for i in range(nu): a = j*(nu+1)+i; f.append((a, a+1, a+nu+2, a+nu+1))
    o = mesh('hood', v, f)
    m = o.modifiers.new('s', 'SOLIDIFY'); m.thickness = .012; m.offset = -1
    if sub: m = o.modifiers.new('u', 'SUBSURF'); m.levels = 1
    return join(name, [o], uv=.5, angle=80)
park(hood()); park(hood('hoodfar', 24, 15, 0))
for o in OUT:
    bpy.context.collection.objects.link(o)
    print(o.name, len(o.data.vertices), sum(len(p.vertices)-2 for p in o.data.polygons), [round(x, 2) for x in o.dimensions])
bpy.ops.export_scene.gltf(filepath=sys.argv[-1], export_format='GLB', export_yup=True, export_materials='NONE', export_animations=False, export_apply=True)
