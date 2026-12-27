"""Four terrestrial portraits. Body and armature grading takes place after posing the lids."""
from math import pi, sin, cos, exp
from portrait import locks, mix
from cast_portraits import pinna, mirror, stamp, skull, nose, fringe
from outfit import smooth, Atelier
import expedition_outfits as suits
from lagoon import Kingfisher, Axolotl


def spot(sheet,x,y,r,h,dye,tilt=0):
    center=(x,y)
    pts=[center]+[(x+r*cos(i*pi/7),y+h*sin(i*pi/7)+tilt*r*cos(i*pi/7)) for i in range(14)]
    sheet('Fur marking',pts,[(0,i,i%14+1) for i in range(1,15)],dye,2.6,None)


def sweep(out,name,path,colors,detail=2):
    locks(out,name,path,colors,bone='tail',across=(1,0,0),detail=detail)


class Bear:
    kind='ishi'
    # Broad parietals, a flat brow and two cushions of cinnamon above the chin.
    profile=skull([
        (1229,2,42,36,1,45,0),(1232,52,101,-37,8,56,0),(1239,91,122,-79,17,62,2),
        (1255,124,138,-108,27,71,5),(1271,148,143,-126,38,72,8),
        (1288,166,148,-140,45,70,12),(1307,181,150,-154,49,68,12),
        (1321,189,149,-162,47,61,6),(1334,192,149,-168,31,56,3),
        (1349,192,149,-170,16,45,0),(1364,190,150,-171,6,40,0),
        (1386,188,151,-172,1,38,0),(1415,184,153,-171,0,38,0),
        (1451,174,146,-163,0,38,0),(1496,150,123,-145,0,38,0),
        (1530,115,96,-114,0,38,0),(1555,68,57,-69,0,38,0),(1568,3,-2,-8,0,38,0)
    ],2.42)
    cocoa, roast, syrup, toast, butter=0x502C35,0x783D32,0xB86137,0xE68D4A,0xFFDA99
    ink, glint=0x2F1925,0xFFE18A
    iris=[0xFFCD62,0xC27832,0x944F30,0x68312C,ink,ink]
    rim=[0x914632,0x471E22,ink]
    pupil=[0x62302B,0x351724,0x1D1520,0x241323]
    nose=[(1306,1,202,3,ink),(1308,9,205,8,ink),(1315,21,205,13,0x301B29),
          (1323,25,202,15,cocoa),(1329,21,201,13,0x885256),(1332,14,200,9,0xC38573),(1332,2,199,3,cocoa)]
    lips=47,1280,6,11,-1.3,3.7

    def fur(self,x,y,t):
        c=mix(self.roast,self.syrup,smooth((y-1240)/100))
        base=mix(c,self.toast,smooth((t-.1)/.68)*.81)
        pad=1-smooth(((x/103)**2+((y-1292)/72)**2-.81)*2.8)
        cheek=exp(-((x-126)/30)**2-((y-1320)/18)**2)
        return mix(mix(base,self.butter,pad*smooth((t-.22)/.26)),0xFC7764,.88*cheek*max(0,t))

    def marks(self,ink,sheet,side):
        spot(sheet,78,1398,21,8,self.butter,.08)
        ink('Soft brow',[(54,1393,.5),(65,1399,6),(81,1402,7),(97,1401,5),(105,1398,.5)],self.roast,3.2,'brow')
        for x,y in [(45,1300),(62,1305),(55,1293)]:
            spot(sheet,x,y,1.7,1.5,self.syrup)
        for i in range(3):
            x=115+7*i
            ink('Blush',[(x,1323,2),(x+4,1329,3)],0xFCA976,2.8,None)

    def ruff(self,out,s):
        pass

    def ears(self,out,s):
        pinna(out,s,[(140,1421,-18,32,22),(160,1448,-20,58,39),(179,1474,-14,70,43),
                    (191,1498,-12,71,44),(202,1523,-15,62,40),(214,1547,-21,44,33),
                    (220,1558,-23,22,18),(223,1563,-26,1,2)],
              self.toast,[self.roast,self.syrup,self.syrup,self.syrup,self.toast],
              [self.roast,self.cocoa,0x9E453D,0xBC5952,0xB95A55,0x793236],tilt=.08,hollow=.85)
        for i in range(2):
            locks(out,'Ear biscuit',mirror([(151+26*i,1457,-2,19,17),(161+22*i,1476,7,23,16),
                  (176+22*i,1494,9,13,9),(197+20*i,1495+i*9,6,1,1)],s),
                  [self.roast,self.toast,self.butter,0xFFEAAD])

    def hair(self,out):
        a=Atelier(out)
        # A row of scalloped curls follows the temple, leaving the cheeks unobstructed.
        for i in range(16):
            t=2*pi*(i+.16)/16
            x,z=sin(t),cos(t)
            low=1416+52*.5*(1+z)+11*sin(4*t)-34*max(0,z)
            path=[(100*x,1516,99*z,30,17),(159*x,1490,141*z,47,33),
                  (170*x+8*z,low+34,146*z,46,35),(175*x+15*z,low+8,149*z,35,24),
                  (172*x+24*z,low,144*z,7,4)]
            locks(out,'Cinnamon curl',path,[self.cocoa,self.roast,self.syrup,self.roast,self.cocoa],across=(z,0,-x))
        fringe(out,[
            [(-6,1511,105,34,22),(-12,1492,150,58,37),(8,1456,173,52,37),
             (45,1443,175,33,30),(64,1461,166,17,13),(57,1476,158,1,1)],
            [(-53,1490,123,23,20),(-70,1460,149,36,24),(-62,1430,159,32,19),
             (-37,1411,162,13,15),(-19,1429,158,1,1)]
        ],[self.cocoa,self.roast,self.syrup,self.toast,self.butter,self.toast],{})
        # Tilted pleated toque. The crest swells to one side above its rolled band.
        def tilt(x,y,z):
            return x-14,y+x*.15-z*.042,z-19
        a.cut('Toque • welt',[(1478,138,132,0,-2),(1482,163,162,0,-4),(1498,171,166,0,-5),
              (1516,169,167,0,-6),(1523,172,167,0,-7),(1536,167,158,0,-7)],
              [0x854534,0xF3BB62,0xFFF0CA,0xFFFCF0,0xF8C876,0xB65D2C],'head',n=36,fit=tilt,subdiv=2)
        a.cut('Toque • gathered linen',[(1512,143,141,0,0),(1528,182,172,0,0),
              (1560,198,178,-7,0),(1602,190,169,-17,-3),(1640,151,142,-30,-2),
              (1659,83,88,-39,-10),(1656,12,18,-42,-15)],
              [0xC48752,0xFFE0B2,0xFFEDC9,0xFFF9E9,0xFFFBF6,0xFFF3DA,0xE1B986],
              'head',n=64,subdiv=2,fit=tilt,
              bias=lambda i,t:(9*sin(7*t+i*.54),8*cos(11*t+.2*i),9*cos(11*t+.2*i)))
        # Wheat pin, set into the hat band.
        for i in range(3):
            for s in (-1,1):
                x=63+i*7
                y=1496+i*11
                locks(out,'Wheat pin',[(x,y,145-i*2,1,2),(x+s*6,y+4,149-i*2,6,4),
                      (x+s*10,y+9,148-i*2,5,4),(x+s*12,y+14,147-i*2,.4,.4)],
                      [self.roast,0xE59028,0xFFBC3C,0xFFF8A3])

    def tail(self,out):
        sweep(out,'Pom',[(0,785,-86,28,28),(0,812,-123,64,49),(0,832,-163,76,67),
              (0,837,-193,59,60),(0,842,-211,18,27),(0,842,-218,1,1)],
              [self.cocoa,self.roast,self.syrup,self.toast,0xF7AA69,self.toast])


class Wolf:
    kind='saku'
    # A long, almost level nasal bridge cuts into the brow. The occiput slopes
    # towards the nape, with a second contour of coarse guard hairs behind.
    profile=skull([
        (1214,2,113,103,3,44,0),(1217,30,116,41,37,55,1),(1228,55,127,-13,56,60,1),
        (1241,79,132,-43,70,64,3),(1259,101,134,-81,87,63,4),(1274,118,135,-99,100,60,6),
        (1290,131,137,-120,110,57,7),(1304,144,138,-134,110,55,6),(1317,152,138,-144,93,50,2),
        (1330,156,139,-148,63,39,0),(1342,158,139,-154,31,30,0),(1352,158,137,-156,19,26,0),
        (1364,159,138,-159,13,25,0),(1385,164,146,-161,4,23,0),(1408,162,147,-156,1,25,0),
        (1440,157,136,-151,0,25,0),(1478,142,113,-143,0,25,0),(1519,88,82,-100,0,25,0),
        (1543,41,36,-54,0,25,0),(1547,2,-5,-9,0,25,0)
    ],2.65)
    ink, glint=0x0D1223,0x84FBFA
    navy,steel,ash,silver,ice=0x172239,0x354769,0x667DA0,0x93ACC8,0xDAF2FF
    orange,signal=0xFC6824,0xFFB658
    rim=[0x21627E,navy,ink]
    iris=[0xD3FDFF,0x64F5FF,0x2AB6E7,0x1476C4,0x313885,0x211F51,ink]
    pupil=[0x214A7C,0x172A54,ink,ink]
    nose=[(1291,4,246,5,ink),(1294,15,249,10,ink),(1304,25,249,15,0x101628),
          (1314,26,246,16,0x1B2442),(1319,18,241,12,0x4B587A),(1321,5,238,5,0x738299)]
    lips=62,1264,1,8,3,4.5
    fangs=(.61,)

    def fur(self,x,y,t):
        skull=mix(self.steel,self.ash,smooth((t+.4)/1.13)*.85)
        mask=smooth((y-1337+abs(x-73)*.42)/39)*smooth((x-21)/35)
        skull=mix(skull,self.navy,mask*(1-smooth((y-1390)/34)))
        muzzle=(1-smooth((y-1285+max(0,50-x)*.02-max(0,x-74)*.32)/25))
        flare=(1-smooth((x-31+(y-1326)*.49)/17)) * (1-smooth((y-1351)/26))
        return mix(skull,mix(self.silver,self.ice,smooth((t-.10)/.65)),max(muzzle,flare)*smooth((t+.52)/.64))

    def marks(self,ink,sheet,side):
        ink('Silver brow',[(33,1376,2),(45,1382,10),(69,1394,12),(96,1402,9),(117,1403,.7)],self.ice,3.1,'brow')
        ink('Kohl',[(71,1329,.5),(90,1337,2.9),(109,1345,4),(134,1365,.3)],self.navy,3.9,None)
        for i in range(3):
            spot(sheet,36+8*i,1289+2*(i%2),1.7,1.6,0x6C758A)
        if side<0:
            for i in (0,1):
                ink('Brow nick',[(92+i*10,1386,1.3),(100+i*10,1400,4.5),(103+i*11,1411,.6)],self.steel,3.8,None)
            ink('Cheek slash',[(60,1307,.3),(73,1318,3.7),(83,1330,2.6),(87,1336,.3)],self.orange,3.9,None)

    def ruff(self,out,s):
        for i,path in enumerate([
            [(110,1370,24,23,28),(157,1363,33,38,54),(191,1366,18,28,42),(219,1380,-12,15,26),(245,1400,-55,.5,.5)],
            [(92,1320,43,32,48),(145,1316,34,46,67),(188,1316,13,30,50),(214,1323,-19,16,26),(251,1343,-67,1,1)],
            [(80,1282,29,24,26),(128,1276,26,41,62),(166,1271,4,27,47),(194,1274,-27,12,23),(220,1283,-72,.4,.5)],
            [(58,1257,52,26,26),(104,1248,30,28,53),(143,1234,-4,17,26),(176,1228,-58,.5,.6)]
        ]):
            locks(out,'Guard hair',mirror(path,s),
                  [self.steel,self.steel,self.ash,self.steel,self.navy] if not i else
                  [self.silver,self.ice,self.ice,self.silver,self.ash],detail=2)

    def ears(self,out,s):
        pinna(out,s,[(101,1416,-51,42,24),(123,1461,-44,71,38),(139,1509,-42,83,47),
              (158,1562,-40,67,44),(173,1618,-48,46,32),(183,1662,-61,28,23),
              (191,1703,-77,11,14),(198,1721,-86,.6,.7)], self.silver,
              [self.steel,self.steel,self.ash,self.steel,self.navy,self.ink],
              [self.navy,self.ink,self.ink,0x633645,0x944951,0x683742,self.navy],tilt=.22,hollow=.68)
        for i in range(3):
            x=109+i*28
            locks(out,'Inner plume',mirror([(x,1457,-18,22,23),(x+1,1496,-5,23,24),
                  (x+8,1535-i*6,-4,14,17),(x+22,1590-i*19,-14,1,1)],s),
                  [self.steel,self.ash,self.silver,self.ice])
        if s>0:
            for i in range(2):
                y=1582+29*i
                locks(out,'Rescue ear bands',[(168,y,-29,5,5),(196,y+2,-9,8,8),
                      (219,y+7,-26,8,8),(223,y+12,-49,8,8),(202,y+14,-71,4,4)],
                      [self.orange,self.signal,self.orange,self.signal,self.orange],detail=2)

    def hair(self,out):
        for layer in range(3):
            for i in range(11):
                a=(-87+17.4*i+5*layer)*pi/180
                u,v=sin(a),-cos(a)
                length=186+12*sin(i*3+layer)
                h=1190+layer*84+abs(u)*64
                path=[(34,1520,22,18),(109,1511,58,43),(154,1430+layer*27,60,56),
                      (158,h+100,51,49),(length,h+47,36,32),(length+43,h+18,19,18),(length+71,h,1,1)]
                locks(out,'Nape • steel',[(u*r,y,v*r-16,w,d) for r,y,w,d in path],
                      [self.ink,self.navy,self.steel,self.steel,self.steel,self.navy,self.ink] if layer<2 else
                      [self.navy,self.steel,self.ash,self.ash,self.steel,self.steel,self.navy],across=(-v,0,u))
        paths=[
            [(23,1497,41,29,32),(-5,1545,93,52,47),(-45,1530,151,58,39),
             (-67,1488,168,46,24),(-77,1443,172,28,19),(-91,1402,161,13,8),(-115,1384,142,1,1)],
            [(63,1491,36,28,26),(87,1527,84,48,41),(106,1492,133,55,33),
             (132,1446,142,35,23),(155,1412,125,19,14),(180,1405,70,.4,.5)],
            [(35,1502,32,25,20),(38,1557,79,54,40),(35,1542,144,65,46),
             (53,1501,173,50,29),(61,1451,177,30,22),(79,1417,157,1,1)],
            [(-65,1475,57,20,18),(-105,1499,102,54,34),(-136,1462,125,44,29),
             (-160,1412,106,31,21),(-182,1380,73,14,12),(-187,1351,48,.6,.6)],
            [(20,1523,96,21,20),(4,1561,135,39,28),(-19,1523,180,41,29),
             (-31,1480,188,32,26),(-37,1421,183,16,12),(-61,1381,157,1,1)],
            [(4,1520,36,30,24),(-21,1577,54,46,38),(-46,1602,28,37,35),
             (-87,1626,-28,23,24),(-121,1663,-114,1,1)]]
        fringe(out,paths,[self.ink,self.navy,self.steel,self.steel,self.ash,self.steel,self.navy],
               {4:[self.navy,self.ash,self.silver,self.ice,self.silver,self.ash],5:[self.steel,self.ash,self.steel,self.navy,self.navy]})

    def tail(self,out):
        base=[(0,785,-70,23,32),(0,784,-162,47,64),(19,718,-255,70,88),
              (23,595,-365,116,128),(20,497,-485,138,149),(12,461,-628,123,131),
              (1,467,-761,104,102),(-15,503,-870,67,68),(-29,566,-957,30,34),(-42,637,-1004,1,1)]
        sweep(out,'Wolf brush',base,[self.navy,self.navy,self.steel,self.ash,self.steel,self.navy,self.silver,self.ice,self.ice,self.silver])
        for s in (-1,1):
            for i in range(3):
                sweep(out,'Coarse plume',[(s*34,615-49*i,-373-90*i,36,37),
                      (s*71,557-42*i,-460-98*i,64,71),(s*95,513-24*i,-570-87*i,61,69),
                      (s*122,499-14*i,-653-87*i,42,46),(s*170,528+23*i,-721-88*i,1,1)],
                      [self.steel,self.ash,self.steel,self.navy,self.navy] if i<2 else
                      [self.steel,self.silver,self.ice,self.ice,self.ash],1)


class Tiger:
    kind='kora'
    profile=skull([
        (1234,2,58,55,1,45,0),(1237,35,119,1,11,55,1),(1246,72,132,-55,20,61,3),
        (1262,111,138,-77,27,69,7),(1279,138,146,-104,33,73,14),(1293,151,151,-121,36,73,18),
        (1306,162,151,-137,38,63,15),(1318,168,148,-146,32,52,7),(1331,173,144,-149,24,38,2),
        (1340,176,142,-151,18,34,0),(1354,178,141,-153,7,31,0),(1373,178,144,-156,2,26,0),
        (1396,175,146,-157,1,26,0),(1430,168,142,-157,0,26,0),(1462,151,132,-147,0,26,0),
        (1501,118,105,-119,0,26,0),(1536,73,66,-79,0,26,0),(1551,35,32,-42,0,26,0),(1555,1,-3,-5,0,26,0)
    ],2.45)
    ink, glint=0x20152E,0xF5FF8D
    pepper, dark, flame, orange, sun, white=0x351D35,0x703039,0xEA5326,0xFF902A,0xFFCA45,0xFFF2CE
    rim=[0x196D74,0x153551,ink]
    iris=[0xFCFF7F,0x73FFAE,0x1CD6B8,0x099393,0x104969,0x182545,ink]
    pupil=[0x187E76,0x19385A,0x14182F,ink]
    nose=[(1298,2,190,4,ink),(1300,9,193,9,pepper),(1306,21,195,11,pepper),
          (1313,23,192,10,0xAC4451),(1317,19,189,9,0xFF896F),(1318,7,188,5,0xFFC384)]
    lips=51,1272,7.5,15,-3,10.5
    fangs=(-.59,.59)

    def fur(self,x,y,t):
        c=mix(self.flame,self.orange,smooth((t+.43)/1.3))
        c=mix(c,self.sun,.74*smooth((y-1352)/74))
        albedo=max(smooth((1307-y+x*.14)/16),exp(-((x-68)/51)**2-((y-1368)/35)**2))
        c=mix(c,self.white,albedo*smooth((t+.34)/.61))
        stripe=0
        for i in range(3):
            d=(y-1280-i*45+(t-.5)*(46-9*i))
            stripe=max(stripe,(1-smooth((abs(d)-(6+9*(1-t)))/10))*smooth((.80-t)/.24))
        return mix(c,self.pepper,stripe)

    def marks(self,ink,sheet,side):
        ink('Tiger brow',[(31,1380,.2),(49,1388,10),(64,1398,13),
                         (75,1400,12),(93,1398,6),(103,1394,.2)],self.pepper,3.54,'brow')
        # Each stripe tapers into the forehead or a whisker pad.
        ink('Temple stripe',[(113,1378,.3),(129,1390,12),(141,1398,18),(154,1414,22)],self.pepper,2.7,None)
        ink('Mask stripe',[(100,1326,1),(117,1331,8),(134,1340,13),(150,1354,18)],self.pepper,3.1,None)
        ink('Lower stripe',[(94,1308,.4),(109,1312,6.6),(130,1315,9),(145,1318,13)],self.dark,3,None)
        ink('Brow fork',[(6,1407,1),(14,1424,9),(21,1433,13),(45,1445,.4)],self.pepper,2.5,None)
        if side==1:
            ink('Blaze',[(-9,1443,20),(-5,1418,13),(0,1383,2),(5,1418,13),(9,1443,20)],self.pepper,2.6,None)
        for x,y in [(39,1294),(54,1298),(49,1286),(67,1291)]:
            spot(sheet,x,y,2.4,1.75,self.dark,.18)

    def ruff(self,out,s):
        for i,path in enumerate([
            [(107,1377,7,28,34),(155,1362,28,39,57),(193,1360,12,22,47),(230,1379,-21,1,.5)],
            [(100,1342,38,31,32),(154,1322,41,36,54),(194,1317,23,21,35),(238,1330,-24,1,.5)],
            [(101,1300,24,26,30),(149,1284,24,37,61),(181,1270,5,24,37),(221,1269,-24,1,.5)],
            [(82,1269,26,27,30),(125,1255,12,32,51),(145,1232,-3,18,32),(173,1218,-44,1,1)]
        ]):
            dyes=[[self.flame,self.orange,self.pepper,self.ink],[self.sun,self.white,self.pepper,self.dark],
                  [self.white,self.white,self.white,self.sun],[self.white,self.white,self.white,self.orange]][i]
            locks(out,'Tiger ruff',mirror(path,s),dyes,detail=2)
        # Hair-line whiskers are tapered on both ends.
        for i in range(2):
            locks(out,'Vibrissa',mirror([(54,1289+i*9,172,1,1),(93,1292+i*8,161,1.4,1.3),
                  (139,1286+i*14,150,1,1),(178,1263+i*27,141,.2,.2)],s),[self.white]*4)

    def ears(self,out,s):
        pinna(out,s,[(99,1426,-43,34,24),(122,1461,-42,62,35),(154,1490,-41,75,38),
              (173,1514,-40,72,42),(193,1538,-37,60,37),(210,1556,-31,40,33),
              (219,1562,-31,24,22),(224,1569,-28,1,1)],self.pepper,
              [self.flame,self.pepper,self.pepper,self.pepper,self.ink],
              [self.pepper,self.dark,0xE56F57,0xFFB184,0xFFB184,0xE35E48,self.dark],
              tilt=.1,hollow=.75)
        a=Atelier(out)
        a.cut('Ear • ocellus',[(1489,6,4,s*180,-73),(1504,24,10,s*190,-78),
              (1530,26,12,s*195,-77),(1543,14,8,s*198,-73),(1549,2,1,s*199,-71)],self.white,'head',n=18)
        if s==-1:
            for i in range(2):
                x=218-20*i
                locks(out,'Ear stud',[(s*x,1493,-34,4,7),(s*x,1485,-7,8,13),
                      (s*(x-4),1478,-5,7,8),(s*(x-6),1471,-27,2,5)],
                      [self.orange,0xFFFD8B,self.sun,self.orange],detail=2)

    def hair(self,out):
        # Short bristling undercut with three long quiffs swept above the forehead.
        for j in range(2):
            for i in range(13):
                t=(-96+i*16+j*6)*pi/180
                u,v=sin(t),-cos(t)
                h=1286+68*j+14*sin(1.7*i)+65*abs(u)
                sections=[(46,1512,30,24),(122,1495,53,57),(161,1431+j*29,54,43),
                          (167,h+47,38,37),(192,h+18,24,19),(211,h,1,.4)]
                locks(out,'Fade',[(u*r,y,v*r,w,d) for r,y,w,d in sections],
                      [self.dark,self.flame,self.orange,self.pepper,self.pepper,self.ink] if i%3 else
                      [self.pepper,self.ink,self.pepper,self.dark,self.flame,self.flame],across=(-v,0,u))
        for i in range(5):
            x=(i-2)*44
            h=1578-abs(x)*.55
            locks(out,'Streak',[(x,1462,47,45,36),(x,h-35,-5,47,43),(x+10,h,-65,45,41),
                  (x+28,h-23,-115,44,30),(x+50,h-61,-158,24,18),(x+69,h-83,-186,1,1)],
                  [self.pepper,self.ink,self.pepper,self.dark,self.pepper,self.ink],across=(1,0,0))
        for j in range(7):
            u=j-3
            h=1637+34*cos(u*.94)
            path=[(u*34,1426,82-12*abs(u),36,24),(u*46-7,1468,134-12*abs(u),51,49),
                  (u*43+9,1539,120-10*abs(u),53,46),(u*39+29,h-64,67,42,39),
                  (u*33+39,h-14,5,23,21),(u*26+65,h,-71,.4,.4)]
            locks(out,'Pompadour',path,[self.pepper,self.ink,self.pepper,self.pepper,self.dark,self.flame]
                  if j%2==0 else [self.flame,self.orange,self.sun,self.orange,self.flame,self.pepper],detail=2)
        fringe(out,[
            [(-12,1544,99,21,26),(-31,1521,154,53,32),(-52,1492,177,36,24),
             (-51,1452,179,26,20),(-39,1414,163,10,9),(-28,1400,152,1,1)],
            [(28,1558,72,27,32),(49,1513,142,43,28),(80,1480,151,41,34),
             (109,1453,146,24,16),(136,1412,128,1,.5)]],
               [self.pepper,self.ink,self.pepper,self.pepper,self.dark,self.flame],
               {1:[self.flame,self.orange,self.orange,self.flame,self.pepper]})

    def tail(self,out):
        path=[]
        bands=[]
        for i in range(33):
            t=i/32
            a=t*pi*1.34
            # One high curling S, with bands perpendicular to the bend.
            x=67*sin(5*t)
            y=785-390*sin(a)*(.85+.15*t)
            z=-87-810*t-135*sin(pi*1.4*t)
            radius=51-19*t+9*sin(t*pi)**2
            if i>=30:
                radius=[35,25,1][i-30]
            path.append((x,y,z,radius,radius*1.03))
            bands.append(self.pepper if i%5 in (0,1) or i>=29 else self.sun if i%5==3 else self.orange)
        sweep(out,'Bengal rings',path,bands)


class Deer:
    kind='nagi'
    profile=skull([
        (1227,1,129,125,1,36,0),(1232,26,133,43,17,43,0),(1243,42,134,-26,37,43,0),
        (1257,62,136,-68,48,47,0),(1271,86,139,-83,57,48,2),(1283,106,141,-97,66,45,3),
        (1295,122,141,-117,69,43,2),(1306,133,141,-128,62,41,2),
        (1319,143,140,-135,46,39,1),(1333,150,139,-142,31,33,0),
        (1346,154,138,-149,17,31,0),(1365,157,141,-151,9,28,0),(1388,161,145,-154,4,24,0),
        (1417,161,146,-153,1,23,0),(1452,154,137,-146,0,24,0),(1486,137,116,-130,0,24,0),
        (1515,106,85,-105,0,24,0),(1543,62,48,-61,0,24,0),(1556,2,-3,-6,0,26,0)
    ],2.36)
    ink,glint=0x391D28,0xFFF79F
    bark,wood,red,caramel,sand,milk=0x572A2F,0x86372B,0xC6542B,0xE78A48,0xFFBF75,0xFFF2CB
    leaf,spring,gold=0x25816B,0x9CDB67,0xF7AD31
    rim=[0x843329,0x4D2020,ink]
    iris=[0xFFF597,0xF9BE3E,0xC57322,0x944529,0x793434,0x4B1728,ink]
    pupil=[0x8D4228,0x56212C,0x361A25,ink]
    nose=nose(1298,209,1.42,0x2E2026,0x4F333B,0xB17454)
    lips=32,1268,.7,6,-1.2,3.1

    def fur(self,x,y,t):
        c=mix(self.wood,self.caramel,smooth((t+.34)/1.23))
        c=mix(c,self.sand,smooth((.84-x/180)*1.9)*.53)
        pads=max(1-smooth((y-1273-x*.35)/21),
                 exp(-((x-84)/50)**2-((y-1351)/40)**2)*.93)
        c=mix(c,self.milk,pads*smooth((t+.17)/.62))
        c=mix(c,self.red,.67*exp(-((x-107)/28)**2-((y-1314)/15)**2)*max(0,t))
        return mix(c,self.wood,.36*smooth((y-1375)/74))

    def marks(self,ink,sheet,side):
        for x,y,w in [(51,1315,3),(66,1319,4.2),(79,1316,4.8),(93,1309,3.5),
                      (101,1315,4.2),(107,1305,2.7),(117,1320,3.5),(53,1387,2.4)]:
            spot(sheet,x,y,w,.84*w,0xFFF8DD,.15)
        ink('Willow brow',[(40,1385,.5),(57,1394,5),(70,1397,6),(89,1394,4),(107,1387,.3)],
            self.wood,2.68,'brow')
        ink('Spotted tear',[(112,1338,2),(116,1332,4),(116,1324,.4)],self.wood,2.8,'liner')
        ink('Nose bridge',[(12,1319,.2),(14,1340,2.5),(16,1356,1.9),(23,1369,.3)],self.milk,2.52,None)

    def ruff(self,out,s):
        pass

    def ears(self,out,s):
        pinna(out,s,[(119,1422,-37,33,21),(172,1433,-39,54,35),(215,1442,-44,64,42),
              (257,1456,-51,62,38),(304,1478,-67,42,29),(339,1502,-84,17,13),
              (365,1527,-99,1,1)],self.wood,
              [self.wood,self.red,self.caramel,self.caramel,self.bark,self.ink],
              [self.wood,0xF49F78,0xF99281,0xF6AA7A,self.milk,0xE1A574],tilt=.16,hollow=.61)
        for i in range(3):
            locks(out,'Inner ear',mirror([(169,1412+i*12,-22,13,13),(203,1410+i*13,-12,14,18),
                  (238,1415+i*14,-15,10,8),(279,1427+i*15,-31,.4,.4)],s),
                  [self.caramel,self.sand,self.milk,self.milk])
        # The tines have their own elliptical sections and broaden into the beam.
        for j,path in enumerate([
          [(83,1484,-56,24,22),(93,1552,-69,28,27),(115,1616,-83,20,25),
           (171,1662,-100,16,18),(195,1713,-95,14,15),(200,1762,-57,10,11),(196,1784,-37,1,1)],
          [(122,1626,-89,17,15),(152,1659,-99,17,16),(153,1705,-106,13,14),
           (133,1740,-88,8,9),(133,1757,-57,1,1)],
          [(179,1673,-104,15,15),(199,1698,-108,14,16),(241,1713,-111,11,9),
           (268,1748,-123,1,1)],
          [(86,1540,-59,15,17),(87,1588,-27,16,16),(71,1609,8,12,13),
           (65,1632,31,9,10),(65,1654,51,1,1)]
        ]):
            locks(out,'Cervine antler',mirror(path,s),
                  [self.bark,self.wood,self.caramel,self.sand,self.milk] if j else
                  [self.bark,self.bark,self.wood,self.wood,self.caramel,self.sand,self.milk],detail=2)
        # Pendant seed, deliberately asymmetrical.
        if s>0:
            locks(out,'Seed chain',[(247,1408,-35,5,4),(248,1381,-26,3,3),(247,1356,-25,2,2)],
                  [self.gold,0xFFED83,self.gold])
            locks(out,'Seed jewel',[(247,1362,-24,2,3),(247,1351,-22,14,16),
                  (247,1336,-19,14,14),(247,1313,-17,1,1)],
                  [self.gold,self.spring,self.leaf,0x185654],detail=2)

    def hair(self,out):
        # Short centre part, loose sidelocks and the long plait along the spine.
        for i in range(13):
            t=(-94+188*i/12)*pi/180
            u,v=sin(t),-cos(t)
            base=1287+64*abs(u)
            locks(out,'Auburn bob',[(u*r,y,v*r+z,w,d) for r,y,z,w,d in
                [(40,1543,-5,24,25),(98,1545,-4,50,39),(148,1494,-4,52,47),
                 (170,1433,-9,47,46),(172,base+39,-11,41,39),
                 (171,base,-23,29,23),(159,base-41,-46,1,1)]],
                  [self.wood,self.red,self.caramel,self.red,self.wood,self.bark,self.bark],across=(-v,0,u))
        for s in (-1,1):
            fringe(out,[mirror(path,s) for path in [
                [(12,1541,65,30,27),(44,1531,130,50,36),(70,1491,166,62,31),
                 (116,1441,164,41,23),(155,1418,137,28,18),(195,1424,82,1,1)],
                [(82,1492,66,34,26),(119,1464,117,45,24),(150,1418,112,34,27),
                 (155,1353,107,24,18),(149,1288,98,16,12),(164,1240,99,10,8),(189,1219,84,.5,.6)],
                [(17,1544,86,24,22),(34,1512,154,37,33),(43,1475,170,34,23),
                 (65,1445,180,22,14),(98,1435,162,.6,.6)]
            ]],[self.wood,self.red,self.caramel,self.red,self.wood,self.sand,self.milk],
                   {2:[self.red,self.caramel,self.sand,self.caramel,self.red]})
        fringe(out,[[(23,1544,100,21,26),(-14,1530,157,41,32),(-32,1498,185,38,29),
                 (-45,1450,184,28,26),(-34,1416,174,15,11),(-7,1393,162,1,1)]],
                 [self.bark,self.wood,self.red,self.caramel,self.red,self.wood],{})
        for i in range(6):
            s=(-1)**i
            x=36*sin(.84*i)
            y=1440-i*58
            z=-174-6*i
            locks(out,'Plait',[(x-s*40,y+58,z,24,21),(x+s*5,y+26,z-2,58,47),
                    (x+s*32,y-8,z-4,51,43),(x+s*10,y-39,z,40,36),(x-s*16,y-58,z,18,20)],
                  [self.bark,self.red,self.caramel if i%2 else self.red,self.wood,self.bark],detail=2)
        locks(out,'Plait • tie',[(-24,1130,-197,24,24),(-30,1117,-201,39,34),
              (-32,1094,-209,35,31),(-29,1085,-218,19,20)],
              [self.bark,self.gold,self.spring,self.leaf],detail=2)
        locks(out,'Plait • tail',[(-31,1102,-219,15,15),(-43,1073,-233,35,31),
              (-79,1037,-237,40,34),(-111,1028,-235,20,17),(-146,1034,-231,.4,.4)],
              [self.bark,self.red,self.caramel,self.sand,self.milk],detail=2)
        for i in range(4):
            t=i*pi*.46
            x,y=-121,1460
            locks(out,'Leaf pin',[(x,y,182,3,3),(x+18*sin(t),y+18*cos(t),188,10,8),
                  (x+31*sin(t),y+31*cos(t),187,15,8),(x+52*sin(t),y+52*cos(t),175,.4,.4)],
                  [self.leaf,self.leaf,self.spring,self.milk],detail=2)
        locks(out,'Leaf pin • mount',[(-110,1461,118,6,7),(-118,1461,155,8,7),(-121,1460,188,8,7)],
              [self.bark,self.wood,self.leaf],across=(1,0,0))
        stamp(Atelier(out),'Seed pin',-121,1460,196,11,11,self.gold,bone='head')

    def tail(self,out):
        sweep(out,'Fawn',[(0,785,-76,20,25),(0,805,-122,38,49),(0,842,-172,58,63),
              (0,892,-203,64,52),(0,951,-220,33,27),(0,978,-236,1,1)],
              [self.bark,self.wood,self.caramel,self.sand,self.milk,self.milk])
        sweep(out,'Fawn • white flag',[(0,789,-128,15,15),(0,808,-164,31,33),
              (0,869,-232,52,40),(0,929,-243,28,26),(0,975,-237,1,1)],
              [self.wood,self.sand,self.milk,self.milk,self.milk])


CAST = {
    'ishi': (Bear, suits.Baker),
    'saku': (Wolf, suits.Rescue),
    'kora': (Tiger, suits.Rhythm),
    'nagi': (Deer, suits.Herbalist),
    'sora': (Kingfisher, suits.Pilot),
    'puff': (Axolotl, suits.Diver),
}
