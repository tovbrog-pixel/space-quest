import sys,os,csv; os.environ['CREW']='/work/kit3/full'; sys.argv=['x','/work/kit3/full','/work/kit3/light','/work/kit3/motion2.npz','/tmp']; sys.path.insert(0,'/home/user/space-quest/tools/blender')
import bodyset as B, numpy as np, trimesh; from PIL import Image
D='/work/sc/Bay/'; sc=trimesh.Scene(); mats={}
def mat(b,h):
    if (b,h) not in mats:
        im=Image.open(f'{D}T_Crew_{b}{"_Hair" if h else ""}_BC.png'); mats[b,h]=trimesh.visual.material.PBRMaterial(name=f'{b}{h}',baseColorTexture=im,metallicFactor=0,roughnessFactor=.8,alphaMode='MASK' if h else 'OPAQUE',alphaCutoff=.4,doubleSided=bool(h))
    return mats[b,h]
for r in [x for k in ('Command','Gallery') for x in csv.DictReader(open(D+f'Shilo_{k}_People.csv'))]:
    b,_,held=r['Body'].partition('_'); rows=B.clip(r['Walk'] or r['Rest'])[0]; src='DeckE' if b=='RatingE' else b
    V,F,U,M,w,_=B.body(src,held,1); P=B.bend(V,w,rows[int(float(r['Start'])*15)%len(rows)]); a=np.radians(float(r['Yaw'])); x,y=P[:,0],-P[:,1]
    W=np.c_[x*np.cos(a)-y*np.sin(a)+float(r['X'])/100, P[:,2]+float(r['Z'])/100, x*np.sin(a)+y*np.cos(a)+float(r['Y'])/100]
    for h in (0,1):
        k=np.asarray(M)==h; f=F[k]
        if len(f): sc.add_geometry(trimesh.Trimesh(W[f].reshape(-1,3),np.arange(len(f)*3).reshape(-1,3),process=False,visual=trimesh.visual.TextureVisuals(uv=U[k].reshape(-1,2)*[1,-1]+[0,1],material=mat(b,h))))
sc.export('/work/sc/tmp/crew.glb')
