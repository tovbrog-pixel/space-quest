import sys,re,math,numpy as np
WH,SPP,OPT,OUT=sys.argv[1:5]; EYE,TGT,FOV=sys.argv[5:8]; secs=sys.argv[8:]
src=open('/work/v6.py').read(); i=src.index("g=lambda s"); sys.argv=['x',OUT,WH,SPP,EYE,TGT,FOV]+['/work/out2/SM_VR_Materials.glb']+secs
TAIL=src[i:]; exec(src[:i])
F={}  # material -> list of (quad pts)
def quad(m,*p): F.setdefault(m,[]).append([np.array(q,float) for q in p])
def boxl(m,a,b,w,up=(0,1,0)):  # beam from a to b, w thick
    a,b=np.array(a,float),np.array(b,float); d=b-a; d/=np.linalg.norm(d); s=np.cross(d,up); s=s/np.linalg.norm(s) if np.linalg.norm(s)>1e-3 else np.array([1.,0,0]); t=np.cross(s,d); w=w/2
    c=[a+s*w*i+t*w*j for i,j in((-1,-1),(1,-1),(1,1),(-1,1))]; e=[q+(b-a) for q in c]
    for k in range(4): quad(m,c[k],c[(k+1)%4],e[(k+1)%4],e[k])
    quad(m,*c); quad(m,*e)
def loft(rings,mats):
    for k,m in enumerate(mats):
        A,B=rings[k],rings[k+1]
        if m!='GLASS':
            for i in range(len(A)): j=(i+1)%len(A); quad(m,A[i],A[j],B[j],B[i])
            continue
        glaze(A,B,range(len(A)),True)
def glaze(A,B,idx,closed,decks=4,step=11,depth=26):
    n=len(A); mid=(np.mean(A,0)+np.mean(B,0))/2
    for i in idx:
        j=(i+1)%n; a,b,c,d=A[i],A[j],B[j],B[i]; quad('glassX',a,b,c,d); L=np.linalg.norm(b-a); k=max(1,int(L/step))
        for q in range(k+1): t=q/k; boxl('Shilo_dark',a+(b-a)*t,d+(c-d)*t,1.0 if q%4 else 3)
        inn=mid-(a+b+c+d)/4; ax=(d-a)/np.linalg.norm(d-a); nn=np.cross(b-a,d-a); nn/=np.linalg.norm(nn); nn=nn if nn@inn>0 else -nn
        for q in range(decks+1):
            t=q/decks; p,r=a+(d-a)*t,b+(c-b)*t; quad('Shilo_dark',p+nn*.6,r+nn*.6,r+nn*depth,p+nn*depth); boxl('Shilo_dark',p,r,1.8)
            if q<decks:
                h=(d-a)/decks; w0,w1=p+nn*depth*.95,r+nn*depth*.95; quad('back',w0,w1,w1+h,w0+h); e=(r-p); m=max(1,int(L/14))
                for z in range(m):
                    if (z*7+q*3+i*5)%5: u=p+e*((z+.5)/m)+nn*depth*.93+h*.35; v=e/L*4.2; quad('scrB' if (z+q)%3 else 'scrO',u-v,u+v,u+v+h*.38,u-v+h*.38)
                    u=p+e*((z+.4)/m)+nn*7; v=e/L*3; quad('Shilo_dark',u-v,u+v,u+v+ax*2.2,u-v+ax*2.2); quad('scrB',u-v*.8+ax*2.3,u+v*.8+ax*2.3,u+v*.8+ax*2.9,u-v*.8+ax*2.9)
                quad('lampX',p+h*.93+nn*9,r+h*.93+nn*9,r+h*.93+nn*11,p+h*.93+nn*11)
def octo(y,s,a=120,b=150,ch=.42,c=(0,40)): P=[(a,-b*(1-ch)),(a,b*(1-ch)),(a*(1-ch),b),(-a*(1-ch),b),(-a,b*(1-ch)),(-a,-b*(1-ch)),(-a*(1-ch),-b),(a*(1-ch),-b)]; return [np.array([c[0]+x*s,y,c[1]+z*s]) for x,z in P]
def cap(m,R): 
    c=np.mean(R,0)
    for i in range(len(R)): quad(m,R[i],R[(i+1)%len(R)],c,c)
def dome(m,c,r,k=16):
    P=lambda u,v: np.array(c)+r*np.array([math.sin(v)*math.cos(u),math.cos(v),math.sin(v)*math.sin(u)])
    for i in range(k):
        for q in range(k//2-1): u,U,v,V=(2*math.pi*x/k for x in (i,i+1,q,q+1)); quad(m,P(u,v),P(U,v),P(U,V),P(u,V))
cut=None
if OPT=='A':
    R=[octo(404,.74),octo(412,.74),octo(426,.96),octo(434,.96),octo(438,.96),octo(478,1.08),octo(486,1.14),octo(494,1.14),octo(506,.9),octo(506,.5),octo(532,.44),octo(538,.44)]
    loft(R,['Shilo_dark','Shilo_hullA','Shilo_trim','Shilo_dark','GLASS','Shilo_hullA','Shilo_hullA','Shilo_hullA','Shilo_dark','Shilo_hullA','Shilo_dark']); cap('Shilo_dark',R[-1])
    dome('Shilo_hullC',(0,540,85),26); dome('Shilo_hullC',(0,540,0),18); boxl('Shilo_dark',(0,530,42),(0,760,42),7,(1,0,0)); boxl('Shilo_dark',(-45,700,42),(45,700,42),5); boxl('Shilo_dark',(-30,725,42),(30,725,42),4)
    cut=lambda c:(c[1]>400)and abs(c[0])<130 and abs(c[2]-40)<190
if OPT=='B':
    z0,z1=1240,1480; s=lambda x,y,d=0:(np.array([x,y,z0-d],float),np.array([x,y,z1+d],float)); a0,a1=s(-122,-76); b0,b1=s(-142,-46); f0,f1=s(-62,-76); t0,t1=s(-62,-40); r0,r1=s(-150,-44); q0,q1=s(-150,-38); 
    glaze([a0,a1],[b0,b1],[0],False,decks=3,step=10,depth=24)
    for A,B,m in (((f0,f1),(a0,a1),'Shilo_dark'),((b0,b1),(r0,r1),'Shilo_dark'),((r0,r1),(q0,q1),'Shilo_trim'),((q0,q1),(t0,t1),'Shilo_hullA'),((t0,t1),(f0,f1),'Shilo_hullA')): quad(m,A[0],A[1],B[1],B[0])
    for k in(0,1): quad('Shilo_hullA',(f0,f1)[k],(a0,a1)[k],(b0,b1)[k],(t0,t1)[k]); quad('Shilo_hullA',(b0,b1)[k],(q0,q1)[k],(t0,t1)[k],(t0,t1)[k])
    for z in (1290,1360,1430): dome('Shilo_hullC',(-105,-38,z),9)
if OPT=='C':
    ro=lambda z,r:[np.array([r*math.cos(t),r*math.sin(t),z]) for t in (math.pi/8+i*math.pi/4 for i in range(8))]
    R=[ro(2858,140),ro(2875,162),ro(2930,162),ro(2936,162),ro(2942,158),ro(2990,112),ro(2996,118),ro(3006,112),ro(3040,60),ro(3050,60)]
    loft(R,['Shilo_dark','Shilo_hullA','Shilo_trim','Shilo_dark','GLASS','Shilo_hullA','Shilo_hullA','Shilo_dark','Shilo_hullA']); cap('Shilo_dark',R[-1]); boxl('Shilo_dark',(0,0,3045),(0,0,3130),6)
def emi(n,c,s): m=bpy.data.materials.new(n); m.use_nodes=True; b=m.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value=(*c,1); b.inputs['Emission Color'].default_value=(*c,1); b.inputs['Emission Strength'].default_value=s; lib[n]=m
emi('back',(.34,.38,.45),1.3); emi('scrB',(.12,.5,.95),2.2); emi('scrO',(.95,.55,.16),2.0); emi('lampX',(1,.9,.74),7)
m=bpy.data.materials.new('glassX'); m.use_nodes=True; nt=m.node_tree; nt.nodes.clear(); o_=nt.nodes.new('ShaderNodeOutputMaterial'); mx=nt.nodes.new('ShaderNodeMixShader'); tr=nt.nodes.new('ShaderNodeBsdfTransparent'); tr.inputs[0].default_value=(.86,.92,1,1); gl=nt.nodes.new('ShaderNodeBsdfGlossy'); gl.inputs['Roughness'].default_value=.03; mx.inputs[0].default_value=.1; nt.links.new(tr.outputs[0],mx.inputs[1]); nt.links.new(gl.outputs[0],mx.inputs[2]); nt.links.new(mx.outputs[0],o_.inputs[0]); lib['glassX']=m
B=lambda p:(p[0],-p[2],p[1])
if cut:
    import bmesh
    for o in list(bpy.data.objects):
        if o.type=='MESH' and not o.hide_render:
            bm=bmesh.new(); bm.from_mesh(o.data); M=o.matrix_world; d=[]
            for f in bm.faces: c=M@f.calc_center_median(); c=(c.x,c.z,-c.y); cut(c) and d.append(f)
            bmesh.ops.delete(bm,geom=d,context='FACES'); bm.to_mesh(o.data); bm.free(); print('cut',o.name,len(d))
for n,Q in F.items():
    me=bpy.data.meshes.new(n); V=[B(p) for q in Q for p in q]; me.from_pydata(V,[],[(4*i,4*i+1,4*i+2,4*i+3) for i in range(len(Q))]); me.materials.append(lib[n]); uv=me.uv_layers.new(name='UVMap')
    for i,q in enumerate(Q):
        nn=np.abs(np.cross(q[1]-q[0],q[2]-q[0])+np.cross(q[2]-q[0],q[3]-q[0])); k=int(nn.argmax()); a,b=[(2,1),(0,2),(0,1)][k]
        for z in range(4): uv.data[4*i+z].uv=(q[z][a]*.36/40.96,q[z][b]*.36/40.96)
    ob=bpy.data.objects.new(n,me); sc.collection.objects.link(ob)
exec(TAIL.replace("sys.argv[7:]","[]"))
