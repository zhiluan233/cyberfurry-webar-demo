"""Snow fox portrait, authored in Blender rest coordinates (+Y up, +Z forward).

The face is a single cage. Each sculpted horizontal loop specifies the jaw
width, cheek projection, back of skull, and amount and width of the muzzle.
The expression drawings use the very same surface, including in profile.
"""
from math import pi, sin, cos, sqrt, exp, radians
from mathutils import Vector

SNOW, IVORY, PEARL, BLUE, DEEP = 0xFFFDF8, 0xFFF3E8, 0xD8E8FC, 0x78ABD6, 0x253C66
MIST, NIGHT, INK, GOLD, CYAN = 0xBACFEB, 0x182645, 0x111730, 0xFFB852, 0x6DF6FC

# y, semi-width, cheek, back, upper lip/bridge, half spread (mm)
PROFILE = [
    (1215,   2, 114,  111,  0, 26),
    (1217,  22, 126,   87,  3, 30),
    (1223,  46, 133,    9,  6, 32),
    (1231,  74, 136,  -42,  8, 36),
    (1241,  98, 140,  -70, 12, 40),
    (1251, 118, 141,  -89, 18, 42),
    (1260, 132, 141, -107, 29, 43),
    (1269, 143, 141, -120, 40, 40),
    (1278, 151, 140, -130, 42, 37),
    (1287, 157, 140, -136, 40, 34),
    (1297, 164, 140, -144, 35, 30),
    (1307, 169, 140, -153, 23, 26),
    (1319, 171, 141, -163,  9, 24),
    (1332, 171, 143, -170,  3, 23),
    (1344, 170, 145, -177,  1, 21),
    (1360, 169, 148, -182,  0, 22),
    (1375, 169, 150, -185,  0, 23),
    (1392, 170, 151, -188,  0, 24),
    (1414, 168, 148, -189,  0, 24),
    (1442, 165, 142, -186,  0, 24),
    (1478, 155, 125, -177,  0, 24),
    (1515, 127,  98, -149,  0, 24),
    (1543,  79,  57, -103,  0, 24),
    (1559,  32,  12,  -58,  0, 24),
    (1563,   1, -21,  -23,  0, 24),
]


def mix(a, b, t):
    t = min(1, max(0, t))
    return sum(round((a >> shift & 255) * (1-t) + (b >> shift & 255) * t) << shift
               for shift in [0, 8, 16])


def cheek_arc(x, depth, row):
    y, _, front, back, projection, spread = row
    socket = 23*exp(-((abs(x)-89)/62)**2-((y-1342)/52)**2)
    return ((front+back) + (front-back)*depth)*.5 + (projection*exp(-(x/spread)**2)-socket)*max(0,depth)


def surface(x, y):
    for a, b in zip(PROFILE, PROFILE[1:]):
        if y <= b[0]:
            t = max(0, (y-a[0]) / (b[0]-a[0]))
            row = [u*(1-t)+v*t for u,v in zip(a,b)]
            return cheek_arc(x, sqrt(max(0, 1-(x/row[1])**2)), row)
    raise ValueError("Facial drawing above the crown")


def grid(n, rows, wrap=True):
    return [(j*n+i, j*n+(i+1)%n, (j+1)*n+(i+1)%n, (j+1)*n+i)
            for j in range(rows-1) for i in range(n if wrap else n-1)]


def locks(out, name, path, shades, bone='head', detail=1, across=None):
    """Sweep hand-drawn, tapered sections along a lock, keeping its crest off centre."""
    verts, colors = [], []
    sections = [(1,0),(.83,.51),(.44,.84),(-.14,1),(-.64,.57),(-.93,.23),
                (-1,0),(-.83,-.50),(-.45,-.85),(.05,-1),(.54,-.72),(.84,-.46)]
    n = len(sections)
    for i, (x,y,z,w,d) in enumerate(path):
        left, right = path[max(0,i-1)], path[min(len(path)-1,i+1)]
        tangent = Vector(right[:3]) - Vector(left[:3])
        width = Vector(across or (-tangent.y,tangent.x,0)).normalized()
        depth = Vector((0,0,1))
        if across or bone == 'tail':
            # Keep the section perpendicular to the spine through deep bends.
            depth = width.cross(tangent).normalized()
            width = tangent.cross(depth).normalized()
        center = Vector((x,y,z))
        for j,(u,v) in enumerate(sections):
            verts.append(tuple(.001*(center+w*u*width+d*v*depth)))
            shade = shades[min(i, len(shades)-1)]
            colors.append(mix(shade, DEEP, .1*max(0, -v) + .14*(j in (0, 11))))
    faces = grid(n, len(path))
    faces.append(tuple(reversed(range(n))))
    faces.append(tuple(range(len(verts)-n, len(verts))))
    out.add(name, verts, faces, colors, bone, subdiv=detail)


def cheeks(out):
    # Extra loops support the crests of the cheek fur. Sculpt the tufts into
    # the same continuous skin as the muzzle, including the reverse side.
    n = 96
    skin, paint, rows = [], [], []
    for row, following in zip(PROFILE, PROFILE[1:]):
        steps = 3 if 1287 <= row[0] < 1344 else 1
        for j in range(steps):
            rows.append([a+(b-a)*j/steps for a,b in zip(row,following)])
    rows.append(PROFILE[-1])
    for row in rows:
        y,w = row[:2]
        for i in range(n):
            a = i * 2*pi/n
            x = w*sin(a)
            z = cheek_arc(x,cos(a),row)
            crest = 0
            if abs(z) < 57 and abs(x) > 135:
                # Keep the socket and cheek markings on the smooth front.
                rake = y + .19*z
                falloff = (1-(z/57)**2)**3
                for peak, reach, spread in [(1290,13,4.3),(1307,21,5.3),(1332,20,5.5)]:
                    crest += reach*exp(-((rake-peak)/spread)**2)*falloff
                x += crest if x > 0 else -crest
            # Cold temples, a warm flush over the cheeks and a porcelain muzzle.
            mask = min(1, max(0, (abs(x)-136)*.008+(y-1388)*.012))
            blush = exp(-((abs(x)-104)/38)**2-((y-1299)/13)**2)*max(0,cos(a))
            c = mix(IVORY,SNOW,(y-1215)*.02)
            c = mix(c,0x819FCD,mask*.83)
            c = mix(c,0xFFAE9E,blush*.60)
            skin.append((x*.001,y*.001,z*.001))
            paint.append(mix(c,PEARL,crest*.022))
    faces = grid(n,len(rows))
    faces.extend([tuple(range(n)),tuple(range(len(skin)-n,len(skin)))])
    out.add('Cheeks and bridge',skin,faces,paint,'head',subdiv=1)

    # Rounded triangular nose leather above the projecting double lip.
    nose=[(1273,1,179,1,INK),(1277,6,182,5,INK),(1282,8,183,6,INK),
          (1284,15,183,7,INK),(1291,15,181,8,NIGHT),(1294,7,179,5,0x6586AB),
          (1294,1,178,1,0x90A7C0)]
    verts, c = [], []
    for y,w,z,d,shade in nose:
        for i in range(20):
            a = i*pi/10
            verts.append((w*sin(a)*.001,(y+1.3*sin(a)**2)*.001,(z+d*cos(a))*.001))
            c.append(shade)
    out.add('Nose',verts,grid(20,len(nose)),c,'head',subdiv=1)

    # All expressions follow the chin, including the tongue as it drops.
    def mouth(expression):
        v=[]
        for row in range(4):
            for i in range(33):
                t = (i-16)/16
                x = t*{'surprised':19, 'happy':53, 'aa':33}.get(expression,50)
                rounded = expression in ('aa','surprised')
                base = 1261 + 2*t*t if rounded else 1254 + 12*t**6 + 8*(1-abs(t))**2
                if expression=='happy':
                    base += 5*t*t
                if expression=='angry':
                    base -= 13*t*t
                gap = {'aa':24,'happy':17,'surprised':20}.get(expression,3.2)
                opening = 3 if rounded else 1.3
                y = base + (opening-(1-row/3)*gap)*(1-t*t)**.60
                v.append((x*.001,y*.001,(surface(x,y)+1.45)*.001))
        return v
    out.add('Smile',mouth(''),grid(33,4,False),[0x421B36]*33+[0xAD495F]*33+[0x301831]*66,'head',
            morphs={k:mouth(k) for k in ('aa','happy','angry','surprised')},unlit=True)
    seam = [(x*.001,y*.001,(surface(x,y)+1.55)*.001)
            for y in [1261,1266,1271,1278] for x in [-.98,.98]]
    out.add('Philtrum',seam,grid(2,4,False),0x4A273A,'head',unlit=True)
    # The tips follow the upper lip. Retract them for a rounded or tense mouth.
    for sign in (-1,1):
        def fang(expression):
            show = expression in ('', 'happy')
            base = 1254 + (3 if expression=='happy' else 0)
            line = [(28,0),(34,0),(29,-4),(33,-4),(31,-9),(31.5,-9)]
            return [(sign*x*.001,(base+h)*.001,(surface(x,base+h)+(1.8 if show else -2))*.001)
                    for x,h in line]
        out.add('Canine',fang(''),grid(2,3,False),[PEARL]*2+[SNOW]*4,'head',
                morphs={k:fang(k) for k in ('aa','happy','angry','surprised')},unlit=True)


def face_marks(out, side):
    # Draw an almond-shaped aperture. The iris is clipped to its upper lid,
    # with a separate moving brush stroke for a fully closed eye.
    cx, cy, half_width = 87, 1342, 44
    iris = cx - 5

    def at(u):
        return cx + half_width*u

    def upper(x):
        u = (x-cx)/half_width
        return 1333 + 20*u + 39*max(0,1-u*u)**.55*(1-.26*u)

    def lower(x):
        u = (x-cx)/half_width
        return 1333 + 20*u - 17*max(0,1-u*u)**.88*(1+.25*u)

    def sheet(name, points, faces, colors, height, motion='iris'):
        def map_to_skin(p, expression):
            x,y = p
            dx = x - cx
            # Compress the ink stack against the cheek in grazing views.
            lift = height * .48
            if motion == 'brow':
                if expression == 'surprised':
                    y += 9
                if expression == 'angry':
                    y += dx*.23 - 7
            elif motion:
                if expression in ('blink','happy'):
                    arc = (-13 if expression=='happy' else 7)*(dx/half_width)**2 + .17*dx
                    if motion=='lash':
                        y = cy - 5 + arc + (y-upper(min(x,at(.54))))*.54
                    else:
                        y = cy - 4 + arc + (y-cy)*.025
                        # The in-game reaction peaks at 85%. Tuck the eye film
                        # just under the skin before that point, leaving ink only.
                        lift = -lift * .29 - .6
                elif expression == 'surprised':
                    y += (y-cy)*.15
                elif expression == 'angry':
                    y += dx*.13 - max(0,y-cy)*.25
            return (x*side*.001, y*.001, (surface(x,y)+lift)*.001)
        targets = {e:[map_to_skin(p,e) for p in points] for e in ('blink','happy','surprised','angry')} if motion else None
        out.add(name,[map_to_skin(p,'') for p in points],faces,colors,'head',morphs=targets,unlit=True)

    def ink(name,points,shade,h,motion='iris'):
        v=[(x,y+w*width) for w in (-.5,.5) for x,y,width in points]
        sheet(name,v,grid(len(points),2,False),shade,h,motion)

    def jewel(name,x,y,rx,ry,colors,h):
        verts, paint, faces = [(x,y)], [colors[len(colors)//2]], []
        n, rings = (48,8) if ry>10 else (20,3)
        for j in range(1,rings+1):
            for i in range(n):
                angle, r = 2*pi*i/n, j/rings
                dx,dy = rx*r*cos(angle), ry*r*sin(angle)
                u=x+dx
                v=min(upper(u),max(lower(u),y+dy))
                verts.append((u,v))
                f=(.5+.5*dy/ry)*(len(colors)-1)
                k=int(f)
                paint.append(mix(colors[k],colors[min(k+1,len(colors)-1)],f-k))
                a,b = (j-1)*n+1+i,(j-1)*n+1+(i+1)%n
                faces.append((0,a,b) if j == 1 else (a-n,b-n,b,a))
        sheet(name,verts,faces,paint,h)

    xs = [at(-cos(i*pi/48)) for i in range(49)]
    whites = [0xA0CBDF,0xD9F4FF,0xEFFBFF,0xF4FAFF,0xE1F7FF,0xB9D8F2,0x87A9D5,0x6383AD,0x506999]
    sclera = [(x, lower(x)+(upper(x)-lower(x))*j/8) for j in range(9) for x in xs]
    sheet('Eye white',sclera,grid(49,9,False),[c for c in whites for _ in xs],1.9)
    jewel('Limbus',iris,cy,36,38,[0x204A6E,NIGHT,INK],3)
    jewel('Lagoon',iris,cy,31,35,[0x87FFF1,0x2ED9DE,0x2475B8,0x243E80,INK],4.2)
    jewel('Pupil',iris,cy,8.6,31,[0x10426F,0x101D4E,INK],5.2)
    jewel('Sun glint',iris-14,cy+13,5.9,6.2,[0xFFFFFF],6.3)
    jewel('Refracted light',iris+15,cy-15,3.4,3.1,[0xBCFFFF],6.4)
    jewel('Star',iris-13,cy-14,1.7,2.8,[0xFDF3B1],6.3)
    ink('Lower lid',[(x,lower(x),2.5+4.5*((x-xs[0])/88)**3) for x in xs],INK,6.8)
    lash = [(x,upper(x)+2,4+9*(i/33)**.7) for i,x in enumerate(xs[:33])]
    lash.extend([(116,1373.3,14),(126,1372,15),(137,1373,14),(147,1378,8),(155,1387,.1)])
    ink('Ink',lash,INK,7.7,'lash')
    # Triangular tear duct and flicks framing the upper and lower lashes.
    rim = [(111,1370),(121,1374),(122,1363),(145,1377),(125,1356),
           (140,1367),(121,1345),(136,1348),(116,1336),(134,1340),
           (109,1327),(116,1327),(92,1319),(95,1315)]
    sheet('Outer lid',rim,grid(2,7,False),INK,7.6)
    sheet('Lower flick',[(118,1331),(129,1351),(146,1344),(132,1340)],
          [(0,1,3),(3,1,2)],INK,7.8)
    sheet('Inner lid',[(41,1310),(46,1331),(53,1337),(51,1318),(63,1312)],
          [(0,1,3),(1,2,3),(0,3,4)],INK,7.6)
    ink('Brow',[(51,1388,1),(66,1393,4),(86,1399,5),(100,1401,4.3),
                (114,1400,2.8),(128,1396,.3)],0x38577D,3.6,'brow')
    for i in range(3):
        x=90+i*7
        ink('Flush',[(x,1292,1.4),(x+4,1298,2.2)],0xF7948D,2.4,None)
    for i in range(2):
        ink('Winter mark',[(134+i*3,1290+i*13,2.1),(140+i*3,1294+i*13,4),
            (147+i*2,1299+i*13,4.4),(154,1303+i*13,3)],0x5087BB,3.5,None)


def ears(out, s):
    # The helix rolls outwards and back. Its outer edge recedes in profile,
    # opening the warm bowl of the ear to the three-quarter camera.
    levels = [
        (1350,111,-41,36,42), (1422,138,-41,91,73),
        (1512,163,-62,90,78), (1582,194,-84,75,68),
        (1633,227,-104,36,37), (1657,249,-116,9,10), (1662,252,-118,.5,.5)]
    verts, colors = [], []
    for j,(y,x,z,w,d) in enumerate(levels):
        for i in range(28):
            a = i*pi/14
            k = min(i,28-i)
            inset = 1 if k>=3 else [.24,.36,.70][k]
            u = w*sin(a)
            root = 31*cos(a)**2-8 if j==1 else 0
            verts.append((s*(x+u)*.001,(y+root+.06*u)*.001,(z+d*cos(a)*inset-.23*u)*.001))
            c = [PEARL, MIST, BLUE, 0x5688B0, DEEP, NIGHT, NIGHT][j]
            if k <= 3 and 0 < j < 6:
                c = [DEEP,0x614878,0xD5818C,0xFFB093,0xDD837E,0x915378][j]
            elif k == 4:
                c = mix(c,SNOW,.42)
            elif k >= 8:
                # Frosted reverse with a dark outer rim and a tapered pale core.
                stripe = (1, 4, 4, 2, 0, 0, 0)[j]
                c = mix(c, PEARL, .62 if abs(15-i) < stripe else .06)
                c = mix(c, NIGHT, .32 if k <= 10 else .09)
            if j == 1 and k > 4:
                c = mix(c, PEARL, .8)
            colors.append(c)
    out.add('Pinna',verts,grid(28,len(levels)),colors,'head',subdiv=2)
    for i in range(3):
        x = 132+28*i
        locks(out,'Ear tuft',[
            (s*x,1448,-42,19,15),(s*(x+5),1483,-13-i*5,29,25),
            (s*(x+13),1523-i*9,-11-i*7,21,17),(s*(x+28),1544-i*15,-18-i*7,12,9),
            (s*(x+48-5*i),1581-22*i,-43-i*3,.3,.3)],
            [BLUE, MIST, PEARL, SNOW, PEARL],detail=2)
    if s==1:
        # Both bands turn all the way around the outside edge and sink
        # back into the ear, with a slim highlight on the polished bevel.
        for i in range(2):
            y = 1524 + i*23
            cuff = [
                (206,y+9,-31,6,4),(220,y+6,-14,8,6),(242,y-1,-26,9,6),
                (258,y-6,-58,9,6),(258,y-8,-94,9,6),(249,y-6,-119,9,6),
                (234,y-1,-140,9,6),(212,y+6,-147,8,6),(196,y+9,-124,6,4)]
            locks(out,'Ear cuff',[(x+i*4,h,z-i*6,w-i*2,d) for x,h,z,w,d in cuff],
                  [0xA65E35,GOLD,0xFFF9C2,GOLD,0xDB7733,GOLD,0xFFDC93,GOLD,0xAB602F],
                  detail=2,across=(0,1,0))


def hair(out):
    # Lay the lower layer against the neck. Each lock is drawn in a local
    # radial plane, so its wide side lies flat against the back of the skull.
    def strand(name, angle, path, shades):
        a = radians(angle)
        x, z = sin(a), -cos(a)
        locks(out, name, [(x*r-z*sweep,y,z*r+x*sweep,w,d) for r,y,sweep,w,d in path],
              shades, across=(-z,0,x))

    for angle, end, turn in [
        (-80,1321,-16),(-61,1282,3),(-48,1288,-22),(-28,1250,-26),(-10,1237,8),
        (12,1226,22),(30,1268,-13),(49,1258,28),(64,1289,3),(80,1324,16)
    ]:
        # The lower jaw widens on the sides. End hidden layers inside it
        # rather than piercing the cheek with the last few millimetres.
        tip = 115 if abs(angle) >= 60 or angle == -48 else 150
        strand('Nape', angle, [
            (65,1504,0,26,23),(128,1451,0,52,43),(152,1376,0,54,47),
            (144,end+66,-turn*.2,45,36),(137,end+31,turn*.2,24,20),
            ((137+tip)*.5,end+12,turn*.66,8,8),(tip,end,turn,.4,.4)
        ], [MIST,MIST,0xA9C6EB,0x8DBAE6,0x629BD4,0x456EAC,DEEP])

    # Sweep the crown from an off-centre part rather than a ring of roots.
    # The long centre locks turn into the nape, short ones flick out to the sides.
    for angle, end, turn, width, reach in [
        (-84,1345,-35,41,189),(-65,1370,-55,54,195),(-45,1311,-50,58,202),
        (-25,1358,-65,56,204),(-5,1285,-48,66,185),(18,1345,-57,62,192),
        (37,1299,49,57,200),(56,1347,54,52,208),(78,1365,45,53,193),
    ]:
        shades = [MIST,PEARL,SNOW,PEARL,MIST,0x9DBCE5,BLUE,0x5488BE]
        if angle == -45:
            shades = [MIST,PEARL,PEARL,MIST,BLUE,0x5397BC,DEEP,NIGHT]
        strand('Crown', angle, [
            (2,1547,20,21,15),(46,1563,18,34,29),(115,1530,12,width,39),
            (164,1464,1,width,39),(174,end+73,-turn*.17,width*.84,34),
            (174,end+35,turn*.2,width*.51,23),(reach-13,end+12,turn*.68,width*.21,10),
            (reach,end,turn,.4,.4)
        ], shades)

    for s in [-1,1]:
        for i,path in enumerate([
            [(75,1521,47,27,26),(129,1483,76,42,39),(163,1425,57,35,32),
             (173,1391,43,24,17),(212,1375,21,.3,.5)],
            [(76,1491,64,29,19),(142,1456,62,36,32),(159,1395,50,22,28),
             (166,1365,43,14,18),(159,1342,49,.4,.5)],
            [(28,1522,-12,25,12),(108,1493,34,31,30),(148,1442,46,35,37),
             (181,1412,47,18,17),(220,1410,20,.3,.4)],
        ]):
            locks(out,'Temple',[(s*x,y,z,w,d) for x,y,z,w,d in path],
                  [MIST,PEARL,SNOW,PEARL,BLUE] if i!=1 else [MIST,BLUE,MIST,PEARL,SNOW])

    # Each fringe silhouette has a distinct centre line and curl. A long
    # diagonal break near the eye balances the shorter swept-back locks.
    bangs = [
        [(35,1531,0,20,18),(-35,1556,61,48,39),(-97,1501,94,56,42),
         (-136,1461,85,36,28),(-184,1440,63,18,14),(-224,1446,40,.4,.5)],
        [(17,1519,-7,23,15),(80,1555,51,46,47),(127,1507,70,43,42),
         (154,1451,75,33,33),(177,1437,51,21,18),(208,1430,29,.5,.5)],
        [(10,1540,24,19,15),(-43,1544,93,39,41),(-93,1494,121,42,37),
         (-126,1439,116,32,27),(-158,1412,106,18,12),(-189,1404,80,.5,.6)],
        [(17,1546,34,14,23),(73,1545,90,45,45),(106,1501,109,48,40),
         (123,1449,119,39,27),(135,1417,111,15,12),(155,1401,96,.5,.5)],
        [(5,1542,21,18,19),(-24,1551,98,39,39),(-67,1487,146,41,33),
         (-88,1444,142,33,26),(-104,1417,135,18,17),(-136,1390,119,.4,.4)],
        [(27,1526,47,23,22),(49,1546,104,38,42),(64,1503,138,45,33),
         (76,1452,143,33,27),(94,1424,143,21,17),(117,1405,133,.5,.4)],
        [(29,1551,55,18,19),(7,1551,123,37,37),(-30,1508,151,45,30),
         (-44,1458,157,32,24),(-54,1429,159,14,12),(-75,1409,157,.3,.5)],
        [(12,1544,56,18,17),(38,1549,113,40,38),(42,1500,155,48,39),
         (20,1441,173,41,32),(-4,1395,176,22,18),(-12,1364,175,10,9),(-11,1346,171,.4,.5)],
        [(18,1539,80,10,16),(-8,1549,135,17,22),(-35,1512,176,19,15),
         (-52,1466,181,11,12),(-74,1432,172,.4,.5)],
    ]
    for j,path in enumerate(bangs):
        colors = [BLUE,PEARL,SNOW,SNOW,PEARL,MIST,BLUE]
        if j==2:
            colors=[NIGHT,DEEP,BLUE,0x5397BC,DEEP,NIGHT]
        if j==8:
            colors=[DEEP,BLUE,CYAN,0x36CDE0,BLUE]
        # The ends sweep away from the orbital rim, exposing the outer lashes.
        path = [(x, y+max(0,1505-y)*.28, z*.9, w, d) for x,y,z,w,d in path]
        locks(out,'Fringe',path,colors,detail=2)
    locks(out,'Flyaway',[(37,1550,14,18,18),(23,1614,32,16,12),
           (-30,1635,39,10,9),(-68,1612,43,6,5),(-83,1596,47,.5,.6)],
           [BLUE,PEARL,SNOW,PEARL,MIST],detail=2)


def tail(out):
    # The brush rests behind the pelvis, with a broad underside and a short
    # inward curl at the tip. The tail bone carries the lateral sweep in play.
    def brush(name, path, shades):
        locks(out,name,path,shades,'tail',2,across=(1,0,0))

    brush('Brush', [
        (0,770,-76,48,60),(0,754,-141,80,95),(0,695,-224,84,96),
        (0,644,-330,105,133),(0,653,-439,123,146),(0,716,-503,132,154),
        (0,810,-497,123,141),(0,896,-435,95,97),(0,997,-424,56,66),
        (0,1065,-450,22,25),(0,1105,-505,.5,.5)
    ], [NIGHT,DEEP,0x456795,BLUE,0x9DBCE5,PEARL,SNOW,SNOW,SNOW,SNOW,PEARL])
    for side in [-1,1]:
        brush('Tail fringe', [
            (side*54,708,-412,43,59),(side*74,781,-441,59,94),
            (side*64,835,-398,44,64),(side*35,903,-347,26,34),
            (side*24,978,-315,.5,.5)
        ], [BLUE,MIST,PEARL,SNOW,SNOW])
        brush('Tail fringe', [
            (side*46,629,-363,31,40),(side*73,652,-481,49,78),
            (side*63,719,-563,43,65),(side*56,778,-604,27,30),
            (side*30,829,-649,.5,.5)
        ], [BLUE,0xAEC9EB,PEARL,PEARL,SNOW])
    brush('Tail fringe', [
        (0,706,-503,67,52),(0,811,-544,76,81),(0,898,-554,61,59),
        (0,947,-520,32,33),(0,1007,-507,.4,.4)
    ], [MIST,PEARL,SNOW,SNOW,SNOW])


def build(out):
    cheeks(out)
    for side in [-1,1]:
        face_marks(out,side)
        ears(out,side)
    hair(out)
    tail(out)
