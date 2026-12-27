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
    (1251,   2,  83,   80,  0, 30),
    (1253,  24, 106,   21,  2, 34),
    (1258,  46, 121,  -18,  6, 38),
    (1265,  70, 133,  -50, 12, 41),
    (1274,  93, 140,  -72, 18, 44),
    (1284, 115, 144,  -93, 24, 45),
    (1295, 135, 146, -109, 29, 44),
    (1306, 149, 146, -123, 32, 42),
    (1314, 156, 146, -131, 31, 36),
    (1325, 163, 145, -139, 21, 31),
    (1337, 166, 144, -144, 11, 25),
    (1353, 167, 143, -148,  5, 23),
    (1373, 166, 142, -151,  1, 23),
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
    _, _, front, back, projection, spread, *details = row
    power, pad = details or (2, 0)
    dome = ((front+back) + (front-back)*depth)*.5
    bridge = projection*exp(-abs(x/spread)**power)
    # Some species have paired, plump whisker pads either side of the philtrum.
    return dome + (bridge + pad*exp(-((abs(x)-spread*.53)/(spread*.43))**2))*max(0,depth)


def surface(x, y, profile=PROFILE):
    for a, b in zip(profile, profile[1:]):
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


def cheeks(out, design=None):
    profile = design.profile if design else PROFILE
    n = 104
    skin, paint = [], []
    rows = []
    for row, following in zip(profile, profile[1:]):
        rows.append(row)
        if 1265 <= row[0] < 1353:
            rows.append([(a+b)*.5 for a,b in zip(row,following)])
    rows.append(profile[-1])
    for row in rows:
        y,w = row[:2]
        for i in range(n):
            a = i * 2*pi/n
            x = w*sin(a)
            z = cheek_arc(x,cos(a),row)
            # Cold temples, a warm flush over the cheeks and a porcelain muzzle.
            mask = min(1, max(0, (abs(x)-116)*.014+(y-1365)*.015))
            blush = exp(-((abs(x)-90)/30)**2-((y-1311)/12)**2)*max(0,cos(a))
            c = mix(IVORY,SNOW,(y-1250)*.03)
            c = mix(c,0x819FCD,mask*.83)
            c = mix(c,0xFFAE9E,blush*.78)
            skin.append((x*.001,y*.001,z*.001))
            paint.append(design.fur(abs(x), y, cos(a)) if design else c)
    faces = grid(n,len(rows))
    faces.extend([tuple(range(n)),tuple(range(len(skin)-n,len(skin)))])
    out.add('Cheeks and bridge',skin,faces,paint,'head',subdiv=1)
    for s in (-1,1):
        if design:
            design.ruff(out, s)
            continue
        for i,path in enumerate([
            [(102,1327,60,18,12),(129,1322,65,23,39),(166,1325,59,12,18),(194,1344,38,.2,.5)],
            [(89,1315,73,16,12),(122,1311,71,26,36),(166,1303,65,14,18),(202,1315,42,.6,.5)],
            [(75,1301,70,12,11),(105,1299,73,21,35),(141,1283,54,13,19),(179,1284,31,.4,.3)],
            [(56,1287,46,10,8),(95,1284,44,19,34),(122,1267,33,10,21),(142,1256,12,.5,.4)],
        ]):
            locks(out,'Cheek ruff',[(s*x,y,z,w,d) for x,y,z,w,d in path],
                  [IVORY,SNOW,SNOW,PEARL] if i<3 else [PEARL,SNOW,PEARL,MIST],detail=2)

    # Nose leather, slightly concave along its top edge.
    nose=[(1301,1,177,2,INK),(1304,6,179,5,INK),(1310,13,177,8,INK),
          (1313,12,177,7,NIGHT),(1315,8,175,6,0x6586AB),(1315,2,174,2,0x90A7C0)]
    verts, c = [], []
    if design:
        nose = design.nose
        if not nose:
            return
    for y,w,z,d,shade in nose:
        for i in range(20):
            a = i*pi/10
            verts.append((w*sin(a)*.001,(y+1.3*sin(a)**2)*.001,(z+d*cos(a))*.001))
            c.append(shade)
    out.add('Nose',verts,grid(20,len(nose)),c,'head',subdiv=1)
    if design:
        return

    # All expressions follow the chin, including the tongue as it drops.
    def mouth(expression):
        v=[]
        for row in range(4):
            for i in range(33):
                t = (i-16)/16
                x = t*{'surprised':16, 'happy':35, 'aa':27}.get(expression,31)
                rounded = expression in ('aa','surprised')
                base = 1285 + 2*t*t if rounded else 1281 + 8*t**4 + 3.1*(1-abs(t))**4
                if expression=='happy':
                    base += 5*t*t
                if expression=='angry':
                    base -= 11*t*t
                gap = {'aa':18,'happy':12,'surprised':15}.get(expression,2.8)
                opening = 6 if rounded else 1.2
                y = base + (opening-(1-row/3)*gap)*(1-t*t)**.60
                v.append((x*.001,y*.001,(surface(x,y,profile)+2)*.001))
        return v
    out.add('Smile',mouth(''),grid(33,4,False),[0x421B36]*33+[0xAD495F]*33+[0x301831]*66,'head',
            morphs={k:mouth(k) for k in ('aa','happy','angry','surprised')},unlit=True)


def face_marks(out, side, design=None):
    # Keep the rounded eye and soft, nearly horizontal lower lid. Measure
    # the contours in the same coordinates as the muzzle and cheek cage.
    cx, cy, half_width = 70, 1348, 38
    profile = design.profile if design else PROFILE
    tilt, scale = 6, 1
    if design:
        cx, cy, half_width, tilt, scale = design.eye
    iris = cx - 3.5

    def at(u):
        return cx + half_width*u

    def upper(x):
        u = (x-cx)/half_width
        return cy + tilt*u + 25*scale*max(0,1-u*u)**.42*(1+.09*u)

    def lower(x):
        u = (x-cx)/half_width
        return cy + tilt*u - 19*scale*max(0,1-u*u)**.45*(1+.28*u)

    def shut(x, expression):
        u = (x-cx)/half_width
        return cy + (2 - 13*u*u if expression == 'happy' else 8*u*u - 8)

    # The eyelids unfold in front of the iris so the pupil remains round
    # throughout a blink. Feather the anchored edge into the cheek.
    def lid(top):
        def film(expression):
            v,paint = [],[]
            for j in range(6):
                travel = j/5
                for i in range(49):
                    x = at(-cos(pi*i/48)*1.07)
                    inset = min(at(1), max(at(-1), x))
                    y = (upper(inset) if top else lower(inset))
                    root = y+(9 if top else -10)
                    edge = y+(0 if top else -.3)
                    if expression:
                        edge = shut(x,expression) + (-2.8 if top else 4.8)
                    y = root+(edge-root)*travel
                    h = (-.45 + 4.7*(1-(1-travel)**1.55) if expression
                         else -.38 + 1.55*travel)
                    flush = exp(-((x-90)/30)**2-((y-1311)/12)**2)*sqrt(1-(x/169)**2)
                    paint.append(design.fur(x,y,sqrt(1-(x/169)**2)) if design else mix(SNOW,0xFFAE9E,flush*.78))
                    v.append((x*side*.001,y*.001,(surface(x,y,profile)+h)*.001))
            return v,paint
        v,paint = film('')
        out.add('Upper eyelid' if top else 'Lower eyelid',v,grid(49,6,False),paint,'head',
                morphs={k:film(k)[0] for k in ('happy','blink')})

    lid(True)
    lid(False)

    def sheet(name, points, faces, colors, height, motion='iris'):
        def map_to_skin(p, expression):
            x,y = p[:2]
            dx = x - cx
            lift = height
            u = dx / half_width
            if motion == 'brow':
                if expression == 'surprised':
                    y += 9
                if expression == 'angry':
                    y += dx*.23 - 7
            elif motion:
                if expression in ('blink','happy'):
                    cap = shut(x,expression)
                    if motion == 'lash':
                        y = cap + (y-p[2])*.76
                        lift = 4.9
                    elif motion=='liner':
                        y = cap + 4.4
                        lift = 4.55
                    elif motion=='corner':
                        y = cap + .02*(y-cy)
                        lift = 0
                    else:
                        lift = .42*height - .65*max(0,(y-cy)/25)
                        y += .42*(cap-y)
                elif expression == 'surprised' and motion=='lash':
                    y += 1 - (y-p[2])*.23
                elif expression == 'angry' and motion=='lash':
                    y += 4*u - 3 + (y-p[2])*.21
                    lift += 2.3
            base = surface(x,y,profile)
            return (x*side*.001, y*.001, (base+lift)*.001)
        targets = {e:[map_to_skin(p,e) for p in points] for e in ('blink','happy','surprised','angry')} if motion else None
        out.add(name,[map_to_skin(p,'') for p in points],faces,colors,'head',morphs=targets,unlit=True)

    def ink(name,points,shade,h,motion='iris'):
        v=[(x,y+w*width,y) for w in (-.5,.5) for x,y,width in points]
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
    whites = [0xE8E3F3,0xFFF9F5,0xFFFEFC,0xFCFEFF,0xF6FAFF,0xEDF1FF,0xD3DAF1,0x9DA9D1,0x7482AB]
    sclera = [(x, lower(x)+(upper(x)-lower(x))*j/8) for j in range(9) for x in xs]
    sheet('Eye white',sclera,grid(49,9,False),[c for c in whites for _ in xs],1.05)

    # Round pupils under a cool upper shadow. The lower crescent and the
    # small catchlights point to a single light source across both eyes.
    iris_ramp = design.iris if design else [0x9CFFED,0x42E3E4,0x2789D3,0x3450A2,0x2C2E69,INK,INK]
    dark = design.ink if design else INK
    rim_colors = design.rim if design else [0x377698,0x192657,INK]
    pupil = design.pupil if design else [0x175095,0x121F51,0x111536,INK,INK]
    radius = design.radius if design else 1
    jewel('Limbus',iris,cy+3,25.3*radius,27.5*scale,rim_colors,1.65)
    jewel('Iris',iris,cy+3,22.7*radius,25.1*scale,iris_ramp,2.2)
    jewel('Pupil',iris,cy+4,design.pupil_width if design else 11,14.8*scale,pupil,2.7)
    arc = [(-20,-6,.1),(-17,-11,1.2),(-13,-14,2.3),(-8,-16,2.8),
           (-2,-17,2.7),(4,-17,2),(9,-15,.1)]
    ink('Ice crescent',[(iris+side*x*.86*radius,cy+y*.91*scale,w*.7) for x,y,w in arc],design.glint if design else 0xA8FFF5,2.78)
    jewel('Sun glint',iris-side*11,cy+10,5.6,5.3,[0xEFFBFF,0xFFFFFF],3.12)
    jewel('Snow light',iris-side*16.5,cy+2.5,1.42,1.42,[0xC9F7FF],3.12)
    star = [(0,0),(0,5),(1.2,1.4),(4.4,0),(1.2,-1.4),(0,-5),(-1.2,-1.4),(-4.4,0),(-1.2,1.4)]
    sheet('Frost star',[(iris+side*11+x*.8,cy-11+y*.82) for x,y in star],
          [(0,i,1+i%8) for i in range(1,9)],0xFFF4C3,3.14)

    ink('Lower lid',[(x,lower(x),.4+1.9*(i/48)**1.4) for i,x in enumerate(xs)],0x553E60,3.4,'liner')
    lash = [(x,upper(x)+1.2,.3+8*sin(i*pi/48)**.8+3*i/48) for i,x in enumerate(xs[:37])]
    dy = (tilt-6)*.86 + (scale-1)*20
    lash.extend([(at(.86),cy+23.5+dy,10),(at(.98),cy+23+dy,7),
                 (at(1.11),cy+24.5+dy,3),(at(1.22),cy+28+dy,.1)])
    ink('Ink',lash,dark,4.3,'lash')
    outer = [(.72,24,5),(.81,20,6),(.89,16,7),(.948,11,6.8),
             (.985,6,4.5),(.993,2,3),(.978,-2,1.4),(.937,-5,.1)]
    rim = [(at(u)+w*width,cy+y*scale+(tilt-6)*u) for w in (-.5,.5) for u,y,width in outer]
    sheet('Outer lid',rim,grid(len(outer),2,False),dark,3.62,'corner')
    if design:
        design.marks(ink,sheet,side)
        return
    ink('Brow',[(36,1387,1),(51,1393,5),(67,1397,5.4),(79,1397,4.6),
                (90,1395,3),(103,1390,.5)],0x365280,2.1,'brow')
    for i in range(3):
        x=78+i*7
        ink('Flush',[(x,1316,1.3),(x+4,1321,2.7)],0xED9489,2,None)
    sheet('Winter mark',[(100,1325),(121,1334),(110,1321)],[(0,1,2)],0x599DCD,3,None)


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
            elif k >= 8:
                stripe = (1, 4, 4, 2, 0, 0, 0)[j]
                c = mix(c, PEARL, .62 if abs(15-i) < stripe else .06)
                c = mix(c, NIGHT, .32 if k <= 10 else .09)
            colors.append(c)
    out.add('Pinna',verts,grid(28,len(levels)),colors,'head',subdiv=2)
    for i in range(3):
        x = 118+31*i
        locks(out,'Ear tuft',[
            (s*x,1466,26,25,18),(s*(x+12),1493,36,27,19),
            (s*(x+19),1545,35,15,10),
            (s*(x+38-10*i),1605-18*i,29,.3,.3)],
            [BLUE, PEARL, SNOW, PEARL])
    if s==1:
        # Both bands turn all the way around the outside edge and sink
        # back into the ear, with a slim highlight on the polished bevel.
        for i in range(2):
            y = 1576 + i*21
            cuff = [
                (214,y+9,18,5,4),(221,y+6,39,7,5),(240,y,33,8,6),
                (252,y-7,17,8,6),(254,y-11,0,8,6),(248,y-9,-23,8,6),
                (235,y-3,-35,8,6),(217,y+5,-40,7,5),(210,y+8,-20,5,4)]
            locks(out,'Ear cuff',[(x-2*i,h,z*(1-i*.09),w,d) for x,h,z,w,d in cuff],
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
        (-80,1321,-16),(-61,1307,3),(-48,1298,-22),(-28,1276,-26),(-10,1264,8),
        (12,1256,22),(30,1268,-13),(49,1279,28),(64,1307,3),(80,1324,16)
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
