"""Lagoon cast: a feathered flight silhouette and an amphibian with frilled gills."""
from math import pi, sin, cos, exp
from portrait import grid, locks, mix
from cast_portraits import mirror, skull, stamp
from outfit import Atelier, smooth


class Kingfisher:
    kind='sora'
    profile=skull([
        (1217,2,49,41,0,38,0),(1222,41,96,-35,4,48,1),(1237,84,123,-89,7,56,1),
        (1258,116,135,-121,9,60,2),(1280,138,141,-143,11,64,3),(1292,153,145,-151,13,64,2),
        (1309,164,147,-159,12,62,2),(1321,171,148,-164,15,57,1),(1331,173,148,-165,11,48,0),
        (1345,174,148,-168,6,44,0),(1359,174,148,-171,3,40,0),(1379,173,147,-171,2,39,0),
        (1398,170,145,-169,1,33,0),(1428,162,139,-167,0,32,0),(1467,150,124,-149,0,31,0),
        (1504,131,104,-118,0,29,0),(1535,83,65,-82,0,29,0),(1553,31,23,-29,0,29,0),
        (1557,2,-3,-8,0,25,0)
    ],2.1)
    ink,glint=0x090F2A,0xFFFF9E
    navy,marine,aqua,sky,cream=0x0E2650,0x086CB4,0x09C1CB,0x88F7F5,0xFFF8DC
    red,orange,gold=0xCC4324,0xFF8627,0xFFC539
    rim=[0xEA6524,0xA42121,ink]
    iris=[0xFFFF81,0xFDCF2E,0xFF9726,0xE95B0E,0x9D271F,0x551533,ink]
    pupil=[0x83331D,0x282035,ink,ink]
    nose=None

    def fur(self,x,y,t):
        c=mix(self.marine,self.aqua,smooth((y-1359)/100))
        c=mix(c,0x193869,1-smooth((abs(y-1351-.12*(x-75))-28)/16))
        c=mix(c,self.cream,(1-smooth((y-1314+x*.12)/22))*smooth((t+.68)/.82))
        cheek=smooth((x-95)/55)*(1-smooth((abs(y-1314)-9)/21))
        return mix(c,self.orange,cheek)

    def marks(self,ink,sheet,side):
        ink('White brow',[(31,1382,1),(47,1390,7),(68,1396,10),
                           (98,1401,7),(136,1404,.3)],self.sky,3,'brow')
        ink('Dash',[(81,1322,.5),(96,1326,4),(112,1334,6),(144,1340,.6)],self.aqua,3,None)
        for j in range(3):
            ink('Short feather',[(110+j*9,1370+j*4,1.2),(121+j*9,1376+j*4,4.4)],self.cream,2.8,None)

    def bill(self,out):
        # The lower mandible rotates about the hinge; the upper ridge is fixed.
        # A shallow mouth floor covers the opening from both oblique directions.
        poses={'happy':.116,'surprised':.207,'angry':-.009,'aa':.235,
               'ih':.082,'oh':.155,'ou':.09,'ee':.125}
        n=24
        for part,rows in (
            ('Upper',[(117,1302,66,27),(143,1305,63,37),(157,1305,54,39),
                      (176,1302,43,36),(217,1299,32,29),(261,1295,18,19),
                      (282,1291,10,12),(296,1287,4,6),(300,1284,1,1)]),
            ('Lower',[(115,1298,60,16),(143,1301,61,21),(168,1299,48,25),
                      (208,1296,34,21),(246,1293,23,15),(273,1289,13,10),
                      (288,1286,4,5),(292,1284,1,1)]),
            ('Tongue',[(135,1301,41,3),(170,1300,42,5),(211,1296,29,4),
                       (246,1292,17,4),(273,1289,1,2)])):
            def shape(angle):
                verts,colors=[],[]
                for j,(z,y,w,h) in enumerate(rows):
                    for i in range(n):
                        t=2*pi*i/n
                        x=w*sin(t)
                        top=cos(t)
                        if part=='Upper':
                            v=y+h*max(0,top)**1.4+2.5*min(0,top)+3*(x/66)**2
                            col=mix(self.orange,self.gold,max(0,top))
                            col=mix(col,0xFFF099,smooth((top-.83)/.15))
                            if j>5: col=mix(col,self.red,.39)
                            if top<-.05: col=0x57263C
                        elif part=='Lower':
                            v=y+h*min(0,top)+.8*max(0,top)+3*(x/66)**2
                            col=mix(self.red,0xF4742E,-top) if top<0 else 0x722438
                        else:
                            v=y+h*top
                            col=0xFF7174 if top>0 else 0xAA3048
                        r=angle*(.76 if part=='Tongue' else 1)
                        a,b=v-1303,z-132
                        verts.append((.001*x,.001*(1303+a*cos(r)-b*sin(r)),.001*(132+a*sin(r)+b*cos(r))))
                        colors.append(col)
                return verts,colors
            v,colors=shape(0)
            faces=grid(n,len(rows))+[tuple(reversed(range(n))),tuple(range(len(v)-n,len(v)))]
            out.add('Bill • '+part,v,faces,colors,'head',subdiv=1,
                    morphs={} if part=='Upper' else {k:shape(a)[0] for k,a in poses.items()})
        for s in (-1,1):
            locks(out,'Nares',mirror([(25,1331,170,1,1),(27,1329,177,2.5,2.5),
                  (28,1326,185,2.2,2.6),(29,1322,191,.4,.5)],s),[self.red,0x622138,self.red,self.orange])

    def ruff(self,out,s):
        for j in range(4):
            y=1371-j*32
            path=[(105,y+2,54,29,36),(154,y,30,39,54),(191-j*7,y+3,-27,31,36),
                  (219-j*10,y+21,-95,21,18),(245-j*11,y+52,-180,1,1)]
            palette=[
                [self.navy,self.navy,self.marine,self.aqua,self.sky],
                [self.navy,self.navy,self.navy,self.marine,self.aqua],
                [self.red,self.orange,self.gold,self.cream,self.sky],
                [self.cream,self.cream,self.cream,self.sky,self.aqua]
            ][j]
            locks(out,'Ear coverts',mirror(path,s),palette,detail=2,across=(.1,1,0))
        for j in range(2):
            locks(out,'Throat',mirror([(42+j*36,1269,62,34,48),(62+j*33,1246,49,37,48),
                  (79+j*33,1219+j*12,15,26,28),(106+j*26,1194+j*14,-20,1,1)],s),
                  [self.cream,self.cream,0xFFE2A5,self.orange])

    def ears(self,out,s):
        # Long swept plumes occupy the silhouette normally reserved for animal ears.
        for i in range(3):
            x=108+i*19
            locks(out,'Flight crest',mirror([(x,1420-i*32,-22,39,33),
                  (x+26,1484-i*46,-69,49,51),(x+57,1534-i*53,-146,36,39),
                  (x+83,1547-i*52,-215,21,27),(x+145-i*27,1596-i*48,-276+i*20,.5,.5)],s),
                  [self.navy,self.marine,self.aqua,self.sky,self.cream] if i!=1 else
                  [self.ink,self.navy,self.navy,self.marine,self.aqua],detail=2,across=(1,0,0))

    def hair(self,out):
        a=Atelier(out)
        for i in range(9):
            t=(i-4)/4
            x=153*t
            h=1634-90*t*t
            locks(out,'Primaries',[(.63*x,1464,77,29,24),(.8*x,1528-45*t*t,75,47,49),
                  (.98*x,h-20,-16,43,59),(x,h,-118,41,44),
                  (1.12*x,h+11,-189,36,32),(1.17*x,h+4,-260,26,16),(1.2*x,h+22,-335+104*abs(t),.5,.5)],
                  [self.ink,self.marine,self.aqua,self.sky,self.aqua,self.marine,self.navy] if i%2==0 else
                  [self.navy,self.marine,self.marine,self.marine,self.marine,self.aqua,self.sky],detail=2,across=(1,0,0))
        for j in range(3):
            for i in range(7):
                x=(i-3)*43
                h=1243+j*69+abs(i-3)*12
                locks(out,'Nape coverts',[(x*.73,1443+j*28,-53,33,47),(x,1400+j*38,-131,39,61),
                      (x*1.17,h+81,-158,39,41),(x*1.24,h+32,-187,28,20),(x*1.31,h,-231,.5,.5)],
                      [self.ink,self.navy,self.marine,self.aqua,self.sky] if j else
                      [self.ink,self.navy,self.navy,self.marine,self.aqua],across=(1,0,0))
        a.cut('Flight goggles • strap',[(1419,160,160,0,-14),(1424,189,194,0,-15),
              (1455,189,195,0,-17),(1463,182,184,0,-16),(1467,154,155,0,-13)],
              [self.ink,self.navy,self.navy,self.gold,self.ink],'head',n=32,
              bias=lambda i,t:(9*cos(t),0,-73*smooth(-cos(t)*1.35)))
        # Bulged, gold-rimmed lenses with separate leather pads.
        for s in (-1,1):
            rings=[];colors=[]
            for w,h,z,col in [(58,46,116,self.ink),(84,65,131,self.navy),(84,64,155,self.ink),
                     (81,62,169,self.orange),(78,59,176,self.gold),(66,49,182,self.gold),
                     (63,46,181,self.ink),(60,43,181,self.navy),(47,36,196,self.marine),
                     (30,21,202,self.aqua),(4,4,203,self.marine)]:
                ring=[]
                for i in range(32):
                    t=2*pi*i/32
                    x=86+sin(t)*w
                    ring.append((x*s,1468+cos(t)*h-.11*(x-86),z-.42*(x-86)))
                    colors.append(mix(col,self.sky,.4*max(0,cos(t-.5))) if z>181 else col)
                rings.append(ring)
            a.sew('Flight goggles • lens',rings,colors,'head',subdiv=2)
            for i in range(2):
                x=s*86-16+16*i
                stamp(a,'Specular',x,1486-7*i,203-s*(x-s*86)*.42,10-i*6,6-i*3,0xB1FEFC,
                      slope=-s*.42,bone='head')
        a.badge('Goggles • bridge',[(-16,1446,211),(-22,1472,210),(0,1482,207),
               (22,1472,210),(16,1446,211),(0,1453,209)],self.navy,'head',25)

    def tail(self,out):
        for layer in range(2):
            for i in range(-3+layer,4-layer):
                x=i*71
                h=550+layer*68+14*abs(i)
                z=-780+42*abs(i)+59*layer
                locks(out,'Rudder feather',[(0,797,-88,22,21),(x*.26,758+layer*51,-192,52,42),
                    (x*.6,667+layer*58,-389,64,38),(x*.89,h,-594+33*abs(i),56,30),
                    (x,h-24,z+86,43,26),(x*1.03,h-22,z+49,30,19),(x*1.06,h,z,.4,.4)],
                      [self.ink,self.navy,self.marine,self.aqua,self.sky,self.cream,self.gold] if layer else
                      [self.ink,self.navy,self.marine,self.navy,self.marine,self.aqua,self.sky],
                      bone='tail',across=(1,0,0))


class Axolotl:
    kind='puff'
    # Flat broad maxilla, full lower cheeks, no external muzzle or nasal tip.
    profile=skull([
        (1214,2,31,20,0,54,0),(1217,56,90,-61,0,56,0),(1223,97,118,-99,1,60,0),
        (1235,134,136,-120,3,67,0),(1257,169,149,-133,5,81,0),
        (1282,193,158,-144,6,88,0),(1301,201,159,-150,6,79,0),
        (1317,203,157,-155,7,68,0),(1333,202,156,-167,5,71,0),(1350,201,155,-169,2,68,0),
        (1374,199,153,-167,0,55,0),(1399,196,150,-164,0,52,0),
        (1422,191,144,-155,0,50,0),(1454,178,131,-142,0,48,0),
        (1484,156,114,-123,0,45,0),(1509,126,91,-99,0,38,0),
        (1526,88,64,-71,0,29,0),(1537,41,28,-37,0,27,0),(1540,2,1,-5,0,27,0)
    ],2.6)
    rose,berry,coral,petal,blush=0xE93664,0xB02159,0xFF7091,0xFFBDB7,0xFFDEE1
    aqua,pool,foam=0x26CDD1,0x0790B0,0x96FFEF
    cream,sun,tinge=0xFFF9E5,0xFFE965,0xFF9275
    ink,glint=0x302449,0x8FF9FE
    rim=[0x882F79,0x541E51,ink]
    iris=[0xFF97D8,0xDD69B3,0x91519A,0x623C78,0x493463,0x311F51,ink]
    pupil=[0x814682,0x47356D,0x29204C,0x201E4C,ink]
    nose=None
    lips=64,1293,-1.6,14,0,5.3

    def fur(self,x,y,t):
        c=mix(self.blush,self.petal,.83*smooth((y-1340)/155))
        c=mix(c,self.coral,smooth((.13-t)/.96)*.45)
        c=mix(c,self.cream,(1-smooth((y+14*sin(.032*x)-1288)/86))*smooth((t+.55)/1.1))
        c=mix(c,self.tinge,.86*exp(-((x-128)/35)**2-((y-1309)/17)**2)*smooth(t))
        return mix(c,self.blush,smooth((y-1460)/90)*smooth((60-x)/37))

    def marks(self,ink,sheet,side):
        ink('Gill • brow',[(72,1401,.5),(79,1405,5),(88,1409,7),(98,1409,7),
                          (107,1407,5),(115,1405,1)],self.rose,2.7,'brow')
        ink('Nares',[(13,1321,1),(16,1318,5),(18,1318,4.2),(20,1318,1)],self.berry,2.6,None)
        for j in range(3):
            x=113+j*12
            y=1306+j*2
            ink('Flush',[(x,y,1),(x+3,y+4,3.6),(x+7,y+8,1)],self.rose,2.6,None)
        for x,y,w,h in [(144,1390,6,5),(162,1380,4,4),(155,1372,3,3),
                        (36,1453,5,4),(21,1444,3,2)]:
            pts=[(x,y)]+[(x+w*cos(i*pi/7),y+h*sin(i*pi/7)) for i in range(14)]
            sheet('Pearl fleck',pts,[(0,i,i%14+1) for i in range(1,15)],self.cream,2.8,None)

    def ruff(self,out,s):
        # Soft folds at the base of the gill arches.
        for k in range(2):
            locks(out,'Gill • fold',mirror([(155,1264,7-k*44,5,4),
                  (182,1294,18-k*44,14,19),(191,1346,10-k*33,16,21),
                  (184,1396,17-k*44,16,20),(159,1445,15-k*44,4,5)],s),
                  [self.blush,self.coral,self.petal,self.coral,self.blush],detail=2)

    def ears(self,out,s):
        # Each branch carries a central rachis, broad membrane and a fringe
        # of finger-like filaments. Bend the upper branch back from the face.
        for j,(x,y,t,length,dz) in enumerate([(139,1423,1.05,182,-92),
                (173,1368,.26,153,-57),(156,1302,-.43,140,-22)]):
            def gill(u,v,z,r,d):
                a=u*length
                h=v+19*sin(pi*u)-11*u**3
                return (s*(x+a*cos(t)-h*sin(t)),y+a*sin(t)+h*cos(t),-2+dz*u+z,r,d)
            locks(out,'Gill • membrane',[gill(u,0,0,w,d) for u,w,d in
                [(0,10,10),(.16,21,21),(.4,29,26),(.71,31,23),(.87,28,22),(.97,14,12),(1,2,2)]],
                  [self.blush,self.berry,self.rose,self.coral,self.coral,self.petal,self.cream],detail=2)
            locks(out,'Gill • rachis',[gill(u,1,z,w,d) for u,z,w,d in
                [(.03,10,2,3),(.25,17,12,11),(.57,22,9,9),(.86,20,6,5),(.93,16,.2,.2)]],
                  [self.petal,self.berry,self.rose,self.rose,self.coral],detail=2)
            for edge in (-1,1):
                for i in range(4):
                    u=.18+i*.165
                    reach=(40+12*sin(i*pi*.27))*(.86 if j==2 else 1)
                    path=[gill(u,edge*12,0,7,6),gill(u+.04,edge*28,-1,13,12),
                          gill(u+.095,edge*reach,-4,16,13),gill(u+.166,edge*(reach+5),-4,11,9),
                          gill(u+.205,edge*(reach+6),0,2,2)]
                    locks(out,'Gill • filament',path,[self.berry,self.rose,
                          self.coral if i%2 else 0xFF5476,self.petal,self.cream],detail=1)

    def hair(self,out):
        # A rippling dorsal crest splits into two small wave tips.
        for i,(x,h) in enumerate([(-51,1596),(-2,1641),(39,1573)]):
            locks(out,'Dorsal crest',[(x,1469,55,15,23),(x,1517,65,39,42),
                  (x+19,h-33,47,44,39),(x+36,h,17,31,34),
                  (x+29,h+8,-28,16,28),(x-4,h-12,-60,.8,.8)],
                  [self.petal,self.coral,self.rose,self.coral,self.petal,self.cream],detail=2,
                  across=(1,0,0))
        locks(out,'Dorsal fold',[(18,1561,32,21,35),(10,1552,-36,42,48),(8,1506,-121,42,51),
              (4,1416,-166,35,43),(1,1315,-167,24,26),(0,1243,-128,4,5)],
              [self.petal,self.coral,self.rose,self.coral,self.petal,self.blush],detail=2,
              across=(1,0,0))
        # Starfish barrette, with the five padded arms bent over the dome.
        for j in range(5):
            t=j*2*pi/5-.27
            def ray(radius,w,d):
                x=-104+sin(t)*radius
                y=1462+cos(t)*radius
                z=124+.5*(x+104)-.52*(y-1462)-radius**2*.003
                return (x,y,z,w,d)
            locks(out,'Starfish',[ray(0,12,13),ray(12,19,17),ray(29,12,14),ray(44,8,8),ray(48,2,2)],
                  [0xFF7619,0xFFBE2A,self.sun,0xFFDA39,0xFF9126],detail=2)
        stamp(Atelier(out),'Starfish • bead',-104,1462,142,9,10,self.cream,bone='head')

    def tail(self,out):
        # One thick water rudder enclosed by a continuous, two-sided fin.
        rows=[(0,799,-96,35,47),(0,757,-149,85,82),(-23,671,-248,104,85),
              (-60,599,-384,108,88),(-91,580,-510,104,85),(-111,612,-637,83,75),
              (-118,687,-746,64,63),(-106,772,-822,43,48),(-78,847,-861,23,28),(-53,888,-865,2,2)]
        locks(out,'Tail • core',rows,[self.rose,self.coral,self.blush,self.blush,self.petal,
              self.coral,self.coral,self.rose,self.petal,self.cream],bone='tail',across=(1,0,0),detail=2)
        for edge in (-1,1):
            fin=[]
            for i,(x,y,z,w,d) in enumerate(rows):
                r=sin(pi*i/(len(rows)-1))**.68
                prev=rows[max(0,i-1)]
                nxt=rows[min(len(rows)-1,i+1)]
                a=prev[2]-nxt[2]
                b=nxt[1]-prev[1]
                delta=edge*(d+.12*r*70)/(a*a+b*b)**.5
                fin.append((x,y+a*delta,z+b*delta,4+23*r,6+r*(53+24*sin(i*1.8))))
            locks(out,'Tail • ribbon',fin,[self.berry,self.rose,self.coral,self.petal,self.coral,self.rose,
                  self.coral,self.petal,self.coral,self.cream],bone='tail',across=(1,0,0),detail=2)
