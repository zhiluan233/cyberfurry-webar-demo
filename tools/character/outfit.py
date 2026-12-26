"""Tailored outfit for the white fox. Drafting units are mm, in the rig's rest pose."""
from math import pi, sin, cos, asin, copysign, exp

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


def torso(x, y, z):
    if y < 880:
        return joint('hips', 'spine', (y - 786) / 94)
    if y < 1015:
        return joint('spine', 'chest', (y - 894) / 121)
    if y < 1168:
        return joint('chest', 'upperChest', (y - 1035) / 98)
    return joint('upperChest', 'neck', (y - 1172) / 74)


def power(x, p):
    return copysign(abs(x) ** p, x)


class Atelier:
    """Sew closed sections with consistent topology, then bind the control cage."""
    def __init__(self, out):
        self.out = out

    def sew(self, name, rings, dyes, bind, subdiv=1, smooth=True):
        cols = len(rings[0])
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
        for scale, depth in ((.97, -thickness), (1, -.65), (.92, 0)):
            cuts.append([(mix(center[0], x, scale), mix(center[1], y, scale), z+depth)
                         for x, y, z in points])
        self.sew(name, cuts, dye, bone, subdiv=0, smooth=False)

    def compass(self, cx, cy, cz, length, bone, dye):
        self.badge('North star stitching',
                   [(cx+sin(a)*r*.73, cy+cos(a)*r, cz) for j in range(8)
                    for a, r in [(j*pi/4, length * (.37 if j % 2 else 1))]], dye, bone)


def jacket(a):
    # Soft high-neck base layer. The tucked waist flares into the hip yoke.
    a.cut('Base • high neck', [
        (762, 139, 83, 0, -3), (803, 120, 81, 0, -1), (825, 105, 76, 0, 0),
        (851, 102, 78, 0, 2), (863, 94, 76, 0, 2), (881, 97, 78, 0, 2),
        (951, 105, 87, 0, 1), (1028, 124, 97, 0, 2), (1095, 137, 91, 0, 4),
        (1140, 141, 78, 0, 0), (1183, 93, 58, 0, 0), (1185, 60, 53, 0, 0),
        (1205, 53, 46, 0, 0), (1217, 48, 40, 0, 0)
    ], lambda i, t: DENIM if cos(t) > .97 and i < 11 else NAVY if i > 6 else INK, torso)
    a.cut('Neck • fur', [(1205, 53, 48, 0, 0), (1252, 55, 51, 0, -2),
                           (1284, 66, 57, 0, -5)], MILK, 'neck', n=10)
    # Seam layout from the open lapel to center back. The bottom edge is cut
    # diagonally towards a split at the tail, so it clears the legs in motion.
    pattern = [
        # y, girth radii, front opening, front/back balance, hem shaping
        (710, 177, 167, 105, -8, 1), (718, 177, 166, 104, -8, 1),
        (739, 165, 160, 93, -7, .78), (775, 157, 134, 81, -4, .28),
        (819, 131, 115, 70, -4, 0), (871, 109, 99, 55, 0, 0),
        (932, 114, 103, 47, 3, 0), (991, 129, 111, 42, 2, 0),
        (1058, 147, 118, 38, 2, 0), (1100, 151, 110, 37, 0, 0),
        (1140, 162, 99, 48, 0, 0), (1175, 142, 85, 45, -2, 0),
        (1210, 77, 64, 38, -3, 0)
    ]
    def drafted(i, t, side, allowance=0):
        y, w, d, g, dz, hem = pattern[i]
        start = asin(g / w)
        angle = mix(start, pi, t)
        # Shallow pressed folds at the side/back seams and a raised front dart.
        fold = (2 + 5 * hem) * (sin(9*angle + i*.36) + .45*cos(17*angle)) * sin(pi*t)
        edge = 58 * exp(-t*6) - 25 * sin(pi*t)**2 + 44 * smooth((t-.66)/.34)
        y += edge * hem + min(0, 1.5-i) * 1.4 * sin(5*t) * hem
        y -= 29 * sin(pi*t) ** 2 if i == 6 else 0
        if i in (10, 11):
            y += 8 * cos(2*angle) - 5 * sin(pi*t)
        return (side * (w + fold + allowance)*sin(angle), y, dz+(d+fold+allowance)*cos(angle))
    cuts = (0, .009, .038, .094, .16, .23, .34, .45, .55, .67, .79, .89, 1)
    perimeter = [(1, t) for t in cuts] + [(-1, t) for t in cuts[-2::-1]]
    rings, colors = [], []
    for i in range(len(pattern)):
        row = []
        for lining in (False, True):
            for side, t in (reversed(perimeter) if lining else perimeter):
                row.append(drafted(i, t, side, -6 if lining else 0))
                if lining:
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
    vertices = [p for row in rings for p in row]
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
              [torso(*p) for p in vertices], subdiv=1)
    for side in (-1, 1):
        for start, end, col in ((0, .007, GOLD), (.007, .022, INK)):
            a.tape('Zipper • brushed edge',
                   [(drafted(i, start, side, 4), drafted(i, end, side, 4))
                    for i in range(10)], col, torso, 3)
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
            (front(48, 1074, 118), front(53, 1064, 117)),
            (front(85, 1110, 96), front(92, 1102, 92)),
            (front(119, 1153, 72), front(128, 1147, 67))], NAVY, torso, 4)
        a.tape('Facing • accent', [
            (front(60, 1075, 118), front(62, 1071, 118)),
            (front(82, 1099, 101), front(85, 1095, 100))], ICE, torso)
    # Woven emblem on the wearer's left breast.
    a.badge('Embroidered shield', [(59, 1041, 114), (98, 1036, 92),
                                    (95, 994, 91), (78, 982, 104), (61, 995, 111)], NAVY, torso, 8)
    a.compass(78, 1013, 113, 18, torso, GOLD)
    a.tape('Base • exposed zip', [((-2,y,z),(2,y,z)) for y,z in
        [(817, 83), (890, 81), (958, 91), (1030, 100), (1086, 98), (1140, 85)]], SLATE, torso)

def gear(a):
    # The hood is bunched behind the neck and falls between the shoulder blades.
    a.cut('Hood • gathered folds', [
        (974, 27, 17, 0, -109), (1011, 81, 28, 0, -120), (1090, 120, 45, 0, -112),
        (1124, 131, 69, 0, -96), (1143, 147, 85, 0, -78), (1161, 144, 92, 0, -71),
        (1175, 141, 95, 0, -64), (1192, 126, 95, 0, -59), (1208, 104, 73, 0, -59),
        (1193, 96, 49, 0, -64)
    ], [DENIM, NAVY, NAVY, DENIM, MILK, PEARL, MILK, SNOW, GOLD, EMBER], torso, n=12,
        bias=lambda i,t: (9*sin(3*t+i*.5), 1, 5*sin(4*t+i)))
    # The rolled cowl crosses on one side, several folded creases follow the neck.
    a.cut('Cowl • folded silk', [
        (1123, 74, 72, 0, 16), (1134, 109, 93, -2, 21),
        (1154, 125, 104, -4, 17), (1168, 129, 94, -5, 12),
        (1171, 115, 83, 1, 13), (1188, 133, 91, 2, 11),
        (1208, 123, 90, 1, 7), (1220, 101, 79, 2, 9),
        (1236, 101, 81, -3, 6), (1246, 85, 76, -1, 5), (1239, 55, 48, 0, 4)
    ], [EMBER, EMBER, MANGO, MANGO, EMBER, MANGO, GOLD, MANGO, GOLD, MANGO, EMBER],
        torso, n=16, bias=lambda i,t: (
            -(41 if i<4 else 19 if i<7 else 4)*max(0,cos(t+.24))**3
            + 8*sin(2*t+.24*i), 0, 4*sin(3*t+i*.28)))
    # A pointed folded end, separated from the chest and edged with lighter silk.
    edges = [((46,1188,102),(96,1174,74)), ((38,1150,120),(91,1140,98)),
             ((65,1114,119),(104,1112,106)), ((87,1084,115),(123,1077,101)),
             ((113,1057,108),(139,1070,94)), ((126,1040,102),(141,1069,93))]
    a.tape('Scarf • folded end', edges, MANGO, torso, 12, 1)
    a.tape('Scarf • satin edge', [((x,y,z+1),(x+4,y+1,z)) for (x,y,z), _ in edges], GOLD, torso, 3)
    # A double-layer, slightly tilted belt around the actual waist.
    a.cut('Waist • leather', [(786,123,89,0,0),(790,127,94,0,0),(818,115,94,0,0),(824,109,90,0,0)],
          [DENIM, INK, NAVY, DENIM], 'hips', n=16, shape=.8, bias=lambda i,t: (5*sin(t),0,0))
    a.badge('Belt • buckle', [(-33, 817, 100), (24, 823, 100), (31, 814, 101),
                              (29, 789, 101), (-26, 785, 100), (-32, 792, 100)], GOLD, 'hips', 9)
    a.badge('Belt • clasp', [(-23, 812, 101), (18, 815, 101), (22, 796, 102), (-19, 793, 102)], INK, 'hips')
    a.compass(0,805,104,11,'hips',ICE)
    # Load strap arcs over the shoulder and connects to the field case.
    path = [(-115,1175,20),(-109,1163,73),(-100,1142,93),(-84,1119,110),(-58,1072,124),
            (-26,1027,123), (11,972,112),(39,929,106),(61,894,100),(83,845,106),(106,803,126)]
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
        if u < 143:
            return joint('upperChest', prefix+'Shoulder', (u-77)/66)
        if u < 227:
            return joint(prefix+'Shoulder', upper, (u-143)/84)
        if u < 555:
            return joint(upper, lower, (u-400)/90)
        return joint(lower, hand, (u-624)/64)

    # The cap is cut on the bias, sloping from the neck to the relaxed arm.
    # Ribbing follows the sweep of the deltoid instead of a level cylinder.
    armhole = [
        (101,42,48,1176,1),(125,44,54,1164,0),(153,45,61,1151,0),
        (184,49,65,1143,0),(214,53,64,1143,0),(265,53,58,1146,1),
        (307,50,57,1147,2),(333,51,57,1147,2),(340,51,57,1147,2),
        (348,49,56,1149,1),(352,45,52,1150,0),(353,37,44,1152,0)]
    def sleeve_color(i, t):
        if i in (7,8):
            return NAVY
        if i == 9:
            return GOLD
        if i > 9 or sin(t)<-.55:
            return DENIM
        return PEARL if i == 0 or (2 <= i <= 4 and sin(t) < .1) else MILK
    a.cut('Sleeve • raglan', armhole, sleeve_color,bind,n=12,side=side,shape=1,
          bias=lambda i,t: ((15 if i > 5 else 3)*sin(t+.4),cos(5*t+i),sin(3*t+i)))
    a.cut('Sleeve • elbow pleats', [
        (314,37,39,1153,3),(365,45,48,1152,2),(392,43,46,1152,1),
        (407,38,41,1152,0),(423,41,43,1151,-2),(441,42,43,1153,-3),
        (454,36,39,1152,-4),(468,43,45,1154,0),(482,46,48,1155,1),
        (504,55,53,1156,2),(537,61,59,1155,1),(566,57,55,1153,0),
        (599,50,49,1152,1),(631,42,41,1152,0),(655,39,38,1152,0)
    ], lambda i,t: DENIM if sin(t)>.1 and i > 6 else NAVY if i not in (3,6,8) else INK, bind,
          side=side,n=10,shape=1,bias=lambda i,t: (7*sin(t+i*.5),0,0))
    a.cut('Gauntlet • binding', [
        (501,54,53,1156,0),(515,62,60,1155,0),(535,65,64,1154,0),
        (543,65,64,1154,0),(552,62,62,1152,0),(562,57,57,1152,0)],
        [INK,INK,INK,ICE,TEAL,NAVY],bind,n=10,side=side,bias=lambda i,t: (14*sin(t+.6),0,0))
    a.cut('Gauntlet • wrist', [
        (601,48,46,1152,0),(611,51,50,1152,0),(618,51,49,1152,0),
        (625,49,48,1152,0),(642,45,44,1152,0),(651,42,40,1152,0)],
          [INK,MANGO,GOLD,INK,INK,DENIM],bind,n=10,side=side)
    def mirror(points):
        return [(x*side,y,z) for x,y,z in points]
    crest_color = GOLD if side > 0 else ICE
    a.badge('Sleeve • embroidered border', mirror([
        (245,1176,61),(293,1176,60),(310,1149,61),(292,1123,59),(244,1123,61)
    ]), crest_color, upper, 11)
    a.badge('Sleeve • crest', mirror([(249,1172,63),(290,1172,62),(304,1149,63),
                                     (289,1128,61),(249,1128,63)]), INK, upper,5)
    a.compass(275*side,1150,65,22,upper,crest_color)
    # A continuous fur wrist gradually widens into a short, cupped paw. The
    # four round fingers arch over its rim, with the dewclaw on the inner side.
    def curl(x,y,z):
        # A gradual quarter-turn at the wrist separates the digit contours in
        # the forward view without changing the rig or the grip for held props.
        angle = .62 * smooth((abs(x)-637)/100)
        h = y-1152
        return (x,1152+h*cos(angle)-z*sin(angle),z*cos(angle)+h*sin(angle))
    a.cut('Paw • palm', [
        (629,34,33,1152,0),(649,39,40,1153,0),(669,43,52,1155,1),
        (698,44,61,1152,1),(717,43,65,1149,-1),(736,37,61,1146,0),
        (749,28,51,1144,0),(758,13,31,1141,0)
    ],lambda i,t: PEARL if i<2 or sin(t)<-.8 else MILK if i<4 else SNOW,
          bind,n=12,side=side,shape=.91,fit=curl)
    for z,extent,bend in ((42,57,10),(14,68,12),(-14,65,10),(-42,53,6)):
        profile = []
        for f, r in ((0,15),(.21,21),(.46,23),(.74,21),(.93,14),(1,6)):
            profile.append((713+extent*f, r*1.32, r*.84, 1144-bend*f*f, z*(1+f*.12)))
        a.cut('Paw • fingertip',profile,
              lambda i,t: ICE if sin(t)<-.76 and 2<=i<=4 else PEARL if i<2 else SNOW,
              hand,side=side,n=8,shape=1,fit=curl)
    a.cut('Paw • thumb', [(661,12,13,1147,23),(680,19,21,1141,36),(703,21,21,1131,45),
                           (717,19,19,1128,48),(729,14,15,1128,49),(734,7,6,1128,49)],
          [PEARL,MILK,SNOW,SNOW,MILK,PEARL],hand,side=side,n=8,fit=curl)
    a.cut('Paw • pad',[(663,5,7,1119,0),(678,10,23,1116,0),(701,11,37,1109,1),
                        (713,10,29,1108,0),(719,6,10,1110,0)],ICE,hand,n=8,side=side,fit=curl)

def leg(a, side, prefix):
    thigh, knee, foot, toes = (prefix+k for k in ('UpperLeg','LowerLeg','Foot','Toes'))
    def bind(x, y, z):
        if y < 166:
            return joint(foot, knee, (y-63)/94)
        if y < 525:
            return joint(knee, thigh, (y-358)/112)
        return joint(thigh, 'hips', (y-707)/95)

    # The widest point of the thigh is below the hip. The knee projects forward,
    # then the contour sweeps back to the hock before the flared foot.
    def trousers(i,t):
        if i<7:
            return DENIM if cos(t)>.1 else NAVY
        if sin(t)*side > .78:
            return SLATE if i<12 else DENIM
        return INK if i in (6,7) or cos(t)<-.7 else NAVY
    a.cut('Trousers • curved hock', [
        (146,59,62,96*side,-21),(178,60,67,91*side,-25),(207,61,69,89*side,-32),
        (234,66,76,87*side,-33),(265,70,80,88*side,-30),(287,71,79,89*side,-22),
        (313,68,76,91*side,-5),(333,71,77,95*side,9),(355,78,81,102*side,19),
        (382,88,89,110*side,30),(415,95,97,116*side,35),(457,103,104,119*side,34),
        (507,106,111,116*side,29),(559,104,114,110*side,19),(604,99,114,102*side,9),
        (655,93,113,93*side,-2),(701,89,108,86*side,-9),(745,83,100,78*side,-9),
        (774,71,89,74*side,-6),(789,56,74,72*side,-6)
    ],trousers,bind,n=12,shape=1.04,bias=lambda i,t: (
        4*sin(2*t+i*.54), 1.7*sin(3*t+i*.48),1.7*cos(3*t+i*.8)))
    def mirror(points):
        return [(x*side,y,z) for x,y,z in points]
    # Curved piping turns under the kneecap. A narrow stripe carries the cyan
    # and warm white of the sleeve to the outside of each calf.
    def piping(y, h, dye):
        seam = [(45,14,101),(68,0,121),(106,-10,133),(145,-10,131),(186,2,108),(210,22,74)]
        a.tape('Knee • seam', [((x*side,y+dy,z),((x+2)*side,y+dy+h,z+3))
                               for x,dy,z in seam],dye,bind,6)
    piping(425, 12, DENIM)
    piping(412, 5, PEARL)
    if side == -1:
        a.cut('Thigh • gear sling', [
            (541,103,114,-112,22),(546,112,121,-112,22),
            (573,108,121,-107,17),(579,101,113,-106,15)],
            [DENIM,INK,INK,SLATE],thigh,n=14,shape=1,bias=lambda i,t:(11*sin(t),0,0))
        a.badge('Thigh • catch',mirror([(106,576,142),(143,571,137),(143,541,141),(106,544,146)]),GOLD,thigh,8)
        a.badge('Thigh • inset',mirror([(113,570,144),(136,567,140),(136,547,143),(113,549,147)]),INK,thigh)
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
        ((68*side,170,60),(124*side,170,60)),
        ((69*side,145,74),(129*side,145,74)),
        ((67*side,123,94),(133*side,123,94)),
        ((76*side,107,131),(128*side,107,131))
    ],NAVY,bind,10,1)
    a.compass(97*side,151,79,19,bind,GOLD)
    a.compass(97*side,151,80,11,bind,ICE)
    for sign in (-1,1):
        x=29*sign
        a.tape('Boot • laces',[
            (((101+x)*side,105,136),((101+x)*side,111,124)),
            ((101*side,116,117+sign*2),(101*side,122,109+sign*2)),
            (((101-x)*side,128,94),((101-x)*side,134,90))
        ],GOLD if sign == 1 else MANGO,bind,3)


def build(out):
    a = Atelier(out)
    a.cut('Hip • saddle yoke', [(686,57,54,0,-11),(705,126,81,0,-9),
          (750,151,94,0,-7),(792,142,87,0,-2),(807,128,81,0,1)],NAVY,'hips',n=14)
    jacket(a)
    gear(a)
    for side, prefix in ((1,'left'),(-1,'right')):
        arm(a,side,prefix)
        leg(a,side,prefix)
