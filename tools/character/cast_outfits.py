"""Cut new travel wardrobes on the original park armature.

Unbranded paw, sole, knee and shoulder patterns share weights with the courier.
All additional patterns are drafted in their final (graded) rest coordinates.
"""
from math import sin, cos, pi, exp
import outfit as base
from outfit import Atelier, torso, joint, smooth, coat
from cast_portraits import stamp

GOLD, LEMON, ECRU, ICE = 0xF9A43D, 0xFFEF9D, 0xFFFAE7, 0xC0E8FA
BLUE, INK, MARINE, SEA = 0x106CA4, 0x112442, 0x0E3B68, 0x27DCE3
CORAL, RUBY = 0xFA5036, 0xAE2737


class Grading:
    """Grade the sleeves and legwear along the limb while retaining their anatomical pivot."""
    def __init__(self,out,look):
        self.out,self.look = out,look
        self.swatch = dict(zip((base.INK,base.NAVY,base.DENIM,base.SLATE,base.MILK,
                                base.SNOW,base.PEARL,base.EMBER,base.MANGO,base.GOLD,
                                base.GLINT,base.TEAL,base.ICE),look.palette))

    def add(self,name,vertices,faces,color,bone,**options):
        if name.startswith(('Thigh','Sleeve • crest','Sleeve • embroidered','North star')):
            return
        if name.startswith('Boot') and hasattr(self.look,'foot'):
            return
        if name.startswith('Paw') and hasattr(self.look,'hand'):
            return
        dyes = [color]*len(vertices) if isinstance(color,int) else color
        fitted,paint = [],[]
        # Use a whole pattern row per stripe even on a deeply folded sleeve.
        cols = 16 if name.startswith('Sleeve') else 20 if name.startswith('Trousers') else None
        for j,((x,y,z),dye) in enumerate(zip(vertices,dyes)):
            row = vertices[j//cols*cols:j//cols*cols+cols] if cols else None
            col = self.swatch.get(dye,dye)
            if name.startswith('Sleeve'):
                u = 1000*abs(sum(p[0] for p in row))/len(row)
                scale,col = self.look.sleeve(u,(y-1.115)*1000,z*1000,col)
                y,z = 1.115+(y-1.115)*scale,z*scale
            elif name.startswith('Paw'):
                col = self.look.paw.get(dye,col)
            elif name.startswith('Trousers'):
                col = self.look.trouser(1000*sum(p[1] for p in row)/len(row),z*1000,col)
                if isinstance(self.look, Warden):
                    # Tuck the curved calf into the greave, including its rear lip.
                    tuck = .16*smooth((y-.148)/.054)*smooth((.409-y)/.055)
                    x += ((.094 if x>0 else -.094)-x)*tuck
                    z += (-.016-z)*tuck
            elif name.startswith('Neck'):
                col = self.look.neck
            fitted.append((x,y,z))
            paint.append(col)
        self.out.add(name,fitted,faces,paint,bone,**options)


def uniform(out,look):
    graded = Grading(out,look)
    a = Atelier(graded)
    a.cut('Yoke',[(684,57,54,0,-11),(708,126,81,0,-9),(750,151,94,0,-7),
                   (792,142,87,0,-2),(809,128,81,0,1)],base.NAVY,'hips',n=14)
    base.underlayer(Atelier(graded,base.fit_bodice))
    for s,prefix in [(1,'left'),(-1,'right')]:
        base.arm(a,s,prefix)
        base.leg(a,s,prefix)
        if hasattr(look,'foot'):
            look.foot(Atelier(out),s,prefix)
        if hasattr(look,'hand'):
            look.hand(Atelier(out),s,prefix)
    look.build(Atelier(out))


def skirt(x,y,z,front=.78,rise=165):
    # Unlike a split coat, both thighs carry the centre pleat. The front
    # panel lifts over a bent knee before the pleats under the sacrum.
    if y >= 785:
        return torso(x,y,z)
    side=smooth(.5+x/154)
    lift=smooth((785-y)/rise)*(.41+(front-.41)*smooth((z+105)/209))
    return {'hips':1-lift,'leftUpperLeg':lift*side,'rightUpperLeg':lift*(1-side)}


def collar(x,y,z):
    return joint('upperChest','neck',(y-1124)/75)


def medallion(a, x,y,z, size, bind, enamel, gem):
    stamp(a,'Brooch • cast',x,y,z,size,size,GOLD,bone=bind)
    stamp(a,'Brooch • enamel',x,y,z+2,size*.83,size*.83,enamel,bone=bind)
    a.compass(x,y,z+4,size*.67,bind,gem)


def braid(a, name, points, tint, bone, thick=2):
    a.tape(name,[((x-w,y,z),(x+w,y,z)) for x,y,z,w in points],tint,bone,thick)


class Mariner:
    """Cropped sailor middy with a striped bib, silk knot and tide-pool blue bloomers."""
    palette = [INK,MARINE,BLUE,0x2F95B3,ECRU,0xFFFDFB,ICE,RUBY,CORAL,GOLD,LEMON,0x168AA3,SEA]
    neck = 0xFFF0D3
    paw = {base.PEARL:0x451E25,base.MILK:0x571D24,base.SNOW:0x732E29,base.ICE:0xFF9283}

    def sleeve(self,u,y,z,dye):
        if u<224:
            wide = 1+.25*smooth((u-120)/63)*smooth((220-u)/17)
            return wide, (ECRU if y>-15 else ICE) if u<190 else BLUE if u<206 else ECRU if u<215 else MARINE
        return 1-.15*smooth((u-239)/63), (0x752620 if u<322 else
            0x522029 if u<346 else CORAL if u<365 else ECRU if u<394 else
            0xFCBE52 if u<404 else BLUE if u<431 else SEA if u<445 else MARINE)

    def trouser(self,y,z,dye):
        if y<216: return MARINE
        if y<322: return ECRU
        if y<338: return BLUE
        if y<365: return ECRU
        return 0x702522 if y<450 else 0x351626 if y<490 else MARINE

    def build(self,a):
        for side,prefix in [(1,'left'),(-1,'right')]:
            a.cut('Deck shorts',[(473,78,82,side*109,22),(484,95,110,side*109,21),
                  (500,100,113,side*108,20),(506,102,114,side*108,18),
                  (514,102,115,side*108,17),(525,104,116,side*108,16),
                  (541,108,118,side*107,12),(568,112,125,side*105,12),
                  (635,111,124,side*97,1),(686,101,118,side*89,-4),
                  (744,93,112,side*84,-5),(784,79,98,side*76,-6),(806,63,84,side*69,-3)],
                  [INK,MARINE,BLUE,ECRU,ECRU,BLUE,MARINE,MARINE,BLUE,BLUE,MARINE,MARINE,MARINE],
                  lambda x,y,z:joint(prefix+'UpperLeg','hips',(y-694)/89),n=20,shape=.94,
                  bias=lambda i,t:(7*side*sin(t),1.2*sin(6*t+i*.25),1.4*cos(7*t)))
            # Side-facing pockets sit above the widest point of the thigh.
            for j in range(2):
                stamp(a,'Brass popper',side*(83-j*8),727-j*40,112+j*9,8,8,GOLD,12,bone=prefix+'UpperLeg')
        a.cut('Waist • woven belt',[(759,149,99,0,-5),(768,162,119,0,-3),(776,164,119,0,-2),
              (804,154,111,0,-1),(813,151,108,0,-1),(816,136,96,0,0)],
              [INK,INK,0x97482B,0xCA7233,GOLD,INK],'hips',n=24)
        medallion(a,0,791,120,26,'hips',MARINE,LEMON)
        a.cut('Middy • windbreaker',[(811,122,94,0,0),(818,147,110,0,1),
              (826,146,112,0,1),(838,142,110,0,2),(846,140,111,0,2),
              (854,141,114,0,2),(863,142,115,0,1),(901,138,110,0,0),
              (954,132,104,0,3),(1035,143,108,0,5),(1080,140,103,0,3),
              (1125,128,85,0,0),(1150,105,70,0,0),(1160,85,61,0,0)],
              [INK,MARINE,BLUE,BLUE,ECRU,BLUE,BLUE,ECRU,ECRU,ECRU,ECRU,ECRU,ICE,ICE],torso,n=24,
              bias=lambda i,t: (4*sin(t*3),2*cos(7*t+i*.48),2*sin(6*t+i*.2)))
        # Folded sailor collar drapes from both shoulders to the chest and nape.
        for s in (-1,1):
            rows = [
                ((s*20,1010,117),(s*8,1030,126)),
                ((s*95,1087,108),(s*30,1093,116)),
                ((s*131,1146,66),(s*50,1145,83)),
                ((s*126,1189,34),(s*59,1175,42)),
                ((s*115,1196,-16),(s*55,1182,-18)),
                ((s*106,1157,-69),(-s*6,1162,-76)),
                ((s*106,1093,-86),(-s*6,1097,-111)),
                ((s*109,1032,-91),(-s*6,1032,-117)),
                ((s*107,990,-85),(-s*6,990,-116)),
            ]
            a.tape('Sailor collar',rows,BLUE,torso,11,1)
            for k in (.13,.29):
                # Use a graded tape on the front edge and on the shoulder return.
                def line(row,v):
                    p,q = row
                    return tuple(p[i]*(1-v)+q[i]*v + (5 if i==2 else 0) for i in range(3))
                a.tape('Regatta stripe',[(line(r,k),line(r,k+.07)) for r in rows[:4]],ECRU,torso,4,1)
            for row in (0,1):
                y=1003+row*14
                a.tape('Regatta stripe • back',[((s*x,y,z),(s*x,y+6,z)) for x,z in
                        [(0,-123),(55,-113),(100,-97)]],ECRU,torso,-3)
            for j in range(2):
                y=897+j*44
                stamp(a,'Middy • row of buttons',s*82,y,94-j*4,7,8,GOLD,12,slope=-s*.51,bone=torso)
            a.tape('Tie • ends', [((s*6,1032,128),(s*18,1037,132)),
                   ((s*10,997,142),(s*46,998,139)),((s*17,950,140),(s*61,940,133)),
                   ((s*45,877+s*25,124),(s*94,921+s*22,108))],CORAL,torso,10,1)
        a.cut('Silk knot',[(996,10,12,0,122),(1003,30,17,0,131),(1032,35,25,0,133),
              (1045,28,26,0,123),(1052,16,13,0,119)],[RUBY,RUBY,CORAL,0xFF7954,RUBY],torso,n=12)
        medallion(a,0,1025,158,16,torso,RUBY,LEMON)
        a.cut('Stand collar',[(1120,77,68,0,6),(1142,88,76,0,2),
              (1160,80,70,0,0),(1182,78,69,0,0),(1200,82,74,0,0),
              (1206,80,73,0,0),(1212,73,66,0,0),(1213,56,49,0,0)],
              [INK,INK,BLUE,MARINE,BLUE,LEMON,GOLD,INK],collar,n=24,
              bias=lambda i,t:(7*sin(t+.2),1.4*cos(3*t),1.7*sin(t*2)))
        a.cut('Collar • fold',[(1138,73,59,0,0),(1158,96,80,0,0),
              (1176,99,85,0,0),(1192,81,69,0,2)],
              [INK,BLUE,0x359DBD,SEA],collar,n=20,
              bias=lambda i,t:(-13*sin(t+.64),0,0))
        # Raised white anchor on the broad back flap.
        stamp(a,'Anchor ring',0,1100,-119,14,14,ECRU,bone=torso)
        stamp(a,'Anchor eye',0,1100,-121,7,7,BLUE,bone=torso)
        braid(a,'Anchor shank',[(0,1091,-121,4),(0,1038,-125,5)],ECRU,torso,-4)
        for s in (-1,1):
            a.tape('Anchor fluke',[((s*x,y,z),(s*x,y+8,z)) for x,y,z in
                   [(0,1035,-125),(27,1041,-121),(40,1055,-120)]],ECRU,torso,-5)

class Astronomer:
    """Velvet peplum, scarf bow and a small embroidered evening sky."""
    raisin,indigo,violet,orchid = 0x24163E,0x412E72,0x745ACA,0xDDA5FF
    silk,berry,light = 0xFFD8D0,0xAC3771,0xFFF7F6
    palette = [raisin,indigo,violet,orchid,light,silk,0xCDC1FE,berry,0xFE8D98,0xFFCA66,LEMON,
               0x464894,0x9DF6F6]
    neck = 0xFFF0E3
    paw = {base.PEARL:0xF1B2BA,base.MILK:light,base.SNOW:light,base.ICE:0xFF99B0}

    def sleeve(self,u,y,z,dye):
        if u<220:
            width = 1+.32*exp(-((u-162)/37)**2)
            return width, (0xFFF2E3 if y>-21 else 0xD8CAF2) if u<193 else self.orchid if u<206 else GOLD
        return 1+.31*smooth((u-262)/90)*smooth((470-u)/70), (
            self.indigo if u<252 else self.violet if u<275 else 0x8360C3 if u<330 else
            self.raisin if u<355 else self.orchid if u<367 else self.indigo if u<401 else
            GOLD if u<422 else self.silk if u<445 else self.light)

    def trouser(self,y,z,dye):
        if y<342: return self.indigo if z<5 else self.violet
        if y<374: return self.orchid
        if y<400: return self.light
        if y<436: return self.indigo
        if y<460: return 0x9675D9
        return self.raisin if z<0 else 0x372155

    def build(self,a):
        ink,blue,lav,pink,white = self.raisin,self.indigo,self.violet,self.orchid,self.light
        # Separate lower and upper tiers. Fold toward each thigh, split behind the tail.
        def ripple(i,t):
            weight = 1-smooth((i-3)/7)
            swing = 14*sin(9*t+.32)*weight
            return (weight*(15*cos(8*t)+115*max(0,-cos(t))**12 + 16*cos(t)),
                    swing, swing*1.07)
        def edge(x,y,z):
            return skirt(x,y,z,.65,135)
        a.cut('Petticoat • scallops',[(608,216,169,0,0),(611,236,192,0,0),
              (621,247,195,0,0),(632,238,189,0,0),(641,246,195,0,0),
              (654,236,191,0,-2),(670,217,163,0,-3),(694,208,142,0,-2),(728,174,130,0,0)],
              [lav,pink,white,self.silk,white,white,lav,blue,blue],edge,n=48,bias=ripple,shape=.97)
        a.cut('Star skirt • pleated velvet',[(645,224,190,0,1),(654,259,202,0,1),(661,258,201,0,1),
              (665,253,200,0,1),(672,246,198,0,1),(680,240,191,0,1),(693,220,171,0,1),
              (708,211,156,0,1),(749,178,138,0,1),(785,159,115,0,1),
              (824,128,101,0,0),(856,101,86,0,0)],
              [ink,blue,lav,GOLD,LEMON,blue,blue,lav,blue,blue,ink,ink],edge,n=48,bias=ripple,shape=.97)
        a.cut('Bodice',[(803,137,108,0,0),(863,116,99,0,2),(892,110,97,0,3),
              (957,117,99,0,5),(1027,128,106,0,2),(1076,133,103,0,1),
              (1121,123,87,0,0),(1154,94,66,0,0),(1174,64,57,0,0)],
              lambda i,t: (white if abs(sin(t))<.38 and cos(t)>0 else
                            blue if cos(t)>.55 else lav if sin(3*t)>.44 else ink),torso,n=32,shape=.95)
        a.cut('Satin sash',[(799,127,103,0,-3),(807,151,118,0,-3),
              (815,150,118,0,-2),(823,144,116,0,-2),(844,133,111,0,1),
              (866,124,109,0,2),(871,124,108,0,2),(879,107,91,0,1)],
              [ink,GOLD,LEMON,0xDA5C8B,self.berry,0xE46C9C,GOLD,blue],torso,n=24,
              bias=lambda i,t:(9*sin(t+.8),0,0))
        medallion(a,0,845,118,26,torso,blue,LEMON)
        # Shaped capelet around the neck and down the back. The shoulder fan
        # follows the collarbone; the gold tips lie over the rounded sleeve.
        a.cut('Velvet mantle',[(1040,132,117,0,2),(1044,148,128,0,1),(1051,148,128,0,1),
              (1062,150,127,0,1),(1091,158,121,0,0),(1123,166,111,0,0),
              (1150,148,98,0,0),(1177,123,83,0,0),(1190,90,68,0,0),(1192,58,53,0,0)],
              [blue,GOLD,LEMON,blue,blue,lav,blue,blue,lav,pink],torso,n=36,shape=.96,
              bias=lambda i,t:((1-smooth(i/7))*(65*sin(t)**2-47*max(0,-cos(t))**4),4*sin(7*t),4*sin(t*8)))
        a.cut('Ermine collar',[(1144,83,68,0,1),(1156,113,87,0,1),
              (1179,115,88,0,2),(1202,98,84,0,3),(1211,86,73,0,4),(1216,63,59,0,2)],
              [self.silk,self.silk,white,white,self.silk,pink],collar,n=28,shape=1,
              bias=lambda i,t:(10*cos(t*3+.2),3*sin(t*9+i),2*sin(t*5)))
        for s in (-1,1):
            # Two extended ends of the bow.
            a.tape('Taffeta • tails',[((s*8,1093,135),(s*30,1095,134)),
                    ((s*14,1034,137),(s*53,1038,126)),((s*32,954,126),(s*70,972,113)),
                    ((s*53,925,111),(s*95,913,86))],0xF39DAF,torso,8,1)
            a.cut('Taffeta • bow',[(1057,4,8,67*s,119),(1063,31,17,61*s,132),
                  (1083,42,22,51*s,136),(1108,42,25,56*s,130),(1138,35,18,72*s,114),
                  (1149,16,8,78*s,111)], [self.berry,self.berry,0xD14B7A,0xFF88A3,0xFDA7AC,self.berry],torso,n=14)
            # Gold binding on gaiters.
            shin = 'leftLowerLeg' if s>0 else 'rightLowerLeg'
            a.cut('Gaiter • brocade',[(326,61,69,95*s,-17),(333,70,78,95*s,-17),
                  (339,77,81,95*s,-15),(350,73,79,94*s,-13),(355,65,73,94*s,-12)],
                  [blue,blue,GOLD,LEMON,blue],shin,n=16)
            a.compass(s*95,317,56,24,shin,LEMON,(.01,.24),10)
            a.compass(s*95,317,58,12,shin,self.berry,(.01,.24))
            for x,y,z in [(44,754,141),(94,729,139),(174,709,102)]:
                a.compass(s*x,y,z,14,edge,LEMON,(-s*x*.004,-.53))
        medallion(a,0,1092,148,32,torso,self.raisin,LEMON)
        for x,y,z,r in [(0,1081,-128,36),(39,1058,-120,10),(-45,1098,-115,13),(-14,1035,-129,8)]:
            a.compass(x,y,z,r,torso,LEMON,(-x*.007,.14),-4)


class Warden:
    """Cross-collared robe with jade clasps, a split brocade coat and plated bracers."""
    dark, slate, pine, lake, jade = 0x131933,0x203750,0x07515B,0x078576,0x65EAC3
    bronze,sun,linen = 0xA24A24,0xFFD785,0xFFF1D8
    palette = [dark,slate,pine,lake,pine,lake,0x88BDB7,bronze,RUBY,GOLD,LEMON,0x078576,jade]
    neck = 0xBBE6DC
    paw = {base.PEARL:pine,base.MILK:0xA4DAC5,base.SNOW:0xCAFAE3,base.ICE:0x338F75}

    def sleeve(self,u,y,z,dye):
        # Aquamarine cuff on the upper sleeve; a succession of overlapping bracer plates below.
        if u<223:
            return 1+.27*smooth((u-130)/82), (self.slate if y>15 else self.dark) if u<185 else (
                self.lake if u<202 else self.jade if u<210 else GOLD if u<218 else self.dark)
        return 1+.15*smooth((u-272)/61), (self.pine if u<257 else self.dark if u<313 else
               self.sun if u<325 else self.dark if u<345 else self.bronze if u<367 else
               self.sun if u<392 else self.bronze if u<418 else self.dark if u<433 else self.lake if u<441 else self.dark)

    def trouser(self,y,z,dye):
        if y<315: return self.slate if z>11 else self.dark
        if y<357: return self.pine
        if y<415: return GOLD
        if y<465: return self.slate
        return self.dark if z<0 else self.slate

    def build(self,a):
        deep,slate,green,lake,mint,ivory = self.dark,self.slate,self.pine,self.lake,self.jade,self.linen
        a.cut('Silk tunic',[(753,152,109,0,-1),(806,144,115,0,0),(844,124,106,0,1),
              (885,118,103,0,0),(944,128,108,0,2),(992,136,110,0,3),(1032,146,107,0,3),
              (1085,138,101,0,3),(1128,121,81,0,2),(1152,99,74,0,0),(1174,76,68,0,0)],
              [slate,green,green,green,lake,green,green,green,green,deep,deep],torso,n=28)
        # Vent under the tail. Each side is draped independently over its thigh.
        for s,prefix in [(1,'left'),(-1,'right')]:
            rows = [(548,247,174),(558,247,173),(568,243,170),(576,239,169),
                    (598,235,164),(649,215,153),(709,190,143),(774,165,129),
                    (814,146,114),(862,130,111)]
            cuts = [0,.018,.058,.12,.2,.3,.4,.54,.68,.78,.90,.965,.99,1]
            rings,dyes = [],[]
            for i,(y,w,d) in enumerate(rows):
                ring = []
                for lining in (False,True):
                    for u in (reversed(cuts) if lining else cuts):
                        angle = .68+u*1.95
                        fold = (1-smooth(i/8))*(8*cos(13*angle)-4*sin(5*angle))
                        dy = (1-smooth(i/7))*(89*(1-u)**5-15*sin(u*4.2)+38*u**6)
                        ring.append((s*(w+fold-9*lining)*sin(angle),y+dy,(d+fold-8*lining)*cos(angle)))
                        dyes.append(deep if lining else
                            self.sun if (i==2 or u==.018) else
                            GOLD if i==1 or u==.99 else lake if i<5 else
                            green if u<.12 or u>.94 else slate if .54<u<.78 else deep)
                rings.append(ring)
            a.sew('Coat • flying panels',rings,dyes,coat)
            a.cut('Greave',[(170,52,62,s*95,-17),(186,68,78,s*95,-17),
                  (198,69,79,s*94,-18),(260,69,79,s*93,-28),(348,76,78,s*94,-14),
                  (360,78,80,s*97,-11),(381,71,81,s*98,-1),(390,65,71,s*98,3)],
                  [deep,deep,GOLD,slate,green,GOLD,self.sun,deep],prefix+'LowerLeg',n=18,
                  bias=lambda i,t:((19 if i>3 else 7)*cos(t),0,0))
            a.badge('Inlaid jade',[(s*x,y,z) for x,y,z in
                    [(95,360,71),(114,338,70),(95,267,56),(76,338,70)]],mint,prefix+'LowerLeg',10)
            # Closely spaced trims on either side of the crossover.
            line = [(57,1197,50),(76,1167,63),(79,1129,83),(53,1095,106),(0,1042,122),
                    (-47,989,116),(-80,936,101),(-110,858,83)]
            if s<0: line = line[:5]
            for j,(width,color) in enumerate([(26,deep),(19,ivory),(11,green),(6,GOLD)]):
                band = []
                for i,(x,y,z) in enumerate(line):
                    bias = j*2+(7 if s>0 else 0)
                    band.append(((s*(x-width),y,z+bias+x*.13),(s*(x+width),y,z+bias-x*.13)))
                a.tape('Cross collar',band,color,torso,11,1)
        a.cut('Mandarin collar',[(1130,85,74,0,0),(1151,94,81,0,1),
              (1174,90,78,0,0),(1206,80,71,0,0),(1214,70,63,0,0),(1217,59,47,0,0)],
              [slate,deep,green,deep,GOLD,deep],collar,n=20,shape=1,
              bias=lambda i,t:(-9*cos(t*2),0,0))
        a.cut('Cloud belt',[(765,138,104,0,1),(781,171,135,0,1),(789,175,133,0,1),
              (806,161,132,0,1),(842,147,121,0,1),(853,147,118,0,1),
              (861,144,118,0,1),(874,113,101,0,0)],
              [deep,GOLD,self.sun,deep,slate,GOLD,self.sun,deep],torso,n=26,
              bias=lambda i,t:(10*sin(t-.5),2*sin(t*4),3*cos(t*3)))
        a.cut('Vermilion belt cord',[(798,148,111,0,0),(807,172,136,0,1),
              (820,172,136,0,1),(831,150,119,0,0)],
              [RUBY,0xE84D2C,0xFF6D4D,RUBY],torso,n=24,shape=.93,
              bias=lambda i,t:(-14*sin(t),0,0))
        medallion(a,0,820,142,39,torso,deep,mint)
        # Triple frog buttons carry over the folded front.
        for i in range(3):
            x,y,z=3+i*26,1043-40*i,139-i*9
            a.tape('Frog button',[((x-20,y-6,z-8),(x-20,y+5,z-8)),
                        ((x+26,y-6,z-7),(x+26,y+5,z-7))],self.sun,torso,15)
            stamp(a,'Jade cabochon',x,y,z-3,10,12,mint,bone=torso)
        # Knotted charm with three silk tassels carried by the right leg.
        leg='rightUpperLeg'
        a.tape('Charm cord',[((-106,832,115),(-95,832,121)),((-129,767,131),(-116,767,137)),
                ((-106,707,151),(-99,707,154))],CORAL,coat,9)
        medallion(a,-103,702,151,25,leg,green,mint)
        for i in [-1,0,1]:
            a.cut('Tassel',[(588+abs(i)*20,6,9,-121+i*27,157),(603+abs(i)*20,14,15,-117+i*24,154),
                   (643,9,10,-113+i*18,152),(670,7,9,-107+i*12,151),(685,5,5,-104+i*10,147)],
                   [RUBY,CORAL,RUBY,GOLD,RUBY],leg,n=10)
        for i in range(3):
            y,z=1078-i*58,-112+i
            a.compass(0,y,z,25-i*5,torso,self.sun,(0,.04),-16)
        for s in [-1,1]:
            a.tape('Swallowtail seam',[((s*(x-5),y,z),(s*(x+5),y,z+3)) for x,y,z in
                   [(91,1139,-71),(77,1043,-99),(45,977,-117),(0,917,-111)]],mint,torso,-8,1)
