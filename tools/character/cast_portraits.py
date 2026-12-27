"""Independent portrait cages for the three travel companions, millimetres in rest pose.

Use the same orbital surface for eyelids, face paint and expression shapes, so
side views and the in-between frames of a blink stay registered on each skull.
"""
from math import pi, sin, cos, exp, radians, sqrt
from portrait import grid, locks, mix
from outfit import Atelier, smooth


def mirror(points, s):
    return [(s*x,y,z,w,d) for x,y,z,w,d in points]


def stamp(a, name, x,y,z, w,h, color, n=16, slope=0, bone='head'):
    a.badge(name, [(x+w*sin(t),y+h*cos(t),z+w*sin(t)*slope) for t in (2*pi*i/n for i in range(n))],color,bone,4)


def pinna(out, side, rings, rim, back, inner, *, tilt=0, hollow=.48):
    """Continuous auricle, turned rim, recessed bowl and fur outside."""
    vertices, dyes = [], []
    n = 32
    for j,(x,y,z,w,d) in enumerate(rings):
        prev,nxt = rings[max(0,j-1)],rings[min(len(rings)-1,j+1)]
        dx,dy = nxt[0]-prev[0],nxt[1]-prev[1]
        norm = max(.01, sqrt(dx*dx+dy*dy))
        for i in range(n):
            t = 2*pi*i/n
            k = min(i,n-i)
            inset = smooth((k-2)/3)
            edge = min(smooth(j/2),smooth((len(rings)-1-j)/1.5))
            bend = d*(cos(t)-hollow*(1-inset)*edge)
            v = (x+w*sin(t)*dy/norm,y-w*sin(t)*dx/norm,z+bend-tilt*w*sin(t))
            vertices.append((side*v[0]*.001,v[1]*.001,v[2]*.001))
            dye = back[min(j,len(back)-1)] if isinstance(back,list) else back
            if k <= 7:
                c = inner[min(j,len(inner)-1)]
                dye = mix(rim,c,(1-smooth((k-3)/1.5))*edge)
            elif k <= 10:
                dye = mix(dye,rim,.98-.19*(k-8))
            dyes.append(dye)
    faces = grid(n,len(rings))+[tuple(reversed(range(n))),tuple(range(len(vertices)-n,len(vertices)))]
    out.add('Auricle • inner fold',vertices,faces,dyes,'head',subdiv=2)


def bob(out, under, upper, *, ends, radius=174, sweep=0):
    # Nest two staggered courses around the occiput; tapered ribbons curl in at the nape.
    for i in range(11):
        a = radians(-82+i*16.4)
        u,v = sin(a), -cos(a)
        end = ends[i]
        curl = sweep + 14*sin(2.4*i)
        for row in (0,1):
            if row:
                a += .067
                u,v = sin(a), -cos(a)
            r = radius + 19*row
            h = end + 62*row + 12*sin(i*3.2)
            depth = 42 if not row else 35
            path = [(25,1532,17,22,18),(66,1548,20,46,42),(122,1501,6,60,51),
                    (r-22,1439,0,58,depth),(r-13,1384,-5,52,depth-2),
                    (r-11,h+52,-4,35,28),(r-16+17*row,h+14,curl*.5,19,13),
                    (r-29+43*row,h,curl,.6,.7)]
            locks(out, 'Bob • over' if row else 'Bob • under',
                  [(u*reach-v*t,y,v*reach+u*t,w,d) for reach,y,t,w,d in path],
                  upper if row else under,across=(-v,0,u))


def fringe(out, paths, dyes, highlights):
    for i,path in enumerate(paths):
        locks(out, 'Bangs • curl', path, highlights.get(i,dyes), detail=2)


def nose(y, z, size, deep, mid, shine):
    return [(y+v*size,w*size,z+dz*size,d*size,c) for v,w,dz,d,c in [
        (-9,1,0,2,deep),(-6,7,1,5,deep),(0,13,0,8,deep),(4,12,-1,7,mid),
        (6,7,-2,6,shine),(6,2,-3,2,mid)]]


def whiskers(ink, cx, cy, tint):
    for i in range(3):
        x=cx+i*6.1
        ink('Flush',[(x,cy,1),(x+3.6,cy+4.5,2.4)],tint,2.2,None)


def skull(sections, power):
    # y, breadth/2, face plane, nape, nose projection, muzzle spread, paired jowls
    return [(*row[:6],power,row[6]) for row in sections]


class Natsu:
    """Red panda. Cinnamon hood, broad cream bow at the muzzle and a barrel striped brush."""
    kind = 'natsu'
    profile = skull([
        (1244,2,62,60,0,30,0),(1246,40,105,-12,3,34,0),(1252,78,123,-61,10,42,0),
        (1264,114,137,-93,16,49,1),(1275,140,143,-112,21,54,4),(1286,158,146,-129,24,57,8),
        (1300,174,150,-141,28,57,10),(1311,182,149,-147,30,54,7),(1323,185,147,-151,19,45,2),
        (1336,184,145,-154,8,36,0),(1353,178,144,-157,2,25,0),(1373,172,142,-158,0,26,0),
        (1397,170,144,-155,0,26,0),(1424,164,141,-151,0,26,0),(1461,150,129,-143,0,26,0),
        (1500,121,100,-116,0,26,0),(1534,74,65,-77,0,26,0),(1552,18,21,-29,0,26,0),(1554,1,-4,-6,0,26,0)
    ],2.55)
    nose = nose(1311,181,1.44,0x321827,0x683136,0xDD8C6E)
    lips = 40,1282,5.7,12,1.6,6
    ink, glint = 0x391829,0xFFF386
    iris = [0xFFF79E,0xFFC043,0xEE7228,0xBE3417,0x881E22,0x44162B,ink]
    rim = [0xC95B1A,0x61151E,ink]
    pupil = [0xA33222,0x5A1A22,0x381222,ink]
    base,light,copper,red,shade,tip = 0xFFF1CA,0xFFB252,0xE66A2B,0xB83525,0x6C2027,0x431729

    def fur(self,x,y,t):
        cap = mix(self.red,self.copper,smooth((y-1300)/90))
        # Red panda tear stripe curves clear of the cream jowls.
        mask = max(1-smooth((y-1293)/24),1-smooth((y-1326+max(0,x-26)*.52)/15))
        mask = max(mask,smooth((x-108+(y-1316)*.23)/30)*(1-smooth((y-1331)/60)))
        brow = exp(-((x-72)/33)**2-((y-1394)/16)**2)
        arch = exp(-((x-82)/44)**2-((y-1366)/25)**2)
        mask = max(mask,smooth(brow*1.95),smooth(arch*1.84))
        tear = 1-smooth((abs(x-90+(y-1321)*.55)-7)/22)
        cap = mix(cap,self.shade,tear * smooth((y-1260)/24) * (1-smooth((y-1332)/15)))
        mask *= (1-.94*tear*smooth((y-1259)/24)) * smooth((t+.09)/.47)
        return mix(mix(cap, self.base, mask),0xFF9984,.7*exp(-((x-69)/22)**2-((y-1310)/12)**2))

    def marks(self,ink,sheet,side):
        ink('Brow',[(48,1388,.9),(62,1396,6),(77,1397,7),(91,1394,4.4),
                    (102,1386,.3)],self.shade,2.7,'brow')
        whiskers(ink,60,1313,0xF78368)
        for x,y in [(107,1317),(115,1314),(120,1320)]:
            sheet('Freckle',[(x-1.8,y),(x,y+2),(x+2,y),(x,y-2)],[(0,1,2,3)],0xAF442D,2.9,None)

    def ruff(self,out,s):
        for i,path in enumerate([
            [(118,1329,-38,26,45),(151,1328,-22,39,66),(184,1322,-15,31,59),
             (213,1330,-27,14,31),(232,1354,-48,.5,.6)],
            [(96,1296,-9,34,38),(143,1297,-9,36,68),(175,1293,-23,26,50),
             (196,1297,-35,11,31),(216,1310,-64,.4,.4)],
        ]):
            locks(out,'Sable cheek fans',mirror(path,s),
                  [self.base,self.base,0xFFF6DC,0xF8CC93,self.light],detail=2)

    def ears(self,out,s):
        pinna(out,s,[(112,1421,-41,46,22),(130,1461,-33,84,35),(154,1508,-30,98,44),
                     (181,1550,-23,95,47),(199,1581,-18,78,44),(211,1609,-15,60,34),
                     (216,1627,-12,33,18),(220,1634,-12,1,2)],
              self.base, [self.shade,self.shade,self.red,self.red,self.copper,self.light,self.base],
              [self.shade,self.tip,self.tip,0x7D3540,0xB95243,0xA44635],tilt=.08,hollow=.7)
        for i in range(3):
            x = 151+32*i
            locks(out,'Cream tuft',mirror([(x-22,1461,1,24,14),(x-2,1486,15,27,25),
                       (x+12,1520,17,22,17),(x+29,1562-i*14,8,.4,.4)],s),
                  [self.shade,0xE38B5A,self.base,self.base])

    def hair(self,out):
        light,mid,dark,deep = self.light,self.copper,self.red,self.shade
        bob(out,[deep,dark,dark,dark,deep,deep,self.tip,self.tip],
            [dark,mid,mid,light,mid,dark,dark,deep],
            ends=[1329,1311,1281,1262,1245,1256,1237,1259,1277,1304,1332],sweep=-15)
        for s in (-1,1):
            locks(out,'Sidelock',mirror([(68,1510,36,32,32),(132,1480,71,53,40),
                (162,1424,82,44,40),(158,1384,96,32,33),(136,1350,104,.5,.3)],s),
                [dark,mid,mid,dark,deep],detail=2)
        fringe(out,[
            [(-17,1533,46,36,29),(44,1545,82,68,49),(115,1500,107,61,41),
             (134,1436,107,42,31),(159,1411,92,28,19),(204,1417,52,.5,.5)],
            [(14,1534,24,32,23),(-52,1540,79,64,48),(-109,1501,113,57,45),
             (-133,1453,119,50,35),(-158,1410,111,23,17),(-195,1409,67,.4,.4)],
            [(29,1520,65,31,23),(-18,1532,119,58,42),(-74,1481,144,52,41),
             (-104,1438,145,38,28),(-110,1397,120,11,10),(-103,1380,118,.2,.2)],
            [(-33,1520,68,27,20),(20,1533,123,68,43),(87,1490,143,57,42),
             (88,1423,152,42,27),(65,1408,143,21,15),(34,1407,142,.5,.4)],
            [(17,1526,94,29,26),(-15,1517,152,59,44),(-63,1472,171,44,35),
             (-61,1420,173,34,23),(-39,1398,168,15,12),(-10,1395,162,.4,.5)],
            [(14,1522,91,29,26),(23,1526,161,35,32),(25,1484,191,42,23),
             (16,1435,191,31,23),(24,1410,181,16,13),(50,1388,155,.3,.4)],
            [(-12,1525,153,13,14),(-35,1500,191,19,17),(-56,1466,207,17,11),(-50,1435,205,.3,.3)],
        ],[dark,mid,mid,dark,dark,deep],{3:[dark,self.light,mid,mid,dark,dark],
             6:[mid,0xFFDD89,self.base,self.light]})
        # The captain's cap tips a few degrees into the wind. Its brim
        # follows the brow and curls up at the back between the ears.
        a = Atelier(out,lambda x,y,z:(x-20,y-x*.126,z))
        a.cut('Sailor cap',[(1517,99,93,0,36),(1535,131,129,1,44),(1550,134,134,2,43),
              (1556,134,135,3,43),(1574,136,135,2,41),(1590,158,148,7,38),
              (1614,171,151,10,36),(1637,161,145,13,33),(1653,122,118,15,28),
              (1661,51,57,19,26),(1655,8,16,20,27)],
              [0x184171,0x12395E,0x153852,0xFFAE35,0x164159,0x246BAD,0xFFE9B5,
               0xFFF5DB,0xFFFEF4,0xFFFEF4,0xCDDAE1],'head',n=28,shape=1,subdiv=2)
        a.badge('Pilot badge',[(25*sin(t),1583+29*cos(t),189+4*cos(t))
                 for t in (2*pi*i/20 for i in range(20))],0xFFAE35,'head',16)
        stamp(a,'Badge enamel',0,1583,194,21,24,0x0A416F)
        a.compass(0,1583,196,20,'head',0xFFFADE)
        for i in range(2):
            locks(out,'Turquoise barrette',[(108+i*6,1486-19*i,167,4,4),
                  (129+i*6,1470-16*i,159,6,6),(162+i*6,1459-16*i,132,4,4)],
                  [0x0CA3BF,0x8FFFF6,0x20C0DC],across=(0,1,0))

    def tail(self,out):
        # Close pairs of control rings hold the five dark bands along the curled brush.
        p, shades = [], []
        dyes = [self.shade, self.red, self.light, self.shade, self.copper, self.light, self.shade,
                self.copper, self.light,self.shade,self.copper,self.light,self.shade,self.copper,self.light]
        for i in range(45):
            t = i/44
            r = 47 + 57*sin(t*pi)**.68 + 20*t
            if t>.89: r *= sqrt(max(0,1-((t-.89)/.11)**2))
            q = (t-.42)/.58
            a = -.42+2.73*q
            if q<0:
                y,z = 775-134*t/.42,-78-300*t/.42
            else:
                y,z = 641+166*(cos(.42)-cos(a)),-378-166*(sin(a)+sin(.42))
            p.append((8*sin(t*6),y,z,max(1,r),max(1,r*1.08)))
            shades.append(dyes[i//3] if i<42 else self.base)
        locks(out,'Ringed tail',p,shades,'tail',1,across=(1,0,0))

class Luna:
    """Stargazing hare with a swept lop and a braid of pale lavender curls."""
    kind = 'luna'
    profile = skull([
        (1257,1,88,86,0,30,0),(1260,29,119,5,1,32,0),(1268,55,136,-38,4,36,1),
        (1278,87,142,-79,6,40,3),(1287,112,145,-94,8,41,7),(1296,139,147,-113,11,44,10),
        (1306,156,149,-125,14,42,10),(1317,166,147,-137,13,38,6),(1328,170,144,-144,6,36,1),
        (1340,170,142,-151,3,31,0),(1357,167,143,-155,0,29,0),(1378,164,144,-157,0,24,0),
        (1397,161,144,-157,0,24,0),(1422,159,141,-151,0,24,0),(1465,149,126,-144,0,24,0),
        (1502,118,102,-114,0,24,0),(1530,78,69,-75,0,24,0),(1550,36,31,-39,0,24,0),(1555,2,-3,-7,0,24,0)
    ],2.2)
    nose = nose(1310,165,.78,0x962F57,0xFF80A2,0xFFDDC6)
    lips = 22,1291,4,4,-.4,3.2
    ink,glint = 0x2A183E,0xFFDBB0
    iris = [0xFFEEAA,0xFF93B9,0xCB6FD8,0x7A57C3,0x463889,0x362053,ink]
    rim = [0xC759A4,0x632490,ink]
    pupil = [0x9D458D,0x49226D,0x2B1549,ink]
    cream,rose,mauve,plum,sky = 0xFFF4E3,0xFBB1BE,0xCDAFFC,0x68438A,0x7AD7EA
    honey,gold = 0xFFDF91,0xF19C51

    def fur(self,x,y,t):
        c = mix(0xFFEAD4,0xFFFEF3,(y-1250)/42)
        c = mix(c,0xF6A4B5,.8*exp(-((x-86)/30)**2-((y-1314)/14)**2)*max(0,t))
        return mix(c,0xD9C7F0,smooth((x-115)/50)+smooth((y-1380)/53))

    def marks(self,ink,sheet,side):
        ink('Brow',[(39,1397,.4),(51,1402,4),(64,1404,4.8),(81,1402,3),(98,1395,.5)],0x855283,2.4,'brow')
        if side==1:
            sheet('Philtrum',[(-.8,1306),(.8,1306),(.6,1294),(-.6,1294)],[(0,1,2,3)],0xA6596C,2.4,None)
        whiskers(ink,76,1314,0xEF90A0)
        ink('Lower lashes',[(99,1326,2),(105,1323,1.6),(108,1322,.3)],0x65406C,3.8,'corner')
        for x,y,r in [(111,1326,4.8),(119,1323,2.8),(111,1315,2)]:
            sheet('Star dust',[(x,y-r),(x+r*.78,y),(x,y+r),(x-r*.78,y)],
                  [(0,1,2,3)],0xF8B059,3,None)

    def ruff(self,out,s):
        # The braids frame the uninterrupted oval, without a canine cheek ruff.
        pass

    def ears(self,out,s):
        # One ear listens, one curls onto the shoulder. The tilted inner rim
        # remains visible as the camera moves around the curled tip.
        rings = [(78,1434,-32,29,20),(94,1500,-41,38,32),(107,1556,-39,46,37),
                 (122,1622,-35,55,38),(133,1692,-31,57,36),(141,1758,-28,54,36),
                 (143,1797,-16,40,31),(142,1820,-3,25,21),(136,1831,5,1,2)]
        if s<0:
            rings = [(89,1432,-40,37,19),(113,1510,-39,46,40),(139,1567,-36,48,38),
                     (175,1618,-27,53,39),(224,1645,-24,51,40),(270,1630,-12,50,37),
                     (293,1582,6,51,39),(296,1516,16,59,39),(285,1440,27,58,37),
                     (260,1386,35,44,31),(236,1360,21,27,20),(224,1355,11,1,1)]
        white,mauve,deep = self.cream,self.mauve,self.plum
        pinna(out,s,rings,white,[mauve,white,white,white,white,white,mauve,0xAA8ACF]+[0x936CC3]*4,
              [deep,0xB25682,0xDC7796,0xF68C9A,0xF49CA8,0xFFB3AB,0xF88EAD,0xC865A2,deep,deep],tilt=.13,hollow=.5)
        if s>0:
            a = Atelier(out)
            for i in range(2):
                h=1608+i*21
                a.cut('Sun bangle',[(h-6,56,39,119+i*5,-35),(h-4,58,41,119+i*5,-35),
                     (h+5,59,41,119+i*5,-35),(h+7,56,38,119+i*5,-35)],
                     [0xDF8B52,self.gold,self.honey,0xFFEEAB],'head',n=24,shape=1,
                     bias=lambda j,t:(-13*sin(t+.1),0,0))

    def hair(self,out):
        milk,petal,lav,deep = self.cream,self.rose,self.mauve,self.plum
        bob(out,[deep,lav,lav,lav,0xC09BE2,0xAB89D2,deep,deep],
            [lav,0xFFE4DD,milk,0xFFDEDC,0xF7C0D1,lav,lav,0x9C7ABF],
            ends=[1323,1294,1265,1241,1235,1229,1240,1245,1262,1280,1327],radius=169)
        for s in (-1,1):
            locks(out,'Long curl',mirror([(74,1535,56,35,27),(128,1488,91,48,39),
                (152,1436,87,49,42),(146,1384,100,34,34),(150,1335,104,26,31),
                (174,1309,92,13,16),(194,1327,69,.5,.5)],s),[lav,milk,milk,0xFFE1CB,petal,lav,deep],detail=2)
            for i in range(3):
                y=1430-i*54
                x=175+i*7
                z=-16-i*11
                locks(out,'Rose braid',mirror([(x-12,y+48,z,21,23),(x+18,y+23,z,42,41),
                        (x+17,y-11,z,44,39),(x-2,y-39,z,25,22)],s),
                      [lav,0xFFDED4,petal,lav])
                locks(out,'Rose braid',mirror([(x+23,y+38,z+6,18,22),(x-4,y+13,z+27,35,26),
                    (x-5,y-21,z+27,38,30),(x+16,y-44,z,17,19)],s),
                      [lav,milk,0xFFDDC4,petal])
            locks(out,'Pony tassel',mirror([(200,1284,-47,19,24),(222,1252,-56,47,42),
                    (237,1201,-70,47,35),(203,1166,-97,24,18),(176,1173,-114,.5,.5)],s),
                    [deep,lav,0xFECCE4,lav,0xA477CB],detail=2)
            a = Atelier(out)
            a.cut('Braid tie',[(1256,19,23,s*199,-48),(1267,33,41,s*197,-39),
                  (1283,34,44,s*196,-39),(1297,24,33,s*193,-35)],
                  [deep,self.gold,self.honey,deep],'head',n=16,shape=1)
            stamp(a,'Hairbell',193*s,1273,7,17,17,self.gold)
            a.compass(193*s,1273,10,14,'head',self.cream)
        fringe(out,[
           [(-28,1533,8,20,14),(30,1553,75,74,50),(83,1514,123,63,45),
            (131,1449,124,44,31),(182,1428,94,25,18),(209,1455,44,.3,.3)],
           [(37,1536,12,20,13),(-31,1553,75,83,50),(-96,1514,104,62,45),
            (-132,1452,108,47,37),(-159,1404,103,24,18),(-189,1402,74,.3,.3)],
           [(5,1512,63,12,21),(-45,1543,119,45,44),(-87,1481,150,47,34),
            (-89,1432,157,38,22),(-65,1411,160,24,18),(-37,1416,164,.3,.3)],
           [(-18,1516,58,17,21),(18,1550,109,58,52),(85,1501,129,51,49),
            (106,1452,150,32,29),(107,1412,143,28,24),(87,1388,140,.6,.2)],
           [(-21,1540,65,16,24),(6,1543,131,47,61),(39,1495,172,51,34),
            (52,1432,170,39,29),(78,1403,158,20,17),(88,1411,157,.3,.3)],
           [(26,1537,68,22,28),(-27,1531,133,42,54),(-46,1477,174,42,33),
            (-27,1423,179,40,24),(7,1397,173,23,16),(35,1397,161,.6,.4)],
           [(3,1508,169,17,17),(5,1479,195,17,15),(13,1441,201,15,12),
            (32,1420,192,6,8),(58,1412,165,.3,.3)]
        ],[lav,milk,milk,0xFFE3DD,0xFFC0CE,lav],{6:[lav,self.sky,0xC8F9FF,self.sky,lav]})
        # Waxing crescent and a suspended north star. Culmination ribbon curls into the part.
        a = Atelier(out)
        moon = []
        for i in range(17):
            t = -.66 + 3.9*i/16
            w = .6+16*sin(pi*i/16)
            z = 166+11*sin(t)
            moon.append(((-111+44*cos(t),1451+47*sin(t),z),
                         (-111+(44-w)*cos(t),1451+(47-w)*sin(t),z+5)))
        a.tape('Crescent comb',moon,self.honey,'head',10,1)
        a.compass(-127,1442,178,25,'head',self.gold,depth=41)
        a.compass(-127,1442,180,15,'head',milk)
        locks(out,'Forelock',[(-19,1526,21,12,18),(12,1609,40,21,17),
              (54,1608,47,13,12),(73,1589,41,.4,.3)],[lav,milk,petal,lav],detail=2)

    def tail(self,out):
        a = Atelier(out)
        a.cut('Cotton tail',[(690,17,24,0,-181),(705,51,67,0,-186),(745,86,90,0,-180),
             (787,97,112,0,-165),(828,88,93,0,-161),(871,68,67,0,-168),
             (889,40,45,0,-180),(896,12,21,0,-193)],
              [self.plum,self.mauve,0xECD6F7,self.cream,0xFFF7EE,0xFFF7EE,self.cream,self.rose],
              'tail',n=20,shape=1,subdiv=2,bias=lambda i,t:(5*cos(t*5+i),5*sin(t*6),4*cos(t*6)))
        for s in (-1,1):
            locks(out,'Tuft',mirror([(42,779,-201,42,38),(67,823,-196,34,32),
                  (82,864,-197,16,19),(81,879,-183,.4,.6)],s),
                  [self.mauve,self.cream,0xFFFAF3,self.rose],'tail',across=(1,0,0))


class Yan:
    """Young river dragon. Swept golden antlers, jade scales and a long flame-tipped tail."""
    kind = 'yan'
    profile = skull([
        (1229,2,98,95,4,49,0),(1233,30,111,16,24,53,0),(1242,54,121,-30,39,55,1),
        (1257,75,130,-67,56,58,1),(1271,93,131,-82,67,57,3),(1283,115,132,-105,76,56,6),
        (1294,127,136,-112,79,54,5),(1306,137,139,-122,80,53,5),(1315,142,140,-128,75,50,5),
        (1324,147,141,-134,56,42,2),(1333,152,140,-142,31,30,1),(1342,155,140,-148,18,26,0),
        (1354,159,140,-151,12,25,0),(1372,161,143,-151,5,23,0),(1395,163,145,-154,2,26,0),
        (1424,161,143,-152,0,26,0),(1468,150,129,-143,0,26,0),(1503,118,104,-117,0,26,0),
        (1535,76,66,-77,0,26,0),(1551,35,33,-42,0,26,0),(1556,2,-4,-7,0,26,0)
    ],2.76)
    nose = None
    lips = 65,1276,1.2,9,3.4,3.5
    ink, glint = 0x0C182B,0xFFFCA1
    iris = [0xFFF986,0x92F9A6,0x1BD6B3,0x0B968E,0x074567,0x12304C,ink]
    rim = [0x4C943D,0x0F5951,ink]
    pupil = [0x11645F,0x0A3636,0x102942,ink]
    silk, foam, mint = 0xFFF1D6,0xDAFFEE,0x71E1C5
    green,teal,night = 0x168B7D,0x074A59,0x14213D
    bronze,gold,sun = 0xB44D24,0xFFA93D,0xFFF091

    def fur(self,x,y,t):
        grey = mix(0xB5E6DD,self.foam,smooth((y-1262)/77))
        c = mix(self.silk,grey,smooth((y-1288+x*.23)/64))
        scale = smooth((x-110+(y-1340)*.39)/54)
        c = mix(c,self.green,scale*.88)
        c = mix(c,self.teal,smooth((y-1370)/79)*.9)
        return mix(c,0xFF9D7F,.58*exp(-((x-89)/28)**2-((y-1312)/13)**2)*max(0,t))

    def marks(self,ink,sheet,side):
        ink('Brow',[(35,1381,1),(51,1384,7.6),(73,1396,8.7),(90,1403,6),(115,1407,.4)],
            0x103645,2.8,'brow')
        ink('Nostril',[(15,1306,.6),(18,1311,4),(22,1313,6),(25,1312,4),(29,1308,.5)],0x125357,3.6,None)
        ink('Bridge',[(13,1312,.5),(17,1316,1.8),(22,1318,2.2),(28,1316,.2)],0xFFF2A4,3.4,None)
        # Curving lacquer markings follow the z of each point, down to the lower cheek.
        ink('Vermilion',[(83,1323,.3),(96,1324,2.8),(108,1328,5),
             (119,1337,8),(128,1349,.3)],0xBF4530,2.7,None)
        for x,y,r,c in [(112,1318,6,self.gold),(123,1324,4,self.gold),(120,1308,3,self.bronze)]:
            sheet('Cheek scales',[(x-r*.8,y),(x,y+r),(x+r*.8,y),(x,y-r)],
                  [(0,1,2,3)],c,3.2,None)
        if side==1:
            sheet('Crown mark',[(0,1374),(6,1386),(0,1395),(-6,1386)],[(0,1,2,3)],self.gold,2.6,None)

    def ruff(self,out,s):
        for i,path in enumerate([
            [(115,1348,52,26,28),(152,1344,61,27,32),(185,1345,48,19,18),
             (208,1366,17,12,9),(206,1397,-13,.3,.5)],
            [(96,1322,63,26,26),(144,1317,71,32,41),(176,1319,61,19,22),
             (213,1330,36,13,13),(229,1354,-25,.5,.4)],
            [(96,1291,53,18,22),(124,1292,58,27,41),(152,1285,46,22,15),
             (182,1287,21,13,11),(198,1314,-26,.4,.5)],
        ]):
            locks(out,'Gill • soft fin',mirror(path,s),[self.teal,self.green,self.mint,self.foam,self.sun] if i==0 else
                  [self.green,self.foam,self.silk,self.mint,self.green],detail=2)
        locks(out,'River whisker',mirror([(32,1299,196,2.4,2.8),(54,1300,182,2.9,2.9),
              (77,1290,172,2.75,2.5),(121,1276,147,2.45,2.5),(167,1269,130,2.15,2.2),
              (207,1287,114,1.55,1.6),(225,1321,109,.3,.5)],s),
              [self.green,self.teal,self.green,self.gold,self.sun,self.gold,self.green],detail=2)
        # A fine gold tongue beneath each cheek breaks up the light fur in profile.
        locks(out,'Gill • crest',mirror([(121,1335,84,4,3),(162,1330,93,7,6),
              (199,1343,65,6,5),(216,1362,14,.4,.4)],s),[self.bronze,self.sun,self.gold,self.bronze])

    def ears(self,out,s):
        pinna(out,s,[(82,1400,-32,25,23),(142,1417,-46,62,41),(186,1445,-48,67,33),
              (235,1486,-71,58,27),(268,1516,-86,34,24),(286,1547,-111,13,12),(291,1572,-139,1,1)],
              self.mint,[self.night,self.teal,self.green,self.green,self.mint,self.gold],
              [self.teal,0x663E44,0x9C5241,0xF48958,0xFFDD76],tilt=.07,hollow=.46)
        for j in range(2):
            x=144+j*30
            locks(out,'Ear streamer',mirror([(x-24,1422,-47,21,22),(x+9,1453,-23,24,16),
                  (x+44,1479-j*21,-20,19,13),(x+73,1525-j*18,-49,.4,.5)],s),
                  [self.teal,self.green,self.foam,self.mint])
        # Antler tines lean away from the crest in profile; enclose the root of
        # the branch in the beam with a thick lap and a colour gradient.
        locks(out,'River antler',mirror([(73,1497,-3,23,27),(97,1552,4,32,33),
              (125,1584,7,32,31),(157,1604,-12,28,25),(182,1629,-42,23,21),
              (187,1668,-67,17,16),(178,1704,-76,10,11),(185,1737,-61,.5,.4)],s),
              [self.teal,self.bronze,self.gold,self.sun,0xFFDA7F,self.gold,self.bronze,0x652734],detail=2)
        locks(out,'Antler • tine',mirror([(113,1565,2,16,19),(143,1596,-3,25,24),
              (147,1639,14,17,14),(125,1668,18,11,10),(108,1699,4,.5,.4)],s),
              [self.bronze,0xFFD072,self.sun,self.gold,self.bronze],detail=2)
        locks(out,'Antler • spur',mirror([(158,1608,-22,13,19),(178,1625,-45,18,19),
              (215,1641,-84,16,11),(251,1671,-109,.3,.4)],s),
              [self.gold,0xFFDA7F,self.gold,self.bronze],detail=2)

    def hair(self,out):
        ink,green,teal,mint,snow = self.night,self.green,self.teal,self.mint,self.foam
        # Swept-back mane. The broken silhouette is longer over the nape and
        # upper spine, with shorter blades in front of and behind each ear.
        for i in range(13):
            angle=radians(-85+i*14)
            u,v = sin(angle),-cos(angle)
            h=1272+42*abs(u)-38*cos(i*2.7)
            for j in range(2):
                q=h+j*78
                path=[(26,1524,0,24,22),(86,1553+8*j,-5,54,48),(151,1489+22*j,2,57,40),
                      (161+12*j,1421+j*38,12,47,43),(156+37*j,q+67,8,46,34),
                      (173+48*j,q+21,-3,31,22),(207+39*j,q+6,-12,14,12),
                      (244+19*j,q+18,-22,.4,.4)]
                locks(out,'Tidal mane',[(u*r-v*d,y,v*r+u*d,w,z) for r,y,d,w,z in path],
                      [teal,green,teal,teal,ink,ink,teal,green] if not j else
                      [teal,green,green,teal,teal,green,mint,snow],across=(-v,0,u))
        for s in [-1,1]:
            locks(out,'Temple curl',mirror([(30,1520,34,21,21),(97,1504,88,49,47),
                  (153,1460,76,52,40),(163,1402,74,39,36),(141,1360,94,21,17),
                  (117,1354,113,.4,.4)],s),[teal,green,teal,ink,teal,mint],detail=2)
        fringe(out,[
            [(2,1535,41,41,33),(-64,1558,62,53,49),(-133,1511,95,61,44),(-170,1461,81,44,36),
             (-192,1453,64,32,24),(-231,1475,8,.4,.4)],
            [(-12,1535,35,38,27),(66,1552,63,73,57),(125,1499,96,64,47),
             (162,1456,98,34,33),(199,1440,70,25,20),(235,1467,24,.4,.4)],
            [(23,1531,49,19,14),(-38,1554,111,59,49),(-108,1490,138,46,44),
             (-127,1429,124,31,38),(-129,1384,117,20,16),(-115,1358,113,.4,.4)],
            [(-15,1527,58,18,18),(16,1560,106,61,51),(74,1516,151,56,40),
             (99,1450,146,39,35),(123,1424,133,23,19),(171,1416,94,.5,.5)],
            [(20,1521,74,15,18),(-14,1555,118,52,47),(-59,1512,167,51,36),
             (-79,1443,160,35,27),(-90,1419,155,18,12),(-117,1410,134,.3,.3)],
            [(-18,1537,71,21,16),(17,1543,129,46,51),(55,1495,171,52,38),
             (43,1432,174,38,29),(23,1403,166,24,15),(33,1362,162,.4,.4)],
            [(11,1531,119,18,12),(-19,1510,171,25,33),(-27,1478,193,22,25),
             (-18,1432,192,16,17),(-28,1402,165,.4,.4)],
        ], [ink,green,teal,ink,teal,green],{4:[teal,mint,green,teal,green,mint],
            6:[teal,mint,snow,mint,green]})
        for s in (-1,1):
            locks(out,'Foam curl',mirror([(15,1504,15,18,19),(32,1555,35,27,31),
                  (56,1609,11,25,28),(65,1636,-43,14,13),(42,1629,-110,.4,.4)],s),
                  [teal,green,mint,snow,snow],detail=2)
        a = Atelier(out)
        a.compass(-108,1462,172,31,'head',self.gold,(.56,-.11),22)
        a.compass(-108,1462,175,20,'head',self.sun,(.56,-.11),19)
        for x,y,z in [(-76,1434,185),(-141,1486,133)]:
            a.compass(x,y,z,13,'head',self.gold,(.46,-.02),21)

    def tail(self,out):
        # Long tapered taper with a pale belly, dark dorsal stripe and paired fins.
        path = [(773,-62,62),(776,-140,81),(739,-208,88),(674,-303,90),
                (638,-413,86),(630,-546,71),(664,-661,62),(732,-746,56),
                (817,-773,46),(902,-754,38),(970,-707,29),(1024,-651,21),(1064,-621,7)]
        n=20
        v,c = [],[]
        for i,(y,z,r) in enumerate(path):
            prev,nxt = path[max(0,i-1)],path[min(len(path)-1,i+1)]
            dy,dz = nxt[0]-prev[0],nxt[1]-prev[1]
            norm = sqrt(dy*dy+dz*dz)
            for j in range(n):
                t=2*pi*j/n
                k = min(j,n-j)
                w = r*(1+.022*cos(t*6))
                v.append((r*sin(t)*.001,(y-w*cos(t)*dz/norm)*.001,(z+w*cos(t)*dy/norm)*.001))
                col = self.silk if k>=8 else self.gold if k==7 else self.mint if k==6 else self.teal if k<4 else self.green
                c.append(col)
        out.add('Dragon tail',v,grid(n,len(path)),c,'tail',subdiv=2)
        for i,(y,z,r) in enumerate(path[2:9]):
            a = -.55+i*.32
            def ridge(f,h):
                return (y+r*cos(a)*f+sin(a)*h, z+r*sin(a)*f-cos(a)*h)
            locks(out,'Dorsal scale',[(0,*ridge(f,h),w,d) for f,h,w,d in
                  [(.38,-9,21,41),(1,15,25,46),(1.49,42,15,33),(1.68,91,.5,.5)]],
                  [self.teal,self.green,self.mint,self.sun],'tail',1,across=(1,0,0))
        for i,x in enumerate([-1,0,1]):
            locks(out,'Plume',[(0,944,-733,24,26),(34*x,1003,-681,46,52),
                   (51*x,1076,-646,56,66),(49*x,1138,-672,37,42),(37*x,1218-56*abs(x),-747,.5,.5)],
                   [self.teal,self.green,self.mint,self.foam,self.sun] if i!=1 else
                   [self.green,self.mint,self.sun,self.gold,self.bronze],'tail',2,across=(1,0,0))
