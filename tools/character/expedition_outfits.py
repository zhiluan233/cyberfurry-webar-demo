"""Clothing drafted on the articulated rest blocks. Lengths are in millimetres."""
from math import sin, cos, pi, exp
from outfit import torso, coat, joint, smooth
import outfit as base
from cast_portraits import stamp
from cast_outfits import collar, braid, skirt
from portrait import locks, mix

GOLD, LIGHT, CREAM = 0xF6A43D, 0xFFE685, 0xFFF3DA
INK, SKY, MILK = 0x17223D, 0x9EDDFB, 0xFFFEFC
LEATHER, CHESTNUT, COCOA = 0x9D4E35, 0x783A30, 0x502933


def pocket(a,x,y,z,w,h,body,flap,bind,slant=0):
    def p(i,j,d):
        return x+w*i, y+h*j, z+i*w*slant+d
    a.badge('Pocket • gusset',[p(u,v,0) for u,v in [(-1,.5),(1,.5),(1,-.33),(.6,-.5),(-.6,-.5),(-1,-.33)]],body,bind,17)
    a.badge('Pocket • flap',[p(u,v,3) for u,v in [(-1,.52),(1,.52),(.96,.27),(0,.07),(-.96,.27)]],flap,bind,6)
    stamp(a,'Pocket • snap',x,y+.245*h,z+6,min(6,w*.22),min(6,w*.22),GOLD,bone=bind,slope=slant)


def band(a,name,y,w,d,colors,bind,height=34,slant=.0):
    a.cut(name,[(y+height*(i/(len(colors)-1)-.5),w-5*edge,d-5*edge,0,0)
          for i in range(len(colors)) for edge in (int(i in (0,len(colors)-1)),)],
          colors,bind,n=24,bias=lambda i,t:(slant*sin(t),1.2*cos(4*t),1.4*cos(5*t)))


def cargo(a,s,prefix,tints):
    leg=prefix+'UpperLeg'
    def drape(x,y,z):
        return joint(leg,'hips',(y-695)/100)
    a.cut('Wide knee • folded cotton',[(440,65,71,s*105,20),(451,88,96,s*104,23),
          (473,90,100,s*105,23),(487,107,116,s*110,22),(511,108,119,s*113,22),
          (581,110,122,s*110,9),(623,105,122,s*106,2),(694,100,120,s*95,-7),
          (738,94,117,s*85,-5),(793,84,99,s*72,-6)],
          tints,drape,n=20,bias=lambda i,t:(8*sin(2*t-i*.52),1.4*sin(5*t+i),2*cos(4*t+i)))


def paw_colors(thumb,fur,pad,shade):
    return {base.PEARL:shade,base.MILK:thumb,base.SNOW:fur,base.ICE:pad}


class Baker:
    palette=[0x361F2B,COCOA,0x593444,LEATHER,0xB95D32,0xCC7444,LEATHER,
             CHESTNUT,0xD16C41,GOLD,CREAM,0xB33526,0xFFFFD7]
    neck=0xA95630
    paw=paw_colors(0xA8522E,0xC47643,0xFFB684,0x6C352D)

    def sleeve(self,u,y,z,dye):
        if u<225:
            return 1+.27*smooth((u-124)/70), CREAM if u<189 else 0xBB4A37 if u<208 else 0xF5DFBB
        return .94 if u<338 else 1.04, (0xFCE5C2 if u<291 else 0xD0794C if u<396 else
            0x663131 if u<420 else 0xEDB63D if u<439 else CHESTNUT)

    def trouser(self,y,z,dye):
        return 0x523442 if y>350 else 0x4D3546 if y>298 else LEATHER if y>251 else CHESTNUT

    def build(self,a):
        wine, red, ivory, linen = 0x8B2831,0xD7422C,0xFFF8E7,0xEBCC9C
        for s,prefix in ((1,'left'),(-1,'right')):
            cargo(a,s,prefix,[COCOA,0x3E2838,0x604252,COCOA,0x573345,0x593444,0x55313E,COCOA,COCOA,COCOA])
        a.cut('Patisserie • soft shirt',[(763,156,102,0,-5),(806,162,113,0,0),
              (858,159,120,0,2),(904,152,118,0,3),(969,144,110,0,5),
              (1030,146,104,0,1),(1093,139,94,0,3),(1135,113,82,0,1),
              (1150,99,75,0,0),(1168,67,58,0,0)],
              [COCOA,linen,CREAM,ivory,ivory,CREAM,CREAM,ivory,linen,ivory],torso,n=24)
        a.cut('Apron • wrap skirt',[(606,215,158,0,7),(616,238,171,0,7),
              (632,241,175,0,6),(645,237,169,0,5),(688,216,154,0,1),
              (734,197,136,0,-3),(782,170,122,0,0),(816,161,118,0,0)],
              [COCOA,LEATHER,GOLD,LEATHER,CHESTNUT,LEATHER,LEATHER,CHESTNUT],
              lambda x,y,z:skirt(x,y,z,.68,116),n=36,shape=.70,
              bias=lambda i,t:(14*sin(t+.11),3*cos(6*t),2*sin(5*t)))
        # The bib has a rounded front, with the pocket sewn on top of the fold.
        def bib(x,y,reach):
            return [(x*d,y,reach-x*x*d*d*.0025) for d in (-1,-.66,-.3,0,.3,.66,1)]
        rings=[]
        for y,w,z in [(776,129,130),(800,132,129),(850,120,133),(911,110,130),
                      (990,96,120),(1045,90,116),(1054,90,116)]:
            edge=bib(w,y,z)
            rings.append(edge+[(x,y,z-8) for x,y,z in reversed(edge)])
        a.sew('Apron • bib',rings,LEATHER,torso,subdiv=2)
        band(a,'Apron • waist',795,174,136,[COCOA,COCOA,0x7B4835,COCOA],torso,35,9)
        pocket(a,0,884,140,69,83,CHESTNUT,0xBA6840,torso)
        for s in (-1,1):
            braid(a,'Apron • strap',[(s*71,1011,112,12),(s*72,1072,104,13),
                  (s*88,1140,80,13),(s*94,1196,28,13),(s*85,1191,-51,13),
                  (s*69,1080,-93,12),(-s*1,937,-121+s*3,12),(-s*95,800,-105,12)],CHESTNUT,torso,9)
            stamp(a,'Apron • rivet',s*71,1031,115,7,7,GOLD,bone=torso)
            for i in range(2):
                stamp(a,'Placket',s*116,923+i*43,81-7*i,6,6,CHESTNUT,bone=torso,slope=-s*.9)
        # Little rising loaf worked in two colours of embroidery.
        stamp(a,'Loaf • crust',0,988,129,41,24,0xF7AF4B,bone=torso)
        for x in (-15,0,15):
            a.tape('Loaf • scoring',[((x-7,989,132),(x-1,989,132)),((x,1007,132),(x+4,1007,132))],CREAM,torso,5)
        band(a,'Neckerchief',1164,99,88,[wine,red,0xFC6346,red,wine],collar,60,8)
        for i in range(2):
            a.tape('Neckerchief • tails',[((48,1140,82),(77,1147,88)),((49+i*13,1104,106),(84+i*15,1107,107)),
                  ((50+i*35,1062,119-i*24),(95+i*27,1077+i*23,119-i*28))],red if i else wine,torso,9,1)
        a.cut('Neckerchief • knot',[(1118,13,10,59,86),(1131,30,23,59,92),
              (1156,31,22,60,88),(1164,13,10,57,80)],[wine,red,0xF86343,wine],torso,n=14)

class Rescue:
    navy,steel,blue,smoke=0x16203A,0x304361,0x405F83,0x7694AF
    flame,hot,deep=0xF45021,0xFF912F,0xAE2D21
    palette=[0x10152D,navy,steel,blue,smoke,0xBDD3E9,0x7195AE,deep,flame,hot,LIGHT,0x08798A,0x78F4FF]
    paw=paw_colors(steel,0x263956,0xF49254,navy)
    neck=0xB4CEE1

    def sleeve(self,u,y,z,dye):
        if u<214:
            return 1.14, self.flame if u<162 else self.deep if u<186 else CREAM if u<205 else self.navy
        return 1.05, self.steel if u<313 else self.navy if u<355 else self.blue if u<394 else self.flame if u<422 else self.navy

    def trouser(self,y,z,dye):
        if y<325:
            return self.blue if y<223 else self.steel if y<261 else self.navy
        return self.navy if y<440 else self.blue if y<460 else self.steel

    def build(self,a):
        red,navy,steel,white=self.flame,self.navy,self.steel,0xE6F5FF
        # Jacket with a tucked waist and a gathered back, then the high storm flap.
        a.cut('Rescue shell',[(790,136,85,0,-2),(806,150,96,0,0),(831,139,102,0,0),
              (848,128,99,0,0),(861,120,98,0,0),(885,127,101,0,0),(970,144,114,0,8),
              (1020,155,122,0,9),(1064,153,117,0,8),(1080,151,115,0,6),(1096,149,104,0,4),
              (1139,132,92,0,1),(1156,104,81,0,1),(1160,79,62,0,0)],
              [navy,steel,navy,navy,self.deep,red,red,red,self.deep,white,white,red,self.hot,self.deep],
              torso,n=24,bias=lambda i,t:(4*sin(2*t),1.6*cos(5*t+i),2*cos(4*t-.5*i)))
        a.cut('Wind collar',[(1091,89,68,0,8),(1119,106,91,0,12),(1153,119,110,0,14),
              (1183,107,96,0,11),(1201,98,85,0,6),(1208,92,80,0,7),(1210,75,69,0,7)],
              [navy,steel,self.blue,steel,navy,self.hot,navy],collar,n=24,
              bias=lambda i,t:(12*sin(t-.6)+4*cos(t*4),1.2*cos(3*t),3*cos(4*t)))
        braid(a,'Storm flap',[(0,828,105,13),(0,853,111,12),(0,948,128,12),(0,1031,138,11),
              (0,1080,129,11),(0,1106,121,11),(0,1146,135,12),(0,1190,114,11)],navy,torso,13)
        braid(a,'Storm zip',[(0,854,114,2),(0,949,131,2),(0,1030,141,2),(0,1091,128,2),
              (0,1148,139,2),(0,1189,117,2)],self.smoke,torso,5)
        # Rope bag and top loop on the back.
        a.cut('Rope bag',[(851,75,32,0,-112),(881,107,48,0,-122),(1022,111,60,0,-116),
              (1060,107,59,0,-111),(1072,105,58,0,-113),(1107,99,53,0,-109),(1121,78,47,0,-104)],
              [navy,steel,steel,self.hot,navy,steel,navy],torso,n=20,shape=.65)
        for s in (-1,1):
            prefix='left' if s>0 else 'right'
            path=[(s*91,872,76,16),(s*107,933,91,16),(s*113,1030,105,16),
                  (s*113,1115,86,16),(s*108,1162,67,16),(s*104,1188,16,16),
                  (s*101,1178,-35,16),(s*100,1131,-79,16),(s*84,1070,-146,16),(s*77,966,-174,16),(s*73,860,-150,16)]
            braid(a,'Harness',path,navy,torso,16)
            braid(a,'Webbing stripe',[(x,y,z+(4 if z>0 else -3),4) for x,y,z,w in path],self.blue,torso)
            pocket(a,s*62,978,130,33,78,navy,steel,torso,-s*.4)
            leg=prefix+'UpperLeg'
            a.cut('Avalanche • thigh strap',[(524,89,98,111*s,16),(534,105,114,111*s,19),
                  (557,106,118,111*s,18),(566,97,106,109*s,17)],
                  [navy,navy,steel,navy],leg,n=20,bias=lambda i,t:(12*sin(t)*s,0,0))
            pocket(a,s*136,612,123,59,110,steel,self.blue,leg,-s*.31)
            shin=prefix+'LowerLeg'
            a.cut('Gaiter • shin',[(145,62,77,97*s,-15),(185,77,84,91*s,-25),
                 (230,72,82,89*s,-30),(292,75,86,91*s,-25),(317,76,84,94*s,-18),
                 (322,77,86,94*s,-15),(344,78,86,94*s,-12),(355,65,77,94*s,-12)],
                 [navy,steel,steel,navy,self.deep,red,self.hot,navy],shin,n=18,
                 bias=lambda i,t:(5*cos(2*t+.4),1.5*cos(4*t),cos(6*t)))
            # Split snow chevrons, stitched to the knee guards.
            a.badge('Gaiter • arrow',[(x*s,y,z) for x,y,z in [(65,264,55),(99,241,63),(130,264,51),
                    (130,280,54),(99,264,65),(65,280,60)]],white,shin,12)
        band(a,'Harness • belt',814,158,112,[navy,self.blue,steel,navy],torso,55)
        pocket(a,76,817,115,44,69,self.deep,red,torso,-.28)
        for x,y,w,h,col in [(0,813,35,21,self.smoke),(0,813,24,13,navy),(-1,814,15,7,self.hot)]:
            a.badge('Harness • clasp',[(x-w,y-h,122),(x+w,y-h,122),(x+w,y+h,122),(x-w,y+h,122)],col,torso,12)
        # Snow peak insignia with an open centre.
        for s in (-1,1):
            a.badge('Peak patch',[(x*s,y,z) for x,y,z in [(38,1037,133),(57,1068,133),(72,1045,126),
                    (83,1054,123),(96,1037,118),(72,1039,126),(57,1051,133),(49,1037,133)]],white,torso,6)
        locks(a.out,'Karabiner', [(-63,854,110,5,5),(-82,845,124,7,7),(-98,812,126,6,6),
              (-98,768,120,6,6),(-72,762,125,6,6),(-54,795,131,7,6),(-44,837,126,6,6),(-63,854,110,6,6)],
              [self.hot,LIGHT,self.hot,self.hot,GOLD,self.deep,red,self.hot],'hips',detail=2)


class Rhythm:
    teal,deep,light=0x068F97,0x153750,0x56F9E0
    purple,flame=0x372041,0xED572B
    palette=[0x1C132E,purple,deep,teal,CREAM,0xFE9B35,0xFFD388,0xBE3425,flame,GOLD,LIGHT,teal,light]
    paw=paw_colors(0xFB8932,0xFFB746,0x9D4144,0x662335)
    neck=0xFFDF98

    def sleeve(self,u,y,z,dye):
        if u<223:
            return 1.16+.22*smooth((u-144)/55),self.teal if u<157 else CREAM if u<181 else self.purple if u<204 else self.light
        if u<380:
            return 1.09, self.purple if (u+.18*z-.1*y)%66<21 else self.flame if u<304 else 0xFC9838
        return 1.1, self.purple if u<422 else self.teal if u<449 else self.purple

    def trouser(self,y,z,dye):
        return self.purple if y>442 else self.deep if y>354 else self.purple if y>280 else self.teal if y>223 else CREAM

    def build(self,a):
        dark,teal,ice=self.purple,self.teal,self.light
        for s,prefix in ((1,'left'),(-1,'right')):
            cargo(a,s,prefix,[dark,teal,ice,dark,0x392444,0x392444,0x442B49,dark,dark,dark])
            leg=prefix+'UpperLeg'
            for i in range(3):
                x=(128+27*i)*s
                a.tape('Bengal bars',[((x,491+i*16,145-i*14),(x+s*15,491+i*16,141-i*15)),
                       ((x+s*19,629-i*17,126-17*i),(x+s*26,630-i*17,121-19*i))],
                       self.flame if i else GOLD,leg,14)
        a.cut('Tee • tucked hem',[(727,153,108,0,-2),(744,178,124,0,-1),(762,171,121,0,-1),
              (785,166,120,0,2),(804,161,113,0,2),(822,157,112,0,2),
              (862,140,101,0,3),(987,149,111,0,4),(1050,155,110,0,4),
              (1114,128,89,0,2),(1151,78,64,0,0)],
              [dark,dark,dark,teal,ice,dark,CREAM,MILK,MILK,CREAM,dark],torso,n=24,
              bias=lambda i,t:(14*sin(t+.5),3*cos(7*t+i),3*sin(4*t+.3*i)))
        # Open baseball jacket, including the turned lining down both front edges.
        rings=[]; colors=[]
        for i,(y,w,d,opening) in enumerate([
            (798,163,117,.24),(809,171,123,.24),(821,175,128,.25),(838,171,124,.26),
            (853,169,123,.27),(883,178,133,.27),(946,177,131,.31),(1019,182,139,.39),
            (1087,171,123,.41),(1133,144,103,.41),(1164,92,80,.38)]):
            edge=[]
            for j in range(33):
                t=opening+(2*pi-2*opening)*j/32
                edge.append(((w+2*sin(5*t))*sin(t),y+4*sin(4*t)+(13-2*i)*cos(t),d*cos(t)))
            rings.append(edge+[(x*.94,y,z*.94) for x,y,z in reversed(edge)])
            for j in range(33):
                base_tint = [dark,teal,CREAM,teal,dark][i] if i<5 else teal if i<9 else self.deep
                colors.append(ice if j in (0,32) else base_tint)
            colors.extend([self.deep]*33)
        a.sew('Bomber • lapel',rings,colors,torso,subdiv=2)
        for s in (-1,1):
            braid(a,'Piping',[(s*x,y,z,5) for x,y,z in [(43,815,123),(47,884,132),
                  (56,957,129),(70,1024,133),(67,1083,119),(53,1131,99),(39,1160,74)]],CREAM,torso,9)
            for y in (920,976,1032):
                x=(y-864)*.164+78
                stamp(a,'Snap',x*s,y,116-(x-90)*.4,7,7,GOLD,bone=torso,slope=-s*.6)
        # Record logo and equalizer bars.
        stamp(a,'Vinyl',0,959,122,39,42,dark,bone=torso)
        stamp(a,'Vinyl • label',0,959,125,17,17,self.flame,bone=torso)
        stamp(a,'Vinyl • hole',0,959,127,6,6,CREAM,bone=torso)
        for i in range(5):
            x=-23+11*i
            a.tape('Equalizer',[((x,869,111),(x+6,869,111)),((x,880+8*(i*3%5),116),(x+6,880+8*(i*3%5),116))],dark,torso,5)
        # Headphones rest on the trapezius rather than covering the animal ears.
        a.cut('Varsity • rib knit collar',[(1110,77,69,0,4),(1141,87,76,0,0),
              (1182,86,74,0,0),(1193,84,72,0,0),(1200,81,72,0,0),(1204,68,60,0,0)],
              [dark,dark,self.deep,CREAM,teal,dark],collar,n=18)
        band(a,'Headset • band',1157,111,102,[dark,self.deep,ice,self.deep,dark],collar,48)
        for s in (-1,1):
            x=s*72
            locks(a.out,'Headset • yoke',[(s*87,1160,40,18,16),(s*97,1150,78,15,17),
                  (s*89,1130,104,13,13),(s*72,1109,112,9,10)],[dark,self.deep,teal,dark],'upperChest')
            a.cut('Headset • earpad',[(1052,24,19,x,101),(1063,43,31,x,112),
                  (1093,51,38,x,115),(1122,50,36,x,104),(1147,37,27,x,93),(1157,17,12,x,92)],
                  [INK,dark,INK,self.deep,dark,INK],torso,n=20,shape=.82)
            stamp(a,'Headset • driver',x,1099,153,37,38,0x162039,24,bone=torso)
            stamp(a,'Headset • ring',x,1099,157,30,30,ice,24,bone=torso)
            stamp(a,'Headset • shell',x,1099,160,23,23,dark,24,bone=torso)
            a.badge('Headset • play',[(x-7,1113,163),(x+12,1099,163),(x-7,1085,163)],CREAM,torso,3)
        # Drumsticks in a holster slung across the back.
        for j in (-1,1):
            locks(a.out,'Stick',[(54,819,-140,6,6),(41,859,-158,9,9),(-36,1007,-175,8,8),
                  (-126+j*29,1161,-123+j*16,5,5),(-139+j*32,1184,-116+j*18,10,10),
                  (-144+j*34,1196,-112+j*19,5,5)],[COCOA,LEATHER,GOLD,CREAM,0xFFA642,LIGHT],'chest',detail=2)
        a.tape('Drumstick holster',[((13,800,-151),(110,858,-125)),((-40,894,-175),(53,959,-172)),
              ((-97,992,-163),(-10,1047,-173))],dark,torso,-40,1)
        a.tape('Holster • tab',[((-96,981,-174),(-14,1038,-184)),((-109,1009,-168),(-25,1065,-180))],self.flame,torso,-22,1)


class Herbalist:
    leaf,stem,moss,pale=0x33765B,0x134855,0x95B942,0xE6F29F
    palette=[COCOA,0x724033,LEATHER,0xBE7342,CREAM,MILK,0xD4894E,LEATHER,0xE87431,GOLD,LIGHT,leaf,pale]
    neck=0xFFCD86
    paw=paw_colors(0xEDAF63,0x492B30,0xD4844C,CHESTNUT)

    def sleeve(self,u,y,z,dye):
        if u<219:
            return 1.03+.22*smooth((u-110)/71), self.leaf if u<165 else self.moss if u<183 else self.pale if u<206 else self.stem
        return .96+.27*smooth((u-230)/135), 0xFFF4D5 if u<402 else self.leaf if u<438 else self.stem

    def trouser(self,y,z,dye):
        return self.stem if y>389 else self.leaf if y>367 else GOLD if y>348 else CHESTNUT if y>235 else LEATHER

    def foot(self,a,s,prefix):
        hoof,knee,tip=prefix+'Foot',prefix+'LowerLeg',prefix+'Toes'
        def bind(x,y,z):
            return joint(hoof,knee,(y-65)/98) if y>83 else joint(hoof,tip,(z-54)/69)
        # Two tapered keratin claws with a recessed central cleft and a soft fetlock.
        for side in (-1,1):
            a.cut('Hoof • cloven toe',[(0,33,73,s*94+side*38,83),(4,42,84,s*94+side*43,86),
                  (19,43,82,s*94+side*42,84),(48,38,69,s*94+side*39,76),
                  (72,34,55,s*94+side*31,64),(94,27,41,s*94+side*27,52)],
                  [0x271931,COCOA,0x381E2A,COCOA,0x6F3A35,0x9E5140],bind,n=18,shape=.77)
        a.cut('Fetlock',[(5,46,46,s*93,-11),(9,56,58,s*93,-9),(40,70,84,s*94,5),
              (70,76,88,s*94,13),(109,67,82,s*94,7),(143,60,77,s*93,-10),
              (181,64,71,s*92,-24),(202,62,71,s*91,-24)],
              [COCOA,COCOA,CHESTNUT,LEATHER,0xAE5939,0xCE7644,LEATHER,CHESTNUT],bind,n=22)
        a.cut('Fetlock • gaiter',[(142,59,74,s*92,-14),(157,74,87,s*92,-13),
              (171,77,84,s*91,-15),(189,72,81,s*91,-18),(198,71,81,s*91,-20),(207,65,76,s*91,-19)],
              [COCOA,CHESTNUT,GOLD,self.leaf,self.stem,COCOA],bind,n=20,bias=lambda i,t:(6*sin(t),0,0))
        stamp(a,'Gaiter • stud',s*95,178,72,13,16,GOLD,bone=bind)

    def build(self,a):
        leaf,stem,moss,pale=self.leaf,self.stem,self.moss,self.pale
        # Pleated overskirt. Each side rides the moving thigh and leaves the toe line clear.
        def fold(i,t):
            flute=cos(12*t+.15*i)
            strength=1-.85*smooth((i-2)/6)
            return (12*flute*strength+9*sin(2*t-.4),10*flute*strength,8*flute*strength)
        # Stitch the contrasting underskirt to the hem, eliminating hidden
        # layers that could cross one another when both knees flex.
        a.cut('Bells • lined skirt',[(462,250,190,0,-1),(470,269,205,0,-1),
              (485,272,202,0,0),(496,264,195,0,0),(502,282,210,0,1),
              (518,279,205,0,1),(525,276,202,0,0),(539,270,200,0,0),
              (611,249,185,0,0),(681,216,162,0,0),(746,178,128,0,0),
              (793,161,116,0,0),(833,142,101,0,0)],
              [stem,pale,CREAM,stem,leaf,pale,GOLD,leaf,leaf,stem,leaf,moss,stem],
              skirt,n=60,shape=.74,bias=fold,subdiv=2)
        a.cut('Field blouse',[(800,143,105,0,0),(841,123,94,0,0),(899,115,93,0,0),
              (982,133,103,0,5),(1014,138,109,0,6),(1054,134,108,0,6),(1106,131,92,0,3),
              (1138,117,79,0,1),(1162,75,63,0,0)],[stem,leaf,CREAM,MILK,CREAM,CREAM,CREAM,pale,stem],torso,n=24)
        a.cut('Laced corsage',[(766,172,128,0,0),(784,184,142,0,0),(842,160,125,0,0),
              (874,124,102,0,0),(908,122,101,0,0),(924,125,100,0,0),
              (937,122,95,0,0)],[stem,GOLD,CHESTNUT,LEATHER,CHESTNUT,GOLD,stem],torso,n=24)
        for i in range(4):
            y=818+i*23
            z=137-9*i
            for s in (-1,1):
                braid(a,'Laces',[(-s*29,y,z,3),(s*28,y+24,z-3,3)],CREAM,torso,5)
        # Capelet with a scalloped leaf hem and a pear-shaped amber clasp.
        a.cut('Sage capelet',[(1019,152,114,0,4),(1032,172,130,0,4),(1043,173,130,0,3),
              (1052,172,129,0,2),(1103,162,117,0,2),(1145,134,98,0,4),
              (1174,92,78,0,4),(1196,81,73,0,2),(1203,71,61,0,2)],
              [stem,GOLD,pale,leaf,leaf,moss,leaf,stem,leaf],torso,n=44,
              bias=lambda i,t:((23*cos(3*t)+12*cos(8*t))*(1-smooth(i/5)),2*sin(6*t),2*cos(4*t)))
        a.cut('Sage • rolled collar',[(1139,77,69,0,3),(1163,106,85,0,0),
              (1193,95,79,0,0),(1219,85,71,0,0),(1227,80,70,0,0),(1229,68,61,0,0)],
              [leaf,stem,moss,leaf,GOLD,stem],collar,n=22,bias=lambda i,t:(6*sin(2*t+.46*i),0,0))
        stamp(a,'Amber • rim',0,1097,131,27,32,GOLD,bone=torso)
        stamp(a,'Amber • jewel',0,1098,134,19,25,0xD34F26,bone=torso)
        stamp(a,'Amber • flash',-5,1105,136,6,9,0xFFEB98,bone=torso)
        for s in (-1,1):
            for j in range(2):
                locks(a.out,'Laurel',[(s*19,1090,128,1,1),(s*(35+9*j),1086+13*j,136,10,7),
                      (s*(53+17*j),1089+24*j,129,13,9),(s*(70+29*j),1106+33*j,117,1,1)],
                      [stem,moss,self.pale,CREAM],'upperChest',detail=2)
        braid(a,'Field pouch • strap',[(-130,766,147,11),(-86,847,117,11),
              (-25,947,116,11),(19,1000,126,11),(50,1038,131,11)],CHESTNUT,torso,10)
        pocket(a,-118,732,161,56,107,LEATHER,CHESTNUT,coat,.32)
        for i in range(4):
            x=-126+i*13
            locks(a.out,'Tea leaves',[(x,780,153,6,5),(x-11,807,144,17,9),
                  (x-24+i*8,825,133,13,8),(x-41+i*16,854-(i%2)*24,118,1,1)],
                  [stem,leaf,moss,pale],'hips')


class Pilot:
    blue,deep,white,sea=0x0B518F,0x112D52,0xF3FFF8,0x06ACBE
    orange,lemon,sky=0xFC6625,0xFFBF26,0x64F7E7
    palette=[INK,deep,blue,sea,white,white,SKY,0xCF4022,orange,lemon,LIGHT,blue,sky]
    neck=0xFAF1CE
    paw=paw_colors(blue,deep,orange,INK)

    def sleeve(self,u,y,z,dye):
        if u<225:
            return 1.1,self.white if u<165 else self.lemon if u<185 else self.orange if u<209 else self.blue
        return 1.0, self.white if u<285 else self.sea if u<345 else self.blue if u<401 else self.lemon if u<424 else self.deep

    def trouser(self,y,z,dye):
        return self.deep if y<320 else self.orange if y<340 else self.blue if y<495 else self.deep

    def foot(self,a,s,prefix):
        foot,knee,toes=prefix+'Foot',prefix+'LowerLeg',prefix+'Toes'
        def bind(x,y,z):
            return joint(foot,knee,(y-72)/97) if y>80 else joint(foot,toes,(z-64)/60)
        a.cut('Spat',[(1,51,57,s*94,1),(9,73,89,s*94,7),(41,78,92,s*94,7),
              (87,75,84,s*93,3),(107,71,85,s*94,-4),(127,65,78,s*94,-11),
              (169,65,77,s*93,-23),(188,71,83,s*92,-25),(209,74,84,s*92,-23),
              (222,69,80,s*91,-24),(245,64,77,s*91,-27),(250,61,70,s*91,-28)],
              [INK,INK,self.deep,self.blue,self.lemon,self.orange,self.deep,self.deep,
               self.white,self.lemon,self.orange,self.deep],bind,n=20,bias=lambda i,t:(min(2,i)*3*cos(t),0,0))
        # Three splayed toes and short dark hooked tips.
        for i in range(-1,2):
            z=173-37*abs(i)
            x=s*93+i*52
            a.cut('Anisodactyl • toe',[(0,21,45,x,99-15*abs(i)),(6,26,59,x,106-18*abs(i)),
                  (31,31,69,x-i*1,106-18*abs(i)),(57,30,69,x-i*8,88-18*abs(i)),
                  (80,23,38,x-i*17,53),(95,18,31,x-i*29,37)],
                  [self.deep,self.orange,self.lemon,self.lemon,self.orange,self.deep],bind,n=12)
            locks(a.out,'Anisodactyl • claw',[(x,24,z-19,14,17),(x+i*2,40,z-7,16,14),
                  (x+i*4,33,z+12,13,12),(x+i*7,18,z+27,7,6),(x+i*10,5,z+31,.5,.5)],
                  [self.deep,self.blue,INK,INK,INK],toes,detail=2,across=(1,0,0))

    def build(self,a):
        white,sea,blue,deep=self.white,self.sea,self.blue,self.deep
        # Sailplane harness. Two shoulder straps meet a round emergency release.
        a.cut('Flight suit',[(734,154,104,0,-3),(760,163,111,0,-2),(827,145,103,0,-1),
              (874,125,93,0,1),(893,126,96,0,2),(979,142,112,0,5),(1045,149,114,0,7),
              (1074,146,109,0,6),(1098,142,99,0,3),(1130,128,87,0,1),
              (1155,102,77,0,2),(1166,72,64,0,4)],
              [deep,blue,deep,blue,white,white,white,sea,blue,white,white,deep],torso,n=24,
              bias=lambda i,t:(5*cos(t*3+.18*i),1.6*sin(4*t),2*sin(5*t-.4*i)))
        a.cut('Chute',[(846,61,29,0,-100),(873,94,43,0,-113),
              (912,107,44,0,-116),(928,109,48,0,-115),(1069,103,45,0,-109),
              (1106,93,42,0,-103),(1123,76,39,0,-100)],
              [deep,blue,blue,self.lemon,self.orange,self.lemon,deep],torso,n=20,shape=.65)
        for s,prefix in ((1,'left'),(-1,'right')):
            harness=[(s*x,y,z,w) for x,y,z,w in [
                (10,861,117,17),(50,919,116,17),(89,1006,109,15),(108,1118,77,15),
                (95,1164,48,16),(91,1177,-4,16),(87,1160,-65,16),(71,1090,-139,15),
                (67,970,-166,14),(54,898,-157,14),(67,850,-120,15)]]
            braid(a,'Chute • strap',harness,deep,torso,13)
            braid(a,'Chute • runner',[(x,y,z+(3 if z>0 else -3),6) for x,y,z,w in harness],blue,torso,6)
            for y in (1013,1037):
                braid(a,'Chute • slide',[(s*91,y,114,21),(s*94,y+8,110,21)],self.lemon,torso,14)
            pocket(a,s*105,607,124,57,107,blue,deep,prefix+'UpperLeg',-.19*s)
            # Each long primary overlaps its neighbour up the ulna; the second
            # row of turquoise coverts sits over the roots on the outer surface.
            for row in range(2):
                for j in range(5):
                    x=282+j*32
                    dx=93+24*j-60*row
                    z=-185-j*17+row*79
                    y=1114+row*16
                    path=[(x,y,-20,15,10),(x+8,y,-46,25,16),
                          (x+dx*.42,y+5,z*.62,29,18),
                          (x+dx*.8,y+11,z*.86,24,14),
                          (x+dx*.96,y+15,z*.97,13,9),(x+dx,y+14,z,1,1)]
                    tone=[deep,blue,blue,sea,self.sky,white] if not row else [deep,blue,sea,self.sky,white,self.lemon]
                    locks(a.out,'Wing • flight feather',[(s*u,v,w,b,d) for u,v,w,b,d in path],tone,
                          bone=prefix+'LowerArm',detail=2,across=(1,0,0))
        band(a,'Harness • belt',849,148,111,[INK,deep,blue,deep],torso,46,4)
        braid(a,'Zipper',[(0,861,111,5),(0,920,113,6),(0,1016,131,6),(0,1112,105,6),(0,1152,91,6)],blue,torso,8)
        band(a,'Padded collar',1165,99,89,[INK,deep,blue,sea,white],collar,65,6)
        for z,r,dye in [(122,38,INK),(126,32,self.lemon),(129,22,self.orange)]:
            stamp(a,'Harness • release',0,852,z,r,r,dye,24,bone=torso)
        a.compass(0,852,132,18,torso,white)
        for s in (-1,1):
            for i in range(2):
                y=998-i*14
                a.badge('Wings • cadet',[(x*s,y+v,z) for x,v,z in [(15,0,127),(20,10,128),
                        (72-i*11,24,116+4*i),(61-i*10,11,120+4*i)]],self.lemon,torso,8)
        stamp(a,'Wings • roundel',0,1002,133,18,18,self.orange,bone=torso)
        a.compass(0,1002,136,16,torso,white)



class Diver:
    yolk,sun,orange=0xFFAF17,0xFFF36E,0xFF7521
    sea,deep,ice,foam=0x02B7BE,0x0C5177,0x4AF0E3,0xC3FCF2
    coral,rose,milk=0xFE6581,0xE63B66,0xFFDCDF
    palette=[INK,deep,sea,ice,milk,foam,CREAM,orange,yolk,sun,LIGHT,sea,ice]
    neck=milk

    def sleeve(self,u,y,z,dye):
        if u<232:
            return 1.21,self.yolk if u<185 else self.sun if u<209 else self.orange
        return 1.19,self.yolk if u<368 else self.orange if u<398 else self.deep if u<423 else self.ice

    def trouser(self,y,z,dye):
        return self.deep if y>320 else self.sea if y>264 else self.foam

    def hand(self,a,s,prefix):
        bind=prefix+'Hand'
        def wrist(x,y,z):
            return joint(prefix+'LowerArm',bind,(abs(x)-450)/46)
        a.cut('Webbed hand',[(438,25,29,1115,0),(472,31,37,1114,0),(510,38,53,1112,0),
              (538,35,65,1111,1),(551,30,69,1107,2),(582,21,68,1102,1),(590,6,51,1100,1)],
              [self.rose,self.coral,self.milk,self.milk,self.milk,self.coral,self.rose],
              wrist,side=s,n=14,bias=lambda i,t:((8*cos(6*t))*smooth((i-3)/2),0,0))
        for i in range(4):
            z=-47+32*i
            end=621-13*abs(i-1.5)
            a.cut('Filament • finger',[(526,14,14,1117,z*.8),(541,24,21,1113,z*.97),
                  (572,22,19,1106,z*1.17),(end-17,18,16,1097,z*1.25),
                  (end-8,19,15,1094,z*1.26),(end,9,7,1092,z*1.3)],
                  [self.milk,self.milk,self.milk,0xFFADB7,self.coral,self.rose],bind,n=10,side=s)

    def foot(self,a,s,prefix):
        foot,leg,toes=prefix+'Foot',prefix+'LowerLeg',prefix+'Toes'
        def bind(x,y,z):
            return joint(foot,leg,(y-80)/83) if y>84 else joint(foot,toes,(z-51)/82)
        a.cut('Shortie',[(2,66,98,s*94,29),(9,82,121,s*94,37),(28,84,118,s*94,34),
              (52,87,112,s*94,30),(83,80,104,s*94,18),(128,78,83,s*93,-7),
              (182,78,86,s*92,-17),(192,80,88,s*92,-19),(212,76,86,s*92,-22),
              (218,70,78,s*92,-23)],
              [self.deep,self.deep,self.sea,self.sea,self.ice,self.sea,self.deep,
               self.sun,self.yolk,self.deep],bind,n=20,shape=.83)
        rows=[]; colors=[]
        for z,w,h in [(43,57,54),(81,72,47),(148,85,29),(197,93,19),(232,95,26),(246,93,29),(250,90,32)]:
            edge=[]
            for i in range(19):
                u=(i-9)/9
                zz=z-max(0,z-144)*(.13*cos(u*2.5*pi)+.17*abs(u))
                edge.append((s*(98+w*u),h+4*cos(pi*u*2)+6*(u**2),zz))
            rows.append(edge+[(x,max(1,y-16),z) for x,y,z in reversed(edge)])
            colors.extend([self.deep if i in (0,18) else self.ice if i in (1,17) or z>235
                           else self.sea for i in range(19)]+[self.deep]*19)
        a.sew('Flippers',rows,colors,bind,subdiv=2)
        for i in range(-1,2):
            locks(a.out,'Flipper • rib',[(s*(97+33*i),60,64,13,12),(s*(97+39*i),57,96,17,12),
                  (s*(97+49*i),35-i*i*5,154,15,12),(s*(98+58*i),21,210,6,6),
                  (s*(98+64*i),24,221,1,1)],[self.deep,self.foam,self.ice,self.sea,self.sea],
                  toes,across=(1,0,0))

    def build(self,a):
        y,o,s=self.yolk,self.orange,self.sun
        blue,sea,ice=self.deep,self.sea,self.ice
        # A puffy drysuit, drawn in at the waist with a wide rolled hood.
        for side,prefix in ((1,'left'),(-1,'right')):
            cargo(a,side,prefix,[blue,ice,sea,blue,blue,blue,blue,blue,blue,blue])
        a.cut('Bathysuit',[(655,162,129,0,6),(672,195,149,0,10),
              (700,201,151,0,11),(730,189,145,0,11),(775,179,139,0,10),
              (816,171,133,0,6),(869,155,122,0,3),(922,156,123,0,2),
              (1014,163,123,0,1),(1072,160,111,0,4),(1130,136,107,0,2),(1165,92,78,0,1)],
              [blue,blue,ice,sea,blue,o,y,y,y,s,y,o],torso,n=32,
              bias=lambda i,t:(4*sin(t*4+i),2.7*cos(t*6+.1*i),2.7*sin(t*6+.1*i)))
        a.cut('Bathysuit • hood',[(1003,133,110,0,-16),(1041,150,152,0,-19),
              (1077,167,164,0,-25),(1113,164,173,0,-31),(1160,155,160,0,-32),
              (1194,141,121,0,-24),(1213,106,87,0,-15),(1216,66,62,0,-3)],
              [o,o,y,s,y,o,blue,blue],collar,n=32,
              bias=lambda i,t:(-27*cos(t)+4*cos(4*t),4*cos(5*t),3*sin(5*t+i)))
        braid(a,'Bathysuit • placket',[(0,815,151,9),(0,874,137,9),(0,934,137,9),
              (0,989,139,9),(0,1066,164,9),(0,1120,152,9),(0,1166,112,9)],o,torso,14)
        stamp(a,'Bathysuit • zipper',0,1025,159,19,24,blue,bone=torso)
        stamp(a,'Bathysuit • pull tab',0,1021,162,11,14,ice,bone=torso)
        # Scallop sample pouch with radial ribs.
        a.cut('Specimen pouch',[(759,49,16,0,153),(773,87,36,0,159),(817,103,45,0,154),
              (883,107,42,0,144),(910,105,38,0,139),(928,99,32,0,133),(934,81,24,0,130)],
              [blue,blue,sea,sea,ice,blue,blue],torso,n=24,shape=.75)
        for i in range(-2,3):
            x=i*33
            locks(a.out,'Scallop',[(0,788,201,6,6),(x*.45,824,205,12,9),(x*.89,859-6*abs(i),201,19,12),
                  (x,883-9*abs(i),197,20,14),(x,895-9*abs(i),190,10,10)],
                  [self.rose,self.coral,self.coral,self.milk,CREAM],'hips',detail=2)
        stamp(a,'Scallop • pearl',0,805,218,15,16,CREAM,bone=torso)
        # Twin sample canisters sit to either side of the fin.
        for k in (-1,1):
            x=k*66
            a.cut('Sample canister',[(751,37,33,x,-134),(770,56,46,x,-141),
                  (812,57,48,x,-142),(823,58,49,x,-142),(927,57,48,x,-131),
                  (939,57,47,x,-129),(963,55,44,x,-127),
                  (985,50,36,x,-124),(1006,30,25,x,-124),(1033,28,23,x,-123)],
                  [blue,blue,sea,ice,ice,sea,blue,blue,ice,blue],torso,n=20)
