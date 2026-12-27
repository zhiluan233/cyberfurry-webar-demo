"""Tailored outfit for the white fox. Drafting units are mm, in the rig's rest pose."""
from math import pi, sin, cos, asin, copysign, exp, hypot

INK, NAVY, DENIM, SLATE = 0x17203A, 0x263459, 0x374C77, 0x5C7195
MILK, SNOW, PEARL = 0xF8F2E3, 0xFFFDF3, 0xB8C9DC
EMBER, MANGO, GOLD, GLINT = 0xB54726, 0xF88332, 0xFFBC52, 0xFFEBAC
TEAL, ICE = 0x127483, 0x60EAF4


def smooth(t):
    v = min(1, max(0, t))
    return v * v * (3 - 2 * v)


def mix(a, b, t):
    return a + (b - a) * t


def joint(a, b, t):
    f = smooth(t)
    if f < 1e-4:
        return {a: 1.0}
    if f > .9999:
        return {b: 1.0}
    return {a: 1 - f, b: f}


def fit_bodice(x, y, z):
    # Grade the patterns together, including the facing, zip and shoulder
    # strap. The hip darts and the waist seam stay on their original marks.
    taper = smooth((y-877)/222)
    return x*(1-.174*taper), y-60*smooth((y-880)/345), z*(1-.107*taper)


def clavicle(x, y, z):
    # The sleeve and the torso share this gradient across the armhole.
    # The collar, hood and the fold of cloth under the arm stay on the chest.
    return (smooth((abs(x)-49)/77) * smooth((y-1000)/117)
            * (1-.76*smooth((abs(z)-44)/52)))


def torso(x, y, z):
    if y < 880:
        return joint('hips', 'spine', (y - 786) / 94)
    if y < 1015:
        return joint('spine', 'chest', (y - 894) / 121)
    if y < 1130:
        primary = joint('chest', 'upperChest', (y - 1015) / 65)
    else:
        primary = joint('upperChest', 'neck', (y - 1157) / 80)
    q = clavicle(x,y,z)
    if q < .001:
        return primary
    side = 'leftShoulder' if x > 0 else 'rightShoulder'
    return {**{k:v*(1-q) for k,v in primary.items() if q < 1}, side:q}


def coat(x, y, z):
    # Let each half of the split hem ride over the corresponding moving thigh.
    # Keep the center-back vent free for the brush and leave the waist fixed.
    drape = .74*smooth((796-y)/115)*smooth((abs(x)-38)/95)
    if drape < .001:
        return torso(x,y,z)
    leg = 'leftUpperLeg' if x > 0 else 'rightUpperLeg'
    return {'hips': 1-drape, leg: drape}


def power(x, p):
    return copysign(abs(x) ** p, x)


class Atelier:
    """Sew closed sections with consistent topology, then bind the control cage."""
    def __init__(self, out, fit=None):
        self.out = out
        self.fit = fit

    def sew(self, name, rings, dyes, bind, subdiv=1, smooth=True):
        cols = len(rings[0])
        if self.fit:
            rings = [[self.fit(*p) for p in section] for section in rings]
        points = [p for section in rings for p in section]
        faces = []
        for i in range(0, len(points) - cols, cols):
            for j in range(cols):
                a, b = i + j, i + (j + 1) % cols
                faces.append((a, b, b + cols, a + cols))
        if cols > 4:
            # The end rings can be non-planar, e.g. at a folded cuff.
            for idx, direction in ((0, -1), (len(rings)-1, 1)):
                ring = rings[idx]
                v = tuple(sum(s[k] for s in ring) / cols for k in range(3))
                base, middle = cols * idx, len(points)
                points.append(v)
                if isinstance(dyes, list):
                    dyes.append(dyes[base])
                for j in range(cols):
                    faces.append((base+j, base+(j+direction) % cols, middle))
        else:
            faces.extend([tuple(reversed(range(cols))), tuple(range(len(points)-cols, len(points)))])
        weights = bind if isinstance(bind, str) else [bind(*p) for p in points]
        verts = [tuple(c * .001 for c in p) for p in points]
        self.out.add(name, verts, faces, dyes, weights, smooth=smooth, subdiv=subdiv)

    def cut(self, name, profile, dyes, bind, *, side=0, n=12, shape=.92, bias=None, fit=None, subdiv=1):
        """Sections are (axial position, half-width, half-depth, lateral shift, depth shift).
        Sleeves run along signed X, the other patterns run up Y.
        """
        rings, colors = [], []
        for i, (v, w, d, u0, z0) in enumerate(profile):
            row = []
            for j in range(n):
                a = 2 * pi * j / n
                dv, dw, dd = bias(i, a) if bias else (0, 0, 0)
                u = u0 + power(sin(a), shape) * (w + dw)
                z = z0 + power(cos(a), shape) * (d + dd)
                point = (side * (v+dv), u, z) if side else (u, v+dv, z)
                row.append(fit(*point) if fit else point)
                colors.append(dyes(i, a) if callable(dyes) else dyes[i] if isinstance(dyes, list) else dyes)
            rings.append(row)
        self.sew(name, rings, colors, bind, subdiv)

    def tape(self, name, edges, color, bone, thickness=2, subdiv=0):
        # Edge coordinates can follow two independent seams in 3D.
        rows = []
        for a, b in edges:
            rows.append([a, b, (*b[:2], b[2]-thickness), (*a[:2], a[2]-thickness)])
        self.sew(name, rows, color, bone, subdiv, smooth=bool(subdiv))

    def badge(self, name, points, dye, bone, thickness=2):
        # Stamped trims use a narrow bevel and a flat enamel face.
        center = [sum(p[k] for p in points) / len(points) for k in range(3)]
        cuts = []
        for scale, depth in ((.97, -thickness), (1, -copysign(.65,thickness)), (.92, 0)):
            cuts.append([(mix(center[0], x, scale), mix(center[1], y, scale), z+depth)
                         for x, y, z in points])
        self.sew(name, cuts, dye, bone, subdiv=0, smooth=False)

    def compass(self, cx, cy, cz, length, bone, dye, slope=(0,0), depth=3):
        self.badge('North star stitching',
                   [(cx+u, cy+v, cz+slope[0]*u+slope[1]*v) for j in range(8)
                    for a, r in [(j*pi/4, length * (.37 if j % 2 else 1))]
                    for u, v in [(sin(a)*r*.73, cos(a)*r)]], dye, bone, depth)


def underlayer(a):
    # Soft high-neck base layer. The tucked waist flares into the hip yoke.
    a.cut('Base • high neck', [
        (762, 139, 83, 0, -3), (803, 120, 81, 0, -1), (825, 105, 76, 0, 0),
        (851, 102, 78, 0, 2), (863, 94, 76, 0, 2), (881, 97, 78, 0, 2),
        (951, 105, 87, 0, 1), (1028, 124, 97, 0, 2), (1095, 137, 91, 0, 4),
        (1140, 141, 78, 0, 0), (1183, 93, 58, 0, 0), (1185, 60, 53, 0, 0),
        (1205, 53, 46, 0, 0), (1217, 48, 40, 0, 0)
    ], lambda i, t: DENIM if cos(t) > .97 and i < 11 else NAVY if i > 6 else INK, torso)
    # Extend past the jaw after grading and let the top follow head tilts.
    a.cut('Neck • fur', [(1194, 62, 51, 0, 0), (1225, 66, 56, 0, 0),
                          (1263, 67, 61, 0, -2), (1295, 65, 58, 0, 0),
                          (1328, 70, 64, 0, 5), (1363, 78, 68, 0, 8),
                          (1385, 70, 66, 0, 11)],
          MILK, lambda x,y,z: joint('neck','head',(y-1220)/88), n=20, shape=1)

def jacket(a):
    underlayer(a)
    # Seam layout from the open lapel to center back. The bottom edge is cut
    # diagonally towards a split at the tail, so it clears the legs in motion.
    pattern = [
        # y, girth radii, front opening, front/back balance, hem shaping
        (717, 194, 170, 105, -8, 1), (724, 193, 168, 104, -8, 1),
        (741, 182, 161, 93, -7, .78), (775, 157, 134, 81, -4, .28),
        (819, 131, 115, 70, -4, 0), (871, 109, 99, 55, 0, 0),
        (932, 114, 103, 47, 3, 0), (991, 129, 111, 42, 2, 0),
        (1058, 147, 118, 38, 2, 0), (1100, 151, 110, 37, 0, 0),
        (1140, 162, 99, 48, 0, 0), (1175, 142, 85, 45, -2, 0),
        (1204, 77, 60, 38, -2, 0)
    ]
    def drafted(i, t, side, allowance=0):
        y, w, d, g, dz, hem = pattern[i]
        start = asin(g / w)
        angle = mix(start, pi, t)
        # Shallow pressed folds at the side/back seams and a raised front dart.
        fold = (2 + 5 * hem) * (sin(9*angle + i*.36) + .45*cos(17*angle)) * sin(pi*t)
        edge = 49 * exp(-t*6) - 18 * sin(pi*t)**2 + 44 * smooth((t-.66)/.34)
        y += edge * hem + min(0, 1.5-i) * 1.4 * sin(5*t) * hem
        y -= 29 * sin(pi*t) ** 2 if i == 6 else 0
        if i in (10, 11):
            y += 8 * cos(2*angle) - 5 * sin(pi*t)
        # The stand collar turns inward under the scarf at the nape.
        if i >= 10:
            d -= (8 if i == 10 else 22) * max(0,-cos(angle))**2
        return (side * (w + fold + allowance)*sin(angle), y, dz+(d+fold+allowance)*cos(angle))
    cuts = (0, .009, .038, .094, .16, .23, .34, .45, .55, .67, .79, .89, 1)
    perimeter = [(1, t) for t in cuts] + [(-1, t) for t in cuts[-2::-1]]
    rings, colors = [], []
    for i in range(len(pattern)):
        row = []
        for lining in (False, True):
            for side, t in (reversed(perimeter) if lining else perimeter):
                row.append(drafted(i, t, side, -6 if lining else 0))
                if i >= 11 and t >= .79:
                    # The inside collar facing shares the scarf's dark lining.
                    color = EMBER
                elif lining:
                    color = INK if t < .15 else NAVY
                elif t < .01:
                    color = INK
                elif i == 0:
                    color = GOLD
                elif i < 6:
                    color = NAVY if i > 1 else DENIM
                elif .23 <= t <= .55 or i == 6:
                    color = DENIM if i < 9 else PEARL
                else:
                    color = MILK if i < 10 else SNOW
                colors.append(color)
        rings.append(row)
    # Close the two cut edges with paired quads rather than capping across the
    # opening of the coat. Rows form the solid, thin fabric all the way round.
    n = len(perimeter)
    vertices = [a.fit(*p) for row in rings for p in row]
    faces = []
    for i in range(len(pattern)-1):
        for j in range(2*n):
            k = i * 2*n + j
            l = i * 2*n + (j+1) % (2*n)
            faces.append((k, l, l+2*n, k+2*n))
    for j in range(n-1):
        faces.append((2*n-1-j, 2*n-2-j, j+1, j))
        base = len(vertices)-2*n
        faces.append((base+j, base+j+1, len(vertices)-2-j, len(vertices)-1-j))
    out_pts = [tuple(c*.001 for c in p) for p in vertices]
    a.out.add('Jacket • flared cutaway shell', out_pts, faces, colors,
              [coat(*p) for p in vertices], subdiv=1)
    for side in (-1, 1):
        for start, end, col in ((0, .007, GOLD), (.007, .022, INK)):
            a.tape('Zipper • brushed edge',
                   [(drafted(i, start, side, 4), drafted(i, end, side, 4))
                    for i in range(10)], col, coat, 4)
        # Inset waist pockets, orange pull and sloping seam on the white chest.
        def front(x, y, z):
            return (x * side, y, z)
        a.tape('Pocket • welt', [
            (front(65, 829, 99), front(72, 820, 96)),
            (front(83, 861, 75), front(91, 858, 68)),
            (front(102, 905, 45), front(107, 900, 36))], INK, torso, 4)
        a.badge('Pocket • tab', [front(68, 829, 104), front(78, 837, 101),
                                front(77, 805, 106), front(66, 803, 109)], MANGO, torso, 5)
        a.tape('Facing • collar dart', [
            (front(48, 1074, 113), front(53, 1064, 113)),
            (front(85, 1110, 93), front(92, 1102, 91)),
            (front(104,1131,78), front(111,1125,74)),
            (front(119, 1153, 58), front(128, 1147, 52))], NAVY, torso, 6)
        a.tape('Facing • accent', [
            (front(60, 1075, 110), front(62, 1071, 110)),
            (front(82, 1099, 98), front(85, 1095, 97))], ICE, torso, 6)
    # Woven emblem on the wearer's left breast.
    a.badge('Embroidered shield', [(59, 1041, 112), (98, 1036, 91),
                                    (95, 994, 83), (78, 982, 95), (61, 995, 106)], NAVY, torso, 9)
    a.compass(78, 1013, 106, 16, torso, GOLD, (-.55,.1),6)
    a.tape('Base • exposed zip', [((-2,y,z),(2,y,z)) for y,z in
        [(817, 83), (890, 81), (958, 91), (1030, 100), (1086, 98), (1140, 85)]], SLATE, torso)

def shoulder_strap(a):
    # The strap passes underneath the hood, comes out on the lower back,
    # then turns around the flank. Its normal rotates along that entire arc.
    # Each section describes center and the radial direction of the cloth.
    path = [
        (-115,1175,20,-.1,.2),(-117,1186,-14,-.2,-.18),
        (-112,1164,-61,-.65,-.7),(-96,1121,-84,-.6,-.8),
        (-68,1077,-104,-.41,-.91),(-33,1026,-114,-.2,-.98),
        (-8,985,-113,-.04,-1),(15,954,-108,.13,-.99),
        (39,925,-100,.31,-.95),(62,903,-89,.51,-.86),
        (85,882,-73,.71,-.7),(106,858,-53,.88,-.48),
        (122,841,-31,.97,-.24),(133,825,-6,1,0),
        (140,811,21,.96,.22),(140,801,42,.89,.45),
        (135,794,63,.76,.65),(117,791,84,.65,.75),(106,791,111,.47,.88)
    ]
    sections = []
    for i,(x,y,z,nx,nz) in enumerate(path):
        before,after = path[max(0,i-1)],path[min(i+1,len(path)-1)]
        dx,dy,dz = (after[k]-before[k] for k in range(3))
        ny = 1 if i < 2 else 0
        normal = (nx,ny,nz)
        width = (dy*nz-dz*ny, dz*nx-dx*nz, dx*ny-dy*nx)
        sections.append(((x,y,z),tuple(c/hypot(*width) for c in width),normal))
    for lo,hi,depth,col in [(-17,17,1,INK),(-14,14,2,DENIM),(-12,-9,3,GOLD)]:
        rows = []
        for center, across, normal in sections:
            rows.append([tuple(p+u*w+v*d for p,w,d in zip(center,across,normal))
                         for u,v in [(lo,depth),(hi,depth),(hi,-4),(lo,-4)]])
        a.sew('Courier • return strap',rows,col,torso,subdiv=0,smooth=False)


def gear(a):
    # The hood is bunched behind the neck and falls between the shoulder blades.
    a.cut('Hood • gathered folds', [
        (982, 12, 11, 0, -117), (1018, 69, 30, 0, -120), (1090, 121, 45, 0, -112),
        (1124, 131, 60, 0, -92), (1143, 147, 85, 0, -78), (1161, 144, 92, 0, -71),
        (1175, 141, 95, 0, -64), (1188, 126, 95, 0, -59), (1199, 104, 73, 0, -59),
        (1190, 96, 49, 0, -64)
    ], [DENIM, NAVY, NAVY, DENIM, MILK, PEARL, MILK, SNOW, GOLD, EMBER], torso, n=12,
        bias=lambda i,t: (9*sin(3*t+i*.5)-(4 if i>=7 else 12)*max(0,-cos(t))**3, 1, 4*sin(4*t+i)))
    # Rear embroidery follows the crease in the folded hood.
    for side in (-1,1):
        a.tape('Hood • piping',[
            ((0,1020,-153),(0,1025,-154)),
            ((15*side,1030,-153),(15*side,1035,-154)),
            ((31*side,1040,-153),(31*side,1046,-154)),
            ((45*side,1056,-151),(45*side,1062,-152)),
            ((59*side,1073,-149),(59*side,1078,-150)),
            ((73*side,1087,-146),(73*side,1093,-147)),
            ((86*side,1101,-141),(86*side,1107,-141))
        ],GOLD,torso,-5)
    a.compass(0,1072,-157,23,torso,GLINT,(0,.03),-5)
    # The rolled cowl crosses on one side, several folded creases follow the neck.
    def silk_fold(i,t):
        front = max(0,cos(t+.24))
        back = max(0,-cos(t))
        # Bring the rolled front edge up under the chin. A deeper return
        # keeps the neck inside the cowl as the head pitches or turns.
        if i < 7:
            drop = -(41 if i<4 else 19)*front**3 + 8*sin(2*t+.24*i)
        else:
            drop = (4.7*cos(t) + 1.7*sin(2*t+.24*i)) * min(1,(i-6)/2)
        crease = 4*sin(3*t+i*.28) + (19*max(0,cos(t+.52))**8 if i in (3,4,5) else 0)
        roll = smooth((i-4)/5)
        return (drop + 36*roll + 6*roll*sin(2*t+.85), 6*roll,
                crease + 6*roll - (8 if i<9 else 4)*back**2)
    def cowl_bind(x, y, z):
        # Only the lower fold rests on the shoulder. Let the rolled edge
        # stay around the neck when the arm swings up.
        anchored = smooth((y-1130)/76)
        if anchored >= 1:
            return {'neck': 1}
        weights = {k:v*(1-anchored) for k,v in torso(x,y,z).items()}
        weights['neck'] = weights.get('neck',0)+anchored
        return weights
    a.cut('Cowl • folded silk', [
        (1123, 74, 72, 0, 16), (1134, 109, 93, -2, 21),
        (1154, 125, 109, -4, 21), (1168, 129, 96, -5, 13),
        (1171, 115, 87, 1, 16), (1188, 133, 105, 2, 16),
        (1208, 128, 102, 1, 14), (1228, 100, 82, 2, 10),
        (1246, 109, 87, -3, 6), (1258, 94, 82, -1, 5),
        (1257, 78, 68, 0, 4), (1247, 55, 48, 0, 4)
    ], [EMBER, EMBER, MANGO, MANGO, EMBER, MANGO, GOLD, MANGO, GOLD, MANGO, MANGO, EMBER],
        cowl_bind, n=20, bias=silk_fold)
    # Weave the edge into the same control cage as the folded silk. Both
    # inherit the exact same smoothing and skinning around the scarf knot.
    edges = [((46,1173,70),(96,1167,50)), ((41,1141,91),(91,1138,78)),
             ((63,1114,126),(101,1112,106)), ((82,1084,115),(116,1077,101)),
             ((101,1057,108),(128,1070,94)), ((115,1040,102),(132,1066,93))]
    silk, dyes = [], []
    for left,right in edges:
        row = []
        for fraction,lift,dye in [(0,-3,GOLD),(.05,0,GLINT),(.12,1,GOLD),(.19,1,MANGO),
                                  (.58,3,MANGO),(.97,0,MANGO),(1,-5,EMBER),
                                  (.93,-10,EMBER),(.42,-11,EMBER),(.04,-9,GOLD)]:
            x,y,z = (mix(p,q,fraction) for p,q in zip(left,right))
            row.append((x,y,z+lift))
            dyes.append(dye)
        silk.append(row)
    a.sew('Scarf • satin edged fold',silk,dyes,torso)
    # A double-layer, slightly tilted belt around the actual waist.
    a.cut('Waist • leather', [(786,123,89,0,0),(790,127,94,0,0),(818,115,94,0,0),(824,109,90,0,0)],
          [DENIM, INK, NAVY, DENIM], 'hips', n=16, shape=.8, bias=lambda i,t: (5*sin(t),0,0))
    a.badge('Belt • buckle', [(-33, 817, 100), (24, 823, 100), (31, 814, 101),
                              (29, 789, 101), (-26, 785, 100), (-32, 792, 100)], GOLD, 'hips', 9)
    a.badge('Belt • clasp', [(-23, 812, 101), (18, 815, 101), (22, 796, 102), (-19, 793, 102)], INK, 'hips')
    a.compass(0,805,104,11,'hips',ICE)
    # Load strap arcs over the shoulder and connects to the field case.
    shoulder_strap(a)
    path = [(-115,1175,20),(-109,1163,73),(-100,1142,93),(-84,1119,110),(-58,1072,124),
            (-26,1027,123), (11,972,112),(39,929,104),(61,894,94),(83,845,91),(106,803,116)]
    def strap(lo, hi, zoff, dye):
        a.tape('Courier • woven belt', [((x+lo, y+.64*lo, z+zoff),(x+hi, y+.64*hi, z+zoff))
                                       for x,y,z in path], dye, torso, 2)
    strap(-15,15,0,INK)
    strap(-12,12,1,DENIM)
    strap(-11,-8,3,GOLD)
    a.badge('Courier • slider', [(-55,1048,131),(-15,1074,131),(1,1048,132),(-39,1021,132)],
            GOLD, torso, 9)
    a.badge('Courier • recess', [(-46,1047,132),(-18,1065,132),(-8,1048,133),(-36,1030,133)],
            NAVY, torso)
    a.tape('Courier • latch', [((-40,1040,134),(-38,1037,134)),((-13,1058,134),(-11,1055,134))], ICE, torso)
    a.cut('Field case • gusset', [
        (736, 21, 12, 106, 118),(741, 43, 26, 106, 116),(755, 55, 33, 106, 113),
        (804, 56, 33, 107, 110),(826, 48, 28, 108, 108),(834, 34, 23, 108, 106)
    ], [INK,NAVY,DENIM,NAVY,NAVY,INK], 'hips', n=12,shape=.75,
        bias=lambda i,t: (-11*sin(t),0,-15*sin(t)*cos(t)))
    a.badge('Field case • flap', [(63,827,148),(142,815,138),(151,791,135),
                                  (135,770,142),(78,779,152),(59,796,152)], DENIM,'hips',15)
    a.tape('Field case • flap binding', [
        ((61,797,154),(62,792,155)),((78,781,154),(78,776,154)),
        ((135,773,145),(136,768,145)),((149,793,138),(151,788,138))],GOLD,'hips',4)
    a.badge('Field case • lock',[(97,795,153),(117,792,151),(115,761,152),(95,764,154)],INK,'hips',9)
    a.tape('Field case • indicator', [((99,783,156),(99,779,156)),((113,781,154),(113,777,154))],ICE,'hips')


def arm(a, side, prefix):
    upper, lower, hand = (prefix+k for k in ('UpperArm','LowerArm','Hand'))
    def bind(x, y, z):
        u = x * side
        if u < 194:
            # A wide fan of weights crosses the shoulder rather than pinching
            # the sleeve into a single pivot. Anchor the broad underarm fold
            # to the ribcage and let its outer edge follow the humerus.
            underside = smooth((1116-y)/58)
            turns = smooth((u-91+underside*4)/(87+6*underside))
            follows = mix(clavicle(x,y,z), 1, smooth((u-110)/53))
            weights = {'upperChest':(1-follows)*(1-turns),
                       prefix+'Shoulder':follows*(1-turns), upper:turns}
            return {k:v for k,v in weights.items() if v>0}
        if u < 365:
            return joint(upper, lower, (u-214)/72)
        return joint(lower, hand, (u-444)/63)

    # Raglan sleeve. The crown follows the neck and slopes into the shorter
    # upper arm. The lower contour curves down into a deep, sewn-in gusset.
    armhole = [
        (32, 63,44,1119,0), (51, 72,52,1119,0), (75, 78,60,1114,0),
        (90, 77,63,1113,0), (102,74,63,1114,0), (115,68,62,1117,0),
        (127,62,61,1117,0), (139,57,59,1116,0), (151,53,57,1115,0),
        (166,50,55,1113,0), (181,48,52,1113,0), (197,48,51,1113,1),
        (205,48,51,1113,1), (212,48,51,1113,1), (217,47,50,1113,1),
        (221,45,48,1113,1), (222,37,39,1114,1)]
    def sleeve_color(i, t):
        if i in (12,13):
            return NAVY
        if i == 14:
            return GOLD
        if i > 14 or (i>=8 and sin(t)<-.55):
            return DENIM
        return PEARL if i < 2 or (3 <= i <= 8 and sin(t) < .08) else MILK
    def shoulder_cut(i,t):
        # A shallow diagonal only at the band keeps the shoulder line soft.
        return ((8 if i>=11 else 1.5)*sin(t+.4), .55*cos(5*t+i), .7*sin(3*t+i))
    a.cut('Sleeve • raglan', armhole, sleeve_color, bind, n=16, side=side,
          shape=1, bias=shoulder_cut)
    # The gauntlet, luminous band and wrist binding share seam loops.
    def gauntlet_crease(i, t):
        if i < 9:
            return (5*sin(t+i*.5),0,0)
        if i <= 17:
            return (10*sin(t+.6),0,0)
        return (3*sin(t+.4),0,0)
    def gauntlet_color(i, t):
        if i<10:
            return DENIM if sin(t)>.1 and i>6 else INK if i in (3,6,8) else NAVY
        return [INK,INK,INK,TEAL,ICE,ICE,TEAL, NAVY,DENIM,DENIM,INK,
                MANGO,GOLD,GOLD,INK,INK,DENIM,INK][i-10]
    a.cut('Sleeve • pleats and wrist bindings', [
        (186,34,37,1115,3),(219,41,43,1115,1),(230,40,42,1115,1),
        (237,38,41,1115,0),(244,40,43,1114,-2),(251,41,44,1114,-3),
        (260,37,40,1115,-4),(273,43,45,1115,0),(289,47,48,1116,1),
        (310,52,53,1118,1),(314,53,54,1118,0),(318,55,56,1117,0),
        (342,58,59,1117,0),(347,58,59,1117,0),(351,58,59,1117,0),
        (356,58,59,1116,0),(361,56,57,1115,0),(365,54,55,1115,0),
        (389,50,52,1115,0),(416,43,44,1115,0),(420,43,44,1115,0),
        (424,45,46,1115,0),(428,46,47,1115,0),(437,46,48,1115,0),
        (442,45,47,1115,0),(461,40,43,1115,0),(468,39,40,1115,0),
        (471,32,31,1115,0)
    ],gauntlet_color,bind,side=side,n=16,shape=1,bias=gauntlet_crease)
    def mirror(points):
        return [(x*side,y,z) for x,y,z in points]
    crest_color = GOLD if side > 0 else ICE
    a.badge('Sleeve • embroidered border', mirror([
        (158,1136,55),(184,1136,51),(197,1119,51),(184,1101,53),(158,1101,56)
    ]), crest_color, bind, 10)
    a.badge('Sleeve • crest', mirror([(161,1133,57),(182,1133,53),(193,1119,53),
                                     (182,1104,55),(161,1104,58)]), INK, bind,5)
    a.compass(175*side,1119,58,14,bind,crest_color,(-side*.12,-.04))
    # A continuous fur wrist gradually widens into a short, cupped paw. The
    # four round fingers arch over its rim, with the dewclaw on the inner side.
    def curl(x,y,z):
        angle = .51 * smooth((abs(x)-460)/121)
        h = y-1115
        return (x,1115+h*cos(angle)-z*sin(angle),z*cos(angle)+h*sin(angle))
    a.cut('Paw • palm', [
        (445,30,32,1115,0),(465,34,36,1116,0),(491,36,44,1118,1),
        (523,39,56,1116,1),(551,40,61,1113,-1),(574,37,58,1110,0),
        (591,28,49,1108,0),(602,14,31,1105,0)
    ],lambda i,t: PEARL if i<2 or sin(t)<-.8 else MILK if i<4 else SNOW,
          bind,n=14,side=side,shape=.91,fit=curl)
    for z,extent,bend in ((42,71,10),(14,88,12),(-14,85,12),(-42,69,7)):
        profile = []
        for f, r in ((0,15),(.21,21),(.46,23),(.74,21),(.93,14),(1,6)):
            profile.append((558+extent*f, r*1.24, r*.79, 1108-bend*f*f, z*(1+f*.09)))
        a.cut('Paw • fingertip',profile,
              lambda i,t: ICE if sin(t)<-.76 and 2<=i<=4 else PEARL if i<2 else SNOW,
              hand,side=side,n=10,shape=1,fit=curl)
    a.cut('Paw • thumb', [(491,11,14,1114,23),(507,19,20,1108,35),(526,21,22,1100,44),
                           (550,19,19,1094,46),(565,14,15,1091,44),(572,7,6,1090,42)],
          [PEARL,MILK,SNOW,SNOW,MILK,PEARL],hand,side=side,n=10,fit=curl)
    a.cut('Paw • pad',[(493,5,7,1086,0),(509,9,20,1084,0),(534,10,34,1078,1),
                        (555,9,27,1077,0),(565,5,10,1079,0)],ICE,hand,n=10,side=side,fit=curl)

def leg(a, side, prefix):
    thigh, knee, foot, toes = (prefix+k for k in ('UpperLeg','LowerLeg','Foot','Toes'))
    def bind(x, y, z):
        if y < 166:
            return joint(foot, knee, (y-63)/94)
        if y < 530:
            return joint(knee, thigh, (y-394)/122)
        return joint(thigh, 'hips', (y-707)/95)

    # The widest point of the thigh is below the hip. The knee projects forward,
    # then the contour sweeps back to the hock before the flared foot.
    # Weave the two knee welts into the fabric so both bands deform with
    # the patella. The front of the seam dips between the two side darts.
    def knee_fold(i,t):
        dip = (11-21*max(0,cos(t))**2) * smooth((i-5)/3)*smooth((17-i)/3)
        phase = i if i<8 else 8 if i<15 else i-7
        return (dip+3*sin(2*t+phase*.54), 1.6*sin(3*t+phase*.48),1.7*cos(3*t+phase*.8))
    def trousers(i,t):
        if i<7:
            return DENIM if cos(t)>.1 else NAVY
        if 8<=i<=14 and cos(t)>.45:
            return [INK,PEARL,PEARL,INK,DENIM,DENIM,NAVY][i-8]
        if sin(t)*side > .78:
            return SLATE if i<17 else DENIM
        return INK if i==7 or cos(t)<-.7 else NAVY
    a.cut('Trousers • curved hock', [
        (146,59,62,96*side,-21),(178,60,67,91*side,-25),(207,60,68,89*side,-30),
        (242,59,68,89*side,-30),(294,64,72,91*side,-26),(333,66,73,93*side,-17),
        (374,65,71,96*side,-3),(413,67,73,99*side,11),
        (436,71,76,103*side,19),(439,72,77,103*side,20),(442,73,78,104*side,21),
        (445,74,79,104*side,22),(451,75,80,105*side,23),(461,77,82,106*side,24),
        (465,78,83,106*side,24),(489,85,90,108*side,24),
        (521,94,100,111*side,22),(561,98,108,111*side,16),(604,100,111,106*side,8),
        (655,95,111,95*side,-2),(701,87,103,85*side,-6),(745,82,95,77*side,-7),
        (774,71,89,74*side,-6),(789,56,74,72*side,-6)
    ],trousers,bind,n=20,shape=1.04,bias=knee_fold)
    def mirror(points):
        return [(x*side,y,z) for x,y,z in points]
    if side == -1:
        a.cut('Thigh • gear sling', [
            (541,94,104,-112,19),(546,106,117,-112,19),
            (573,107,120,-110,14),(579,97,108,-109,13)],
            [DENIM,INK,INK,SLATE],thigh,n=12,shape=1,bias=lambda i,t:(11*sin(t),0,0))
        a.badge('Thigh • catch',mirror([(106,576,136),(143,571,131),(143,541,133),(106,544,138)]),GOLD,thigh,8)
        a.badge('Thigh • inset',mirror([(113,570,138),(136,567,134),(136,547,135),(113,549,139)]),INK,thigh)
    # A boot last with an inset arch, curved rocker sole and a broad, rounded
    # toe box. Digit valleys are sculpted into the vamp rather than attached.
    def boot(x,y,z):
        if y > 88:
            return bind(x,y,z)
        return joint(foot,toes,(z-76)/78)
    def last(i,t):
        arch = 7 * exp(-((cos(t)+.35)/.34)**2)
        return (arch + 5*cos(t)**4 if i<4 else 8*cos(t)**2, 13*cos(t)-arch*.65, 0)
    a.cut('Boot • curved tread', [
        (0,68,114,104*side,50),(1,78,124,104*side,50),(6,87,130,104*side,50),
        (14,91,135,104*side,50),(19,92,136,104*side,50),(24,93,136,104*side,50),
        (32,93,135,104*side,50),(39,90,131,104*side,50)
    ],[INK,INK,NAVY,INK,GOLD,MILK,PEARL,NAVY],boot,n=16,shape=.87,bias=last)
    def toe_profile(i,t):
        footbed = smooth((8-i)/4)
        groove = (1+cos(12*t)) * .5 * max(0,cos(t))**2
        roll = (3*sin(t*2+1)+7*max(0,cos(t)) - 8*groove) * footbed
        turn = (13*cos(t)-4*groove) * footbed
        return (roll,turn,-14*groove*footbed)
    a.cut('Boot • sculpted paw last', [
        (27,78,120,104*side,50),(35,90,133,104*side,50),(43,94,138,104*side,51),
        (62,94,138,103*side,51),(80,92,131,103*side,48),(98,84,117,102*side,38),
        (110,75,98,101*side,20),(121,68,87,100*side,3),(138,64,77,98*side,-6),
        (159,60,72,95*side,-18),(181,59,68,91*side,-24),(197,57,65,90*side,-25)
    ],lambda i,t: (PEARL if cos(t*12)>.9 else SNOW if i in (3,4) else MILK if i == 5 else PEARL) if i < 6 and cos(t)>.15
           else NAVY if cos(t)<.3 or i<7 else DENIM,
      boot,n=24,shape=.95,bias=toe_profile)
    a.cut('Boot • flexible cuff', [
        (146,61,72,96*side,-14),(152,68,78,96*side,-14),
        (163,69,79,95*side,-18),(169,68,76,94*side,-18),
        (187,67,76,91*side,-24),(196,66,76,90*side,-27),(199,61,69,90*side,-27)
    ],[INK,INK,GOLD,MANGO,NAVY,DENIM,INK],bind,n=12,shape=.94,
      bias=lambda i,t:(8*sin(t)*side+4*cos(t),0,0))
    # A continuous curved tongue is inset between the toe guard and ankle.
    a.tape('Boot • tongue',[
        ((68*side,170,57),(124*side,170,57)),
        ((69*side,150,65),(129*side,150,65)),
        ((70*side,134,78),(130*side,134,78)),
        ((70*side,123,91),(130*side,123,91)),
        ((76*side,113,113),(128*side,113,113)),
        ((76*side,105,136),(128*side,105,136))
    ],NAVY,bind,10,1)
    a.compass(97*side,150,70,15,bind,GOLD,(0,-.58),6)
    a.compass(97*side,150,71,9,bind,ICE,(0,-.58))
    for sign in (-1,1):
        x=29*sign
        a.tape('Boot • laces',[
            (((101+x)*side,105,138),((101+x)*side,111,119)),
            ((101*side,116,109+sign*2),(101*side,122,96+sign*2)),
            (((101-x)*side,128,82),((101-x)*side,134,75))
        ],GOLD if sign == 1 else MANGO,bind,7)


def build(out):
    a = Atelier(out)
    a.cut('Hip • saddle yoke', [(686,57,54,0,-11),(705,126,81,0,-9),
          (750,151,94,0,-7),(792,142,87,0,-2),(807,128,81,0,1)],NAVY,'hips',n=14)
    fitted = Atelier(out, fit_bodice)
    jacket(fitted)
    gear(fitted)
    for side, prefix in ((1,'left'),(-1,'right')):
        arm(a,side,prefix)
        leg(a,side,prefix)
