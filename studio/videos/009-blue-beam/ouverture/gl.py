"""Ville de nuit, nuages volumétriques et image projetée dans le ciel (OpenGL logiciel). usage : gl.py plan debut fin W H dossier"""
import moderngl, numpy as np, cv2, sys, os, cairocffi as C
P, A, B, W, H, O = sys.argv[1], int(sys.argv[2]), int(sys.argv[3]), int(sys.argv[4]), int(sys.argv[5]), sys.argv[6]
os.makedirs(O, exist_ok=True); g = moderngl.create_context(standalone=True, backend="egl"); print(g.info["GL_RENDERER"], flush=True)
# silhouette sans visage : capuche, drapé, bras ouverts
def silhouette(S=512):
    s = C.ImageSurface(C.FORMAT_ARGB32, S, S); c = C.Context(s); c.scale(S / 512, S / 512); c.set_source_rgb(1, 1, 1)
    # figure drapée et encapuchonnée, sans visage, bras le long du corps légèrement ouverts, mains de lumière
    c.move_to(256, 26); c.curve_to(292, 30, 302, 66, 300, 98); c.curve_to(318, 112, 338, 124, 346, 150); c.curve_to(362, 206, 384, 258, 414, 306); c.curve_to(420, 318, 406, 326, 396, 318); c.curve_to(372, 296, 352, 268, 338, 236); c.curve_to(340, 330, 352, 420, 366, 504); c.line_to(146, 504); c.curve_to(160, 420, 172, 330, 174, 236); c.curve_to(160, 268, 140, 296, 116, 318); c.curve_to(106, 326, 92, 318, 98, 306); c.curve_to(128, 258, 150, 206, 166, 150); c.curve_to(174, 124, 194, 112, 212, 98); c.curve_to(210, 66, 220, 30, 256, 26); c.fill()
    m = np.frombuffer(s.get_data(), np.uint8).reshape(S, S, 4)[..., 3].astype(np.float32) / 255; l = m.copy()
    # drapés et creux de la capuche
    y, x = np.mgrid[0:S, 0:S] / S * 512; f = .88 + .12 * np.sin((x - 256) * .11 * (1 + (y - 150) / 500) + np.sin(y * .02) * 1.5); f = np.where(y > 170, f, 1); l *= f; cr = np.exp(-(((x - 256) / 24) ** 2 + ((y - 76) / 31) ** 2) ** 2); l *= 1 - .93 * cr
    b = cv2.GaussianBlur(m, (0, 0), 3); bord = np.clip((b * (1 - b)) * 4, 0, 1) * m; l = np.clip(l * .72 + bord * .9, 0, 1.3) / 1.3; h = cv2.GaussianBlur(m, (0, 0), 38); l *= np.clip((505 - y) / 150, 0, 1); h *= np.clip((505 - y) / 150, 0, 1)
    return (np.dstack([cv2.GaussianBlur(l, (0, 0), 1.6), h, m]) * 255).clip(0, 255).astype(np.uint8)[::-1].copy()
FS = """#version 330
uniform vec2 R; uniform float T; uniform vec3 ro, ta; uniform float fov, fig, beam, cou; uniform sampler2D sil, noi; out vec4 o;
float h21(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
float n3(vec3 p){ vec3 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); vec2 uv=(i.xy+vec2(37.,17.)*i.z)+f.xy; vec2 r=textureLod(noi,(uv+.5)/256.,0.).yx; return mix(r.x,r.y,f.z); }
float fbm(vec3 p){ float a=.5,s=0.; for(int i=0;i<5;i++){ s+=a*n3(p); p=p*2.03+vec3(1.7,9.2,3.1); a*=.5; } return s; }
const float CL=330., CH=640.;
float hb(vec2 c){ float r=h21(c), d=length(c*vec2(1.,1.)-vec2(0.,34.)); float t=mix(14.,60.,r*r)+ (h21(c+7.)>.90?1.:0.)*110.*exp(-d*d/500.)+45.*exp(-d*d/160.)*h21(c+3.); return (abs(c.x)<.5)?0.:t; }
vec3 FC=vec3(22.,600.,1230.);
vec3 fen(vec2 uv, vec2 id, float L, out float mur){ vec2 g=floor(uv), f=fract(uv); float ty=h21(id+31.); float r=h21(g+id*17.1), et=h21(vec2(g.y,id.x*3.+id.y)); float on=step(.64-.22*step(.86,et),r);
 float bw=mix(.12,.24,ty), m=smoothstep(bw,bw+.05,f.x)*smoothstep(1.-bw,.95-bw,f.x)*smoothstep(.20,.27,f.y)*smoothstep(.84,.78,f.y);
 float men=1.-.75*smoothstep(.035,.012,abs(f.x-.5))-.55*smoothstep(.03,.01,abs(f.y-.62)); // meneaux
 float cu=h21(g+id+5.); float rid=mix(1.,.34+.10*sin(f.x*70.),step(cu,.42)*step(abs(f.x-.5),.5)*step(f.x<.5?f.x:1.-f.x,.30)); // rideaux
 float store=1.-.72*step(.72,cu)*smoothstep(.0,.03,f.y-(.80-.5*h21(g+8.))); float haut=mix(.72,1.18,smoothstep(.25,.80,f.y)); float lampe=.9*exp(-dot((f-vec2(.35+.3*cu,.60))*vec2(1.,1.4),(f-vec2(.35+.3*cu,.60))*vec2(1.,1.4))*60.);
 float te=h21(g+2.); vec3 c=mix(vec3(1.,.60,.28),vec3(1.,.82,.56),te); c=mix(c,vec3(.66,.82,1.),step(.80,h21(id+2.))*.9+step(.955,te)*.8); c=clamp(c,0.,1.); float tvf=step(.965,h21(g+4.)); c=mix(c,vec3(.35,.55,1.)*(.6+.4*n3(vec3(T*5.,g))),tvf);
 mur=(.55+.45*smoothstep(.10,.0,abs(f.y-.08)))*(.75+.5*n3(vec3(uv*1.7,id.x)))*(1.-.45*m); float aa=clamp(1.-L/1500.,0.,1.); vec3 vit=vec3(.020,.028,.042)*m*(1.-on);
 return mix(vec3(.13)*c,c*on*m*men*rid*store*(haut+lampe)*(.14+1.05*pow(h21(g+3.),2.2)),aa)+vit*aa; }
float dens(vec3 p){ if(p.y<CL||p.y>CH) return 0.; float v=smoothstep(CL,CL+60.,p.y)*smoothstep(CH,CH-130.,p.y); float n=fbm(p*.0055+vec3(T*.035,0.,T*.02)); return clamp((n-.60+cou*.24)*2.9,0.,1.)*v; }
vec3 image(vec3 p){ vec2 su=(p.xy-FC.xy)/vec2(760.,860.)+.5; if(su.x<0.||su.x>1.||su.y<0.||su.y>1.) return vec3(0.); float w=n3(vec3(p.xy*.012,T*.25))-.5; vec3 s=texture(sil,su+vec2(w*.012+(n3(vec3(p.xy*.07,T*.8))-.5)*.010*(.4+smoothstep(.75,.1,su.y)),(n3(vec3(p.yx*.06,T*.6+9.))-.5)*.010)).rgb; float v=.55+.65*fbm(vec3(p.xy*.009,T*.12)); float l=.93+.07*sin(p.y*.9+T*9.); return vec3(.62,.82,1.)*fig*l*v*(s.r*1.75+s.g*.13); }
void main(){
 vec2 uv=(gl_FragCoord.xy-.5*R)/R.y; vec3 f=normalize(ta-ro), s=normalize(cross(f,vec3(0,1,0))), u=cross(s,f); vec3 rd=normalize(uv.x*s+uv.y*u+fov*f);
 vec3 col=mix(vec3(.030,.042,.075),vec3(.006,.010,.026),clamp(rd.y*2.2,0.,1.)); float st=h21(floor(rd.xy/rd.z*430.)); col+=vec3(.7,.8,1.)*step(.9975,st)*step(.02,rd.y)*.55*(.6+.4*sin(T*3.+st*900.));
 vec3 lum=vec3(.62,.80,1.)*fig; // lumiere du ciel sur la ville
 float tm=1e5;
 // ville : traversee de grille
 { float C=44.; vec2 p=ro.xz/C, d=rd.xz; vec2 id=floor(p), sg=sign(d), iv=1./max(abs(d),1e-5)*C; vec2 sd=((sg*.5+.5)-(p-id)*sg)*iv; float t0=0.; bool hit=false;
   for(int i=0;i<150;i++){ float hh=hb(id); vec2 c=(id+.5)*C; vec3 b=vec3(15.+3.*h21(id+9.),hh,15.+3.*h21(id+5.)); if(hh>1.){ vec3 oc=ro-vec3(c.x,0.,c.y); vec3 m=1./rd, n=m*oc, k=abs(m)*b; vec3 t1=-n-k,t2=-n+k; float tN=max(max(t1.x,t1.y),t1.z), tF=min(min(t2.x,t2.y),t2.z); if(tN<tF&&tN>0.&&ro.y+rd.y*tN>0.){ tm=tN; vec3 pp=ro+rd*tN; vec3 no=-sign(rd)*step(t1.yzx,t1.xyz)*step(t1.zxy,t1.xyz); vec3 L=normalize(FC-pp); float di=max(dot(no,L),0.); float mu=.8; vec3 w=vec3(0.); if(abs(no.y)<.5){ vec2 q=abs(no.x)>.5?vec2(pp.z-c.y,pp.y):vec2(pp.x-c.x,pp.y); w=fen(q/vec2(mix(1.6,2.6,h21(id+13.)),3.2),id,tN,mu); } vec3 bet=mix(vec3(.030,.026,.024),vec3(.018,.022,.032),h21(id+21.)); col=bet*mu*(.5+.8*max(dot(no,normalize(vec3(.4,.5,-.7))),0.))+lum*(di*.16+.02)*mu*(.5+.5*h21(id))+w*1.15; float ar=1.-smoothstep(0.,1.1,hh-pp.y); if(abs(no.y)<.5) col+=vec3(.03,.032,.04)*ar; col+=vec3(1.,.50,.18)*.10*exp(-pp.y/7.); if(abs(no.y)<.5&&hh>90.&&pp.y>hh-1.2) col+=vec3(1.,.1,.06)*(.5+.5*sin(T*2.5+h21(id)*6.)); hit=true; break; } }
     if(sd.x<sd.y){ t0=sd.x; sd.x+=iv.x; id.x+=sg.x; } else { t0=sd.y; sd.y+=iv.y; id.y+=sg.y; } if(t0>4200.||ro.y+rd.y*t0>260.) break; }
   if(!hit&&rd.y<0.){ float t=-ro.y/rd.y; tm=t; vec3 p3=ro+rd*t; float lane=smoothstep(9.,3.,abs(p3.x-22.)); float sd2=p3.x>22.?1.:-1.; float zz=p3.z+(sd2>0.?-1.:1.)*T*15.; float ln=floor((abs(p3.x-22.)-.8)/3.6); float zi=floor(zz/17.+ln*.37); float on2=step(.42,h21(vec2(ln*sd2+5.,zi)))*step(0.,ln)*step(ln,1.); vec2 lc=vec2(mod(abs(p3.x-22.)-.8,3.6)-1.8,(fract(zz/17.+ln*.37)-.5)*17.); float ft=exp(-pow(abs(abs(lc.x)-.72)/.30,2.)-pow(abs(lc.y)/.55,2.))*2.4+exp(-pow(abs(lc.x)/1.2,2.)-pow(abs(lc.y+1.5)/2.6,2.))*.16; float nr=mix(.5,n3(vec3(p3.xz*.35,1.)),exp(-tm*.0045)); col=vec3(.012,.012,.014)+lum*(.02+.10*nr*nr)+on2*ft*(sd2>0.?vec3(1.,.10,.04):vec3(1.,.90,.70)); col+=vec3(1.,.55,.24)*.05*nr*(.4+.6*exp(-abs(fract(p3.z/44.)-.5)*7.)); col+=vec3(1.,.52,.2)*.07*exp(-abs(fract(p3.z/44.)-.5)*9.)*smoothstep(26.,10.,abs(p3.x-22.)); }
   float fo=1.-exp(-tm*.00055); if(tm<9e4) col=mix(col,vec3(.040,.034,.044)+lum*.055,fo); }
 // nuages + image
 if(rd.y>.004){ float a=(CL-ro.y)/rd.y,b=min((CH-ro.y)/rd.y,5200.); if(a<b&&a<tm){ int N=56; float dt=(b-a)/float(N); bool pf=false; float tz=rd.z>0.?(FC.z-ro.z)/rd.z:-1.; float jit=h21(gl_FragCoord.xy+fract(T)*91.); float t=a+dt*jit, tr=1.; vec3 acc=vec3(0.);
   for(int i=0;i<N;i++){ vec3 p=ro+rd*t; float de=dens(p); vec3 q=p-FC; vec2 su=q.xy/vec2(760.,860.)+vec2(.5,.5); vec3 si=(su.x>0.&&su.x<1.&&su.y>0.&&su.y<1.)?texture(sil,su).rgb:vec3(0.); float zf=exp(-q.z*q.z/(190.*190.));
     float far=exp(-length(q.xz*vec2(1.,.8))/620.); vec3 li=vec3(.055,.045,.050)*(1.-(p.y-CL)/(CH-CL))+vec3(.012,.016,.03)+lum*far*.42; 
     float al=1.-exp(-de*dt*.0105); acc+=tr*al*li; 
     acc+=tr*vec3(.60,.80,1.)*fig*si.g*zf*dt*(.0005+.0022*de);
     tr*=1.-al; if(!pf&&t>tz){ pf=true; acc+=tr*image(ro+rd*tz); } if(tr<.02) break; t+=dt; } if(!pf&&tz>0.) acc+=tr*image(ro+rd*tz); 
   float fa=exp(-a*.00028); col=mix(col,col*tr+acc,fa); } }
 // faisceaux venus d'en haut
 if(beam>0.){ for(int i=0;i<3;i++){ vec3 S=vec3(float(i-1)*1500.,2600.,2600.), D=normalize(FC-S); vec3 w0=ro-S; float b=dot(rd,D), d=dot(rd,w0), e=dot(D,w0), k=1.-b*b; float tr=(b*e-d)/k, ts=(e-b*d)/k; if(tr>0.&&tr<tm){ vec3 p=ro+rd*tr; float r=length(p-(S+D*ts)); float w=16.+ts*.006; float cut=smoothstep(length(FC-S)+40.,length(FC-S)-160.,ts); col+=vec3(.45,.72,1.)*beam*cut*(exp(-r*r/(w*w))*.26+exp(-r/80.)*.06)*(.8+.2*n3(p*.02+T)); } } }
 col=1.-exp(-col*2.1); col=pow(col,vec3(.88)); o=vec4(col,1.); }"""
VS = "#version 330\nin vec2 p; void main(){ gl_Position=vec4(p,0,1); }"
pr = g.program(vertex_shader=VS, fragment_shader=FS); vb = g.buffer(np.array([-1, -1, 3, -1, -1, 3], "f4")); va = g.vertex_array(pr, [(vb, "2f", "p")])
fb = g.simple_framebuffer((W, H), 3); fb.use(); r = np.random.default_rng(4).integers(0, 256, (256, 256), np.uint8); n = np.dstack([r, np.roll(np.roll(r, 17, 0), 37, 1)]); n[..., 1] = r[(np.arange(256)[:, None] - 17) % 256, (np.arange(256)[None] - 37) % 256]
tn = g.texture((256, 256), 2, n.tobytes()); tn.filter = (moderngl.LINEAR, moderngl.LINEAR); ts = g.texture((512, 512), 3, silhouette().tobytes()); ts.filter = (moderngl.LINEAR, moderngl.LINEAR); ts.repeat_x = ts.repeat_y = False; ts.use(0); tn.use(1); pr["sil"] = 0; pr["noi"] = 1; pr["R"] = (W, H)
def d(u): u = min(1, max(0, u)); return u * u * (3 - 2 * u)
def mix(a, b, u): return tuple(x + (y - x) * u for x, y in zip(a, b))
def cam(t):
    if P == "rue": u = d(t / 7); return dict(ro=(20, 26 + 40 * u, -330 + 60 * t / 7), ta=mix((22, 60, 700), (22, 440, 1200), u), fov=.98, fig=d((t - 1.6) / 2.2), beam=d((t - .7) / .5) * (1 - .55 * d((t - 3) / 1.5)), cou=.62)
    if P == "vol": u = t / 7; return dict(ro=(-420 + 260 * u, 150 + 25 * u, -520 + 330 * u), ta=(10, 330, 1300), fov=.95, fig=.95 + .05 * np.sin(t * 5), beam=.35, cou=.62)
    if P == "visage": u = t / 3; return dict(ro=(-60 + 30 * u, 190, 180 + 60 * u), ta=(22, 850 + 25 * u, 1230), fov=2.7, fig=.92 + .08 * np.sin(t * 9), beam=.22, cou=.60)
    if P == "haut": u = t / 3; return dict(ro=(150 - 40 * u, 24, 640 + 30 * u), ta=(22, 560, 1230), fov=.80, fig=1., beam=.5, cou=.60)
    if P == "vignette": return dict(ro=(-60, 95, 60), ta=(150, 480, 1230), fov=1.12, fig=1.05, beam=.45, cou=.66)
    if P == "eteint": u = t / 5; return dict(ro=(22, 62, -300 + 40 * u), ta=(22, 400, 1200), fov=.95, fig=max(0, 1 - d((t - 1.2) / .25)) * (1 if (int(t * 24) % 7) or t < .8 else .5), beam=.4 * (1 - d((t - 1.1) / .2)), cou=.62)
import time; t0 = time.time()
for k in range(A, B):
    f = f"{O}/{k:04d}.jpg"
    if os.path.exists(f): continue
    t = k / 24; c = cam(t); pr["T"] = t + 3; [pr.__setitem__(q, tuple(map(float, v)) if isinstance(v, tuple) else float(v)) for q, v in c.items()]; fb.clear(); va.render(); a = np.frombuffer(fb.read(components=3), np.uint8).reshape(H, W, 3)[::-1, :, ::-1].astype(np.float32) / 255; h_ = np.clip(a - .42, 0, 1); b1 = cv2.GaussianBlur(h_, (0, 0), W / 420); b2 = cv2.resize(cv2.GaussianBlur(cv2.resize(h_, (W // 6, H // 6), interpolation=cv2.INTER_AREA), (0, 0), W / 240), (W, H)); a = cv2.GaussianBlur(a, (0, 0), W / 2600); a = 1 - (1 - a) * (1 - np.clip(b1 * .55 + b2 * 1.1, 0, .95)); a = (a.clip(0, 1) * 255).astype(np.uint8); cv2.imwrite(f, a, [1, 95])
print("ok", round((time.time() - t0) / max(1, B - A), 2), "s/image")
