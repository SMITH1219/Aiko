import json
OR=[[110,190,255],70,120]; VI=[[255,70,150],90,110]; FR=[95,120,120]
E={
"v_ciel":dict(fond="s11",effet="ciel",teinte=[1,1,1],voile=.12,objets=[[.44,.20,.47,.34,.05,.10,0],[.57,.13,.56,.24,.04,.08,2]],cam=dict(dy=-40,z=[1.05,1.12],lum=1.1)),
"v_ciel2":dict(fond="s11",effet="ciel",fuite=1,voile=.12,objets=[[.47,.34,.47,.40,.10,.115,0],[.56,.24,.86,-.12,.08,.03,2]],cam=dict(dy=-20,z=[1.08,1.12],lum=1.1)),
"v_pose":dict(fond="c04",effet="atterrit",x=.50,y=.585,l=.36,sol=1,voile=.08,fogc=FR,cam=dict(z=[1.04,1.14],dx=60,brume=.25,secousse=1.2)),
"v_rouge":dict(fond="c04",effet="rouge",x=.50,y=.585,l=.36,sol=1,voile=.06,fogc=FR,cam=dict(z=[1.30,1.52],dx=-60,cy=.07,brume=.22)),
"v_homme":dict(fond="c05b",effet="pose",x=.50,y=.548,l=.37,sol=1,devant=.60,halo=[[110,190,255],210,150],voile=.10,fogc=[150,165,165],cam=dict(z=[1.10,1.24],dx=70,cy=.03,brume=.3)),
"v_homme2":dict(fond="c05c",effet="pose",x=.52,y=.50,l=.40,sol=1,devant=.60,halo=[[110,190,255],200,150],voile=.18,fogc=[165,175,178],cam=dict(z=[1.08,1.2],dx=-70,cy=.05,brume=.35)),
"v_porte":dict(fond="c04",effet="seq",seq="porte",n=[0,58],att=.3,ips=17,x=.5,y=.44,l=1.02,halo=VI,flou=0,cam=dict(z=[1.0,1.0],dx=20)),
"v_porte2":dict(fond="c05",effet="pose",x=.515,y=.50,l=.36,sol=1,devant=.60,halo=[[255,70,150],230,150],voile=.14,fogc=[165,165,172],teinte=[1.03,.97,1.0],cam=dict(z=[1.2,1.34],dx=60,cy=.04,brume=.35)),
"v_metal":dict(fond="c04",effet="plein",seq="metal"),
"v_grille":dict(fond="c04",effet="plein",seq="grille",cam=dict(secousse=2.)),
"v_souffle":dict(fond="c04",effet="plein",seq="grille",flash=1,fx=.70,fy=.60,cam=dict(secousse=5.)),
"v_part":dict(fond="c04",effet="seq",seq="part",n=[8,56],ips=5.4,x=.50,y=.50,l=.62,halo=OR,voile=.05,cam=dict(z=[1.12,1.22],dx=50,cy=.03,brume=.3,secousse=2.)),
"v_vol":dict(fond="c10",effet="seq",seq="part",n=[50,58],ips=2,x=.50,y=.44,l=.40,halo=OR,monte=.75,voile=.10,cam=dict(z=[1.10,1.04],dy=30,secousse=1.5)),
}
json.dump(E,open("engin.json","w"))
C={"a1":dict(z=[1.30,1.12],dx=40),"t1":dict(noir=1,brume=.35,sat=.5,z=[1.05,1.12]),"b1":dict(noir=1),"d1":dict(noir=1),"h1":dict(noir=1),"i1":dict(noir=1),"k1":dict(noir=1),"m1":dict(noir=1),"o1":dict(noir=1),"c0":dict(brume=.4,sat=.4,lum=.8),"l3":dict(sat=.3,lum=.55),"n3":dict(lum=.6),
"k6":dict(coupes=[0,.55]),"c13":dict(secousse=6),"g8":dict(secousse=6,brume=.3),"o7":dict(brume=.35,sat=.5,z=[1.12,1.04]),"e9":dict(z=[1.08,1.2]),"g4":dict(z=[1.18,1.34],cy=.06),
"img:g05":dict(cy=-.04,z=[1.12,1.18],brume=.35),"img:s02":dict(brume=.3),"img:s04":dict(brume=.25),"img:s07":dict(brume=.3),"img:s17":dict(brume=.35),"img:s09":dict(brume=.25),"img:s14":dict(brume=.4),"img:b02":dict(brume=.4,z=[1.15,1.3],cy=.08),"img:a01":dict(brume=.3,cx=-.02,z=[1.12,1.22]),"img:c05":dict(brume=.3),"img:c11":dict(brume=.3,z=[1.1,1.2]),"img:g07":dict(brume=.4),"img:e01":dict(brume=.3,z=[1.1,1.2]),"img:h01":dict(brume=.25,sat=.7),
"img:s11":dict(brume=.2),"img:c12":dict(sat=.35),"img:g03":dict(sat=.35,brume=.25),"img:e05":dict(sat=.85,cy=.12,cx=-.02,z=[1.42,1.55],lum=.8),"img:n05":dict(sat=.4,z=[1.12,1.22]),"img:n07":dict(brume=.35,z=[1.1,1.2]),"img:n09":dict(sat=.35),"img:n01":dict(sat=.45),"img:n11":dict(sat=.3),"img:e06":dict(sat=.2),"img:n13":dict(sat=.45),"img:n12":dict(sat=.7),"img:p01":dict(sat=.85),"img:b03":dict(sat=.45),"img:f03":dict(sat=.5),
"img:avro1":dict(sat=.9,dx=30,dy=0,z=[1.0,1.07]),"img:avro2":dict(sat=.9,dx=30,dy=0,z=[1.0,1.07]),"img:avro3":dict(sat=.9,dx=30,dy=0,z=[1.0,1.07]),
"img:d02":dict(brume=.1),"img:d05":dict(sat=.4,lum=.75),"img:d03":dict(sat=.4),"img:d04":dict(sat=.45,z=[1.2,1.32],cy=.12,cx=.12),"img:c06":dict(brume=.25)}
C["s11x"]={}
json.dump(C,open("camera.json","w"))
