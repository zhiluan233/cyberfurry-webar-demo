"""Portrait drawings for the expedition. All coordinates are in the skull's own frame.

The canthi and two lid splines specify the eye opening. Compute the limbus, iris,
reflections and lash line on this surface, including their closed-eye positions.
A short muzzle can turn quickly in side view, so sample the drawings on the skin
again after posing. All vertices in a stroke retain the same order across keys.
"""
from math import sin, cos, pi, sqrt, copysign
from dataclasses import dataclass
from outfit import smooth
from portrait import surface, mix, grid


@dataclass(frozen=True)
class Gaze:
    # Local eye centre, half span, outer canthus elevation
    socket: tuple
    # Cubic lid splines at equal intervals between canthi. Signed heights.
    upper: tuple
    lower: tuple
    # Iris radii, medial shift, vertical offset. Pupil widths/shapes are independent.
    lens: tuple
    pupil: tuple
    weight: float
    flick: tuple = (0, 0)


GAZE = {
    'natsu': Gaze((79,1345,35,-2), (0,19,26,28,28,20,0), (0,-15,-22,-24,-23,-17,0),
                  (27,29,2,2),(15,19,1.04),7,(5,3)),
    'luna': Gaze((71,1347,42,-7), (0,20,29,33,33,24,0), (0,-14,-21,-23,-22,-17,0),
                 (30,36,4,4),(15,21,.95),8,(13,9)),
    'yan': Gaze((76,1354,46,13), (0,7,13,15,16,15,0), (0,-11,-14,-14,-12,-10,0),
                (18,23,6,2),(4,15,1.55),6.4,(15,12)),
    'ishi': Gaze((83,1357,29,-2), (0,11,15,16,15,12,0), (0,-9,-14,-16,-15,-11,0),
                 (19,21,1,1),(13,16,1),7),
    'saku': Gaze((75,1354,43,12), (0,6,10,12,12,10,0), (0,-13,-18,-20,-16,-11,0),
                 (17,22,5,1),(7.5,15,1.3),8,(10,2)),
    'kora': Gaze((70,1347,39,9), (0,13,21,24,24,19,0), (0,-17,-23,-24,-21,-13,0),
                 (23,28,1,0),(10,17,1.22),10,(9,8)),
    'nagi': Gaze((81,1350,36,-5), (0,13,21,24,23,18,0), (0,-13,-18,-19,-18,-12,0),
                 (24,27,4,2),(16,13,.85),7.3,(20,17)),
    'sora': Gaze((79,1356,44,6), (0,16,24,26,23,16,0), (0,-13,-18,-18,-15,-10,0),
                 (20,23,8,1),(12,15,1),8,(22,12)),
    'puff': Gaze((95,1349,29,0), (0,23,32,34,32,23,0), (0,-21,-28,-30,-28,-21,0),
                 (29,36,0,0),(21,23,1),4),
}


def spline(curve, u):
    a = max(0, min(.999999, u*.5+.5))*(len(curve)-1)
    i = int(a)
    t = a-i
    p,q,r,s = (curve[min(len(curve)-1,max(0,i+j))] for j in (-1,0,1,2))
    return q + .5*t*(r-p + t*(2*p-5*q+4*r-s + t*(3*(q-r)-p+s)))


def eye(out, side, face):
    key = face.kind
    gaze = GAZE[key]
    cx,cy,w,tilt = gaze.socket
    rx,ry,shift,dy = gaze.lens
    ex,ey = cx-shift, cy+dy
    dark = face.ink
    iris = face.iris
    profile = face.profile

    def lid(u, top=True):
        return cy + tilt*u + spline(gaze.upper if top else gaze.lower,u)

    def sheet(name, points, faces, colors, height, motion='iris'):
        def place(point, state):
            x,y = point[:2]
            u = (x-cx)/w
            depth = height
            if motion == 'brow':
                if state == 'angry':
                    y += 9*u-6
                elif state == 'surprised':
                    y += 10
                elif state == 'happy':
                    y += 4
            elif motion:
                if state in ('blink','happy'):
                    # Keep the closed line on the muzzle. The hidden drawings roll
                    # up behind the line instead of leaving stray stars in profile.
                    arc = (6-13*u*u if state=='happy' else 7*u*u-8)
                    y = cy + arc + .52*tilt*u
                    if motion=='lash':
                        y += (point[1]-point[2])*.84
                        depth = 4.5
                    else:
                        depth = -2
                elif state=='surprised':
                    y += (y-cy)*(.32 if key in ('yan','saku','ishi') else .12)
                elif state=='angry':
                    y += 5*u-3
                    if y>cy:
                        y = cy + (y-cy)*.86
            return side*x*.001, y*.001, (surface(x,y,profile)+depth)*.001
        def pose(state):
            return [place(p,state) for p in points]
        targets = {s:pose(s) for s in ('blink','happy','angry','surprised')} if motion else None
        out.add(name,pose(None),faces,colors,'head',unlit=True,morphs=targets)

    def ink(name,points,shade,h,motion='iris'):
        # Densify long tapered pen strokes across changes in facial curvature.
        samples=[]
        for a,b in zip(points,points[1:]):
            n=max(1,int(max(abs(a[0]-b[0]),abs(a[1]-b[1]))/4))
            for j in range(n):
                samples.append(tuple(v+(u-v)*j/n for v,u in zip(a,b)))
        samples.append(points[-1])
        v=[(x,y+k*thickness,y) for k in (-.5,.5) for x,y,thickness in samples]
        sheet(name,v,grid(len(samples),2,False),shade,h,motion)

    def disc(name,x,y,width,height,colors,z,shape=1,n=32):
        # Concentrate detail near the rim of each convex colour layer.
        rings=7 if height>=10 else 2
        ramp = colors if isinstance(colors,list) else [colors]
        v,paint,faces=[(x,y)],[ramp[len(ramp)//2]],[]
        for j in range(1,rings+1):
            for i in range(n):
                a=2*pi*i/n
                px=x+width*(j/rings)*copysign(abs(cos(a))**shape,cos(a))
                py=y+height*(j/rings)*sin(a)
                u=max(-1,min(1,(px-cx)/w))
                px=cx+w*u
                v.append((px,min(lid(u),max(lid(u,False),py))))
                f=(.5+.5*(j/rings)*sin(a))*(len(ramp)-1)
                k=int(f)
                paint.append(mix(ramp[k],ramp[min(len(ramp)-1,k+1)],f-k))
                b,c=(j-1)*n+1+i,(j-1)*n+1+(i+1)%n
                faces.append((0,b,c) if j==1 else (b-n,c-n,c,b))
        sheet(name,v,faces,paint,z)

    def gleam(x,y,r,c,star=False):
        if star:
            tips=[(0,1),(.23,.22),(.79,0),(.19,-.22),(0,-1),(-.19,-.22),(-.79,0),(-.23,.22)]
            sheet('Starlight',[(x,y)]+[(x+i*r,y+j*r) for i,j in tips],
                  [(0,i,i%8+1) for i in range(1,9)],c,4.2)
        else:
            disc('Window light', x,y,r,r*.94,c,4.1,n=16)

    samples=49
    span=[-cos(i*pi/(samples-1)) for i in range(samples)]
    whites=[0xECDDE3,0xFFF6E5,0xFFFAF7,0xFFFFFE,0xF3F4FC,0xDFE1EF,0xBBC2DB,0x8994BC,0x727FA8]
    if key in ('ishi','puff'):
        whites=[mix(v,face.rim[-1],.27 if key=='ishi' else .88) for v in whites]
    sheet('Sclera',[(cx+w*u,lid(u,False)*(1-j/8)+lid(u)*j/8) for j in range(9) for u in span],
          grid(samples,9,False),[c for c in whites for _ in span],1.22)
    disc('Limbal ring',ex,ey,rx,ry,face.rim,1.94,n=44)
    disc('Iris',ex,ey,rx*.88,ry*.91,iris,2.52,n=44)
    pu,pv,curvature=gaze.pupil
    disc('Pupil',ex,ey+1,pu,pv,face.pupil,3.14,curvature)
    if key in ('natsu','kora','luna','sora','nagi','puff'):
        arc=[]
        for i in range(15):
            t=pi*(1.18+.44*i/14)
            x=ex+side*rx*.72*cos(t)
            y=max(lid((x-cx)/w,False)+2,ey+ry*.60*sin(t))
            arc.append((x,y, .2+2.85*sin(i*pi/14)))
        ink('Coloured caustic',arc,face.glint,3.47)
    if key=='luna':
        gleam(ex-side*10,ey+10,9,0xFFFFFF,True)
        gleam(ex+side*9,ey-12,4.2,face.glint)
        gleam(ex-side*18,ey+2,1.9,0xFFFFFF)
    elif key=='puff':
        gleam(ex-side*9,ey+13,8.2,0xFFFFFF)
        gleam(ex-side*17,ey+4,2.8,0xFFFDF9)
        gleam(ex+side*10,ey-10,8.2,face.glint,True)
    elif key in ('yan','saku','sora'):
        gleam(ex-side*7,ey+5,3.4,0xFFFFEC,key!='saku')
        gleam(ex+side*6,ey-7,1.9,face.glint)
    else:
        gleam(ex-side*rx*.42,ey+ry*.28,rx*.23,0xFFFFFF)
        gleam(ex+side*rx*.42,ey-ry*.41,rx*.11,face.glint)
        if key!='ishi':
            gleam(ex-side*rx*.66,ey+ry*.09,rx*.062,0xF4FBFF)

    weight=gaze.weight
    ink('Waterline',[(cx+w*u,lid(u,False),.45+weight*.27*((u+1)/2)**1.5)
                     for u in span],mix(dark,0xAB5C59,.30),3.8,'liner')
    ink('Lash arch',[(cx+w*u,lid(u)+.85, .54+weight*(max(0,1-u*u)**.48)*(.86+.35*u))
                    for u in span],dark,4.68,'lash')
    length,angle=gaze.flick
    if length:
        x = cx+w
        y = lid(.72)
        ink('Wing',[(cx+w*.47,lid(.47),weight*.61),(cx+w*.71,y,weight),
                    (x-3,y-2,weight*.86),(x+length*.56,y-1+angle*.12,weight*.48),
                    (x+length,y+angle*.55,.2)],dark,4.66,'lash')
        # Close the small wedge between the sweep and the outer corner.
        pairs = [((cx+w*u,lid(u)-2.), (cx+w*u+.9,y+.4))
                 for u in [.72,.76,.80,.84,.88,.92,.96,1]]
        sheet('Outer canthus',[p for row in pairs for p in row],grid(2,len(pairs),False),dark,4.62,'liner')
    if key in ('luna','nagi'):
        ink('Lashes',[(cx+w*.75,lid(.75),5),(cx+w*.84,lid(.67)+4,4.4),
                       (cx+w*.87,lid(.64)+10,.1)],dark,4.7,'liner')
    face.marks(ink,sheet,side)


def mouth(out,face):
    if hasattr(face,'bill'):
        face.bill(out)
        return
    # Width, resting line, dimple, rise of the outer corners, asymmetry, opening.
    width, y0, bow, smile, cant, gap = face.lips
    n=49
    profile=face.profile
    states=('aa','ih','ou','ee','oh','happy','angry','surprised')
    def point(t,v,state):
        sx,opening,lift={
            'happy':(1.13,15,6), 'angry':(1.02,3,-14), 'surprised':(.46,17,0),
            'aa':(.86,19,-1), 'ih':(.84,7,0), 'ee':(1.09,9,1),
            'oh':(.57,16,-1), 'ou':(.4,10,0),
        }.get(state,(1.,gap,0))
        rounded=state in ('aa','oh','ou','surprised')
        x=width*t*sx
        base = y0+(3+2*t*t if rounded else bow*(1-abs(t))**2.25 + smile*abs(t)**2.8)
        y=base+lift*t*t+cant*t+(.35-v)*opening*max(0,1-t*t)**.61
        return (x*.001,y*.001,(surface(x,y,profile)+2.35)*.001)

    def pose(state):
        return [point((i-24)/24,j/4,state) for j in range(5) for i in range(n)]

    colors = [0x371733,0x431B32,0x841F44,0xF07B83 if gap>6 else 0x89334A,0x42182F]
    out.add('Expression • lip and tongue',pose(None),grid(n,5,False),[c for c in colors for _ in range(n)],
            'head',unlit=True,morphs={s:pose(s) for s in states})
    for t0 in getattr(face,'fangs',()):
        def tooth(state):
            v=[]
            for j in range(4):
                for i in range(7):
                    t=t0+((i-3)/3)*.13*(1-.92*j/3)
                    x,y,z=point(t,.06+.73*j/3,state)
                    v.append((x,y,z+.0008))
            return v
        out.add('Expression • canine',tooth(None),grid(7,4,False),0xFFF5DC,'head',unlit=True,
                morphs={k:tooth(k) for k in states})
