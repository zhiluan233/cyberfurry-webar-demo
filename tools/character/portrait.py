"""Snow fox portrait, authored in Blender rest coordinates (+Y up, +Z forward).

The face is a single cage. Each sculpted horizontal loop specifies the jaw
width, cheek projection, back of skull, and amount and width of the muzzle.
The expression drawings use the very same surface, including in profile.
"""
from math import pi, sin, cos, sqrt, exp

SNOW, IVORY, PEARL, BLUE, DEEP = 0xFFFDF8, 0xFFF3E8, 0xD8E8FC, 0x78ABD6, 0x253C66
MIST, NIGHT, INK, GOLD, CYAN = 0xBACFEB, 0x182645, 0x111730, 0xFFB852, 0x6DF6FC

# y, semi-width, cheek, back, upper lip/bridge, half spread (mm)
PROFILE = [
    (1245,   2,  77,   74,  0, 30),
    (1248,  29, 104,   14,  2, 37),
    (1254,  52, 119,  -22,  8, 39),
    (1263,  77, 132,  -53, 15, 46),
    (1272,  99, 139,  -73, 21, 47),
    (1282, 118, 142,  -92, 28, 49),
    (1294, 139, 144, -109, 34, 51),
    (1306, 155, 144, -123, 37, 48),
    (1314, 162, 144, -131, 35, 40),
    (1325, 168, 143, -139, 25, 33),
    (1337, 171, 143, -144, 14, 26),
    (1353, 171, 142, -148,  6, 24),
    (1373, 168, 141, -151,  2, 24),
    (1393, 164, 143, -153,  0, 24),
    (1424, 159, 141, -150,  0, 24),
    (1462, 149, 128, -142,  0, 24),
    (1501, 123, 104, -117,  0, 24),
    (1534,  79,  67,  -78,  0, 24),
    (1549,  38,  30,  -41,  0, 24),
    (1554,   1,  -4,   -6,  0, 24),
]


def mix(a, b, t):
    t = min(1, max(0, t))
    return sum(round((a >> shift & 255) * (1-t) + (b >> shift & 255) * t) << shift
               for shift in [0, 8, 16])


def cheek_arc(x, depth, row):
    _, _, front, back, projection, spread = row
    return ((front+back) + (front-back)*depth)*.5 + projection*exp(-(x/spread)**2)*max(0,depth)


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


def locks(out, name, path, shades, bone='head', detail=1):
    """Sweep hand-drawn, tapered sections along a lock, keeping its crest off centre."""
    verts, colors = [], []
    sections = [(1,0),(.83,.51),(.44,.84),(-.14,1),(-.64,.57),(-.93,.23),
                (-1,0),(-.83,-.50),(-.45,-.85),(.05,-1),(.54,-.72),(.84,-.46)]
    n = len(sections)
    for i, (x,y,z,w,d) in enumerate(path):
        left, right = path[max(0,i-1)], path[min(len(path)-1,i+1)]
        dx, dy = right[0]-left[0], right[1]-left[1]
        norm = max(.00001, sqrt(dx*dx+dy*dy))
        for j,(u,v) in enumerate(sections):
            verts.append(((x-w*u*dy/norm)*.001, (y+w*u*dx/norm)*.001, (z+d*v)*.001))
            shade = shades[min(i, len(shades)-1)]
            colors.append(mix(shade, DEEP, .1*max(0, -v) + .14*(j in (0, 11))))
    faces = grid(n, len(path))
    faces.append(tuple(reversed(range(n))))
    faces.append(tuple(range(len(verts)-n, len(verts))))
    out.add(name, verts, faces, colors, bone, subdiv=detail)


def cheeks(out):
    n = 80
    skin, paint = [], []
    for row in PROFILE:
        y,w = row[:2]
        for i in range(n):
            a = i * 2*pi/n
            x = w*sin(a)
            z = cheek_arc(x,cos(a),row)
            # Cold temples, a warm flush over the cheeks and a porcelain muzzle.
            mask = min(1, max(0, (abs(x)-116)*.014+(y-1365)*.015))
            blush = exp(-((abs(x)-101)/32)**2-((y-1310)/12)**2)*max(0,cos(a))
            c = mix(IVORY,SNOW,(y-1250)*.03)
            c = mix(c,0x819FCD,mask*.83)
            c = mix(c,0xFFAE9E,blush*.78)
            skin.append((x*.001,y*.001,z*.001))
            paint.append(c)
    faces = grid(n,len(PROFILE))
    faces.extend([tuple(range(n)),tuple(range(len(skin)-n,len(skin)))])
    out.add('Cheeks and bridge',skin,faces,paint,'head',subdiv=1)
    for s in (-1,1):
        for i,path in enumerate([
            [(103,1327,60,18,12),(133,1325,65,24,39),(174,1332,59,12,18),(206,1349,38,.2,.5)],
            [(91,1315,73,16,12),(128,1311,71,27,36),(174,1306,65,14,18),(215,1315,42,.6,.5)],
            [(76,1301,70,12,11),(109,1296,73,22,35),(146,1282,54,13,19),(187,1283,31,.4,.3)],
            [(56,1287,46,10,8),(97,1281,44,21,34),(128,1264,33,12,21),(149,1250,12,.5,.4)],
        ]):
            locks(out,'Cheek ruff',[(s*x,y,z,w,d) for x,y,z,w,d in path],
                  [IVORY,SNOW,SNOW,PEARL] if i<3 else [PEARL,SNOW,PEARL,MIST])

    # Nose leather, slightly concave along its top edge.
    nose=[(1298,1,180,2,INK),(1302,8,181,6,INK),(1310,17,179,10,INK),
          (1314,16,179,9,NIGHT),(1316,10,178,7,0x6586AB),(1316,2,177,2,0x90A7C0)]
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
                x = t*(19 if expression=='surprised' else 39)
                base = 1283 + 6*t*t + 3*(1-abs(t))**6
                if expression=='happy':
                    base += 5*t*t
                if expression=='angry':
                    base -= 11*t*t
                gap = {'aa':21,'happy':12,'surprised':17}.get(expression,3)
                y = base + (1.2-(1-row/3)*gap)*(1-t*t)**.60
                v.append((x*.001,y*.001,(surface(x,y)+2)*.001))
        return v
    out.add('Smile',mouth(''),grid(33,4,False),[0x421B36]*33+[0xAD495F]*33+[0x301831]*66,'head',
            morphs={k:mouth(k) for k in ('aa','happy','angry','surprised')},unlit=True)


def face_marks(out, side):
    # Draw an almond-shaped aperture. The iris is clipped to its upper lid,
    # with a separate moving brush stroke for a fully closed eye.
    cx,cy=69,1353
    def sheet(name, points, faces, colors, height, motion='iris'):
        def map_to_skin(p, expression):
            x,y = p
            dx = x - cx
            lift = height
            if motion == 'brow':
                if expression == 'surprised':
                    y += 9
                if expression == 'angry':
                    y += dx*.23 - 7
            elif motion:
                if expression in ('blink','happy'):
                    arc = (-.008 if expression=='happy' else .004)*dx*dx
                    if motion=='lash':
                        y = cy - 4 + arc + (y-upper(x))*.65
                    else:
                        y = cy - 4 + arc + (y-cy)*.025
                        # The in-game reaction peaks at 85%. Tuck the eye film
                        # just under the skin before that point, leaving ink only.
                        lift = -height * .29 - .6
                elif expression == 'surprised':
                    y += (y-cy)*.15
                elif expression == 'angry':
                    y += dx*.13 - max(0,y-cy)*.25
            return (x*side*.001, y*.001, (surface(x,y)+lift)*.001)
        targets = {e:[map_to_skin(p,e) for p in points] for e in ('blink','happy','surprised','angry')} if motion else None
        out.add(name,[map_to_skin(p,'') for p in points],faces,colors,'head',morphs=targets,unlit=True)

    def upper(x):
        u = (x-cx)/47
        return cy+5*u+31*sqrt(max(0,1-u*u))

    def lower(x):
        u = (x-cx)/47
        return cy+5*u-26*(max(0,1-u*u)**.59)

    def ink(name,points,shade,h,motion='iris'):
        v=[(x,y+w*width) for w in (-.5,.5) for x,y,width in points]
        sheet(name,v,grid(len(points),2,False),shade,h,motion)

    def jewel(name,x,y,rx,ry,colors,h):
        verts, paint, faces = [(x,y)], [colors[len(colors)//2]], []
        n=32
        for j in range(1,6):
            for i in range(n):
                angle, r = 2*pi*i/n, j/5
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

    xs = [cx-47*cos(i*pi/32) for i in range(33)]
    sclera = [(x, lower(x)+(upper(x)-lower(x))*j/4) for j in range(5) for x in xs]
    sheet('Eye white',sclera, grid(33,5,False),sum(([c]*33 for c in [0xfff6ec,0xfffefa,0xffffff,0xeef5ff,0xb9c8e4]),[]),1.8)
    jewel('Limbus',65,cy,29,33,[0x145079,NIGHT,INK],3)
    jewel('Lagoon',65,cy,25.7,30,[0xB6FFF5,0x1CEFD9,0x1587BE,0x1B3A91,INK],4.2)
    jewel('Pupil',65,cy+5,14,22,[0x107194,0x0C2459,INK],5.2)
    jewel('Sun glint',65-side*14,cy+12,6.6,6.3,[0xFFFFFF],6.3)
    jewel('Refracted light',66+side*11,cy-17,3.4,3.8,[0xE7FFFF],6.4)
    jewel('Star',64-side*9,cy-13,1.7,3,[0xFDF3B1],6.3)
    ink('Lower lid',[(x,lower(x),1.9+cos((x-99)/20)) for x in xs],0x45314A,6.8)
    lash=[(x,upper(x)+.9,2+9*sin(i*pi/32)**.8+2*i/32) for i,x in enumerate(xs)]
    # Stretch the outer canthus into a pointed flick.
    lash=lash[:25]+[(108,1378,12),(115,1379,9),(126,1385,.1)]
    ink('Ink',lash,INK,7.7,'lash')
    ink('Outer lid',[(106,1374,9),(113,1368,16),(115,1362,11),(112,1348,.5)],INK,7.6)
    ink('Brow',[(32,1394,1),(48,1402,6),(70,1406,6),(83,1406,4),(106,1400,.5)],0x365280,3,'brow')
    for i in range(3):
        x=83+i*8
        ink('Flush',[(x,1318,1.3),(x+4,1323,2.7)],0xED9489,2,None)
    sheet('Winter mark',[(108,1327),(128,1337),(117,1323)],[(0,1,2)],0x599DCD,3,None)

def ears(out, s):
    # Broad, open pinna with a raised blue rim and recessed warm concha.
    levels = [
        (1410,114,-17,57,47), (1452,137,-9,84,52),
        (1514,162,-2,78,45), (1588,188,0,60,36),
        (1662,216,4,32,21), (1725,231,8,8,7), (1734,232,7,.5,.5)]
    verts, colors = [], []
    for j,(y,x,z,w,d) in enumerate(levels):
        for i in range(28):
            a = i*pi/14
            k = min(i,28-i)
            inset = 1 if k>=3 else [.44,.55,.74][k]
            verts.append((s*(x+w*sin(a))*.001,(y-13*sin(a))*.001,(z+d*cos(a)*inset)*.001))
            c = [PEARL, MIST, BLUE, 0x5688B0, DEEP, NIGHT, NIGHT][j]
            if k <= 3 and 0 < j < 6:
                c = [DEEP,0x614878,0xD5818C,0xFFB093,0xDD837E,0x915378][j]
            elif k == 4:
                c = mix(c,SNOW,.42)
            colors.append(c)
    out.add('Pinna',verts,grid(28,len(levels)),colors,'head',subdiv=1)
    for i in range(3):
        x = 118+31*i
        locks(out,'Ear tuft',[
            (s*x,1466,26,25,18),(s*(x+12),1493,36,27,19),
            (s*(x+19),1545,35,15,10),
            (s*(x+38-10*i),1605-18*i,29,.3,.3)],
            [BLUE, PEARL, SNOW, PEARL])
    if s==1:
        for i in range(2):
            x,y = 233,1576+i*21
            locks(out,'Ear cuff',[(x-17,y+10,24,3,2),(x,y,27,8,6),
                  (x+24,y-10,13,8,8),(x+13,y-14,-26,3,3)],
                  [GOLD,0xffeaac,GOLD,0xA65E35])


def hair(out):
    # Crown and nape. Each row of hair turns out following the skull,
    # leaving a gap between jaw and shoulders from all viewing angles.
    for s in [-1,1]:
        for j in range(7):
            a = (j+.28)*.245
            x,z = s*sin(a),-cos(a)
            for tier in range(2):
                y = 1235 + 64*sin(a)**2 + 13*sin(j*3.7+s) + tier*(86+19*cos(j*2.3))
                reach = 184 + 16*cos(j*2.5) + 17*tier
                bend = .12*sin(j*1.64+s)+.26*tier
                tx, tz = s*sin(a+bend), -cos(a+bend)
                locks(out,'Nape',[
                    (x*47,1535,z*57,29,31),
                    (x*(117+tier*6),1476+tier*30,z*122,49,44),
                    (x*(145+tier*16),1380+tier*58,z*(145+tier*15),45,42),
                    (x*100+tx*58,y+35,z*102+tz*58,24,27),
                    (tx*reach,y,tz*reach,.5,.6)],
                    [MIST, PEARL, MIST, BLUE, DEEP] if tier==0 else [PEARL,SNOW,PEARL,MIST,BLUE])
        for i,path in enumerate([
            [(75,1521,47,27,26),(129,1483,76,42,39),(163,1425,57,35,32),
             (173,1391,43,24,17),(212,1375,21,.3,.5)],
            [(76,1491,64,29,19),(142,1456,76,41,32),(146,1395,93,30,30),
             (144,1356,85,18,21),(131,1338,104,.4,.5)],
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
        locks(out,'Fringe',path,colors,detail=2)
    locks(out,'Flyaway',[(37,1550,14,18,18),(23,1614,32,16,12),
           (-30,1635,39,10,9),(-68,1612,43,6,5),(-83,1596,47,.5,.6)],
           [BLUE,PEARL,SNOW,PEARL,MIST])


def tail(out):
    # One continuous brush from the spine to the hook, with shorter guard hairs.
    path = [(0,785,-100,43,50),(34,657,-261,76,83),(138,482,-366,111,125),
            (274,444,-411,169,152),(423,489,-411,188,179),(519,610,-354,175,163),
            (539,749,-328,132,153),(493,880,-328,92,109),
            (482,1009,-357,45,52),(526,1101,-390,.5,.5)]
    locks(out,'Brush',path,[NIGHT,DEEP,DEEP,BLUE,0x9DBCE5,PEARL,SNOW,SNOW,SNOW,PEARL],'tail',2)
    for path in [
        [(179,488,-368,36,30),(350,495,-296,82,67),(475,582,-231,66,56),
         (490,722,-208,47,51),(433,850,-236,25,34),(447,965,-277,.5,.5)],
        [(232,479,-413,31,38),(367,447,-487,76,71),(520,539,-502,79,63),
         (575,684,-454,61,59),(561,805,-442,35,39),(571,909,-457,.5,.5)],
        [(372,472,-407,52,65),(543,527,-404,79,99),(632,679,-342,69,82),
         (639,797,-328,45,50),(605,873,-323,28,34),(591,966,-344,.4,.4)],
        [(287,470,-347,43,53),(421,421,-367,83,91),(550,461,-352,55,67),
         (641,554,-269,35,34),(679,678,-250,.5,.5)],
    ]:
        locks(out,'Tail fringe',path,[DEEP,BLUE,MIST,PEARL,SNOW,SNOW],'tail',2)


def build(out):
    cheeks(out)
    for side in [-1,1]:
        face_marks(out,side)
        ears(out,side)
    hair(out)
    tail(out)
