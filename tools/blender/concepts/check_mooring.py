"""python3 check_mooring.py <pack SourceAssets/> <SM_Benayahu_Spear_HD.glb>   puts the frigate where Benayahu hangs and measures her against the clamp on Shilo"""
import bpy,sys,numpy as np
from mathutils.bvhtree import BVHTree; from mathutils import Vector
P=sys.argv[1]
E = []
def load(f):
    bpy.ops.wm.read_factory_settings(use_empty=True);bpy.ops.import_scene.gltf(filepath=f);Vs,F,o=[],[],0
    for ob in bpy.data.objects:
        if ob.type!='MESH':continue
        v=np.zeros(len(ob.data.vertices)*3);ob.data.vertices.foreach_get('co',v);v=v.reshape(-1,3)@np.array(ob.matrix_world)[:3,:3].T+np.array(ob.matrix_world)[:3,3];Vs.append(v*[1,-1,1]);ob.data.calc_loop_triangles();F+=[[i+o for i in t.vertices] for t in ob.data.loop_triangles];o+=len(v)
    return np.concatenate(Vs),np.array(F)   # x bow, y starboard, z up (m)
S,F=load(P+'Models/SM_Shilo.glb')
# ship at pack (0,2162,-768), yaw +90: ship x -> pack y, ship y -> pack -x
c=np.array([0,2162,-768.]);q=S-c;loc=np.c_[q[:,1],-q[:,0],q[:,2]]
T=loc[F];m=(np.abs(T).max((1,2))<140);T=T[m];print('station triangles near the ship',len(T),'box',T.reshape(-1,3).min(0).round(1),T.reshape(-1,3).max(0).round(1))
tb=BVHTree.FromPolygons(T.reshape(-1,3).tolist(),np.arange(len(T)*3).reshape(-1,3).tolist())
low=T[T[:,:,2].min(1)<45].reshape(-1,3);print('parts below z 45:',low.min(0).round(1),low.max(0).round(1))
for z in range(16,60,4):
    s=low[(np.abs(low[:,2]-z)<2)]
    if len(s):print('z',z,'x',s[:,0].min().round(1),s[:,0].max().round(1),'|y|',np.abs(s[:,1]).min().round(1),np.abs(s[:,1]).max().round(1))
for f in (P+'Models/SM_Benayahu.glb',sys.argv[2]):
    V,G=load(f);b=BVHTree.FromPolygons(V.tolist(),G.tolist());o=b.overlap(tb);h=np.array([V[G[i]].mean(0) for i,_ in o]) if o else np.zeros((1,3));near=min(b.find_nearest(Vector(p))[3] for p in low);print(f.split('/')[-1],'faces cut',len(o),'where',h.min(0).round(1),h.max(0).round(1),'nearest gap %.2f'%near); E.append((len(o), near))
sys.exit(E[1][0] > 0 or E[1][1] > 0.6)
