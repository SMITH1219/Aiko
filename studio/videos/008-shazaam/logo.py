import cairocffi as cairo,math,numpy as np,cv2
G=(.47,.92,.59);A=(1,.88,.43)
def eye(c,w,h):
    c.move_to(-w,0); c.curve_to(-w*.52,-h*1.32,w*.52,-h*1.32,w,0); c.curve_to(w*.52,h*1.32,-w*.52,h*1.32,-w,0); c.close_path()
def mark(S,back=True,round_=False,a0=-.95,ouv=1.,pt=1.):
    s=cairo.ImageSurface(cairo.FORMAT_ARGB32,S,S); c=cairo.Context(s); c.translate(S/2,S/2); c.scale(S/800,S/800)
    if back:
        g=cairo.RadialGradient(0,-60,20,0,0,560); g.add_color_stop_rgba(0,.06,.115,.15,1); g.add_color_stop_rgba(1,.012,.02,.03,1); c.set_source(g)
        (c.arc(0,0,400,0,7) if round_ else c.rectangle(-400,-400,800,800)); c.fill()
    c.save(); eye(c,318,205*ouv+.5); c.set_source_rgba(.02,.05,.045,1 if back else .75); c.fill_preserve(); c.set_line_width(30); c.set_line_join(1); c.set_source_rgba(*G,1); c.stroke()
    if ouv<1: eye(c,303,max(1,190*ouv)); c.clip()
    R=150; c.arc(0,0,R,0,7); c.set_source_rgba(.03,.14,.08,1); c.fill(); n=70
    for i in range(n):
        x=i/n; c.move_to(0,0); c.arc(0,0,R,a0-1.75*(x+1/n)-.01,a0-1.75*x); c.close_path(); c.set_source_rgba(*G,.85*(1-x)**1.6); c.fill()
    c.set_source_rgba(*G,1); c.set_line_width(14); c.arc(0,0,R,0,7); c.stroke(); c.set_line_width(6); c.set_source_rgba(*G,.6); c.arc(0,0,R*.52,0,7); c.stroke()
    c.set_source_rgba(.93,1,.95,1); c.set_line_width(12); c.set_line_cap(1); c.move_to(0,0); c.line_to(R*math.cos(a0),R*math.sin(a0)); c.stroke()
    x,y=-66,62; g=cairo.RadialGradient(x,y,4,x,y,78); g.add_color_stop_rgba(0,*A,.75*pt); g.add_color_stop_rgba(1,*A,0); c.set_source(g); c.arc(x,y,78,0,7); c.fill(); c.set_source_rgba(*A,pt); c.arc(x,y,27,0,7); c.fill(); c.restore()
    s.flush(); return np.frombuffer(s.get_data(),np.uint8).reshape(S,S,4).copy()   # alpha prémultiplié
