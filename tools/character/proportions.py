"""Body drafts, in millimetres. Fit each pattern, bind point and shape key together.

The blocks are in the atelier's flat pattern coordinates. Each figure specifies
joint heights and the fullness of separate contours, including the sole. Never
scale the armature object: the bind matrices must reflect the *new* joints.
"""
from dataclasses import dataclass
from math import copysign
from outfit import smooth, mix


@dataclass(frozen=True)
class Figure:
    # knee, hip, shoulder, head pivot
    levels: tuple
    # breadth at pelvis, waist, shoulder. Depth at belly and ribs
    trunk: tuple
    # inner shoulder to elbow, elbow to wrist, biceps, wrist, paw
    arm: tuple
    # stance, thigh, hock and shoe
    leg: tuple
    # transverse, vertical and sagittal dimensions of the head
    skull: tuple
    tail: float
    neck: float = 1.

    def height(self, y):
        knee, hip, shoulder, head = self.levels
        boot = 130 * (.52 + .48*self.leg[-1])
        if y < 130:
            return y*boot/130
        if y < 455:
            return mix(boot, knee, (y-130)/325)
        if y < 780:
            return mix(knee, hip, (y-455)/325)
        if y < 1115:
            return mix(hip, shoulder, (y-780)/335)
        return mix(shoulder, head, (y-1115)/235)

    def body(self,x,y,z):
        hip, waist, shoulder, belly, ribs = self.trunk
        sx = mix(hip, waist, smooth((y-783)/100))
        sx = mix(sx, shoulder, smooth((y-883)/210))
        sz = mix(hip, belly, smooth((y-775)/107))
        sz = mix(sz, ribs, smooth((y-900)/160))
        t = smooth((y-1107)/110)
        return x*mix(sx,self.neck,t), self.height(y), z*mix(sz,self.neck,t)

    def sleeve(self,x,y,z):
        u, v, biceps, wrist, paw = self.arm
        delta = abs(x)-122
        reach = 122*self.trunk[2] + min(delta,128)*u + max(0,min(225.5,delta-128))*v + max(0,delta-353.5)*paw
        fullness = mix(biceps,wrist,smooth((delta-120)/156))
        fullness = mix(fullness,paw,smooth((delta-308)/67))
        arm = copysign(reach,x), self.levels[2]+(y-1115)*fullness, z*fullness
        blend = smooth((abs(x)-38)/84)
        return tuple(mix(a,b,blend) for a,b in zip(self.body(x,y,z),arm))

    def trouser(self,x,y,z,side):
        stance, thigh, hock, paw = self.leg
        sx = mix(paw, hock, smooth((y-132)/100))
        sx = mix(sx, thigh, smooth((y-300)/250))
        anchor = side*91
        leg = anchor*stance + (x-anchor)*sx, self.height(y), z*sx
        t = smooth((y-664)/116)
        return tuple(mix(a,b,t) for a,b in zip(leg,self.body(x,y,z)))

    def head(self,x,y,z):
        w,h,d = self.skull
        return x*w, self.levels[3]+(y-1350)*h, z*d

    def brush(self,x,y,z):
        return x*self.tail, self.height(785)+(y-785)*self.tail, -115*self.trunk[0]+(z+115)*self.tail

    def fit(self,bones,name=''):
        # Pick a single coordinate system per sewn piece, even where the weights
        # interpolate between two adjacent joints or between the legs and hips.
        if bones & {'head','leftEye','rightEye','jaw'} and not 'neck' in bones:
            transform = self.head
        elif 'tail' in bones:
            transform = self.brush
        elif any(b.endswith(('Arm','Hand')) for b in bones):
            transform = self.sleeve
        else:
            sides = {1 if b.startswith('left') else -1 for b in bones if b.endswith(('Leg','Foot','Toes'))}
            if len(sides)==1 and not name.startswith(('Hem','Panel','Cape','Apron')):
                side = sides.pop()
                transform = lambda x,y,z: self.trouser(x,y,z,side)
            else:
                transform = self.body

        def apply(p):
            return tuple(v*.001 for v in transform(*(1000*axis for axis in p)))
        return apply

    def rig(self,base):
        # The inner clavicle pivot belongs to the chest, the outer one meets the sleeve.
        heads, ends = {}, {}
        for key, (parent,start,end) in base.items():
            fit = self.fit({key})
            heads[key] = fit(start)
            ends[key] = fit(end)
        for key,(parent,start,_) in base.items():
            if parent and base[parent][2] == start:
                ends[parent] = heads[key]
        return {b:(row[0],heads[b],ends[b]) for b,row in base.items()}


FIGURES = {
    # Stocky boat-hand: short shins, full waist, rounded shoulders and a wide, short skull.
    'natsu': Figure((338,619,905,1120), (1.10,1.32,1.05,1.31,1.18),
                    (.91,.78,1.10,1.12,1.12), (1.15,1.12,1.16,1.16), (1.17,1.08,1.08), .89, 1.08),
    # Dancer's long line. The taper above the hip continues into the fitted sleeve.
    'luna': Figure((467,792,1084,1305), (.93,.78,.86,.85,.90),
                   (.95,.98,.86,.86,.87), (.91,.88,.78,.88), (.99,1.07,.97), .99,.86),
    # High shoulder, deep ribcage and a longer neck carrying a narrow, projecting head.
    'yan': Figure((515,866,1238,1512), (1.,.92,1.18,.96,1.13),
                  (1.19,1.1,1.03,.99,1), (1.,.95,.91,1), (.95,1.03,1.12), 1.16,1.10),
    'ishi': Figure((365,679,1030,1268), (1.33,1.65,1.40,1.82,1.51),
                   (1.08,.91,1.39,1.39,1.39), (1.32,1.24,1.29,1.33), (1.23,1.17,1.19), 1.,1.31),
    'saku': Figure((537,889,1290,1544), (1.,.99,1.35,1.09,1.30),
                   (1.3,1.14,1.18,1.01,1.04), (1.03,1.03,.97,1.08), (.97,1.05,1.11), 1.14,1.11),
    'kora': Figure((411,742,1088,1333), (1.18,1.08,1.34,1.15,1.37),
                   (1.19,1.02,1.27,1.22,1.26), (1.19,1.16,1.17,1.22), (1.11,1.06,1.06), 1.,1.13),
    'nagi': Figure((505,881,1196,1475), (.98,.80,.89,.84,.90),
                   (1.04,1.07,.86,.82,.84), (.91,.84,.72,.84), (.91,1.04,1.03), 1.,.86),
    'sora': Figure((465,770,1118,1354), (.94,.89,1.03,.90,1.11),
                   (1.24,1.09,.94,.9,.92), (.98,.96,.84,.94), (1.,1.,1.13), 1.,.94),
    'puff': Figure((282,518,771,980), (1.12,1.33,1.13,1.35,1.17),
                   (.83,.70,1.06,1.09,1.12), (1.13,1.1,1.19,1.12), (1.21,1.07,1.1), .83,1.12),
}
